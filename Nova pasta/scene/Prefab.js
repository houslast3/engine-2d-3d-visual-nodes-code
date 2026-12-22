// file: engine/scene/Prefab.js
// Sistema de prefabs reutilizáveis.

import { Node } from './Node.js';

export class Prefab {
  constructor(id, factory) {
    this.id = id;
    this.factory = factory;
  }

  instantiate(pos = null) {
    const node = typeof this.factory === 'function' ? this.factory() : new Node('Group', this.id);
    if (pos) node.setPosition(pos.x ?? pos[0] ?? 0, pos.y ?? pos[1] ?? 0, pos.z ?? pos[2] ?? 0);
    node.userData.prefabId = this.id;
    return node;
  }
}

export default Prefab;
