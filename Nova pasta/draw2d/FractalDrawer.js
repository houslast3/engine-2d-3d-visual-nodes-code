// file: engine/draw2d/FractalDrawer.js
// Fractais e geração recursiva (itens 91–110: Draw.fractal.*).

import { Noise } from '../math/Noise.js';

export function createFractalDrawer(getCtx, shapes) {
  const F = {
    mandelbrot(cx = 0, cy = 0, zoom = 120, maxIter = 24, colorFn = null) {
      const c = getCtx(); if (!c) return;
      const fn = colorFn || ((i) => `hsl(${(i * 12) % 360},80%,${i === maxIter ? 8 : 55}%)`);
      const size = 160, step = 4;
      for (let py = 0; py < size; py += step) {
        for (let px = 0; px < size; px += step) {
          const x0 = (px - size / 2) / zoom + cx;
          const y0 = (py - size / 2) / zoom + cy;
          let x = 0, y = 0, iter = 0;
          while (x * x + y * y <= 4 && iter < maxIter) {
            const xt = x * x - y * y + x0; y = 2 * x * y + y0; x = xt; iter++;
          }
          c.fillStyle = fn(iter); c.fillRect(px, py, step, step);
        }
      }
    },
    julia(cx = -0.7, cy = 0.27015, zoom = 80, maxIter = 24, colorFn = null) {
      const c = getCtx(); if (!c) return;
      const fn = colorFn || ((i) => `hsl(${210 + i * 7},85%,${i === maxIter ? 8 : 55}%)`);
      const size = 160, step = 4;
      for (let py = 0; py < size; py += step) {
        for (let px = 0; px < size; px += step) {
          let x = (px - size / 2) / zoom;
          let y = (py - size / 2) / zoom;
          let iter = 0;
          while (x * x + y * y <= 4 && iter < maxIter) {
            const xt = x * x - y * y + cx; y = 2 * x * y + cy; x = xt; iter++;
          }
          c.fillStyle = fn(iter); c.fillRect(px, py, step, step);
        }
      }
    },
    sierpinski(cx, cy, size = 80, depth = 3, color = '#4f8cff') {
      if (depth <= 0) {
        shapes.triangle([cx, cy - size / 2], [cx - size / 2, cy + size / 2], [cx + size / 2, cy + size / 2], color);
        return;
      }
      const hs = size / 2;
      F.sierpinski(cx, cy - hs / 2, hs, depth - 1, color);
      F.sierpinski(cx - hs / 2, cy + hs / 2, hs, depth - 1, color);
      F.sierpinski(cx + hs / 2, cy + hs / 2, hs, depth - 1, color);
    },
    koch(cx, cy, size = 90, depth = 2, color = '#38bdf8') {
      const seg = (x1, y1, x2, y2, d) => {
        if (d <= 0) { shapes.line(x1, y1, x2, y2, color, 1.5); return; }
        const dx = (x2 - x1) / 3, dy = (y2 - y1) / 3;
        const ax = x1 + dx, ay = y1 + dy;
        const bx = x1 + 2 * dx, by = y1 + 2 * dy;
        const px = (ax + bx) / 2 - (Math.sqrt(3) / 2) * (by - ay);
        const py = (ay + by) / 2 + (Math.sqrt(3) / 2) * (bx - ax);
        seg(x1, y1, ax, ay, d - 1); seg(ax, ay, px, py, d - 1); seg(px, py, bx, by, d - 1); seg(bx, by, x2, y2, d - 1);
      };
      seg(cx - size / 2, cy, cx + size / 2, cy, depth);
    },
    dragon(cx, cy, size = 60, depth = 6, color = '#7c5cff') {
      const pts = [[cx - size / 2, cy], [cx + size / 2, cy]];
      let cur = pts;
      for (let d = 0; d < Math.min(10, depth); d++) {
        const next = [cur[0]];
        for (let i = 0; i < cur.length - 1; i++) {
          const [x1, y1] = cur[i], [x2, y2] = cur[i + 1];
          const dir = i % 2 === 0 ? 1 : -1;
          next.push([(x1 + x2) / 2 - dir * (y2 - y1) / 2, (y1 + y2) / 2 + dir * (x2 - x1) / 2]);
          next.push(cur[i + 1]);
        }
        cur = next;
      }
      shapes.polyline(cur, color, 1.5, false);
    },
    tree(cx, cy, size = 40, depth = 5, angle = 0.45, color = '#2ecc71') {
      const branch = (x, y, len, ang, d) => {
        if (d <= 0) return;
        const x2 = x + Math.sin(ang) * len;
        const y2 = y - Math.cos(ang) * len;
        shapes.line(x, y, x2, y2, color, Math.max(1, d * 0.6));
        branch(x2, y2, len * 0.72, ang - angle, d - 1);
        branch(x2, y2, len * 0.72, ang + angle, d - 1);
      };
      branch(cx, cy, size, 0, Math.min(8, depth));
    },
    fern(x, y, size = 50, depth = 5, color = '#22c55e') {
      F.tree(x, y, size, depth, 0.55, color);
    },
    leaf(x, y, size = 40, depth = 4, color = '#4ade80') {
      F.tree(x, y, size, depth, 0.35, color);
    },
    barnsley(x = 120, y = 160, size = 20, iters = 600, color = '#22c55e') {
      const c = getCtx(); if (!c) return;
      c.fillStyle = color;
      let px = 0, py = 0;
      for (let i = 0; i < iters; i++) {
        const r = Math.random();
        let nx, ny;
        if (r < 0.01) { nx = 0; ny = 0.16 * py; }
        else if (r < 0.86) { nx = 0.85 * px + 0.04 * py; ny = -0.04 * px + 0.85 * py + 1.6; }
        else if (r < 0.93) { nx = 0.2 * px - 0.26 * py; ny = 0.23 * px + 0.22 * py + 1.6; }
        else { nx = -0.15 * px + 0.28 * py; ny = 0.26 * px + 0.24 * py + 0.44; }
        px = nx; py = ny;
        c.fillRect(x + px * size * 0.5, y - py * size * 0.5, 1.5, 1.5);
      }
    },
    lsystem(axiom = 'F', rules = { F: 'F+F-F' }, depth = 2, angle = 0.5, start = [60, 120], color = '#4f8cff') {
      let str = axiom;
      for (let i = 0; i < Math.min(4, depth); i++) {
        str = str.split('').map((ch) => rules[ch] || ch).join('');
      }
      let x = start[0], y = start[1], a = -Math.PI / 2;
      const pts = [[x, y]];
      const step = 8;
      for (const ch of str) {
        if (ch === 'F') { x += Math.cos(a) * step; y += Math.sin(a) * step; pts.push([x, y]); }
        else if (ch === '+') a += angle;
        else if (ch === '-') a -= angle;
      }
      shapes.polyline(pts, color, 1.5, false);
    },
    terrain(x, y, w = 160, h = 80, seed = 1, colorFn = null) {
      const fn = colorFn || ((v) => `rgb(${Math.round(v * 80)},${Math.round(v * 180)},${Math.round(120 + v * 100)})`);
      const c = getCtx(); if (!c) return;
      for (let py = 0; py < h; py += 4) {
        for (let px = 0; px < w; px += 4) {
          const v = (Noise.fbm(px * 0.06 + seed, py * 0.06, 0, 3) + 1) * 0.5;
          c.fillStyle = fn(v); c.fillRect(x + px, y + py, 4, 4);
        }
      }
    },
    cloud(x, y, w = 160, h = 80, seed = 4, colorFn = null) {
      F.terrain(x, y, w, h, seed, colorFn || ((v) => `rgba(226,232,240,${v.toFixed(2)})`));
    },
    plant(x, y, size = 40, depth = 4, color = '#4ade80') { F.tree(x, y, size, depth, 0.4, color); },
    coral(x, y, size = 35, depth = 4, color = '#fb7185') { F.tree(x, y, size, depth, 0.65, color); },
    spiral(x, y, size = 50, depth = 4, color = '#a78bfa') { shapes.spiral(x, y, 2, size, Math.max(2, depth), color, 1.5); },
    carpet(x, y, size = 90, depth = 2, color = '#4f8cff') {
      if (depth <= 0) { shapes.rect(x, y, size, size, color); return; }
      const s = size / 3;
      for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
        if (r === 1 && c === 1) continue;
        F.carpet(x + c * s, y + r * s, s, depth - 1, color);
      }
    },
    circle(x, y, size = 48, depth = 3, color = '#38bdf8') {
      if (depth <= 0 || size < 3) return;
      shapes.circle(x, y, size, null, color, 1);
      F.circle(x - size / 2, y, size / 2, depth - 1, color);
      F.circle(x + size / 2, y, size / 2, depth - 1, color);
    },
    hexaflake(x, y, size = 48, depth = 2, color = '#7c5cff') {
      if (depth <= 0) { shapes.regularPolygon(x, y, size, 6, null, color); return; }
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        F.hexaflake(x + Math.cos(a) * size * 0.66, y + Math.sin(a) * size * 0.66, size / 3, depth - 1, color);
      }
      F.hexaflake(x, y, size / 3, depth - 1, color);
    },
    arrowhead(x, y, size = 70, depth = 3, color = '#facc15') { F.sierpinski(x, y, size, depth, color); },
    peano(x, y, size = 70, depth = 2, color = '#38bdf8') { F.koch(x, y, size, depth, color); }
  };
  return F;
}

export default createFractalDrawer;
