// file: engine/games/test2d/index.js
// Pixel Dash 2D — agora com TODOS os elementos como Nodes reais na Scene,
// permitindo edição direta no mapa, seleção múltipla, mover/rotacionar/escalar/duplicar/excluir!

import { Scene } from '../../scene/Scene.js';
import { Node } from '../../scene/Node.js';
import { Physics2D } from '../../physics/Physics2D.js';
import { createPixelDashLevel } from './level.js';
import { renderPixelDash } from './scene.js';

export function create2DNode(type, name, x, y, w, h, opts = {}) {
  const n = new Node(type, name);
  n.setPosition(x, y, 0);
  n.size2d = { w, h };
  n.color = opts.color || null;
  n.zIndex = opts.zIndex ?? 0;
  n.layer = opts.layer ?? (type === 'Platform' ? 1 : type === 'Collectible' ? 3 : 2);
  n.userData = { ...(opts.userData || {}) };
  n.tag = opts.tag || type.toLowerCase();
  return n;
}

export function startPixelDash2D(engine, api, onHUD = () => {}, editorBridge = null) {
  const scene = new Scene('Pixel Dash 2D');
  const level = createPixelDashLevel();
  const input = api.Input;
  const audio = api.Audio;

  // Popula a cena com NODES REAIS (aparecem na Hierarquia e são editáveis no mapa!)
  const populateNodes = () => {
    scene.clear();
    level.platforms.forEach((pl, i) => {
      scene.add(create2DNode(
        'Platform',
        pl.type === 'moving' ? `PlataformaMovel_${i}` : `Plataforma_${i}`,
        pl.x, pl.y, pl.w, pl.h,
        {
          color: pl.type === 'moving' ? '#3b2f63' : '#1e293b',
          zIndex: 1,
          userData: {
            moving: pl.type === 'moving',
            baseX: pl.baseX ?? pl.x,
            baseY: pl.baseY ?? pl.y,
            range: pl.range ?? 0,
            yRange: pl.yRange ?? 0,
            speed: pl.speed ?? 1.5
          }
        }
      ));
    });
    level.coins.forEach((c, i) => {
      scene.add(create2DNode('Collectible', `Moeda_${i}`, c.x - 9, c.y - 9, 18, 18, {
        color: '#facc15', zIndex: 3, userData: { collected: false, coinValue: 100 }
      }));
    });
    level.enemies.forEach((e, i) => {
      scene.add(create2DNode('Enemy', `Inimigo_${i}`, e.x, e.y, e.w, e.h, {
        color: '#ef4444', zIndex: 4, userData: { minX: e.minX, maxX: e.maxX, dir: e.dir, speed: e.speed, alive: true }
      }));
    });
    scene.add(create2DNode('Checkpoint', 'Checkpoint', level.checkpoint.x, level.checkpoint.y, 34, 56, {
      color: '#64748b', zIndex: 2, userData: { active: false }
    }));
    scene.add(create2DNode('Goal', 'MetaFinal', level.goal.x, level.goal.y, 42, level.goal.h, {
      color: '#22c55e', zIndex: 2
    }));
    const playerNode = create2DNode('Player', 'PixelPlayer', 60, 280, 28, 36, {
      color: '#4f8cff', zIndex: 10,
      userData: { vx: 0, vy: 0, speed: 250, jumpVel: -490, grounded: false, facing: 1, animTime: 0, animState: 'idle', hp: 3, spawnX: 60, spawnY: 280 }
    });
    scene.add(playerNode);
    return playerNode;
  };

  populateNodes();

  let particles = [];
  let score = 0;
  let elapsed = 0;
  let state = 'playing'; // playing | gameover | victory
  const gravity = 1280;

  scene.camera2D = { x: 0, y: 0, zoom: 1 };

  const burst = (x, y, color, count = 10) => {
    for (let i = 0; i < count; i++) {
      particles.push({
        x, y,
        vx: (Math.random() - 0.5) * 180,
        vy: -Math.random() * 190,
        life: 0.55 + Math.random() * 0.25,
        size: 3 + Math.random() * 4,
        color
      });
    }
  };

  const getNodes = () => scene.root.children;
  const getBox = (n) => {
    const sz = n.size2d || { w: 40, h: 40 };
    return {
      x: n.position.x,
      y: n.position.y,
      w: sz.w * Math.abs(n.scale.x || 1),
      h: sz.h * Math.abs(n.scale.y || 1)
    };
  };

  scene.onFixedUpdateFn = (dt) => {
    if (state !== 'playing') return;
    elapsed += dt;

    const nodes = getNodes();
    const player = nodes.find((n) => n.type === 'Player');
    if (!player) return;
    const pu = player.userData;
    pu.animTime = (pu.animTime || 0) + dt;

    // Atualiza plataformas móveis
    for (const n of nodes) {
      if (n.type === 'Platform' && n.userData?.moving) {
        const u = n.userData;
        if (u.range) {
          const nextX = (u.baseX ?? n.position.x) + Math.sin(elapsed * (u.speed || 1.5)) * u.range;
          u.dx = nextX - n.position.x;
          n.position.x = nextX;
        }
        if (u.yRange) {
          n.position.y = (u.baseY ?? n.position.y) + Math.sin(elapsed * (u.speed || 1.8)) * u.yRange;
        }
      }
    }

    // Movimento horizontal
    const axis = input.keyboard.getAxis('KeyA', 'KeyD') || input.keyboard.getAxis('ArrowLeft', 'ArrowRight');
    pu.vx = axis * (pu.speed || 250);
    if (axis !== 0) pu.facing = Math.sign(axis);
    if ((input.keyboard.isDown('Space') || input.keyboard.isDown('KeyW') || input.keyboard.isDown('ArrowUp')) && pu.grounded) {
      pu.vy = pu.jumpVel || -490;
      pu.grounded = false;
      const pb = getBox(player);
      burst(pb.x + pb.w * 0.5, pb.y + pb.h, '#7dd3fc', 8);
      audio?.playSFX?.('jump');
    }

    // Física 2D
    pu.vy = (pu.vy || 0) + gravity * dt;
    player.position.x = Math.max(0, player.position.x + pu.vx * dt);
    const prevBottom = player.position.y + getBox(player).h;
    player.position.y += pu.vy * dt;
    pu.grounded = false;

    const pBox = getBox(player);
    for (const pl of nodes) {
      if (pl.type !== 'Platform' || !pl.visible) continue;
      const plBox = getBox(pl);
      if (Physics2D.aabbOverlap(pBox, plBox)) {
        if (pu.vy >= 0 && prevBottom <= plBox.y + 18) {
          player.position.y = plBox.y - pBox.h;
          pu.vy = 0;
          pu.grounded = true;
          if (pl.userData?.dx) player.position.x += pl.userData.dx;
        }
      }
    }
    pu.animState = !pu.grounded ? 'jump' : Math.abs(pu.vx) > 5 ? 'run' : 'idle';

    // Queda
    if (player.position.y > 580) {
      pu.hp = (pu.hp ?? 3) - 1;
      burst(player.position.x, 420, '#ef4444', 18);
      audio?.playSFX?.('hit');
      if (pu.hp <= 0) state = 'gameover';
      else { player.position.x = pu.spawnX ?? 60; player.position.y = pu.spawnY ?? 280; pu.vx = 0; pu.vy = 0; }
    }

    const curBox = getBox(player);
    // Moedas
    for (const c of nodes) {
      if (c.type !== 'Collectible' || !c.visible || c.userData?.collected) continue;
      if (Physics2D.aabbOverlap(curBox, getBox(c))) {
        c.userData.collected = true;
        score += c.userData.coinValue || 100;
        api.Game.setScore(score);
        burst(c.position.x + 9, c.position.y + 9, '#facc15', 10);
        audio?.playSFX?.('coin');
      }
    }

    // Inimigos
    for (const e of nodes) {
      if (e.type !== 'Enemy' || !e.visible || e.userData?.alive === false) continue;
      const eu = e.userData;
      e.position.x += (eu.dir || 1) * (eu.speed || 85) * dt;
      if (eu.minX !== undefined && e.position.x < eu.minX) { e.position.x = eu.minX; eu.dir = 1; }
      if (eu.maxX !== undefined && e.position.x > eu.maxX) { e.position.x = eu.maxX; eu.dir = -1; }
      const eBox = getBox(e);
      if (Physics2D.aabbOverlap(curBox, eBox)) {
        if (pu.vy > 0 && prevBottom < eBox.y + 14) {
          pu.vy = -340;
          eu.alive = false;
          e.setVisible(false);
          score += 200;
          api.Game.setScore(score);
          burst(eBox.x + 14, eBox.y + 14, '#ef4444', 14);
          audio?.playSFX?.('coin');
        } else {
          pu.hp = (pu.hp ?? 3) - 1;
          pu.vy = -320;
          burst(curBox.x, curBox.y, '#ef4444', 14);
          audio?.playSFX?.('hit');
          if (pu.hp <= 0) state = 'gameover';
          else { player.position.x = pu.spawnX ?? 60; player.position.y = pu.spawnY ?? 280; }
        }
      }
    }

    // Checkpoint
    for (const cp of nodes) {
      if (cp.type !== 'Checkpoint' || cp.userData?.active) continue;
      if (Physics2D.aabbOverlap(curBox, getBox(cp))) {
        cp.userData.active = true;
        pu.spawnX = cp.position.x;
        pu.spawnY = cp.position.y - 10;
        burst(cp.position.x, cp.position.y, '#2ecc71', 12);
        audio?.playSFX?.('coin');
      }
    }

    // Meta final
    for (const g of nodes) {
      if (g.type !== 'Goal') continue;
      if (Physics2D.aabbOverlap(curBox, getBox(g))) {
        score += 500;
        api.Game.setScore(score);
        state = 'victory';
        burst(g.position.x, g.position.y, '#2ecc71', 26);
        audio?.playSFX?.('win');
      }
    }

    // Partículas
    for (let i = particles.length - 1; i >= 0; i--) {
      const pt = particles[i];
      pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.vy += 420 * dt; pt.life -= dt;
      if (pt.life <= 0) particles.splice(i, 1);
    }

    // Câmera segue o jogador durante Play
    const targetCam = Math.max(0, player.position.x - 240);
    scene.camera2D.x += (targetCam - scene.camera2D.x) * Math.min(1, dt * 8);

    onHUD({ mode: '2D', title: 'Pixel Dash 2D', hp: pu.hp ?? 3, score, time: elapsed, state });
  };

  scene.onRender2DFn = (ctx, w, h) => {
    const raw = typeof editorBridge === 'function' ? editorBridge() : (editorBridge || {});
    const isEditing = typeof raw.isEditing === 'function' ? raw.isEditing() : (raw.isEditing ?? !engine.playing);
    const selectedIds = typeof raw.getSelectedIds === 'function' ? raw.getSelectedIds() : (raw.selectedIds || new Set());
    const marquee = typeof raw.getMarquee === 'function' ? raw.getMarquee() : (raw.marquee || null);
    const showGrid = typeof raw.getGridSnap === 'function' ? raw.getGridSnap() : (raw.showGrid ?? true);
    const gridSize = raw.gridSize ?? 20;
    const activeTool = typeof raw.getActiveTool === 'function' ? raw.getActiveTool() : (raw.activeTool || 'select');
    const layers = typeof raw.getLayers === 'function' ? raw.getLayers() : (scene.layers || null);

    // Auto-ajusta zoom vertical para que TODO o mapa 2D (chão, player, moedas e inimigos) caiba na viewport!
    if (!scene.camera2D._userZoomed) {
      scene.camera2D.zoom = Math.max(0.55, Math.min(1.0, (h - 24) / 430));
      scene.camera2D.y = 40;
    }

    renderPixelDash(ctx, w, h, {
      nodes: getNodes(),
      camX: scene.camera2D.x || 0,
      camY: scene.camera2D.y || 0,
      zoom: scene.camera2D.zoom || 1,
      particles,
      time: elapsed,
      selectedIds,
      marquee,
      showGrid,
      gridSize,
      activeTool,
      isEditing,
      layers
    });
  };

  engine.scenes.add('pixel2d', scene);
  engine.scenes.setActive('pixel2d');
  engine.mode = '2d';
  api.Game.setPlayer(scene.find('PixelPlayer'));
  api.Game.setScore(0);

  return {
    scene,
    cleanup() {},
    spawn2DElement(kind, worldX = 200, worldY = 200) {
      let n;
      if (kind === 'platform') n = create2DNode('Platform', `Plataforma_${Date.now() % 1000}`, worldX, worldY, 140, 24, { color: '#1e293b', zIndex: 1 });
      else if (kind === 'moving') n = create2DNode('Platform', `PlatMovel_${Date.now() % 1000}`, worldX, worldY, 130, 22, { color: '#3b2f63', zIndex: 1, userData: { moving: true, baseX: worldX, baseY: worldY, range: 80, speed: 1.6 } });
      else if (kind === 'coin') n = create2DNode('Collectible', `Moeda_${Date.now() % 1000}`, worldX, worldY, 18, 18, { color: '#facc15', zIndex: 3, userData: { collected: false, coinValue: 100 } });
      else if (kind === 'enemy') n = create2DNode('Enemy', `Inimigo_${Date.now() % 1000}`, worldX, worldY, 28, 28, { color: '#ef4444', zIndex: 4, userData: { minX: worldX - 90, maxX: worldX + 90, dir: 1, speed: 85, alive: true } });
      else if (kind === 'checkpoint') n = create2DNode('Checkpoint', `Checkpoint_${Date.now() % 1000}`, worldX, worldY, 34, 56, { color: '#64748b', zIndex: 2 });
      else if (kind === 'goal') n = create2DNode('Goal', `Meta_${Date.now() % 1000}`, worldX, worldY, 42, 84, { color: '#22c55e', zIndex: 2 });
      else n = create2DNode('Box2D', `Bloco_${Date.now() % 1000}`, worldX, worldY, 44, 44, { color: '#4f8cff', zIndex: 2 });
      scene.add(n);
      return n;
    },
    restart() {
      const player = scene.find('PixelPlayer');
      if (player) {
        player.position.set(player.userData.spawnX ?? 60, player.userData.spawnY ?? 280, 0);
        player.userData.vx = 0; player.userData.vy = 0; player.userData.hp = 3;
      }
      for (const n of getNodes()) {
        if (n.type === 'Collectible') { n.userData.collected = false; n.setVisible(true); }
        if (n.type === 'Enemy') { n.userData.alive = true; n.setVisible(true); }
      }
      particles = []; score = 0; elapsed = 0; state = 'playing';
      scene.camera2D.x = 0;
    },
    burst
  };
}
