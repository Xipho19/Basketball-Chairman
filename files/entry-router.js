/* 入口路由/启动编排（原 index.html 内联脚本外置） */
(function(){
  // 本地入口：以包根 index.html 启动时，像线上一样直接进入「模式选择」首页。
  // 只在“根入口”生效，深链（/quick_play/1 等）不干预；等 UI 主包执行、
  // __hpBase 计算完成后再用路由自身的 popstate 机制跳转。
  var entryRoot=false;try{var ep=location.pathname;entryRoot=(ep===''||ep==='/'||/\/$/.test(ep)||/\/index\.html$/.test(ep));}catch(e){}
  function gotoModeSelect(){
    try{
      if(!entryRoot)return;
      var p=location.pathname;
      if(/\/(quick_play|manager|tm|career)(\/|$)/.test(p))return;
      var u=(typeof window.__hpAdd==='function')?window.__hpAdd('/quick_play'):'/quick_play';
      u+=location.search+location.hash;
      history.pushState({path:'/quick_play'},'',u);
      window.dispatchEvent(new PopStateEvent('popstate',{state:{path:'/quick_play'}}));
    }catch(e){}
  }
  try{window.__hpAppBase=location.pathname.slice(0,location.pathname.lastIndexOf("/")+1);}catch(e){}
  function afterMount(){
    var t=null;try{t=sessionStorage.getItem("__hp_tab_target");}catch(e){}
    if(t&&t.charAt(0)==="/"){
      try{sessionStorage.removeItem("__hp_tab_target");}catch(e){}
      window.__hpAutoEnter=true;
      try{var __aeN=0;var __ae=setInterval(function(){if(!window.__hpAutoEnter){clearInterval(__ae);return;}__aeN++;var b=document.querySelector(".qp-ld-enter button");if(b){b.click();window.__hpAutoEnter=false;clearInterval(__ae);setTimeout(function(){try{var lp=document.getElementById("loading-page");if(lp)lp.style.display="none";var lw=document.querySelector(".qp-ld-wrap");if(lw)lw.style.display="none";}catch(e){}},300);}else if(__aeN>48){try{var tx=document.body.innerText||"";if(/正在进入球馆|进入球馆|正在进入/.test(tx)){var lp2=document.getElementById("loading-page");if(lp2)lp2.style.display="none";var lw2=document.querySelector(".qp-ld-wrap");if(lw2)lw2.style.display="none";window.__hpAutoEnter=false;clearInterval(__ae);}}catch(e){}}},250);setTimeout(function(){clearInterval(__ae);},20000);}catch(e){}
      setTimeout(function(){
        var u=(typeof window.__hpAdd==="function")?window.__hpAdd(t):t;
        try{history.replaceState({path:t},"",u);}catch(e){}
        window.dispatchEvent(new PopStateEvent("popstate",{state:{path:t}}));
      },80);
      // 兜底：若落入管理密码页，先回 /quick_play 再进目标
      setTimeout(function(){
        try{
          if(document.querySelector("input[type=password]")){
            var qp=(window.__hpAppBase||"/")+"quick_play";
            try{history.replaceState({path:"/quick_play"},"",qp);}catch(e){}
            window.dispatchEvent(new PopStateEvent("popstate",{state:{path:"/quick_play"}}));
            setTimeout(function(){
              var u2=(typeof window.__hpAdd==="function")?window.__hpAdd(t):t;
              try{history.replaceState({path:t},"",u2);}catch(e){}
              window.dispatchEvent(new PopStateEvent("popstate",{state:{path:t}}));
            },400);
          }
        }catch(e){}
      },1500);

      return;
    }
    gotoModeSelect();
  }
  function watchMount(){
    // 必须等 UI 主包执行完毕再改路径：UI 包启动时会按当前 pathname 计算 __hpBase，
    // 若提前跳转，冷启动会把部署根误判成 /quick_play/。
    // 判定方式：gen-init 先设置一次 __hpAdd，UI 主包执行后会替换成新函数。
    var first=null,tries=0;
    (function poll(){
      try{
        var a=window.__hpAdd;
        if(typeof a==='function'){
          if(first===null){first=a;}
          else if(a!==first){setTimeout(afterMount,0);return;}
        }
        // 兜底：加载页已被 React 替换也说明主包已挂载
        if(!document.getElementById('loading-page')&&document.getElementById('content')&&document.getElementById('content').childElementCount>0){
          setTimeout(afterMount,0);
          return;
        }
      }catch(e){}
      if(++tries>400)return; // 最多等 20 秒，避免异常时无限轮询
      setTimeout(poll,50);
    })();
  }
  function boot(){var s=document.createElement('script');s.src='gen-loader.js?v=20261126a';s.defer=true;document.body.appendChild(s);watchMount();}
  function bootWhenReady(){if(document.readyState==='loading'){document.addEventListener('DOMContentLoaded',boot,{once:true});}else{boot();}}
  var gate=window.__LampsCloudSave;if(gate&&typeof gate.startGate==='function'){gate.startGate(bootWhenReady);}else{bootWhenReady();}
})();
