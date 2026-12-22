// file: engine/games/fps_arena/fpsScene3D.js
// Cena 3D modular da arena FPS (paredes, coberturas, alvos/inimigos, munição, kits médicos e jogador 1ª pessoa).

import { Scene } from '../../scene/Scene.js';
import { Node } from '../../scene/Node.js';
import { Camera } from '../../scene/Camera.js';
import { PrimitiveFactory } from '../../geometry/PrimitiveFactory.js';
import { Material } from '../../render/MaterialLib.js';

export const ARENA_HALF = 18;

export function createFpsArenaScene() {
  const scene = new Scene('LLF Arena FPS (3D+2D)');
  scene.backgroundColor = { r: 0.04, g: 0.06, b: 0.13 };

  // Câmera em 1ª pessoa
  const cam = new Camera('perspective');
  cam.fov = 68;
  cam.position.set(0, 1.7, 10);
  cam.lookAt({ x: 0, y: 1.7, z: -10 });
  scene.activeCamera = cam;

  // Luz principal
  const light = new Node('Light', 'KeyLight');
  light.position.set(10, 18, 12);
  scene.add(light);

  // Nó lógico do Jogador 1ª pessoa (usado pelos nodes e pela Hierarquia)
  const player = new Node('Node', 'JogadorFPS');
  player.tag = 'player';
  player.position.set(0, 1.7, 10);
  player.userData = { yaw: 0, pitch: 0, vy: 0, grounded: true, recoil: 0, muzzle: 0, bob: 0, hitmarker: 0, dmgFlash: 0 };
  scene.add(player);

  // Chão da Arena
  const floor = new Node('Mesh', 'ChaoArena');
  floor.tag = 'ground';
  floor.mesh = PrimitiveFactory.box(ARENA_HALF * 2, 0.5, ARENA_HALF * 2);
  floor.material = Material.standard({ color: '#1e293b', roughness: 0.78, metalness: 0.12 });
  floor.position.set(0, -0.25, 0);
  scene.add(floor);

  // 4 Paredes perimetrais + faixas neon
  const wallSpecs = [
    ['ParedeNorte', 0, 2.2, -ARENA_HALF, ARENA_HALF * 2, 4.4, 0.8, '#0f172a', '#38bdf8', 0, 3.6, -ARENA_HALF + 0.45, ARENA_HALF * 2, 0.28, 0.15],
    ['ParedeSul',   0, 2.2,  ARENA_HALF, ARENA_HALF * 2, 4.4, 0.8, '#0f172a', '#6366f1', 0, 3.6,  ARENA_HALF - 0.45, ARENA_HALF * 2, 0.28, 0.15],
    ['ParedeLeste', ARENA_HALF, 2.2, 0, 0.8, 4.4, ARENA_HALF * 2, '#0f172a', '#22d3ee', ARENA_HALF - 0.45, 3.6, 0, 0.15, 0.28, ARENA_HALF * 2],
    ['ParedeOeste', -ARENA_HALF, 2.2, 0, 0.8, 4.4, ARENA_HALF * 2, '#0f172a', '#22d3ee', -ARENA_HALF + 0.45, 3.6, 0, 0.15, 0.28, ARENA_HALF * 2]
  ];
  wallSpecs.forEach(([name, x, y, z, w, h, d, col, em, nx, ny, nz, nw, nh, nd]) => {
    const wall = new Node('Mesh', name);
    wall.tag = 'wall';
    wall.mesh = PrimitiveFactory.box(w, h, d);
    wall.material = Material.standard({ color: col, roughness: 0.72, metalness: 0.2 });
    wall.position.set(x, y, z);
    scene.add(wall);

    const stripe = new Node('Mesh', `${name}_Neon`);
    stripe.tag = 'decor';
    stripe.mesh = PrimitiveFactory.box(nw, nh, nd);
    stripe.material = Material.standard({ color: em, emissive: em, roughness: 0.2 });
    stripe.position.set(nx, ny, nz);
    scene.add(stripe);
  });

  // 4 Pilares / Coberturas táticas
  const coverPos = [[-6.5, -3], [6.5, -3], [-6.5, 5], [6.5, 5]];
  coverPos.forEach(([cx, cz], i) => {
    const c = new Node('Mesh', `Cobertura_${i + 1}`);
    c.tag = 'wall';
    c.mesh = PrimitiveFactory.box(2.6, 2.4, 2.6);
    c.material = Material.standard({ color: '#334155', emissive: '#0f172a', roughness: 0.55, metalness: 0.3 });
    c.position.set(cx, 1.2, cz);
    scene.add(c);
  });

  // 6 Inimigos 3D (AlvoRobo)
  const enemyPos = [
    [-11, 1.5, -12], [0, 1.5, -13], [11, 1.5, -12],
    [-12, 1.5, 0],   [12, 1.5, 0],  [0, 1.5, -6]
  ];
  enemyPos.forEach(([ex, ey, ez], i) => {
    const en = new Node('Mesh', `AlvoRobo_${i + 1}`);
    en.tag = 'enemy';
    en.mesh = PrimitiveFactory.box(1.3, 2.1, 1.1);
    en.material = Material.standard({ color: '#ef4444', emissive: '#7f1d1d', roughness: 0.3, metalness: 0.4 });
    en.position.set(ex, ey, ez);
    en.userData = { hp: 2, maxHp: 2, startX: ex, startZ: ez, speed: 1.8 + (i % 3) * 0.45, flash: 0, hitCooldown: 0 };
    scene.add(en);
  });

  // 3 Caixas de Munição douradas
  const ammoPos = [[-11, 0.55, 8], [11, 0.55, 8], [0, 0.55, 2]];
  ammoPos.forEach(([ax, ay, az], i) => {
    const box = new Node('Mesh', `CaixaMunicao_${i + 1}`);
    box.tag = 'ammo';
    box.mesh = PrimitiveFactory.box(0.9, 0.7, 0.9);
    box.material = Material.standard({ color: '#facc15', emissive: '#854d0e', roughness: 0.25, metalness: 0.65 });
    box.position.set(ax, ay, az);
    scene.add(box);
  });

  // 2 Kits Médicos verdes
  const medPos = [[-13, 0.55, -6], [13, 0.55, -6]];
  medPos.forEach(([mx, my, mz], i) => {
    const med = new Node('Mesh', `KitMedico_${i + 1}`);
    med.tag = 'medkit';
    med.mesh = PrimitiveFactory.sphere(0.55, 14, 10);
    med.material = Material.standard({ color: '#22c55e', emissive: '#14532d', roughness: 0.25, metalness: 0.4 });
    med.position.set(mx, my, mz);
    scene.add(med);
  });

  return scene;
}
