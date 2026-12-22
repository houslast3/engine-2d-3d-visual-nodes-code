// file: engine/games/test3d/scene.js
// Geração procedural de plataformas flutuantes, iluminação e coletáveis de Void Runner 3D.

import { Scene } from '../../scene/Scene.js';
import { Node } from '../../scene/Node.js';
import { PrimitiveFactory } from '../../geometry/PrimitiveFactory.js';
import { Material } from '../../render/MaterialLib.js';
import { LightingSystem } from '../../render/LightingSystem.js';
import { Color } from '../../math/Color.js';

export function buildVoidRunnerScene() {
  const scene = new Scene('Void Runner 3D');
  scene.backgroundColor = Color.hex('#0f1629');
  scene.fog = { enabled: true, color: Color.hex('#0f1629'), near: 36, far: 110 };

  // Iluminação
  const amb = new Node('Light', 'AmbientLight');
  amb.addComponent(LightingSystem.ambient('#6d82b8', 0.85));
  scene.add(amb);

  const dir = new Node('Light', 'KeyLight');
  const dl = LightingSystem.directional('#fff7eb', 1.35);
  dl.direction.set(0.55, 0.85, 0.45).normalize();
  dir.addComponent(dl);
  scene.add(dir);

  const accentLightNode = new Node('Light', 'CyberPointLight');
  accentLightNode.setPosition(0, 6, -10);
  accentLightNode.addComponent(LightingSystem.point('#7c5cff', 2.2, 26));
  scene.add(accentLightNode);

  // Plataformas flutuantes procedurais
  const specs = [
    { x: 0, y: 0, z: 0, sx: 8, sy: 0.6, sz: 8, color: '#1e293b' },
    { x: 0, y: 0.7, z: -10, sx: 6, sy: 0.6, sz: 6, color: '#243047' },
    { x: 6.5, y: 1.5, z: -17, sx: 5.5, sy: 0.6, sz: 5.5, color: '#1e3a5f' },
    { x: 0, y: 2.3, z: -24, sx: 6.5, sy: 0.6, sz: 6.5, color: '#243047' },
    { x: -6.5, y: 3.1, z: -31, sx: 5.5, sy: 0.6, sz: 5.5, color: '#2e1f47' },
    { x: 0, y: 3.8, z: -39, sx: 7.5, sy: 0.6, sz: 7.5, color: '#1b3a4b' },
    { x: 0, y: 4.5, z: -48, sx: 9, sy: 0.6, sz: 9, color: '#1f2937' }
  ];

  const platforms = [];
  const collectibles = [];

  specs.forEach((p, idx) => {
    const plat = new Node('Mesh', `Platform_${idx}`);
    plat.setTag('platform');
    plat.mesh = PrimitiveFactory.box(p.sx, p.sy, p.sz);
    plat.material = Material.standard({
      color: p.color,
      roughness: 0.55,
      metallic: 0.25,
      gridPattern: true
    });
    plat.setPosition(p.x, p.y, p.z);
    scene.add(plat);
    platforms.push({
      node: plat,
      pos: { x: p.x, y: p.y, z: p.z },
      size: { x: p.sx, y: p.sy, z: p.sz }
    });

    // Borda neon sutil
    const trim = new Node('Mesh', `PlatTrim_${idx}`);
    trim.mesh = PrimitiveFactory.box(p.sx + 0.12, 0.1, p.sz + 0.12);
    trim.material = Material.standard({
      color: idx === specs.length - 1 ? '#2ecc71' : '#4f8cff',
      emissive: idx === specs.length - 1 ? '#14532d' : '#1e3a8a',
      roughness: 0.3
    });
    trim.setPosition(p.x, p.y - p.sy * 0.45, p.z);
    scene.add(trim);

    // Coletável giratório
    const orb = new Node('Collectible', `CoreOrb_${idx}`);
    orb.setTag('collectible');
    orb.mesh = PrimitiveFactory.octahedron(0.45);
    orb.material = Material.standard({
      color: '#facc15',
      emissive: '#854d0e',
      roughness: 0.2,
      metallic: 0.7
    });
    orb.setPosition(p.x, p.y + 1.5, p.z);
    scene.add(orb);
    collectibles.push({ node: orb, baseY: p.y + 1.5, collected: false });
  });

  // Portal final na última plataforma
  const portal = new Node('Mesh', 'GoalPortal');
  portal.mesh = PrimitiveFactory.torus(1.9, 0.22, 24);
  portal.material = Material.standard({
    color: '#2ecc71',
    emissive: '#166534',
    roughness: 0.2,
    metallic: 0.6
  });
  portal.setPosition(0, 6.8, -50);
  scene.add(portal);

  // Cristais decorativos flutuantes
  for (let i = 0; i < 10; i++) {
    const c = new Node('Mesh', `SkyCrystal_${i}`);
    c.mesh = PrimitiveFactory.icosahedron(0.55 + (i % 3) * 0.3);
    c.material = Material.standard({
      color: i % 2 === 0 ? '#7c5cff' : '#38bdf8',
      emissive: i % 2 === 0 ? '#2e1065' : '#0c4a6e',
      roughness: 0.25,
      metallic: 0.6
    });
    c.setPosition((i % 2 === 0 ? -1 : 1) * (10 + (i % 4) * 3), 2 + (i % 5) * 2.2, -i * 5.2);
    scene.add(c);
  }

  return { scene, platforms, collectibles, portal };
}
