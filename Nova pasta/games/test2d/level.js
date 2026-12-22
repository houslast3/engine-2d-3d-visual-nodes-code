// file: engine/games/test2d/level.js
// Nível de Pixel Dash 2D com plataformas estáticas/móveis, moedas, inimigos, checkpoint e meta.

export function createPixelDashLevel() {
  return {
    worldWidth: 2200,
    platforms: [
      { x: 0, y: 360, w: 420, h: 90, type: 'solid' },
      { x: 480, y: 310, w: 150, h: 24, type: 'solid' },
      { x: 690, y: 260, w: 130, h: 22, type: 'moving', baseX: 690, range: 85, speed: 1.5 },
      { x: 960, y: 340, w: 320, h: 110, type: 'solid' },
      { x: 1340, y: 270, w: 140, h: 22, type: 'moving', baseY: 270, yRange: 55, speed: 1.8 },
      { x: 1550, y: 230, w: 160, h: 24, type: 'solid' },
      { x: 1770, y: 330, w: 420, h: 120, type: 'solid' }
    ],
    coins: [
      { x: 240, y: 320, got: false }, { x: 300, y: 320, got: false },
      { x: 540, y: 270, got: false }, { x: 750, y: 215, got: false },
      { x: 1050, y: 300, got: false }, { x: 1130, y: 300, got: false },
      { x: 1410, y: 190, got: false }, { x: 1620, y: 190, got: false },
      { x: 1860, y: 290, got: false }, { x: 1940, y: 290, got: false }
    ],
    enemies: [
      { x: 290, y: 332, w: 28, h: 28, minX: 160, maxX: 380, dir: 1, speed: 75 },
      { x: 1080, y: 312, w: 28, h: 28, minX: 970, maxX: 1240, dir: -1, speed: 95 },
      { x: 1870, y: 302, w: 28, h: 28, minX: 1790, maxX: 2020, dir: 1, speed: 105 }
    ],
    checkpoint: { x: 1020, y: 284, active: false },
    goal: { x: 2070, y: 246, w: 36, h: 84 }
  };
}
