(function(){window.addEventListener("error",function(e){try{var el=document.getElementById("loading-error");if(el&&el.style.display!=="block"){var m="加载出错："+(e.message||e.type||"未知错误");if(e.filename){m+=" ("+e.filename+(e.lineno?":"+e.lineno:"")+")";}el.textContent=m;el.style.display="block";}}catch(err){}});window.addEventListener("unhandledrejection",function(e){try{var _m=e.reason&&e.reason.message?e.reason.message:String(e.reason);if(/ServiceWorker|sw\.js/i.test(_m))return;var el=document.getElementById("loading-error");if(el&&el.style.display!=="block"){el.textContent="异步加载失败："+(e.reason&&e.reason.message?e.reason.message:String(e.reason));el.style.display="block";}}catch(err){}});})();
// 加载进度脚本：原为 index.html 内联 script（第 364-517 行），迁移改造中外置。
// 无构建期占位符（hpVersion 运行时读取 window.hpVersion），可原样使用。
// watch 模式下经 buildIndexHtml.ts 将 -" + hpVersion + " 替换为空以匹配无版本号产物。
var loadingPage = document.getElementById("loading-page");
var loadingStatus = document.getElementById("loading-status");
var loadingPercent = document.getElementById("loading-percent");
var loadingBarFill = document.getElementById("loading-bar-fill");
var loadingError = document.getElementById("loading-error");
var loadingSpinner = document.getElementById("loading-spinner");
var startupUI = document.getElementById("startup-ui");
var startupWorker = document.getElementById("startup-worker");
var check1 = document.getElementById("check-1");
var check2 = document.getElementById("check-2");
var check3 = document.getElementById("check-3");

var callbackProgress = 0;
var displayProgress = 0;
var startTime = Date.now();

// Time-based fallback: smoothly advances to 90% over ~40 seconds.
function getTimeProgress() {
	var elapsed = (Date.now() - startTime) / 1000;
	if (elapsed >= 40) return 90;
	var t = elapsed / 40;
	return t * t * (3 - 2 * t) * 90; // smoothstep easing
}

function getStageText(progress) {
	if (progress < 10) return "正在检查浏览器环境...";
	if (progress < 60) return "正在加载游戏界面...";
	if (progress < 100) return "正在加载游戏引擎...";
	return "加载完成";
}

function animateProgress() {
	var effective = Math.max(callbackProgress, getTimeProgress());
	displayProgress += (effective - displayProgress) * 0.1;
	if (Math.abs(effective - displayProgress) < 0.3) {
		displayProgress = effective;
	}
	var rounded = Math.round(displayProgress);
	loadingBarFill.style.width = rounded + "%";
	loadingPercent.textContent = rounded + "%";
	loadingStatus.textContent = getStageText(rounded);
	check1.className = "loading-check-item " + (rounded >= 10 ? "done" : "active");
	check2.className = "loading-check-item " + (rounded >= 60 ? "done" : rounded >= 10 ? "active" : "");
	check3.className = "loading-check-item " + (rounded >= 100 ? "done" : rounded >= 60 ? "active" : "");
	requestAnimationFrame(animateProgress);
}
requestAnimationFrame(animateProgress);

function setStage(progress, statusText) {
	callbackProgress = progress;
	if (loadingError.style.display === "block") {
		hideError();
	}
}

function showError(msg) {
	// 纯文本错误提示：一律走 textContent，避免任何 HTML 解析入口（安全审计要求）
	loadingError.textContent = msg;
	loadingError.style.display = "block";
	loadingSpinner.style.animationPlayState = "paused";
}

function hideError() {
	loadingError.style.display = "none";
	loadingSpinner.style.animationPlayState = "running";
}

var timeoutID = setTimeout(function () {
	showError("加载时间较长，请尝试刷新页面或检查网络连接。");
}, 60000);

function withGoodBrowser() {
	setStage(10, "正在加载游戏界面...");
	startupUI.textContent = "正在加载...";
	startupWorker.textContent = "正在加载...";

	var body = document.getElementsByTagName("body").item(0);
	var script = document.createElement("script");
	script.type = "module";
	// 按部署根拼成绝对 URL：深链（/quick_play/1/roster 刷新）时也能找到主包。
	// ?v= 只用于刷新浏览器/CDN 上可能残留的旧包（文件名不变，内容会随补丁更新）
	var __hpRoot = "/";
	try { __hpRoot = window.__hpBase || "/"; } catch (e) {}
	try {
		script.src = new URL(__hpRoot + "gen/ui-" + hpVersion + ".js?v=20261126light", document.baseURI).href;
	} catch (e) {
		script.src = __hpRoot + "gen/ui-" + hpVersion + ".js?v=20261126light";
	}
	body.appendChild(script);
}

var count = 0;
function withGoodUI() {
	count += 1;
	setStage(60, "正在加载游戏引擎...");
	if (count === 2) {
		clearTimeout(timeoutID);
	}
}
function withGoodWorker() {
	count += 1;
	setStage(100, "加载完成");
	if (count === 2) {
		clearTimeout(timeoutID);
	}
}

function checkBrowser() {
	if (typeof TextDecoderStream === "undefined") {
		return false;
	}
	if (!String.prototype.replaceAll) {
		return false;
	}
	return true;
}

function isHupu() {
	try {
		return (
			typeof window !== "undefined" &&
			typeof window.ColorboxAI !== "undefined" &&
			typeof window.ColorboxAI.storage !== "undefined"
		);
	} catch (err) {
		return false;
	}
}

function goodIDB(cb) {
	// 虎扑平台无 IndexedDB，跳过检测直接放行
	if (isHupu()) {
		cb("good");
		return;
	}
	if (typeof indexedDB === "undefined" || !checkBrowser()) {
		cb("bad");
		return;
	}
	var __idbFlag = null; try { __idbFlag = localStorage.getItem("goodIDB"); } catch (err) {} if (__idbFlag) {
		cb("good");
		return;
	}
	var openRequest; try { openRequest = indexedDB.open("__detectIDB_test2", 1); } catch (err) { cb("good"); return; }
	openRequest.onerror = function (evt) {
		console.error(evt.target.error);
		if (
			evt.target.error.message.indexOf("aborted") >= 0 ||
			evt.target.error.message.indexOf("full") >= 0
		) {
			cb("good");
		} else {
			cb("open-failed");
		}
	};
	openRequest.onsuccess = function (evt) {
		cb("good");
	};
}

goodIDB(function (idbResult) {
	if (idbResult !== "good") {
		var errorMsg;
		if (idbResult === "open-failed") {
			errorMsg = "无法存储数据。请检查浏览器是否禁用了 Cookie，启用后刷新页面。";
		} else {
			errorMsg = "当前浏览器版本较低，部分功能可能无法正常使用，建议使用 Chrome 或 Edge 最新版本。";
		}
		showError(errorMsg);
		clearTimeout(timeoutID);
	} else {
		// 虎扑环境 localStorage 配额可能被限制/占满，goodIDB 检测标记只在
		// 浏览器版（有 IndexedDB）才有意义，且写失败(静默)不能阻塞进入游戏，
		// 故虎扑环境直接跳过写入。
		if (!isHupu()) {
			try {
				localStorage.setItem("goodIDB", "1");
			} catch (err) {
				// 忽略：标记只是缓存，写失败不影响启动
			}
		}
		withGoodBrowser();
	}
});
