/* ============================================================
 * 本地离线预览补丁（非线上文件，仅用于本机调试）
 *
 * 问题：离线/本地打开时，虎扑 App 的原生桥不可用，
 *       ColorboxAI.auth.getUserInfo() 拿不到登录态，
 *       QuickPlay 会停在「需要登录」，无法进入游戏。
 *
 * 处理：用代码里内置的开发者账号（puid=local_dev）兜底，
 *       让单人模式可以直接进入。
 *
 * 移除方式：删掉 __ai_app.html 里对本文件的 <script> 引用即可，
 *           不影响任何线上逻辑。
 * ============================================================ */
(function () {
  var DEV = {
    code: 200,
    data: { islogin: 1, puid: "local_dev", nickname: "本地开发者", avatar: "" },
  };

  var tries = 0;
  function patch() {
    var c = window.ColorboxAI;
    if (c && c.auth && typeof c.auth.getUserInfo === "function") {
      try {
        c.auth.getUserInfo = function () {
          return Promise.resolve(DEV);
        };
        console.log("[local-dev-shim] 已启用本地开发者登录兜底");
        return true;
      } catch (e) {
        /* 属性不可写时忽略，交给重试 */
      }
    }
    return false;
  }

  if (!patch()) {
    var t = setInterval(function () {
      if (patch() || ++tries > 100) clearInterval(t);
    }, 20);
  }
})();