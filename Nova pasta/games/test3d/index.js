// file: engine/games/test3d/index.js
// Bootstrap completo do jogo teste 3D: Void Runner 3D + câmera livre de edição (Orbit / Pan / Zoom / WASD / F).

import { buildVoidRunnerScene } from './scene.js';
import { createVoidPlayer } from './player.js';
import { spawnVoidEnemies } from './enemies.js';

export function startVoidRunner3D(engine, api, onHUD = () => {}, editorBridge = null) {
  const { scene, platforms, collectibles, portal } = buildVoidRunnerScene();
  const { node: player, rb, cc } = createVoidPlayer(scene, { x: 0, y: 1.8, z: 0 });
  const enemies = spawnVoidEnemies(scene, platforms);
  const input = api.Input;
  const audio = api.Audio;

  let hp = 100;
  let score = 0;
  let elapsed = 0;
  let state = 'playing'; // playing | gameover | victory
  let yaw = 0.25;
  let pitch = 0.42;
  let camDist = 11.5;
  const camTarget = { x: player.position.x, y: player.position.y + 0.8, z: player.position.z - 2 };
  let hitCooldown = 0;
  const gravity = 22;

  const cam = scene.activeCamera;
  cam.setFOV(62);
  cam.orbit(camTarget, camDist, yaw, pitch);

  // Controles completos de câmera 3D + edição direta do objeto selecionado (W=Mover, E=Rotacionar, R=Escalar)
  let dragging = false;
  let dragMode = 'orbit'; // 'orbit' | 'pan' | 'moveObj' | 'rotObj' | 'scaleObj'
  let lastX = 0, lastY = 0;
  let downX = 0, downY = 0;
  const canvas = engine.getSystem('renderer3d')?.canvas;

  const onContext = (e) => e.preventDefault();
  const onDown = (e) => {
    dragging = true;
    downX = lastX = e.clientX;
    downY = lastY = e.clientY;
    const tool = editorBridge?.getActiveTool?.() || 'select';
    const sel = editorBridge?.getSelectedNodes?.() || [];
    if (!engine.playing && e.button === 0 && !e.altKey && sel.length > 0 && ['move', 'rotate', 'scale'].includes(tool)) {
      dragMode = tool === 'move' ? 'moveObj' : tool === 'rotate' ? 'rotObj' : 'scaleObj';
      editorBridge?.onBeforeTransform?.(tool);
    } else {
      dragMode = (e.button === 1 || (e.shiftKey && e.button !== 0) || (e.button === 2 && e.shiftKey)) ? 'pan' : 'orbit';
    }
  };
  const onUp = (e) => {
    if (dragging && !engine.playing && Math.hypot(e.clientX - downX, e.clientY - downY) < 5) {
      editorBridge?.onClick3D?.(e, cam, canvas);
    }
    dragging = false;
  };
  const onMove = (e) => {
    if (!dragging) return;
    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    lastX = e.clientX; lastY = e.clientY;

    if (dragMode === 'moveObj' || dragMode === 'rotObj' || dragMode === 'scaleObj') {
      const sel = editorBridge?.getSelectedNodes?.() || [];
      const rx = Math.cos(yaw), rz = -Math.sin(yaw);
      const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
      const moveScale = Math.max(0.015, camDist * 0.0028);
      for (const n of sel) {
        if (dragMode === 'moveObj') {
          if (e.shiftKey) {
            n.position.y -= dy * moveScale;
          } else {
            n.position.x += (rx * dx - fx * dy) * moveScale;
            n.position.z += (rz * dx - fz * dy) * moveScale;
          }
        } else if (dragMode === 'rotObj') {
          n.rotation.y += dx * 0.015;
          n.rotation.x += dy * 0.012;
        } else if (dragMode === 'scaleObj') {
          const factor = 1 + (dx - dy) * 0.008;
          n.scale.x = Math.max(0.15, n.scale.x * factor);
          n.scale.y = Math.max(0.15, n.scale.y * factor);
          n.scale.z = Math.max(0.15, n.scale.z * factor);
        }
        n.transform.dirty = true;
      }
      editorBridge?.onTransformed?.();
      return;
    }

    if (dragMode === 'pan' && !engine.playing) {
      const panSpeed = camDist * 0.0022;
      const rx = Math.cos(yaw), rz = -Math.sin(yaw);
      const ux = Math.sin(yaw) * Math.sin(pitch);
      const uy = Math.cos(pitch);
      const uz = Math.cos(yaw) * Math.sin(pitch);
      camTarget.x -= rx * dx * panSpeed - ux * dy * panSpeed;
      camTarget.y += uy * dy * panSpeed;
      camTarget.z -= rz * dx * panSpeed - uz * dy * panSpeed;
    } else {
      yaw -= dx * 0.0065;
      pitch = Math.max(-0.25, Math.min(1.42, pitch + dy * 0.0055));
    }
    if (!engine.playing) cam.orbit(camTarget, camDist, yaw, pitch);
  };
  const onWheel = (e) => {
    if (engine.playing) return;
    e.preventDefault();
    camDist = Math.max(2.5, Math.min(65, camDist * (e.deltaY > 0 ? 1.12 : 0.89)));
    cam.orbit(camTarget, camDist, yaw, pitch);
  };

  canvas?.addEventListener('mousedown', onDown);
  canvas?.addEventListener('wheel', onWheel, { passive: false });
  canvas?.addEventListener('contextmenu', onContext);
  if (typeof window !== 'undefined') {
    window.addEventListener('mouseup', onUp);
    window.addEventListener('mousemove', onMove);
  }

  const resetPlayer = () => {
    player.setPosition(0, 1.8, 0);
    rb.velocity.set(0, 0, 0);
    cc.grounded = false;
  };

  scene.onFixedUpdateFn = (dt) => {
    if (state !== 'playing') return;
    elapsed += dt;
    hitCooldown = Math.max(0, hitCooldown - dt);

    // Entrada de movimento relativa à câmera
    const moveZ = input.keyboard.getAxis('KeyS', 'KeyW') || input.keyboard.getAxis('ArrowDown', 'ArrowUp');
    const moveX = input.keyboard.getAxis('KeyA', 'KeyD') || input.keyboard.getAxis('ArrowLeft', 'ArrowRight');
    if (input.keyboard.isDown('KeyQ')) yaw += 2.0 * dt;
    if (input.keyboard.isDown('KeyE')) yaw -= 2.0 * dt;

    const fwdX = -Math.sin(yaw), fwdZ = -Math.cos(yaw);
    const rightX = Math.cos(yaw), rightZ = -Math.sin(yaw);
    let vx = fwdX * moveZ + rightX * moveX;
    let vz = fwdZ * moveZ + rightZ * moveX;
    const mag = Math.hypot(vx, vz);
    if (mag > 0.01) {
      vx = (vx / mag) * cc.speed;
      vz = (vz / mag) * cc.speed;
      player.setRotation(0, Math.atan2(-vx, -vz), 0);
    }

    // Gravidade e integração
    rb.velocity.y -= gravity * dt;
    player.position.x += vx * dt;
    player.position.z += vz * dt;
    player.position.y += rb.velocity.y * dt;

    // Colisão com plataformas flutuantes
    const px = player.position.x, pz = player.position.z;
    const footY = player.position.y - 0.88;
    let onGround = false;
    for (const p of platforms) {
      const hx = p.size.x * 0.5 + 0.3;
      const hz = p.size.z * 0.5 + 0.3;
      const topY = p.pos.y + p.size.y * 0.5;
      if (Math.abs(px - p.pos.x) <= hx && Math.abs(pz - p.pos.z) <= hz) {
        if (rb.velocity.y <= 0 && footY <= topY && footY >= topY - 1.1) {
          player.position.y = topY + 0.88;
          rb.velocity.y = 0;
          onGround = true;
          break;
        }
      }
    }
    cc.grounded = onGround;
    cc.updateCoyote(dt);

    // Pulo com coyote time
    if (input.keyboard.isDown('Space')) {
      if (cc.jump(gravity)) audio?.playSFX?.('jump');
    }

    // Queda no vazio
    if (player.position.y < -9) {
      hp = Math.max(0, hp - 25);
      audio?.playSFX?.('hit');
      cam.shake(0.45, 0.3);
      if (hp <= 0) state = 'gameover';
      else resetPlayer();
    }

    // Coletáveis
    for (const c of collectibles) {
      if (c.collected) continue;
      c.node.rotate('y', 2.4 * dt);
      c.node.position.y = c.baseY + Math.sin(elapsed * 3.5 + c.baseY) * 0.25;
      c.node.transform.dirty = true;
      const d = Math.hypot(
        c.node.position.x - player.position.x,
        c.node.position.y - player.position.y,
        c.node.position.z - player.position.z
      );
      if (d < 1.3) {
        c.collected = true;
        c.node.setVisible(false);
        score += 100;
        api.Game.setScore(score);
        audio?.playSFX?.('coin');
      }
    }

    // Inimigos (patrulha e perseguição)
    for (const e of enemies) {
      e.phase += dt * e.speed;
      const distPlayer = Math.hypot(player.position.x - e.node.position.x, player.position.z - e.node.position.z);
      if (distPlayer < 4.2 && Math.abs(player.position.y - e.homeY) < 2.2) {
        const dx = (player.position.x - e.node.position.x) / Math.max(0.1, distPlayer);
        const dz = (player.position.z - e.node.position.z) / Math.max(0.1, distPlayer);
        e.node.position.x += dx * 2.2 * dt;
        e.node.position.z += dz * 2.2 * dt;
      } else {
        e.node.position.x = e.homeX + Math.sin(e.phase) * e.radius;
        e.node.position.z = e.homeZ + Math.cos(e.phase * 0.7) * (e.radius * 0.35);
      }
      e.node.transform.dirty = true;
      if (distPlayer < 0.95 && Math.abs(player.position.y - e.node.position.y) < 1.2 && hitCooldown <= 0) {
        hp = Math.max(0, hp - 20);
        hitCooldown = 1.0;
        rb.velocity.y = 6.5;
        cam.shake(0.35, 0.25);
        audio?.playSFX?.('hit');
        if (hp <= 0) state = 'gameover';
      }
    }

    // Portal de vitória
    portal.rotate('z', 1.4 * dt);
    if (Math.hypot(player.position.x - portal.position.x, player.position.z - portal.position.z) < 2.2 && Math.abs(player.position.y - 5.6) < 2.5) {
      score += 500;
      state = 'victory';
      audio?.playSFX?.('win');
    }

    player.transform.dirty = true;
    cam.orbit(
      { x: player.position.x, y: player.position.y + 0.8, z: player.position.z },
      10.5, yaw, pitch
    );

    onHUD({ mode: '3D', title: 'Void Runner 3D', hp, score, time: elapsed, state });
  };

  // No modo editor (antes do Play), permite câmera livre WASD/QE + Orbitação + Pan + Zoom!
  scene.onUpdateFn = (dt) => {
    if (!engine.playing) {
      portal.rotate('z', 0.9 * dt);
      for (const c of collectibles) if (!c.collected) c.node.rotate('y', 1.4 * dt);

      const typing = typeof document !== 'undefined' && ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName);
      if (!typing && editorBridge?.isFreeFly?.() !== false) {
        const speed = (input.keyboard.isDown('ShiftLeft') || input.keyboard.isDown('ShiftRight') ? 18 : 8) * dt;
        const fwdX = -Math.sin(yaw), fwdZ = -Math.cos(yaw);
        const rightX = Math.cos(yaw), rightZ = -Math.sin(yaw);
        const mz = input.keyboard.getAxis('KeyS', 'KeyW');
        const mx = input.keyboard.getAxis('KeyA', 'KeyD');
        const my = input.keyboard.getAxis('KeyQ', 'KeyE');
        camTarget.x += (fwdX * mz + rightX * mx) * speed;
        camTarget.z += (fwdZ * mz + rightZ * mx) * speed;
        camTarget.y += my * speed;
      }
      cam.orbit(camTarget, camDist, yaw, pitch);
    }
  };

  engine.scenes.add('void3d', scene);
  engine.scenes.setActive('void3d');
  engine.mode = '3d';
  api.Game.setPlayer(player);
  api.Game.setScore(0);

  return {
    scene,
    focusOn(node) {
      if (!node) return;
      camTarget.x = node.position.x;
      camTarget.y = node.position.y;
      camTarget.z = node.position.z;
      camDist = Math.max(6, Math.min(camDist, 14));
      cam.orbit(camTarget, camDist, yaw, pitch);
    },
    getCameraState: () => ({ yaw, pitch, camDist, camTarget: { ...camTarget } }),
    cleanup() {
      canvas?.removeEventListener('mousedown', onDown);
      canvas?.removeEventListener('wheel', onWheel);
      canvas?.removeEventListener('contextmenu', onContext);
      if (typeof window !== 'undefined') {
        window.removeEventListener('mouseup', onUp);
        window.removeEventListener('mousemove', onMove);
      }
    },
    restart() {
      hp = 100; score = 0; elapsed = 0; state = 'playing'; hitCooldown = 0;
      collectibles.forEach((c) => { c.collected = false; c.node.setVisible(true); });
      resetPlayer();
    },
    getState: () => ({ hp, score, elapsed, state })
  };
}
