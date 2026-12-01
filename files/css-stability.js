/* 样式表稳定性：
   1) 游戏 TM 模式在页面挂载时会把 #qp-stylesheet（quickplay.css，约 1.4MB）的 href
      重写成 ?v=Date.now()，强制重新下载整份样式表。手机上网络慢，重载期间页面会
      短暂闪出无样式状态（FOUC）。这里拦截“只有缓存参数 v 变化”的 href 更新：
      样式表已加载成功时保持不变；首次创建、真正换文件、或加载失败时仍走原生。
   2) 游戏在部分页面会重复插入同一份样式表（同文件、不同 ?v=），每插一次都会
      短暂压过我们的浅色主题，造成整页深浅闪烁。这里对“同一路径且已成功加载”
      的重复 <link> 直接丢弃，只保留已生效的那一份。 */
(function () {
  "use strict";

  function norm(u) {
    try {
      var url = new URL(u, location.href);
      url.searchParams.delete("v");
      return url.href;
    } catch (e) {
      return String(u).replace(/([?&])v=[^&]*/g, "").replace(/[?&]$/, "");
    }
  }

  try {
    var proto = HTMLLinkElement.prototype;
    var d = Object.getOwnPropertyDescriptor(proto, "href");
    if (d && d.set) {
      Object.defineProperty(proto, "href", {
        configurable: true,
        get: function () {
          return d.get.call(this);
        },
        set: function (v) {
          try {
            if (typeof v === "string" && this.sheet) {
              var cur = d.get.call(this) || "";
              if (cur && norm(cur) === norm(v)) return; // 仅缓存参数变化，跳过重载
            }
          } catch (e) {}
          return d.set.call(this, v);
        }
      });
    }
  } catch (e) {}

  // 重复样式表去重：新插入的 link 若与已加载的样式表同路径，立即移除新节点。
  try {
    new MutationObserver(function (muts) {
      for (var i = 0; i < muts.length; i++) {
        var added = muts[i].addedNodes;
        for (var j = 0; j < added.length; j++) {
          var n = added[j];
          if (!n || n.nodeType !== 1 || n.tagName !== "LINK" || n.rel !== "stylesheet") continue;
          var href = n.href || "";
          if (!href || href.indexOf("data:") === 0) continue;
          var dup = false;
          var links = document.head.querySelectorAll('link[rel="stylesheet"]');
          for (var k = 0; k < links.length; k++) {
            var l = links[k];
            if (l === n || !l.sheet) continue;
            if (norm(l.href) === norm(href)) { dup = true; break; }
          }
          if (dup && n.parentNode) n.parentNode.removeChild(n);
        }
      }
    }).observe(document.head, { childList: true });
  } catch (e) {}
})();
