// file: engine/games/test3d/player.js
// Controlador do jogador cápsula de Void Runner 3D (WASD + pulo com coyote time).

import { Node } from '../../scene/Node.js';
import { PrimitiveFactory } from '../../geometry/PrimitiveFactory.js';
import { Material } from '../../render/MaterialLib.js';
import { CharacterController } from '../../physics/CharacterController.js';
import { Rigidbody } from '../../physics/Rigidbody.js';
import { Collider } from '../../physics/Collider.js';

export function createVoidPlayer(scene, startPos = { x: 0, y: 2.2, z: 0 }) {
  const player = new Node('Player', 'VoidRunnerPlayer');
  player.setTag('player');
  player.mesh = PrimitiveFactory.capsule(0.42, 0.9, 16);
  player.material = Material.standard({
    color: '#4f8cff',
    emissive: '#102a66',
    roughness: 0.28,
    metallic: 0.45
  });
  player.setPosition(startPos.x, startPos.y, startPos.z);

  const rb = Rigidbody.create(1);
  rb.setDamping(1.8, 0.1);
  const col = Collider.box([0.85, 1.75, 0.85]);
  const cc = CharacterController.create();
  cc.setSpeed(7.5).setJumpHeight(2.9);

  player.addComponent(rb);
  player.addComponent(col);
  player.addComponent(cc);

  // Visor luminoso para leitura de direção
  const visor = new Node('Mesh', 'PlayerVisor');
  visor.mesh = PrimitiveFactory.box(0.55, 0.18, 0.22);
  visor.material = Material.standard({ color: '#7dd3fc', emissive: '#38bdf8', roughness: 0.2 });
  visor.setPosition(0, 0.45, -0.36);
  player.addChild(visor);

  scene.add(player);
  return { node: player, rb, cc };
}
