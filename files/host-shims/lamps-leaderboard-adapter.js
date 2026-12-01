/**
 * Lamps 排行榜适配层（2026-11-26）。
 *
 * 新版线上构建（2026.11.12.1243）的排行榜不再调用 LampsPlatform，而是
 * 通过 ColorboxAI.cloud.request 直连虎扑 CloudBase：
 *   - 对战榜：/api/leaderboard?mode=daily|weekly|total、/me、/submit
 *   - 王朝成就榜：/api/leaderboard?type=score|champs、/me、/submit
 * 这些接口的读取是公开的，但提交和“我的排名”需要虎扑登录态，本地/普通浏览器
 * 会返回 401。
 *
 * 本文件把这些请求映射到官方 window.LampsPlatform 榜单能力（平台不可用时返回
 * 明确的“暂不可用”），并且**在任何环境下都不再向 tcloudbase.com 等外部域名
 * 发起真实请求**，避免触发平台的外部域名资源门禁。
 *
 * 加载顺序：必须在 files/host-shims/colorbox-online-bridge.js 之后
 *（依赖它定义的 ColorboxAI.cloud.request），且在游戏主包执行之前。
 */
(function (global) {
  "use strict";

  var CA = global.ColorboxAI;
  if (!CA || !CA.cloud || typeof CA.cloud.request !== "function") return;
  if (CA.cloud.__lampsLeaderboardAdapter) return;
  CA.cloud.__lampsLeaderboardAdapter = true;

  var originalRequest = CA.cloud.request;

  var TM_HOST = "app-846b79b54a-d3go8q9wya9b2cd28";
  var QP_HOST = "app-074d741388-d9gs6o075b9e802a6";
  var RANK_PREFIX = "goat_";
  var STORAGE_PREFIX = "cb_storage:app_074d741388:qp_ui__";

  function inLamps() {
    try {
      if (global.LampsGame && typeof global.LampsGame.request === "function") return true;
      return /LampsSDK/i.test(String((global.navigator && global.navigator.userAgent) || ""));
    } catch (e) {
      return false;
    }
  }

  function platform() {
    var lp = global.LampsPlatform;
    if (!lp || typeof lp.getLeaderboard !== "function") return null;
    return lp;
  }

  function pad2(n) {
    return (n < 10 ? "0" : "") + n;
  }

  function dayKey() {
    var d = new Date();
    return "" + d.getFullYear() + pad2(d.getMonth() + 1) + pad2(d.getDate());
  }

  function weekKey() {
    var d = new Date();
    var t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
    var day = t.getUTCDay() || 7; // 周一=1 … 周日=7
    t.setUTCDate(t.getUTCDate() + 4 - day); // 移到本周周四
    var yearStart = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
    var week = Math.ceil(((t - yearStart) / 86400000 + 1) / 7);
    return t.getUTCFullYear() + "W" + pad2(week);
  }

  // 对战榜：日榜/周榜用“周期后缀”实现自然重置；总榜固定。
  function tmRankType(mode) {
    if (mode === "daily") return RANK_PREFIX + "tm_daily_" + dayKey();
    if (mode === "weekly") return RANK_PREFIX + "tm_weekly_" + weekKey();
    return RANK_PREFIX + "tm_total";
  }

  // 王朝成就榜：成就分榜 + 总冠军榜。
  var QP_SCORE_RANK = RANK_PREFIX + "achievement_score_total";
  var QP_CHAMPS_RANK = RANK_PREFIX + "achievement_champs_total";

  function toInt(v) {
    var n = Number(v);
    return isFinite(n) ? Math.trunc(n) : 0;
  }

  function str(v, fallback) {
    return typeof v === "string" && v ? v : fallback || "";
  }

  function localPuid() {
    try {
      return global.localStorage.getItem(STORAGE_PREFIX + "puid") || "";
    } catch (e) {
      return "";
    }
  }

  // 统一成 CloudBase 风格的 HTTP 外壳，游戏侧代码按原逻辑解析。
  function ok(data) {
    return { statusCode: 200, code: 200, data: data };
  }

  function fail(message, statusCode) {
    var code = statusCode || 502;
    return { statusCode: code, code: code, message: message || "榜单能力暂不可用", data: null };
  }

  function tmEntry(item, mode) {
    var d = (item && item.dataLoad) || {};
    var score = toInt(item && item.score);
    return {
      rank: toInt(item && item.rank),
      puid: str(d.puid, ""),
      lid: d.lid != null ? d.lid : 0,
      displayName: str(item && item.nickname, str(d.displayName, "教练")),
      avatar: str(d.avatar, ""),
      teamName: str(d.teamName, ""),
      teamLogo: str(d.teamLogo, ""),
      wins: score,
      todayWins: mode === "daily" ? score : toInt(d.todayWins),
      weekWins: mode === "weekly" ? score : toInt(d.weekWins),
      totalWins: mode === "total" ? score : toInt(d.totalWins),
    };
  }

  function qpEntry(item, boardType) {
    var d = (item && item.dataLoad) || {};
    var score = toInt(item && item.score);
    var isChamps = boardType === "champs";
    return {
      rank: toInt(item && item.rank),
      puid: str(d.puid, ""),
      lid: d.lid != null ? String(d.lid) : "",
      display_name: str(item && item.nickname, str(d.displayName, "")),
      avatar: str(d.avatar, ""),
      achievement_score: isChamps ? toInt(d.achievementScore) : score,
      championships: isChamps ? score : toInt(d.championships),
      team_name: str(d.teamName, ""),
      team_logo: str(d.teamLogo, ""),
      season: toInt(d.season),
    };
  }

  function readTMList(mode) {
    var lp = platform();
    if (!lp) return Promise.resolve(fail("榜单能力暂不可用"));
    return lp
      .getLeaderboard(tmRankType(mode))
      .then(function (res) {
        if (!res || !res.ok) return fail((res && res.message) || "读取榜单失败");
        var list = (res.data && res.data.list) || [];
        return ok({ code: 0, message: "success", data: list.map(function (it) { return tmEntry(it, mode); }) });
      })
      .catch(function (err) {
        return fail((err && err.message) || "读取榜单失败");
      });
  }

  function readTMMe(mode) {
    var lp = platform();
    if (!lp || typeof lp.getMyLeaderboardRecord !== "function") {
      return Promise.resolve(fail("榜单能力暂不可用"));
    }
    return lp
      .getMyLeaderboardRecord(tmRankType(mode))
      .then(function (res) {
        if (!res || !res.ok) return fail((res && res.message) || "读取排名失败");
        var record = res.data && res.data.record;
        return ok({
          code: 0,
          message: "success",
          data: record ? { rank: toInt(record.rank) || null, wins: toInt(record.score) } : null,
        });
      })
      .catch(function (err) {
        return fail((err && err.message) || "读取排名失败");
      });
  }

  function readQPList(boardType) {
    var lp = platform();
    if (!lp) return Promise.resolve(fail("榜单能力暂不可用"));
    var rank = boardType === "champs" ? QP_CHAMPS_RANK : QP_SCORE_RANK;
    return lp
      .getLeaderboard(rank)
      .then(function (res) {
        if (!res || !res.ok) return fail((res && res.message) || "读取榜单失败");
        var list = (res.data && res.data.list) || [];
        // 王朝成就榜的读取函数直接读 res.data 数组
        return ok(list.map(function (it) { return qpEntry(it, boardType); }));
      })
      .catch(function (err) {
        return fail((err && err.message) || "读取榜单失败");
      });
  }

  function readQPME() {
    var lp = platform();
    if (!lp || typeof lp.getMyLeaderboardRecord !== "function") {
      return Promise.resolve(fail("榜单能力暂不可用"));
    }
    return Promise.all([
      lp.getMyLeaderboardRecord(QP_SCORE_RANK).catch(function () { return { ok: false }; }),
      lp.getMyLeaderboardRecord(QP_CHAMPS_RANK).catch(function () { return { ok: false }; }),
    ])
      .then(function (results) {
        var scoreRes = results[0];
        var champsRes = results[1];
        if ((!scoreRes || !scoreRes.ok) && (!champsRes || !champsRes.ok)) {
          return fail((scoreRes && scoreRes.message) || (champsRes && champsRes.message) || "读取排名失败");
        }
        var scoreRecord = scoreRes && scoreRes.ok && scoreRes.data ? scoreRes.data.record : null;
        var champsRecord = champsRes && champsRes.ok && champsRes.data ? champsRes.data.record : null;
        var load = (scoreRecord || champsRecord || {}).dataLoad || {};
        var entry = null;
        if (scoreRecord || champsRecord) {
          entry = {
            achievement_score: scoreRecord ? toInt(scoreRecord.score) : toInt(load.achievementScore),
            championships: champsRecord ? toInt(champsRecord.score) : toInt(load.championships),
          };
        }
        return ok({
          scoreRank: scoreRecord ? toInt(scoreRecord.rank) : null,
          champsRank: champsRecord ? toInt(champsRecord.rank) : null,
          entry: entry,
        });
      })
      .catch(function (err) {
        return fail((err && err.message) || "读取排名失败");
      });
  }

  function submitTM(payload) {
    var lp = platform();
    if (!lp || typeof lp.submitLeaderboardScore !== "function") {
      return Promise.resolve(fail("榜单能力暂不可用"));
    }
    var base = {
      puid: localPuid(),
      lid: payload.lid,
      displayName: str(payload.displayName, "教练"),
      avatar: str(payload.avatar, ""),
      teamName: str(payload.teamName, ""),
      teamLogo: str(payload.teamLogo, ""),
      todayWins: toInt(payload.todayWins),
      weekWins: toInt(payload.weekWins),
      totalWins: toInt(payload.totalWins),
    };
    var jobs = [];
    if (base.todayWins > 0) jobs.push([tmRankType("daily"), base.todayWins]);
    if (base.weekWins > 0) jobs.push([tmRankType("weekly"), base.weekWins]);
    if (base.totalWins > 0) jobs.push([tmRankType("total"), base.totalWins]);
    if (!jobs.length) return Promise.resolve(ok({ code: 0, message: "success", data: null }));
    return Promise.all(
      jobs.map(function (job) {
        return lp.submitLeaderboardScore(job[1], job[0], base).catch(function (err) {
          return { ok: false, message: (err && err.message) || "上报战绩失败" };
        });
      })
    )
      .then(function (results) {
        var bad = null;
        for (var i = 0; i < results.length; i++) {
          if (!results[i] || !results[i].ok) {
            bad = results[i];
            break;
          }
        }
        if (bad) return fail((bad && bad.message) || "上报战绩失败");
        return ok({ code: 0, message: "success", data: null });
      })
      .catch(function (err) {
        return fail((err && err.message) || "上报战绩失败");
      });
  }

  function submitQP(payload) {
    var lp = platform();
    if (!lp || typeof lp.submitLeaderboardScore !== "function") {
      return Promise.resolve(fail("榜单能力暂不可用"));
    }
    var base = {
      puid: localPuid(),
      lid: payload.lid,
      displayName: str(payload.displayName, "教练"),
      avatar: str(payload.avatar, ""),
      teamName: str(payload.teamName, ""),
      teamLogo: str(payload.teamLogo, ""),
      season: toInt(payload.season),
      achievementScore: toInt(payload.achievementScore),
      championships: toInt(payload.championships),
    };
    var jobs = [];
    if (base.achievementScore > 0) jobs.push([QP_SCORE_RANK, base.achievementScore]);
    if (base.championships > 0) jobs.push([QP_CHAMPS_RANK, base.championships]);
    if (!jobs.length) return Promise.resolve(ok({ code: 0, message: "success", data: null }));
    return Promise.all(
      jobs.map(function (job) {
        return lp.submitLeaderboardScore(job[1], job[0], base).catch(function (err) {
          return { ok: false, message: (err && err.message) || "上报成就失败" };
        });
      })
    )
      .then(function (results) {
        var bad = null;
        for (var i = 0; i < results.length; i++) {
          if (!results[i] || !results[i].ok) {
            bad = results[i];
            break;
          }
        }
        if (bad) return fail((bad && bad.message) || "上报成就失败");
        return ok({ code: 0, message: "success", data: null });
      })
      .catch(function (err) {
        return fail((err && err.message) || "上报成就失败");
      });
  }

  function mapRequest(options) {
    if (!options || typeof options.url !== "string") return null;

    var url;
    try {
      url = new global.URL(options.url, global.location.href);
    } catch (e) {
      return null;
    }

    var path = url.pathname;
    var method = String(options.method || "GET").toUpperCase();
    var envId = String(options.envId || "");
    var isTM = envId.indexOf(TM_HOST) >= 0 || url.hostname.indexOf(TM_HOST) >= 0;
    var isQP = envId.indexOf(QP_HOST) >= 0 || url.hostname.indexOf(QP_HOST) >= 0;

    // Lamps 内不直连外部业务后端：只处理 CloudBase 榜单，其余明确返回不可用。
    if (!isTM && !isQP) {
      if (envId || /tcloudbase\.com$/.test(url.hostname)) return Promise.resolve(fail("该功能暂不可用"));
      return null;
    }

    if (path.indexOf("/player-influence") >= 0) {
      return Promise.resolve(fail("球员影响力榜暂未接入"));
    }
    if (path.indexOf("/api/leaderboard") < 0) {
      return Promise.resolve(fail("该功能暂不可用"));
    }

    if (method === "GET" && /\/api\/leaderboard$/.test(path)) {
      if (isTM) return readTMList(url.searchParams.get("mode") || "total");
      return readQPList(url.searchParams.get("type") || "score");
    }
    if (method === "GET" && /\/api\/leaderboard\/me$/.test(path)) {
      if (isTM) return readTMMe(url.searchParams.get("mode") || "total");
      return readQPME();
    }
    if (method === "GET" && /\/api\/leaderboard\/player$/.test(path)) {
      // Lamps 榜单不支持按 puid 查他人；返回空记录让 UI 自行降级。
      return Promise.resolve(ok(null));
    }
    if (method === "POST" && /\/api\/leaderboard\/submit$/.test(path)) {
      var data = options.data || {};
      if (isTM) return submitTM(data);
      return submitQP(data);
    }
    return Promise.resolve(fail("该功能暂不可用"));
  }

  CA.cloud.request = function (options) {
    var mapped = null;
    try {
      mapped = mapRequest(options || {});
    } catch (e) {
      mapped = null;
    }
    if (mapped) return mapped;
    return originalRequest.call(CA.cloud, options);
  };
})(typeof window !== "undefined" ? window : globalThis);
