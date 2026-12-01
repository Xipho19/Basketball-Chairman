/* 传奇球员页图片异步解码 / 懒加载，降低长列表滚动时的卡顿。 */
(function () {
  "use strict";

  function tune() {
    try {
      var imgs = document.querySelectorAll(".qp-legends img");
      for (var i = 0; i < imgs.length; i++) {
        var im = imgs[i];
        if (!im.getAttribute("decoding")) im.decoding = "async";
        if (!im.getAttribute("loading")) im.setAttribute("loading", "lazy");
      }
    } catch (e) {}
  }

  var timer = 0;
  function schedule() {
    if (timer) return;
    timer = setTimeout(function () {
      timer = 0;
      tune();
    }, 300);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", tune, { once: true });
  } else {
    tune();
  }
  try {
    new MutationObserver(schedule).observe(document.body, {
      childList: true,
      subtree: true
    });
  } catch (e) {}
})();
