/* 滚动守卫：游戏自带的启动页 .qp-ld-wrap（"进入球馆"）在部分设备的
   路由切换后没有被卸载，仍以整屏高度排在页面下方，导致中心页能一直
   往下滑到启动页。
   判定：只要顶部栏（.qp-topbar）或底部 tabbar（.qp-mobile-tabbar）已经
   出现，说明已经进入真实页面，此时残留的启动页直接隐藏。
   带 200ms 合并，避免高频渲染时反复查询。 */
(function () {
  "use strict";

  var timer = 0;

  function hideStaleSplash() {
    var wrap = document.querySelector(".qp-ld-wrap");
    if (!wrap) return;
    if (
      document.querySelector(".qp-topbar") ||
      document.querySelector(".qp-mobile-tabbar")
    ) {
      wrap.style.setProperty("display", "none", "important");
    }
  }

  function schedule() {
    if (timer) return;
    timer = setTimeout(function () {
      timer = 0;
      hideStaleSplash();
    }, 200);
  }

  function boot() {
    hideStaleSplash();
    try {
      new MutationObserver(schedule).observe(document.body, {
        childList: true,
        subtree: true
      });
    } catch (e) {}
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot, { once: true });
  } else {
    boot();
  }
})();
