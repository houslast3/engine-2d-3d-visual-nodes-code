// file: engine/build/HtmlExporter.js
// Exportador HTML standalone (2D, FPS 3D e viewer 3D generico).
import { buildFpsStandaloneHTML } from './FpsHtmlTemplate.js';
export function extractExportableNodes(scene) {
  let rawList = [];
  try { rawList = scene?.root?.getDescendants?.() || []; } catch { rawList = []; }
  if (!Array.isArray(rawList) || !rawList.length) {
    rawList = scene?.root?.children || scene?.scene?.root?.children || scene?.children || scene?.scene?.children || [];
  }
  if (!Array.isArray(rawList)) return [];
  const inferTag = (n, rawTag) => {
    if (rawTag) return rawTag;
    const t = String(n.type || '').toLowerCase();
    const nm = String(n.name || '').toLowerCase();
    if (t.includes('player') || /player|jogador|^hero/.test(nm)) return 'player';
    if (t.includes('background') || nm === 'fundo' || nm === 'fundo3d') return 'background';
    if (t.includes('sprite') || nm.startsWith('sprite')) return 'sprite';
    if (t.includes('platform') || nm.startsWith('plat') || nm.startsWith('chao') || nm === 'ground') return 'platform';
    if (t.includes('collectible') || t.includes('coin') || nm.startsWith('coin')) return 'coin';
    if (t.includes('enemy') || nm.startsWith('enemy') || nm.startsWith('inimigo')) return 'enemy';
    if (t.includes('goal') || nm.startsWith('goal') || nm === 'meta') return 'goal';
    if (t.includes('checkpoint') || nm.startsWith('check')) return 'checkpoint';
    if (n.userData?.moving) return 'platform';
    if (n.userData?.isAmmo || nm.includes('municao')) return 'ammo';
    if (n.userData?.isMedkit || nm.includes('kitmedico')) return 'medkit';
    return '';
  };
  return rawList.map((n) => {
    const pos = n.position || n.transform?.pos || n.transform?.position || {};
    const px = Array.isArray(pos) ? pos[0] ?? 0 : pos.x ?? 0;
    const py = Array.isArray(pos) ? pos[1] ?? 0 : pos.y ?? 0;
    const pz = Array.isArray(pos) ? pos[2] ?? 0 : pos.z ?? 0;
    const rawCol = n.collider && typeof n.collider === 'object' ? {
      type: n.collider.type || 'box',
      enabled: n.collider.enabled !== false,
      isTrigger: Boolean(n.collider.isTrigger),
      offsetX: Number(n.collider.offsetX ?? n.collider.offset?.x ?? 0) || 0,
      offsetY: Number(n.collider.offsetY ?? n.collider.offset?.y ?? 0) || 0,
      radius: Number(n.collider.radius ?? 0.5) || 0.5,
      w: Number(n.collider.w ?? n.size2d?.w ?? 32) || 32,
      h: Number(n.collider.h ?? n.size2d?.h ?? 32) || 32
    } : null;
    const hexColor = (typeof n.color === 'string' && n.color ? n.color : '')
      || (typeof n.color?.hex === 'string' ? n.color.hex : '')
      || (typeof n.material?.colorHex === 'string' ? n.material.colorHex : '')
      || (typeof n.material?.color === 'string' ? n.material.color : '')
      || (typeof n.material?.color?.hex === 'string' ? n.material.color.hex : '')
      || '#38bdf8';
    return {
      name: n.name || n.id || 'Obj',
      type: n.type || 'Node',
      tag: inferTag(n, String(n.tag || '').toLowerCase()),
      color: hexColor,
      x: Number(px) || 0,
      y: Number(py) || 0,
      z: Number(pz) || 0,
      rx: Number(n.rotation?.x || 0),
      ry: Number(n.rotation?.y || 0),
      rz: Number(n.rotation?.z || 0),
      sx: Number(n.scale?.x ?? n.sx ?? 1) || 1,
      sy: Number(n.scale?.y ?? n.sy ?? 1) || 1,
      sz: Number(n.scale?.z ?? n.sz ?? 1) || 1,
      w: Number(n.size2d?.w ?? n.w ?? 32) || 32,
      h: Number(n.size2d?.h ?? n.h ?? 32) || 32,
      layer: n.layer ?? 1,
      zIndex: n.zIndex ?? 0,
      meshKind: n.userData?.meshKind || n.mesh?.kind || n.mesh?.geometryKind || n.mesh?.type || null,
      meshSize: (() => { try { const s = n.mesh?.boundingBox?.getSize?.(); return s ? { x: Number(s.x) || 1, y: Number(s.y) || 1, z: Number(s.z) || 1 } : null; } catch { return null; } })(),
      visible: n.visible !== false,
      collider: rawCol,
      spriteDataUrl: typeof n.userData?.spriteDataUrl === 'string' ? n.userData.spriteDataUrl : null,
      spriteFrames: Array.isArray(n.userData?.spriteFrames) && n.userData.spriteFrames.length ? [...n.userData.spriteFrames] : null,
      spriteFps: Number(n.userData?.spriteFps) || null
    };
  }).filter((n) => n.visible);
}
function buildFallbackLevel() {
  return [
    { name: "NodePlayer", type: "Node", tag: "player", color: "#38bdf8", x: 60, y: 290, z: 0, w: 30, h: 38, visible: true },
    { name: "Plat_0", type: "Node", tag: "platform", color: "#22c55e", x: 0, y: 380, z: 0, w: 380, h: 36, visible: true },
    { name: "Plat_1", type: "Node", tag: "platform", color: "#38bdf8", x: 430, y: 330, z: 0, w: 220, h: 28, visible: true },
    { name: "Plat_2", type: "Node", tag: "platform", color: "#a855f7", x: 700, y: 270, z: 0, w: 240, h: 28, visible: true },
    { name: "Plat_3", type: "Node", tag: "platform", color: "#22c55e", x: 990, y: 320, z: 0, w: 260, h: 32, visible: true },
    { name: "Coin_0", type: "Node", tag: "coin", color: "#facc15", x: 200, y: 330, z: 0, w: 24, h: 24, visible: true },
    { name: "Coin_1", type: "Node", tag: "coin", color: "#facc15", x: 500, y: 280, z: 0, w: 24, h: 24, visible: true },
    { name: "Coin_2", type: "Node", tag: "coin", color: "#facc15", x: 790, y: 220, z: 0, w: 24, h: 24, visible: true },
    { name: "Enemy_0", type: "Node", tag: "enemy", color: "#ef4444", x: 290, y: 350, z: 0, w: 30, h: 30, visible: true },
    { name: "Goal", type: "Node", tag: "goal", color: "#34d399", x: 1170, y: 256, z: 0, w: 46, h: 64, visible: true }
  ];
}
export function buildGeneric3DHTML({ title, nodes }) {
  const safeData = JSON.stringify({ title, nodes }).replace(/</g, "\\u003c");
  const safeTitle = String(title).replace(/[<>]/g, "");
  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>${safeTitle} — LLF Game Engine</title>
<style>
  *{box-sizing:border-box;margin:0;padding:0}
  body{background:#070b18;color:#e2e8f0;font-family:system-ui,-apple-system,sans-serif;min-height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;padding:14px}
  canvas{max-width:100%;height:auto;border:1px solid #1e293b;border-radius:10px;background:#0b1120;box-shadow:0 20px 60px rgba(0,0,0,.6);cursor:grab}
  .hint{font-size:12px;color:#94a3b8;text-align:center}
</style>
</head>
<body>
<canvas id="c" width="960" height="560"></canvas>
<div class="hint">${safeTitle} — Arraste = Orbitar • Scroll = Zoom • WASD = Mover jogador (se houver)</div>
<script>
const DATA = ${safeData};
const cv = document.getElementById('c');
const ctx = cv.getContext('2d');
const W = cv.width, H = cv.height;
const nodes = (DATA.nodes || []).filter(n => n.visible !== false && !/light|camera/i.test(n.type || '') && !n.name.startsWith('Chao'));
let yaw = 0.7, pitch = 0.52, dist = 18;
const playerNode = nodes.find(n => n.tag === 'player') || null;
let target = playerNode ? { x: playerNode.x, y: playerNode.y, z: playerNode.z } : { x: 0, y: 1, z: 0 };
const keys = {};
let drag = false, lx = 0, ly = 0;
cv.addEventListener('mousedown', e => { drag = true; lx = e.clientX; ly = e.clientY; });
window.addEventListener('mouseup', () => { drag = false; });
window.addEventListener('mousemove', e => { if (!drag) return; yaw -= (e.clientX - lx) * 0.007; pitch = Math.max(0.08, Math.min(1.35, pitch + (e.clientY - ly) * 0.006)); lx = e.clientX; ly = e.clientY; });
cv.addEventListener('wheel', e => { e.preventDefault(); dist = Math.max(4, Math.min(60, dist * (e.deltaY > 0 ? 1.12 : 0.89))); }, { passive: false });
window.addEventListener('keydown', e => { keys[e.code] = true; });
window.addEventListener('keyup', e => { keys[e.code] = false; });
function shade(hex, f) {
  if (!hex || hex[0] !== '#') return '#64748b';
  const n = parseInt(hex.slice(1), 16); if (isNaN(n)) return '#64748b';
  const r = Math.min(255, Math.round(((n >> 16) & 255) * f)), g = Math.min(255, Math.round(((n >> 8) & 255) * f)), b = Math.min(255, Math.round((n & 255) * f));
  return 'rgb(' + r + ',' + g + ',' + b + ')';
}
function proj(wx, wy, wz) {
  const dx = wx - target.x, dy = wy - target.y, dz = wz - target.z;
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
  const x1 = dx * cy - dz * sy, z1 = dx * sy + dz * cy;
  const y2 = dy * cp - z1 * sp, z2 = dy * sp + z1 * cp;
  const cz = z2 + dist;
  if (cz <= 0.25) return null;
  const f = H * 0.95;
  return { sx: W/2 + (x1 / cz) * f, sy: H/2 - (y2 / cz) * f, z: cz, f };
}
function drawBox(n, hw, hh, hd) {
  const cs = [[-1,-1,-1],[1,-1,-1],[1,1,-1],[-1,1,-1],[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]]
    .map(o => proj(n.x + o[0]*hw, n.y + o[1]*hh, n.z + o[2]*hd));
  const faces = [
    { idx:[3,2,6,7], top:true, f:1.35 }, { idx:[4,5,6,7], f:1.0 }, { idx:[1,0,3,2], f:0.7 },
    { idx:[5,1,2,6], f:0.85 }, { idx:[0,4,7,3], f:0.62 }
  ];
  const vis = [];
  for (const fc of faces) {
    const pts = fc.idx.map(i => cs[i]);
    if (pts.some(p => !p)) continue;
    vis.push({ pts, col: shade(n.color, fc.top ? 1.3 : fc.f), depth: pts.reduce((s,p) => s + p.z, 0)/4 });
  }
  vis.sort((a,b) => b.depth - a.depth);
  for (const v of vis) {
    ctx.beginPath();
    v.pts.forEach((p,i) => i === 0 ? ctx.moveTo(p.sx,p.sy) : ctx.lineTo(p.sx,p.sy));
    ctx.closePath(); ctx.fillStyle = v.col; ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.20)'; ctx.lineWidth = 1; ctx.stroke();
  }
  return vis.length > 0;
}
function drawNode(n) {
  const kind = String(n.meshKind || '').toLowerCase();
  const sx = Math.max(0.3, Math.abs(n.sx || 1)), sy = Math.max(0.3, Math.abs(n.sy || 1)), sz = Math.max(0.3, Math.abs(n.sz || 1));
  if (/sphere|icosa|octa/.test(kind)) {
    const p = proj(n.x, n.y, n.z); if (!p) return;
    const r = Math.max(2, (0.55 * Math.max(sx,sy,sz) / p.z) * p.f);
    const g = ctx.createRadialGradient(p.sx - r*0.35, p.sy - r*0.35, r*0.15, p.sx, p.sy, r);
    g.addColorStop(0, shade(n.color, 1.45)); g.addColorStop(1, shade(n.color, 0.55));
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.sx, p.sy, r, 0, Math.PI*2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.25)'; ctx.stroke();
    return;
  }
  // player/corpo sem mesh conhecida usa caixa vertical; demais usam o tamanho real da geometria
  const isPlayer = n.tag === 'player';
  const ms = n.meshSize || {};
  const hw = isPlayer ? 0.35 * sx : ((ms.x || 1.1) * sx) / 2, hh = isPlayer ? 0.9 * sy : ((ms.y || 1.1) * sy) / 2, hd = isPlayer ? 0.35 * sz : ((ms.z || 1.1) * sz) / 2;
  if (!drawBox(n, hw, hh, hd)) {
    const p = proj(n.x, n.y, n.z); if (!p) return;
    const sw = (hw*2/p.z)*p.f, sh = (hh*2/p.z)*p.f;
    ctx.fillStyle = shade(n.color, 1); ctx.fillRect(p.sx-sw/2, p.sy-sh/2, sw, sh);
  }
}
let last = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - last)/1000); last = now;
  if (playerNode) {
    const fx = -Math.sin(yaw), fz = -Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw);
    let mx = 0, mz = 0;
    if (keys.KeyW || keys.ArrowUp) { mx += fx; mz += fz; }
    if (keys.KeyS || keys.ArrowDown) { mx -= fx; mz -= fz; }
    if (keys.KeyD || keys.ArrowRight) { mx += rx; mz += rz; }
    if (keys.KeyA || keys.ArrowLeft) { mx -= rx; mz -= rz; }
    const l = Math.hypot(mx, mz);
    if (l > 0) { playerNode.x += (mx/l)*6*dt; playerNode.z += (mz/l)*6*dt; target.x = playerNode.x; target.z = playerNode.z; }
  }
  const sky = ctx.createLinearGradient(0,0,0,H); sky.addColorStop(0,'#050914'); sky.addColorStop(0.55,'#0d1526'); sky.addColorStop(1,'#16233d');
  ctx.fillStyle = sky; ctx.fillRect(0,0,W,H);
  ctx.strokeStyle = 'rgba(56,189,248,0.14)'; ctx.lineWidth = 1;
  for (let i = -24; i <= 24; i += 3) {
    let a = proj(i, 0, -24), b = proj(i, 0, 24);
    if (a && b) { ctx.beginPath(); ctx.moveTo(a.sx,a.sy); ctx.lineTo(b.sx,b.sy); ctx.stroke(); }
    a = proj(-24, 0, i); b = proj(24, 0, i);
    if (a && b) { ctx.beginPath(); ctx.moveTo(a.sx,a.sy); ctx.lineTo(b.sx,b.sy); ctx.stroke(); }
  }
  const sorted = [...nodes].sort((a,b) => (Math.hypot(b.x-target.x,b.z-target.z) - Math.hypot(a.x-target.x,a.z-target.z)));
  for (const n of sorted) drawNode(n);
  ctx.fillStyle = 'rgba(226,232,240,.85)'; ctx.font = '12px sans-serif'; ctx.textAlign = 'left';
  ctx.fillText(DATA.title + ' — ' + nodes.length + ' objetos', 12, 20);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
<\/script>
</body>
</html>`;
}

export function buildStandaloneHTML({ title = "Meu Jogo LLF", mode = "2d", scene = null, uiHTML = "", graph = null, customSounds = {}, weaponSprites = {}, uiWidgets = [] }) {
  let nodes = extractExportableNodes(scene);
  const graphTypes = Array.isArray(graph?.nodes) ? graph.nodes.map((n) => n.type || "") : [];
  const isFps3D = /FPS|Arena/i.test(title)
    || nodes.some((n) => /AlvoRobo|Cobertura_|CaixaMunicao|KitMedico|JogadorFPS/i.test(n.name || ""))
    || graphTypes.includes("fps.moveAndLook");
  if (isFps3D) {
    return buildFpsStandaloneHTML({ title, nodes, weaponSprites, uiWidgets });
  }
  if (mode === "3d") {
    return buildGeneric3DHTML({ title, nodes });
  }
  // Sem nodes reais na cena: aí sim usa fase de exemplo. NUNCA substitui o nível do usuário!
  if (!nodes.length) {
    nodes = buildFallbackLevel();
  }
  const graphSummary = graph ? {
    variables: graph.variables || {},
    nodeCount: Array.isArray(graph.nodes) ? graph.nodes.length : 0,
    edgeCount: Array.isArray(graph.edges) ? graph.edges.length : 0
  } : { variables: {}, nodeCount: 0, edgeCount: 0 };
  const payload = JSON.stringify({ title, mode, nodes, graph: graphSummary, customSounds });
  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="UTF-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1"/>
<title>${title.replace(/</g, "&lt;")} \u2014 LLF Game Engine</title>
<style>
  *{box-sizing:border-box;margin:0;padding:0}
  body{background:#090d1a;color:#e2e8f0;font-family:system-ui,-apple-system,sans-serif;display:flex;flex-direction:column;height:100vh;overflow:hidden}
  header{height:44px;background:#0f172a;border-bottom:1px solid #1e293b;display:flex;align-items:center;justify-content:space-between;padding:0 16px}
  .brand{display:flex;align-items:center;gap:8px;font-weight:700;font-size:14px}
  .hud{font-size:13px;color:#38bdf8;font-weight:600}
  main{flex:1;position:relative;display:flex;align-items:center;justify-content:center;background:#060913}
  canvas{max-width:100%;max-height:100%;border:1px solid #1e293b;border-radius:10px;background:#0b1120;box-shadow:0 20px 60px rgba(0,0,0,.6)}
  .ui-ov{position:absolute;inset:0;pointer-events:none}
  .ui-ov>*{pointer-events:auto}
  .end-btn{position:absolute;display:none;padding:11px 26px;border:none;border-radius:10px;background:linear-gradient(135deg,#10b981,#059669);color:#fff;font-weight:800;font-size:15px;cursor:pointer;top:60%;box-shadow:0 10px 28px rgba(0,0,0,.5)}
  footer{padding:6px 14px;background:#0f172a;border-top:1px solid #1e293b;font-size:11px;color:#94a3b8;display:flex;justify-content:space-between}
</style>
</head>
<body>
<header>
  <div class="brand">
    <svg viewBox="0 0 36 36" width="22" height="22" fill="none"><polygon points="18,2 32,10 32,26 18,34 4,26 4,10" fill="#1e1b4b" stroke="#6366f1" stroke-width="2.5"/><path d="M10.5 11.5v13h5.5M16.5 11.5v13h4.5M22.5 24.5v-13h5M22.5 17.5h4" stroke="#38bdf8" stroke-width="2.6" stroke-linecap="round"/></svg>
    <span>${title.replace(/</g, "&lt;")}</span>
  </div>
  <div class="hud" id="hud">Pontos: 0 \u2022 Vidas: 3</div>
</header>
<main>
  <canvas id="game" width="960" height="540"></canvas>
  <button class="end-btn" id="btn-retry">Jogar Novamente</button>
  <div class="ui-ov">${uiHTML || ""}</div>
</main>
<footer><span>Controles: A/D ou Setas = Mover \u2022 Espa\xE7o = Pular \u2022 R = Reiniciar</span><span>Exportado por LLF Game Engine (${graphSummary.nodeCount} nodes)</span></footer>
<script>
const GAME = ${payload};
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const hud = document.getElementById('hud');
const btnRetry = document.getElementById('btn-retry');
const keys = {};
let score = 0, hp = 3, estado = 'jogando', camX = 0, entities = [], player = null, spawnX = 60, spawnY = 260, invuln = 0;

const audioCtx = typeof AudioContext !== 'undefined' ? new AudioContext() : null;
function beep(freq, dur, wave='square'){
  if(!audioCtx) return;
  if(audioCtx.state==='suspended') audioCtx.resume().catch(()=>{});
  const o=audioCtx.createOscillator(), g=audioCtx.createGain();
  o.type=wave; o.frequency.value=freq; g.gain.value=0.08;
  o.connect(g); g.connect(audioCtx.destination);
  o.start(); o.stop(audioCtx.currentTime+dur);
}

function resetGame(){
  entities = GAME.nodes.map(n => Object.assign({}, n, { vx:0, vy:0, grounded:false, collected:false, visible:true, startX:n.x, dir:1 }));
  entities.forEach(n => { if (n.spriteDataUrl) { n._img = new Image(); n._img.src = n.spriteDataUrl; } if (Array.isArray(n.spriteFrames) && n.spriteFrames.length) { n._frames = n.spriteFrames.map(u => { const im = new Image(); im.src = u; return im; }); } });
  const firstPlat = entities.find(n => n.tag === 'platform');
  player = entities.find(n => n.tag === 'player');
  if(!player){
    player = { name:'Player', x:(firstPlat?firstPlat.x+40:60), y:(firstPlat?firstPlat.y-50:260), w:30, h:38, vx:0, vy:0, color:'#38bdf8', tag:'player', grounded:false, visible:true };
    entities.push(player);
  }
  spawnX = player.x;
  spawnY = Math.min(player.y, firstPlat ? firstPlat.y - player.h - 10 : 260);
  player.y = spawnY;
  player.vx = 0; player.vy = 0;
  score = 0; hp = Number(GAME.graph?.variables?.hp ?? 3) || 3; invuln = 0;
  estado = 'jogando'; camX = 0;
  btnRetry.style.display = 'none';
}

window.addEventListener('keydown', e=>{
  keys[e.code]=true;
  if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code)) e.preventDefault();
  if(e.code==='KeyR' || (estado!=='jogando' && e.code==='Enter')) resetGame();
});
window.addEventListener('keyup', e=>{ keys[e.code]=false; });
btnRetry.onclick = resetGame;

resetGame();

let last = performance.now();
function loop(now){
  const dt = Math.min(0.04, (now-last)/1000); last = now;
  if(invuln > 0) invuln -= dt;
  if(estado === 'jogando'){
    const speed = Number(GAME.graph?.variables?.speed ?? 260) || 260;
    const jumpPow = Number(GAME.graph?.variables?.jumpPower ?? 530) || 530;
    const dir = (keys.ArrowRight||keys.KeyD?1:0) - (keys.ArrowLeft||keys.KeyA?1:0);
    player.vx = dir * speed;
    player.x = Math.max(8, player.x + player.vx * dt);
    if((keys.Space||keys.ArrowUp||keys.KeyW) && player.grounded){ player.vy = -jumpPow; player.grounded = false; beep(320, 0.12); }
    player.vy += 1180 * dt;
    player.y += player.vy * dt;
    player.grounded = false;

    for(const n of entities){
      if(!n.visible || n === player) continue;
      if(n.tag === 'platform'){
        if(player.x < n.x+n.w && player.x+player.w > n.x && player.y+player.h >= n.y && player.y+player.h-player.vy*dt <= n.y+22 && player.vy>=0){
          player.y = n.y - player.h; player.vy = 0; player.grounded = true;
        }
      } else if(n.tag === 'coin' && !n.collected){
        if(player.x < n.x+n.w && player.x+player.w > n.x && player.y < n.y+n.h && player.y+player.h > n.y){
          n.collected = true; n.visible = false; score += 10; beep(880, 0.14, 'sine');
        }
      } else if(n.tag === 'enemy'){
        n.x += n.dir * 80 * dt;
        if(n.x > n.startX + 90) n.dir = -1;
        if(n.x < n.startX - 90) n.dir = 1;
        if(invuln <= 0 && player.x < n.x+n.w && player.x+player.w > n.x && player.y < n.y+n.h && player.y+player.h > n.y){
          hp -= 1; invuln = 1.0; player.vy = -340; player.x = Math.max(12, player.x - 36); beep(160, 0.2);
          if(hp <= 0) estado = 'gameover';
        }
      } else if(n.tag === 'goal'){
        if(player.x < n.x+n.w && player.x+player.w > n.x && player.y < n.y+n.h && player.y+player.h > n.y){
          score += 100; estado = 'vitoria'; beep(523, 0.35, 'triangle');
        }
      }
    }
    if(player.y > 680){
      hp -= 1; player.x = spawnX; player.y = spawnY; player.vy = 0; invuln = 0.8;
      if(hp<=0) estado='gameover';
    }
    camX += (Math.max(0, player.x - 280) - camX) * 0.12;
  }
  hud.textContent = 'Pontos: ' + score + ' \u2022 Vidas: ' + hp + (estado==='jogando'?'':' \u2022 ' + estado.toUpperCase());

  ctx.fillStyle = '#090d1f'; ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.save(); ctx.translate(-camX, 0);
  for(const n of entities){
    if(!n.visible) continue;
    if(n.tag === 'platform'){ ctx.fillStyle='#1e293b'; ctx.fillRect(n.x,n.y,n.w,n.h); ctx.fillStyle=n.color; ctx.fillRect(n.x,n.y,n.w,5); }
    else if(n.tag === 'coin'){ ctx.beginPath(); ctx.arc(n.x+n.w/2,n.y+n.h/2,n.w/2,0,Math.PI*2); ctx.fillStyle='#facc15'; ctx.fill(); }
    else if(n.tag === 'goal'){ ctx.strokeStyle='#34d399'; ctx.lineWidth=3; ctx.strokeRect(n.x,n.y,n.w,n.h); ctx.fillStyle='rgba(52,211,153,.25)'; ctx.fillRect(n.x,n.y,n.w,n.h); ctx.fillStyle='#34d399'; ctx.font='bold 11px sans-serif'; ctx.fillText('META', n.x+8, n.y+n.h/2+4); }
    else if(n.tag === 'enemy'){ ctx.fillStyle=n.color; ctx.fillRect(n.x,n.y,n.w,n.h); ctx.fillStyle='#fff'; ctx.fillRect(n.x+6,n.y+8,5,5); ctx.fillRect(n.x+19,n.y+8,5,5); }
    else if(n.tag==='background'){ const bimg=(n._frames&&n._frames.length)?n._frames[Math.floor(performance.now()/1000*(n.spriteFps||6))%n._frames.length]:n._img; if(bimg && bimg.complete && bimg.naturalWidth>0){ ctx.imageSmoothingEnabled=false; ctx.drawImage(bimg,n.x,n.y,n.w,n.h); ctx.imageSmoothingEnabled=true; } else { ctx.fillStyle=n.color||'#0b1120'; ctx.fillRect(n.x,n.y,n.w,n.h); } }
    else if(n._frames && n._frames.length){ const fimg=n._frames[Math.floor(performance.now()/1000*(n.spriteFps||6))%n._frames.length]; if(fimg && fimg.complete && fimg.naturalWidth>0){ ctx.imageSmoothingEnabled=false; ctx.drawImage(fimg,n.x,n.y,n.w,n.h); ctx.imageSmoothingEnabled=true; } else { ctx.fillStyle=n.color; ctx.fillRect(n.x,n.y,n.w,n.h); } }
    else if(n._img && n._img.complete && n._img.naturalWidth>0){ ctx.imageSmoothingEnabled=false; ctx.drawImage(n._img,n.x,n.y,n.w,n.h); ctx.imageSmoothingEnabled=true; }
    else { if(invuln>0 && Math.floor(invuln*12)%2===0) ctx.globalAlpha=0.5; ctx.fillStyle=n.color; ctx.fillRect(n.x,n.y,n.w,n.h); ctx.globalAlpha=1; }
  }
  ctx.restore();
  if(estado !== 'jogando'){
    ctx.fillStyle='rgba(2,6,23,.72)'; ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.fillStyle=estado==='vitoria'?'#34d399':'#f87171'; ctx.font='bold 38px sans-serif'; ctx.textAlign='center';
    ctx.fillText(estado==='vitoria'?'VIT\xD3RIA!':'GAME OVER', canvas.width/2, canvas.height/2 - 12);
    ctx.fillStyle='#e2e8f0'; ctx.font='15px sans-serif';
    ctx.fillText('Pontua\xE7\xE3o final: ' + score, canvas.width/2, canvas.height/2 + 20);
    ctx.textAlign='left';
    btnRetry.style.display = 'inline-block';
  }
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
<\/script>
</body>
</html>`;
}
export function downloadStandaloneHTML(opts) {
  const html = buildStandaloneHTML(opts);
  const blob = new Blob([html], { type: "text/html;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  const slug = String(opts.title || "llf-game").toLowerCase().replace(/[^a-z0-9]+/g, "-");
  a.download = `${slug}.html`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1500);
  return html;
}
