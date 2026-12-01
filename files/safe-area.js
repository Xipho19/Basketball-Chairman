/* 顶部安全区探测：
   1) 若环境支持 env(safe-area-inset-top) 且返回 >0，CSS 变量直接用系统值；
   2) 若 env() 为 0，但页面几乎铺满整个物理屏幕（全屏 WebView、内容延伸到
      状态栏下方），给 html 加 .qp-safe-fallback，用 44px 兜底；
   3) 普通浏览器窗口（非全屏）不加兜底，避免顶部凭空多出空白。 */
(function () {
  "use strict";

  function boot() {
    try {
      var docEl = document.documentElement;
      var probe = document.createElement("div");
      probe.style.cssText =
        "position:fixed;top:0;left:0;width:0;height:env(safe-area-inset-top,0px);" +
        "pointer-events:none;visibility:hidden;";
      docEl.appendChild(probe);
      var envTop = probe.getBoundingClientRect().height || 0;
      if (probe.parentNode) probe.parentNode.removeChild(probe);

      if (envTop > 0) return;

      var ih = window.innerHeight || 0;
      var sh = (window.screen && window.screen.height) || 0;
      if (sh && ih >= sh - 40) {
        docEl.className += " qp-safe-fallback";
      }
    } catch (e) {}
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot, { once: true });
  } else {
    boot();
  }
})();
