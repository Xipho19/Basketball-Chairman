/* ============================================================
 * 明亮主题加载器
 * ------------------------------------------------------------
 * quickplay.css / tactics.css / coachgame.css 都是应用挂载后
 * 才动态插入 <head> 的，主题样式表必须始终排在它们之后才能
 * 在层叠中胜出。
 * 之前的做法是每次有新样式表插入就把主题表重新 append 到末尾，
 * 但“移动已生效的样式表”在 WebView 里会造成整页深浅主题闪烁。
 * 现在改为：主题表只创建、不移动；游戏新插入的样式表则被挪到
 * 主题表之前（新节点尚未生效，移动不会闪烁）。
 * ============================================================ */
(function () {
  // 部署基路径：从本脚本自身的 URL 推导，子路径部署时也能取到正确的样式表
  var base = '/';
  try {
    var cs = document.currentScript;
    if (cs && cs.src) base = new URL('.', cs.src).pathname;
  } catch (e) {}
  // 手写覆盖层 + 自动生成覆盖层（后者由 tools/gen-theme-overrides.ps1 产出）
  // 顺序：自动生成的覆盖层在前，手写覆盖层在后。
  // 两者优先级相同时，后插入者胜出——手写规则必须能压过生成规则。
  var SHEETS = [
    { id: "qp-theme-generated", href: base + "ui-theme-generated.css?v=20261105a" },
    { id: "qp-theme-light", href: base + "ui-theme-light.css?v=20261106a" },
    { id: "qp-theme-tm-light", href: base + "tm-light.css?v=20261126e" }
  ];
  var OWN = { "qp-theme-light": 1, "qp-theme-generated": 1, "qp-theme-tm-light": 1 };

  function firstOwn() {
    for (var i = 0; i < SHEETS.length; i++) {
      var l = document.getElementById(SHEETS[i].id);
      if (l && l.parentNode === document.head) return l;
    }
    return null;
  }

  function ensureCreated() {
    for (var i = 0; i < SHEETS.length; i++) {
      var spec = SHEETS[i];
      if (document.getElementById(spec.id)) continue;
      var link = document.createElement("link");
      link.id = spec.id;
      link.rel = "stylesheet";
      link.href = spec.href;
      document.head.appendChild(link);
    }
  }

  var timer = null;
  function schedule() {
    if (timer) return;
    timer = setTimeout(function () {
      timer = null;
      ensureCreated();
    }, 60);
  }

  // 把游戏新插入的样式表挪到主题表之前，保持“主题表最后加载”
  function placeBelow(node) {
    if (!node || node.parentNode !== document.head) return;
    var own = firstOwn();
    if (!own) { schedule(); return; }
    if (node === own) return;
    try {
      // node 在 own 之后时才需要移动
      if (own.compareDocumentPosition(node) & Node.DOCUMENT_POSITION_FOLLOWING) {
        document.head.insertBefore(node, own);
      }
    } catch (e) {}
  }

  ensureCreated();
  window.addEventListener("load", function () { ensureCreated(); });
  setTimeout(ensureCreated, 1500);
  setTimeout(ensureCreated, 3500);

  // 有新样式表插入（game css 晚于主题表）时，把新表挪到主题表之前
  try {
    new MutationObserver(function (muts) {
      for (var i = 0; i < muts.length; i++) {
        var added = muts[i].addedNodes;
        for (var j = 0; j < added.length; j++) {
          var n = added[j];
          if (n && n.nodeType === 1 && n.tagName === "LINK" && !OWN[n.id]) {
            placeBelow(n);
          }
        }
      }
    }).observe(document.head, { childList: true });
  } catch (e) {}

  // 通知面板：.notification-container 常驻 DOM（空列表时也在），
  // 这里给它挂一个“有通知”状态类，主题样式据此决定是否显示底部总底盘。
  (function () {
    var node = null;
    function sync(c) {
      var on = !!c.querySelector(".notification-close-all") || !!c.querySelector("li");
      if (on) c.classList.add("qp-notif-open");
      else c.classList.remove("qp-notif-open");
    }
    function attach() {
      var c = document.querySelector(".notification-container");
      if (!c) return false;
      if (c !== node) {
        node = c;
        try {
          new MutationObserver(function () { sync(c); }).observe(c, {
            childList: true,
            subtree: true
          });
        } catch (e) {}
        sync(c);
      }
      return true;
    }
    var tries = 0;
    var timer = setInterval(function () {
      if (attach() || ++tries > 40) clearInterval(timer);
    }, 500);
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", attach);
    } else {
      attach();
    }
  })();
})();
