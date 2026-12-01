
  // 注入本地用户，直接命中游戏自带的 auth fallback，跳过虎扑登录墙。
  window.userInfo = {
    code: 200,
    data: { islogin: 1, puid: "local-1", nickname: "本地玩家", avatar: "" }
  };
