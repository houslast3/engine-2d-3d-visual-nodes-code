// file: engine/games/test3d/enemies.js
// Inimigos esféricos que patrulham plataformas e perseguem o jogador próximo.

import { Node } from '../../scene/Node.js';
import { PrimitiveFactory } from '../../geometry/PrimitiveFactory.js';
import { Material } from '../../render/MaterialLib.js';

export function spawnVoidEnemies(scene, platforms) {
  const enemies = [];
  for (let i = 1; i < platforms.length; i += 2) {
    const plat = platforms[i];
    const e = new Node('Enemy', `Sentinel_${i}`);
    e.setTag('enemy');
    e.mesh = PrimitiveFactory.sphere(0.48, 16);
    e.material = Material.standard({
      color: '#ef4444',
      emissive: '#7f1d1d',
      roughness: 0.35,
      metallic: 0.5
    });
    const base = plat.pos;
    e.setPosition(base.x, base.y + 0.95, base.z);
    scene.add(e);
    enemies.push({
      node: e,
      homeX: base.x,
      homeY: base.y + 0.95,
      homeZ: base.z,
      radius: Math.max(1.2, plat.size.x * 0.35),
      phase: i * 1.3,
      speed: 1.6 + (i % 3) * 0.35
    });
  }
  return enemies;
}
