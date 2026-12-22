// file: engine/draw2d/BezierDrawer.js
// Curvas paramétricas e caminhos (itens 21–40 do catálogo §7).

export function createBezierDrawer(getCtx, shapes) {
  return {
    bezier2(x0, y0, cx, cy, x1, y1, color = '#4f8cff', width = 2) {
      const c = getCtx(); if (!c) return;
      c.save(); c.strokeStyle = color; c.lineWidth = width;
      c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo(cx, cy, x1, y1); c.stroke(); c.restore();
    },
    bezier3(p0, c0, c1, p1, color = '#7c5cff', width = 2) {
      const c = getCtx(); if (!c) return;
      c.save(); c.strokeStyle = color; c.lineWidth = width; c.beginPath();
      c.moveTo(p0.x ?? p0[0], p0.y ?? p0[1]);
      c.bezierCurveTo(c0.x ?? c0[0], c0.y ?? c0[1], c1.x ?? c1[0], c1.y ?? c1[1], p1.x ?? p1[0], p1.y ?? p1[1]);
      c.stroke(); c.restore();
    },
    catmullRom(points = [], tension = 0.5, color = '#4f8cff', width = 2) {
      if (points.length < 2) return;
      const out = [];
      for (let i = 0; i < points.length - 1; i++) {
        const p0 = points[Math.max(0, i - 1)], p1 = points[i], p2 = points[i + 1], p3 = points[Math.min(points.length - 1, i + 2)];
        for (let s = 0; s < 12; s++) {
          const t = s / 12, t2 = t * t, t3 = t2 * t;
          const x = 0.5 * ((2 * (p1[0]??p1.x)) + (-(p0[0]??p0.x) + (p2[0]??p2.x)) * t * tension + (2*(p0[0]??p0.x) - 5*(p1[0]??p1.x) + 4*(p2[0]??p2.x) - (p3[0]??p3.x)) * t2 + (-(p0[0]??p0.x) + 3*(p1[0]??p1.x) - 3*(p2[0]??p2.x) + (p3[0]??p3.x)) * t3);
          const y = 0.5 * ((2 * (p1[1]??p1.y)) + (-(p0[1]??p0.y) + (p2[1]??p2.y)) * t * tension + (2*(p0[1]??p0.y) - 5*(p1[1]??p1.y) + 4*(p2[1]??p2.y) - (p3[1]??p3.y)) * t2 + (-(p0[1]??p0.y) + 3*(p1[1]??p1.y) - 3*(p2[1]??p2.y) + (p3[1]??p3.y)) * t3);
          out.push([x, y]);
        }
      }
      shapes.polyline(out, color, width, false);
    },
    bspline(points = [], color = '#38bdf8', width = 2) {
      shapes.polyline(points, color, width, false);
    },
    path(points = [], closed = false, fill = null, stroke = '#e6e9f0') {
      if (fill) shapes.polygon(points, fill, stroke, 1.5);
      else shapes.polyline(points, stroke, 1.5, closed);
    },
    curve(points = [], fill = null, stroke = '#4f8cff') {
      if (fill) shapes.polygon(points, fill, stroke, 1.5);
      else shapes.polyline(points, stroke, 2, false);
    },
    smoothPath(points = [], smoothness = 0.5) {
      const c = getCtx(); if (!c || points.length < 2) return;
      c.save(); c.strokeStyle = '#4f8cff'; c.lineWidth = 2; c.beginPath();
      c.moveTo(points[0][0] ?? points[0].x, points[0][1] ?? points[0].y);
      for (let i = 1; i < points.length - 1; i++) {
        const xc = ((points[i][0] ?? points[i].x) + (points[i + 1][0] ?? points[i + 1].x)) * 0.5;
        const yc = ((points[i][1] ?? points[i].y) + (points[i + 1][1] ?? points[i + 1].y)) * 0.5;
        c.quadraticCurveTo(points[i][0] ?? points[i].x, points[i][1] ?? points[i].y, xc, yc);
      }
      c.stroke(); c.restore();
      return smoothness;
    },
    arcPath(cx, cy, r, a0 = 0, a1 = Math.PI) {
      const pts = [];
      for (let i = 0; i <= 24; i++) {
        const a = a0 + (a1 - a0) * (i / 24);
        pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
      }
      return pts;
    },
    wave(x0, y0, w = 200, amp = 20, freq = 3, color = '#38bdf8', width = 2) {
      const pts = [];
      for (let i = 0; i <= 80; i++) {
        const t = i / 80;
        pts.push([x0 + w * t, y0 + Math.sin(t * freq * Math.PI * 2) * amp]);
      }
      shapes.polyline(pts, color, width, false);
    },
    sineWave(x0, y0, w = 200, amp = 20, freq = 3, phase = 0, color = '#7c5cff') {
      const pts = [];
      for (let i = 0; i <= 80; i++) {
        const t = i / 80;
        pts.push([x0 + w * t, y0 + Math.sin(t * freq * Math.PI * 2 + phase) * amp]);
      }
      shapes.polyline(pts, color, 2, false);
    },
    rose(cx, cy, r = 50, petals = 5, color = '#f472b6') {
      const pts = [];
      for (let i = 0; i <= 240; i++) {
        const a = (i / 240) * Math.PI * 2;
        const rad = r * Math.cos(petals * a);
        pts.push([cx + Math.cos(a) * rad, cy + Math.sin(a) * rad]);
      }
      shapes.polyline(pts, color, 2, true);
    },
    lissajous(cx, cy, a = 3, b = 2, delta = Math.PI / 2, steps = 200, color = '#2ecc71') {
      const pts = [];
      for (let i = 0; i <= steps; i++) {
        const t = (i / steps) * Math.PI * 2;
        pts.push([cx + Math.sin(a * t + delta) * 60, cy + Math.sin(b * t) * 60]);
      }
      shapes.polyline(pts, color, 2, true);
    },
    heart(cx, cy, size = 30, fill = '#ef4444', stroke = null) {
      const pts = this.heartPath(cx, cy, size, 60);
      shapes.polygon(pts, fill, stroke, 1.5);
    },
    heartPath(cx, cy, size = 30, steps = 60) {
      const pts = [];
      const s = size / 16;
      for (let i = 0; i <= steps; i++) {
        const t = (i / steps) * Math.PI * 2;
        const x = 16 * Math.pow(Math.sin(t), 3);
        const y = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
        pts.push([cx + x * s, cy + y * s]);
      }
      return pts;
    },
    infinity(cx, cy, size = 45, color = '#38bdf8') {
      const pts = [];
      for (let i = 0; i <= 120; i++) {
        const t = (i / 120) * Math.PI * 2;
        const d = 1 + Math.sin(t) * Math.sin(t);
        pts.push([cx + (size * Math.cos(t)) / d, cy + (size * Math.sin(t) * Math.cos(t)) / d]);
      }
      shapes.polyline(pts, color, 2.5, true);
    },
    mobius(size = 50, color = '#7c5cff') {
      this.infinity(size + 20, size + 20, size, color);
    },
    rose3D(size = 50, color = '#f472b6') {
      this.rose(size + 20, size + 20, size, 7, color);
    },
    hypotrochoid(cx, cy, R = 50, r = 18, d = 28, color = '#facc15') {
      const pts = [];
      for (let i = 0; i <= 360; i++) {
        const t = (i / 360) * Math.PI * 10;
        pts.push([
          cx + (R - r) * Math.cos(t) + d * Math.cos(((R - r) / r) * t),
          cy + (R - r) * Math.sin(t) - d * Math.sin(((R - r) / r) * t)
        ]);
      }
      shapes.polyline(pts, color, 1.5, false);
    },
    epitrochoid(cx, cy, R = 32, r = 12, d = 20, color = '#38bdf8') {
      const pts = [];
      for (let i = 0; i <= 360; i++) {
        const t = (i / 360) * Math.PI * 10;
        pts.push([
          cx + (R + r) * Math.cos(t) - d * Math.cos(((R + r) / r) * t),
          cy + (R + r) * Math.sin(t) - d * Math.sin(((R + r) / r) * t)
        ]);
      }
      shapes.polyline(pts, color, 1.5, false);
    },
    spirograph(cx, cy, R = 52, r = 20, d = 32, color = '#4f8cff') {
      this.hypotrochoid(cx, cy, R, r, d, color);
    }
  };
}

export default createBezierDrawer;
