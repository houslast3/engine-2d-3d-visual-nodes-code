// file: engine/games/test2d/player.js
// Jogador 2D com spritesheet procedural (idle/run/jump).

export function createPixelPlayer() {
  return {
    x: 60, y: 280, w: 28, h: 36,
    vx: 0, vy: 0,
    speed: 250, jumpVel: -490,
    grounded: false, facing: 1,
    animTime: 0, animState: 'idle',
    hp: 3, spawnX: 60, spawnY: 280
  };
}

export function drawProceduralPlayer(ctx, p, camX) {
  const sx = Math.round(p.x - camX);
  const sy = Math.round(p.y);
  const runBob = p.animState === 'run' ? Math.sin(p.animTime * 18) * 3 : 0;
  ctx.save();
  ctx.translate(sx + p.w * 0.5, sy + p.h * 0.5 + runBob);
  ctx.scale(p.facing, 1);

  // Corpo
  ctx.fillStyle = '#4f8cff';
  ctx.fillRect(-11, -12, 22, 22);
  // Cabeça/visor
  ctx.fillStyle = '#e6e9f0';
  ctx.fillRect(-9, -18, 18, 10);
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(0, -16, 8, 5);
  // Cachecol/capa
  ctx.fillStyle = '#7c5cff';
  ctx.fillRect(-15, -8, 6, 12 + (p.animState === 'jump' ? 4 : 0));
  // Pernas animadas
  const stride = p.animState === 'run' ? Math.sin(p.animTime * 18) * 6 : (p.animState === 'jump' ? 4 : 0);
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(-9 + stride, 10, 7, 8);
  ctx.fillRect(2 - stride, 10, 7, 8);
  ctx.restore();
}
