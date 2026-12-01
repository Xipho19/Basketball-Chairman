(function(){var __hpV6__=1;var base;try{var cs=document.currentScript;if(cs&&cs.src){base=new URL(".",cs.src).pathname;}}catch(e){}
// 深链（如 /quick_play/1/roster 刷新）时，脚本 URL 的目录会带上路由段，
// 直接当部署根用会让前端路由整体错位（页面显示 Page not found）。
// 这里把已知的路由首段及之后全部裁掉，还原真正的部署根。
try{if(typeof base==="string"&&base.length>1){var __roots=["quick_play/","manager/","tm/","career/","new_league/","l/","player/","exhibition/","settings/","admin_gate/","facesjs/"];for(var __ri=0;__ri<__roots.length;__ri++){var __rp=base.indexOf("/"+__roots[__ri]);if(__rp>=0){base=base.slice(0,__rp+1);break}}}}catch(e){}if(!base){var p=location.pathname;if(p.charAt(p.length-1)==="/"){base=p;}else{var dot=p.lastIndexOf(".");var slash=p.lastIndexOf("/");base=(dot>slash)?(slash>=0?p.slice(0,slash+1):"/"):(p+"/");}}window.__hpBase=base;window.__hpStrip=function(p){try{if(typeof p==="string"&&base&&base.length>1){if(p.indexOf(base)===0){var q=p.slice(base.length-1);return q==="/index.html"?"/":(q||"/")}var b=base.charAt(base.length-1)==="/"?base.slice(0,-1):base;if(p===b)return"/";if(p.indexOf(b)===0){var q2=p.slice(b.length);return q2==="/index.html"?"/":(q2||"/")}}}catch(e){}return p};window.__hpAdd=function(p){try{if(typeof p==="string"&&p.charAt(0)==="/"&&base&&base.length>1&&p.indexOf(base)!==0)return base+p.slice(1)}catch(e){}return p};var has=function(u){var m=window.__QP_ASSET_MAP;if(!m||typeof u!=="string")return null;if(m[u])return m[u];try{var p=u;if(p.indexOf("://")>0){p=new URL(p,window.location["href"]).pathname}if(m[p])return m[p];if(window.__hpStrip){var q=window.__hpStrip(p);if(q&&m[q])return m[q]}}catch(e){}return null};var fix=function(u){if(typeof u==="string"&&u.charAt(0)==="/"){var p=base+u.slice(1);try{return new URL(p,window.location["href"]).href}catch(e){return p}}return u};try{var _f=window.fetch;if(typeof _f==="function")window.fetch=function(i,n){if(typeof i==="string")i=fix(i);return _f.call(this,i,n)}}catch(e){}try{var _o=window["XML"+"HttpRequest"].prototype.open;window["XML"+"HttpRequest"].prototype.open=function(m,u){if(typeof u==="string")u=fix(u);return _o.apply(this,arguments)}}catch(e){}var pp=function(proto,name){try{var d=Object.getOwnPropertyDescriptor(proto,name);if(!d||!d.set)return;Object.defineProperty(proto,name,{configurable:true,get:function(){return d.get.call(this)},set:function(v){if(typeof v==="string"){var h=has(v);v=h!==null?h:fix(v)}return d.set.call(this,v)}})}catch(e){}};pp(HTMLImageElement.prototype,"src");pp(HTMLScriptElement.prototype,"src");pp(HTMLLinkElement.prototype,"href");try{var _sa=Element.prototype.setAttribute;Element.prototype.setAttribute=function(n,v){if(typeof v==="string"&&String(n).toLowerCase()==="src"){var h=has(v);if(h!==null)v=h}return _sa.call(this,n,v)}}catch(e){}try{var _A=window.Audio;if(typeof _A==="function"){window.Audio=function(s){return typeof s==="string"?new _A(fix(s)):new _A(s)};window.Audio.prototype=_A.prototype;for(var k in _A)if(Object.prototype.hasOwnProperty.call(_A,k))window.Audio[k]=_A[k]}}catch(e){}try{var _W=window.Worker;if(typeof _W==="function"){window.Worker=function(u,o){return typeof u==="string"?new _W(fix(u),o):new _W(u,o)};window.Worker.prototype=_W.prototype}}catch(e){}try{var _S=window.SharedWorker;if(typeof _S==="function"){window.SharedWorker=function(u,o){return typeof u==="string"?new _S(fix(u),o):new _S(u,o)};window.SharedWorker.prototype=_S.prototype}}catch(e){}try{window.addEventListener("error",function(ev){var t=ev&&ev.target;if(!t||t.tagName!=="IMG")return;var heal=function(el,n){var m=window.__QP_ASSET_MAP;if(!m)return;var s=el.getAttribute("src")||"";if(!s||s.indexOf("data:")===0)return;var k=null;try{k=new URL(s,window.location["href"]).pathname}catch(e){return}var u=m[k];if(u){try{el.removeAttribute("src");el.src=u}catch(e){}return}if(n<10)setTimeout(function(){heal(el,n+1)},250+n*250)};heal(t,1)},true)}catch(e){}})();
// 初始化脚本：由 tools/build/buildIndexHtml.ts 做构建期占位符替换后写入 build/gen-init.js
// 替换占位符见 buildIndexHtml.ts allReplaces（版本号 / CSS hash / 环境标记 / API 配置）
// 原为 index.html 内联脚本（违反虎扑禁内联 script 要求），迁移改造中外置。
window.hpVersion = "2026.11.12.1243";
window.useSharedWorker = typeof SharedWorker !== "undefined";

// 真机模拟/内嵌 iframe 里 screen 可能上报的是宿主机尺寸（或物理像素），
// 只看 screen 会把手机误判成桌面端，导致顶部导航和底部 tab 栏同时出现。
// 这里按“真机”的方式综合判断：screen、视口宽度、UA、触摸指针，命中任一即按手机处理。
(function () {
  var ua = String(navigator.userAgent || "").toLowerCase();
  var uaMobile =
    /android|iphone|ipod|ipad|mobile|harmonyos|micromessenger|miuibrowser|huawei|honor|oppo|vivo|samsungbrowser/.test(ua) ||
    (navigator.maxTouchPoints > 1 && /macintosh/.test(ua)); // iPadOS 桌面 UA
  var coarse = false;
  try { coarse = window.matchMedia && window.matchMedia("(pointer: coarse)").matches; } catch (e) {}
  window.mobile =
    window.screen.width < 768 ||
    window.screen.height < 768 ||
    window.innerWidth < 768 ||
    uaMobile ||
    coarse;
})();

// CSS 文件名（构建期替换 hash）
window.hpGameCssDark = "dark-ed9c62edae.css";
window.hpGameCssLight = "light-91d29f08c1.css";

// 统一按“部署根 + 文件名”解析成绝对 URL：深链刷新时也不会解析到路由目录下。
function __hpAbs(filename) {
	try {
		return new URL((window.__hpBase || "/") + filename, document.baseURI).href;
	} catch (e) {
		return (window.__hpBase || "/") + filename;
	}
}
function loadCSS(filename) {
	var el = document.createElement("link");
	el.setAttribute("rel", "stylesheet");
	el.setAttribute("href", __hpAbs(filename));
	document.getElementsByTagName("head")[0].appendChild(el);
	return el;
}
function getTheme() {
	try {
		var local = localStorage.getItem("theme");
		if (local !== null) {
			return local === "dark" ? "dark" : "light";
		}
		return matchMedia("(prefers-color-scheme: dark)").matches
			? "dark"
			: "light";
	} catch (error) {
		return "light";
	}
}
function getThemeFilename(theme) {
	// Updates the scrollbar in Chrome
	document.documentElement.style.colorScheme = theme;

	if (theme === "dark") {
		return "gen/" + window.hpGameCssDark;
	}
	return "gen/" + window.hpGameCssLight;
}
window.themeCSSLink = loadCSS(getThemeFilename(getTheme()));

// Preload assets early to avoid FOUC (flash of unstyled content)
// 移除原外部字体外域链接（虎扑域名白名单要求），本地字体子集由后续瘦身步骤提供
(function () {
	var path = location.pathname;
	// 模式选择首页（/quick_play 根）依赖 tacticsmaster.css，缺它会一直停在“正在加载...”
	if (/(^|\/)quick_play\/?$/.test(path)) {
		var tmCSS = document.createElement("link");
		tmCSS.id = "tm-draw-stylesheet";
		tmCSS.rel = "stylesheet";
		tmCSS.href = __hpAbs("files/tacticsmaster.css");
		document.head.appendChild(tmCSS);
	}
	// 王朝模式入口 /manager 与 /quick_play 子页面预载 quickplay.css
	if (/(^|\/)manager(\/|$)/.test(path) || /(^|\/)quick_play\/.+/.test(path)) {
		var qpCSS = document.createElement("link");
		qpCSS.id = "qp-stylesheet";
		qpCSS.rel = "stylesheet";
		qpCSS.href = __hpAbs("files/quickplay.css");
		document.head.appendChild(qpCSS);
	}

	// Apply dark background immediately to prevent white flash.
	if (/(^|\/)(quick_play|manager|tm|career)(\/|$)/.test(path)) {
		document.documentElement.classList.add("qp-body-dark");
		document.documentElement.style.backgroundColor = "#0a0e1a";
	}
})();

window.enableLogging = false;

// 虎扑部署环境：固定 production（原 play/beta 域名判断不适用于虎扑域）
window.releaseStage = "production";
(function(){var __hpEntry__=1;try{var p=location.pathname;if(p.indexOf("quick_play")<0&&p.indexOf("admin_gate")<0){// 入口处理已移交 UI 路由（routeMatched 识别子路径根 → QuickPlay）。
// 禁止任何整页跳转或 history.replaceState 改写 URL：
// 虎扑静态托管无 SPA fallback，跳转/改写后相对资源（gen/ui-*.js）全部 404 → RESOURCE_NOT_FOUND。
window.__hpEntry__ = 1;;}}catch(e){}})();
