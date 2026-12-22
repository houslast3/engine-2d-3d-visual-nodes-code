// file: engine/ui/components/ProjectsPanel.js
// Aba "Projetos": separa completamente jogos 2D e 3D em projetos independentes salvos no navegador.
// Permite criar novos projetos 2D/3D, alternar, salvar, duplicar, renomear, excluir, exportar/importar JSON.

export function createProjectsPanel(callbacks = {}) {
  const wrap = document.createElement('div');
  wrap.className = 'maps-wrap';

  /** @type {Array<{id:string,name:string,mode:'2d'|'3d'|'nodes'|'custom',builtin?:boolean,updatedAt:string,data?:any}>} */
  let projects = [
    { id: 'proj_llf_fps', name: 'LLF Arena FPS (3D+2D)', mode: '3d', builtin: true, updatedAt: 'Projeto Oficial (3D+2D+Nodes+Sprites+UI)' }
  ];
  let activeProjectId = 'proj_llf_fps';

  const STORAGE_KEY = 'llf_projects_v5';
  const ACTIVE_KEY = 'llf_active_project_v5';
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    if (Array.isArray(saved) && saved.length) {
      projects.push(...saved.filter((p) => p && !p.builtin && p.id !== 'proj_void3d' && p.id !== 'proj_pixel2d' && p.id !== 'proj_nodejumper' && p.id !== 'proj_noderunner3d' && p.id !== 'proj_blackjack'));
    }
    const savedActive = localStorage.getItem(ACTIVE_KEY);
    if (savedActive && projects.some((p) => p.id === savedActive)) {
      activeProjectId = savedActive;
    }
  } catch { /* ignore */ }

  const persist = () => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(projects.filter((p) => !p.builtin)));
      localStorage.setItem(ACTIVE_KEY, activeProjectId);
    } catch { /* ignore */ }
  };

  // IDs únicos de verdade: Date.now()%1e6 colidia após apagar+recriar -> novo projeto herdava VS/UI do apagado!
  const newProjectId = (prefix = 'proj') => `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const uniqueName = (base) => {
    if (!projects.some((p) => p.name.toLowerCase() === base.toLowerCase())) return base;
    let i = 2;
    while (projects.some((p) => p.name.toLowerCase() === `${base} #${i}`.toLowerCase())) i++;
    return `${base} #${i}`;
  };
  // Apaga também grafo Visual Script e UI salvos por projeto (senão o "fantasma" volta num ID parecido)
  const purgeProjectStorage = (id) => {
    try {
      localStorage.removeItem(`llf_vs_proj_${id}`);
      localStorage.removeItem(`llf_ui_proj_${id}`);
      const cmap = JSON.parse(localStorage.getItem('llf_cloud_map_v1') || '{}');
      if (cmap && cmap[id]) { delete cmap[id]; localStorage.setItem('llf_cloud_map_v1', JSON.stringify(cmap)); }
    } catch { /* ignore */ }
  };

  const bar = document.createElement('div');
  bar.className = 'mini-bar';

  const btnNew3D = document.createElement('button');
  btnNew3D.className = 'btn-primary';
  btnNew3D.textContent = '+ Novo Jogo 3D';
  btnNew3D.addEventListener('click', () => {
    const p = {
      id: newProjectId('proj3d'),
      name: uniqueName(`Meu Jogo 3D #${projects.filter((x) => x.mode === '3d').length}`),
      mode: '3d',
      builtin: false,
      updatedAt: new Date().toLocaleTimeString(),
      data: null
    };
    projects.push(p);
    activeProjectId = p.id;
    persist();
    callbacks.onOpenProject?.(p);
    render();
  });

  const btnNew2D = document.createElement('button');
  btnNew2D.className = 'btn-success';
  btnNew2D.textContent = '+ Novo Jogo 2D';
  btnNew2D.addEventListener('click', () => {
    const p = {
      id: newProjectId('proj2d'),
      name: uniqueName(`Meu Jogo 2D #${projects.filter((x) => x.mode === '2d').length}`),
      mode: '2d',
      builtin: false,
      updatedAt: new Date().toLocaleTimeString(),
      data: null
    };
    projects.push(p);
    activeProjectId = p.id;
    persist();
    callbacks.onOpenProject?.(p);
    render();
  });

  const btnSave = document.createElement('button');
  btnSave.textContent = '💾 Salvar Atual';
  btnSave.addEventListener('click', () => {
    const cur = projects.find((p) => p.id === activeProjectId);
    if (!cur) return;
    const snap = callbacks.onCaptureProject?.();
    if (cur.builtin) {
      // Ao salvar um jogo demo, cria uma cópia editável do usuário automaticamente!
      const copy = {
        id: newProjectId(`${cur.id}_saved`),
        name: uniqueName(`${cur.name} (Editado)`),
        mode: cur.mode,
        builtin: false,
        updatedAt: new Date().toLocaleTimeString(),
        data: snap
      };
      projects.push(copy);
      activeProjectId = copy.id;
      callbacks.onNotify?.(`Salvo como novo projeto: ${copy.name}!`, 'success');
    } else {
      cur.data = snap;
      cur.updatedAt = new Date().toLocaleTimeString();
      callbacks.onNotify?.(`Projeto salvo: ${cur.name}!`, 'success');
    }
    persist();
    render();
  });

  const btnExport = document.createElement('button');
  btnExport.textContent = '⇩ Exportar';
  btnExport.addEventListener('click', () => {
    const cur = projects.find((p) => p.id === activeProjectId) || { name: 'projeto' };
    const payload = { project: cur.name, mode: cur.mode, data: callbacks.onCaptureProject?.() || {} };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${cur.id}.nexus.json`;
    a.click();
    callbacks.onNotify?.(`Exportado ${cur.id}.nexus.json`, 'success');
  });

  const btnExportZip = document.createElement('button');
  btnExportZip.className = 'btn-green';
  btnExportZip.textContent = '⇩ Exportar ZIP';
  btnExportZip.title = 'Baixa ZIP com index.html pronto para jogar ou subir no InfinityFree';
  btnExportZip.addEventListener('click', () => callbacks.onExportZip?.());

  const list = document.createElement('div');
  list.className = 'maps-list';

  const saveCurrent = (override = {}) => {
    const snap = override.data ?? callbacks.onCaptureProject?.() ?? {};
    const targetName = override.name || snap.title || '';
    const targetMode = override.mode || snap.mode || '2d';
    let cur = projects.find((p) => p.id === (override.id || activeProjectId));

    if (!cur || cur.builtin || override.forceNew) {
      const existing = !override.forceNew && targetName
        ? projects.find((p) => !p.builtin && p.name.toLowerCase() === targetName.toLowerCase())
        : null;
      if (existing) {
        existing.data = snap;
        existing.mode = targetMode;
        existing.updatedAt = new Date().toLocaleTimeString();
        activeProjectId = existing.id;
        persist();
        render();
        return existing;
      }
      const copy = {
        id: override.id || newProjectId('proj'),
        name: targetName || (cur ? `${cur.name} (Salvo)` : 'Meu Jogo LLF'),
        mode: targetMode,
        builtin: false,
        updatedAt: new Date().toLocaleTimeString(),
        data: snap
      };
      projects.push(copy);
      activeProjectId = copy.id;
      persist();
      render();
      return copy;
    } else {
      if (targetName) cur.name = targetName;
      cur.mode = targetMode;
      cur.data = snap;
      cur.updatedAt = new Date().toLocaleTimeString();
      persist();
      render();
      return cur;
    }
  };

  const render = () => {
    list.innerHTML = '';
    for (const p of projects) {
      const card = document.createElement('div');
      card.className = `map-card${p.id === activeProjectId ? ' active' : ''}`;

      const badge = document.createElement('span');
      badge.className = `map-badge m${p.mode}`;
      badge.textContent = p.mode.toUpperCase();

      const inp = document.createElement('input');
      inp.value = p.name;
      inp.className = 'map-name';
      inp.disabled = Boolean(p.builtin);
      inp.addEventListener('click', (e) => e.stopPropagation());
      inp.addEventListener('input', () => { p.name = inp.value; persist(); callbacks.onRenameProject?.(p); });

      const meta = document.createElement('span');
      meta.style.cssText = 'font-size:10px;color:var(--text-2);white-space:nowrap;';
      meta.textContent = p.updatedAt || '';

      const btnOpen = document.createElement('button');
      btnOpen.className = p.id === activeProjectId ? 'btn-active' : 'btn-primary';
      btnOpen.textContent = p.id === activeProjectId ? 'Aberto' : 'Abrir';
      btnOpen.addEventListener('click', (e) => {
        e.stopPropagation();
        activeProjectId = p.id;
        persist();
        callbacks.onOpenProject?.(p);
        render();
      });

      const btnDup = document.createElement('button');
      btnDup.className = 'icon-btn';
      btnDup.textContent = '⧉';
      btnDup.title = 'Duplicar projeto';
      btnDup.addEventListener('click', (e) => {
        e.stopPropagation();
        const copy = {
          id: newProjectId('proj'),
          name: uniqueName(`${p.name} (Cópia)`),
          mode: p.mode,
          builtin: false,
          updatedAt: new Date().toLocaleTimeString(),
          data: p.data || callbacks.onCaptureProject?.()
        };
        projects.push(copy);
        persist();
        render();
        callbacks.onNotify?.(`Projeto duplicado: ${copy.name}`, 'success');
      });

      const btnDel = document.createElement('button');
      btnDel.className = 'icon-btn';
      btnDel.textContent = '×';
      btnDel.title = 'Excluir projeto';
      btnDel.disabled = Boolean(p.builtin);
      btnDel.addEventListener('click', (e) => {
        e.stopPropagation();
        projects = projects.filter((x) => x.id !== p.id);
        purgeProjectStorage(p.id);
        if (activeProjectId === p.id) activeProjectId = 'proj_llf_fps';
        persist();
        render();
        callbacks.onNotify?.(`Projeto excluído: ${p.name}`, 'info');
      });

      card.addEventListener('click', () => {
        activeProjectId = p.id;
        persist();
        callbacks.onOpenProject?.(p);
        render();
      });
      card.append(badge, inp, meta, btnOpen, btnDup, btnDel);
      list.appendChild(card);
    }
  };

  bar.append(btnNew3D, btnNew2D, btnSave, btnExportZip, btnExport);
  wrap.append(bar, list);
  render();

  return {
    el: wrap,
    setActive(id) {
      // IDs fantasmas (proj_void3d/proj_pixel2d antigos) não podem virar projeto ativo!
      if (!projects.some((p) => p.id === id)) return;
      activeProjectId = id; persist(); render();
    },
    saveCurrent,
    upsertProject: (p) => saveCurrent({ ...p, forceNew: false }),
    getActiveProject: () => projects.find((p) => p.id === activeProjectId) || projects[0],
    getActiveProjectId: () => activeProjectId,
    getProjects: () => projects,
    openProject: (p, opts) => callbacks.onOpenProject?.(p, opts),
    refresh: render
  };
}
export default createProjectsPanel;
