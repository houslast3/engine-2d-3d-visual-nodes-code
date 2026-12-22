// file: engine/draw2d/ProceduralDrawer.js
// Padrões e texturas procedurais (itens 76–90: Draw.pattern.*).

import { Noise } from '../math/Noise.js';

export function createProceduralDrawer(getCtx, shapes) {
  return {
    stripes(x, y, w, h, angle = 0.5, colors = ['#1e293b', '#334155']) {
      const c = getCtx(); if (!c) return;
      c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip();
      c.fillStyle = colors[0]; c.fillRect(x, y, w, h);
      c.fillStyle = colors[1] || '#4f8cff';
      c.translate(x + w / 2, y + h / 2); c.rotate(angle);
      for (let i = -w; i < w; i += 16) c.fillRect(i, -h, 8, h * 2);
      c.restore();
    },
    checks(x, y, w, h, size = 16, colors = ['#171b26', '#2a3042']) {
      const c = getCtx(); if (!c) return;
      for (let py = 0; py < h; py += size) {
        for (let px = 0; px < w; px += size) {
          const i = ((px / size) + (py / size)) % 2;
          c.fillStyle = colors[Math.floor(i)] || colors[0];
          c.fillRect(x + px, y + py, size, size);
        }
      }
    },
    dots(x, y, w, h, size = 16, colors = ['#11141c', '#4f8cff']) {
      shapes.rect(x, y, w, h, colors[0]);
      for (let py = size / 2; py < h; py += size) {
        for (let px = size / 2; px < w; px += size) shapes.circle(x + px, y + py, size * 0.2, colors[1] || '#4f8cff');
      }
    },
    zigzag(x, y, w, h, amp = 8, colors = ['#11141c', '#7c5cff']) {
      shapes.rect(x, y, w, h, colors[0]);
      for (let py = amp; py < h; py += amp * 2.5) {
        const pts = [];
        for (let px = 0; px <= w; px += amp) pts.push([x + px, y + py + ((px / amp) % 2 === 0 ? -amp / 2 : amp / 2)]);
        shapes.polyline(pts, colors[1] || '#7c5cff', 2, false);
      }
    },
    waves(x, y, w, h, amp = 6, freq = 4, colors = ['#0f172a', '#38bdf8']) {
      shapes.rect(x, y, w, h, colors[0]);
      for (let py = 12; py < h; py += 16) {
        const pts = [];
        for (let i = 0; i <= 40; i++) {
          const t = i / 40;
          pts.push([x + t * w, y + py + Math.sin(t * freq * Math.PI * 2) * amp]);
        }
        shapes.polyline(pts, colors[1] || '#38bdf8', 1.5, false);
      }
    },
    hex(x, y, w, h, size = 14, colors = ['#11141c', '#2a3042']) {
      shapes.rect(x, y, w, h, colors[0]);
      for (let py = size; py < h; py += size * 1.8) {
        for (let px = size; px < w; px += size * 2) shapes.regularPolygon(x + px, y + py, size * 0.75, 6, null, colors[1] || '#4f8cff');
      }
    },
    triangles(x, y, w, h, size = 18, colors = ['#171b26', '#3b82f6']) {
      shapes.rect(x, y, w, h, colors[0]);
      for (let py = 0; py < h; py += size) {
        for (let px = 0; px < w; px += size) shapes.triangle([x + px, y + py + size], [x + px + size, y + py + size], [x + px + size / 2, y + py], colors[1] || '#4f8cff');
      }
    },
    brick(x, y, w, h, size = 20, colors = ['#1e293b', '#7f1d1d']) {
      shapes.rect(x, y, w, h, colors[0]);
      for (let row = 0; row * size < h; row++) {
        const off = row % 2 ? size : 0;
        for (let px = -off; px < w; px += size * 2) shapes.rect(x + px + 1, y + row * size + 1, size * 2 - 2, size - 2, colors[1] || '#7f1d1d');
      }
    },
    marble(x, y, w, h, colors = ['#1e293b', '#e2e8f0'], seed = 1) {
      const c = getCtx(); if (!c) return;
      const step = 4;
      for (let py = 0; py < h; py += step) {
        for (let px = 0; px < w; px += step) {
          const v = Math.abs(Math.sin((px + py) * 0.04 + Noise.perlin(px * 0.05 + seed, py * 0.05, 0) * 4));
          c.fillStyle = v > 0.5 ? colors[1] : colors[0];
          c.fillRect(x + px, y + py, step, step);
        }
      }
    },
    wood(x, y, w, h, colors = ['#451a03', '#78350f'], seed = 1) {
      const c = getCtx(); if (!c) return;
      for (let py = 0; py < h; py += 3) {
        const v = Math.sin(py * 0.15 + Noise.perlin(py * 0.05, seed, 0) * 3) > 0;
        c.fillStyle = v ? colors[1] : colors[0];
        c.fillRect(x, y + py, w, 3);
      }
    },
    terrain(x, y, w, h, colors = ['#1e3a8a', '#22c55e', '#94a3b8'], seed = 2) {
      const c = getCtx(); if (!c) return;
      const step = 4;
      for (let py = 0; py < h; py += step) {
        for (let px = 0; px < w; px += step) {
          const v = (Noise.fbm(px * 0.05 + seed, py * 0.05, 0, 3) + 1) * 0.5;
          c.fillStyle = v < 0.42 ? colors[0] : v < 0.72 ? (colors[1] || '#22c55e') : (colors[2] || '#e2e8f0');
          c.fillRect(x + px, y + py, step, step);
        }
      }
    },
    clouds(x, y, w, h, colors = ['#0f172a', '#cbd5e1'], seed = 3) {
      this.terrain(x, y, w, h, [colors[0], colors[1] || '#cbd5e1', '#ffffff'], seed);
    },
    noise(x, y, w, h, intensity = 0.5, colors = ['#0b0d12', '#e6e9f0']) {
      const c = getCtx(); if (!c) return;
      const step = 4;
      for (let py = 0; py < h; py += step) {
        for (let px = 0; px < w; px += step) {
          const v = Noise.value(px, py, intensity);
          c.fillStyle = v > 1 - intensity ? colors[1] : colors[0];
          c.fillRect(x + px, y + py, step, step);
        }
      }
    },
    weave(x, y, w, h, size = 12, colors = ['#1e293b', '#475569']) {
      this.checks(x, y, w, h, size, colors);
    },
    argyle(x, y, w, h, size = 20, colors = ['#171b26', '#7c5cff']) {
      shapes.rect(x, y, w, h, colors[0]);
      for (let py = 0; py < h; py += size) {
        for (let px = 0; px < w; px += size) {
          shapes.polygon([[x + px + size / 2, y + py], [x + px + size, y + py + size / 2], [x + px + size / 2, y + py + size], [x + px, y + py + size / 2]], colors[1] || '#7c5cff');
        }
      }
    }
  };
}

export default createProceduralDrawer;
