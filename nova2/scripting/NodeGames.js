// file: engine/scripting/NodeGames.js
// Jogo completo e jogável feito 100% com Visual Script Nodes — "Node Jumper 2D".
// Toda a lógica (movimento, pulo, gravidade, colisões, moedas, inimigo patrulha,
// dano/HP, partículas, som sintetizado, animação, câmera e vitória) está no grafo!

import { Scene } from '../scene/Scene.js';
import { Node } from '../scene/Node.js';
import { Camera } from '../scene/Camera.js';
import { PrimitiveFactory } from '../geometry/PrimitiveFactory.js';
import { Material } from '../render/MaterialLib.js';
import { create2DNode } from '../games/test2d/index.js';

export function buildNodeJumperGraph(graph) {
  graph.nodes = [];
  graph.edges = [];
  graph.variables = {
    pontos: 0,
    vidas: 3,
    fase: 1,
    estado: 'jogando'
  };

  // --- BLOCO 1: INICIALIZAÇÃO (AO INICIAR) ---
  const nStart = graph.addNode('event.onStart', { x: 24, y: 24 });
  const nPts = graph.addNode('var.set', { x: 304, y: 24 }, { name: 'pontos', value: '0' });
  const nHp = graph.addNode('var.set', { x: 584, y: 24 }, { name: 'vidas', value: '3' });
  const nEst = graph.addNode('var.set', { x: 864, y: 24 }, { name: 'estado', value: 'jogando' });
  const nSfxStart = graph.addNode('audio.playPreset', { x: 1144, y: 24 }, { preset: 'powerup' });
  const nLog = graph.addNode('action.log', { x: 1424, y: 24 }, { message: 'Node Jumper 2D iniciado (100% Nodes)!' });
  graph.connect(nStart.id, 'flow', nPts.id, 'flow');
  graph.connect(nPts.id, 'flow', nHp.id, 'flow');
  graph.connect(nHp.id, 'flow', nEst.id, 'flow');
  graph.connect(nEst.id, 'flow', nSfxStart.id, 'flow');
  graph.connect(nSfxStart.id, 'flow', nLog.id, 'flow');

  // --- BLOCO 2: LOOP DO PLAYER (MOVIMENTO + PULO + GRAVIDADE + COLISÃO) ---
  const nUpd = graph.addNode('event.onUpdate', { x: 24, y: 205 });
  const nMove = graph.addNode('physics.inputMove2D', { x: 304, y: 205 }, { node: '@player', speed: 260 });
  const nJump = graph.addNode('physics.jumpInput2D', { x: 584, y: 205 }, { key: 'Space', jumpForce: -530, sfx: 'jump' });
  const nGrav = graph.addNode('physics.gravity2D', { x: 864, y: 205 }, { node: '@player', gravity: 1180 });
  const nColPlat = graph.addNode('physics.collidePlatforms', { x: 1144, y: 205 }, { node: '@player', tag: 'platform' });
  const nAnim = graph.addNode('sprite.autoState', { x: 1424, y: 205 }, { node: '@player', idle: 'idle', run: 'correr', jump: 'pular' });
  graph.connect(nUpd.id, 'flow', nMove.id, 'flow');
  graph.connect(nMove.id, 'flow', nJump.id, 'flow');
  graph.connect(nJump.id, 'flow', nGrav.id, 'flow');
  graph.connect(nGrav.id, 'flow', nColPlat.id, 'flow');
  graph.connect(nColPlat.id, 'flow', nAnim.id, 'flow');

  // --- BLOCO 3: REGRAS DO JOGO (MOEDAS, INIMIGOS, META, QUEDA, CÂMERA, HUD) ---
  const nUpd2 = graph.addNode('event.onUpdate', { x: 24, y: 385 });
  const nPatrol = graph.addNode('ai.patrolRange', { x: 304, y: 385 }, { tag: 'enemy', speed: 95, range: 110 });
  const nCoin = graph.addNode('physics.collectTag', { x: 584, y: 385 }, { tag: 'coin', points: 10, varName: 'pontos', sfx: 'coin', color: '#facc15' });
  const nEnemy = graph.addNode('physics.enemyHit', { x: 864, y: 385 }, { tag: 'enemy', damage: 1, hpVar: 'vidas', knockback: -320, sfx: 'hit' });
  const nFall = graph.addNode('game.checkFallDeath', { x: 1144, y: 385 }, { maxY: 620, hpVar: 'vidas', respawnX: 60, respawnY: 260 });
  const nGoal = graph.addNode('physics.goalTrigger', { x: 1424, y: 385 }, { tag: 'goal', bonus: 100, sfx: 'victory' });
  const nCam = graph.addNode('camera.follow2D', { x: 1315, y: 385 }, { node: '@player', smooth: 0.12, offsetX: -240 });
  const nHud = graph.addNode('hud.syncGame', { x: 1530, y: 385 }, { title: 'Node Jumper 2D (100% Nodes)', scoreVar: 'pontos', hpVar: 'vidas' });

  graph.connect(nUpd2.id, 'flow', nPatrol.id, 'flow');
  graph.connect(nPatrol.id, 'flow', nCoin.id, 'flow');
  graph.connect(nCoin.id, 'flow', nEnemy.id, 'flow');
  graph.connect(nEnemy.id, 'flow', nFall.id, 'flow');
  graph.connect(nFall.id, 'flow', nGoal.id, 'flow');
  graph.connect(nGoal.id, 'flow', nCam.id, 'flow');
  graph.connect(nCam.id, 'flow', nHud.id, 'flow');

  // --- BLOCO 4: ATALHO SYNTH CUSTOM (TECLA E) ---
  const nKeyE = graph.addNode('event.onKeyDown', { x: 24, y: 590 }, { key: 'KeyE' });
  const nSynth = graph.addNode('audio.synth', { x: 304, y: 590 }, { wave: 'sawtooth', freq: 640, slide: -280, duration: 0.22, gain: 0.16 });
  const nPart = graph.addNode('render.spawnParticles', { x: 584, y: 590 }, { x: 180, y: 260, color: '#38bdf8', count: 16 });
  graph.connect(nKeyE.id, 'flow', nSynth.id, 'flow');
  graph.connect(nSynth.id, 'flow', nPart.id, 'flow');

  return graph;
}

export function createNodeJumperScene() {
  const scene = new Scene('Node Jumper 2D');
  scene.backgroundColor = { r: 0.04, g: 0.06, b: 0.12, a: 1 };
  scene.camera2D = { x: 0, y: 80, zoom: 1.0 };
  scene.layers = [
    { id: 0, name: 'Background', visible: true, locked: false, opacity: 1, color: '#64748b' },
    { id: 1, name: 'Plataformas', visible: true, locked: false, opacity: 1, color: '#22c55e' },
    { id: 2, name: 'Gameplay (Nodes)', visible: true, locked: false, opacity: 1, color: '#38bdf8' },
    { id: 3, name: 'Coletáveis / Meta', visible: true, locked: false, opacity: 1, color: '#facc15' },
    { id: 4, name: 'UI / Overlay', visible: true, locked: false, opacity: 1, color: '#a855f7' }
  ];

  const plats = [
    [0, 390, 420, 46, '#22c55e'],
    [470, 340, 170, 26, '#38bdf8'],
    [690, 285, 190, 26, '#a855f7'],
    [930, 330, 220, 26, '#22c55e'],
    [1200, 265, 220, 26, '#f97316'],
    [1470, 330, 260, 40, '#22c55e']
  ];
  plats.forEach(([x, y, w, h, color], i) => {
    const n = create2DNode('Platform', `PlatNode_${i}`, x, y, w, h, { color, tag: 'platform', layer: 1 });
    n.collider = { enabled: true, shape: 'box', shape2d: 'box', isTrigger: false, w, h, offsetX: 0, offsetY: 0 };
    scene.add(n);
  });

  const coins = [
    [190, 330], [240, 330], [510, 285], [565, 285], [750, 230], [810, 230],
    [1010, 275], [1070, 275], [1280, 210], [1340, 210]
  ];
  coins.forEach(([x, y], i) => {
    const n = create2DNode('Collectible', `MoedaNode_${i}`, x, y, 22, 22, { color: '#facc15', tag: 'coin', layer: 3 });
    n.collider = { enabled: true, shape: 'sphere', shape2d: 'circle', isTrigger: true, radius: 11 };
    scene.add(n);
  });

  const enemies = [
    [300, 360], [1030, 300]
  ];
  enemies.forEach(([x, y], i) => {
    const n = create2DNode('Enemy', `InimigoNode_${i}`, x, y, 30, 30, { color: '#ef4444', tag: 'enemy', layer: 2, userData: { startX: x, dir: 1 } });
    n.collider = { enabled: true, shape: 'box', shape2d: 'box', isTrigger: false, w: 30, h: 30 };
    scene.add(n);
  });

  const goal = create2DNode('Goal', 'MetaNodeFinal', 1620, 250, 44, 80, { color: '#34d399', tag: 'goal', layer: 3 });
  goal.collider = { enabled: true, shape: 'box', shape2d: 'box', isTrigger: true, w: 44, h: 80 };
  scene.add(goal);

  const player = create2DNode('Player', 'NodePlayer', 60, 310, 30, 38, {
    color: '#38bdf8', tag: 'player', layer: 2,
    userData: { vx: 0, vy: 0, grounded: false, facing: 1, animState: 'idle', animTime: 0, hp: 3 }
  });
  player.collider = { enabled: true, shape: 'capsule', shape2d: 'box', isTrigger: false, w: 30, h: 38 };
  scene.add(player);

  return scene;
}

/**
 * Inicia o jogo Node Jumper 2D rodando 100% pelo VisualGraph!
 * Alterar qualquer parâmetro de um node no editor afeta o jogo na hora.
 */
export function startNodeJumperGame(engine, api, graph, onHUD = () => {}, onLog = () => {}, onVars = () => {}, forceReset = false) {
  const scene = createNodeJumperScene();
  const particles = [];
  const keys = {};

  // Só carrega o grafo padrão se estiver vazio ou sem o bloco de movimento 2D —
  // PRESERVA todas as edições que o usuário fez no Visual Script!
  const hasNodeJumper = Array.isArray(graph?.nodes) && graph.nodes.some((n) => n.type === 'physics.inputMove2D');
  if (forceReset || !hasNodeJumper) {
    buildNodeJumperGraph(graph);
  }
  if (typeof onVars === 'function') onVars(graph.variables);

  const onKD = (e) => {
    keys[e.code] = true;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault?.();
    graph.executor.execute(graph, 'event.onKeyDown', buildCtx(0.016, e.code));
  };
  const onKU = (e) => { keys[e.code] = false; };
  if (typeof window !== 'undefined') {
    window.addEventListener('keydown', onKD);
    window.addEventListener('keyup', onKU);
  }

  const spawnParticles = (x, y, color = '#facc15', count = 14) => {
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const spd = 60 + Math.random() * 140;
      particles.push({ x, y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd - 60, life: 0.55 + Math.random() * 0.25, color });
    }
  };

  const buildCtx = (dt, key = null) => ({
    engine, api, scene, mode: '2d', dt, key, keys,
    onParticles: spawnParticles,
    onHUD,
    onVariablesChanged: onVars,
    log: (msg, level = 'info') => onLog(msg, level)
  });

  // Garante estado inicial jogando para nunca travar em 'idle' vindo de grafo salvo antigo
  if (!graph.variables) graph.variables = {};
  graph.variables.pontos = 0;
  graph.variables.vidas = 3;
  graph.variables.estado = 'jogando';

  // Executa Bloco 1 (event.onStart)
  graph.executor.execute(graph, 'event.onStart', buildCtx(0.016));
  if (graph.variables.estado !== 'jogando') graph.variables.estado = 'jogando';

  let bgStars = Array.from({ length: 48 }, (_, i) => ({
    x: (i * 197) % 1800,
    y: (i * 89) % 460,
    r: 1 + (i % 2)
  }));

  let running = true;

  return {
    scene,
    mode: '2d',
    isNodeDriven: true,
    update(dt) {
      if (!running) return;
      const cdt = Math.min(dt, 0.04);
      if (graph.variables.estado === 'jogando') {
        graph.executor.execute(graph, 'event.onUpdate', buildCtx(cdt));
      } else {
        onHUD({
          title: 'Node Jumper 2D (100% Nodes)',
          score: Number(graph.variables.pontos || 0),
          hp: Number(graph.variables.vidas ?? 0),
          estado: graph.variables.estado
        });
      }
      for (let i = particles.length - 1; i >= 0; i--) {
        const pt = particles[i];
        pt.x += pt.vx * cdt;
        pt.y += pt.vy * cdt;
        pt.vy += 320 * cdt;
        pt.life -= cdt;
        if (pt.life <= 0) particles.splice(i, 1);
      }
    },
    render2D(ctx, canvas) {
      const w = canvas.width, h = canvas.height;
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#090d1f');
      grad.addColorStop(1, '#111936');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      const cam = scene.camera2D || { x: 0, y: 80, zoom: 1 };
      const zoom = cam.zoom || 1;

      ctx.save();
      ctx.scale(zoom, zoom);
      ctx.translate(-cam.x, -cam.y);

      // Estrelas paralaxe
      ctx.fillStyle = 'rgba(148,163,184,0.45)';
      bgStars.forEach((s) => { ctx.fillRect(s.x, s.y, s.r, s.r); });

      // Grade sutil de fundo
      ctx.strokeStyle = 'rgba(99,102,241,0.08)';
      ctx.lineWidth = 1;
      for (let gx = 0; gx < 1900; gx += 60) {
        ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, 600); ctx.stroke();
      }

      // Renderiza nodes
      for (const n of scene.root.children) {
        if (!n.visible) continue;
        const x = n.position.x, y = n.position.y;
        const nw = n.size2d?.w ?? 30, nh = n.size2d?.h ?? 30;
        if (n.tag === 'platform') {
          ctx.fillStyle = '#1e293b';
          ctx.fillRect(x, y, nw, nh);
          ctx.fillStyle = n.color || '#22c55e';
          ctx.fillRect(x, y, nw, 6);
        } else if (n.tag === 'coin') {
          ctx.beginPath();
          ctx.arc(x + nw / 2, y + nh / 2, nw / 2, 0, Math.PI * 2);
          ctx.fillStyle = '#facc15';
          ctx.fill();
          ctx.strokeStyle = '#fef08a';
          ctx.lineWidth = 2;
          ctx.stroke();
        } else if (n.tag === 'enemy') {
          ctx.fillStyle = n.color || '#ef4444';
          ctx.fillRect(x, y, nw, nh);
          ctx.fillStyle = '#fff';
          ctx.fillRect(x + 6, y + 8, 5, 5);
          ctx.fillRect(x + 19, y + 8, 5, 5);
        } else if (n.tag === 'goal') {
          ctx.fillStyle = 'rgba(52,211,153,0.28)';
          ctx.fillRect(x, y, nw, nh);
          ctx.strokeStyle = '#34d399';
          ctx.lineWidth = 3;
          ctx.strokeRect(x, y, nw, nh);
          ctx.fillStyle = '#ecfdf5';
          ctx.font = 'bold 10px sans-serif';
          ctx.fillText('META', x + 7, y + nh / 2 + 4);
        } else if (n.tag === 'player') {
          // Usa sprite customizado se aplicado pelo Sprite Editor
          if (n.userData?.spriteDataUrl) {
            if (!n._spriteImg) { n._spriteImg = new Image(); n._spriteImg.src = n.userData.spriteDataUrl; }
            if (n._spriteImg.complete) {
              ctx.save();
              ctx.translate(x + nw / 2, y + nh / 2);
              if (n.userData.facing === -1) ctx.scale(-1, 1);
              ctx.imageSmoothingEnabled = false;
              ctx.drawImage(n._spriteImg, -nw / 2, -nh / 2, nw, nh);
              ctx.restore();
              continue;
            }
          }
          const bob = n.userData?.animState === 'correr' ? Math.sin((n.userData.animTime || 0) * 14) * 3 : 0;
          ctx.fillStyle = n.color || '#38bdf8';
          ctx.fillRect(x, y + bob, nw, nh - bob);
          ctx.fillStyle = '#0f172a';
          const ex = n.userData?.facing === -1 ? x + 5 : x + 17;
          ctx.fillRect(ex, y + 9 + bob, 6, 6);
          // Badge de estado da animação
          ctx.fillStyle = '#bae6fd';
          ctx.font = '9px sans-serif';
          ctx.fillText(n.userData?.animState || 'idle', x - 2, y - 6);
        }
      }

      // Partículas
      for (const pt of particles) {
        ctx.globalAlpha = Math.max(0, pt.life);
        ctx.fillStyle = pt.color;
        ctx.fillRect(pt.x - 3, pt.y - 3, 6, 6);
      }
      ctx.globalAlpha = 1;
      ctx.restore();

      // Overlay Vitória / Game Over
      if (graph.variables.estado === 'vitoria' || graph.variables.estado === 'gameover') {
        ctx.fillStyle = 'rgba(2,6,23,0.72)';
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = graph.variables.estado === 'vitoria' ? '#34d399' : '#f87171';
        ctx.font = 'bold 34px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(graph.variables.estado === 'vitoria' ? 'VITÓRIA! (100% NODES)' : 'GAME OVER', w / 2, h / 2 - 12);
        ctx.fillStyle = '#e2e8f0';
        ctx.font = '15px sans-serif';
        ctx.fillText(`Pontos: ${graph.variables.pontos || 0}  •  Clique "Rodar Nodes" para reiniciar`, w / 2, h / 2 + 24);
        ctx.textAlign = 'left';
      }
    },
    destroy() {
      running = false;
      if (typeof window !== 'undefined') {
        window.removeEventListener('keydown', onKD);
        window.removeEventListener('keyup', onKU);
      }
    }
  };
}

// ============================================================================
// PROJETOS EM BRANCO (2D e 3D) — ZERO objetos desnecessários pré-colocados!
// ============================================================================

export function buildBlankGraph(graph, mode = '2d') {
  graph.nodes = [];
  graph.edges = [];
  graph.variables = { pontos: 0, vidas: 3, estado: 'jogando' };
  const nStart = graph.addNode('event.onStart', { x: 40, y: 40 });
  const nLog = graph.addNode('action.log', { x: 320, y: 40 }, { message: `Projeto em Branco (${mode.toUpperCase()}) iniciado!` });
  graph.connect(nStart.id, 'flow', nLog.id, 'flow');
  const nUpd = graph.addNode('event.onUpdate', { x: 40, y: 210 });
  if (mode === '3d') {
    const nMove = graph.addNode('physics.inputMove3D', { x: 320, y: 210 }, { node: '@player', speed: 8 });
    const nJump = graph.addNode('physics.jumpInput3D', { x: 600, y: 210 }, { key: 'Space', jumpForce: 11, sfx: 'jump' });
    const nGrav = graph.addNode('physics.gravity3D', { x: 880, y: 210 }, { node: '@player', gravity: 26, groundY: 1 });
    graph.connect(nUpd.id, 'flow', nMove.id, 'flow');
    graph.connect(nMove.id, 'flow', nJump.id, 'flow');
    graph.connect(nJump.id, 'flow', nGrav.id, 'flow');
  } else {
    const nMove = graph.addNode('physics.inputMove2D', { x: 320, y: 210 }, { node: '@player', speed: 240 });
    const nJump = graph.addNode('physics.jumpInput2D', { x: 600, y: 210 }, { key: 'Space', jumpForce: -500, sfx: 'jump' });
    const nGrav = graph.addNode('physics.gravity2D', { x: 880, y: 210 }, { node: '@player', gravity: 1150 });
    const nCol = graph.addNode('physics.collidePlatforms', { x: 1160, y: 210 }, { node: '@player', tag: 'platform' });
    graph.connect(nUpd.id, 'flow', nMove.id, 'flow');
    graph.connect(nMove.id, 'flow', nJump.id, 'flow');
    graph.connect(nJump.id, 'flow', nGrav.id, 'flow');
    graph.connect(nGrav.id, 'flow', nCol.id, 'flow');
  }
}

export function createBlank2DScene() {
  const scene = new Scene('Projeto em Branco 2D');
  scene.backgroundColor = '#090d1f';
  scene.camera2D = { x: 0, y: 0, zoom: 1 };
  // Fundo como elemento editável na tela (selecionável, arrastável, com sprite/cor próprios)
  const fundo = create2DNode('Background', 'Fundo', 0, 0, 960, 540, { color: '#111a2e', zIndex: -10, layer: 0 });
  fundo.tag = 'background';
  const ground = create2DNode('Platform', 'ChaoInicial', 0, 340, 720, 44, { color: '#22c55e', zIndex: 1, layer: 1 });
  const player = create2DNode('Player', 'Player', 100, 290, 30, 38, { color: '#38bdf8', zIndex: 10, layer: 2, userData: { vx: 0, vy: 0, grounded: false, hp: 3 } });
  scene.add(fundo);
  scene.add(ground);
  scene.add(player);
  return scene;
}

export function createBlank3DScene() {
  const scene = new Scene('Projeto em Branco 3D');
  scene.backgroundColor = { r: 0.04, g: 0.06, b: 0.14 };
  const cam = new Camera('perspective');
  cam.orbit({ x: 0, y: 1, z: 0 }, 14, 0.35, 0.45);
  scene.activeCamera = cam;
  const light = new Node('Light', 'KeyLight');
  light.position.set(6, 12, 8);
  const floor = new Node('Mesh', 'Chao3D');
  floor.tag = 'ground';
  floor.mesh = PrimitiveFactory.box(20, 0.6, 20);
  floor.material = Material.standard({ color: '#1e293b', roughness: 0.72 });
  floor.position.set(0, -0.3, 0);
  const player = new Node('Mesh', 'Player3D');
  player.tag = 'player';
  player.mesh = PrimitiveFactory.box(1.2, 1.4, 1.2);
  player.material = Material.standard({ color: '#38bdf8', emissive: '#0c4a6e', roughness: 0.3 });
  player.position.set(0, 0.7, 0);
  player.userData = { vy: 0, grounded: true };
  // Painel de fundo editável atrás da cena (mover/escalar pela gizmo; cor no Inspector)
  const fundo = new Node('Background', 'Fundo3D');
  fundo.tag = 'background';
  fundo.mesh = PrimitiveFactory.box(60, 30, 0.5);
  fundo.material = Material.standard({ color: '#0d1526', roughness: 0.95 });
  fundo.color = '#0d1526';
  fundo.position.set(0, 10, -28);
  scene.add(light); scene.add(fundo); scene.add(floor); scene.add(player);
  return scene;
}

// ============================================================================
// NODE RUNNER 3D — EXEMPLO 3D COMPLETO FEITO 100% EM VISUAL SCRIPT NODES!
// ============================================================================

export function buildNodeRunner3DGraph(graph) {
  graph.nodes = [];
  graph.edges = [];
  graph.variables = { pontos: 0, vidas: 3, estado: 'jogando' };

  // Bloco 1: Início
  const nStart = graph.addNode('event.onStart', { x: 24, y: 24 });
  const nPts = graph.addNode('var.set', { x: 304, y: 24 }, { name: 'pontos', value: '0' });
  const nEst = graph.addNode('var.set', { x: 584, y: 24 }, { name: 'estado', value: 'jogando' });
  const nLog = graph.addNode('action.log', { x: 864, y: 24 }, { message: 'Node Runner 3D iniciado (100% Nodes)!' });
  graph.connect(nStart.id, 'flow', nPts.id, 'flow');
  graph.connect(nPts.id, 'flow', nEst.id, 'flow');
  graph.connect(nEst.id, 'flow', nLog.id, 'flow');

  // Bloco 2: Movimento + Pulo + Gravidade 3D
  const nUpd = graph.addNode('event.onUpdate', { x: 24, y: 210 });
  const nMove = graph.addNode('physics.inputMove3D', { x: 304, y: 210 }, { node: '@player', speed: 9 });
  const nJump = graph.addNode('physics.jumpInput3D', { x: 584, y: 210 }, { key: 'Space', jumpForce: 11, sfx: 'jump' });
  const nGrav = graph.addNode('physics.gravity3D', { x: 864, y: 210 }, { node: '@player', gravity: 26, groundY: 1 });
  graph.connect(nUpd.id, 'flow', nMove.id, 'flow');
  graph.connect(nMove.id, 'flow', nJump.id, 'flow');
  graph.connect(nJump.id, 'flow', nGrav.id, 'flow');

  // Bloco 3: Orbes + Meta + Rotação 3D
  const nUpd2 = graph.addNode('event.onUpdate', { x: 24, y: 400 });
  const nSpin = graph.addNode('transform.spinByTag', { x: 304, y: 400 }, { tag: 'coin', axis: 'y', speed: 2.8 });
  const nOrb = graph.addNode('game.collectOrbs3D', { x: 584, y: 400 }, { node: '@player', tag: 'coin', radius: 1.8, points: 10, sfx: 'coin' });
  const nGoal = graph.addNode('game.checkGoal3D', { x: 864, y: 400 }, { node: '@player', tag: 'goal', radius: 2.5, sfx: 'victory' });
  graph.connect(nUpd2.id, 'flow', nSpin.id, 'flow');
  graph.connect(nSpin.id, 'flow', nOrb.id, 'flow');
  graph.connect(nOrb.id, 'flow', nGoal.id, 'flow');
}

export function createNodeRunner3DScene() {
  const scene = new Scene('Node Runner 3D (100% Nodes)');
  scene.backgroundColor = { r: 0.04, g: 0.06, b: 0.14 };

  const cam = new Camera('perspective');
  cam.position.set(0, 7, 13);
  cam.lookAt({ x: 0, y: 1, z: -4 });
  scene.activeCamera = cam;

  const light = new Node('Light', 'KeyLight');
  light.position.set(8, 14, 10);
  scene.add(light);

  // Pista 3D
  const track = new Node('Mesh', 'Pista3D');
  track.tag = 'ground';
  track.mesh = PrimitiveFactory.box(16, 0.8, 44);
  track.material = Material.standard({ color: '#1e293b', roughness: 0.72, metalness: 0.15 });
  track.position.set(0, -0.4, -16);
  scene.add(track);

  // Bordas laterais neon da pista
  [-8.2, 8.2].forEach((bx, i) => {
    const rail = new Node('Mesh', `Borda_${i}`);
    rail.tag = 'decor';
    rail.mesh = PrimitiveFactory.box(0.4, 0.6, 44);
    rail.material = Material.standard({ color: '#38bdf8', emissive: '#0ea5e9', roughness: 0.25 });
    rail.position.set(bx, 0.3, -16);
    scene.add(rail);
  });

  // Jogador 3D
  const player = new Node('Mesh', 'Player3D');
  player.tag = 'player';
  player.mesh = PrimitiveFactory.box(1.2, 1.4, 1.2);
  player.material = Material.standard({ color: '#38bdf8', emissive: '#0c4a6e', roughness: 0.25, metalness: 0.4 });
  player.position.set(0, 0.7, 2);
  player.userData = { vy: 0, grounded: true };
  scene.add(player);

  // Orbes dourados
  const orbPositions = [[-2, 1.5, -3], [2, 1.5, -7], [0, 1.5, -12], [-3, 1.5, -17], [3, 1.5, -22], [0, 1.5, -27]];
  orbPositions.forEach(([ox, oy, oz], i) => {
    const o = new Node('Mesh', `Orbe_${i}`);
    o.tag = 'coin';
    o.mesh = PrimitiveFactory.sphere(0.65, 16, 12);
    o.material = Material.standard({ color: '#facc15', emissive: '#b45309', roughness: 0.2, metalness: 0.7 });
    o.position.set(ox, oy, oz);
    scene.add(o);
  });

  // Portal de chegada
  const goal = new Node('Mesh', 'MetaPortal3D');
  goal.tag = 'goal';
  goal.mesh = PrimitiveFactory.cylinder(1.4, 1.4, 3.6, 20);
  goal.material = Material.standard({ color: '#34d399', emissive: '#059669', roughness: 0.2, metalness: 0.5 });
  goal.position.set(0, 1.8, -33);
  scene.add(goal);

  return scene;
}

export function startNodeRunner3DGame(engine, api, graph, onHUD = () => {}, onLog = () => {}, onVars = () => {}, forceReset = false, existingScene = null) {
  const scene = existingScene || createNodeRunner3DScene();
  const keys = {};

  const has3D = Array.isArray(graph?.nodes) && graph.nodes.some((n) => n.type === 'physics.inputMove3D');
  if (forceReset || !has3D) {
    buildNodeRunner3DGraph(graph);
  }
  if (typeof onVars === 'function') onVars(graph.variables);

  const onKD = (e) => {
    keys[e.code] = true;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault?.();
    graph.executor.execute(graph, 'event.onKeyDown', buildCtx(0.016, e.code));
  };
  const onKU = (e) => { keys[e.code] = false; };
  if (typeof window !== 'undefined') {
    window.addEventListener('keydown', onKD);
    window.addEventListener('keyup', onKU);
  }

  const buildCtx = (dt, key = null) => ({
    engine, scene, API: api, api, dt, keys, key,
    playPreset: (name) => {
      if (typeof window !== 'undefined' && window.LLFAudioSynth?.playPreset) window.LLFAudioSynth.playPreset(name);
      else api?.Audio?.playSFX?.(name);
    },
    log: (m, lvl = 'info') => onLog(m, lvl),
    onVars: (v) => { if (typeof onVars === 'function') onVars(v); }
  });

  // Reset de estado inicial da partida (SEM apagar edições dos nodes!)
  const pl = scene.findByTag?.('player')?.[0] || scene.find('Player3D');
  if (pl) {
    pl.position.set(0, 1, 2);
    pl.userData = { vy: 0, grounded: true };
    if (pl.transform) pl.transform.dirty = true;
  }
  (scene.findByTag?.('coin') || []).forEach((c) => { c.visible = true; });
  graph.variables.pontos = 0;
  graph.variables.estado = 'jogando';

  graph.executor.execute(graph, 'event.onStart', buildCtx(0.016));
  const elapsedRef = { t: 0 };

  return {
    scene,
    isNodeDriven: true,
    update(dt) {
      elapsedRef.t += dt;
      if (graph.variables.estado !== 'victory') {
        graph.executor.execute(graph, 'event.onUpdate', buildCtx(dt));
      }
      // Câmera 3D acompanha o jogador
      const cam = scene.activeCamera || engine?.camera;
      if (cam && pl) {
        cam.position.x += (pl.position.x * 0.7 - cam.position.x) * 0.1;
        cam.position.y += (pl.position.y + 6.5 - cam.position.y) * 0.1;
        cam.position.z += (pl.position.z + 12 - cam.position.z) * 0.1;
        cam.lookAt?.({ x: pl.position.x, y: pl.position.y + 0.5, z: pl.position.z - 5 });
      }
      onHUD({
        title: 'Node Runner 3D (100% Nodes)',
        score: Number(graph.variables.pontos) || 0,
        hp: Number(graph.variables.vidas) || 3,
        time: elapsedRef.t,
        state: graph.variables.estado === 'victory' ? 'victory' : 'playing'
      });
    },
    destroy() {
      if (typeof window !== 'undefined') {
        window.removeEventListener('keydown', onKD);
        window.removeEventListener('keyup', onKU);
      }
    }
  };
}

// ============================================================================
// BLACKJACK LLF — JOGO DE CARTAS COMPLETO FEITO 100% EM VISUAL SCRIPT NODES!
// ============================================================================

export function buildBlackjackGraph(graph) {
  graph.nodes = [];
  graph.edges = [];
  graph.variables = {
    fichas: 500,
    aposta: 50,
    pontosJogador: 0,
    pontosDealer: 0,
    baralho: [],
    maoJogador: [],
    maoDealer: [],
    revelarDealer: false,
    estado: 'jogando',
    mensagem: 'Sua vez: Comprar (H) ou Parar (S)'
  };

  // Bloco 1: Nova Rodada / Ao Iniciar
  const nStart = graph.addNode('event.onStart', { x: 24, y: 24 });
  const nDeck = graph.addNode('card.newDeck', { x: 304, y: 24 }, { fichas: 500, aposta: 50 });
  const nDeal = graph.addNode('card.dealInitial', { x: 584, y: 24 }, { sfx: 'coin' });
  const nChk = graph.addNode('card.checkBlackjack', { x: 864, y: 24 }, { sfx: 'powerup' });
  const nLog = graph.addNode('action.log', { x: 1144, y: 24 }, { message: 'Blackjack LLF iniciado (100% Nodes)!' });
  graph.connect(nStart.id, 'flow', nDeck.id, 'flow');
  graph.connect(nDeck.id, 'flow', nDeal.id, 'flow');
  graph.connect(nDeal.id, 'flow', nChk.id, 'flow');
  graph.connect(nChk.id, 'flow', nLog.id, 'flow');

  // Bloco 2: Comprar Carta (Tecla H)
  const nKeyH = graph.addNode('event.onKeyDown', { x: 24, y: 210 }, { key: 'KeyH' });
  const nHit = graph.addNode('card.hit', { x: 304, y: 210 }, { sfx: 'jump' });
  graph.connect(nKeyH.id, 'flow', nHit.id, 'flow');

  // Bloco 3: Parar / Vez do Dealer (Tecla S)
  const nKeyS = graph.addNode('event.onKeyDown', { x: 24, y: 380 }, { key: 'KeyS' });
  const nStand = graph.addNode('card.stand', { x: 304, y: 380 }, { minDealer: 17, sfxWin: 'victory', sfxLose: 'hit' });
  graph.connect(nKeyS.id, 'flow', nStand.id, 'flow');

  // Bloco 4: Reiniciar Rodada (Tecla R)
  const nKeyR = graph.addNode('event.onKeyDown', { x: 24, y: 550 }, { key: 'KeyR' });
  const nDeckR = graph.addNode('card.newDeck', { x: 304, y: 550 }, { fichas: 500, aposta: 50 });
  const nDealR = graph.addNode('card.dealInitial', { x: 584, y: 550 }, { sfx: 'coin' });
  const nChkR = graph.addNode('card.checkBlackjack', { x: 864, y: 550 }, { sfx: 'powerup' });
  graph.connect(nKeyR.id, 'flow', nDeckR.id, 'flow');
  graph.connect(nDeckR.id, 'flow', nDealR.id, 'flow');
  graph.connect(nDealR.id, 'flow', nChkR.id, 'flow');
}

export function createBlackjackScene() {
  const scene = new Scene('Blackjack LLF (100% Nodes)');
  scene.backgroundColor = '#064e3b';
  scene.camera2D = { x: 0, y: 0, zoom: 1 };
  const mesa = create2DNode('Platform', 'MesaFeltro', 0, 0, 820, 500, { color: '#065f46', zIndex: 0, layer: 0, userData: { isBackground: true } });
  const placar = create2DNode('Goal', 'PlacarHUD', 34, 28, 300, 56, { color: '#facc15', zIndex: 5, layer: 3 });
  const baralho = create2DNode('Collectible', 'Baralho52', 688, 46, 76, 118, { color: '#1e3a8a', zIndex: 4, layer: 2 });
  const maoDealer = create2DNode('Platform', 'MaoDealer', 36, 118, 340, 126, { color: '#047857', zIndex: 3, layer: 2 });
  const maoJogador = create2DNode('Player', 'MaoJogador', 36, 268, 340, 126, { color: '#047857', zIndex: 3, layer: 2 });
  scene.add(mesa);
  scene.add(baralho);
  scene.add(maoDealer);
  scene.add(maoJogador);
  scene.add(placar);
  return scene;
}

export function startBlackjackGame(engine, api, graph, onHUD = () => {}, onLog = () => {}, onVars = () => {}, forceReset = false) {
  const scene = createBlackjackScene();
  const hasCardNodes = Array.isArray(graph?.nodes) && graph.nodes.some((n) => n.type === 'card.newDeck');
  if (forceReset || !hasCardNodes) {
    buildBlackjackGraph(graph);
  }

  const buildCtx = (dt = 0.016, keyCode = '') => ({
    scene, engine, api, API: api, dt, key: keyCode,
    onHUD,
    onVariablesChanged: onVars,
    log: (msg, level = 'info') => onLog(msg, level)
  });

  // Executa Bloco 1 (event.onStart -> Baralho -> Distribuir -> Checar 21)
  graph.executor.execute(graph, 'event.onStart', buildCtx(0.016));
  if (typeof onVars === 'function') onVars(graph.variables);

  const hitBtn = { x: 0, y: 0, w: 0, h: 0 };
  const standBtn = { x: 0, y: 0, w: 0, h: 0 };
  const resetBtn = { x: 0, y: 0, w: 0, h: 0 };

  const fireKey = (code) => {
    const matched = graph.nodes.filter((n) => n.type === 'event.onKeyDown' && (!n.params?.key || n.params.key === code));
    if (matched.length) {
      graph.executor.execute(graph, 'event.onKeyDown', buildCtx(0.016, code));
    } else if (code === 'KeyH') {
      graph.executor.executeNodeType?.(graph, 'card.hit', buildCtx(0.016, code));
    }
    if (typeof onVars === 'function') onVars(graph.variables);
  };

  const onKD = (e) => {
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return;
    if (e.code === 'KeyH' || e.code === 'KeyS' || e.code === 'KeyR') {
      e.preventDefault();
      fireKey(e.code);
    }
  };

  const onCanvasClick = (e) => {
    const canvas = document.getElementById('viewport-2d');
    if (!canvas || !engine.playing) return;
    const rect = canvas.getBoundingClientRect();
    const x = (e.clientX - rect.left) * (canvas.width / Math.max(1, rect.width));
    const y = (e.clientY - rect.top) * (canvas.height / Math.max(1, rect.height));
    const inside = (b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;
    if (inside(hitBtn)) fireKey('KeyH');
    else if (inside(standBtn)) fireKey('KeyS');
    else if (inside(resetBtn)) fireKey('KeyR');
  };

  if (typeof window !== 'undefined') {
    window.addEventListener('keydown', onKD);
    const cv = document.getElementById('viewport-2d');
    if (cv) cv.addEventListener('click', onCanvasClick);
  }

  const drawCard = (ctx, x, y, w, h, card, hidden = false) => {
    ctx.save();
    ctx.fillStyle = hidden ? '#1e3a8a' : '#f8fafc';
    ctx.strokeStyle = hidden ? '#60a5fa' : '#cbd5e1';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x, y, w, h, 8);
    else ctx.rect(x, y, w, h);
    ctx.fill();
    ctx.stroke();

    if (hidden) {
      ctx.strokeStyle = 'rgba(255,255,255,0.28)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x + 7, y + 7, w - 14, h - 14);
      ctx.fillStyle = '#93c5fd';
      ctx.font = 'bold 20px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('LLF', x + w / 2, y + h / 2 + 7);
    } else if (card) {
      const isRed = card.s === '♥' || card.s === '♦';
      ctx.fillStyle = isRed ? '#dc2626' : '#0f172a';
      ctx.font = 'bold 18px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(card.r, x + 9, y + 24);
      ctx.font = 'bold 16px sans-serif';
      ctx.fillText(card.s, x + 9, y + 42);
      ctx.font = 'bold 34px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(card.s, x + w / 2, y + h / 2 + 16);
    }
    ctx.restore();
  };

  const drawBtn = (ctx, box, label, bg, fg = '#fff') => {
    ctx.save();
    ctx.fillStyle = bg;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(box.x, box.y, box.w, box.h, 8);
    else ctx.rect(box.x, box.y, box.w, box.h);
    ctx.fill();
    ctx.fillStyle = fg;
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(label, box.x + box.w / 2, box.y + box.h / 2 + 5);
    ctx.restore();
  };

  return {
    scene,
    isNodeDriven: true,
    fireAction(code) { fireKey(code); },
    update(dt) {
      const v = graph.variables || {};
      onHUD({
        title: 'Blackjack LLF (100% Nodes)',
        score: Number(v.fichas || 0),
        hp: Number(v.pontosJogador || 0),
        estado: v.estado || 'jogando',
        dt
      });
    },
    render2D(ctx, canvas, editOpts = {}) {
      const w = canvas.width, h = canvas.height;
      const v = graph.variables || {};
      const selectedIds = editOpts.selectedIds || null;
      const isEditing = !engine.playing;

      const grad = ctx.createRadialGradient(w / 2, h / 2, 40, w / 2, h / 2, Math.max(w, h) * 0.7);
      grad.addColorStop(0, '#047857');
      grad.addColorStop(1, '#022c22');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Moldura dourada da mesa
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.45)';
      ctx.lineWidth = 4;
      ctx.strokeRect(18, 18, w - 36, h - 36);

      // Helper para ler posição/tamanho reais do node (totalmente editável no Modo Edição!)
      const getNodeRect = (name, fx, fy, fw, fh) => {
        const n = scene.find?.(name);
        if (!n) return { x: fx, y: fy, w: fw, h: fh, node: null };
        return {
          x: Math.round(n.position?.x ?? fx),
          y: Math.round(n.position?.y ?? fy),
          w: Math.round(n.size2d?.w ?? fw),
          h: Math.round(n.size2d?.h ?? fh),
          node: n
        };
      };

      const drawEditBox = (r, label) => {
        if (!isEditing || !r.node) return;
        const isSel = selectedIds && selectedIds.has(r.node.id);
        ctx.save();
        ctx.strokeStyle = isSel ? '#38bdf8' : 'rgba(250, 204, 21, 0.7)';
        ctx.lineWidth = isSel ? 2.5 : 1.5;
        ctx.setLineDash([6, 4]);
        ctx.strokeRect(r.x - 4, r.y - 4, r.w + 8, r.h + 8);
        ctx.setLineDash([]);
        ctx.fillStyle = isSel ? '#0284c7' : 'rgba(15, 23, 42, 0.85)';
        ctx.font = 'bold 10px sans-serif';
        ctx.textAlign = 'left';
        const tw = ctx.measureText(label).width + 10;
        ctx.fillRect(r.x - 4, Math.max(2, r.y - 20), tw, 15);
        ctx.fillStyle = '#fff';
        ctx.fillText(label, r.x + 1, Math.max(13, r.y - 9));
        ctx.restore();
      };

      // PlacarHUD (posição controlada pelo node!)
      const rPlacar = getNodeRect('PlacarHUD', 34, 28, 300, 56);
      ctx.fillStyle = '#fef08a';
      ctx.font = 'bold 16px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`FICHAS: ${v.fichas ?? 500}   •   APOSTA: ${v.aposta ?? 50}`, rPlacar.x + 4, rPlacar.y + 22);
      ctx.fillStyle = '#d1fae5';
      ctx.font = '12px sans-serif';
      ctx.fillText('100% Nodes • [H] Comprar • [S] Parar • [R] Nova Rodada', rPlacar.x + 4, rPlacar.y + 42);
      drawEditBox(rPlacar, 'PlacarHUD (Arraste)');

      // Baralho52 (posição controlada pelo node!)
      const rBar = getNodeRect('Baralho52', w - 120, 46, 76, 118);
      drawCard(ctx, rBar.x, rBar.y, 72, 100, null, true);
      ctx.fillStyle = '#d1fae5';
      ctx.font = '11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`${(v.baralho || []).length} cartas`, rBar.x + 36, rBar.y + 114);
      drawEditBox(rBar, 'Baralho52 (Arraste)');

      // Mão do Dealer (posição controlada pelo node!)
      const dealer = Array.isArray(v.maoDealer) ? v.maoDealer : [];
      const rDealer = getNodeRect('MaoDealer', 36, 118, 340, 126);
      ctx.fillStyle = '#ecfdf5';
      ctx.font = 'bold 14px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`DEALER (${v.revelarDealer ? (v.pontosDealer ?? 0) : '?'})`, rDealer.x + 2, rDealer.y + 14);
      dealer.forEach((c, i) => drawCard(ctx, rDealer.x + i * 86, rDealer.y + 22, 74, 100, c, i === 1 && !v.revelarDealer));
      drawEditBox(rDealer, 'MaoDealer (Arraste)');

      // Mão do Jogador (posição controlada pelo node!)
      const player = Array.isArray(v.maoJogador) ? v.maoJogador : [];
      const rPlayer = getNodeRect('MaoJogador', 36, 268, 340, 126);
      ctx.fillStyle = '#ecfdf5';
      ctx.font = 'bold 14px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`VOCÊ (${v.pontosJogador ?? 0})`, rPlayer.x + 2, rPlayer.y + 14);
      player.forEach((c, i) => drawCard(ctx, rPlayer.x + i * 86, rPlayer.y + 22, 74, 100, c, false));
      drawEditBox(rPlayer, 'MaoJogador (Arraste)');

      // Mensagem de status
      const msgColor = v.estado === 'vitoria' ? '#fde047' : v.estado === 'perdeu' ? '#fca5a5' : '#e0f2fe';
      ctx.fillStyle = msgColor;
      ctx.font = 'bold 17px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(v.mensagem || 'Sua vez!', w / 2, h - 108);

      // Botões interativos no canvas (desenhados quando jogando; no UI Builder também são widgets reais!)
      const bw = 150, bh = 38, gap = 16;
      const startX = (w - (bw * 3 + gap * 2)) / 2;
      const by = h - 88;
      hitBtn.x = startX; hitBtn.y = by; hitBtn.w = bw; hitBtn.h = bh;
      standBtn.x = startX + bw + gap; standBtn.y = by; standBtn.w = bw; standBtn.h = bh;
      resetBtn.x = startX + (bw + gap) * 2; resetBtn.y = by; resetBtn.w = bw; resetBtn.h = bh;
      if (!isEditing) {
        drawBtn(ctx, hitBtn, 'COMPRAR (H)', '#2563eb');
        drawBtn(ctx, standBtn, 'PARAR (S)', '#d97706');
        drawBtn(ctx, resetBtn, 'NOVA RODADA (R)', '#059669');
      } else {
        ctx.fillStyle = 'rgba(148, 163, 184, 0.9)';
        ctx.font = 'bold 12px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('MODO EDIÇÃO: Clique e arraste Baralho52, MaoDealer, MaoJogador ou PlacarHUD', w / 2, h - 56);
      }
    },
    destroy() {
      if (typeof window !== 'undefined') {
        window.removeEventListener('keydown', onKD);
        const cv = document.getElementById('viewport-2d');
        if (cv) cv.removeEventListener('click', onCanvasClick);
      }
    }
  };
}
