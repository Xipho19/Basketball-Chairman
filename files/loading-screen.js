/* 统一加载界面：重建并移出 React 根节点，避免被 innerHTML 重绘销毁。 */
(function () {
  'use strict';

  var page = document.getElementById('loading-page');
  if (!page) return;

  // React 挂载在 #content 上，会整体替换子节点；把加载页移到 body 下，保证它活到结束。
  var content = document.getElementById('content');
  if (content && content.parentNode === document.body) {
    document.body.insertBefore(page, content);
  }

  page.innerHTML =
    '<div class="qp-loading-panel">' +
      '<img class="qp-loading-logo" src="img/loading-logo.png" alt="篮坛经理人">' +
      '<p class="qp-loading-sub">打造你的球队，书写属于你的王朝</p>' +
      '<div class="qp-loading-bar-wrap">' +
        '<div class="qp-loading-bar-track"><div id="loading-bar-fill"></div></div>' +
        '<div class="qp-loading-meta">' +
          '<span id="loading-status">正在检查浏览器环境...</span>' +
          '<span id="loading-percent">0%</span>' +
        '</div>' +
      '</div>' +
      '<p class="qp-loading-tip" id="loading-tip">正在加载球队、球员与比赛数据，请稍候…</p>' +
      '<div id="loading-error"></div>' +
      '<span id="loading-spinner"></span>' +
      '<span id="startup-ui"></span>' +
      '<span id="startup-worker"></span>' +
      '<div id="loading-checks"><div id="check-1"></div><div id="check-2"></div><div id="check-3"></div></div>' +
    '</div>';

  document.body.classList.add('qp-custom-loading');

  var finished = false;
  function finish() {
    if (finished) return;
    finished = true;
    page.classList.add('qp-loading-hide');
    window.setTimeout(function () {
      document.body.classList.remove('qp-custom-loading');
      if (page.parentNode) page.parentNode.removeChild(page);
    }, 520);
  }

  // React 加载完成时会渲染「进 入 球 馆」按钮；此时自动进入，并淡出新加载页。
  // 这样用户只看到一个加载界面，不需要再点一次。
  var sawLoader = false;
  var timer = window.setInterval(function () {
    var wrap = document.querySelector('.qp-ld-wrap');
    if (wrap) sawLoader = true;

    var status = document.getElementById('loading-status');
    var tip = document.getElementById('loading-tip');
    if (status && tip && status.textContent.indexOf('加载完成') >= 0) {
      tip.textContent = '正在进入球馆…';
    }

    // Service Worker 注册失败是可选能力，不应把启动页卡在错误提示上。
    var errorBox = document.getElementById('loading-error');
    if (errorBox && errorBox.style.display === 'block' && /ServiceWorker|sw\.js/i.test(errorBox.textContent || '')) {
      errorBox.style.display = 'none';
    }

    var button = document.querySelector('.qp-ld-enter button');
    if (button) {
      window.clearInterval(timer);
      try { button.click(); } catch (err) {}
      window.setTimeout(finish, 360);
      return;
    }

    // 如果 React 加载层已经自行消失，也结束新版加载页。
    if (sawLoader && !wrap) {
      window.clearInterval(timer);
      finish();
      return;
    }

    // 2026.11 起首页是模式选择页（没有「进入球馆」按钮），主内容出现即收尾。
    if (!wrap && document.querySelector('.tm-mode-grid')) {
      window.clearInterval(timer);
      finish();
    }
  }, 250);

})();
