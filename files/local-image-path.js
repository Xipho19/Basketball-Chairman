/* 包内图片路径修正：
   数据表里的球员/队徽图片使用 `/_cdn/...` 根路径；Lamps 将游戏挂在
   `/minigame/package/<id>/` 子路径下，根路径会 404。
   这里把 `/_cdn/` 开头的图片地址补上 `window.__hpBase`，确保全部命中包内资源。
   不发起任何外部请求。 */
(function () {
  "use strict";

  function base() {
    var b = "/";
    try { b = window.__hpBase || "/"; } catch (e) {}
    if (b.charAt(b.length - 1) !== "/") b += "/";
    return b;
  }

  var IMG_EXT = /\.(png|webp|jpe?g|avif)(\?.*)?$/i;
  var LOCAL_RE = /^\/(?:img|files|gen|ico)\//;

  // 老存档里保存的旧虎扑图床地址，三种形态都要兼容：
  //   1) https://i11.hoopchina.com.cn/all-backend/x.png
  //   2) //i11.hoopchina.com.cn/all-backend/x.png
  //   3) /_cdn/i11.hoopchina.com.cn/all-backend/x.png
  //   4) gen-init 预解析后的绝对地址 .../package/<id>/_cdn/i11.hoopchina.com.cn/x.png
  // 统一提取出 all-backend/... 相对路径，改写到包内压缩后的 _cdn/media/...webp。
  function oldCdnPath(u) {
    var m =
      u.match(/^https?:\/\/i11\.hoopchina\.com\.cn\/([^?#]+)/i) ||
      u.match(/^\/\/i11\.hoopchina\.com\.cn\/([^?#]+)/i) ||
      u.match(/\/_cdn\/i11\.hoopchina\.com\.cn\/([^?#]+)/i);
    return m ? m[1] : null;
  }

  function fixUrl(u) {
    try {
      if (typeof u !== "string") return u;
      var oldPath = oldCdnPath(u);
      if (oldPath) {
        return base() + "_cdn/media/" + oldPath.replace(IMG_EXT, ".webp");
      }
      if (u.indexOf("/_cdn/") === 0) {
        return base() + u.slice(1);
      }
      // 包内静态资源（/img、/files、/gen、/ico）在子路径部署时补前缀
      if (LOCAL_RE.test(u)) {
        return base() + u.slice(1);
      }
    } catch (e) {}
    return u;
  }

  function fixSrcset(v) {
    if (typeof v !== "string" || !v) return v;
    return v.split(",").map(function (part) {
      var t = part.trim();
      if (!t) return t;
      var sp = t.split(/\s+/);
      sp[0] = fixUrl(sp[0]);
      return sp.join(" ");
    }).join(", ");
  }

  try {
    var d = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, "src");
    if (d && d.set) {
      Object.defineProperty(HTMLImageElement.prototype, "src", {
        configurable: true,
        enumerable: d.enumerable,
        get: d.get,
        set: function (v) { return d.set.call(this, fixUrl(v)); }
      });
    }
  } catch (e) {}
  try {
    var sd = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, "srcset");
    if (sd && sd.set) {
      Object.defineProperty(HTMLImageElement.prototype, "srcset", {
        configurable: true,
        enumerable: sd.enumerable,
        get: sd.get,
        set: function (v) { return sd.set.call(this, fixSrcset(v)); }
      });
    }
  } catch (e) {}
  try {
    var sa = Element.prototype.setAttribute;
    Element.prototype.setAttribute = function (name, value) {
      try {
        var n = String(name).toLowerCase();
        if (this.tagName === "IMG") {
          if (n === "src") value = fixUrl(value);
          else if (n === "srcset") value = fixSrcset(value);
        }
      } catch (e) {}
      return sa.call(this, name, value);
    };
  } catch (e) {}

  function isRawLocal(u) {
    return typeof u === "string" && (u.indexOf("/_cdn/") === 0 || LOCAL_RE.test(u));
  }

  function scan() {
    try {
      var list = document.getElementsByTagName("img");
      for (var i = 0; i < list.length; i++) {
        var img = list[i];
        var raw = img.getAttribute("src") || "";
        if (isRawLocal(raw) && !img.__hpCdnFixed) {
          img.__hpCdnFixed = true;
          img.src = raw;
        }
        var ss = img.getAttribute("srcset") || "";
        if (isRawLocal(ss) && !img.__hpCdnFixed2) {
          img.__hpCdnFixed2 = true;
          img.srcset = ss;
        }
      }
    } catch (e) {}
    scanBg(document);
  }

  /* 内联 background-image（教练头像等）同样需要子路径前缀 */
  function fixBg(el) {
    try {
      if (!el || el.nodeType !== 1 || !el.style) return;
      var bg = el.style.backgroundImage;
      if (!bg || bg.indexOf("url(") < 0) return;
      var nb = bg.replace(/url\((['"]?)(\/(?:img|files|gen|ico)\/[^'")]+)\1\)/g, function (m, q, p) {
        return "url(" + q + base() + p.slice(1) + q + ")";
      });
      if (nb !== bg && !el.__hpBgFixed) {
        el.__hpBgFixed = true;
        el.style.backgroundImage = nb;
      }
    } catch (e) {}
  }
  function scanBg(root) {
    try {
      var node = root || document;
      if (node.querySelectorAll) {
        var list = node.querySelectorAll('[style*="background"]');
        for (var i = 0; i < list.length; i++) fixBg(list[i]);
      }
      if (node.nodeType === 1) fixBg(node);
    } catch (e) {}
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", scan);
  } else {
    scan();
  }
  try {
    new MutationObserver(function (muts) {
      for (var i = 0; i < muts.length; i++) {
        var added = muts[i].addedNodes;
        for (var j = 0; j < added.length; j++) {
          var n = added[j];
          if (n && n.nodeType === 1) {
            if (n.tagName === "IMG") {
              var raw = n.getAttribute("src") || "";
              if (isRawLocal(raw) && !n.__hpCdnFixed) {
                n.__hpCdnFixed = true;
                n.src = raw;
              }
            } else {
              scan();
            }
            scanBg(n);
          }
        }
      }
    }).observe(document.documentElement, { childList: true, subtree: true });
  } catch (e) {}
})();
