/* 底部导航兜底（Lamps 子路径）：
   该版本 TM / 王朝模式页面之间做 SPA 切换时，React 卸载会偶发 removeChild /
   insertBefore，原生表现为「点了没反应」。配合 files/dom-tolerance.js 垫片后，
   应用内路由已可稳定切换。这里接管 tab、设置齿轮、设置页跳转项的点击，直接走
   游戏自身的路由机制（pushState + popstate），不整页重载，避免黑屏转圈与闪烁：
   - .qp-mobile-tabbar a：底部 tab；
   - a.qp-topbar-settings：右上角设置齿轮；
   - .qp-settings-item「回到首页」→ /quick_play；「存档管理」→ /tm；
   - .qp-nav-group-menu-item：球队/球员分组菜单（阵容管理、比赛赛程等），
     导航后同时关闭菜单遮罩。 */
(function () {
  "use strict";

  // 调试开关：?tabfix=off 时不拦截，交给游戏原生路由
  try {
    if (/(^|[?&])tabfix=off(&|$)/.test(location.search)) return;
  } catch (e) {}

  function stripPath(url) {
    try {
      if (typeof window.__hpStrip === "function") return window.__hpStrip(url);
    } catch (e) {}
    return url;
  }

  function appBase() {
    var base = "/";
    try { base = window.__hpAppBase || "/"; } catch (e) {}
    if (base.charAt(base.length - 1) !== "/") base += "/";
    return base;
  }

  // 原地路由切换；pushState 失败时退回整页跳转
  function navigate(path) {
    var url = appBase() + path.replace(/^\//, "");
    try {
      history.pushState({ path: path }, "", url);
    } catch (e) {
      location.href = url;
      return;
    }
    window.dispatchEvent(new PopStateEvent("popstate", { state: { path: path } }));
  }

  document.addEventListener("click", function (ev) {
    var t = ev.target;
    if (!t || !t.closest) return;

    // 设置页里的跳转项
    var item = t.closest(".qp-settings-item");
    if (item) {
      var label = item.textContent || "";
      if (label.indexOf("回到首页") >= 0) {
        ev.preventDefault();
        ev.stopPropagation();
        navigate("/quick_play");
        return;
      }
      if (label.indexOf("存档管理") >= 0) {
        ev.preventDefault();
        ev.stopPropagation();
        navigate("/tm");
        return;
      }
      return;
    }

    // 球队/球员分组菜单项（阵容管理、战术布置、球队财务、门徒计划、比赛赛程…）
    var mi = t.closest(".qp-nav-group-menu-item");
    if (mi) {
      var mhref = mi.getAttribute("href") || "";
      if (mhref.charAt(0) === "/") {
        ev.preventDefault();
        ev.stopPropagation();
        var mpath = stripPath(mhref);
        closeNavMenu();
        if (stripPath(location.pathname + location.search) !== mpath) {
          navigate(mpath);
        }
      }
      return;
    }

    var a = t.closest(".qp-mobile-tabbar a, a.qp-topbar-settings");
    if (!a) return;
    var href = a.getAttribute("href") || "";
    if (href.charAt(0) !== "/") return;

    var path = stripPath(href);
    ev.preventDefault();
    ev.stopPropagation();

    if (stripPath(location.pathname + location.search) === path) return;

    navigate(path);
  }, true);

  // 关闭「球队 / 球员」分组菜单的遮罩（点击遮罩是游戏自带的关闭方式）
  function closeNavMenu() {
    try {
      var mask = document.querySelector(".qp-nav-group-mask");
      if (mask) mask.click();
    } catch (e) {}
  }
})();
