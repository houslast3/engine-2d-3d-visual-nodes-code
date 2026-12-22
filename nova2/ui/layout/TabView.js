// file: engine/ui/layout/TabView.js
// Sistema de abas reutilizável com suporte a ícones SVG inline (HTML seguro) e estado ativo limpo.

export function createTabView(tabs = [], extraClass = '') {
  const wrap = document.createElement('div');
  wrap.className = `tab-view${extraClass ? ` ${extraClass}` : ''}`;

  const bar = document.createElement('div');
  bar.className = 'tab-bar';
  const body = document.createElement('div');
  body.className = 'tab-body';

  const btns = new Map();
  const panes = new Map();

  const activate = (id) => {
    for (const [k, b] of btns) b.classList.toggle('active', k === id);
    for (const [k, p] of panes) p.classList.toggle('active', k === id);
    const t = tabs.find((x) => x.id === id);
    t?.onActivate?.();
  };

  tabs.forEach((t, i) => {
    const b = document.createElement('button');
    b.className = `tab-btn${i === 0 ? ' active' : ''}`;
    b.innerHTML = t.icon ? `${t.icon}<span>${t.label}</span>` : t.label;
    b.dataset.tabId = t.id;
    b.addEventListener('click', () => activate(t.id));
    bar.appendChild(b);
    btns.set(t.id, b);

    const p = document.createElement('div');
    p.className = `tab-pane${i === 0 ? ' active' : ''}`;
    if (t.content) p.appendChild(t.content);
    body.appendChild(p);
    panes.set(t.id, p);
  });

  wrap.append(bar, body);
  return { el: wrap, activate, bar, panes };
}
export default createTabView;
