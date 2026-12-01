/**
 * 线上版（2026.11.12）宿主适配层。
 * 线上 bundle 不再内置 Lamps 注入，改为调用 ColorboxAI 的 vatask / cloudSave / cloud.request。
 * 这里在本地/离线环境补齐这些能力：
 *   1) vatask.completeRewardVideo -> Lamps 激励视频（无 Lamps 时本地模拟）
 *   2) cloudSave.getValue/setValue -> localStorage（走 cb_storage 前缀，随云存档全量快照同步）
 *   3) cloud.request -> 直连线上排行榜后端（失败由线上代码降级为空榜）
 * 加载顺序：必须在 files/colorbox-runtime.js 之后。
 */
(function (global) {
  "use strict";

  var CA = (global.ColorboxAI = global.ColorboxAI || {});
  var PROJECT_ID = "app_074d741388";

  // ---------- 1) 激励视频 ----------
  // 只走新入口 window.LampsGame.showRewardedVideo（按 lamps-game-rewarded-video skill v19）。
  // 同一时间只允许一条激励流程；code 2005（进行中）不自动重试。
  CA.vatask = CA.vatask || {};
  if (typeof CA.vatask.completeRewardVideo !== "function") {
    var adFlow = null;
    var adBusyUntil = 0;

    CA.vatask.completeRewardVideo = function () {
      var inLamps = false;
      try {
        inLamps = /LampsSDK/i.test(String((global.navigator && global.navigator.userAgent) || ""));
      } catch (e) {}
      var lamps = global.LampsGame;
      if (inLamps && lamps && typeof lamps.showRewardedVideo === "function") {
        // 已有一条流程在等父页面回包：复用同一个 Promise，避免重复申请
        if (adFlow) return adFlow;
        // 上一次返回 2005（激励视频进行中）：短时间内不立刻再次申请
        if (Date.now() < adBusyUntil) {
          return Promise.resolve({
            code: 2005,
            message: "激励视频进行中",
            data: { rewarded: false },
          });
        }

        adFlow = Promise.resolve(lamps.showRewardedVideo())
          .then(function (res) {
            if (res && res.ok === true) {
              return { code: 200, data: { rewarded: true } };
            }
            var code = res && res.code;
            if (String(code) === "2005") adBusyUntil = Date.now() + 2000;
            return {
              code: code || 500,
              message: (res && res.message) || "观看视频失败，请重试",
              data: { rewarded: false },
            };
          })
          .catch(function (err) {
            return {
              code: 500,
              message: (err && err.message) || "观看视频失败，请重试",
              data: { rewarded: false },
            };
          })
          .then(function (out) {
            adFlow = null;
            return out;
          });
        return adFlow;
      }
      // 无 Lamps（纯浏览器）：直接按“开发模拟”发放，避免 confirm 阻塞页面线程
      try {
        console.log("[ColorboxAI.vatask] 本地模拟激励视频：已发放奖励");
      } catch (e) {}
      return Promise.resolve({ code: 200, data: { rewarded: true } });
    };
  }

  // ---------- 2) 云 KV 存档 ----------
  // 键：qp_cloud_meta__<puid> / qp_cloud_save__<puid>__<lid> / tm_* / cm_*
  // 落到 cb_storage 前缀下，这样 Lamps 云存档快照会一并上传/恢复。
  var CLOUD_SAVE_PREFIX = "cb_storage:" + PROJECT_ID + ":cloudsave__";

  function isStorageAvailable() {
    try {
      global.localStorage.setItem("__lamps_cs_test__", "1");
      global.localStorage.removeItem("__lamps_cs_test__");
      return true;
    } catch (e) {
      return false;
    }
  }

  var storageAvailable = isStorageAvailable();

  CA.cloudSave = CA.cloudSave || {};
  if (typeof CA.cloudSave.getValue !== "function") {
    CA.cloudSave.getValue = function (req) {
      var key = req && req.key;
      if (!storageAvailable) return Promise.resolve({ code: 500, data: null, message: "存储不可用" });
      try {
        var value = global.localStorage.getItem(CLOUD_SAVE_PREFIX + key);
        return Promise.resolve({ code: 200, data: value == null ? null : value });
      } catch (e) {
        return Promise.resolve({ code: 500, data: null, message: String(e) });
      }
    };
  }
  if (typeof CA.cloudSave.setValue !== "function") {
    CA.cloudSave.setValue = function (req) {
      var key = req && req.key;
      if (!storageAvailable) return Promise.resolve({ code: 500, data: null, message: "存储不可用" });
      try {
        global.localStorage.setItem(CLOUD_SAVE_PREFIX + key, String(req && req.value));
        return Promise.resolve({ code: 200, data: {} });
      } catch (e) {
        return Promise.resolve({ code: 500, data: null, message: String(e) });
      }
    };
  }

  // ---------- 3) 线上业务请求（排行榜） ----------
  CA.cloud = CA.cloud || {};
  if (typeof CA.cloud.request !== "function") {
    CA.cloud.request = function (options) {
      var opts = options || {};
      var method = String(opts.method || "GET").toUpperCase();
      var headers = { Accept: "application/json" };
      if (opts.data != null) headers["Content-Type"] = "application/json";
      // 宿主在 auth:true 时会补登录态；本地没有时尝试读取已保存的 token
      if (opts.auth) {
        try {
          var token =
            global.localStorage.getItem("lamps.auth.token") ||
            global.localStorage.getItem("hupu.auth.token");
          if (token) headers.Authorization = "Bearer " + token;
        } catch (e) {}
      }
      var init = { method: method, headers: headers, credentials: "omit" };
      if (opts.data != null) {
        try {
          init.body = typeof opts.data === "string" ? opts.data : JSON.stringify(opts.data);
        } catch (e) {
          init.body = String(opts.data);
        }
      }
      return global
        .fetch(opts.url, init)
        .then(function (res) {
          return res.text().then(function (text) {
            var body = text;
            try {
              body = JSON.parse(text);
            } catch (e) {}
            return {
              statusCode: res.status,
              code: res.status === 200 ? 200 : res.status,
              data: body,
            };
          });
        })
        .catch(function (err) {
          // 网络失败：按线上 S9 的约定给出非 200，调用方会降级为空榜/失败提示
          return {
            statusCode: 0,
            code: -1,
            message: (err && err.message) || "网络请求失败",
            data: null,
          };
        });
    };
  }
})(typeof window !== "undefined" ? window : globalThis);
