/* 版本更新弹窗：只出现一次，且等新手教程结束后再出现 */
(function () {
  "use strict";

  if (typeof window === "undefined" || typeof document === "undefined") return;

  var SEEN_KEY = "qpVersionSeen_v20261112";
  var TUTORIAL_KEY = "qptTutorialDone";
  var inLeagueAt = 0;

  function getItem(key) {
    try { return window.localStorage.getItem(key); } catch (e) { return null; }
  }
  function setItem(key, value) {
    try { window.localStorage.setItem(key, value); } catch (e) {}
  }

  if (getItem(SEEN_KEY) === "1") return;

  function tutorialDone() {
    if (/[?&]tut=off(?:&|$)/.test(String(location.search || ""))) return true;
    return getItem(TUTORIAL_KEY) === "1";
  }
  function tutorialRunning() {
    return !!document.querySelector(".qpt-root");
  }
  function inLeague() {
    return /^\/quick_play\/\d+(?:\/|$)/.test(location.pathname) &&
      !document.querySelector(".qp-pk-grid");
  }
  function uiReady() {
    return !!document.querySelector(".qp-root") &&
      !document.querySelector("#loading-page") &&
      !document.querySelector(".qp-story-mask") &&
      !tutorialRunning() &&
      inLeague();
  }

  function el(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  }

  function show() {
    setItem(SEEN_KEY, "1");

    var mask = el("div", "qp-update-mask");
    mask.setAttribute("role", "dialog");
    mask.setAttribute("aria-modal", "true");
    mask.setAttribute("aria-labelledby", "qp-update-title");

    var card = el("div", "qp-update-card");
    card.appendChild(el("div", "qp-update-badge", "版本更新"));
    var title = el("h2", "qp-update-title", "全新版本 · 多模式上线");
    title.id = "qp-update-title";
    card.appendChild(title);
    card.appendChild(el("p", "qp-update-sub", "BASKETBALL MANAGER"));
    card.appendChild(el("p", "qp-update-lead", "首页改为模式选择：王朝模式、对战模式，以及即将开放的生涯模式。"));

    var teams = el("div", "qp-update-teams");
    ["王朝模式", "对战模式", "生涯模式"].forEach(function (name) {
      teams.appendChild(el("span", "qp-update-team", name));
    });
    card.appendChild(teams);

    var list = el("ul", "qp-update-list");
    [
      ["战术布置常设化", "设好默认攻防体系，执教时自动按这套开局；支持战术核心与针对性战术。"],
      ["对战模式（战术大师）", "抽卡升星、教练对战大厅，按球队战力匹配对手。"],
      ["生涯模式（即将开放）", "15 岁高中起步，逐场征战，书写你的球员生涯。"]
    ].forEach(function (item) {
      var li = el("li", null, null);
      li.appendChild(el("b", null, item[0]));
      li.appendChild(document.createTextNode("：" + item[1]));
      list.appendChild(li);
    });
    card.appendChild(list);

    card.appendChild(el("p", "qp-update-note", "更多玩法更新可在「设置 → 玩家反馈与更新日志」查看。"));

    var btn = el("button", "qp-update-btn", "知道了");
    btn.type = "button";
    btn.addEventListener("click", close);
    card.appendChild(btn);

    mask.appendChild(card);
    document.body.appendChild(mask);

    function onKey(e) {
      if (e.key === "Escape") close();
    }
    document.addEventListener("keydown", onKey);

    function close() {
      document.removeEventListener("keydown", onKey);
      if (mask.parentNode) mask.parentNode.removeChild(mask);
    }
  }

  var timer = window.setInterval(function () {
    if (getItem(SEEN_KEY) === "1") {
      window.clearInterval(timer);
      return;
    }

    var now = Date.now();
    if (inLeague()) {
      if (!inLeagueAt) inLeagueAt = now;
    } else {
      inLeagueAt = 0;
    }

    // 新手教程进行中时绝不抢弹窗；教程结束后立即显示。
    // 老玩家如果没有教程完成标记，但已经在联盟里且没有教程遮罩，4 秒后补显示。
    var tutorialReady = !tutorialRunning() &&
      (tutorialDone() || (inLeagueAt && now - inLeagueAt > 4000));
    if (tutorialReady && uiReady()) {
      window.clearInterval(timer);
      show();
    }
  }, 400);
})();
