/* 剧情弹窗引擎（弹窗交付，不走收件箱）。 */
(function () {
  "use strict";
  if (typeof window === "undefined" || typeof document === "undefined") return;

  var STORIES = window.__QP_STORIES__ || [];
  var CAREER = window.__QP_CAREER__ || {
    offerAfterSeasons: 10,
    forceAfterSeasons: 20,
    offer: { tag: "生涯 · 十字路口", title: "还要继续吗？", body: "你已经执教了{seasons}个赛季。" },
    forced: { tag: "生涯 · 终点", title: "是时候说再见了", body: "在长达{seasons}个赛季的奋战后，你决定回归生活。" },
    grades: { S: { name: "传奇名帅", text: "" }, A: { name: "冠军教头", text: "" }, B: { name: "合格主帅", text: "" }, C: { name: "平凡过客", text: "" } }
  };
  var busy = false;
  var readyAt = Date.now() + 8000;
  var localSeen = {};
  var lastCtx = null;

  function localKey(lid) { return "qps_story_" + lid; }
  function loadLocal(lid) {
    try {
      var raw = localStorage.getItem(localKey(lid));
      return raw ? JSON.parse(raw) : null;
    } catch (e) { return null; }
  }
  function saveLocal(lid, st) {
    try { localStorage.setItem(localKey(lid), JSON.stringify(st)); } catch (e) {}
  }
  function mergeState(base, local) {
    var out = base || { v: 1, flags: {}, seen: [], arcs: {}, pending: [], history: [] };
    if (!local) return out;
    out.flags = Object.assign({}, out.flags || {}, local.flags || {});
    out.seen = Array.from(new Set([].concat(out.seen || [], local.seen || [])));
    out.arcs = Object.assign({}, out.arcs || {}, local.arcs || {});
    out.history = (out.history || []).slice();
    (local.history || []).forEach(function (h) {
      var dup = out.history.some(function (x) { return x.id === h.id && x.choice === h.choice; });
      if (!dup) out.history.push(h);
    });
    return out;
  }

  function bridge() {
    return window.__QP_STORY_BRIDGE__;
  }

  function isSafe() {
    try {
      var p = location.pathname || "";
      // 只在中心页弹剧情，避免打断阵容、财务、交易等操作
      if (!/\/quick_play\/\d+\/?$/.test(p)) return false;
      if (document.visibilityState && document.visibilityState !== "visible") return false;
      if (document.querySelector(".qpt-root")) return false;
      if (document.querySelector(".qp-story-mask")) return false;
      if (document.querySelector(".qp-mod-pop,.qp-tb-modal-mask,.qp-hiring-overlay,.qp-compare-popup,.qp-ld-enter,.qp-pk-grid,[role='dialog']")) return false;
      if (!document.querySelector(".qp-root")) return false;
      return true;
    } catch (e) { return false; }
  }

  function callContext() {
    var b = bridge();
    if (!b || typeof b.call !== "function") return Promise.resolve(null);
    return b.call("actions", "qpStoryContext").catch(function () { return null; });
  }

  function val(ctx, key) {
    if (key === "last10") return (ctx.last10Wins || 0) + "胜" + (ctx.last10Losses || 0) + "负";
    if (key === "streak") return ctx.streak > 0 ? ctx.streak + "连胜" : (ctx.streak < 0 ? (-ctx.streak) + "连败" : "无");
    if (ctx[key] === undefined || ctx[key] === null) return "";
    return String(ctx[key]);
  }

  function fill(text, ctx) {
    var roles = (ctx && ctx.roles) || {};
    return String(text || "").replace(/\{(\w+)\}/g, function (m, k) {
      if (roles[k] && roles[k].name) return roles[k].name;
      if (k === "injuredGames") return String((roles.injured && roles.injured.gamesRemaining) || 0);
      if (k === "availableCount") return String(ctx.availableCount == null ? "" : ctx.availableCount);
      if (k === "youngPts") return String(ctx.youngPts == null ? 0 : ctx.youngPts);
      if (k === "teamName") return ctx.teamName || "";
      if (k === "teamCity") return ctx.teamCity || "";
      if (k === "teamAbbrev") return ctx.teamAbbrev || "";
      if (k === "coachTitle") return ctx.coachTitle || "";
      if (k === "season") return String(ctx.season || "");
      if (k === "seasons") return String(ctx.seasonsCoached || (ctx.career && ctx.career.seasons) || 0);
      if (k === "rank") return String(ctx.rank || "");
      if (k === "gamesBehind") return String(ctx.gamesBehind || 0);
      if (k === "lossStreak") return String(ctx.lossStreak || 0);
      if (k === "wins") return String(ctx.wins || 0);
      if (k === "losses") return String(ctx.losses || 0);
      if (k === "gamesLeft") return String(ctx.gamesLeft || 0);
      if (k === "last10") return val(ctx, "last10");
      if (k === "streak") return val(ctx, "streak");
      var v = val(ctx, k);
      return v !== "" ? v : m;
    });
  }

  function test(when, ctx, state) {
    if (!when) return true;
    if (when.all) return when.all.every(function (c) { return test(c, ctx, state); });
    if (when.any) return when.any.some(function (c) { return test(c, ctx, state); });
    if (when.not) return !test(when.not, ctx, state);
    if (when.flag) return !!(state.flags && state.flags[when.flag]);
    if (when.notFlag) return !(state.flags && state.flags[when.notFlag]);
    for (var k in when) {
      if (!Object.prototype.hasOwnProperty.call(when, k)) continue;
      var op = when[k], v = ctx[k];
      if (!op || typeof op !== "object") continue;
      if (op.eq !== undefined) return v === op.eq;
      if (op.neq !== undefined) return v !== op.neq;
      if (op.gte !== undefined) return Number(v) >= op.gte;
      if (op.lte !== undefined) return Number(v) <= op.lte;
      if (op.gt !== undefined) return Number(v) > op.gt;
      if (op.lt !== undefined) return Number(v) < op.lt;
      if (op.in) return op.in.indexOf(v) >= 0;
    }
    return false;
  }

  function seen(ctx, id) {
    if (localSeen[id]) return true;
    var st = ctx && ctx.qpStory;
    return !!(st && Array.isArray(st.seen) && st.seen.indexOf(id) >= 0);
  }

  function mk(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  function addBody(card, text) {
    String(text || "").split(/\n+/).forEach(function (p) {
      if (p.trim()) card.appendChild(mk("p", "qp-story-body", p));
    });
  }

  function effectChips(choice, ctx) {
    var out = [];
    var fx = choice.effects || {};
    function num(v) { return (v > 0 ? "+" : "") + v; }
    if (typeof fx.boardTrust === "number") out.push(["董事会信任", num(fx.boardTrust)]);
    if (typeof fx.mediaRelations === "number") out.push(["媒体关系", num(fx.mediaRelations)]);
    if (typeof fx.cash === "number") out.push(["现金", num(fx.cash) + "万"]);
    if (typeof fx.coachScore === "number") out.push(["教练积分", num(fx.coachScore)]);
    if (typeof fx.teamMood === "number") out.push(["更衣室气氛", num(fx.teamMood)]);
    var roles = ctx.roles || {};
    function roleChips(map, label) {
      if (!map) return;
      for (var k in map) {
        if (!Object.prototype.hasOwnProperty.call(map, k)) continue;
        var name = (roles[k] && roles[k].name) || k;
        out.push([name + label, num(map[k])]);
      }
    }
    roleChips(fx.loyalty, " 忠诚度");
    roleChips(fx.mood, " 心情");
    return out;
  }

  function buildPayload(story, choice, ctx) {
    var fx = choice.effects || {};
    var roles = ctx.roles || {};
    var payload = {
      storyId: story.id,
      choiceId: choice.id,
      flags: choice.flags || [],
      nextBeat: choice.next || null,
      effects: {}
    };
    if (typeof fx.boardTrust === "number") payload.effects.boardTrust = fx.boardTrust;
    if (typeof fx.mediaRelations === "number") payload.effects.mediaRelations = fx.mediaRelations;
    if (typeof fx.cash === "number") payload.effects.cash = fx.cash;
    if (typeof fx.coachScore === "number") payload.effects.coachScore = fx.coachScore;
    var loyalty = [];
    function pushRole(map) {
      if (!map) return;
      for (var k in map) {
        if (!Object.prototype.hasOwnProperty.call(map, k)) continue;
        var r = roles[k];
        if (r && r.pid != null) loyalty.push({ pid: r.pid, delta: map[k] });
      }
    }
    pushRole(fx.loyalty);
    pushRole(fx.mood);
    if (typeof fx.teamMood === "number" && Array.isArray(ctx.rosterPids)) {
      ctx.rosterPids.forEach(function (pid) { loyalty.push({ pid: pid, delta: fx.teamMood }); });
    }
    if (loyalty.length) payload.effects.playerLoyalty = loyalty;
    return payload;
  }

  function show(story, ctx) {
    busy = true;
    var mask = mk("div", "qp-story-mask");
    var card = mk("div", "qp-story-card");
    var tag = mk("div", "qp-story-tag", fill(story.tag || "剧情", ctx));
    var title = mk("h3", "qp-story-title", fill(story.title, ctx));
    card.appendChild(tag);
    card.appendChild(title);
    addBody(card, fill(story.body, ctx));

    var list = mk("div", "qp-story-choices");
    var footer = mk("div", "qp-story-footer");
    var defer = mk("button", "qp-story-defer", "稍后处理");
    defer.type = "button";

    function close() {
      try { mask.remove(); } catch (e) {}
      busy = false;
      readyAt = Date.now() + 45000;
    }

    function renderChoices() {
      list.textContent = "";
      story.choices.forEach(function (choice) {
        var b = mk("button", "qp-story-choice");
        b.type = "button";
        var l = mk("span", "qp-story-choice-label", fill(choice.label, ctx));
        var h = mk("span", "qp-story-choice-hint", fill(choice.hint || "", ctx));
        b.appendChild(l);
        if (choice.hint) b.appendChild(h);
        b.addEventListener("click", function () {
          if (b.disabled) return;
          Array.prototype.forEach.call(list.querySelectorAll("button"), function (x) { x.disabled = true; });
          var payload = buildPayload(story, choice, ctx);
          var b2 = bridge();
          if (!b2 || typeof b2.call !== "function") { showError("剧情服务未就绪"); return; }
          b2.call("actions", "qpStoryCommit", payload).then(function (res) {
            if (!res || res.ok === false) { showError((res && res.message) || "剧情提交失败"); return; }
            localSeen[story.id] = true;
            try {
              var lst = loadLocal(ctx.lid) || { v: 1, flags: {}, seen: [], arcs: {}, pending: [], history: [] };
              lst.flags = lst.flags || {};
              lst.seen = lst.seen || [];
              lst.history = lst.history || [];
              if (lst.seen.indexOf(story.id) < 0) lst.seen.push(story.id);
              (choice.flags || []).forEach(function (f) { lst.flags[f] = true; });
              lst.history.push({ id: story.id, choice: choice.id, season: ctx.season });
              saveLocal(ctx.lid, lst);
            } catch (e) {}
            showResult(choice);
          }).catch(function (err) { showError(String(err && err.message || err)); });
        });
        list.appendChild(b);
      });
    }

    function showResult(choice) {
      card.textContent = "";
      card.appendChild(mk("div", "qp-story-tag", "剧情结果"));
      card.appendChild(mk("h3", "qp-story-title", fill(story.title, ctx)));
      addBody(card, fill(choice.result || "", ctx));
      var chips = effectChips(choice, ctx);
      if (chips.length) {
        var box = mk("div", "qp-story-effects");
        chips.forEach(function (pair) {
          var chip = mk("div", "qp-story-chip");
          chip.appendChild(mk("span", "qp-story-chip-k", pair[0]));
          chip.appendChild(mk("span", "qp-story-chip-v", pair[1]));
          box.appendChild(chip);
        });
        card.appendChild(box);
      }
      var done = mk("button", "qp-story-done", "继续");
      done.type = "button";
      done.addEventListener("click", close);
      card.appendChild(done);
      done.focus();
    }

    function showError(msg) {
      var e = card.querySelector(".qp-story-error");
      if (!e) { e = mk("div", "qp-story-error"); card.appendChild(e); }
      e.textContent = msg;
      Array.prototype.forEach.call(list.querySelectorAll("button"), function (x) { x.disabled = false; });
    }

    renderChoices();
    card.appendChild(list);
    if (story.priority < 100) {
      defer.addEventListener("click", function () { close(); readyAt = Date.now() + 120000; });
      footer.appendChild(defer);
    }
    card.appendChild(footer);
    mask.appendChild(card);
    document.body.appendChild(mask);
    try { card.setAttribute("role", "dialog"); card.setAttribute("aria-modal", "true"); } catch (e) {}
  }

  function pick(ctx) {
    var st = ctx.qpStory || { flags: {}, seen: [] };
    var list = STORIES.slice().sort(function (a, b) { return (b.priority || 0) - (a.priority || 0); });
    for (var i = 0; i < list.length; i++) {
      var story = list[i];
      if (seen(ctx, story.id)) continue;
      if (test(story.when, ctx, st)) return story;
    }
    return null;
  }

  // ---------- 生涯结局 ----------
  function isCareerWindow(ctx) {
    return ["draftLottery", "draft", "afterDraft", "resign", "freeAgency"].indexOf(ctx.phase) >= 0;
  }
  function isNewSeasonStart(ctx) {
    return ctx.phase === "preseason" && (ctx.gamesPlayed || 0) === 0;
  }
  function gradeCareer(c) {
    function clamp01(v) { return Math.max(0, Math.min(1, v)); }
    var champ = Math.min(45, (c.championships || 0) * 15);
    var finals = Math.min(15, (c.finals || 0) * 5);
    var playoffs = Math.min(15, (c.playoffs || 0) * 1.5);
    var win = 10 * clamp01(((c.winPct || 0) - 0.4) / 0.3);
    var coach = 10 * clamp01((c.achievementTotal || 0) / 1000);
    var longevity = 5 * clamp01((c.seasons || 0) / 20);
    var total = Math.min(100, Math.round(champ + finals + playoffs + win + coach + longevity));
    var grade = total >= 85 ? "S" : total >= 70 ? "A" : total >= 45 ? "B" : "C";
    return {
      grade: grade,
      total: total,
      parts: [
        { label: "总冠军", value: Math.round(champ) + " / 45" },
        { label: "总决赛", value: Math.round(finals) + " / 15" },
        { label: "季后赛", value: Math.round(playoffs) + " / 15" },
        { label: "生涯胜率", value: Math.round(win) + " / 10" },
        { label: "教练积分", value: Math.round(coach) + " / 10" },
        { label: "执教赛季", value: Math.round(longevity) + " / 5" }
      ]
    };
  }
  function markCareer(ctx, patch) {
    var lst = loadLocal(ctx.lid) || { v: 1, flags: {}, seen: [], arcs: {}, pending: [], history: [], career: {} };
    lst.career = Object.assign({}, lst.career || {}, patch || {});
    saveLocal(ctx.lid, lst);
    if (ctx.qpStory) ctx.qpStory.career = Object.assign({}, ctx.qpStory.career || {}, patch || {});
  }
  function showCareerOffer(ctx) {
    busy = true;
    var mask = mk("div", "qp-story-mask qp-career-mask");
    var card = mk("div", "qp-story-card qp-career-card");
    card.appendChild(mk("div", "qp-story-tag", fill(CAREER.offer.tag, ctx)));
    card.appendChild(mk("h3", "qp-story-title", fill(CAREER.offer.title, ctx)));
    addBody(card, fill(CAREER.offer.body, ctx));
    var list = mk("div", "qp-story-choices");
    var cont = mk("button", "qp-story-choice");
    cont.type = "button";
    cont.appendChild(mk("span", "qp-story-choice-label", fill(CAREER.offer.continueLabel, ctx)));
    cont.appendChild(mk("span", "qp-story-choice-hint", "继续执教，等到下一个赛季结束再考虑"));
    var retire = mk("button", "qp-story-choice qp-story-choice-danger");
    retire.type = "button";
    retire.appendChild(mk("span", "qp-story-choice-label", fill(CAREER.offer.retireLabel, ctx)));
    retire.appendChild(mk("span", "qp-story-choice-hint", "结束这段执教生涯，查看结局评价"));
    list.appendChild(cont);
    list.appendChild(retire);
    card.appendChild(list);
    function close() {
      try { mask.remove(); } catch (e) {}
      busy = false;
      readyAt = Date.now() + 45000;
    }
    function showErr(msg) {
      var e = card.querySelector(".qp-career-error");
      if (!e) { e = mk("div", "qp-story-error qp-career-error"); card.appendChild(e); }
      e.textContent = msg;
    }
    function commit(patch, then) {
      cont.disabled = true;
      retire.disabled = true;
      var b = bridge();
      if (!b || typeof b.call !== "function") { showErr("剧情服务未就绪"); cont.disabled = false; retire.disabled = false; return; }
      b.call("actions", "qpStoryCommit", {
        storyId: "career_offer",
        choiceId: patch.ended ? "retire" : "continue",
        career: patch,
        effects: {},
        flags: []
      }).then(function (res) {
        if (!res || res.ok === false) { showErr((res && res.message) || "提交失败"); cont.disabled = false; retire.disabled = false; return; }
        markCareer(ctx, patch);
        if (then) then(); else close();
      }).catch(function (e) {
        showErr(String(e && e.message || e));
        cont.disabled = false;
        retire.disabled = false;
      });
    }
    cont.addEventListener("click", function () {
      var offerSeason = ctx.phase === "preseason" ? (ctx.season || 0) - 1 : ctx.season;
      commit({ lastOfferSeason: offerSeason });
    });
    retire.addEventListener("click", function () {
      commit({ ended: true, retiredSeason: ctx.season, forced: false }, function () {
        showCareerEnding(ctx, false);
      });
    });
    mask.appendChild(card);
    document.body.appendChild(mask);
  }
  function showCareerEnding(ctx, forced) {
    busy = true;
    var old = document.querySelector(".qp-story-mask");
    if (old) { try { old.remove(); } catch (e) {} }
    var c = ctx.career || {};
    var g = gradeCareer(c);
    var cfg = (CAREER.grades && CAREER.grades[g.grade]) || { name: "", text: "" };
    var mask = mk("div", "qp-story-mask qp-career-mask");
    var card = mk("div", "qp-story-card qp-career-card qp-career-final");
    card.appendChild(mk("div", "qp-story-tag", fill(CAREER.forced.tag, ctx)));
    card.appendChild(mk("h3", "qp-story-title", fill(CAREER.forced.title, ctx)));
    addBody(card, fill(CAREER.forced.body, ctx));
    var gb = mk("div", "qp-career-grade grade-" + g.grade);
    gb.appendChild(mk("span", "qp-career-grade-letter", g.grade));
    var meta = mk("div", "qp-career-grade-meta");
    meta.appendChild(mk("span", "qp-career-grade-name", cfg.name));
    meta.appendChild(mk("span", "qp-career-grade-score", g.total + " / 100"));
    gb.appendChild(meta);
    card.appendChild(gb);
    var grid = mk("div", "qp-career-stats");
    function stat(label, value) {
      var d = mk("div", "qp-career-stat");
      d.appendChild(mk("span", "qp-career-stat-k", label));
      d.appendChild(mk("span", "qp-career-stat-v", String(value)));
      grid.appendChild(d);
    }
    stat("执教赛季", (c.seasons || 0) + " 季");
    stat("生涯战绩", (c.wins || 0) + " - " + (c.losses || 0));
    stat("生涯胜率", ((c.winPct || 0) * 100).toFixed(1) + "%");
    stat("总冠军", c.championships || 0);
    stat("总决赛", c.finals || 0);
    stat("季后赛", c.playoffs || 0);
    stat("教练积分", c.achievementTotal || 0);
    stat("最佳赛季", c.bestSeason ? c.bestSeason.season + " · " + c.bestSeason.won + "-" + c.bestSeason.lost : "—");
    card.appendChild(grid);
    addBody(card, cfg.text);
    var btn = mk("button", "qp-story-done", "返回球馆");
    btn.type = "button";
    btn.addEventListener("click", function () {
      var ended = !!(ctx.qpStory && ctx.qpStory.career && ctx.qpStory.career.ended);
      if (!ended) {
        var b = bridge();
        if (b && typeof b.call === "function") {
          b.call("actions", "qpStoryCommit", {
            storyId: "career_end",
            choiceId: forced ? "forced" : "retire",
            career: { ended: true, retiredSeason: ctx.season, forced: !!forced },
            effects: {},
            flags: []
          }).catch(function () {});
        }
        markCareer(ctx, { ended: true, retiredSeason: ctx.season, forced: !!forced });
      }
      try { mask.remove(); } catch (e) {}
      busy = false;
      readyAt = Date.now() + 60000;
    });
    card.appendChild(btn);
    mask.appendChild(card);
    document.body.appendChild(mask);
  }
  function careerTick(ctx) {
    var career = (ctx.qpStory && ctx.qpStory.career) || {};
    if (career.ended) return false;
    var seasons = ctx.seasonsCoached || 0;
    var force = CAREER.forceAfterSeasons || 20;
    var offer = CAREER.offerAfterSeasons || 10;
    if (seasons >= force && (isCareerWindow(ctx) || isNewSeasonStart(ctx))) {
      showCareerEnding(ctx, true);
      return true;
    }
    var offerSeason = ctx.phase === "preseason" ? (ctx.season || 0) - 1 : ctx.season;
    if (seasons >= offer && (isCareerWindow(ctx) || isNewSeasonStart(ctx)) && career.lastOfferSeason !== offerSeason) {
      showCareerOffer(ctx);
      return true;
    }
    return false;
  }

  function tick() {
    if (busy || Date.now() < readyAt || !isSafe()) return;
    busy = true;
    callContext().then(function (ctx) {
      if (!ctx || ctx.ok !== true) { busy = false; return; }
      ctx.qpStory = mergeState(ctx.qpStory, loadLocal(ctx.lid));
      lastCtx = ctx;
      var career = (ctx.qpStory && ctx.qpStory.career) || {};
      if (career.ended) { busy = false; return; }
      if (careerTick(ctx)) return;
      var story = pick(ctx);
      if (!story) { busy = false; return; }
      try { show(story, ctx); } catch (e) {
        busy = false;
        if (window.console) console.error("[QPStory] show failed", e);
      }
    }).catch(function () { busy = false; });
  }

  // 调试入口：手动触发某条剧情
  window.__QP_STORY_DEBUG__ = {
    context: function () { return callContext(); },
    show: function (id) {
      callContext().then(function (ctx) {
        if (!ctx || ctx.ok !== true) return;
        var story = null;
        for (var i = 0; i < STORIES.length; i++) if (STORIES[i].id === id) story = STORIES[i];
        if (story) { busy = false; show(story, ctx); }
      });
    },
    list: function () { return STORIES.map(function (s) { return s.id; }); },
    career: function () {
      return callContext().then(function (ctx) {
        if (!ctx || ctx.ok !== true) return null;
        return { career: ctx.career, grade: gradeCareer(ctx.career || {}) };
      });
    },
    careerOffer: function () {
      return callContext().then(function (ctx) {
        if (!ctx || ctx.ok !== true) return null;
        busy = false;
        showCareerOffer(ctx);
        return true;
      });
    },
    careerEnding: function (force, fakeCareer) {
      return callContext().then(function (ctx) {
        if (!ctx || ctx.ok !== true) return null;
        if (fakeCareer) {
          ctx.career = fakeCareer;
          if (fakeCareer.seasons) ctx.seasonsCoached = fakeCareer.seasons;
        }
        busy = false;
        showCareerEnding(ctx, force !== false);
        return true;
      });
    }
  };

  setInterval(tick, 4000);
  document.addEventListener("visibilitychange", function () { if (!document.hidden) setTimeout(tick, 1500); });
  setTimeout(tick, 6000);
})();
