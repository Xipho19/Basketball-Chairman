/* 模式选择首页锁定：切换 html 上的 qp-mode-select-lock 类。
 * 仅在 /quick_play（模式选择）生效，其他路由自动解除，不影响其他页面滚动。 */
(function () {
  "use strict";

  function isModeSelect() {
    try {
      return /\/quick_play\/?$/.test(window.location.pathname);
    } catch (e) {
      return false;
    }
  }

  function sync() {
    try {
      var root = document.documentElement;
      if (!root) return;
      if (isModeSelect()) root.classList.add("qp-mode-select-lock");
      else root.classList.remove("qp-mode-select-lock");
    } catch (e) {}
  }

  window.addEventListener("popstate", sync);
  document.addEventListener("DOMContentLoaded", sync);
  setInterval(sync, 200);
  sync();
})();
