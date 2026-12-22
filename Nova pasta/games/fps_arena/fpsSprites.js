// file: engine/games/fps_arena/fpsSprites.js
// Sprites pixel-art 16x16 da arma em 1ª pessoa para o "LLF Arena FPS (3D+2D)".
// Usados simultaneamente no Sprite Editor (aba "Sprites & Tiles") e desenhados na camada 2D do jogo!

export function drawFpsWeaponFrame(canvas, firing = false) {
  const ctx = canvas.getContext('2d');
  const s = canvas.width || 16;
  ctx.clearRect(0, 0, s, s);

  const px = (x, y, w, h, color) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  };

  // Muzzle flash (clarão do disparo no Frame 2)
  if (firing) {
    px(5, 0, 6, 4, '#facc15');
    px(6, 1, 4, 3, '#f97316');
    px(7, 2, 2, 2, '#ffffff');
    px(4, 2, 1, 1, '#fef08a');
    px(11, 2, 1, 1, '#fef08a');
  }

  // Cano da arma / trilho superior
  px(6, firing ? 4 : 3, 4, 6, '#334155');
  px(7, firing ? 4 : 3, 2, 6, '#64748b');
  px(6, firing ? 5 : 4, 4, 1, '#38bdf8'); // mira neon ciano

  // Corpo principal (blaster)
  px(5, 9, 6, 4, '#1e293b');
  px(6, 9, 4, 3, '#475569');
  px(7, 10, 2, 1, '#38bdf8'); // indicador de energia

  // Cabo / empunhadura
  px(6, 13, 4, 3, '#0f172a');
  px(7, 13, 2, 2, '#334155');

  // Mão/luva segurando
  px(4, 12, 2, 4, '#1d4ed8');
  px(10, 12, 2, 4, '#1d4ed8');
  px(4, 12, 2, 1, '#60a5fa');
  px(10, 12, 2, 1, '#60a5fa');
}

export function createFpsWeaponDataUrls() {
  if (typeof document === 'undefined') return { idle: '', fire: '' };
  const c1 = document.createElement('canvas'); c1.width = 16; c1.height = 16;
  const c2 = document.createElement('canvas'); c2.width = 16; c2.height = 16;
  drawFpsWeaponFrame(c1, false);
  drawFpsWeaponFrame(c2, true);
  return {
    idle: c1.toDataURL('image/png'),
    fire: c2.toDataURL('image/png')
  };
}
