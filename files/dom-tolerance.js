/* DOM 容错垫片：
   本游戏 UI 包（ui-2026.11.x）在 SPA 路由切换时，React 卸载/插入节点偶发
   NotFoundError: removeChild / insertBefore（节点已被别处移走）。原生表现为
   「点 tab 后 URL 变了但页面不切换」。这里把这两个 DOM 操作改为宽容模式：
   - removeChild: 节点不是当前父节点的子节点时，静默返回，不抛错；
   - insertBefore: 参照节点不在父节点下时，退化为 appendChild。
   仅在异常分支生效，正常路径行为与原生一致。 */
(function () {
  "use strict";
  try {
    var R = Node.prototype.removeChild;
    Node.prototype.removeChild = function (child) {
      try {
        return R.call(this, child);
      } catch (e) {
        return child;
      }
    };
    var I = Node.prototype.insertBefore;
    Node.prototype.insertBefore = function (node, ref) {
      try {
        return I.call(this, node, ref);
      } catch (e) {
        try {
          return this.appendChild(node);
        } catch (e2) {
          return node;
        }
      }
    };
  } catch (e) {}
})();
