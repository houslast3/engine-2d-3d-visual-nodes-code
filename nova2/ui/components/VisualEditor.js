// file: engine/ui/components/VisualEditor.js
// Editor Visual Script profissional com paleta categorizada + ícones SVG,
// busca instantânea, conexões bezier, parâmetros editáveis inline, zoom/pan,
// e carregamento do jogo completo "Node Jumper 2D (100% Nodes)".

import { VisualGraph } from '../../scripting/VisualGraph.js';
import { defaultNodeRegistry, PORT_COLORS, CATEGORY_META } from '../../scripting/NodeRegistry.js';
import { icon } from '../icons.js';

export function createVisualEditor(onRunGraph = () => {}, onCompile = () => {}, onLoadNodeGame = () => {}, onSaveGraph = () => {}) {
  const graph = new VisualGraph(defaultNodeRegistry);
  let storageKey = 'llf_vs_proj_proj_nodejumper';
  const saveGraphLocal = () => {
    try {
      localStorage.setItem(storageKey, JSON.stringify({
        variables: graph.variables, nodes: graph.nodes, edges: graph.edges
      }));
    } catch { /* ignore */ }
  };
  const loadGraphLocal = (key = storageKey) => {
    try {
      const raw = localStorage.getItem(key);
      if (raw) {
        const saved = JSON.parse(raw);
        if (Array.isArray(saved?.nodes) && saved.nodes.length) {
          graph.nodes = saved.nodes;
          graph.edges = Array.isArray(saved.edges) ? saved.edges : [];
          if (saved.variables) graph.variables = saved.variables;
          return true;
        }
      }
    } catch { /* ignore */ }
    return false;
  };
  loadGraphLocal(storageKey);
  const wrap = document.createElement('div');
  wrap.className = 'vs-wrap vs-pro-layout';

  // --- Toolbar superior ---
  const toolbar = document.createElement('div');
  toolbar.className = 'vs-toolbar';

  const btnNodeGame = document.createElement('button');
  btnNodeGame.className = 'btn-primary';
  btnNodeGame.innerHTML = `${icon('play', 12)} <span>Play Nodes</span>`;
  btnNodeGame.title = 'Salva o grafo atual e executa o jogo usando seus Nodes!';
  btnNodeGame.addEventListener('click', () => {
    saveGraphLocal();
    onLoadNodeGame(graph, false);
    render();
    fitView();
  });

  const btnSave = document.createElement('button');
  btnSave.className = 'btn-primary';
  btnSave.innerHTML = `${icon('save', 12)} <span>Salvar</span>`;
  btnSave.title = 'Salva todas as alterações do Visual Script (nodes, valores e conexões)';
  btnSave.addEventListener('click', () => {
    saveGraphLocal();
    onSaveGraph?.(graph);
  });

  const btnResetDemo = document.createElement('button');
  btnResetDemo.innerHTML = `${icon('refresh', 12)} <span>Restaurar Padrão</span>`;
  btnResetDemo.title = 'Restaura os nodes padrão do projeto aberto atualmente';
  btnResetDemo.addEventListener('click', () => {
    onLoadNodeGame(graph, true);
    saveGraphLocal();
    render();
    fitView();
  });

  const btnRun = document.createElement('button');
  btnRun.className = 'btn-green';
  btnRun.innerHTML = `${icon('zap', 12)} <span>Testar</span>`;
  btnRun.addEventListener('click', () => { saveGraphLocal(); onRunGraph(graph); refreshVars(); });

  const btnLive = document.createElement('button');
  btnLive.className = 'active';
  btnLive.innerHTML = `${icon('activity', 12)} <span>Live ON</span>`;
  btnLive.addEventListener('click', () => {
    graph.liveEnabled = !graph.liveEnabled;
    btnLive.className = graph.liveEnabled ? 'active' : '';
    btnLive.innerHTML = `${icon('activity', 12)} <span>${graph.liveEnabled ? 'Live ON' : 'Live OFF'}</span>`;
  });

  const btnCompile = document.createElement('button');
  btnCompile.innerHTML = `${icon('code', 12)} <span>Compilar JS</span>`;
  btnCompile.addEventListener('click', () => {
    saveGraphLocal();
    const code = typeof graph.compile === 'function' ? graph.compile() : graph.toCode();
    onCompile(code);
  });

  const btnFit = document.createElement('button');
  btnFit.innerHTML = `${icon('target', 12)} <span>Ajustar</span>`;

  const btnClear = document.createElement('button');
  btnClear.className = 'btn-danger';
  btnClear.innerHTML = `${icon('trash', 12)}`;
  btnClear.title = 'Limpar grafo';
  btnClear.addEventListener('click', () => { graph.nodes = []; graph.edges = []; saveGraphLocal(); render(); });

  const varsBadge = document.createElement('span');
  varsBadge.className = 'vs-vars-badge';

  toolbar.append(btnNodeGame, btnSave, btnRun, btnLive, btnCompile, btnFit, btnResetDemo, btnClear, varsBadge);

  // --- Corpo: Paleta Esquerda Categorizada + Canvas Direito ---
  const body = document.createElement('div');
  body.className = 'vs-body';

  const palette = document.createElement('aside');
  palette.className = 'vs-palette';
  const palSearch = document.createElement('input');
  palSearch.type = 'text';
  palSearch.placeholder = 'Buscar node...';
  palSearch.className = 'vs-pal-search';
  const palList = document.createElement('div');
  palList.className = 'vs-pal-list';
  palette.append(palSearch, palList);

  const openCats = new Set(['Event', 'Player', 'Physics', 'Audio', 'Sprite']);

  const renderPalette = () => {
    const q = palSearch.value.trim().toLowerCase();
    palList.innerHTML = '';
    const groups = new Map();
    for (const def of defaultNodeRegistry.list()) {
      if (q && !def.label.toLowerCase().includes(q) && !def.type.toLowerCase().includes(q) && !def.category.toLowerCase().includes(q)) continue;
      if (!groups.has(def.category)) groups.set(def.category, []);
      groups.get(def.category).push(def);
    }
    if (groups.size === 0) {
      palList.innerHTML = '<div style="color:var(--text-2);font-size:11px;padding:10px;text-align:center">Nenhum node encontrado.</div>';
      return;
    }
    for (const [cat, defs] of groups.entries()) {
      const meta = CATEGORY_META[cat] || { label: cat, icon: 'puzzle', color: '#6366f1' };
      const isOpen = Boolean(q) || openCats.has(cat);
      const sec = document.createElement('div');
      sec.className = 'vs-cat';
      const head = document.createElement('button');
      head.className = 'vs-cat-head';
      head.innerHTML = `<span class="vs-cat-dot" style="background:${meta.color}"></span>${icon(meta.icon, 12)}<span class="vs-cat-lbl">${meta.label}</span><span class="vs-cat-cnt">${defs.length}</span>`;
      head.addEventListener('click', () => {
        if (openCats.has(cat)) openCats.delete(cat);
        else openCats.add(cat);
        renderPalette();
      });
      sec.appendChild(head);
      if (isOpen) {
        const items = document.createElement('div');
        items.className = 'vs-cat-items';
        defs.forEach((d) => {
          const item = document.createElement('button');
          item.className = 'vs-pal-item';
          item.innerHTML = `${icon(meta.icon, 11)}<span>${d.label}</span>`;
          item.title = `${d.type} — clique para adicionar`;
          item.addEventListener('click', () => {
            const x = 60 + ((graph.nodes.length * 42) % 420);
            const y = 40 + ((graph.nodes.length * 36) % 280);
            graph.addNode(d.type, { x, y });
            render();
          });
          items.appendChild(item);
        });
        sec.appendChild(items);
      }
      palList.appendChild(sec);
    }
  };
  palSearch.addEventListener('input', renderPalette);
  renderPalette();

  const canvas = document.createElement('div');
  canvas.className = 'vs-canvas';

  const stage = document.createElement('div');
  stage.className = 'vs-stage';
  stage.style.cssText = 'position:absolute;inset:0;transform-origin:0 0;';

  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.classList.add('vs-wires');
  svg.style.cssText = 'position:absolute;top:0;left:0;width:4000px;height:2400px;overflow:visible;pointer-events:none;';
  stage.appendChild(svg);
  canvas.appendChild(stage);

  body.append(palette, canvas);
  wrap.append(toolbar, body);

  let panX = 0, panY = 0, zoom = 1;
  let dragging = null;
  let wiring = null;
  let clickWire = null;
  let panning = null;

  const applyStage = () => {
    stage.style.transform = `translate(${panX}px, ${panY}px) scale(${zoom})`;
  };

  const refreshVars = () => {
    const entries = Object.entries(graph.variables || {}).filter(([k]) => !k.startsWith('_'));
    const fmt = (v) => {
      if (Array.isArray(v)) return `[${v.length} itens]`;
      if (v && typeof v === 'object') return '{...}';
      const s = String(v);
      return s.length > 26 ? s.slice(0, 24) + '…' : s;
    };
    varsBadge.textContent = entries.length ? entries.map(([k, v]) => `${k}=${fmt(v)}`).join(' • ') : 'Sem variáveis';
  };

  const getPortCenter = (nodeId, side, portName) => {
    const el = stage.querySelector(`[data-node-id="${nodeId}"][data-side="${side}"][data-port="${portName}"]`);
    if (!el) return null;
    const sr = stage.getBoundingClientRect();
    const pr = el.getBoundingClientRect();
    if (sr.width < 1 && sr.height < 1) return null;
    return {
      x: (pr.left - sr.left + pr.width / 2) / zoom,
      y: (pr.top - sr.top + pr.height / 2) / zoom
    };
  };

  let tempWire = null;

  const drawEdges = () => {
    const sr = stage.getBoundingClientRect();
    if (sr.width < 1 && sr.height < 1) return;
    svg.innerHTML = '';
    for (const e of graph.edges) {
      const a = getPortCenter(e.fromId, 'out', e.fromPort);
      const b = getPortCenter(e.toId, 'in', e.toPort);
      if (!a || !b) continue;
      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      const dx = Math.max(48, Math.abs(b.x - a.x) * 0.5);
      path.setAttribute('d', `M ${a.x} ${a.y} C ${a.x + dx} ${a.y}, ${b.x - dx} ${b.y}, ${b.x} ${b.y}`);
      path.setAttribute('stroke', e.fromPort === 'flow' ? '#e2e8f0' : (PORT_COLORS[e.fromPort] || '#60a5fa'));
      path.setAttribute('stroke-width', e.fromPort === 'flow' ? '2.6' : '2.2');
      path.setAttribute('stroke-linecap', 'round');
      path.setAttribute('fill', 'none');
      path.style.pointerEvents = 'stroke';
      path.style.cursor = 'pointer';
      path.addEventListener('dblclick', () => {
        graph.edges = graph.edges.filter((x) => x.id !== e.id);
        saveGraphLocal();
        drawEdges();
      });
      svg.appendChild(path);
    }
    if (tempWire) {
      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      const dx = Math.max(40, Math.abs(tempWire.bx - tempWire.ax) * 0.5);
      path.setAttribute('d', `M ${tempWire.ax} ${tempWire.ay} C ${tempWire.ax + dx} ${tempWire.ay}, ${tempWire.bx - dx} ${tempWire.by}, ${tempWire.bx} ${tempWire.by}`);
      path.setAttribute('stroke', '#38bdf8');
      path.setAttribute('stroke-width', '2.5');
      path.setAttribute('stroke-dasharray', '6 4');
      path.setAttribute('fill', 'none');
      svg.appendChild(path);
    }
  };

  const renderField = (node, f) => {
    const row = document.createElement('div');
    row.className = 'vs-field';
    const lbl = document.createElement('span');
    lbl.textContent = f.label;
    row.appendChild(lbl);

    let inp;
    if (f.kind === 'select') {
      inp = document.createElement('select');
      (f.options || []).forEach((o) => {
        const op = document.createElement('option');
        op.value = o; op.textContent = o;
        if (String(node.params[f.key]) === String(o)) op.selected = true;
        inp.appendChild(op);
      });
      inp.addEventListener('change', () => { node.params[f.key] = inp.value; saveGraphLocal(); });
    } else if (f.kind === 'checkbox') {
      inp = document.createElement('input');
      inp.type = 'checkbox';
      inp.checked = Boolean(node.params[f.key]);
      inp.addEventListener('change', () => { node.params[f.key] = inp.checked; saveGraphLocal(); });
    } else if (f.kind === 'color') {
      inp = document.createElement('input');
      inp.type = 'color';
      inp.value = node.params[f.key] || '#4f8cff';
      inp.addEventListener('input', () => { node.params[f.key] = inp.value; saveGraphLocal(); });
    } else {
      inp = document.createElement('input');
      inp.type = f.kind === 'number' ? 'number' : 'text';
      if (f.kind === 'number') inp.step = 'any';
      inp.value = node.params[f.key] ?? '';
      inp.addEventListener('input', () => {
        node.params[f.key] = f.kind === 'number' ? (parseFloat(inp.value) || 0) : inp.value;
        saveGraphLocal();
      });
    }
    inp.addEventListener('pointerdown', (e) => e.stopPropagation());
    row.appendChild(inp);
    return row;
  };

  const render = () => {
    stage.querySelectorAll('.vs-node').forEach((el) => el.remove());
    for (const n of graph.nodes) {
      const meta = CATEGORY_META[n.category] || { icon: 'puzzle', color: n.color };
      const el = document.createElement('div');
      el.className = 'vs-node';
      el.style.left = `${n.x}px`;
      el.style.top = `${n.y}px`;
      el.dataset.id = n.id;

      const head = document.createElement('div');
      head.className = 'vs-node-head';
      head.style.background = n.color || meta.color;
      head.innerHTML = `<span class="vs-node-title">${icon(meta.icon, 11)}<span>${n.label}</span></span>`;

      const acts = document.createElement('span');
      acts.className = 'vs-node-acts';
      const dup = document.createElement('button');
      dup.innerHTML = icon('copy', 10); dup.title = 'Duplicar';
      dup.addEventListener('pointerdown', (e) => e.stopPropagation());
      dup.addEventListener('click', () => { graph.duplicateNode(n.id); render(); });
      const del = document.createElement('button');
      del.innerHTML = icon('x', 10); del.title = 'Excluir';
      del.addEventListener('pointerdown', (e) => e.stopPropagation());
      del.addEventListener('click', () => { graph.removeNode(n.id); render(); });
      acts.append(dup, del);
      head.appendChild(acts);

      head.addEventListener('pointerdown', (e) => {
        e.stopPropagation();
        dragging = { node: n, el, sx: e.clientX, sy: e.clientY, ox: n.x, oy: n.y };
      });
      el.appendChild(head);

      const portsRow = document.createElement('div');
      portsRow.className = 'vs-ports';
      const defSafe = graph.registry?.get?.(n.type);
      const nInputs = Array.isArray(n.inputs) ? n.inputs : (defSafe?.inputs || ['flow']);
      const nOutputs = Array.isArray(n.outputs) ? n.outputs : (defSafe?.outputs || ['flow']);
      if (!Array.isArray(n.inputs)) n.inputs = nInputs;
      if (!Array.isArray(n.outputs)) n.outputs = nOutputs;
      const ins = document.createElement('div');
      nInputs.forEach((p) => {
        const r = document.createElement('div');
        r.className = 'vs-port in';
        r.innerHTML = `<span class="vs-dot" title="Clique ou solte o fio aqui para conectar" data-node-id="${n.id}" data-side="in" data-port="${p}" style="background:${PORT_COLORS[p] || '#94a3b8'}"></span><span>${p}</span>`;
        const dot = r.querySelector('.vs-dot');
        dot.addEventListener('pointerup', (e) => {
          e.stopPropagation();
          if (wiring) {
            graph.connect(wiring.fromId, wiring.fromPort, n.id, p);
            wiring = null; tempWire = null;
            saveGraphLocal(); drawEdges();
          }
        });
        dot.addEventListener('click', (e) => {
          e.stopPropagation();
          if (clickWire) {
            graph.connect(clickWire.fromId, clickWire.fromPort, n.id, p);
            stage.querySelectorAll('.vs-dot.armed').forEach((d) => d.classList.remove('armed'));
            clickWire = null; saveGraphLocal(); drawEdges();
          }
        });
        ins.appendChild(r);
      });
      const outs = document.createElement('div');
      nOutputs.forEach((p) => {
        const r = document.createElement('div');
        r.className = 'vs-port out';
        r.innerHTML = `<span>${p}</span><span class="vs-dot" title="Arraste ou clique para iniciar conexão" data-node-id="${n.id}" data-side="out" data-port="${p}" style="background:${PORT_COLORS[p] || '#94a3b8'}"></span>`;
        const dot = r.querySelector('.vs-dot');
        dot.addEventListener('pointerdown', (e) => {
          e.stopPropagation();
          wiring = { fromId: n.id, fromPort: p };
        });
        dot.addEventListener('click', (e) => {
          e.stopPropagation();
          stage.querySelectorAll('.vs-dot.armed').forEach((d) => d.classList.remove('armed'));
          if (clickWire && clickWire.fromId === n.id && clickWire.fromPort === p) {
            clickWire = null;
          } else {
            clickWire = { fromId: n.id, fromPort: p };
            dot.classList.add('armed');
          }
        });
        outs.appendChild(r);
      });
      portsRow.append(ins, outs);
      el.appendChild(portsRow);

      if (n.fields?.length) {
        const fieldsWrap = document.createElement('div');
        fieldsWrap.className = 'vs-fields';
        n.fields.forEach((f) => fieldsWrap.appendChild(renderField(n, f)));
        el.appendChild(fieldsWrap);
      }

      stage.appendChild(el);
    }
    applyStage();
    refreshVars();
    requestAnimationFrame(drawEdges);
    setTimeout(drawEdges, 80);
  };

  const fitView = () => {
    if (!graph.nodes.length) { panX = 0; panY = 0; zoom = 1; applyStage(); return; }
    const minX = Math.min(...graph.nodes.map((n) => n.x));
    const maxX = Math.max(...graph.nodes.map((n) => n.x + 215));
    const minY = Math.min(...graph.nodes.map((n) => n.y));
    const maxY = Math.max(...graph.nodes.map((n) => n.y + 150));
    const rect = canvas.getBoundingClientRect();
    if (rect.width < 10 || rect.height < 10) return;
    const zx = (rect.width - 40) / Math.max(200, maxX - minX);
    const zy = (rect.height - 40) / Math.max(200, maxY - minY);
    zoom = Math.max(0.45, Math.min(1.05, Math.min(zx, zy)));
    panX = 18 - minX * zoom;
    panY = 18 - minY * zoom;
    applyStage();
    requestAnimationFrame(drawEdges);
  };
  btnFit.addEventListener('click', fitView);

  canvas.addEventListener('pointerdown', (e) => {
    if (e.target === canvas || e.target === stage || e.target === svg) {
      panning = { sx: e.clientX, sy: e.clientY, ox: panX, oy: panY };
    }
  });
  window.addEventListener('pointermove', (e) => {
    if (dragging) {
      dragging.node.x = dragging.ox + (e.clientX - dragging.sx) / zoom;
      dragging.node.y = dragging.oy + (e.clientY - dragging.sy) / zoom;
      dragging.el.style.left = `${dragging.node.x}px`;
      dragging.el.style.top = `${dragging.node.y}px`;
      drawEdges();
    } else if (wiring) {
      const a = getPortCenter(wiring.fromId, 'out', wiring.fromPort);
      if (a) {
        const sr = stage.getBoundingClientRect();
        tempWire = { ax: a.x, ay: a.y, bx: (e.clientX - sr.left) / zoom, by: (e.clientY - sr.top) / zoom };
        drawEdges();
      }
    } else if (panning) {
      panX = panning.ox + (e.clientX - panning.sx);
      panY = panning.oy + (e.clientY - panning.sy);
      applyStage();
    }
  });
  window.addEventListener('pointerup', () => {
    if (dragging) saveGraphLocal();
    dragging = null; panning = null; wiring = null;
    if (tempWire) { tempWire = null; drawEdges(); }
  });
  canvas.addEventListener('wheel', (e) => {
    if (e.ctrlKey || e.metaKey || e.target === canvas || e.target === stage || e.target === svg) {
      e.preventDefault();
      zoom = Math.max(0.35, Math.min(1.5, zoom * (e.deltaY > 0 ? 0.92 : 1.08)));
      applyStage();
      drawEdges();
    }
  }, { passive: false });

  if (typeof ResizeObserver !== 'undefined') {
    const ro = new ResizeObserver(() => {
      if (canvas.getBoundingClientRect().width > 20) {
        requestAnimationFrame(drawEdges);
      }
    });
    ro.observe(canvas);
  }

  render();

  return {
    el: wrap,
    graph,
    render,
    fitView,
    refreshVars,
    save: saveGraphLocal,
    setProjectKey: (projectId) => {
      storageKey = `llf_vs_proj_${projectId || 'default'}`;
    },
    loadProjectGraph: (projectId) => {
      storageKey = `llf_vs_proj_${projectId || 'default'}`;
      const ok = loadGraphLocal(storageKey);
      if (!ok) {
        // Projeto novo/sem grafo salvo: LIMPA o grafo anterior!
        // (antes, o grafo do jogo anterior vazava para o projeto novo)
        graph.nodes = [];
        graph.edges = [];
        graph.variables = {};
      }
      // REDESENHA sempre: sem isto a tela continuava mostrando os nodes do projeto anterior!
      render();
      return ok;
    },
    getProjectKey: () => storageKey.replace(/^llf_vs_proj_/, ''),
    clearGraph: () => {
      graph.nodes = [];
      graph.edges = [];
      graph.variables = {};
      saveGraphLocal();
      render();
    },
    getData: () => ({ variables: graph.variables, nodes: graph.nodes, edges: graph.edges })
  };
}

export default createVisualEditor;
