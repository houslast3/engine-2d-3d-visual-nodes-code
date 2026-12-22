// file: engine/scene/Group.js
// Grupo lógico de nós na cena.

import { Node } from './Node.js';

export class Group extends Node {
  constructor(name = 'Group') {
    super('Group', name);
  }
}

export default Group;
