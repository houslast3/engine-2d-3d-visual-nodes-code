// file: engine/ui/components/LayersPanel.js
// Sistema completo de Layers (camadas) para jogos 2D e 3D:
// adicionar, renomear, visibilidade, bloqueio, opacidade, reordenar e atribuir objetos selecionados.

export function createDefaultLayers() {
  return [
    { id: 0, name: 'Background', color: '#64748b', visible: true, locked: false, opacity: 1 },
    { id: 1, name: 'Plataformas / Cenário', color: '#22c55e', visible: true, locked: false, opacity: 1 },
    { id: 2, name: 'Gameplay (Player/Inim.)', color: '#4f8cff', visible: true, locked: false, opacity: 1 },
    { id: 3, name: 'Coletáveis / FX', color: '#facc15', visible: true, locked: false, opacity: 1 },
    { id: 4, name: 'UI / Overlay', color: '#a855f7', visible: true, locked: false, opacity: 1 }
  ];
}

export function createLayersPanel(callbacks = {}) {
  const wrap = document.createElement('div');
  wrap.className = 'layers-wrap';

  let layers = createDefaultLayers();
  let activeLayerId = 2;
  let nextId = 5;
  let currentScene = null;

  const bar = document.createElement('div');
  bar.className = 'mini-bar';

  const btnAdd = document.createElement('button');
  btnAdd.textContent = '+ Layer';
  btnAdd.addEventListener('click', () => {
    const colors = ['#38bdf8', '#f472b6', '#fb923c', '#34d399', '#c084fc'];
    const ly = { id: nextId++, name: `Layer ${nextId - 1}`, color: colors[nextId % colors.length], visible: true, locked: false, opacity: 1 };
    layers.push(ly);
    activeLayerId = ly.id;
    syncToScene();
    render();
    callbacks.onChange?.(layers);
  });

  const btnAssign = document.createElement('button');
  btnAssign.className = 'btn-primary';
  btnAssign.textContent = '→ Mover sel.';
  btnAssign.title = 'Move os objetos selecionados para a layer ativa';
  btnAssign.addEventListener('click', () => {
    const count = callbacks.onAssignSelected?.(activeLayerId) || 0;
    render();
    callbacks.onNotify?.(count ? `${count} objeto(s) movido(s) p/ Layer "${getActiveLayer()?.name}".` : 'Selecione objetos primeiro.', count ? 'success' : 'warn');
  });

  const list = document.createElement('div');
  list.className = 'layers-list';

  const getActiveLayer = () => layers.find((l) => l.id === activeLayerId) || layers[0];

  const syncToScene = () => {
    if (currentScene) currentScene.layers = layers;
  };

  const countInLayer = (id) => {
    if (!currentScene) return 0;
    let c = 0;
    currentScene.traverse((n) => { if (n !== currentScene.root && (n.layer ?? 1) === id) c++; });
    return c;
  };

  const render = () => {
    list.innerHTML = '';
    layers.forEach((ly, idx) => {
      const row = document.createElement('div');
      row.className = `layer-row${ly.id === activeLayerId ? ' active' : ''}`;
      row.addEventListener('click', () => { activeLayerId = ly.id; render(); });

      const dot = document.createElement('input');
      dot.type = 'color';
      dot.value = ly.color;
      dot.className = 'layer-color';
      dot.addEventListener('input', (e) => { ly.color = e.target.value; });
      dot.addEventListener('click', (e) => e.stopPropagation());

      const name = document.createElement('input');
      name.value = ly.name;
      name.className = 'layer-name';
      name.addEventListener('input', (e) => { ly.name = e.target.value; });
      name.addEventListener('click', (e) => e.stopPropagation());

      const badge = document.createElement('span');
      badge.className = 'layer-count';
      badge.textContent = String(countInLayer(ly.id));
      badge.title = 'Objetos nesta layer';

      const op = document.createElement('input');
      op.type = 'range'; op.min = '0.1'; op.max = '1'; op.step = '0.05';
      op.value = ly.opacity;
      op.title = `Opacidade: ${Math.round(ly.opacity * 100)}%`;
      op.style.width = '46px';
      op.addEventListener('input', (e) => { ly.opacity = Number(e.target.value); callbacks.onChange?.(layers); });
      op.addEventListener('click', (e) => e.stopPropagation());

      const eye = document.createElement('button');
      eye.textContent = ly.visible ? '👁' : '🚫';
      eye.title = 'Mostrar / Ocultar layer';
      eye.className = 'icon-btn';
      eye.addEventListener('click', (e) => {
        e.stopPropagation();
        ly.visible = !ly.visible;
        render();
        callbacks.onChange?.(layers);
      });

      const lock = document.createElement('button');
      lock.textContent = ly.locked ? '🔒' : '🔓';
      lock.title = 'Bloquear seleção nessa layer';
      lock.className = 'icon-btn';
      lock.addEventListener('click', (e) => { e.stopPropagation(); ly.locked = !ly.locked; render(); });

      const up = document.createElement('button');
      up.textContent = '↑'; up.className = 'icon-btn';
      up.disabled = idx === 0;
      up.addEventListener('click', (e) => {
        e.stopPropagation();
        if (idx > 0) { [layers[idx - 1], layers[idx]] = [layers[idx], layers[idx - 1]]; syncToScene(); render(); }
      });

      const dn = document.createElement('button');
      dn.textContent = '↓'; dn.className = 'icon-btn';
      dn.disabled = idx === layers.length - 1;
      dn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (idx < layers.length - 1) { [layers[idx + 1], layers[idx]] = [layers[idx], layers[idx + 1]]; syncToScene(); render(); }
      });

      const del = document.createElement('button');
      del.textContent = '×'; del.className = 'icon-btn';
      del.title = 'Excluir layer';
      del.addEventListener('click', (e) => {
        e.stopPropagation();
        if (layers.length <= 1) return;
        layers = layers.filter((x) => x.id !== ly.id);
        if (activeLayerId === ly.id) activeLayerId = layers[0].id;
        syncToScene();
        render();
      });

      row.append(dot, name, badge, op, eye, lock, up, dn, del);
      list.appendChild(row);
    });
  };

  bar.append(btnAdd, btnAssign);
  wrap.append(bar, list);
  render();

  return {
    el: wrap,
    setScene(scene) {
      currentScene = scene;
      if (!Array.isArray(scene.layers)) scene.layers = layers;
      else layers = scene.layers;
      render();
    },
    getLayers: () => layers,
    isLayerLocked: (id) => Boolean(layers.find((l) => l.id === id)?.locked),
    getActiveLayerId: () => activeLayerId,
    refresh: render
  };
}
export default createLayersPanel;
