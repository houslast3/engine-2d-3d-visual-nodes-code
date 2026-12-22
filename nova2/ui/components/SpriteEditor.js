// file: engine/ui/components/SpriteEditor.js
// Estúdio Completo de Sprites, Animação Frame-a-Frame com Onion Skin,
// Fatiador de Spritesheet / Tiles (Linha 1 = pular, Linha 2 = correr...)
// e Editor Visual de Máscara de Colisão (Box / Circle / Capsule).

import { icon } from '../icons.js';
import { drawFpsWeaponFrame } from '../../games/fps_arena/fpsSprites.js';

const PALETTE = [
  '#38bdf8', '#0ea5e9', '#6366f1', '#a855f7', '#ec4899', '#ef4444',
  '#f97316', '#facc15', '#22c55e', '#10b981', '#14b8a6', '#ffffff',
  '#cbd5e1', '#64748b', '#1e293b', '#000000'
];

export function createSpriteEditor(onApplyToNode = () => {}, onNotify = () => {}) {
  const wrap = document.createElement('div');
  wrap.className = 'sp-studio';

  let size = 16;
  let color = '#38bdf8';
  let tool = 'pencil';
  let mirrorX = false;
  let showGrid = true;
  let onionSkin = true;
  let onionAlpha = 0.28;
  let fps = 6;
  let playing = false;
  let playTimer = null;
  let curFrame = 0;

  // Máscara de colisão sobre o sprite
  const mask = { enabled: true, shape: 'box', x: 2, y: 1, w: 12, h: 14, r: 6 };

  // Spritesheet slicer state
  let sheetImg = null;
  const sheetCfg = { tileW: 32, tileH: 32, offsetX: 0, offsetY: 0, gap: 0, animRows: [
    { row: 0, name: 'idle' },
    { row: 1, name: 'correr' },
    { row: 2, name: 'pular' }
  ]};

  const makeBlankFrame = () => {
    const c = document.createElement('canvas');
    c.width = size; c.height = size;
    return c;
  };

  // Seed starter hero character (2 frames!) so editor looks alive immediately
  const frames = [makeBlankFrame(), makeBlankFrame()];
  const seedHero = (c, step = 0) => {
    const x = c.getContext('2d');
    x.fillStyle = '#38bdf8'; x.fillRect(5, 2, 6, 5); // cabeça
    x.fillStyle = '#0f172a'; x.fillRect(6, 4, 1, 1); x.fillRect(9, 4, 1, 1); // olhos
    x.fillStyle = '#6366f1'; x.fillRect(4, 7, 8, 5); // tronco
    x.fillStyle = '#facc15'; x.fillRect(6, 8, 4, 1); // cinto
    x.fillStyle = '#1e293b';
    if (step === 0) { x.fillRect(4, 12, 3, 3); x.fillRect(9, 12, 3, 3); }
    else { x.fillRect(3, 11, 3, 3); x.fillRect(10, 12, 3, 3); }
  };
  seedHero(frames[0], 0);
  seedHero(frames[1], 1);

  // --- Top bar ---
  const top = document.createElement('div');
  top.className = 'sp-top';
  top.innerHTML = `<span class="as-brand">${icon('image', 14)} <b>Sprite, Animação & Tiles Studio</b></span>`;

  const modeTabs = document.createElement('div');
  modeTabs.className = 'sp-modes';
  let activeSub = 'draw';
  const bModeDraw = document.createElement('button');
  bModeDraw.className = 'active';
  bModeDraw.innerHTML = `${icon('edit', 12)} <span>Editor Pixel</span>`;
  const bModeTile = document.createElement('button');
  bModeTile.innerHTML = `${icon('grid', 12)} <span>Spritesheet / Tiles</span>`;
  modeTabs.append(bModeDraw, bModeTile);

  const btnApply = document.createElement('button');
  btnApply.className = 'btn-primary';
  btnApply.innerHTML = `${icon('check', 12)} <span>Aplicar no Node</span>`;
  btnApply.addEventListener('click', () => {
    const dataUrl = frames[curFrame].toDataURL('image/png');
    onApplyToNode({ dataUrl, mask: { ...mask }, frames: frames.map((f) => f.toDataURL('image/png')), fps });
    onNotify('Sprite + máscara de colisão aplicados ao objeto selecionado!');
  });

  const btnDownload = document.createElement('button');
  btnDownload.innerHTML = `${icon('download', 12)} <span>Exportar PNG</span>`;
  btnDownload.addEventListener('click', () => {
    const a = document.createElement('a');
    a.href = frames[curFrame].toDataURL('image/png');
    a.download = 'llf_sprite.png';
    a.click();
  });

  top.append(modeTabs, btnApply, btnDownload);

  // --- SUB 1: DRAW EDITOR ---
  const drawPane = document.createElement('div');
  drawPane.className = 'sp-draw-pane';

  // Left Tools
  const toolsCol = document.createElement('div');
  toolsCol.className = 'sp-tools';
  [['pencil','Lápis','edit'], ['eraser','Borracha','square'], ['fill','Balde','sparkles'], ['picker','Cor','target']].forEach(([id, lbl, ic]) => {
    const b = document.createElement('button');
    b.innerHTML = `${icon(ic, 12)} <span>${lbl}</span>`;
    if (id === tool) b.className = 'active';
    b.addEventListener('click', () => {
      tool = id;
      toolsCol.querySelectorAll('.sp-tool-btn').forEach((x) => x.classList.remove('active'));
      b.classList.add('active');
    });
    b.classList.add('sp-tool-btn');
    toolsCol.appendChild(b);
  });

  const colPicker = document.createElement('input');
  colPicker.type = 'color'; colPicker.value = color; colPicker.style.cssText = 'width:100%;height:26px;margin:4px 0;';
  colPicker.addEventListener('input', () => { color = colPicker.value; });
  toolsCol.appendChild(colPicker);

  const palGrid = document.createElement('div');
  palGrid.className = 'sp-pal';
  PALETTE.forEach((hex) => {
    const sw = document.createElement('button');
    sw.style.background = hex;
    sw.title = hex;
    sw.addEventListener('click', () => { color = hex; colPicker.value = hex; });
    palGrid.appendChild(sw);
  });
  toolsCol.appendChild(palGrid);

  const bMirror = document.createElement('button');
  bMirror.textContent = 'Espelho X: OFF';
  bMirror.addEventListener('click', () => { mirrorX = !mirrorX; bMirror.textContent = `Espelho X: ${mirrorX ? 'ON' : 'OFF'}`; bMirror.classList.toggle('active', mirrorX); });
  const bOnion = document.createElement('button');
  bOnion.className = 'active';
  bOnion.textContent = 'Onion Skin: ON';
  bOnion.addEventListener('click', () => { onionSkin = !onionSkin; bOnion.textContent = `Onion Skin: ${onionSkin ? 'ON' : 'OFF'}`; bOnion.classList.toggle('active', onionSkin); renderCanvas(); });
  const bClear = document.createElement('button');
  bClear.className = 'btn-danger';
  bClear.textContent = 'Limpar Frame';
  bClear.addEventListener('click', () => { frames[curFrame].getContext('2d').clearRect(0, 0, size, size); renderCanvas(); });
  toolsCol.append(bMirror, bOnion, bClear);

  // Center Canvas
  const center = document.createElement('div');
  center.className = 'sp-center';
  const canvas = document.createElement('canvas');
  const displayPx = 352;
  canvas.width = displayPx; canvas.height = displayPx;
  canvas.className = 'sp-canvas';

  // Timeline strip below canvas
  const tl = document.createElement('div');
  tl.className = 'sp-timeline';
  const tlBtns = document.createElement('div');
  tlBtns.className = 'sp-tl-btns';
  const bAddF = document.createElement('button'); bAddF.innerHTML = `${icon('plus', 11)} Frame`;
  const bDupF = document.createElement('button'); bDupF.innerHTML = `${icon('copy', 11)} Dup`;
  const bDelF = document.createElement('button'); bDelF.innerHTML = `${icon('trash', 11)}`;
  const bPlay = document.createElement('button'); bPlay.className = 'btn-green'; bPlay.innerHTML = `${icon('play', 11)} Play`;
  const fpsSpan = document.createElement('span'); fpsSpan.style.cssText = 'font-size:11px;color:var(--text-1);margin-left:4px;';
  fpsSpan.textContent = `${fps} FPS`;
  const fpsRange = document.createElement('input');
  fpsRange.type = 'range'; fpsRange.min = 1; fpsRange.max = 20; fpsRange.value = fps; fpsRange.style.width = '70px';
  fpsRange.addEventListener('input', () => {
    fps = Number(fpsRange.value);
    fpsSpan.textContent = `${fps} FPS`;
    if (playing) { clearInterval(playTimer); startPlay(); }
  });
  tlBtns.append(bAddF, bDupF, bDelF, bPlay, fpsRange, fpsSpan);

  const frameStrip = document.createElement('div');
  frameStrip.className = 'sp-frames';
  tl.append(tlBtns, frameStrip);
  center.append(canvas, tl);

  // Right: Collision Mask + Preview
  const rightCol = document.createElement('div');
  rightCol.className = 'sp-right';
  const prevBox = document.createElement('div');
  prevBox.innerHTML = '<div class="insp-title">Preview Animação</div>';
  const prevCanvas = document.createElement('canvas');
  prevCanvas.width = 96; prevCanvas.height = 96; prevCanvas.className = 'sp-preview';
  prevBox.appendChild(prevCanvas);

  const maskBox = document.createElement('div');
  maskBox.className = 'insp-section';
  maskBox.innerHTML = '<div class="insp-title">Máscara de Colisão</div>';
  const mRowEn = document.createElement('label');
  mRowEn.style.cssText = 'display:flex;align-items:center;gap:6px;font-size:11px;margin-bottom:6px;';
  const mEn = document.createElement('input'); mEn.type = 'checkbox'; mEn.checked = mask.enabled;
  mEn.addEventListener('change', () => { mask.enabled = mEn.checked; renderCanvas(); });
  mRowEn.append(mEn, document.createTextNode('Mostrar máscara sobre sprite'));
  maskBox.appendChild(mRowEn);

  const mShape = document.createElement('select');
  mShape.style.cssText = 'width:100%;margin-bottom:6px;';
  [['box', 'Caixa (Box)'], ['circle', 'Círculo (Circle)'], ['capsule', 'Cápsula (Capsule)']].forEach(([v, l]) => {
    const o = document.createElement('option'); o.value = v; o.textContent = l; mShape.appendChild(o);
  });
  mShape.value = mask.shape;
  mShape.addEventListener('change', () => { mask.shape = mShape.value; renderCanvas(); });
  maskBox.appendChild(mShape);

  const addMaskSlider = (key, lbl, max) => {
    const r = document.createElement('div');
    r.className = 'as-srow';
    const l = document.createElement('label'); l.textContent = lbl;
    const rng = document.createElement('input'); rng.type = 'range'; rng.min = 0; rng.max = max; rng.value = mask[key];
    const v = document.createElement('span'); v.className = 'as-sval'; v.textContent = mask[key];
    rng.addEventListener('input', () => { mask[key] = Number(rng.value); v.textContent = mask[key]; renderCanvas(); });
    r.append(l, rng, v);
    maskBox.appendChild(r);
  };
  addMaskSlider('x', 'X', size);
  addMaskSlider('y', 'Y', size);
  addMaskSlider('w', 'Largura', size);
  addMaskSlider('h', 'Altura', size);
  addMaskSlider('r', 'Raio', size);

  rightCol.append(prevBox, maskBox);
  drawPane.append(toolsCol, center, rightCol);

  const renderFrameStrip = () => {
    frameStrip.innerHTML = '';
    frames.forEach((fc, i) => {
      const th = document.createElement('button');
      th.className = 'sp-frame-th' + (i === curFrame ? ' active' : '');
      const mini = document.createElement('canvas');
      mini.width = 36; mini.height = 36;
      const mx = mini.getContext('2d');
      mx.imageSmoothingEnabled = false;
      mx.drawImage(fc, 0, 0, 36, 36);
      th.appendChild(mini);
      const lb = document.createElement('small'); lb.textContent = `F${i + 1}`;
      th.appendChild(lb);
      th.addEventListener('click', () => { curFrame = i; renderCanvas(); renderFrameStrip(); });
      frameStrip.appendChild(th);
    });
  };

  const renderCanvas = () => {
    const ctx = canvas.getContext('2d');
    const cell = displayPx / size;
    // Checkboard background
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        ctx.fillStyle = (x + y) % 2 === 0 ? '#121829' : '#182038';
        ctx.fillRect(x * cell, y * cell, cell, cell);
      }
    }
    // Onion skin (sombra do frame anterior!)
    if (onionSkin && curFrame > 0) {
      ctx.save();
      ctx.globalAlpha = onionAlpha;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(frames[curFrame - 1], 0, 0, displayPx, displayPx);
      ctx.restore();
    }
    // Current frame
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(frames[curFrame], 0, 0, displayPx, displayPx);

    // Grid
    if (showGrid) {
      ctx.strokeStyle = 'rgba(148,163,184,0.14)';
      ctx.lineWidth = 1;
      for (let i = 0; i <= size; i++) {
        ctx.beginPath(); ctx.moveTo(i * cell, 0); ctx.lineTo(i * cell, displayPx); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, i * cell); ctx.lineTo(displayPx, i * cell); ctx.stroke();
      }
    }

    // Collision mask overlay
    if (mask.enabled) {
      ctx.save();
      ctx.strokeStyle = '#22c55e';
      ctx.fillStyle = 'rgba(34,197,94,0.18)';
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 3]);
      if (mask.shape === 'circle') {
        const cx = (mask.x + mask.w / 2) * cell;
        const cy = (mask.y + mask.h / 2) * cell;
        ctx.beginPath(); ctx.arc(cx, cy, mask.r * cell, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      } else {
        ctx.fillRect(mask.x * cell, mask.y * cell, mask.w * cell, mask.h * cell);
        ctx.strokeRect(mask.x * cell, mask.y * cell, mask.w * cell, mask.h * cell);
      }
      ctx.restore();
    }

    // Small preview
    const px = prevCanvas.getContext('2d');
    px.clearRect(0, 0, 96, 96);
    px.imageSmoothingEnabled = false;
    px.drawImage(frames[curFrame], 0, 0, 96, 96);
  };

  let painting = false;
  const paintAt = (e) => {
    const r = canvas.getBoundingClientRect();
    const cell = displayPx / size;
    const gx = Math.floor(((e.clientX - r.left) / r.width) * displayPx / cell);
    const gy = Math.floor(((e.clientY - r.top) / r.height) * displayPx / cell);
    if (gx < 0 || gy < 0 || gx >= size || gy >= size) return;
    const fctx = frames[curFrame].getContext('2d');
    if (tool === 'picker') {
      const d = fctx.getImageData(gx, gy, 1, 1).data;
      if (d[3] > 0) {
        color = `#${[d[0], d[1], d[2]].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
        colPicker.value = color;
      }
      return;
    }
    if (tool === 'eraser') {
      fctx.clearRect(gx, gy, 1, 1);
      if (mirrorX) fctx.clearRect(size - 1 - gx, gy, 1, 1);
    } else if (tool === 'fill') {
      fctx.fillStyle = color;
      fctx.fillRect(0, 0, size, size);
    } else {
      fctx.fillStyle = color;
      fctx.fillRect(gx, gy, 1, 1);
      if (mirrorX) fctx.fillRect(size - 1 - gx, gy, 1, 1);
    }
    renderCanvas();
    renderFrameStrip();
  };
  canvas.addEventListener('pointerdown', (e) => { painting = true; paintAt(e); });
  window.addEventListener('pointermove', (e) => { if (painting) paintAt(e); });
  window.addEventListener('pointerup', () => { painting = false; });

  bAddF.addEventListener('click', () => { frames.push(makeBlankFrame()); curFrame = frames.length - 1; renderCanvas(); renderFrameStrip(); });
  bDupF.addEventListener('click', () => {
    const c = makeBlankFrame();
    c.getContext('2d').drawImage(frames[curFrame], 0, 0);
    frames.splice(curFrame + 1, 0, c);
    curFrame += 1;
    renderCanvas(); renderFrameStrip();
  });
  bDelF.addEventListener('click', () => {
    if (frames.length <= 1) return;
    frames.splice(curFrame, 1);
    curFrame = Math.min(curFrame, frames.length - 1);
    renderCanvas(); renderFrameStrip();
  });
  const startPlay = () => {
    playTimer = setInterval(() => {
      curFrame = (curFrame + 1) % frames.length;
      renderCanvas(); renderFrameStrip();
    }, 1000 / Math.max(1, fps));
  };
  bPlay.addEventListener('click', () => {
    playing = !playing;
    if (playing) { bPlay.innerHTML = `${icon('square', 11)} Stop`; startPlay(); }
    else { bPlay.innerHTML = `${icon('play', 11)} Play`; clearInterval(playTimer); }
  });

  // --- SUB 2: SPRITESHEET / TILE SLICER ---
  const tilePane = document.createElement('div');
  tilePane.className = 'sp-tile-pane';
  tilePane.style.display = 'none';

  const tileControls = document.createElement('div');
  tileControls.className = 'as-card';
  tileControls.innerHTML = `<div class="insp-title">Fatiador de Spritesheet / Tiles</div>`;
  const fileInp = document.createElement('input');
  fileInp.type = 'file'; fileInp.accept = 'image/*';
  fileInp.style.cssText = 'width:100%;margin-bottom:8px;font-size:11px;';
  fileInp.addEventListener('change', () => {
    const f = fileInp.files?.[0];
    if (!f) return;
    const img = new Image();
    img.onload = () => { sheetImg = img; renderTileCanvas(); onNotify(`Spritesheet carregado: ${img.width}x${img.height}px`); };
    img.src = URL.createObjectURL(f);
  });
  tileControls.appendChild(fileInp);

  const mkTileField = (key, lbl, max) => {
    const r = document.createElement('div');
    r.className = 'as-srow';
    r.innerHTML = `<label>${lbl}</label>`;
    const inp = document.createElement('input'); inp.type = 'range'; inp.min = key === 'tileW' || key === 'tileH' ? 8 : 0; inp.max = max; inp.value = sheetCfg[key];
    const sp = document.createElement('span'); sp.className = 'as-sval'; sp.textContent = sheetCfg[key];
    inp.addEventListener('input', () => { sheetCfg[key] = Number(inp.value); sp.textContent = sheetCfg[key]; renderTileCanvas(); });
    r.append(inp, sp);
    tileControls.appendChild(r);
  };
  mkTileField('tileW', 'Tile W', 128);
  mkTileField('tileH', 'Tile H', 128);
  mkTileField('offsetX', 'Offset X', 64);
  mkTileField('offsetY', 'Offset Y', 64);
  mkTileField('gap', 'Espaço', 32);

  const rowMapTitle = document.createElement('div');
  rowMapTitle.className = 'insp-title';
  rowMapTitle.style.marginTop = '10px';
  rowMapTitle.textContent = 'Animações por Linha';
  tileControls.appendChild(rowMapTitle);

  const rowList = document.createElement('div');
  const renderRows = () => {
    rowList.innerHTML = '';
    sheetCfg.animRows.forEach((ar) => {
      const rr = document.createElement('div');
      rr.style.cssText = 'display:flex;gap:4px;margin-bottom:4px;align-items:center;';
      rr.innerHTML = `<small style="width:46px;color:var(--text-2)">Linha ${ar.row + 1}</small>`;
      const ni = document.createElement('input');
      ni.value = ar.name; ni.style.flex = '1';
      ni.addEventListener('input', () => { ar.name = ni.value; });
      rr.appendChild(ni);
      rowList.appendChild(rr);
    });
  };
  renderRows();
  const bAddRow = document.createElement('button');
  bAddRow.textContent = '+ Nova Linha';
  bAddRow.style.width = '100%';
  bAddRow.addEventListener('click', () => {
    sheetCfg.animRows.push({ row: sheetCfg.animRows.length, name: `anim_${sheetCfg.animRows.length + 1}` });
    renderRows();
    renderTileCanvas();
  });
  tileControls.append(rowList, bAddRow);

  const tileCanvas = document.createElement('canvas');
  tileCanvas.width = 560; tileCanvas.height = 360;
  tileCanvas.className = 'sp-canvas';
  tilePane.append(tileControls, tileCanvas);

  const renderTileCanvas = () => {
    const ctx = tileCanvas.getContext('2d');
    ctx.fillStyle = '#0c1122';
    ctx.fillRect(0, 0, 560, 360);
    if (sheetImg) {
      ctx.drawImage(sheetImg, 0, 0, Math.min(560, sheetImg.width * 2), Math.min(360, sheetImg.height * 2));
    } else {
      ctx.fillStyle = '#64748b';
      ctx.font = '13px sans-serif';
      ctx.fillText('Carregue uma imagem PNG/JPG de tiles ou use a grade de exemplo abaixo.', 18, 28);
      // Desenha tiles demo
      const colors = ['#38bdf8', '#22c55e', '#facc15'];
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 4; c++) {
          ctx.fillStyle = colors[r];
          ctx.globalAlpha = 0.25 + c * 0.14;
          ctx.fillRect(sheetCfg.offsetX + c * (sheetCfg.tileW + sheetCfg.gap) + 12, 48 + sheetCfg.offsetY + r * (sheetCfg.tileH + sheetCfg.gap), sheetCfg.tileW - 4, sheetCfg.tileH - 4);
        }
      }
      ctx.globalAlpha = 1;
    }
    // Grade de corte
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1;
    const baseY = sheetImg ? sheetCfg.offsetY : 48 + sheetCfg.offsetY;
    const baseX = sheetImg ? sheetCfg.offsetX : 12 + sheetCfg.offsetX;
    for (let r = 0; r < sheetCfg.animRows.length; r++) {
      const y = baseY + r * (sheetCfg.tileH + sheetCfg.gap);
      ctx.fillStyle = '#bae6fd';
      ctx.font = '10px sans-serif';
      ctx.fillText(`L${r + 1}: ${sheetCfg.animRows[r].name}`, baseX + 4, y - 3);
      for (let c = 0; c < 6; c++) {
        const x = baseX + c * (sheetCfg.tileW + sheetCfg.gap);
        ctx.strokeRect(x, y, sheetCfg.tileW, sheetCfg.tileH);
      }
    }
  };
  renderTileCanvas();

  bModeDraw.addEventListener('click', () => {
    activeSub = 'draw';
    bModeDraw.classList.add('active'); bModeTile.classList.remove('active');
    drawPane.style.display = 'grid'; tilePane.style.display = 'none';
  });
  bModeTile.addEventListener('click', () => {
    activeSub = 'tile';
    bModeTile.classList.add('active'); bModeDraw.classList.remove('active');
    drawPane.style.display = 'none'; tilePane.style.display = 'grid';
    renderTileCanvas();
  });

  const seedCardFront = (c) => {
    const x = c.getContext('2d');
    x.clearRect(0, 0, size, size);
    x.fillStyle = '#f8fafc'; x.fillRect(2, 1, 12, 14);
    x.fillStyle = '#cbd5e1'; x.fillRect(2, 1, 12, 1); x.fillRect(2, 14, 12, 1);
    x.fillStyle = '#0f172a';
    // "A" + espada pixel-art
    x.fillRect(4, 3, 1, 3); x.fillRect(5, 2, 1, 1); x.fillRect(6, 3, 1, 3); x.fillRect(4, 4, 3, 1);
    x.fillRect(8, 6, 1, 1); x.fillRect(7, 7, 3, 1); x.fillRect(6, 8, 5, 2); x.fillRect(7, 10, 1, 1); x.fillRect(9, 10, 1, 1); x.fillRect(8, 10, 1, 2);
  };
  const seedCardBack = (c) => {
    const x = c.getContext('2d');
    x.clearRect(0, 0, size, size);
    x.fillStyle = '#1e3a8a'; x.fillRect(2, 1, 12, 14);
    x.fillStyle = '#facc15'; x.fillRect(3, 2, 10, 1); x.fillRect(3, 13, 10, 1); x.fillRect(3, 2, 1, 12); x.fillRect(12, 2, 1, 12);
    x.fillStyle = '#60a5fa'; x.fillRect(6, 5, 4, 6);
    x.fillStyle = '#fef08a'; x.fillRect(7, 6, 2, 4);
  };
  const setPreset = (kind = 'platformer') => {
    frames.length = 0;
    const f1 = makeBlankFrame();
    const f2 = makeBlankFrame();
    if (kind === 'fps') {
      drawFpsWeaponFrame(f1, false);
      drawFpsWeaponFrame(f2, true);
    } else if (kind === 'blackjack') {
      seedCardFront(f1);
      seedCardBack(f2);
    } else if (kind === 'blank') {
      // canvas limpo — pronto para desenhar
    } else {
      seedHero(f1, 0);
      seedHero(f2, 1);
    }
    frames.push(f1, f2);
    curFrame = 0;
    renderCanvas();
    renderFrameStrip();
  };

  // Ajuda de fluxo (onde definir o sprite NA TELA)
  const flowHint = document.createElement('div');
  flowHint.style.cssText = 'padding:6px 12px;font-size:11.5px;color:#bae6fd;background:rgba(14,116,233,.14);border-bottom:1px solid #1e293b;';
  flowHint.innerHTML = '<b>Como usar:</b> na aba <b>Cena</b>, clique <b>+ Sprite</b> na toolbar (cria e já seleciona o elemento) — ou selecione qualquer objeto/Fundo na cena — depois desenhe aqui e clique <b>“Aplicar no Node”</b>. O sprite aparece na hora na tela do jogo. Para editar o <b>fundo</b>, selecione o node <b>Fundo</b> na Hierarquia/cena, desenhe e aplique (ou troque a cor no Inspector).';
  btnApply.title = 'Aplica este sprite ao elemento selecionado na Cena (Sprite, Fundo, Player, plataforma...)';

  // Escolher sprite pronto (sem precisar desenhar do zero)
  const presetRow = document.createElement('div');
  presetRow.style.cssText = 'display:flex;gap:6px;align-items:center;padding:6px 12px;border-bottom:1px solid #1e293b;flex-wrap:wrap;';
  const presetLbl = document.createElement('span');
  presetLbl.style.cssText = 'font-size:11px;color:var(--text-2);';
  presetLbl.textContent = 'Escolher sprite pronto:';
  presetRow.appendChild(presetLbl);
  [['platformer', 'Herói Plataforma'], ['fps', 'Arma FPS'], ['blackjack', 'Carta'], ['blank', 'Em branco']].forEach(([kind, lbl]) => {
    const bp = document.createElement('button');
    bp.innerHTML = `${icon('sparkles', 11)} <span>${lbl}</span>`;
    bp.title = 'Carrega este sprite no editor (depois clique Aplicar no Node)';
    bp.addEventListener('click', () => { setPreset(kind); onNotify(`Sprite "${lbl}" carregado — desenhe/ajuste e clique “Aplicar no Node”.`); });
    presetRow.appendChild(bp);
  });

  wrap.append(top, flowHint, presetRow, drawPane, tilePane);
  renderCanvas();
  renderFrameStrip();

  return {
    el: wrap,
    setPreset,
    isBlank: () => {
      try {
        const d = frames[curFrame].getContext('2d').getImageData(0, 0, size, size).data;
        for (let i = 3; i < d.length; i += 4) { if (d[i] > 0) return false; }
        return true;
      } catch { return false; }
    },
    getSpriteData: () => ({ dataUrl: frames[curFrame].toDataURL('image/png'), mask: { ...mask }, frames: frames.map((f) => f.toDataURL('image/png')), fps })
  };
}

export default createSpriteEditor;
