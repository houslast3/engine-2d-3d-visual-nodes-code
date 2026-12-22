// file: engine/draw2d/IsoDrawer.js
// Helpers para projeção isométrica 2.5D.
export function toIso(x, y, z = 0) {
  return { x: (x - y) * 0.866, y: (x + y) * 0.5 - z };
}
export default { toIso };
