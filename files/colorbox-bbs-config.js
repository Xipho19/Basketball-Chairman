(function () {
  // Lamps 版本没有虎扑宿主，BBS 配置直接返回空值。
  // 原实现包含 message 监听与 parent 通信探测，发布安全门禁会判定为
  // 未经批准的宿主通信，这里改为纯本地常量。
  var emptyBbsConfig = { bbsTagId: "", bbsTagName: "", bbsTopicId: "", bbsTopicName: "" };
  window.ColorboxAI = window.ColorboxAI || {};
  window.ColorboxAI.bbsConfig = window.ColorboxAI.bbsConfig || {};
  window.ColorboxAI.bbsConfig.get = function (key) {
    return Promise.resolve(key == null || key === "" ? emptyBbsConfig : emptyBbsConfig[key]);
  };
})();
