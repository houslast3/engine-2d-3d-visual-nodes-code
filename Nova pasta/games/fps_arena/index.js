// file: engine/games/fps_arena/index.js
// Controlador unificado do projeto oficial "LLF Arena FPS (3D+2D)".
// Conecta cena 3D, camada 2D (arma/mira/radar), sprites do Sprite Editor,
// widgets do UI Builder, grafo 100% Visual Script Nodes e áudio sintetizado.

import { createFpsArenaScene } from './fpsScene3D.js';
import { buildFpsArenaGraph } from './fpsGraph.js';
import { renderFpsOverlay2D } from './fpsOverlay2D.js';
import { createFpsWeaponDataUrls } from './fpsSprites.js';

export { createFpsArenaScene, buildFpsArenaGraph };
export { getDefaultFpsUIWidgets, FPS_PROJECT_ID } from './fpsUI.js';
export { drawFpsWeaponFrame, createFpsWeaponDataUrls } from './fpsSprites.js';

export function startFpsArenaGame(engine, api, graph, callbacks = {}, forceReset = false, existingScene = null) {
  const {
    onHUD = () => {},
    onLog = () => {},
    onVars = () => {},
    onSyncUI = () => {}
  } = callbacks;

  const scene = existingScene || createFpsArenaScene();
  const hasFpsNodes = Array.isArray(graph?.nodes) && graph.nodes.some((n) => n.type === 'fps.moveAndLook');
  if (forceReset || !hasFpsNodes) {
    buildFpsArenaGraph(graph);
  }

  // Sprites 2D da arma (atualizáveis ao vivo pelo Sprite Editor!)
  const defaults = createFpsWeaponDataUrls();
  const weaponIdleImg = new Image();
  const weaponFireImg = new Image();
  if (defaults.idle) weaponIdleImg.src = defaults.idle;
  if (defaults.fire) weaponFireImg.src = defaults.fire;

  const particles = [];
  const spawnImpact = (color = '#facc15', count = 10) => {
    const cv = document.getElementById('viewport-2d');
    const cx = (cv?.width || 800) / 2;
    const cy = (cv?.height || 480) / 2;
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 80 + Math.random() * 200;
      particles.push({
        x: cx, y: cy,
        vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd,
        life: 0.25 + Math.random() * 0.2, maxLife: 0.45,
        size: 3 + Math.random() * 4, color
      });
    }
  };

  // Reseta estado inicial do jogador e inimigos ao iniciar/reiniciar
  const resetEntities = () => {
    const pl = scene.find?.('JogadorFPS');
    if (pl) {
      pl.position.set(0, 1.7, 10);
      pl.userData = { yaw: 0, pitch: 0, vy: 0, grounded: true, recoil: 0, muzzle: 0, bob: 0, hitmarker: 0, dmgFlash: 0 };
    }
    const enemyStarts = [[-11, -12], [0, -13], [11, -12], [-12, 0], [12, 0], [0, -6]];
    (scene.findByTag?.('enemy') || []).forEach((en, i) => {
      en.visible = true;
      en.userData = en.userData || {};
      en.userData.hp = 2;
      en.userData.maxHp = 2;
      en.userData.hitCooldown = 0;
      if (enemyStarts[i]) {
        en.position.set(enemyStarts[i][0], 1.5, enemyStarts[i][1]);
        en.userData.startX = enemyStarts[i][0];
        en.userData.startZ = enemyStarts[i][1];
      }
    });
    (scene.findByTag?.('ammo') || []).forEach((a) => { a.visible = true; });
    (scene.findByTag?.('medkit') || []).forEach((m) => { m.visible = true; });
  };

  const keys = {};
  let draggingLook = false;
  let lastMouseX = 0;
  let lastMouseY = 0;
  let elapsed = 0;

  const buildCtx = (dt = 0.016, keyCode = '') => ({
    scene, engine, api, API: api, dt, keys, key: keyCode,
    onHUD, onSyncUI,
    onImpact: spawnImpact,
    onVariablesChanged: onVars,
    log: (msg, level = 'info') => onLog(msg, level)
  });

  const fireAction = (code) => {
    if (!engine.playing) return;
    graph.executor.execute(graph, 'event.onKeyDown', buildCtx(0.016, code));
    onVars(graph.variables);
    onSyncUI(graph.variables);
  };

  const onKD = (e) => {
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return;
    keys[e.code] = true;
    if (!engine.playing) return;
    if (e.code === 'Space' || e.code === 'KeyR') {
      e.preventDefault();
      fireAction(e.code);
    }
  };
  const onKU = (e) => { keys[e.code] = false; };

  // Mouse na viewport: clique rápido atira; arrastar gira a câmera 1ª pessoa
  let downX = 0, downY = 0;
  const onMD = (e) => {
    if (!engine.playing || e.button !== 0) return;
    if (e.target?.closest?.('button, input, select, .vp-ui-overlay')) return;
    draggingLook = true;
    lastMouseX = downX = e.clientX;
    lastMouseY = downY = e.clientY;
  };
  const onMM = (e) => {
    if (!engine.playing || !draggingLook) return;
    const pl = scene.find?.('JogadorFPS');
    if (!pl) return;
    pl.userData = pl.userData || {};
    const dx = e.clientX - lastMouseX;
    const dy = e.clientY - lastMouseY;
    lastMouseX = e.clientX;
    lastMouseY = e.clientY;
    pl.userData.yaw = (pl.userData.yaw || 0) - dx * 0.0055;
    pl.userData.pitch = Math.max(-0.45, Math.min(0.45, (pl.userData.pitch || 0) - dy * 0.004));
  };
  const onMU = (e) => {
    if (!draggingLook) return;
    draggingLook = false;
    const dist = Math.hypot(e.clientX - downX, e.clientY - downY);
    if (dist < 6 && engine.playing) fireAction('Space');
  };

  const vp = typeof document !== 'undefined' ? (document.querySelector('.vp-wrap') || document.querySelector('#viewport-wrap') || document.querySelector('#play-main')) : null;
  if (typeof window !== 'undefined') {
    window.addEventListener('keydown', onKD);
    window.addEventListener('keyup', onKU);
    window.addEventListener('mousemove', onMM);
    window.addEventListener('mouseup', onMU);
    if (vp) vp.addEventListener('mousedown', onMD);
  }

  resetEntities();
  graph.variables.vida = 100;
  graph.variables.municao = 12;
  graph.variables.municaoMax = 12;
  graph.variables.abates = 0;
  graph.variables.pontos = 0;
  graph.variables.onda = 1;
  graph.variables.estado = 'jogando';
  graph.executor.execute(graph, 'event.onStart', buildCtx(0.016));
  onVars(graph.variables);
  onSyncUI(graph.variables);

  return {
    scene,
    isNodeDriven: true,
    fireAction,
    setWeaponSprites(idleUrl, fireUrl) {
      if (idleUrl) weaponIdleImg.src = idleUrl;
      if (fireUrl) weaponFireImg.src = fireUrl;
    },
    update(dt) {
      const cdt = Math.min(dt || 0.016, 0.05);
      elapsed += cdt;

      // Decaimento de efeitos (recoil, muzzle flash, hitmarker, dano)
      const pl = scene.find?.('JogadorFPS');
      if (pl?.userData) {
        pl.userData.recoil = Math.max(0, (pl.userData.recoil || 0) - cdt * 5.2);
        pl.userData.muzzle = Math.max(0, (pl.userData.muzzle || 0) - cdt * 9);
        pl.userData.hitmarker = Math.max(0, (pl.userData.hitmarker || 0) - cdt * 4.5);
        pl.userData.dmgFlash = Math.max(0, (pl.userData.dmgFlash || 0) - cdt * 2.5);
      }

      // Atualiza partículas 2D
      for (let i = particles.length - 1; i >= 0; i--) {
        const pt = particles[i];
        pt.x += pt.vx * cdt;
        pt.y += pt.vy * cdt;
        pt.life -= cdt;
        if (pt.life <= 0) particles.splice(i, 1);
      }

      if (graph.variables.estado !== 'gameover') {
        graph.executor.execute(graph, 'event.onUpdate', buildCtx(cdt));
      }

      // Se todos os inimigos foram abatidos, inicia próxima onda automaticamente!
      const alive = (scene.findByTag?.('enemy') || []).filter((en) => en.visible);
      if (alive.length === 0 && graph.variables.estado === 'jogando') {
        graph.variables.onda = Number(graph.variables.onda || 1) + 1;
        graph.variables.pontos = Number(graph.variables.pontos || 0) + 250;
        const nextHp = 2 + Math.floor(graph.variables.onda / 2);
        const enemyStarts = [[-11, -12], [0, -13], [11, -12], [-12, 0], [12, 0], [0, -6]];
        (scene.findByTag?.('enemy') || []).forEach((en, i) => {
          en.visible = true;
          en.userData.hp = nextHp;
          en.userData.maxHp = nextHp;
          if (enemyStarts[i]) en.position.set(enemyStarts[i][0], 1.5, enemyStarts[i][1]);
        });
        (scene.findByTag?.('ammo') || []).forEach((a) => { a.visible = true; });
        if (typeof window !== 'undefined' && window.LLFAudioSynth?.playPreset) window.LLFAudioSynth.playPreset('victory');
        onLog(`ONDA ${graph.variables.onda}! +250 pontos bônus!`, 'success');
        onVars(graph.variables);
      }

      onSyncUI(graph.variables);
      onHUD({
        title: 'LLF Arena FPS (3D+2D)',
        score: Number(graph.variables.pontos || 0),
        hp: Number(graph.variables.vida || 0),
        estado: graph.variables.estado || 'jogando',
        dt: cdt
      });
    },
    renderOverlay2D(ctx, w, h) {
      renderFpsOverlay2D(ctx, w, h, {
        scene,
        vars: graph.variables,
        weaponIdleImg,
        weaponFireImg,
        particles,
        isPlaying: !!engine.playing,
        elapsed
      });
    },
    destroy() {
      if (typeof window !== 'undefined') {
        window.removeEventListener('keydown', onKD);
        window.removeEventListener('keyup', onKU);
        window.removeEventListener('mousemove', onMM);
        window.removeEventListener('mouseup', onMU);
        if (vp) vp.removeEventListener('mousedown', onMD);
      }
    }
  };
}
