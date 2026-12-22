// file: engine/build/FpsHtmlTemplate.js
// Template HTML standalone do FPS 3D exportado (canvas 2D com projeção 3D real).
export function buildFpsStandaloneHTML({ title = "LLF Arena FPS (3D+2D)", nodes = [], weaponSprites = {}, uiWidgets = [] }) {
  const safeData = JSON.stringify({
    title,
    nodes,
    weaponIdle: weaponSprites.idle || "",
    weaponFire: weaponSprites.fire || "",
    uiWidgets
  }).replace(/</g, "\\u003c");
  const safeTitle = String(title).replace(/[<>]/g, "");
  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>${safeTitle}</title>
<style>
  *{box-sizing:border-box;margin:0;padding:0;user-select:none}
  body{background:#050812;color:#f8fafc;font-family:system-ui,-apple-system,sans-serif;height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;overflow:hidden}
  .frame{position:relative;width:min(98vw,960px);height:min(82vh,560px);border:2px solid #38bdf866;border-radius:10px;overflow:hidden;box-shadow:0 24px 70px rgba(0,0,0,.75);background:#070b18}
  canvas{display:block;width:100%;height:100%;cursor:crosshair}
  .hud{position:absolute;top:12px;left:14px;display:flex;flex-direction:column;gap:6px;pointer-events:none;z-index:5}
  .hp-wrap{width:190px;height:20px;background:#0f172a;border:1px solid #334155;border-radius:8px;overflow:hidden;position:relative}
  .hp-fill{height:100%;background:#22c55e;transition:width .12s}
  .hp-txt{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:800;color:#fff;text-shadow:0 1px 2px #000}
  .badge{display:inline-flex;align-items:center;gap:6px;width:fit-content;padding:4px 11px;border-radius:12px;background:rgba(15,23,42,.88);border:1px solid #334155;font-size:12px;font-weight:700}
  .btns{position:absolute;left:14px;bottom:14px;display:flex;gap:8px;z-index:6}
  .btns button{padding:7px 13px;border:none;border-radius:7px;font-weight:700;font-size:12px;cursor:pointer;color:#fff}
  #btn-reload{background:#0284c7}
  #btn-restart{background:#475569}
  .hint{margin-top:8px;font-size:12px;color:#94a3b8;text-align:center}
  .ov{position:absolute;inset:0;background:rgba(2,6,23,.78);display:none;flex-direction:column;align-items:center;justify-content:center;gap:12px;z-index:10}
  .ov.show{display:flex}
  .ov h2{font-size:34px;color:#f87171}
  .ov button{padding:10px 22px;border:none;border-radius:8px;background:#22c55e;color:#052e16;font-weight:800;font-size:14px;cursor:pointer}
</style>
</head>
<body>
<div class="frame">
  <canvas id="c" width="960" height="560"></canvas>
  <div class="hud">
    <div class="hp-wrap"><div class="hp-fill" id="hp-fill" style="width:100%"></div><div class="hp-txt" id="hp-txt">VIDA 100%</div></div>
    <div class="badge" style="color:#38bdf8" id="b-ammo">MUNI\xC7\xC3O: 12 / 12</div>
    <div class="badge" style="color:#facc15" id="b-score">ABATES: 0 \u2022 PTS: 0</div>
    <div class="badge" style="color:#c4b5fd" id="b-wave">ONDA 1</div>
  </div>
  <div class="btns">
    <button id="btn-reload">RECARREGAR (R)</button>
    <button id="btn-restart">REINICIAR</button>
  </div>
  <div class="ov" id="ov">
    <h2>GAME OVER</h2>
    <div id="ov-info" style="font-size:16px;color:#fef08a"></div>
    <button id="ov-retry">Jogar Novamente</button>
  </div>
</div>
<div class="hint">${safeTitle} \u2014 WASD Mover \u2022 Setas / Arrastar Olhar \u2022 Clique / Espa\xE7o Atirar \u2022 R Recarregar</div>
<script>
const DATA = ${safeData};
const cv = document.getElementById('c');
const ctx = cv.getContext('2d');
const W = cv.width, H = cv.height;
const ARENA = 18;

let actx = null;
function sfx(freq, slide, dur, type='square', vol=0.14) {
  try {
    if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)();
    if (actx.state === 'suspended') actx.resume();
    const o = actx.createOscillator(), g = actx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, actx.currentTime);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), actx.currentTime + dur);
    g.gain.setValueAtTime(vol, actx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, actx.currentTime + dur);
    o.connect(g); g.connect(actx.destination); o.start(); o.stop(actx.currentTime + dur);
  } catch {}
}

// Extrai coberturas, inimigos e pickups REAIS exportados da cena!
const rawWalls = DATA.nodes.filter(n => /^Cobertura_/i.test(n.name || '')).map(n => {
  const h = Math.max(1.8, (n.sy || 1) * 2.4);
  return { x: n.x, z: n.z, hw: Math.max(0.8, (n.sx || 1) * 1.3), hd: Math.max(0.8, (n.sz || 1) * 1.3), h, baseY: Math.max(0, (Number(n.y) || h / 2) - h / 2), col: (typeof n.color === 'string' && n.color.startsWith('#')) ? n.color : '#334155' };
});
const defaultWalls = [{x:-6.5,z:-3,hw:1.3,hd:1.3,h:2.4},{x:6.5,z:-3,hw:1.3,hd:1.3,h:2.4},{x:-6.5,z:5,hw:1.3,hd:1.3,h:2.4},{x:6.5,z:5,hw:1.3,hd:1.3,h:2.4}];
const walls = rawWalls.length ? rawWalls : defaultWalls;

const initEnemies = DATA.nodes.filter(n => n.tag === 'enemy' || /AlvoRobo/i.test(n.name || ''));
const initAmmo = DATA.nodes.filter(n => n.tag === 'ammo' || /CaixaMunicao/i.test(n.name || ''));
const initMeds = DATA.nodes.filter(n => n.tag === 'medkit' || /KitMedico/i.test(n.name || ''));

const wpIdle = new Image(); if (DATA.weaponIdle) wpIdle.src = DATA.weaponIdle;
const wpFire = new Image(); if (DATA.weaponFire) wpFire.src = DATA.weaponFire;

let pl, enemies, ammoBoxes, medKits, particles, keys = {}, drag = false, lx = 0, dxClick = 0;

function reset() {
  pl = { x: 0, z: 10, yaw: 0, hp: 100, ammo: 12, maxAmmo: 12, kills: 0, score: 0, wave: 1, recoil: 0, muzzle: 0, hit: 0, dmg: 0, bob: 0, dead: false };
  const safePts = [[-11,-12],[0,-13],[11,-12],[-12,0],[12,0],[0,-6]];
  enemies = (initEnemies.length ? initEnemies : safePts.map(([x,z]) => ({x,z}))).map((e, i) => {
    const tooClose = Math.hypot((e.x || 0) - pl.x, (e.z || 0) - pl.z) < 10;
    const sp = safePts[i % safePts.length];
    return { x: tooClose ? sp[0] : e.x, z: tooClose ? sp[1] : e.z, hp: 2, maxHp: 2, alive: true, spd: 1.8 + (i%3)*0.4, cd: 1.2 };
  });
  ammoBoxes = (initAmmo.length ? initAmmo : [{x:-11,z:8},{x:11,z:8},{x:0,z:2}]).map(a => ({ x: a.x, z: a.z, alive: true }));
  medKits = (initMeds.length ? initMeds : [{x:-13,z:-6},{x:13,z:-6}]).map(m => ({ x: m.x, z: m.z, alive: true }));
  particles = [];
  document.getElementById('ov').classList.remove('show');
  updateHUD();
}

function updateHUD() {
  document.getElementById('hp-fill').style.width = pl.hp + '%';
  document.getElementById('hp-fill').style.background = pl.hp > 40 ? '#22c55e' : '#ef4444';
  document.getElementById('hp-txt').textContent = 'VIDA ' + pl.hp + '%';
  document.getElementById('b-ammo').textContent = 'MUNI\xC7\xC3O: ' + pl.ammo + ' / ' + pl.maxAmmo;
  document.getElementById('b-score').textContent = 'ABATES: ' + pl.kills + ' \u2022 PTS: ' + pl.score;
  document.getElementById('b-wave').textContent = 'ONDA ' + pl.wave;
}

function burst(col, n) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, s = 90 + Math.random() * 200;
    particles.push({ x: W/2, y: H/2, vx: Math.cos(a)*s, vy: Math.sin(a)*s, life: 0.35, max: 0.35, col });
  }
}

function reload() {
  if (pl.dead) return;
  pl.ammo = pl.maxAmmo;
  sfx(340, 420, 0.22, 'triangle', 0.16);
  updateHUD();
}

function shoot() {
  if (pl.dead) return;
  if (pl.ammo <= 0) { sfx(160, -60, 0.12, 'sawtooth', 0.12); return; }
  pl.ammo--; pl.recoil = 1; pl.muzzle = 1;
  sfx(760, -560, 0.12, 'sawtooth', 0.16);
  const fx = -Math.sin(pl.yaw), fz = -Math.cos(pl.yaw);
  let target = null, best = 36;
  for (const e of enemies) {
    if (!e.alive) continue;
    const dx = e.x - pl.x, dz = e.z - pl.z;
    const proj = dx*fx + dz*fz;
    if (proj <= 0.3 || proj > best) continue;
    const perp = Math.abs(dx*(-fz) + dz*fx);
    if (perp <= 1.25) { best = proj; target = e; }
  }
  if (target) {
    target.hp--; pl.hit = 1; burst('#facc15', 10);
    if (target.hp <= 0) {
      target.alive = false; pl.kills++; pl.score += 100; burst('#ef4444', 18);
      sfx(140, -90, 0.28, 'sawtooth', 0.2);
    } else { pl.score += 25; sfx(220, -80, 0.08, 'square', 0.14); }
  }
  updateHUD();
}

window.addEventListener('keydown', e => {
  keys[e.code] = true;
  if (e.code === 'Space') { e.preventDefault(); shoot(); }
  if (e.code === 'KeyR') reload();
});
window.addEventListener('keyup', e => { keys[e.code] = false; });
cv.addEventListener('mousedown', e => { drag = true; lx = e.clientX; dxClick = 0; });
window.addEventListener('mousemove', e => { if (!drag) return; const d = e.clientX - lx; lx = e.clientX; dxClick += Math.abs(d); pl.yaw -= d * 0.006; });
window.addEventListener('mouseup', () => { if (drag && dxClick < 6) shoot(); drag = false; });
document.getElementById('btn-reload').onclick = reload;
document.getElementById('btn-restart').onclick = reset;
document.getElementById('ov-retry').onclick = reset;

// Proje\xE7\xE3o 3D simples para desenhar arena, coberturas, inimigos e pickups em 1\xAA pessoa
function proj(wx, wy, wz) {
  const dx = wx - pl.x, dz = wz - pl.z;
  const sin = Math.sin(pl.yaw), cos = Math.cos(pl.yaw);
  const cx = dx * cos - dz * sin;
  const cz = -dx * sin - dz * cos;
  if (cz <= 0.15) return null;
  const f = W * 0.62;
  return { sx: W/2 + (cx / cz) * f, sy: H/2 - ((wy - 1.7) / cz) * f, z: cz, f };
}

function shadeCol(hex, f) {
  if (!hex || hex[0] !== '#') return hex || '#888';
  const n = parseInt(hex.slice(1), 16);
  if (isNaN(n)) return hex;
  const r = Math.min(255, Math.round(((n >> 16) & 255) * f)), g = Math.min(255, Math.round(((n >> 8) & 255) * f)), b = Math.min(255, Math.round((n & 255) * f));
  return 'rgb(' + r + ',' + g + ',' + b + ')';
}
// Cubo 3D REAL: projeta os 8 vértices e desenha só as faces visíveis (topo + laterais) com sombreamento.
function drawBox3D(bx, by, bz, hw, hh, hd, topCol, sideCol) {
  const V = [
    [-hw,-hh,-hd],[hw,-hh,-hd],[hw,hh,-hd],[-hw,hh,-hd],
    [-hw,-hh,hd],[hw,-hh,hd],[hw,hh,hd],[-hw,hh,hd]
  ].map(o => proj(bx + o[0], by + o[1], bz + o[2]));
  const FACES = [
    { idx: [3,2,6,7], n: [0,1,0],  c: bx, cy: by + hh, cz2: bz, f: 1.45 },
    { idx: [4,5,6,7], n: [0,0,1],  c: bx, cy: by,     cz2: bz + hd, f: 1.0 },
    { idx: [1,0,3,2], n: [0,0,-1], c: bx, cy: by,     cz2: bz - hd, f: 0.72 },
    { idx: [5,1,2,6], n: [1,0,0],  c: bx + hw, cy: by, cz2: bz, f: 0.85 },
    { idx: [0,4,7,3], n: [-1,0,0], c: bx - hw, cy: by, cz2: bz, f: 0.62 }
  ];
  const visible = [];
  for (const fc of FACES) {
    const pts = fc.idx.map(i => V[i]);
    if (pts.some(p => !p)) continue;
    const dot = fc.n[0] * (pl.x - fc.c) + fc.n[1] * (1.7 - fc.cy) + fc.n[2] * (pl.z - fc.cz2);
    if (dot <= 0) continue;
    const depth = pts.reduce((s, p) => s + p.z, 0) / 4;
    visible.push({ pts, col: fc.n[1] === 1 ? shadeCol(topCol || sideCol, 1.05) : shadeCol(sideCol, fc.f), depth });
  }
  visible.sort((a, b) => b.depth - a.depth);
  for (const v of visible) {
    ctx.beginPath();
    v.pts.forEach((p, i) => { if (i === 0) ctx.moveTo(p.sx, p.sy); else ctx.lineTo(p.sx, p.sy); });
    ctx.closePath();
    ctx.fillStyle = v.col;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = Math.max(0.6, Math.min(2, 8 / Math.max(1, v.depth)));
    ctx.stroke();
  }
  if (!visible.length) {
    const p = proj(bx, by, bz);
    if (!p) return;
    const sw = (hw * 2 / p.z) * p.f, sh = (hh * 2 / p.z) * p.f;
    ctx.fillStyle = sideCol; ctx.fillRect(p.sx - sw/2, p.sy - sh/2, sw, sh);
  }
}
function drawEnemy3D(e) {
  drawBox3D(e.x, 0.82, e.z, 0.42, 0.82, 0.32, '#fca5a5', '#ef4444');
  drawBox3D(e.x, 1.86, e.z, 0.30, 0.30, 0.30, '#fde68a', '#f59e0b');
  const top = proj(e.x, 2.45, e.z);
  if (top) {
    const bw = Math.max(10, (0.9 / top.z) * top.f), px = top.sx - bw/2, py = top.sy - 8;
    ctx.fillStyle = 'rgba(2,6,23,.75)'; ctx.fillRect(px - 1, py - 1, bw + 2, 7);
    ctx.fillStyle = '#22c55e'; ctx.fillRect(px, py, bw * Math.max(0, e.hp / Math.max(1, e.maxHp || 2)), 5);
  }
}

let last = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (!pl.dead) {
    if (keys.ArrowLeft || keys.KeyQ) pl.yaw += 2.2 * dt;
    if (keys.ArrowRight || keys.KeyE) pl.yaw -= 2.2 * dt;
    const fx = -Math.sin(pl.yaw), fz = -Math.cos(pl.yaw);
    const rx = Math.cos(pl.yaw), rz = -Math.sin(pl.yaw);
    let mx = 0, mz = 0;
    if (keys.KeyW || keys.ArrowUp) { mx += fx; mz += fz; }
    if (keys.KeyS || keys.ArrowDown) { mx -= fx; mz -= fz; }
    if (keys.KeyD) { mx += rx; mz += rz; }
    if (keys.KeyA) { mx -= rx; mz -= rz; }
    const l = Math.hypot(mx, mz);
    if (l > 0) {
      pl.x = Math.max(-ARENA+1.2, Math.min(ARENA-1.2, pl.x + (mx/l)*9.5*dt));
      pl.z = Math.max(-ARENA+1.2, Math.min(ARENA-1.2, pl.z + (mz/l)*9.5*dt));
      pl.bob += dt * 11;
    }
    for (const e of enemies) {
      if (!e.alive) continue;
      const dx = pl.x - e.x, dz = pl.z - e.z, d = Math.hypot(dx, dz);
      if (d > 1.35) { e.x += (dx/d)*e.spd*dt; e.z += (dz/d)*e.spd*dt; }
      e.cd = Math.max(0, e.cd - dt);
      if (d < 1.9 && e.cd <= 0) {
        e.cd = 1.1; pl.hp = Math.max(0, pl.hp - 12); pl.dmg = 1;
        sfx(120, -60, 0.16, 'sawtooth', 0.18); updateHUD();
        if (pl.hp <= 0) { pl.dead = true; document.getElementById('ov-info').textContent = 'Abates: '+pl.kills+' \u2022 Pontos: '+pl.score+' \u2022 Onda '+pl.wave; document.getElementById('ov').classList.add('show'); }
      }
    }
    for (const a of ammoBoxes) if (a.alive && Math.hypot(pl.x-a.x, pl.z-a.z) < 2) { a.alive = false; pl.ammo = Math.min(pl.maxAmmo, pl.ammo + 8); sfx(580, 260, 0.15, 'triangle', 0.14); updateHUD(); }
    for (const m of medKits) if (m.alive && Math.hypot(pl.x-m.x, pl.z-m.z) < 2) { m.alive = false; pl.hp = Math.min(100, pl.hp + 30); sfx(520, 320, 0.16, 'triangle', 0.14); updateHUD(); }
    if (enemies.every(e => !e.alive)) {
      pl.wave++; pl.score += 250; sfx(440, 440, 0.3, 'triangle', 0.16);
      const pts = [[-11,-12],[0,-13],[11,-12],[-12,0],[12,0],[0,-6]];
      enemies.forEach((e, i) => { e.alive = true; e.hp = 2 + Math.floor(pl.wave/2); e.maxHp = e.hp; e.x = pts[i%pts.length][0]; e.z = pts[i%pts.length][1]; });
      ammoBoxes.forEach(a => a.alive = true); updateHUD();
    }
  }
  pl.recoil = Math.max(0, pl.recoil - dt*5.2);
  pl.muzzle = Math.max(0, pl.muzzle - dt*9);
  pl.hit = Math.max(0, pl.hit - dt*4.5);
  pl.dmg = Math.max(0, pl.dmg - dt*2.5);
  for (let i = particles.length - 1; i >= 0; i--) { const pt = particles[i]; pt.x += pt.vx*dt; pt.y += pt.vy*dt; pt.life -= dt; if (pt.life <= 0) particles.splice(i,1); }

  // Ceu / piso
  const sky = ctx.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#050914'); sky.addColorStop(0.48, '#0b1226'); sky.addColorStop(0.52, '#111a2e'); sky.addColorStop(1, '#1c2942');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);

  // Grade do piso em perspectiva (linhas reais projetadas, nao faixa plana)
  ctx.strokeStyle = 'rgba(56,189,248,0.16)'; ctx.lineWidth = 1;
  for (let i = -ARENA; i <= ARENA; i += 2) {
    let a = proj(i, 0, -ARENA), b = proj(i, 0, ARENA);
    if (a && b) { ctx.beginPath(); ctx.moveTo(a.sx, a.sy); ctx.lineTo(b.sx, b.sy); ctx.stroke(); }
    a = proj(-ARENA, 0, i); b = proj(ARENA, 0, i);
    if (a && b) { ctx.beginPath(); ctx.moveTo(a.sx, a.sy); ctx.lineTo(b.sx, b.sy); ctx.stroke(); }
  }

  // Ordena entidades por distancia (painter's algorithm)
  const drawList = [];
  // Trilhos neon da arena (como no editor)
  drawList.push({ d: ARENA + 6, fn: () => { drawBox3D(0, 0.14, -ARENA, ARENA, 0.14, 0.18, '#67e8f9', '#0891b2'); drawBox3D(0, 0.14, ARENA, ARENA, 0.14, 0.18, '#67e8f9', '#0891b2'); drawBox3D(-ARENA, 0.14, 0, 0.18, 0.14, ARENA, '#67e8f9', '#0891b2'); drawBox3D(ARENA, 0.14, 0, 0.18, 0.14, ARENA, '#67e8f9', '#0891b2'); } });
  walls.forEach(w => { const d = Math.hypot(w.x-pl.x, w.z-pl.z); drawList.push({ d, fn: () => drawBox3D(w.x, (w.baseY || 0) + w.h/2, w.z, w.hw, w.h/2, w.hd, '#38bdf8', w.col || '#334155') }); });
  ammoBoxes.forEach(a => { if (a.alive) drawList.push({ d: Math.hypot(a.x-pl.x, a.z-pl.z), fn: () => drawBox3D(a.x, 0.55, a.z, 0.45, 0.35, 0.45, '#fef08a', '#facc15') }); });
  medKits.forEach(m => { if (m.alive) drawList.push({ d: Math.hypot(m.x-pl.x, m.z-pl.z), fn: () => drawBox3D(m.x, 0.55, m.z, 0.45, 0.45, 0.45, '#86efac', '#22c55e') }); });
  enemies.forEach(e => { if (e.alive) drawList.push({ d: Math.hypot(e.x-pl.x, e.z-pl.z), fn: () => drawEnemy3D(e) }); });
  drawList.sort((a, b) => b.d - a.d).forEach(item => item.fn());

  // Part\xEDculas
  particles.forEach(pt => { ctx.globalAlpha = Math.max(0, pt.life/pt.max); ctx.fillStyle = pt.col; ctx.fillRect(pt.x-3, pt.y-3, 6, 6); });
  ctx.globalAlpha = 1;

  // Radar 2D
  const ms = 116, mx = W - ms - 14, my = 14, sc = ms / (ARENA * 2);
  ctx.fillStyle = 'rgba(2,6,23,.8)'; ctx.strokeStyle = '#38bdf8aa'; ctx.lineWidth = 2;
  ctx.fillRect(mx, my, ms, ms); ctx.strokeRect(mx, my, ms, ms);
  walls.forEach(w => { ctx.fillStyle = '#475569'; ctx.fillRect(mx+ms/2+w.x*sc-4, my+ms/2+w.z*sc-4, 8, 8); });
  ammoBoxes.forEach(a => { if (a.alive) { ctx.fillStyle = '#facc15'; ctx.fillRect(mx+ms/2+a.x*sc-2.5, my+ms/2+a.z*sc-2.5, 5, 5); } });
  medKits.forEach(m => { if (m.alive) { ctx.fillStyle = '#22c55e'; ctx.beginPath(); ctx.arc(mx+ms/2+m.x*sc, my+ms/2+m.z*sc, 3, 0, Math.PI*2); ctx.fill(); } });
  enemies.forEach(e => { if (e.alive) { ctx.fillStyle = '#ef4444'; ctx.beginPath(); ctx.arc(mx+ms/2+e.x*sc, my+ms/2+e.z*sc, 3.5, 0, Math.PI*2); ctx.fill(); } });
  ctx.save(); ctx.translate(mx+ms/2+pl.x*sc, my+ms/2+pl.z*sc); ctx.rotate(-pl.yaw);
  ctx.fillStyle = '#38bdf8'; ctx.beginPath(); ctx.moveTo(0,-6); ctx.lineTo(4.5,5); ctx.lineTo(0,2); ctx.lineTo(-4.5,5); ctx.closePath(); ctx.fill(); ctx.restore();

  // Mira central + hitmarker
  const sp = 6 + pl.recoil * 14;
  ctx.strokeStyle = pl.hit > 0 ? '#ef4444' : '#38bdf8'; ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(W/2-sp-7,H/2); ctx.lineTo(W/2-sp,H/2);
  ctx.moveTo(W/2+sp,H/2); ctx.lineTo(W/2+sp+7,H/2);
  ctx.moveTo(W/2,H/2-sp-7); ctx.lineTo(W/2,H/2-sp);
  ctx.moveTo(W/2,H/2+sp); ctx.lineTo(W/2,H/2+sp+7);
  ctx.stroke();

  // Arma 1\xAA pessoa (Sprite Editor!)
  const img = pl.muzzle > 0 ? wpFire : wpIdle;
  const ws = 220, bx = Math.sin(pl.bob)*7, by = Math.abs(Math.cos(pl.bob))*6 + pl.recoil*26;
  ctx.imageSmoothingEnabled = false;
  if (img && img.complete && img.naturalWidth > 0) ctx.drawImage(img, W/2-ws/2+bx, H-ws+14+by, ws, ws);
  else { ctx.fillStyle = '#334155'; ctx.fillRect(W/2-24+bx, H-130+by, 48, 130); if (pl.muzzle>0){ctx.fillStyle='#facc15';ctx.beginPath();ctx.arc(W/2+bx,H-138+by,22,0,Math.PI*2);ctx.fill();} }

  if (pl.dmg > 0.01) {
    const g = ctx.createRadialGradient(W/2,H/2,H*0.2,W/2,H/2,W*0.6);
    g.addColorStop(0,'rgba(239,68,68,0)'); g.addColorStop(1,'rgba(239,68,68,'+(pl.dmg*0.55)+')');
    ctx.fillStyle = g; ctx.fillRect(0,0,W,H);
  }
  requestAnimationFrame(loop);
}
reset(); requestAnimationFrame(loop);
<\/script>
</body>
</html>`;
}
