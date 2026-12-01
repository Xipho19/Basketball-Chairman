/* ServiceWorker 守卫：
   构建自带的 Workbox 逻辑会注册 /sw.js（offline 缓存）。Lamps 静态托管包里
   没有 sw.js，注册必然 404，产生控制台报错和未处理 Promise 拒绝。
   这里让注册直接以 "Rejected" 失败——游戏侧对 message === 'Rejected' 的注册
   失败是静默跳过的，功能不受影响，也避免再发出 404 请求。 */
(function () {
  "use strict";
  try {
    var sw = navigator.serviceWorker;
    if (sw && typeof sw.register === "function") {
      sw.register = function () {
        return Promise.reject(new Error("Rejected"));
      };
    }
  } catch (e) {}
})();
