// file: engine/public/play.entry.js
// Entry point para gerar play.bundle.js (1 único arquivo JS para o player no InfinityFree!).
// Cada tipo de jogo roda com o SEU renderer correto:
// - builtin void_runner / mode 3d  -> Void Runner 3D real (WebGL)
// - builtin pixel_dash / mode 2d   -> Pixel Dash 2D real (engine loop + Renderer2D)
// - builtin node_jumper / nodes    -> Node Jumper 2D (manual RAF)
// - jogo salvo com sceneSnapshot   -> reconstruído fielmente do snapshot (2D, 3D genérico ou FPS)
import { Engine } from '../core/Engine.js';
import { Renderer3D } from '../render/Renderer3D.js';
import { Renderer2D } from '../render/Renderer2D.js';
import { buildEngineAPI } from '../systems/CatalogAPI.js';
import { VisualGraph } from '../scripting/VisualGraph.js';
import { startNodeJumperGame } from '../scripting/NodeGames.js';
import { startPixelDash2D, create2DNode } from '../games/test2d/index.js';
import { renderPixelDash } from '../games/test2d/scene.js';
import { startVoidRunner3D } from '../games/test3d/index.js';
import { startFpsArenaGame } from '../games/fps_arena/index.js';
import { Scene } from '../scene/Scene.js';
import { Node } from '../scene/Node.js';
import { PrimitiveFactory } from '../geometry/PrimitiveFactory.js';
import { Material } from '../render/MaterialLib.js';
import { EXAMPLE_CARD_GAME_CODE } from '../ui/components/AIPanel.js';

(async () => {
  const slug = new URLSearchParams(location.search).get('id') || 'node-jumper-2d';
  const canvas = document.getElementById('stage');
  const customUI = document.getElementById('custom-ui');
  const ctx = canvas.getContext('2d');
  const d = (gameData) => gameData || {};

  document.getElementById('btn-copy').onclick = () => {
    navigator.clipboard?.writeText(location.href).catch(() => {});
    document.getElementById('btn-copy').textContent = 'Copiado!';
    setTimeout(() => { document.getElementById('btn-copy').textContent = 'Copiar Link'; }, 1500);
  };

  let game = null;
  try {
    const res = await fetch('api.php?action=play&id=' + encodeURIComponent(slug));
    const json = await res.json();
    game = json.game || null;
  } catch (err) {
    hud.textContent = 'Erro ao carregar jogo: ' + err.message;
  }

  document.getElementById('g-title').textContent = game?.title || 'LLF Game';
  document.getElementById('g-meta').textContent = `${game?.owner_name || 'LLF'} • ${game?.plays || 1} plays • A/D ou Setas = Mover • Espaço = Pular`;

  const engine = Engine.create({ mode: '2d', fixedStepHz: 60 });
  const api = buildEngineAPI(engine);
  const hud = document.getElementById('hud');
  const onHUD = (h) => { hud.textContent = typeof h === 'string' ? h : `Pontos: ${h.score ?? 0} • Vidas: ${h.hp ?? 3}`; };
  const data = d(game?.data);
  const fail = (err) => { hud.textContent = 'Erro ao carregar: ' + (err?.message || err); console.error(err); };

  // Canvas WebGL novo (o #stage já pegou contexto 2d acima; WebGL exige canvas próprio!)
  function make3DCanvas(withOverlay = false) {
    const wrapEl = document.createElement('div');
    wrapEl.style.cssText = 'position:relative;width:960px;max-width:100%;margin:0 auto;';
    const c3 = document.createElement('canvas');
    c3.id = 'stage-3d';
    c3.width = 960; c3.height = 500;
    c3.style.cssText = 'width:100%;height:auto;display:block;border-radius:10px;background:#0b1120;';
    wrapEl.appendChild(c3);
    let overlay = null;
    if (withOverlay) {
      overlay = document.createElement('canvas');
      overlay.width = 960; overlay.height = 500;
      overlay.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;';
      wrapEl.appendChild(overlay);
    }
    canvas.style.display = 'none';
    canvas.parentNode?.insertBefore(wrapEl, canvas.nextSibling);
    return { canvas3d: c3, overlay };
  }

  function startVoid3D() {
    const { canvas3d } = make3DCanvas(false);
    engine.registerSystem('renderer3d', new Renderer3D(canvas3d), 10);
    engine.mode = '3d';
    engine.playing = true;
    startVoidRunner3D(engine, api, onHUD);
    engine.start();
  }

  function restoreSnapshotOntoScene(scene, snap) {
    if (!scene || !snap?.nodes) return;
    const byName = new Map();
    scene.traverse ? scene.traverse((n) => { if (n?.name) byName.set(n.name, n); }) : null;
    for (const s of snap.nodes) {
      const n = byName.get(s.name);
      if (!n) continue;
      n.position?.set?.(Number(s.px || 0), Number(s.py || 0), Number(s.pz || 0));
      n.rotation?.set?.(Number(s.rx || 0), Number(s.ry || 0), Number(s.rz || 0));
      n.scale?.set?.(Number(s.sx ?? 1), Number(s.sy ?? 1), Number(s.sz ?? 1));
      if (s.visible === false) n.visible = false;
      if (s.size2d && n.size2d) n.size2d = { w: Number(s.size2d.w), h: Number(s.size2d.h) };
      if (n.transform) n.transform.dirty = true;
    }
  }

  function startSavedFps() {
    const { canvas3d, overlay } = make3DCanvas(true);
    engine.registerSystem('renderer3d', new Renderer3D(canvas3d), 10);
    engine.mode = '3d';
    engine.playing = true;
    const graph = new VisualGraph();
    if (Array.isArray(data.visualGraph?.nodes)) {
      graph.variables = { ...(data.visualGraph.variables || {}) };
      graph.nodes = JSON.parse(JSON.stringify(data.visualGraph.nodes));
      graph.edges = JSON.parse(JSON.stringify(data.visualGraph.edges || []));
    }
    const fps = startFpsArenaGame(engine, api, graph, {
      onHUD: (h) => onHUD(h),
      onLog: (m) => console.log('[FPS]', m),
      onVars: () => {},
      onSyncUI: () => {}
    }, false);
    engine.scenes.add('fps_arena', fps.scene);
    engine.scenes.setActive('fps_arena');
    restoreSnapshotOntoScene(fps.scene, data.sceneSnapshot);
    engine.onUpdate((dt) => fps.update(dt));
    engine.start();
    const octx = overlay.getContext('2d');
    const loopOverlay = () => { octx.clearRect(0, 0, overlay.width, overlay.height); fps.renderOverlay2D?.(octx, overlay.width, overlay.height); requestAnimationFrame(loopOverlay); };
    requestAnimationFrame(loopOverlay);
  }

  function startSaved3DGeneric() {
    const { canvas3d } = make3DCanvas(false);
    engine.registerSystem('renderer3d', new Renderer3D(canvas3d), 10);
    engine.mode = '3d';
    const scene = new Scene(game.title || 'Jogo 3D');
    let playerNode = null;
    for (const s of data.sceneSnapshot.nodes) {
      if (/Light|Camera/i.test(s.type || '')) continue;
      const n = new Node(s.type || 'Mesh', s.name);
      const mk = String(s.meshKind || 'box').toLowerCase();
      const ms = s.meshSize || { x: 1, y: 1, z: 1 };
      try {
        n.mesh = mk === 'sphere' ? PrimitiveFactory.sphere(Math.max(0.2, (ms.x || 1) / 2))
          : mk === 'cylinder' ? PrimitiveFactory.cylinder(Math.max(0.2, (ms.x || 1) / 2), Math.max(0.2, (ms.x || 1) / 2), ms.y || 1)
          : mk === 'cone' ? PrimitiveFactory.cone(Math.max(0.2, (ms.x || 1) / 2), ms.y || 1)
          : PrimitiveFactory.box(ms.x || 1, ms.y || 1, ms.z || 1);
      } catch { n.mesh = PrimitiveFactory.box(1, 1, 1); }
      n.material = Material.standard({ color: s.color || '#38bdf8', roughness: 0.45, metallic: 0.25 });
      n.color = s.color || '#38bdf8';
      n.tag = s.tag || '';
      n.position.set(Number(s.px || 0), Number(s.py || 0), Number(s.pz || 0));
      n.rotation.set(Number(s.rx || 0), Number(s.ry || 0), Number(s.rz || 0));
      n.scale.set(Number(s.sx ?? 1), Number(s.sy ?? 1), Number(s.sz ?? 1));
      n.visible = s.visible !== false;
      scene.add(n);
      if (!playerNode && (s.tag === 'player' || /Player|Jogador/i.test(s.name || ''))) playerNode = n;
    }
    const cam = scene.activeCamera;
    const target = playerNode ? { x: playerNode.position.x, y: playerNode.position.y, z: playerNode.position.z } : { x: 0, y: 1, z: 0 };
    let yaw = 0.6, pitch = 0.52, dist = 16, dragging = false, lx = 0, ly = 0;
    cam.orbit(target, dist, yaw, pitch);
    canvas3d.addEventListener('mousedown', (e) => { dragging = true; lx = e.clientX; ly = e.clientY; });
    window.addEventListener('mouseup', () => { dragging = false; });
    window.addEventListener('mousemove', (e) => {
      if (!dragging) return;
      yaw -= (e.clientX - lx) * 0.007;
      pitch = Math.max(0.08, Math.min(1.35, pitch + (e.clientY - ly) * 0.006));
      lx = e.clientX; ly = e.clientY;
    });
    canvas3d.addEventListener('wheel', (e) => { e.preventDefault(); dist = Math.max(4, Math.min(60, dist * (e.deltaY > 0 ? 1.12 : 0.89))); }, { passive: false });
    const keys = {};
    window.addEventListener('keydown', (e) => { keys[e.code] = true; });
    window.addEventListener('keyup', (e) => { keys[e.code] = false; });
    engine.onUpdate((dt) => {
      const step = Math.min(dt || 0.016, 0.05);
      if (playerNode) {
        const fx = -Math.sin(yaw), fz = -Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw);
        let mx = 0, mz = 0;
        if (keys.KeyW || keys.ArrowUp) { mx += fx; mz += fz; }
        if (keys.KeyS || keys.ArrowDown) { mx -= fx; mz -= fz; }
        if (keys.KeyD || keys.ArrowRight) { mx += rx; mz += rz; }
        if (keys.KeyA || keys.ArrowLeft) { mx -= rx; mz -= rz; }
        const l = Math.hypot(mx, mz);
        if (l > 0) { playerNode.position.x += (mx / l) * 6 * step; playerNode.position.z += (mz / l) * 6 * step; playerNode.transform.dirty = true; }
        target.x = playerNode.position.x; target.y = playerNode.position.y; target.z = playerNode.position.z;
      }
      cam.orbit(target, dist, yaw, pitch);
    });
    engine.scenes.add('saved3d', scene);
    engine.scenes.setActive('saved3d');
    engine.playing = true;
    engine.start();
  }

  function startSaved2D() {
    const scene = new Scene(game.title || 'Jogo 2D');
    const nodes = [];
    const inferTag = (s) => {
      if (s.tag) return String(s.tag).toLowerCase();
      const t = String(s.type || '').toLowerCase();
      if (t.includes('background')) return 'background';
      if (t.includes('sprite')) return 'sprite';
      if (t.includes('platform')) return 'platform';
      if (t.includes('collectible') || t.includes('coin')) return 'coin';
      if (t.includes('enemy')) return 'enemy';
      if (t.includes('goal')) return 'goal';
      if (t.includes('player')) return 'player';
      return 'platform';
    };
    for (const s of data.sceneSnapshot.nodes) {
      if (!s.size2d || s.visible === false) continue;
      const n = create2DNode(s.type || 'Platform', s.name, s.px, s.py, s.size2d.w, s.size2d.h, {
        color: s.color || '#38bdf8', zIndex: s.zIndex ?? 2, layer: s.layer ?? 1, tag: inferTag(s)
      });
      n.rotation.set(s.rx || 0, s.ry || 0, s.rz || 0);
      if (s.spriteDataUrl) { n.userData = { ...n.userData, spriteDataUrl: s.spriteDataUrl }; n._spriteImg = new Image(); n._spriteImg.src = s.spriteDataUrl; }
      if (Array.isArray(s.spriteFrames) && s.spriteFrames.length) {
        n.userData = { ...n.userData, spriteFrames: [...s.spriteFrames], spriteFps: Number(s.spriteFps) || 6 };
        n._spriteImgs = s.spriteFrames.map((u) => { const im = new Image(); im.src = u; return im; });
      }
      if (s.moving) n.userData = { ...n.userData, moving: true, baseX: s.baseX ?? s.px, baseY: s.baseY ?? s.py, range: s.range ?? 80, speed: s.speed ?? 1.5 };
      n.userData.startX = s.px; n.userData.dir = 1; n.userData.collected = false;
      scene.add(n); nodes.push(n);
    }
    const player = nodes.find((n) => n.tag === 'player') || nodes[0];
    if (!player) throw new Error('Cena salva sem jogador.');
    const spawnX = player.position.x, spawnY = player.position.y;
    const keys = {};
    window.addEventListener('keydown', (e) => { keys[e.code] = true; if (['Space', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault(); });
    window.addEventListener('keyup', (e) => { keys[e.code] = false; });
    let vy = 0, grounded = false, score = 0, hp = 3, camX = 0, elapsed = 0, invuln = 0, state = 'playing';
    let lastFrame = performance.now();
    function frame(now) {
      const dt = Math.min(0.04, Math.max(0.001, (now - lastFrame) / 1000)); lastFrame = now;
      elapsed += dt;
      if (invuln > 0) invuln -= dt;
      if (state === 'playing') {
        const dir = (keys.ArrowRight || keys.KeyD ? 1 : 0) - (keys.ArrowLeft || keys.KeyA ? 1 : 0);
        player.position.x = Math.max(8, player.position.x + dir * 260 * dt);
        if ((keys.Space || keys.ArrowUp || keys.KeyW) && grounded) { vy = -530; grounded = false; }
        vy += 1180 * dt;
        player.position.y += vy * dt;
        grounded = false;
        for (const n of nodes) {
          if (n === player || !n.visible) continue;
          if (n.userData.moving) {
            n.position.x = (n.userData.baseX ?? n.position.x) + Math.sin(elapsed * (n.userData.speed || 1.5)) * (n.userData.range || 80);
          }
          const overlapX = player.position.x < n.position.x + n.size2d.w && player.position.x + player.size2d.w > n.position.x;
          if (n.tag === 'platform' && overlapX && vy >= 0) {
            const feet = player.position.y + player.size2d.h;
            if (feet >= n.position.y && feet - vy * dt <= n.position.y + 24) { player.position.y = n.position.y - player.size2d.h; vy = 0; grounded = true; }
          } else if (n.tag === 'coin' && !n.userData.collected && overlapX && player.position.y < n.position.y + n.size2d.h && player.position.y + player.size2d.h > n.position.y) {
            n.userData.collected = true; n.visible = false; score += 100;
          } else if (n.tag === 'enemy' && overlapX && player.position.y < n.position.y + n.size2d.h && player.position.y + player.size2d.h > n.position.y) {
            if (invuln <= 0) { hp -= 1; invuln = 1; vy = -340; player.position.x = Math.max(12, player.position.x - 36); if (hp <= 0) state = 'gameover'; }
          } else if (n.tag === 'goal' && overlapX && player.position.y < n.position.y + n.size2d.h && player.position.y + player.size2d.h > n.position.y) {
            score += 500; state = 'vitoria';
          }
          if (n.tag === 'enemy') {
            n.position.x += (n.userData.dir || 1) * 85 * dt;
            if (n.position.x > (n.userData.startX || n.position.x) + 90) n.userData.dir = -1;
            if (n.position.x < (n.userData.startX || n.position.x) - 90) n.userData.dir = 1;
          }
        }
        if (player.position.y > 700) { hp -= 1; player.position.x = spawnX; player.position.y = spawnY; vy = 0; invuln = 0.8; if (hp <= 0) state = 'gameover'; }
        camX += (Math.max(0, player.position.x - 280) - camX) * 0.12;
      }
      onHUD({ score, hp, time: elapsed });
      // Render manual fiel ao snapshot (plataformas/moedas/inimigos/meta como no editor)
      ctx.fillStyle = '#090d1f'; ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.save(); ctx.translate(-camX, 0);
      for (const n of nodes) {
        if (!n.visible) continue;
        const { x, y } = n.position, w = n.size2d.w, h = n.size2d.h;
        const sprFrameImg = (n._spriteImgs && n._spriteImgs.length) ? n._spriteImgs[Math.floor(performance.now() / 1000 * (Number(n.userData?.spriteFps) || 6)) % n._spriteImgs.length] : n._spriteImg;
        if (n.tag === 'background') { if (sprFrameImg && sprFrameImg.complete && sprFrameImg.naturalWidth > 0) { ctx.imageSmoothingEnabled = false; ctx.drawImage(sprFrameImg, x, y, w, h); ctx.imageSmoothingEnabled = true; } else { ctx.fillStyle = n.color || '#111a2e'; ctx.fillRect(x, y, w, h); } }
        else if (sprFrameImg && sprFrameImg.complete && sprFrameImg.naturalWidth > 0) { ctx.imageSmoothingEnabled = false; ctx.drawImage(sprFrameImg, x, y, w, h); ctx.imageSmoothingEnabled = true; }
        else if (n.tag === 'platform') { ctx.fillStyle = '#1e293b'; ctx.fillRect(x, y, w, h); ctx.fillStyle = n.color || '#22c55e'; ctx.fillRect(x, y, w, 5); }
        else if (n.tag === 'coin') { ctx.fillStyle = '#facc15'; ctx.beginPath(); ctx.arc(x + w / 2, y + h / 2, w / 2, 0, Math.PI * 2); ctx.fill(); }
        else if (n.tag === 'enemy') { ctx.fillStyle = n.color || '#ef4444'; ctx.fillRect(x, y, w, h); ctx.fillStyle = '#fff'; ctx.fillRect(x + 6, y + 8, 5, 5); ctx.fillRect(x + w - 11, y + 8, 5, 5); }
        else if (n.tag === 'goal') { ctx.strokeStyle = '#34d399'; ctx.lineWidth = 3; ctx.strokeRect(x, y, w, h); ctx.fillStyle = '#34d399'; ctx.font = 'bold 11px sans-serif'; ctx.fillText('META', x + 6, y + h / 2 + 4); }
        else { if (invuln > 0 && Math.floor(invuln * 12) % 2 === 0) ctx.globalAlpha = 0.5; ctx.fillStyle = n.color || '#38bdf8'; ctx.fillRect(x, y, w, h); ctx.globalAlpha = 1; }
      }
      ctx.restore();
      if (state !== 'playing') {
        ctx.fillStyle = 'rgba(2,6,23,.72)'; ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = state === 'vitoria' ? '#34d399' : '#f87171'; ctx.font = 'bold 38px sans-serif'; ctx.textAlign = 'center';
        ctx.fillText(state === 'vitoria' ? 'VITÓRIA!' : 'GAME OVER', canvas.width / 2, canvas.height / 2 - 12);
        ctx.fillStyle = '#e2e8f0'; ctx.font = '15px sans-serif';
        ctx.fillText('Pontuação: ' + score, canvas.width / 2, canvas.height / 2 + 20);
        ctx.textAlign = 'left';
      }
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  function startPixelDashPlay() {
    engine.registerSystem('renderer2d', new Renderer2D(canvas), 11);
    startPixelDash2D(engine, api, onHUD);
    engine.mode = '2d';
    engine.playing = true;
    engine.start();
  }

  if (!game) {
    hud.textContent = 'Jogo não encontrado.';
  } else if (data.customHTML) {
    canvas.style.display = 'none';
    customUI.style.display = 'flex';
    const iframe = document.createElement('iframe');
    iframe.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-forms allow-pointer-lock');
    iframe.style.cssText = 'width:100%;height:100%;border:none;border-radius:10px;background:#070a14;';
    iframe.srcdoc = data.customHTML;
    customUI.appendChild(iframe);
  } else if (data.customCode || data.builtin === 'blackjack' || game.mode === 'custom') {
    customUI.style.display = 'flex';
    const code = data.customCode || EXAMPLE_CARD_GAME_CODE;
    const gCtx = {
      canvas, ctx2d: ctx, uiRoot: customUI, width: canvas.width, height: canvas.height,
      API: api, synth: { playPreset: () => {}, play: () => {} }, setHUD: onHUD, log: console.log
    };
    const fn = new Function('ctx', `${code}\nif (typeof createGame==='function') return createGame(ctx);\nif (typeof startGame==='function') return startGame(ctx);\nreturn null;`);
    const inst = fn(gCtx);
    let last = performance.now();
    function cframe(now) {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      inst?.update?.(dt, gCtx);
      inst?.render?.(ctx, canvas.width, canvas.height);
      requestAnimationFrame(cframe);
    }
    requestAnimationFrame(cframe);
  } else if (Array.isArray(data.sceneSnapshot?.nodes) && data.sceneSnapshot.nodes.length) {
    try {
      const graphHasFps = Array.isArray(data.visualGraph?.nodes) && data.visualGraph.nodes.some((n) => n.type === 'fps.moveAndLook');
      const snapIsFps = graphHasFps || data.sceneSnapshot.nodes.some((n) => /JogadorFPS|AlvoRobo|Cobertura_/i.test(n.name || ''));
      if (snapIsFps) startSavedFps();
      else if (game.mode === '3d' || data.sceneSnapshot.mode === '3d') startSaved3DGeneric();
      else startSaved2D();
    } catch (err) { fail(err); }
  } else if (data.builtin === 'void_runner' || game.mode === '3d') {
    try { startVoid3D(); } catch (err) { fail(err); }
  } else if (data.builtin === 'pixel_dash' || game.mode === '2d') {
    try { startPixelDashPlay(); } catch (err) { fail(err); }
  } else {
    let active;
    const g = new VisualGraph();
    if (Array.isArray(data.visualGraph?.nodes)) {
      g.variables = { ...(data.visualGraph.variables || {}) };
      g.nodes = JSON.parse(JSON.stringify(data.visualGraph.nodes));
      g.edges = JSON.parse(JSON.stringify(data.visualGraph.edges || []));
    }
    active = startNodeJumperGame(engine, api, g, onHUD);
    let last = performance.now();
    function frame(now) {
      const dt = Math.min(0.04, (now - last) / 1000); last = now;
      active.update?.(dt);
      if (active.render2D) active.render2D(ctx, canvas);
      else if (active.scene?.onRender2DFn) active.scene.onRender2DFn(ctx, canvas.width, canvas.height);
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }
})();
