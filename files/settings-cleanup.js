/* 设置页精简：隐藏「玩家反馈（与更新日志）」「添加到桌面」两个入口。
   这两项是游戏模板自带、对当前 Lamps 版本无实际用处的占位功能。
   设置菜单由 React 渲染，切换菜单状态时可能重建节点，所以用 MutationObserver
   在节点变化时重新应用隐藏（带 300ms 合并，避免高频渲染时反复全量查询）。 */
(function () {
  "use strict";

  var timer = 0;

  function hideItems() {
    var items = document.querySelectorAll(".qp-settings-item");
    for (var i = 0; i < items.length; i++) {
      var t = items[i].textContent || "";
      if (t.indexOf("玩家反馈") >= 0 || t.indexOf("添加到桌面") >= 0) {
        items[i].style.display = "none";
      }
    }
  }

  function schedule() {
    if (timer) return;
    timer = setTimeout(function () {
      timer = 0;
      hideItems();
    }, 300);
  }

  function boot() {
    hideItems();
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
