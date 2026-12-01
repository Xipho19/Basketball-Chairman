/**
 * Lamps 云存档：完整快照同步。
 * 快照内容：localStorage 游戏键 + IndexedDB league1 / meta。
 * 启动时先读云端（云端优先），由 index.html 延迟加载 gen-loader 保证先恢复再开局。
 * 上传：检测到游戏写入 localStorage 后防抖上传，切后台/关闭页面补传，另有 10 分钟兜底。
 */
(function (global) {
  "use strict";

  var SNAPSHOT_FLAG = 1;
  var MARKER_KEY = "__lamps_cloud_saved_at";
  // 2026.11 起新增多存档 league2..7、对战/生涯（同属 league<N>）与 cm-dev-storage，
  // 这里改为动态发现，避免只备份 league1/meta 丢档。
  var DB_NAMES = ["league1", "meta"];
  function discoverDbNames() {
    try {
      if (!global.indexedDB || typeof global.indexedDB.databases !== "function") {
        return Promise.resolve(DB_NAMES);
      }
      return global.indexedDB
        .databases()
        .then(function (list) {
          var names = [];
          (list || []).forEach(function (item) {
            var name = item && item.name;
            if (typeof name !== "string") return;
            if (/^league\d+$/.test(name) || name === "meta" || name === "cm-dev-storage") {
              names.push(name);
            }
          });
          if (names.indexOf("meta") === -1 && DB_NAMES.indexOf("meta") !== -1) names.push("meta");
          return names.length ? names : DB_NAMES;
        })
        .catch(function () {
          return DB_NAMES;
        });
    } catch (e) {
      return Promise.resolve(DB_NAMES);
    }
  }
  var GAME_KEY_PREFIXES = ["project-ai-", "cb_storage:", "qps_", "qpt", "qpK", "cm-"];
  var MIN_UPLOAD_INTERVAL_MS = 2 * 60 * 1000;
  var DEBOUNCE_MS = 20 * 1000;
  var PERIODIC_MS = 15 * 60 * 1000;
  var READ_TIMEOUT_MS = 8000;
  var LOG = "[LampsCloudSave]";

  var state = {
    restoring: false,
    dirty: false,
    saving: false,
    lastUploadAt: 0,
    debounceTimer: 0,
    gateDone: false,
    cloudDisabled: false,
    hooked: false,
    periodicTimer: 0,
    bootAt: Date.now(),
    lastFp: null,
    pendingFp: null,
  };

  function log() {
    try {
      var args = Array.prototype.slice.call(arguments);
      args.unshift(LOG);
      console.log.apply(console, args);
    } catch (e) {}
  }

  function inLamps() {
    try {
      return /LampsSDK/i.test(global.navigator && global.navigator.userAgent ? global.navigator.userAgent : "");
    } catch (e) {
      return false;
    }
  }

  function platform() {
    return global.LampsPlatform;
  }

  function hasCapability() {
    var p = platform();
    return !!(p && typeof p.getGameProgress === "function" && typeof p.saveGameProgress === "function");
  }

  function isGameKey(key) {
    if (!key || key === MARKER_KEY) return false;
    for (var i = 0; i < GAME_KEY_PREFIXES.length; i++) {
      if (key.indexOf(GAME_KEY_PREFIXES[i]) === 0) return true;
    }
    return false;
  }

  // 只把真正的进度写入当作上传信号，避免启动时写偏好键也触发大文件上传。
  function isTriggerKey(key) {
    if (!key) return false;
    if (key.indexOf("project-ai-") === 0) return true;
    if (key.indexOf("qps_") === 0) return true;
    // 新版（2026.11.12+）对战/王朝/生涯的云存档都走 ColorboxAI.cloudSave，
    // 落盘键形如 cb_storage:app_074d741388:cloudsave__tm_save__* / qp_cloud_save__* /
    // cm_cloud_save__* / tm_meta__* / qp_cloud_meta__* / cm_meta__*。
    // 这些才是新版的真实存档写入，必须触发快照上传。
    if (key.indexOf(":cloudsave__") >= 0) return true;
    return /:qp_ui__quickPlayLid$/.test(key);
  }

  // ---------- overlay ----------
  var overlayEl = null;
  var overlayTextEl = null;
  var overlayActionsEl = null;

  function ensureOverlay() {
    if (overlayEl || !global.document) return;
    var el = global.document.createElement("div");
    el.setAttribute("data-lamps-cloud-save", "1");
    el.style.cssText =
      "position:fixed;inset:0;z-index:2147483647;display:flex;flex-direction:column;" +
      "align-items:center;justify-content:center;background:#0d0d12;color:#f5f5f7;" +
      "font-family:-apple-system,BlinkMacSystemFont,'Segoe UI','PingFang SC','Microsoft YaHei',sans-serif;" +
      "font-size:15px;line-height:1.7;text-align:center;padding:24px;box-sizing:border-box;";
    var text = global.document.createElement("div");
    text.style.cssText = "max-width:320px;";
    var actions = global.document.createElement("div");
    actions.style.cssText = "display:none;margin-top:18px;gap:10px;";
    el.appendChild(text);
    el.appendChild(actions);
    (global.document.body || global.document.documentElement).appendChild(el);
    overlayEl = el;
    overlayTextEl = text;
    overlayActionsEl = actions;
  }

  function setOverlayText(text) {
    ensureOverlay();
    if (overlayTextEl) overlayTextEl.textContent = text;
  }

  function hideOverlay() {
    if (overlayEl && overlayEl.parentNode) {
      overlayEl.parentNode.removeChild(overlayEl);
    }
    overlayEl = null;
    overlayTextEl = null;
    overlayActionsEl = null;
  }

  function showOverlayError(text, onRetry, onLocalOnly) {
    setOverlayText(text);
    if (!overlayActionsEl) return;
    overlayActionsEl.style.display = "flex";
    overlayActionsEl.innerHTML = "";
    function button(label, handler) {
      var b = global.document.createElement("button");
      b.textContent = label;
      b.style.cssText =
        "padding:9px 18px;border-radius:10px;border:0;font-size:14px;cursor:pointer;" +
        "background:#ff7f2a;color:#fff;font-weight:600;";
      b.onclick = handler;
      overlayActionsEl.appendChild(b);
    }
    button("重试", onRetry);
    button("仅用本机", onLocalOnly);
  }

  // ---------- binary helpers ----------
  function bytesToBase64(bytes) {
    var chunk = 0x8000;
    var parts = [];
    for (var i = 0; i < bytes.length; i += chunk) {
      parts.push(String.fromCharCode.apply(null, bytes.subarray(i, Math.min(i + chunk, bytes.length))));
    }
    return global.btoa(parts.join(""));
  }

  function base64ToBytes(text) {
    var bin = global.atob(text);
    var out = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  function gzipBytes(bytes) {
    if (typeof global.CompressionStream === "undefined") return Promise.resolve(null);
    try {
      var stream = new global.Blob([bytes]).stream().pipeThrough(new global.CompressionStream("gzip"));
      return new global.Response(stream)
        .arrayBuffer()
        .then(function (buf) {
          return new Uint8Array(buf);
        })
        .catch(function () {
          return null;
        });
    } catch (e) {
      return Promise.resolve(null);
    }
  }

  function gunzipBytes(bytes) {
    var stream = new global.Blob([bytes]).stream().pipeThrough(new global.DecompressionStream("gzip"));
    return new global.Response(stream).arrayBuffer().then(function (buf) {
      return new Uint8Array(buf);
    });
  }

  // ---------- IndexedDB helpers ----------
  function openDb(name, version) {
    return new Promise(function (resolve, reject) {
      try {
        var req = version ? global.indexedDB.open(name, version) : global.indexedDB.open(name);
        req.onsuccess = function () {
          resolve(req.result);
        };
        req.onerror = function () {
          reject(req.error || new Error("indexedDB open failed"));
        };
        req.onblocked = function () {
          reject(new Error("indexedDB open blocked"));
        };
      } catch (e) {
        reject(e);
      }
    });
  }

  function requestToPromise(req) {
    return new Promise(function (resolve, reject) {
      req.onsuccess = function () {
        resolve(req.result);
      };
      req.onerror = function () {
        reject(req.error || new Error("indexedDB request failed"));
      };
    });
  }

  function dbExists(name) {
    try {
      if (global.indexedDB.databases) {
        return global.indexedDB.databases().then(function (list) {
          return (list || []).some(function (d) {
            return d && d.name === name;
          });
        });
      }
    } catch (e) {}
    return Promise.resolve(true);
  }

  function readStore(db, storeName) {
    var tx = db.transaction(storeName, "readonly");
    var store = tx.objectStore(storeName);
    var keyPath = store.keyPath;
    var autoIncrement = store.autoIncrement;
    var indexes = [];
    for (var i = 0; i < store.indexNames.length; i++) {
      var ix = store.index(store.indexNames[i]);
      indexes.push({
        name: ix.name,
        keyPath: ix.keyPath,
        unique: !!ix.unique,
        multiEntry: !!ix.multiEntry,
      });
    }
    var valuesPromise = requestToPromise(store.getAll());
    var keysPromise = keyPath == null ? requestToPromise(store.getAllKeys()) : Promise.resolve(null);
    return Promise.all([valuesPromise, keysPromise]).then(function (out) {
      var values = out[0] || [];
      var keys = out[1];
      var records = [];
      for (var j = 0; j < values.length; j++) {
        if (keys) records.push({ k: keys[j], v: values[j] });
        else records.push({ v: values[j] });
      }
      return {
        keyPath: keyPath,
        autoIncrement: autoIncrement,
        indexes: indexes,
        records: records,
      };
    });
  }

  function readDatabase(name) {
    return dbExists(name).then(function (exists) {
      if (!exists) return null;
      return openDb(name).then(function (db) {
        var version = db.version;
        var storeNames = [];
        for (var i = 0; i < db.objectStoreNames.length; i++) storeNames.push(db.objectStoreNames[i]);
        var schema = { version: version, stores: {} };
        var chain = Promise.resolve();
        storeNames.forEach(function (storeName) {
          chain = chain.then(function () {
            return readStore(db, storeName).then(function (storeSchema) {
              schema.stores[storeName] = storeSchema;
            });
          });
        });
        return chain.then(function () {
          db.close();
          return schema;
        });
      });
    });
  }

  function collectSnapshot() {
    var snapshot = { v: SNAPSHOT_FLAG, savedAt: Date.now(), ls: {}, dbs: {} };
    try {
      for (var i = 0; i < global.localStorage.length; i++) {
        var key = global.localStorage.key(i);
        if (isGameKey(key)) {
          var value = global.localStorage.getItem(key);
          if (value != null) snapshot.ls[key] = value;
        }
      }
    } catch (e) {}
    var chain = discoverDbNames().then(function (dbNames) {
      var dbChain = Promise.resolve();
      dbNames.forEach(function (name) {
        dbChain = dbChain
          .then(function () {
            return readDatabase(name);
          })
          .then(function (schema) {
            if (schema) snapshot.dbs[name] = schema;
          })
          .catch(function (err) {
            log("read db failed", name, err && err.message);
          });
      });
      return dbChain;
    });
    return chain.then(function () {
      return snapshot;
    });
  }

  function recreateStoreSchema(db, storeName, storeSchema) {
    var options = {};
    if (storeSchema.keyPath != null && storeSchema.keyPath !== "") options.keyPath = storeSchema.keyPath;
    if (storeSchema.autoIncrement) options.autoIncrement = true;
    var store = db.createObjectStore(storeName, options);
    (storeSchema.indexes || []).forEach(function (ix) {
      try {
        store.createIndex(ix.name, ix.keyPath, { unique: !!ix.unique, multiEntry: !!ix.multiEntry });
      } catch (e) {}
    });
  }

  function writeDatabase(name, schema) {
    return dbExists(name).then(function (exists) {
      if (exists) {
        return openDb(name).then(function (db) {
          var storeNames = [];
          for (var i = 0; i < db.objectStoreNames.length; i++) storeNames.push(db.objectStoreNames[i]);
          var chain = Promise.resolve();
          storeNames.forEach(function (storeName) {
            chain = chain.then(function () {
              return new Promise(function (resolve) {
                try {
                  var tx = db.transaction(storeName, "readwrite");
                  tx.objectStore(storeName).clear();
                  tx.oncomplete = resolve;
                  tx.onerror = resolve;
                  tx.onabort = resolve;
                } catch (e) {
                  resolve();
                }
              });
            });
          });
          return chain.then(function () {
            return writeRecords(db, schema);
          }).then(function () {
            db.close();
          });
        });
      }
      var version = schema.version || 1;
      return new Promise(function (resolve, reject) {
        var req = global.indexedDB.open(name, version);
        req.onupgradeneeded = function () {
          var db = req.result;
          Object.keys(schema.stores || {}).forEach(function (storeName) {
            recreateStoreSchema(db, storeName, schema.stores[storeName]);
          });
        };
        req.onsuccess = function () {
          var db = req.result;
          writeRecords(db, schema).then(function () {
            db.close();
            resolve();
          });
        };
        req.onerror = function () {
          reject(req.error || new Error("create db failed"));
        };
      });
    });
  }

  function writeRecords(db, schema) {
    var stores = Object.keys(schema.stores || {});
    var chain = Promise.resolve();
    stores.forEach(function (storeName) {
      var storeSchema = schema.stores[storeName];
      var records = storeSchema.records || [];
      if (!records.length) return;
      chain = chain.then(function () {
        return new Promise(function (resolve) {
          try {
            var tx = db.transaction(storeName, "readwrite");
            var store = tx.objectStore(storeName);
            for (var i = 0; i < records.length; i++) {
              try {
                if (records[i].k != null && storeSchema.keyPath == null) {
                  store.put(records[i].v, records[i].k);
                } else {
                  store.put(records[i].v);
                }
              } catch (e) {}
            }
            tx.oncomplete = resolve;
            tx.onerror = resolve;
            tx.onabort = resolve;
          } catch (e) {
            resolve();
          }
        });
      });
    });
    return chain;
  }

  function restoreSnapshot(snapshot) {
    state.restoring = true;
    return Promise.resolve()
      .then(function () {
        var ls = snapshot.ls || {};
        Object.keys(ls).forEach(function (key) {
          try {
            global.localStorage.setItem(key, ls[key]);
          } catch (e) {}
        });
      })
      .then(function () {
        var chain = Promise.resolve();
        Object.keys(snapshot.dbs || {}).forEach(function (name) {
          chain = chain.then(function () {
            return writeDatabase(name, snapshot.dbs[name]);
          });
        });
        return chain;
      })
      .then(function () {
        try {
          global.localStorage.setItem(MARKER_KEY, String(snapshot.savedAt || 0));
        } catch (e) {}
      })
      .then(function () {
        state.restoring = false;
        log("restore done", snapshot.savedAt);
      })
      .catch(function (err) {
        state.restoring = false;
        throw err;
      });
  }

  // ---------- save ----------
  function hashString(text) {
    var hash = 5381;
    for (var i = 0; i < text.length; i++) {
      hash = ((hash << 5) + hash + text.charCodeAt(i)) | 0;
    }
    return hash;
  }

  function fingerprintValues(teamStats, gameAttributes) {
    try {
      return hashString(JSON.stringify(teamStats || []) + "|" + JSON.stringify(gameAttributes || []));
    } catch (e) {
      return null;
    }
  }

  function fingerprintFromSnapshot(snapshot) {
    try {
      var league = snapshot.dbs && snapshot.dbs.league1 && snapshot.dbs.league1.stores;
      if (!league) return null;
      var values = function (storeName) {
        var store = league[storeName];
        if (!store || !store.records) return [];
        return store.records.map(function (record) {
          return record.v;
        });
      };
      return fingerprintValues(values("teamStats"), values("gameAttributes"));
    } catch (e) {
      return null;
    }
  }

  function readFingerprint() {
    return openDb("league1")
      .then(function (db) {
        return Promise.all([
          requestToPromise(db.transaction("teamStats", "readonly").objectStore("teamStats").getAll()),
          requestToPromise(db.transaction("gameAttributes", "readonly").objectStore("gameAttributes").getAll()),
        ])
          .then(function (out) {
            db.close();
            return fingerprintValues(out[0], out[1]);
          })
          .catch(function () {
            try {
              db.close();
            } catch (e) {}
            return null;
          });
      })
      .catch(function () {
        return null;
      });
  }

  function buildPayload() {
    return collectSnapshot().then(function (snapshot) {
      state.pendingFp = fingerprintFromSnapshot(snapshot);
      var bytes = new global.TextEncoder().encode(JSON.stringify(snapshot));
      return gzipBytes(bytes).then(function (gz) {
        if (gz) {
          return {
            __lampsCloudSave: SNAPSHOT_FLAG,
            savedAt: snapshot.savedAt,
            enc: "gzip",
            data: bytesToBase64(gz),
          };
        }
        return {
          __lampsCloudSave: SNAPSHOT_FLAG,
          savedAt: snapshot.savedAt,
          enc: "raw",
          data: bytesToBase64(bytes),
        };
      });
    });
  }

  function uploadNow(reason) {
    if (state.cloudDisabled || state.saving || !state.gateDone) return Promise.resolve();
    if (!hasCapability()) return Promise.resolve();
    state.saving = true;
    return buildPayload()
      .then(function (payload) {
        return platform()
          .saveGameProgress(payload)
          .then(function (res) {
            if (res && res.ok && res.data) {
              state.dirty = false;
              state.lastUploadAt = Date.now();
              state.lastFp = state.pendingFp;
              try {
                global.localStorage.setItem(MARKER_KEY, String(payload.savedAt));
              } catch (e) {}
              log("upload ok", reason, payload.enc, payload.data.length);
            } else {
              // 失败不自动循环重试：等下一次进度写入、切后台或下一次启动再试。
              state.dirty = false;
              state.lastUploadAt = Date.now();
              log("upload failed", reason, res && res.message);
            }
          });
      })
      .catch(function (err) {
        state.dirty = false;
        state.lastUploadAt = Date.now();
        log("upload error", reason, err && err.message);
      })
      .then(function () {
        state.saving = false;
      });
  }

  function scheduleSave(reason) {
    if (state.restoring || state.cloudDisabled || state.saving) return;
    state.dirty = true;
    if (state.debounceTimer) return;
    var wait = DEBOUNCE_MS;
    var sinceLast = Date.now() - state.lastUploadAt;
    if (state.lastUploadAt && sinceLast < MIN_UPLOAD_INTERVAL_MS) {
      wait = Math.max(wait, MIN_UPLOAD_INTERVAL_MS - sinceLast);
    }
    state.debounceTimer = global.setTimeout(function () {
      state.debounceTimer = 0;
      if (state.dirty) uploadNow(reason || "debounce");
    }, wait);
  }

  function hookStorage() {
    if (state.hooked) return;
    state.hooked = true;
    try {
      var originalSetItem = global.Storage.prototype.setItem;
      global.Storage.prototype.setItem = function (key, value) {
        var result = originalSetItem.apply(this, arguments);
        try {
          if (this === global.localStorage && isTriggerKey(String(key))) {
            scheduleSave("storage");
          }
        } catch (e) {}
        return result;
      };
    } catch (e) {}
    try {
      global.document.addEventListener("visibilitychange", function () {
        if (global.document.visibilityState === "hidden") uploadNow("hidden");
      });
      global.addEventListener("pagehide", function () {
        uploadNow("pagehide");
      });
    } catch (e) {}
    state.periodicTimer = global.setInterval(function () {
      if (global.document.visibilityState !== "visible") return;
      var since = state.lastUploadAt || state.bootAt || Date.now();
      if (state.dirty || Date.now() - since > PERIODIC_MS) {
        uploadNow("periodic");
      }
    }, 60 * 1000);
    // 模拟比赛等进度只写 IndexedDB，用轻量指纹轮询补上变更检测。
    global.setInterval(function () {
      if (global.document.visibilityState !== "visible") return;
      if (!state.gateDone || state.cloudDisabled || state.restoring || state.saving) return;
      readFingerprint().then(function (fp) {
        if (fp == null) return;
        if (state.lastFp == null) {
          state.lastFp = fp;
          return;
        }
        if (fp !== state.lastFp) {
          state.lastFp = fp;
          scheduleSave("idb-change");
        }
      });
    }, 45 * 1000);
  }

  // ---------- gate ----------
  function timeoutPromise(promise, ms) {
    return new Promise(function (resolve) {
      var done = false;
      var timer = global.setTimeout(function () {
        if (done) return;
        done = true;
        resolve({ __timeout: true });
      }, ms);
      Promise.resolve(promise).then(
        function (value) {
          if (done) return;
          done = true;
          global.clearTimeout(timer);
          resolve(value);
        },
        function (err) {
          if (done) return;
          done = true;
          global.clearTimeout(timer);
          resolve({ __error: err });
        }
      );
    });
  }

  function readCloudProgress() {
    return timeoutPromise(platform().getGameProgress(), READ_TIMEOUT_MS);
  }

  function startGame(callback) {
    state.gateDone = true;
    hideOverlay();
    try {
      callback();
    } catch (e) {
      log("start callback failed", e && e.message);
    }
    global.setTimeout(function () {
      readFingerprint().then(function (fp) {
        if (fp != null) state.lastFp = fp;
      });
    }, 5000);
  }

  function finishWithLocalOnly(callback) {
    state.cloudDisabled = true;
    log("cloud disabled for this session");
    startGame(callback);
  }

  function runGate(callback) {
    // tab 切换触发的整页重载：本地存档已是最新，跳过云同步等待
    var __tabReload = false;
    try { __tabReload = !!sessionStorage.getItem("__hp_tab_target"); } catch (e) {}
    if (__tabReload) {
      try { hookStorage(); } catch (e) {}
      startGame(callback);
      return;
    }
    if (!inLamps() || !hasCapability()) {
      state.gateDone = true;
      callback();
      return;
    }
    hookStorage();
    setOverlayText("正在同步云存档…");
    var retry = function () {
      hideOverlay();
      setOverlayText("正在同步云存档…");
      runGate(callback);
    };
    readCloudProgress().then(function (res) {
      if (!res || res.__timeout || res.__error || !res.ok) {
        log("cloud read failed", res && (res.message || res.__timeout ? "timeout" : "error"));
        showOverlayError(
          "云存档连接失败，请检查网络后重试。",
          retry,
          function () {
            finishWithLocalOnly(callback);
          }
        );
        return;
      }
      var record = res.data && res.data.record;
      var payload = record && record.gamePayload;
      var hasCloud = !!(payload && payload.__lampsCloudSave === SNAPSHOT_FLAG && payload.data);
      if (!hasCloud) {
        startGame(callback);
        state.dirty = true;
        scheduleSave("initial");
        return;
      }
      var cloudSavedAt = Number(payload.savedAt) || 0;
      var localMarker = Number(global.localStorage.getItem(MARKER_KEY) || 0);
      if (cloudSavedAt > localMarker) {
        setOverlayText("正在恢复云存档…");
        var bytes = base64ToBytes(payload.data);
        var rawPromise = payload.enc === "gzip" ? gunzipBytes(bytes) : Promise.resolve(bytes);
        rawPromise
          .then(function (raw) {
            var snapshot = JSON.parse(new global.TextDecoder().decode(raw));
            return restoreSnapshot(snapshot);
          })
          .then(function () {
            startGame(callback);
          })
          .catch(function (err) {
            log("restore failed", err && err.message);
            showOverlayError(
              "云存档恢复失败，请重试或改用本机存档。",
              retry,
              function () {
                finishWithLocalOnly(callback);
              }
            );
          });
        return;
      }
      startGame(callback);
      if (!localMarker) {
        state.dirty = true;
        scheduleSave("initial");
      }
    });
  }

  global.__LampsCloudSave = {
    startGate: runGate,
    flush: function () {
      return uploadNow("manual");
    },
  };
})(typeof window !== "undefined" ? window : globalThis);
