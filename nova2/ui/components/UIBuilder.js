// file: engine/ui/components/UIBuilder.js
// UI Builder em TELA GRANDE (estilo Figma / Unity UI Canvas):
// Permite criar menus, navbars, login forms, cards, HUDs, botões, inputs, sliders, tabelas e pause menus,
// arrastar & redimensionar na tela, escolher preset de tela (Desktop / Jogo / Mobile),
// editar propriedades no Inspector lateral direito ("UI Props"), sincronizar ao vivo na Viewport e exportar HTML+CSS pronto!

import { icon } from '../icons.js';

const WIDGET_TEMPLATES = {
  navbar:   { label: 'Navbar / Menu', tag: 'navbar', text: 'Início,Jogar,Loja,Config', w: 680, h: 48, bg: '#0f172a', color: '#e6e9f0', radius: 8, action: 'none' },
  button:   { label: 'Botão', tag: 'button', text: 'JOGAR AGORA', w: 170, h: 42, bg: '#4f8cff', color: '#ffffff', radius: 8, action: 'play2d' },
  heading:  { label: 'Título', tag: 'h2', text: 'LLF ENGINE', w: 280, h: 40, bg: 'transparent', color: '#f8fafc', radius: 4, action: 'none' },
  text:     { label: 'Texto', tag: 'p', text: 'Use WASD + Espaço para jogar', w: 260, h: 28, bg: 'transparent', color: '#94a3b8', radius: 4, action: 'none' },
  badge:    { label: 'Score Badge', tag: 'badge', text: 'SCORE: 0', w: 136, h: 32, bg: '#1e293b', color: '#facc15', radius: 16, action: 'score10' },
  progress: { label: 'Barra HP', tag: 'progress', text: 'VIDA', w: 220, h: 24, bg: '#0f172a', color: '#22c55e', radius: 8, value: 82, action: 'none' },
  input:    { label: 'Input Texto', tag: 'input', text: 'Digite seu nome...', w: 230, h: 38, bg: '#0b0e16', color: '#e6e9f0', radius: 6, action: 'none' },
  form:     { label: 'Form Login', tag: 'form', text: 'Entrar no Jogo', w: 290, h: 215, bg: '#141926', color: '#e6e9f0', radius: 10, action: 'toast' },
  card:     { label: 'Painel / Card', tag: 'card', text: '', w: 320, h: 240, bg: '#131929', color: '#e6e9f0', radius: 12, action: 'none' },
  toggle:   { label: 'Toggle / Som', tag: 'toggle', text: 'Efeitos Sonoros', w: 190, h: 36, bg: '#1e293b', color: '#e6e9f0', radius: 8, checked: true, action: 'toast' },
  slider:   { label: 'Slider Volume', tag: 'slider', text: 'Volume', w: 210, h: 48, bg: '#1e293b', color: '#38bdf8', radius: 8, value: 70, action: 'none' },
  select:   { label: 'Select / Dific.', tag: 'select', text: 'Fácil,Médio,Difícil', w: 180, h: 36, bg: '#0b0e16', color: '#e6e9f0', radius: 6, action: 'none' },
  table:    { label: 'Tabela / Rank', tag: 'table', text: 'Jogador,Pontos', w: 280, h: 140, bg: '#111827', color: '#e6e9f0', radius: 8, action: 'none' },
  menu:     { label: 'Menu Pause', tag: 'menu', text: 'PAUSADO', w: 240, h: 195, bg: '#0f1629', color: '#e6e9f0', radius: 12, action: 'none' }
};

export function createUIBuilder(overlayContainer, callbacks = {}) {
  const wrap = document.createElement('div');
  wrap.className = 'uib-studio';

  let widgets = [];
  let selectedId = null;
  let overlayVisible = true;
  let nextId = 1;
  let canvasW = 860;
  let canvasH = 480;

  // --- Barra superior do UI Builder Studio ---
  const bar = document.createElement('div');
  bar.className = 'uib-topbar';

  const sizeSel = document.createElement('select');
  sizeSel.innerHTML = `
    <option value="860x480">Tela Jogo (860×480)</option>
    <option value="1024x576">Desktop (1024×576)</option>
    <option value="360x560">Mobile (360×560)</option>
  `;
  sizeSel.addEventListener('change', () => {
    const [w, h] = sizeSel.value.split('x').map(Number);
    canvasW = w; canvasH = h;
    designCanvas.style.width = `${w}px`;
    designCanvas.style.height = `${h}px`;
  });

  const presetWrap = document.createElement('div');
  presetWrap.className = 'tb-group';
  const makePresetBtn = (label, fn) => {
    const b = document.createElement('button');
    b.className = 'tb-btn';
    b.innerHTML = `${icon('sparkles', 12)}<span>${label}</span>`;
    b.addEventListener('click', fn);
    return b;
  };

  const pStart = makePresetBtn('Menu Inicial', () => {
    widgets = [];
    addWidget('navbar', 90, 24, { w: 680, h: 48 });
    addWidget('card', 270, 120, { w: 320, h: 250, text: '' });
    addWidget('heading', 300, 145, { text: 'MEU JOGO LLF', w: 260 });
    addWidget('text', 300, 185, { text: 'Digite seu nome e clique em Começar:', w: 260 });
    addWidget('input', 305, 222, { text: 'Nome do jogador...', w: 250 });
    addWidget('button', 325, 282, { text: 'COMEÇAR', bg: '#22c55e', w: 210, action: 'play2d' });
    callbacks.onNotify?.('Preset "Menu Inicial" aplicado!', 'success');
  });

  const pHud = makePresetBtn('HUD Jogo', () => {
    widgets = [];
    addWidget('progress', 24, 24, { text: 'HP', value: 85, w: 220, color: '#22c55e' });
    addWidget('badge', 700, 20, { text: 'SCORE: 1200', w: 140 });
    addWidget('table', 610, 68, { w: 230, h: 125 });
    callbacks.onNotify?.('Preset "HUD de Jogo" aplicado!', 'success');
  });

  const pLogin = makePresetBtn('Tela Login', () => {
    widgets = [];
    addWidget('form', 285, 115, { text: 'Login do Jogador', w: 290, h: 225 });
    callbacks.onNotify?.('Preset "Tela Login" aplicado!', 'success');
  });

  presetWrap.append(pStart, pHud, pLogin);

  const rightBar = document.createElement('div');
  rightBar.className = 'tb-group';

  const btnSync = document.createElement('button');
  btnSync.className = 'tb-btn btn-active';
  btnSync.innerHTML = `${icon('eye', 12)}<span>Na Cena: ON</span>`;
  btnSync.title = 'Mostra/oculta esta UI em cima do jogo';
  btnSync.addEventListener('click', () => {
    overlayVisible = !overlayVisible;
    overlayContainer.style.display = overlayVisible ? 'block' : 'none';
    btnSync.classList.toggle('btn-active', overlayVisible);
    btnSync.innerHTML = `${icon(overlayVisible ? 'eye' : 'eyeOff', 12)}<span>Na Cena: ${overlayVisible ? 'ON' : 'OFF'}</span>`;
  });

  const btnExport = document.createElement('button');
  btnExport.className = 'tb-btn btn-purple';
  btnExport.innerHTML = `${icon('code', 12)}<span>Exportar HTML</span>`;
  btnExport.addEventListener('click', () => {
    const html = exportHTML();
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(html).catch(() => {});
    }
    callbacks.onExportHTML?.(html);
    callbacks.onNotify?.('HTML+CSS exportado e aberto na aba Código!', 'success');
  });

  const btnClear = document.createElement('button');
  btnClear.className = 'tb-btn btn-danger';
  btnClear.innerHTML = `${icon('trash', 12)}<span>Limpar</span>`;
  btnClear.addEventListener('click', () => { widgets = []; selectedId = null; renderAll(); });

  rightBar.append(btnSync, btnExport, btnClear);
  bar.append(sizeSel, presetWrap, rightBar);

  // --- Corpo Principal: Paleta à esq + Canvas Grande no centro ---
  const main = document.createElement('div');
  main.className = 'uib-main';

  const palette = document.createElement('aside');
  palette.className = 'uib-palette';
  const palTitle = document.createElement('div');
  palTitle.className = 'uib-pal-title';
  palTitle.textContent = 'Componentes HTML';
  palette.appendChild(palTitle);

  for (const [key, tpl] of Object.entries(WIDGET_TEMPLATES)) {
    const b = document.createElement('button');
    b.className = 'uib-pal-item';
    b.innerHTML = `${icon('plus', 11)}<span>${tpl.label}</span>`;
    b.addEventListener('click', () => addWidget(key));
    palette.appendChild(b);
  }

  const stageWrap = document.createElement('div');
  stageWrap.className = 'uib-stage-wrap';
  const designCanvas = document.createElement('div');
  designCanvas.className = 'uib-canvas';
  designCanvas.style.width = `${canvasW}px`;
  designCanvas.style.height = `${canvasH}px`;
  designCanvas.addEventListener('mousedown', (e) => {
    if (e.target === designCanvas) { selectedId = null; renderAll(); }
  });
  stageWrap.appendChild(designCanvas);

  main.append(palette, stageWrap);
  wrap.append(bar, main);

  // --- Painel de Propriedades (montado no Right Dock!) ---
  const propsPanel = document.createElement('div');
  propsPanel.className = 'uib-props-dock';

  const runAction = (w) => {
    if (!w.action || w.action === 'none') return;
    if (w.action === 'fps_reload') callbacks.onAction?.('fps_reload');
    else if (w.action === 'bj_hit') callbacks.onAction?.('bj_hit');
    else if (w.action === 'bj_stand') callbacks.onAction?.('bj_stand');
    else if (w.action === 'bj_reset') callbacks.onAction?.('bj_reset');
    else if (w.action === 'play3d') callbacks.onAction?.('play3d');
    else if (w.action === 'play2d') callbacks.onAction?.('play2d');
    else if (w.action === 'edit') callbacks.onAction?.('edit');
    else if (w.action === 'score10') callbacks.onAction?.('score10');
    else if (w.action === 'restart') callbacks.onAction?.('restart');
    else if (w.action === 'toast') callbacks.onNotify?.(`UI "${w.text}" clicado!`, 'success');
  };

  function addWidget(kind, x = null, y = null, overrides = {}) {
    const tpl = WIDGET_TEMPLATES[kind] || WIDGET_TEMPLATES.button;
    const w = {
      id: `ui_${nextId++}`,
      kind,
      tag: tpl.tag,
      text: tpl.text,
      x: x ?? (60 + (widgets.length % 5) * 32),
      y: y ?? (60 + (widgets.length % 4) * 32),
      w: tpl.w, h: tpl.h,
      bg: tpl.bg, color: tpl.color,
      radius: tpl.radius,
      value: tpl.value ?? 75,
      checked: tpl.checked ?? true,
      action: tpl.action,
      ...overrides
    };
    widgets.push(w);
    selectedId = w.id;
    renderAll();
    callbacks.onSelectWidget?.(w);
    return w;
  }

  const buildWidgetElement = (w, interactiveDesign = true) => {
    const box = document.createElement('div');
    const rot = Number(w.rotation || 0);
    box.className = `uib-item${interactiveDesign && w.id === selectedId ? ' selected' : ''}`;
    box.dataset.size = `${w.w}×${w.h}px • ${Math.round(rot)}°`;
    box.style.cssText = `position:absolute;left:${w.x}px;top:${w.y}px;width:${w.w}px;min-height:${w.h}px;transform:rotate(${rot}deg);transform-origin:center center;cursor:${interactiveDesign ? 'move' : 'default'};pointer-events:auto;box-sizing:border-box;`;

    if (w.tag === 'navbar') {
      const nav = document.createElement('nav');
      nav.style.cssText = `width:100%;height:${w.h}px;background:${w.bg};color:${w.color};border:1px solid #2a344a;border-radius:${w.radius}px;display:flex;align-items:center;justify-content:space-between;padding:0 16px;font-size:12.5px;font-weight:600;`;
      nav.innerHTML = `<b style="color:#4f8cff">LLF</b><div style="display:flex;gap:16px">${String(w.text).split(',').map((t) => `<span style="cursor:pointer;opacity:.88">${t.trim()}</span>`).join('')}</div>`;
      box.appendChild(nav);
    } else if (w.tag === 'button') {
      const btn = document.createElement('button');
      btn.textContent = w.text;
      btn.style.cssText = `width:100%;height:${w.h}px;background:${w.bg};color:${w.color};border:none;border-radius:${w.radius}px;font-weight:700;font-size:13px;cursor:pointer;box-shadow:0 4px 12px rgba(0,0,0,.35);`;
      if (!interactiveDesign) btn.addEventListener('click', (e) => { e.stopPropagation(); runAction(w); });
      box.appendChild(btn);
    } else if (w.tag === 'h2') {
      const h = document.createElement('h2');
      h.textContent = w.text;
      h.style.cssText = `margin:0;color:${w.color};font-size:24px;font-weight:800;text-align:center;`;
      box.appendChild(h);
    } else if (w.tag === 'p') {
      const p = document.createElement('p');
      p.textContent = w.text;
      p.style.cssText = `margin:0;color:${w.color};font-size:12.5px;text-align:center;`;
      box.appendChild(p);
    } else if (w.tag === 'input') {
      const inp = document.createElement('input');
      inp.placeholder = w.text;
      inp.style.cssText = `width:100%;height:${w.h}px;background:${w.bg};color:${w.color};border:1px solid #334155;border-radius:${w.radius}px;padding:0 12px;font-size:12.5px;`;
      if (!interactiveDesign) inp.addEventListener('mousedown', (e) => e.stopPropagation());
      box.appendChild(inp);
    } else if (w.tag === 'progress') {
      const inner = document.createElement('div');
      inner.style.cssText = `width:100%;height:${w.h}px;background:${w.bg};border:1px solid #334155;border-radius:${w.radius}px;overflow:hidden;position:relative;`;
      const fill = document.createElement('div');
      fill.style.cssText = `width:${Math.max(0, Math.min(100, w.value))}%;height:100%;background:${w.color};`;
      const lbl = document.createElement('span');
      lbl.textContent = `${w.text} ${w.value}%`;
      lbl.style.cssText = `position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:10.5px;font-weight:700;color:#fff;`;
      inner.append(fill, lbl);
      box.appendChild(inner);
    } else if (w.tag === 'form') {
      const fm = document.createElement('form');
      fm.style.cssText = `background:${w.bg};color:${w.color};border:1px solid #2a344a;border-radius:${w.radius}px;padding:16px;display:flex;flex-direction:column;gap:9px;box-shadow:0 12px 28px rgba(0,0,0,.5);`;
      fm.innerHTML = `<b style="font-size:14px">${w.text}</b><input placeholder="Usuário / E-mail" style="padding:7px 10px;background:#0b0e16;border:1px solid #334155;border-radius:6px;color:#fff"><input type="password" placeholder="Senha" style="padding:7px 10px;background:#0b0e16;border:1px solid #334155;border-radius:6px;color:#fff"><button type="submit" style="padding:8px;background:#4f8cff;border:none;border-radius:6px;color:#fff;font-weight:700;cursor:pointer">Entrar</button>`;
      fm.addEventListener('submit', (e) => { e.preventDefault(); runAction(w); });
      box.appendChild(fm);
    } else if (w.tag === 'card') {
      const c = document.createElement('div');
      c.style.cssText = `width:100%;min-height:${w.h}px;background:${w.bg};color:${w.color};border:1px solid #2a344a;border-radius:${w.radius}px;padding:14px;font-size:12.5px;box-shadow:0 12px 32px rgba(0,0,0,.5);`;
      c.textContent = w.text;
      box.appendChild(c);
    } else if (w.tag === 'table') {
      const tb = document.createElement('div');
      tb.style.cssText = `width:100%;background:${w.bg};color:${w.color};border:1px solid #2a344a;border-radius:${w.radius}px;overflow:hidden;font-size:11.5px;`;
      const [c1, c2] = String(w.text).split(',').map((s) => s.trim());
      tb.innerHTML = `<div style="display:grid;grid-template-columns:1fr 70px;background:#1e293b;padding:6px 10px;font-weight:700"><span>${c1 || 'Nome'}</span><span>${c2 || 'Pts'}</span></div><div style="display:grid;grid-template-columns:1fr 70px;padding:5px 10px;border-top:1px solid #1e293b"><span>Ana</span><span>1.850</span></div><div style="display:grid;grid-template-columns:1fr 70px;padding:5px 10px;border-top:1px solid #1e293b"><span>Lucas</span><span>1.420</span></div><div style="display:grid;grid-template-columns:1fr 70px;padding:5px 10px;border-top:1px solid #1e293b"><span>Você</span><span>1.200</span></div>`;
      box.appendChild(tb);
    } else if (w.tag === 'toggle') {
      const lb = document.createElement('label');
      lb.style.cssText = `display:flex;align-items:center;gap:8px;padding:7px 12px;background:${w.bg};color:${w.color};border-radius:${w.radius}px;font-size:12px;`;
      const cb = document.createElement('input'); cb.type = 'checkbox'; cb.checked = w.checked;
      cb.addEventListener('change', () => { w.checked = cb.checked; });
      lb.append(cb, document.createTextNode(w.text));
      box.appendChild(lb);
    } else if (w.tag === 'slider') {
      const d = document.createElement('div');
      d.style.cssText = `padding:6px 10px;background:${w.bg};color:${w.color};border-radius:${w.radius}px;font-size:11px;`;
      const lb = document.createElement('div'); lb.textContent = `${w.text}: ${w.value}%`;
      const rg = document.createElement('input'); rg.type = 'range'; rg.min = '0'; rg.max = '100'; rg.value = w.value; rg.style.width = '100%';
      rg.addEventListener('mousedown', (e) => e.stopPropagation());
      rg.addEventListener('input', () => { w.value = Number(rg.value); lb.textContent = `${w.text}: ${w.value}%`; });
      d.append(lb, rg);
      box.appendChild(d);
    } else if (w.tag === 'select') {
      const s = document.createElement('select');
      s.style.cssText = `width:100%;height:${w.h}px;background:${w.bg};color:${w.color};border:1px solid #334155;border-radius:${w.radius}px;padding:0 10px;`;
      s.innerHTML = String(w.text).split(',').map((o) => `<option>${o.trim()}</option>`).join('');
      box.appendChild(s);
    } else if (w.tag === 'menu') {
      const m = document.createElement('div');
      m.style.cssText = `background:${w.bg};color:${w.color};border:1px solid #2a344a;border-radius:${w.radius}px;padding:16px;display:flex;flex-direction:column;gap:8px;text-align:center;box-shadow:0 14px 36px rgba(0,0,0,.6);`;
      m.innerHTML = `<b style="letter-spacing:1.2px">${w.text}</b>`;
      [['Retomar', 'play2d', '#22c55e'], ['Reiniciar', 'restart', '#4f8cff'], ['Editar Mapa', 'edit', '#334155']].forEach(([t, act, col]) => {
        const b = document.createElement('button'); b.textContent = t;
        b.style.cssText = `padding:7px;background:${col};border:none;border-radius:6px;color:#fff;font-weight:700;cursor:pointer;`;
        if (!interactiveDesign) b.addEventListener('click', (e) => { e.stopPropagation(); callbacks.onAction?.(act); });
        m.appendChild(b);
      });
      box.appendChild(m);
    } else {
      const b = document.createElement('div');
      b.textContent = w.text;
      b.style.cssText = `padding:6px 12px;background:${w.bg};color:${w.color};border-radius:${w.radius}px;font-weight:700;font-size:12px;text-align:center;border:1px solid rgba(255,255,255,.12);`;
      box.appendChild(b);
    }

    // Drag & Resize no modo design
    if (interactiveDesign) {
      box.addEventListener('mousedown', (ev) => {
        ev.stopPropagation();
        selectedId = w.id;
        callbacks.onSelectWidget?.(w);
        const sx = ev.clientX, sy = ev.clientY, ox = w.x, oy = w.y;
        const move = (m) => {
          w.x = Math.max(0, Math.round((ox + (m.clientX - sx)) / 4) * 4);
          w.y = Math.max(0, Math.round((oy + (m.clientY - sy)) / 4) * 4);
          box.style.left = `${w.x}px`;
          box.style.top = `${w.y}px`;
        };
        const up = () => {
          window.removeEventListener('mousemove', move);
          window.removeEventListener('mouseup', up);
          renderAll();
        };
        window.addEventListener('mousemove', move);
        window.addEventListener('mouseup', up);
      });

      if (w.id === selectedId) {
        const handle = document.createElement('div');
        handle.className = 'uib-resize-handle';
        handle.title = 'Arraste para redimensionar';
        handle.addEventListener('mousedown', (ev) => {
          ev.stopPropagation();
          const sx = ev.clientX, sy = ev.clientY, ow = w.w, oh = w.h;
          const move = (m) => {
            w.w = Math.max(48, Math.round((ow + (m.clientX - sx)) / 4) * 4);
            w.h = Math.max(22, Math.round((oh + (m.clientY - sy)) / 4) * 4);
            box.style.width = `${w.w}px`;
            box.style.minHeight = `${w.h}px`;
            box.dataset.size = `${w.w}×${w.h}px • ${Math.round(w.rotation || 0)}°`;
          };
          const up = () => {
            window.removeEventListener('mousemove', move);
            window.removeEventListener('mouseup', up);
            renderAll();
          };
          window.addEventListener('mousemove', move);
          window.addEventListener('mouseup', up);
        });
        box.appendChild(handle);

        const rotHandle = document.createElement('div');
        rotHandle.className = 'uib-rotate-handle';
        rotHandle.title = 'Arraste para rotacionar';
        rotHandle.addEventListener('mousedown', (ev) => {
          ev.stopPropagation();
          const rect = box.getBoundingClientRect();
          const cx = rect.left + rect.width / 2;
          const cy = rect.top + rect.height / 2;
          const move = (m) => {
            const deg = Math.round((Math.atan2(m.clientY - cy, m.clientX - cx) * 180) / Math.PI + 90);
            w.rotation = ((deg % 360) + 360) % 360;
            box.style.transform = `rotate(${w.rotation}deg)`;
            box.dataset.size = `${w.w}×${w.h}px • ${w.rotation}°`;
          };
          const up = () => {
            window.removeEventListener('mousemove', move);
            window.removeEventListener('mouseup', up);
            renderAll();
          };
          window.addEventListener('mousemove', move);
          window.addEventListener('mouseup', up);
        });
        box.appendChild(rotHandle);
      }
    }
    return box;
  };

  const renderProps = () => {
    propsPanel.innerHTML = '';
    const w = widgets.find((x) => x.id === selectedId);
    if (!w) {
      propsPanel.innerHTML = `<div class="empty-hint">Selecione um componente no <b>UI Builder</b> para editar texto, cores, tamanho, posição e ação ao clicar.</div>`;
      return;
    }
    const sec = document.createElement('div');
    sec.className = 'insp-section';
    sec.innerHTML = `<div class="insp-title">Widget (${w.kind || w.label || w.tag})</div>`;
    const row = (lbl, el) => {
      const r = document.createElement('div'); r.className = 'insp-row';
      const l = document.createElement('label'); l.textContent = lbl;
      r.append(l, el); sec.appendChild(r);
    };
    const txt = document.createElement('input'); txt.value = w.text;
    txt.addEventListener('input', () => { w.text = txt.value; renderCanvases(); });
    row('Texto', txt);

    const bg = document.createElement('input'); bg.type = 'color'; bg.value = /^#[0-9a-f]{6}$/i.test(w.bg) ? w.bg : '#1e293b'; bg.style.height = '24px';
    bg.addEventListener('input', () => { w.bg = bg.value; renderCanvases(); });
    row('Fundo', bg);

    const col = document.createElement('input'); col.type = 'color'; col.value = /^#[0-9a-f]{6}$/i.test(w.color) ? w.color : '#ffffff'; col.style.height = '24px';
    col.addEventListener('input', () => { w.color = col.value; renderCanvases(); });
    row('Cor', col);

    const posGrid = document.createElement('div'); posGrid.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:4px;';
    ['x', 'y'].forEach((k) => {
      const i = document.createElement('input'); i.type = 'number'; i.value = w[k];
      i.addEventListener('input', () => { w[k] = Number(i.value) || 0; renderCanvases(); });
      posGrid.appendChild(i);
    });
    row('Pos X / Y', posGrid);

    const szGrid = document.createElement('div'); szGrid.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:4px;';
    ['w', 'h'].forEach((k) => {
      const i = document.createElement('input'); i.type = 'number'; i.value = w[k];
      i.addEventListener('input', () => { w[k] = Math.max(20, Number(i.value) || 40); renderCanvases(); });
      szGrid.appendChild(i);
    });
    row('Tam W / H', szGrid);

    const rad = document.createElement('input'); rad.type = 'number'; rad.value = w.radius;
    rad.addEventListener('input', () => { w.radius = Math.max(0, Number(rad.value) || 0); renderCanvases(); });
    row('Raio Borda', rad);

    const act = document.createElement('select');
    act.innerHTML = `
      <option value="none">Nenhuma</option>
      <option value="fps_reload">FPS Recarregar (R)</option>
      <option value="play">Play</option>
      <option value="play3d">Play 3D</option>
      <option value="edit">Modo Editor</option>
      <option value="score10">Score +10</option>
      <option value="restart">Reiniciar</option>
      <option value="toast">Mostrar Toast</option>
    `;
    act.value = w.action || 'none';
    act.addEventListener('change', () => { w.action = act.value; });
    row('Ao clicar', act);

    const rotInp = document.createElement('input');
    rotInp.type = 'number';
    rotInp.value = Math.round(w.rotation || 0);
    rotInp.addEventListener('input', () => {
      w.rotation = Number(rotInp.value) || 0;
      const node = canvas.querySelector(`[data-id="${w.id}"]`);
      if (node) node.style.transform = w.rotation ? `rotate(${w.rotation}deg)` : '';
    });
    row('Rotação (°)', rotInp);

    const btns = document.createElement('div');
    btns.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:4px;margin-top:6px;';
    const dup = document.createElement('button');
    dup.innerHTML = `${icon('copy', 12)}<span>Duplicar</span>`;
    dup.addEventListener('click', () => { addWidget(w.kind, w.x + 24, w.y + 24, { ...w, id: undefined }); });
    const del = document.createElement('button');
    del.className = 'btn-danger';
    del.innerHTML = `${icon('trash', 12)}<span>Excluir</span>`;
    del.addEventListener('click', () => { widgets = widgets.filter((x) => x.id !== w.id); selectedId = null; renderAll(); });
    btns.append(dup, del);
    sec.appendChild(btns);
    propsPanel.appendChild(sec);
  };

  const renderCanvases = () => {
    designCanvas.innerHTML = '';
    overlayContainer.innerHTML = '';
    for (const w of widgets) {
      designCanvas.appendChild(buildWidgetElement(w, true));
      overlayContainer.appendChild(buildWidgetElement(w, false));
    }
  };

  const renderAll = () => {
    renderCanvases();
    renderProps();
  };

  const exportHTML = () => {
    const items = widgets.map((w) => {
      const base = `position:absolute;left:${w.x}px;top:${w.y}px;width:${w.w}px;`;
      if (w.tag === 'button') return `  <button style="${base}height:${w.h}px;background:${w.bg};color:${w.color};border:none;border-radius:${w.radius}px;font-weight:700">${w.text}</button>`;
      if (w.tag === 'h2') return `  <h2 style="${base}color:${w.color}">${w.text}</h2>`;
      if (w.tag === 'p') return `  <p style="${base}color:${w.color}">${w.text}</p>`;
      if (w.tag === 'input') return `  <input placeholder="${w.text}" style="${base}height:${w.h}px;background:${w.bg};color:${w.color};border:1px solid #334155;border-radius:${w.radius}px;padding:0 12px" />`;
      if (w.tag === 'navbar') return `  <nav style="${base}height:${w.h}px;background:${w.bg};color:${w.color};border-radius:${w.radius}px;display:flex;align-items:center;justify-content:space-between;padding:0 16px">${w.text}</nav>`;
      if (w.tag === 'form') return `  <form style="${base}background:${w.bg};color:${w.color};padding:16px;border-radius:${w.radius}px"><h3>${w.text}</h3><input placeholder="Usuário"/><input type="password" placeholder="Senha"/><button type="submit">Entrar</button></form>`;
      return `  <div style="${base}background:${w.bg};color:${w.color};padding:10px;border-radius:${w.radius}px">${w.text}</div>`;
    }).join('\n');
    return `<!-- Interface gerada pelo UI Builder da LLF Game Engine (${canvasW}x${canvasH}) -->\n<div class="llf-ui-screen" style="position:relative;width:${canvasW}px;height:${canvasH}px;background:#0b0f1c;overflow:hidden;">\n${items}\n</div>`;
  };

  let uiStorageKey = 'llf_ui_proj_proj_nodejumper';
  const saveProjectUI = (projId) => {
    if (projId) uiStorageKey = `llf_ui_proj_${projId}`;
    try { localStorage.setItem(uiStorageKey, JSON.stringify(widgets)); } catch { /* ignore */ }
  };
  const setWidgets = (list, opts = {}) => {
    widgets = Array.isArray(list) ? list.map((w, i) => ({
      id: w.id || `w_${Date.now()}_${i}`,
      kind: w.kind || w.tag || 'button',
      tag: w.tag || 'button',
      label: w.label || WIDGET_TEMPLATES[w.tag]?.label || String(w.tag || 'Widget').toUpperCase(),
      text: w.text ?? '',
      x: Number(w.x ?? 40),
      y: Number(w.y ?? 40),
      w: Number(w.w ?? 160),
      h: Number(w.h ?? 38),
      rotation: Number(w.rotation ?? 0),
      bg: w.bg || '#1e293b',
      color: w.color || '#ffffff',
      radius: Number(w.radius ?? 8),
      value: w.value ?? 80,
      checked: !!w.checked,
      action: w.action || 'none'
    })) : [];
    selectedId = widgets[0]?.id || null;
    if (opts.clearOverlayOnly && overlayContainer) overlayContainer.innerHTML = '';
    renderAll();
  };
  const loadProjectUI = (projId, fallbackList = []) => {
    uiStorageKey = `llf_ui_proj_${projId}`;
    try {
      const saved = JSON.parse(localStorage.getItem(uiStorageKey) || 'null');
      if (Array.isArray(saved)) { setWidgets(saved); return true; }
    } catch { /* ignore */ }
    setWidgets(fallbackList);
    saveProjectUI(projId);
    return false;
  };

  renderAll();
  return {
    el: wrap,
    propsEl: propsPanel,
    addWidget,
    exportHTML,
    setWidgets,
    loadProjectUI,
    saveProjectUI,
    getWidgets: () => widgets,
    clear() { widgets = []; selectedId = null; if (overlayContainer) overlayContainer.innerHTML = ''; renderAll(); }
  };
}
export default createUIBuilder;
