// file: engine/ui/components/StatusBar.js
export function createStatusBar() {
  const bar = document.createElement('footer');
  bar.id = 'statusbar';
  const left = document.createElement('span');
  left.textContent = 'LLF Game Engine v2.0 • Pronto';
  const right = document.createElement('span');
  right.style.fontFamily = 'var(--font-mono)';
  right.textContent = '60 FPS • API: 1000 funções • Draw: 130 funções';
  bar.append(left, right);
  return {
    el: bar,
    setMessage(msg) { left.textContent = `LLF Game Engine v2.0 • ${msg}`; },
    setStats(fps, extra = '') { right.textContent = `${fps} FPS${extra ? ' • ' + extra : ''} • API: 1000 • Draw: 130`; }
  };
}
export default createStatusBar;
