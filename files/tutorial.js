/* ============================================================
 * 新手教程（首次进入时自动播放）· 点击高亮推进版
 * ------------------------------------------------------------
 * 交互模型：
 *   - 没有任何「下一步」按钮，只有点高亮的那块 UI 才会推进。
 *   - 高亮以外用 4 块透明遮罩盖住，防止玩家跑偏。
 *   - 出现系统弹窗（如阵容超限）时自动撤掉遮罩，让玩家能操作弹窗。
 *   - 玩家如果还是跑到别处，卡片会变成「回到中心页」的提示。
 *
 * 只覆盖第一次上手的流程；常规赛的重复循环到第 17 步结束。
 *
 * 调试：?tut=reset 重播；?tut=off 本次不显示。
 * ============================================================ */
(function () {
  "use strict";

  if (typeof window === "undefined" || typeof document === "undefined") return;

  var KEY = "qptTutorialDone";
  var SEARCH = String(location.search || "");
  if (SEARCH.indexOf("tut=off") >= 0) return;

  function readFlag() { try { return localStorage.getItem(KEY) === "1"; } catch (e) { return false; } }
  function writeFlag() { try { localStorage.setItem(KEY, "1"); } catch (e) {} }

  if (SEARCH.indexOf("tut=reset") >= 0) { try { localStorage.removeItem(KEY); } catch (e) {} }
  else if (readFlag()) return;

  // ---------- 小工具 ----------
  var TICKTXT = null;
  function txt() {
    if (TICKTXT === null) TICKTXT = document.body ? (document.body.textContent || "") : "";
    return TICKTXT;
  }
  function q(sel) { try { return document.querySelector(sel); } catch (e) { return null; } }
  function byText(text, tag) {
    var els;
    try { els = document.querySelectorAll(tag || "button"); } catch (e) { return null; }
    for (var i = 0; i < els.length; i++) {
      if ((els[i].textContent || "").indexOf(text) >= 0) return els[i];
    }
    return null;
  }
  // 主导航在桌面端是顶部 .qp-nav，在手机上是底部 .qp-mobile-tabbar
  function navTab(label) {
    var groups = [
      [".qp-mobile-tabbar a", ".qp-mobile-tabbar button"],
      [".qp-nav a", ".qp-nav button"]
    ];
    for (var g = 0; g < groups.length; g++) {
      for (var s = 0; s < groups[g].length; s++) {
        var els;
        try { els = document.querySelectorAll(groups[g][s]); } catch (e) { continue; }
        for (var i = 0; i < els.length; i++) {
          if ((els[i].textContent || "").trim().indexOf(label) >= 0) return els[i];
        }
      }
    }
    return null;
  }
  function textParent(text) {
    try {
      var r = document.evaluate("//*[contains(text(),'" + text + "')]", document, null,
        XPathResult.FIRST_ORDERED_NODE_TYPE, null);
      return r.singleNodeValue;
    } catch (e) { return null; }
  }
  function up(el, n) { while (el && n-- > 0) el = el.parentElement; return el; }
  function pad2(n) { return (n < 10 ? "0" : "") + n; }

  // 把目标滚到可视区中间（游戏的滚动容器是 .qp-root，不是 window）
  function scrollToTarget(el) {
    var n = el;
    while (n && n !== document.body && n !== document.documentElement) {
      var st = null;
      try { st = getComputedStyle(n); } catch (e) {}
      if (st && (st.overflowY === "auto" || st.overflowY === "scroll") &&
          n.scrollHeight > n.clientHeight + 4) {
        var cr = n.getBoundingClientRect();
        var er = el.getBoundingClientRect();
        var want = n.scrollTop + (er.top - cr.top) - (cr.height - er.height) / 2;
        var max = n.scrollHeight - n.clientHeight;
        n.scrollTop = Math.max(0, Math.min(max, want));
        return;
      }
      n = n.parentElement;
    }
  }

  // ---------- 当前界面 ----------
  function detect() {
    var parts = location.pathname.split("/").filter(Boolean);
    // 2026.11 起：/quick_play 是模式选择首页，王朝模式入口在 /manager
    var mi = parts.indexOf("manager");
    var qi = parts.indexOf("quick_play");
    if (mi >= 0) {
      if (q(".qp-ld-enter")) return "landing";
      if (q(".qp-pk-grid")) return "picker";
      return "";
    }
    if (qi < 0) return "";
    var view = parts[qi + 2] || "";

    if (q(".qp-ld-enter")) return "landing";
    if (!view && q(".tm-mode-grid")) return "mode";
    if (q(".qp-pk-grid")) return "picker";
    if (view === "achievements") return "achv";

    if (view === "tactics_game") {
      if (q(".post-game-review")) return "post";
      if (txt().indexOf("本场经验结算") >= 0) return "growth";
      // 「仅继续比赛」只在节间页出现；直播页的「跳过本节（进入节间调整）」
      // 也含有“节间调整”四个字，不能用它判断节间页。
      if (txt().indexOf("仅继续比赛") >= 0) return "quarter";
      if (q(".cg-watching-animation") || txt().indexOf("跳过本节") >= 0) return "live";
      if (q(".qp-tactics-setup")) return "pregame";
      return "";
    }

    if (view === "roster") return "roster";
    if (view === "") return (q(".qp-topbar-team") || q(".qp-hero")) ? "center" : "";
    return "";
  }

  // 战术弹窗里的选项：.tac-picker-item，名字在 .tac-picker-item-name
  function pickSys(name) {
    var items = document.querySelectorAll(".tac-picker-item");
    for (var i = 0; i < items.length; i++) {
      var n = items[i].querySelector(".tac-picker-item-name");
      if (n && (n.textContent || "").trim() === name) return items[i];
    }
    return null;
  }

  // ---------- 步骤（全部靠点击推进） ----------
  // find(): 返回这一屏要玩家点的元素
  var STEPS = [
    { s: "landing", find: function () { return q(".qp-ld-enter button") || q(".qp-ld-enter"); },
      title: "从这里进入球馆",
      body: "先点「进入球馆」，开始你的执教生涯。",
      tip: "整个教程都是这样：点高亮的地方就能往下走。" },

    { s: "mode", find: function () { return q(".tm-mode-card-muted") || q(".tm-mode-card"); },
      title: "先进入王朝模式",
      body: "新版首页是模式选择。点「王朝模式」——常规赛、季后赛、选秀都在这里。",
      tip: "对战模式和生涯模式在另外两张卡上。" },

    { s: "picker", find: function () { return q(".qp-pk-grid .qp-tm"); },
      title: "选一支球队",
      body: "30 支球队真实阵容，战绩和薪资各不相同。想轻松上手，选上赛季战绩好的；想挑战，就挑重建队。",
      tip: "卡片上的「上赛季 XX 胜 XX 负」就是实力参考。" },

    { s: "picker", find: function () { return q(".qp-pk-bar button"); },
      title: "确认执教",
      body: "选中后底部会出现「已选球队」。点「开始执教」正式接管这支球队。",
      tip: "" },

    { s: "center", find: function () { return q(".qp-topbar-team"); },
      title: "先认识你的球队",
      body: "左上角是球队、赛季和分区排名。点它进入阵容页，看看你手上有哪些球员。",
      tip: "排名会随战绩实时变化。" },

    { s: "roster", find: function () { return navTab("中心"); },
      title: "这是阵容页",
      body: "首发、替补、上场时间都在这里调。「中心 / 球队 / 球员 / 成就」是主菜单——手机上在屏幕底部，电脑上在顶部。点「中心」回去。",
      tip: "上场时间分「不上场 / 减少 / 正常 / 增加」四档。" },

    { s: "center", find: function () { return byText("执教比赛", "button"); },
      title: "开始第一场比赛",
      body: "点「执教比赛」进入赛前布置和现场指挥。",
      tip: "也可以先用「快速模拟」直接出结果，但第一次建议亲自走一遍。" },

    { s: "pregame", find: function () { return q(".tac-picker-btn.tac-btn-offense") || q(".tac-picker-btn"); },
      title: "先选进攻体系",
      body: "开赛前先看上面的对手画像，再决定打法。点「进攻体系」挑一套。",
      tip: "新手先用「标准进攻」，没有门槛、不会犯错。" },

    { s: "pregame", find: function () { return pickSys("标准进攻"); },
      title: "选「标准进攻」",
      body: "标准进攻没有球员门槛，作为第一套体系最稳。点它。",
      tip: "以后球员能力上来了，再换门槛更高的体系。" },

    { s: "pregame", find: function () { return q(".tac-picker-btn.tac-btn-defense"); },
      title: "再选防守体系",
      body: "同样点开挑一套。对手三分强就选外线压迫，内线强就选护框。",
      tip: "" },

    { s: "pregame", find: function () { return pickSys("标准防守"); },
      title: "选「标准防守」",
      body: "先用标准防守兜底，点它。",
      tip: "" },

    { s: "pregame", find: function () { return q(".tac-confirm"); },
      title: "确认开赛",
      body: "攻防都选好后按钮会亮起，点它进入比赛实况。",
      tip: "开赛前也可以先点「调整阵容」换首发。" },

    // 这两个步骤会随节次循环出现（见 tick 里的“重复段落”处理），所以只写一份
    { s: "live", find: function () { return byText("跳过本节", "button"); },
      title: "跳过本节",
      body: "比赛开始后可以看文字直播，也可以直接跳到节间。点「跳过本节」推进。",
      tip: "每节结束后都会回到这里，继续点它，直到终场。" },

    { s: "quarter", find: function () { return byText("仅继续比赛", "button"); },
      title: "节间调整",
      body: "每节结束都有助教复盘和进攻评级。先不改设置，点「仅继续比赛」。",
      tip: "想改的话这里有阵容、对位和心态。" },

    { s: "post", find: function () { return byText("查看经验成长", "button"); },
      title: "看赛后复盘",
      body: "终场比分、全场最佳都在这里。点「查看经验成长」，看看谁涨了经验。",
      tip: "" },

    { s: "growth", find: function () { return byText("回到赛程", "button"); },
      title: "球员成长",
      body: "8 个维度分别记录实战经验，休赛期会转化成能力。看完点「回到赛程」。",
      tip: "所以战术选择会长期影响球员的成长方向。" },

    { s: "center", final: true, find: function () { return null; },
      title: "教程结束",
      body: "常规赛就是：执教/模拟 → 节间 → 赛后 → 成长，然后下一场。后面的流程会重复，教程不再打扰你。",
      tip: "「球队」标签里是阵容/财务/门徒/赛程，「球员」标签里是交易/自由市场，慢慢探索。" }
  ];

  // ---------- DOM ----------
  function mk(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  var root = mk("div", "qpt-root");
  var spot = mk("div", "qpt-spot");
  var tag = mk("span", "qpt-tag", "点这里");
  spot.appendChild(tag);

  var blkTop = mk("div", "qpt-blk");
  var blkBottom = mk("div", "qpt-blk");
  var blkLeft = mk("div", "qpt-blk");
  var blkRight = mk("div", "qpt-blk");

  var card = mk("div", "qpt-card");
  var head = mk("div", "qpt-head");
  var elNo = mk("span", "qpt-no");
  var elTitle = mk("h3", "qpt-title");
  head.appendChild(elNo);
  head.appendChild(elTitle);

  var elBody = mk("p", "qpt-body");
  var tipBox = mk("div", "qpt-tip");
  tipBox.style.display = "none";
  var tipLabel = mk("b", null, "提示");
  var tipText = document.createTextNode("");
  tipBox.appendChild(tipLabel);
  tipBox.appendChild(tipText);

  var foot = mk("div", "qpt-foot");
  var elDots = mk("div", "qpt-dots");
  var elSkip = mk("button", "qpt-skip", "跳过新手教程");
  elSkip.type = "button";
  var elDone = mk("button", "qpt-done", "开始我的执教生涯");
  elDone.type = "button";
  elDone.style.display = "none";
  foot.appendChild(elDots);
  foot.appendChild(elSkip);
  foot.appendChild(elDone);

  card.appendChild(head);
  card.appendChild(elBody);
  card.appendChild(tipBox);
  card.appendChild(foot);

  root.appendChild(spot);
  root.appendChild(blkTop);
  root.appendChild(blkBottom);
  root.appendChild(blkLeft);
  root.appendChild(blkRight);
  root.appendChild(card);

  var dotEls = [];
  for (var i = 0; i < STEPS.length; i++) {
    var d = mk("i");
    elDots.appendChild(d);
    dotEls.push(d);
  }

  // ---------- 状态 ----------
  var cursor = 0;
  var active = false;
  var timer = null;
  var offRoute = false;
  var missTicks = 0;
  var layoutToken = 0;
  var boundEl = null;
  var boundHandler = null;
  var override = null;      // 系统弹窗临时接管
  var hadOverride = false;  // 上一拍是否处于弹窗接管状态

  function currentStep() { return override || STEPS[cursor]; }

  // ---------- 绑定点击推进 ----------
  function bindAdvance(el, stepIdx, isOverride) {
    if (boundEl && boundHandler) {
      try { boundEl.removeEventListener("click", boundHandler); } catch (e) {}
    }
    boundEl = null;
    boundHandler = null;
    if (!el) return;

    boundHandler = function () {
      // 弹窗接管期间只等待，不推进
      if (isOverride) return;
      setTimeout(function () { if (cursor === stepIdx) advance(); }, 80);
    };
    boundEl = el;
    el.addEventListener("click", boundHandler);
  }

  function advance() {
    if (cursor >= STEPS.length - 1) return;
    render(cursor + 1);
  }

  // ---------- 布局 ----------
  function scheduleLayout() {
    var t = ++layoutToken;
    layout();
    [60, 150, 300, 520, 800].forEach(function (ms) {
      setTimeout(function () { if (t === layoutToken) layout(); }, ms);
    });
  }

  function clearBlockers() {
    [blkTop, blkBottom, blkLeft, blkRight].forEach(function (b) {
      b.style.width = "0px";
      b.style.height = "0px";
    });
  }

  // 只有「真正盖住整屏的弹层」才撤掉遮挡，避免把玩家困在弹窗里。
  // 顶部/底部吸底条虽然也是 fixed，但高度很小，不算。
  function overlayOpen() {
    if (q(".qp-tb-modal-mask")) return true;
    if (q('[role="dialog"]')) return true;
    var els = document.querySelectorAll("div");
    var vw = window.innerWidth, vh = window.innerHeight;
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      if (el.closest && el.closest(".qpt-root")) continue;
      var cs;
      try { cs = getComputedStyle(el); } catch (e) { continue; }
      if (cs.position !== "fixed") continue;
      if (cs.display === "none" || cs.visibility === "hidden") continue;
      if (parseFloat(cs.opacity) < 0.05) continue;
      // 背景层（.qp-bg，z-index:0）也是整屏 fixed，但它是底图不是弹层
      var z = parseInt(cs.zIndex, 10);
      if (isNaN(z) || z < 100) continue;
      var r = el.getBoundingClientRect();
      if (r.width < vw * 0.85 || r.height < vh * 0.6) continue;
      var bg = cs.backgroundColor || "";
      var hasBg = bg && bg !== "rgba(0, 0, 0, 0)" && bg !== "transparent";
      var hasShadow = cs.boxShadow && cs.boxShadow !== "none";
      if (hasBg || hasShadow) return true;
    }
    return false;
  }

  function layout() {
    if (!active) return;

    // 跑偏提示状态：卡片固定在顶部，不再按当前步骤目标重新定位
    // （否则滚动时会被拉回底部遮挡长列表页面的最后一条操作按钮）
    if (offRoute && !override) {
      card.classList.add("on", "qpt-top");
      spot.classList.remove("on");
      clearBlockers();
      bindAdvance(null);
      return;
    }

    var st = currentStep();
    var target = null;
    try { target = st.find ? st.find() : null; } catch (e) { target = null; }

    if (!target || !target.getBoundingClientRect) {
      spot.classList.remove("on");
      clearBlockers();
      card.classList.add("on");
      card.classList.remove("qpt-top");
      bindAdvance(null);
      return;
    }

    var r = target.getBoundingClientRect();
    // 目标在可视区外（页面数据晚于步骤渲染、或玩家自己滚走了）时，主动滚回来。
    // 只在 tick 里做一次，避免每一步的首次测量拿不到位置就没高亮。
    var vh0 = window.innerHeight;
    var cy = (r.top + r.bottom) / 2;
    if (cy < 0 || cy > vh0) {
      scrollToTarget(target);
      r = target.getBoundingClientRect();
    }
    var pad = 6;
    var x = Math.max(0, r.left - pad);
    var y = Math.max(0, r.top - pad);
    var w = Math.min(window.innerWidth, r.width + pad * 2);
    var h = Math.max(30, Math.min(r.height + pad * 2, window.innerHeight - y - 8));

    spot.style.left = x + "px";
    spot.style.top = y + "px";
    spot.style.width = w + "px";
    spot.style.height = h + "px";
    spot.classList.add("on");

    // 卡片：目标在下半屏就放顶部
    card.classList.add("on");
    if (y + h / 2 > window.innerHeight / 2) card.classList.add("qpt-top");
    else card.classList.remove("qpt-top");

    // 遮挡：弹窗打开时不挡
    if (overlayOpen()) {
      clearBlockers();
    } else {
      var vw = window.innerWidth, vh = window.innerHeight;
      blkTop.style.left = "0px"; blkTop.style.top = "0px";
      blkTop.style.width = vw + "px"; blkTop.style.height = y + "px";

      blkBottom.style.left = "0px"; blkBottom.style.top = (y + h) + "px";
      blkBottom.style.width = vw + "px"; blkBottom.style.height = Math.max(0, vh - (y + h)) + "px";

      blkLeft.style.left = "0px"; blkLeft.style.top = y + "px";
      blkLeft.style.width = x + "px"; blkLeft.style.height = h + "px";

      blkRight.style.left = (x + w) + "px"; blkRight.style.top = y + "px";
      blkRight.style.width = Math.max(0, vw - (x + w)) + "px"; blkRight.style.height = h + "px";
    }

    bindAdvance(target, cursor, !!override);
  }

  // ---------- 渲染 ----------
  function updateDots() {
    for (var k = 0; k < dotEls.length; k++) dotEls[k].className = k === cursor ? "on" : "";
  }

  function render(i) {
    cursor = Math.max(0, Math.min(STEPS.length - 1, i));
    var st = STEPS[cursor];
    override = null;
    offRoute = false;
    missTicks = 0;
    card.classList.remove("qpt-nudge");

    elNo.textContent = pad2(cursor + 1);
    elTitle.textContent = st.title;
    elBody.textContent = st.body;
    if (st.tip) { tipBox.style.display = "block"; tipText.nodeValue = " · " + st.tip; }
    else { tipBox.style.display = "none"; }

    elDone.style.display = st.final ? "inline-block" : "none";
    elSkip.style.display = st.final ? "none" : "inline-block";
    elSkip.textContent = "跳过新手教程";

    updateDots();

    // 先把目标滚进视口，再测量（测量会多次校正）
    var target = null;
    try { target = st.find ? st.find() : null; } catch (e) { target = null; }
    if (target && target.getBoundingClientRect) {
      var r0 = target.getBoundingClientRect();
      if (r0.bottom > window.innerHeight - 120 || r0.top < 70) scrollToTarget(target);
    }

    scheduleLayout();
  }

  // ---------- 跑偏提示 ----------
  function showNudge() {
    if (offRoute) return;
    offRoute = true;
    override = null;

    elNo.textContent = pad2(cursor + 1);
    elTitle.textContent = "你离开了引导路线";
    elBody.textContent = "教程这一步不在这里。点下面的按钮回到中心页，引导会从这一步继续。";
    tipBox.style.display = "none";

    elDone.style.display = "none";
    elSkip.style.display = "inline-block";
    elSkip.textContent = "回到中心页";

    // 卡片放到顶部：长列表页面滚动到底部时不会遮住最后一条操作按钮
    card.classList.add("qpt-nudge", "on", "qpt-top");
    spot.classList.remove("on");
    clearBlockers();
    bindAdvance(null);
  }

  function goHome() {
    var parts = location.pathname.split("/").filter(Boolean);
    var qi = parts.indexOf("quick_play");
    if (qi < 0) return false;
    var lid = parts[qi + 1];
    var re = new RegExp("(^|/)quick_play/" + lid + "/?$");
    var links = document.querySelectorAll("a[href]");
    for (var i = 0; i < links.length; i++) {
      var h = links[i].getAttribute("href") || "";
      if (re.test(h)) { links[i].click(); return true; }
    }
    return false;
  }

  // ---------- 每拍检查 ----------
  function tick() {
    if (!active) return;
    TICKTXT = null;

    // 1) 系统弹窗优先接管（例如阵容超限）
    var mask = q(".qp-tb-modal-mask");
    if (mask) {
      var btn = q(".qp-tb-modal-btn.primary") || q(".qp-tb-modal-btn");
      if (btn) {
        override = {
          find: function () { return btn; },
          title: "先处理阵容",
          body: "球队人数超出上限了。点「系统自动处理」，系统会释放最低价值的球员，然后继续。",
          tip: ""
        };
        elNo.textContent = pad2(cursor + 1);
        elTitle.textContent = override.title;
        elBody.textContent = override.body;
        tipBox.style.display = "none";
        elDone.style.display = "none";
        elSkip.style.display = "inline-block";
        elSkip.textContent = "跳过新手教程";
        card.classList.remove("qpt-nudge");
        updateDots();
        scheduleLayout();
        hadOverride = true;
        return;
      }
    }

    // 1b) 新帅上任信件：选队后自动弹出，会盖住下一步要点的球队入口。
    //     只接管「收起信件」的次要按钮（开始执教 / 开始新赛季），
    //     点主按钮会跳到信件页，反而偏离教程路线。
    var hiringBtn = q(".qp-hiring-overlay .qp-hiring-btn-secondary");
    if (hiringBtn) {
      var hiringLabel = (hiringBtn.textContent || "").trim() || "开始执教";
      override = {
        find: function () { return hiringBtn; },
        title: "先收起新帅上任信",
        body: "点「" + hiringLabel + "」收起这封信，内容之后可以在收件箱里再看。",
        tip: ""
      };
      elNo.textContent = pad2(cursor + 1);
      elTitle.textContent = override.title;
      elBody.textContent = override.body;
      tipBox.style.display = "none";
      elDone.style.display = "none";
      elSkip.style.display = "inline-block";
      elSkip.textContent = "跳过新手教程";
      card.classList.remove("qpt-nudge");
      updateDots();
      scheduleLayout();
      hadOverride = true;
      return;
    }

    // 弹窗消失：把卡片文字/高亮还原成当前步骤（否则会一直停在“先处理阵容”）
    if (hadOverride) {
      hadOverride = false;
      override = null;
      render(cursor);
      return;
    }
    override = null;

    var screen = detect();

    // 2) 还在这一步的界面：保持高亮
    if (screen && STEPS[cursor].s === screen) {
      missTicks = 0;
      if (offRoute) { render(cursor); return; }
      if (STEPS[cursor].final) { showFinal(); return; }
      layout();
      return;
    }

    // 2b) 比赛内循环：live / quarter 会随节次反复出现（每节都会回到这两个界面），
    //     回到最近的同名步骤继续引导，而不是判定“跑偏”。
    if (screen === "live" || screen === "quarter") {
      for (var b = cursor; b >= 0; b--) {
        if (STEPS[b].s === screen) {
          if (b !== cursor) { render(b); return; }
          break;
        }
      }
    }

    // 3) 玩家按预期推进到了后面的界面：自动跳到对应步骤（兜底）
    if (screen) {
      for (var j = cursor + 1; j < STEPS.length; j++) {
        if (STEPS[j].s === screen) { render(j); return; }
      }
    }

    // 4) 跑偏
    missTicks++;
    spot.classList.remove("on");
    clearBlockers();
    if (missTicks >= 3) showNudge();
  }

  function showFinal() {
    var st = STEPS[cursor];
    card.classList.add("on");
    card.classList.remove("qpt-top");
    spot.classList.remove("on");
    clearBlockers();
    bindAdvance(null);
    elNo.textContent = pad2(cursor + 1);
    elTitle.textContent = st.title;
    elBody.textContent = st.body;
    if (st.tip) { tipBox.style.display = "block"; tipText.nodeValue = " · " + st.tip; }
    elDone.style.display = "inline-block";
    elSkip.style.display = "none";
  }

  // ---------- 结束 / 跳过 ----------
  function finish() {
    active = false;
    if (timer) { clearInterval(timer); timer = null; }
    writeFlag();
    if (root.parentNode) root.parentNode.removeChild(root);
  }

  elSkip.addEventListener("click", function () {
    if (offRoute) { goHome(); return; }
    finish();
  });

  elDone.addEventListener("click", finish);

  window.addEventListener("resize", function () { if (active) layout(); });
  window.addEventListener("scroll", function () { if (active) layout(); }, true);

  // ---------- 启动 ----------
  var boot = setInterval(function () {
    if (!document.body) return;
    var screen = detect();
    if (!screen) return;
    clearInterval(boot);

    document.body.appendChild(root);
    active = true;

    var start = 0;
    for (var j = 0; j < STEPS.length; j++) {
      if (STEPS[j].s === screen) { start = j; break; }
    }
    render(start);
    timer = setInterval(tick, 400);
  }, 500);

  setTimeout(function () {
    if (!active && boot) clearInterval(boot);
  }, 300000);
})();
