// file: engine/ui/components/Hierarchy.js
// Hierarquia profissional com ícones SVG inline, busca, visibilidade e seleção múltipla (Shift/Ctrl+Click).

import { icon } from '../icons.js';

export function createHierarchy(onSelect = () => {}, onAdd = () => {}, selectedIds = new Set()) {
  const wrap = document.createElement('div');
  wrap.className = 'dock-pane-inner';

  const bar = document.createElement('div');
  bar.className = 'mini-bar';
  const search = document.createElement('input');
  search.placeholder = 'Filtrar objetos...';
  search.style.flex = '1';
  search.style.minWidth = '0';
  const addBtn = document.createElement('button');
  addBtn.className = 'icon-btn btn-primary';
  addBtn.innerHTML = icon('plus', 12);
  addBtn.title = 'Adicionar elemento à cena';
  addBtn.addEventListener('click', () => onAdd());
  bar.append(search, addBtn);

  const list = document.createElement('div');
  list.className = 'tree-list';
  wrap.append(bar, list);

  let currentScene = null;

  const iconFor = (n) => {
    if (n.type === 'Light') return icon('sun', 13, 'ico-amber');
    if (n.type === 'Camera') return icon('camera', 13, 'ico-muted');
    if (n.type === 'Player') return icon('user', 13, 'ico-blue');
    if (n.type === 'Enemy') return icon('skull', 13, 'ico-red');
    if (n.type === 'Collectible') return icon('coin', 13, 'ico-amber');
    if (n.type === 'Platform') return icon('box', 13, n.userData?.moving ? 'ico-purple' : 'ico-green');
    if (n.type === 'Checkpoint' || n.type === 'Goal') return icon('flag', 13, n.type === 'Goal' ? 'ico-green' : 'ico-muted');
    return icon('box', 13, 'ico-muted');
  };

  const render = () => {
    list.innerHTML = '';
    if (!currentScene) return;
    const q = search.value.toLowerCase();
    const walk = (node, depth) => {
      if (node !== currentScene.root) {
        if (!q || node.name.toLowerCase().includes(q) || node.type.toLowerCase().includes(q)) {
          const row = document.createElement('div');
          row.className = `tree-item${selectedIds.has(node.id) ? ' selected' : ''}`;
          row.style.paddingLeft = `${6 + depth * 12}px`;
          const lbl = document.createElement('span');
          lbl.className = 'tree-label';
          lbl.innerHTML = `${iconFor(node)}<span>${node.name}</span>`;
          const eye = document.createElement('button');
          eye.className = 'tree-eye';
          eye.innerHTML = icon(node.visible ? 'eye' : 'eyeOff', 12);
          eye.title = node.visible ? 'Ocultar' : 'Mostrar';
          eye.style.opacity = node.visible ? '0.8' : '0.35';
          eye.addEventListener('click', (e) => {
            e.stopPropagation();
            node.setVisible(!node.visible);
            render();
          });
          row.append(lbl, eye);
          row.addEventListener('click', (e) => {
            onSelect(node, e.shiftKey || e.ctrlKey || e.metaKey);
            render();
          });
          list.appendChild(row);
        }
      }
      for (const c of node.children || []) walk(c, depth + 1);
    };
    walk(currentScene.root, -1);
  };

  search.addEventListener('input', render);

  return {
    el: wrap,
    setScene(scene) { currentScene = scene; render(); },
    select(node) {
      selectedIds.clear();
      if (node) selectedIds.add(node.id);
      render();
    },
    refresh: render
  };
}
export default createHierarchy;
