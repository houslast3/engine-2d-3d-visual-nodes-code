// file: engine/ui/layout/SplitView.js
export function createSplitView(a, b, dir = 'horizontal') {
  const wrap = document.createElement('div');
  wrap.style.display = 'flex';
  wrap.style.flexDirection = dir === 'vertical' ? 'column' : 'row';
  wrap.style.flex = '1';
  wrap.style.minHeight = '0';
  wrap.append(a, b);
  return wrap;
}
export default createSplitView;
