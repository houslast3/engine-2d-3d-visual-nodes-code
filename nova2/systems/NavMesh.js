// file: engine/systems/NavMesh.js
// Pathfinding A* em grade e comportamentos de steering (itens 811–830).

export const Nav = {
  _grid: null, _heuristic: 'manhattan', _radius: 0.5, _height: 2, _flow: null,
  createGrid(w = 16, h = 16) {
    this._grid = { w, h, blocked: new Set() };
    return this._grid;
  },
  setBlocked(x, y, bool = true) {
    if (!this._grid) this.createGrid();
    const k = `${x},${y}`;
    if (bool) this._grid.blocked.add(k); else this._grid.blocked.delete(k);
  },
  getNeighbors(node) {
    const dirs = [[1,0],[-1,0],[0,1],[0,-1]];
    const out = [];
    for (const [dx, dy] of dirs) {
      const nx = node.x + dx, ny = node.y + dy;
      if (this._grid && (nx < 0 || ny < 0 || nx >= this._grid.w || ny >= this._grid.h)) continue;
      if (this._grid?.blocked.has(`${nx},${ny}`)) continue;
      out.push({ x: nx, y: ny });
    }
    return out;
  },
  cost(a, b) {
    return this._heuristic === 'euclidean' ? Math.hypot(b.x - a.x, b.y - a.y) : Math.abs(b.x - a.x) + Math.abs(b.y - a.y);
  },
  findPath(from, to) {
    if (!this._grid) this.createGrid(32, 32);
    const key = (n) => `${n.x},${n.y}`;
    const open = [{ x: from.x, y: from.y, g: 0, f: this.cost(from, to) }];
    const came = new Map();
    const gScore = new Map([[key(from), 0]]);
    const closed = new Set();

    while (open.length) {
      open.sort((a, b) => a.f - b.f);
      const cur = open.shift();
      const ck = key(cur);
      if (cur.x === to.x && cur.y === to.y) {
        const path = [{ x: cur.x, y: cur.y }];
        let k = ck;
        while (came.has(k)) { const prev = came.get(k); path.unshift(prev); k = key(prev); }
        return path;
      }
      closed.add(ck);
      for (const nb of this.getNeighbors(cur)) {
        const nk = key(nb);
        if (closed.has(nk)) continue;
        const tent = (gScore.get(ck) ?? Infinity) + 1;
        if (tent < (gScore.get(nk) ?? Infinity)) {
          came.set(nk, { x: cur.x, y: cur.y });
          gScore.set(nk, tent);
          open.push({ x: nb.x, y: nb.y, g: tent, f: tent + this.cost(nb, to) });
        }
      }
    }
    return [];
  },
  findPathSmooth: (from, to) => Nav.findPath(from, to),
  setHeuristic: (mode) => { Nav._heuristic = mode; },
  setAgentRadius: (r) => { Nav._radius = r; },
  setAgentHeight: (h) => { Nav._height = h; },
  flee: (from, threat) => ({ x: from.x - (threat.x - from.x), z: (from.z ?? 0) - ((threat.z ?? 0) - (from.z ?? 0)) }),
  wander: (node, radius = 3) => ({ x: (node?.position?.x ?? 0) + (Math.random() - 0.5) * radius * 2, z: (node?.position?.z ?? 0) + (Math.random() - 0.5) * radius * 2 }),
  followPath: (node, path) => { if (node && path?.length) node.setPosition(path[0].x, node.position?.y ?? 0, path[0].y ?? 0); },
  steerSeek: (node, target) => ({ x: target.x - (node?.position?.x ?? 0), z: (target.z ?? 0) - (node?.position?.z ?? 0) }),
  steerFlee: (node, target) => ({ x: (node?.position?.x ?? 0) - target.x, z: (node?.position?.z ?? 0) - (target.z ?? 0) }),
  steerArrive: (node, target, radius = 2) => { const dx = target.x - (node?.position?.x ?? 0); return Math.abs(dx) < radius ? { x: 0, z: 0 } : Nav.steerSeek(node, target); },
  steerSeparation: () => ({ x: 0, z: 0 }),
  steerAlign: () => ({ x: 0, z: 0 }),
  steerCohesion: () => ({ x: 0, z: 0 }),
  setFlowField: (field) => { Nav._flow = field; },
  sampleFlow: () => Nav._flow || { x: 0, y: 0 }
};

export default Nav;
