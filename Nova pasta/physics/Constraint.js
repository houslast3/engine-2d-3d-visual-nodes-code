// file: engine/physics/Constraint.js
// Restrições físicas entre dois corpos rígidos (itens 302–306).

export class Constraint {
  constructor(kind, a, b, params = {}) {
    this.kind = kind;
    this.a = a;
    this.b = b;
    this.params = params;
  }

  static distance(a, b, len = 1) { return new Constraint('distance', a, b, { len }); }
  static hinge(a, b, axis = [0, 1, 0]) { return new Constraint('hinge', a, b, { axis }); }
  static ball(a, b) { return new Constraint('ball', a, b); }
  static fixed(a, b) { return new Constraint('fixed', a, b); }
  static spring(a, b, stiff = 10, damp = 0.5) { return new Constraint('spring', a, b, { stiff, damp }); }
}

export default Constraint;
