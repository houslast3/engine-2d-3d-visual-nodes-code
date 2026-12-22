// file: engine/ui/components/MapsPanel.js
// Sistema completo de Mapas / Fases (Maps Manager): criar mapas 2D/3D em branco,
// alternar, duplicar, renomear, excluir, salvar em localStorage e exportar/importar JSON.

export function createMapsPanel(callbacks = {}) {
  const wrap = document.createElement('div');
  wrap.className = 'maps-wrap';

  /** @type {Array<{id:string,name:string,mode:'2d'|'3d',builtin?:boolean,data?:any}>} */
  let maps = [
    { id: 'fps_arena', name: 'LLF Arena FPS (3D+2D)', mode: '3d', builtin: true }
  ];
  let activeMapId = 'fps_arena';

  const bar = document.createElement('div');
  bar.className = 'mini-bar';

  const persistMaps = () => {
    try { localStorage.setItem('nexus_maps_v1', JSON.stringify(maps.filter((m) => !m.builtin))); } catch { /* ignore */ }
  };
  const newMapId = (prefix) => `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

  const btnNew2D = document.createElement('button');
  btnNew2D.textContent = '+ Mapa 2D';
  btnNew2D.addEventListener('click', () => {
    const id = newMapId('map2d');
    const entry = { id, name: `Fase 2D #${maps.length - 1}`, mode: '2d', builtin: false, data: null };
    maps.push(entry);
    activeMapId = id;
    persistMaps();
    callbacks.onCreateMap?.(entry);
    render();
  });

  const btnNew3D = document.createElement('button');
  btnNew3D.textContent = '+ Mapa 3D';
  btnNew3D.addEventListener('click', () => {
    const id = newMapId('map3d');
    const entry = { id, name: `Fase 3D #${maps.length - 1}`, mode: '3d', builtin: false, data: null };
    maps.push(entry);
    activeMapId = id;
    persistMaps();
    callbacks.onCreateMap?.(entry);
    render();
  });

  const btnSave = document.createElement('button');
  btnSave.className = 'btn-success';
  btnSave.textContent = '💾 Salvar Mapa';
  btnSave.addEventListener('click', () => {
    const cur = maps.find((m) => m.id === activeMapId);
    if (cur && callbacks.onCaptureMap) {
      cur.data = callbacks.onCaptureMap();
    }
    try {
      localStorage.setItem('nexus_maps_v1', JSON.stringify(maps.filter((m) => !m.builtin)));
      callbacks.onNotify?.('Mapas salvos no localStorage!', 'success');
    } catch (e) {
      callbacks.onNotify?.(`Erro ao salvar mapas: ${e.message}`, 'error');
    }
  });

  const btnExport = document.createElement('button');
  btnExport.textContent = '⇩ JSON';
  btnExport.title = 'Baixa JSON do mapa atual';
  btnExport.addEventListener('click', () => {
    const payload = callbacks.onCaptureMap?.() || {};
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${activeMapId}.json`;
    a.click();
    callbacks.onNotify?.(`Exportado ${activeMapId}.json`, 'success');
  });

  const list = document.createElement('div');
  list.className = 'maps-list';

  // Restaura mapas salvos no navegador
  try {
    const saved = JSON.parse(localStorage.getItem('nexus_maps_v1') || '[]');
    if (Array.isArray(saved) && saved.length) maps.push(...saved);
  } catch { /* ignore */ }

  const render = () => {
    list.innerHTML = '';
    for (const m of maps) {
      const card = document.createElement('div');
      card.className = `map-card${m.id === activeMapId ? ' active' : ''}`;

      const badge = document.createElement('span');
      badge.className = `map-badge m${m.mode}`;
      badge.textContent = m.mode.toUpperCase();

      const inp = document.createElement('input');
      inp.value = m.name;
      inp.className = 'map-name';
      inp.disabled = Boolean(m.builtin);
      inp.addEventListener('input', () => { m.name = inp.value; persistMaps(); });
      inp.addEventListener('click', (e) => e.stopPropagation());

      const btnOpen = document.createElement('button');
      btnOpen.className = 'btn-primary';
      btnOpen.textContent = 'Abrir';
      btnOpen.addEventListener('click', (e) => {
        e.stopPropagation();
        activeMapId = m.id;
        callbacks.onOpenMap?.(m);
        render();
      });

      const btnDup = document.createElement('button');
      btnDup.textContent = '⧉'; btnDup.className = 'icon-btn'; btnDup.title = 'Duplicar mapa';
      btnDup.addEventListener('click', (e) => {
        e.stopPropagation();
        const snap = callbacks.onCaptureMap?.();
        const copy = { id: newMapId(m.mode), name: `${m.name} (Cópia)`, mode: m.mode, builtin: false, data: snap };
        maps.push(copy);
        persistMaps();
        render();
        callbacks.onNotify?.(`Mapa duplicado: ${copy.name}`, 'success');
      });

      const btnDel = document.createElement('button');
      btnDel.textContent = '×'; btnDel.className = 'icon-btn'; btnDel.title = 'Excluir mapa';
      btnDel.disabled = Boolean(m.builtin);
      btnDel.addEventListener('click', (e) => {
        e.stopPropagation();
        maps = maps.filter((x) => x.id !== m.id);
        if (activeMapId === m.id) activeMapId = 'fps_arena';
        persistMaps(); // sem isto o mapa apagado ressuscitava no F5!
        render();
      });

      card.addEventListener('click', () => { activeMapId = m.id; callbacks.onOpenMap?.(m); render(); });
      card.append(badge, inp, btnOpen, btnDup, btnDel);
      list.appendChild(card);
    }
  };

  bar.append(btnNew2D, btnNew3D, btnSave, btnExport);
  wrap.append(bar, list);
  render();

  return {
    el: wrap,
    setActive(id) { activeMapId = id; render(); },
    getMaps: () => maps,
    refresh: render
  };
}
export default createMapsPanel;
