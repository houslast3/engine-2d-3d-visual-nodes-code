// file: engine/draw2d/ShapeDrawer.js
// Primitivas básicas (1–20) e formas complexas (56–75) do catálogo §7.

function applyStyle(ctx, fill, stroke, width = 1) {
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = width; ctx.stroke(); }
}

export function createShapeDrawer(getCtx) {
  const S = {
    // 1–20: Primitivas básicas
    point(x, y, color = '#4f8cff', size = 3) {
      const c = getCtx(); if (!c) return;
      c.fillStyle = color;
      c.beginPath(); c.arc(x, y, size, 0, Math.PI * 2); c.fill();
    },
    line(x1, y1, x2, y2, color = '#e6e9f0', width = 2) {
      const c = getCtx(); if (!c) return;
      c.save(); c.strokeStyle = color; c.lineWidth = width;
      c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); c.restore();
    },
    dashedLine(x1, y1, x2, y2, color = '#e6e9f0', width = 2, dash = [6, 4]) {
      const c = getCtx(); if (!c) return;
      c.save(); c.setLineDash(dash); c.strokeStyle = color; c.lineWidth = width;
      c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); c.restore();
    },
    polyline(points = [], color = '#4f8cff', width = 2, closed = false) {
      const c = getCtx(); if (!c || !points.length) return;
      c.save(); c.strokeStyle = color; c.lineWidth = width; c.beginPath();
      c.moveTo(points[0].x ?? points[0][0], points[0].y ?? points[0][1]);
      for (let i = 1; i < points.length; i++) c.lineTo(points[i].x ?? points[i][0], points[i].y ?? points[i][1]);
      if (closed) c.closePath();
      c.stroke(); c.restore();
    },
    polygon(points = [], fill = '#4f8cff', stroke = null, width = 1) {
      const c = getCtx(); if (!c || !points.length) return;
      c.save(); c.beginPath();
      c.moveTo(points[0].x ?? points[0][0], points[0].y ?? points[0][1]);
      for (let i = 1; i < points.length; i++) c.lineTo(points[i].x ?? points[i][0], points[i].y ?? points[i][1]);
      c.closePath(); applyStyle(c, fill, stroke, width); c.restore();
    },
    rect(x, y, w, h, fill = '#4f8cff', stroke = null, width = 1) {
      const c = getCtx(); if (!c) return;
      c.save(); c.beginPath(); c.rect(x, y, w, h); applyStyle(c, fill, stroke, width); c.restore();
    },
    rectRounded(x, y, w, h, r = 8, fill = '#4f8cff', stroke = null) {
      const c = getCtx(); if (!c) return;
      const rad = Math.min(r, w / 2, h / 2);
      c.save(); c.beginPath();
      c.moveTo(x + rad, y);
      c.arcTo(x + w, y, x + w, y + h, rad);
      c.arcTo(x + w, y + h, x, y + h, rad);
      c.arcTo(x, y + h, x, y, rad);
      c.arcTo(x, y, x + w, y, rad);
      c.closePath(); applyStyle(c, fill, stroke, 1); c.restore();
    },
    circle(cx, cy, r, fill = '#4f8cff', stroke = null, width = 1) {
      const c = getCtx(); if (!c) return;
      c.save(); c.beginPath(); c.arc(cx, cy, r, 0, Math.PI * 2); applyStyle(c, fill, stroke, width); c.restore();
    },
    ellipse(cx, cy, rx, ry, rotation = 0, fill = '#4f8cff', stroke = null) {
      const c = getCtx(); if (!c) return;
      c.save(); c.beginPath(); c.ellipse(cx, cy, rx, ry, rotation, 0, Math.PI * 2); applyStyle(c, fill, stroke, 1); c.restore();
    },
    arc(cx, cy, r, a0 = 0, a1 = Math.PI, fill = null, stroke = '#4f8cff', width = 2) {
      const c = getCtx(); if (!c) return;
      c.save(); c.beginPath(); c.arc(cx, cy, r, a0, a1); applyStyle(c, fill, stroke, width); c.restore();
    },
    pie(cx, cy, r, a0 = 0, a1 = Math.PI / 2, fill = '#4f8cff', stroke = null) {
      const c = getCtx(); if (!c) return;
      c.save(); c.beginPath(); c.moveTo(cx, cy); c.arc(cx, cy, r, a0, a1); c.closePath(); applyStyle(c, fill, stroke, 1); c.restore();
    },
    sector(cx, cy, r, a0 = 0, a1 = Math.PI / 2, fill = '#7c5cff') {
      S.pie(cx, cy, r, a0, a1, fill, null);
    },
    ring(cx, cy, rInner, rOuter, fill = '#4f8cff') {
      const c = getCtx(); if (!c) return;
      c.save(); c.fillStyle = fill; c.beginPath();
      c.arc(cx, cy, rOuter, 0, Math.PI * 2, false);
      c.arc(cx, cy, rInner, 0, Math.PI * 2, true);
      c.fill(); c.restore();
    },
    star(cx, cy, r, points = 5, innerRatio = 0.45, fill = '#f1c40f', stroke = null) {
      const pts = [];
      for (let i = 0; i < points * 2; i++) {
        const rad = i % 2 === 0 ? r : r * innerRatio;
        const a = (i / (points * 2)) * Math.PI * 2 - Math.PI / 2;
        pts.push([cx + Math.cos(a) * rad, cy + Math.sin(a) * rad]);
      }
      S.polygon(pts, fill, stroke, 1);
    },
    triangle(p1, p2, p3, fill = '#4f8cff', stroke = null) {
      S.polygon([p1, p2, p3], fill, stroke, 1);
    },
    quad(p1, p2, p3, p4, fill = '#4f8cff', stroke = null) {
      S.polygon([p1, p2, p3, p4], fill, stroke, 1);
    },
    regularPolygon(cx, cy, r, sides = 6, fill = '#7c5cff', stroke = null) {
      const pts = [];
      for (let i = 0; i < sides; i++) {
        const a = (i / sides) * Math.PI * 2 - Math.PI / 2;
        pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
      }
      S.polygon(pts, fill, stroke, 1);
    },
    spiral(cx, cy, rStart = 2, rEnd = 60, turns = 4, color = '#4f8cff', width = 2) {
      const pts = [];
      const steps = turns * 40;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const a = t * turns * Math.PI * 2;
        const r = rStart + (rEnd - rStart) * t;
        pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
      }
      S.polyline(pts, color, width, false);
    },
    grid(x, y, w, h, cols = 8, rows = 8, color = 'rgba(255,255,255,0.12)', width = 1) {
      const c = getCtx(); if (!c) return;
      c.save(); c.strokeStyle = color; c.lineWidth = width; c.beginPath();
      for (let i = 0; i <= cols; i++) {
        const px = x + (w / cols) * i;
        c.moveTo(px, y); c.lineTo(px, y + h);
      }
      for (let j = 0; j <= rows; j++) {
        const py = y + (h / rows) * j;
        c.moveTo(x, py); c.lineTo(x + w, py);
      }
      c.stroke(); c.restore();
    },
    cross(x, y, size = 10, color = '#e74c3c', width = 2) {
      S.line(x - size, y, x + size, y, color, width);
      S.line(x, y - size, x, y + size, color, width);
    },

    // 56–75: Formas complexas
    cloud(cx, cy, size = 40, fill = '#cbd5e1') {
      S.circle(cx - size * 0.4, cy, size * 0.36, fill);
      S.circle(cx, cy - size * 0.2, size * 0.48, fill);
      S.circle(cx + size * 0.42, cy, size * 0.34, fill);
      S.rectRounded(cx - size * 0.72, cy, size * 1.44, size * 0.36, size * 0.16, fill);
    },
    lightningPath(x0, y0, x1, y1, jaggedness = 18) {
      const pts = [[x0, y0]];
      const segs = 8;
      for (let i = 1; i < segs; i++) {
        const t = i / segs;
        pts.push([x0 + (x1 - x0) * t + (Math.random() - 0.5) * jaggedness * 2, y0 + (y1 - y0) * t]);
      }
      pts.push([x1, y1]);
      S.polyline(pts, '#7dd3fc', 2.5, false);
      return pts;
    },
    mountain(cx, cy, w = 160, h = 90, peaks = 3, fill = '#334155') {
      const pts = [[cx - w / 2, cy]];
      for (let i = 0; i < peaks * 2 - 1; i++) {
        const x = cx - w / 2 + (w * (i + 1)) / (peaks * 2);
        const y = i % 2 === 0 ? cy - h * (0.65 + (i % 3) * 0.15) : cy - h * 0.25;
        pts.push([x, y]);
      }
      pts.push([cx + w / 2, cy]);
      S.polygon(pts, fill);
    },
    tree(cx, cy, h = 80, trunkW = 12, leafColor = '#2ecc71') {
      S.rect(cx - trunkW / 2, cy - h * 0.5, trunkW, h * 0.5, '#7c4a2d');
      S.circle(cx, cy - h * 0.65, h * 0.34, leafColor);
    },
    pineTree(cx, cy, h = 90, leafColor = '#16a34a') {
      S.rect(cx - 5, cy - h * 0.2, 10, h * 0.2, '#7c4a2d');
      for (let i = 0; i < 3; i++) {
        const y = cy - h * (0.2 + i * 0.22);
        const hw = h * (0.36 - i * 0.08);
        S.triangle([cx - hw, y], [cx + hw, y], [cx, y - h * 0.34], leafColor);
      }
    },
    bush(cx, cy, size = 28, color = '#22c55e') {
      S.circle(cx - size * 0.45, cy, size * 0.5, color);
      S.circle(cx + size * 0.45, cy, size * 0.5, color);
      S.circle(cx, cy - size * 0.2, size * 0.6, color);
    },
    flower(cx, cy, size = 24, petals = 6, color = '#f472b6') {
      for (let i = 0; i < petals; i++) {
        const a = (i / petals) * Math.PI * 2;
        S.circle(cx + Math.cos(a) * size * 0.55, cy + Math.sin(a) * size * 0.55, size * 0.32, color);
      }
      S.circle(cx, cy, size * 0.28, '#facc15');
    },
    grass(cx, cy, w = 60, h = 24, blades = 8, color = '#22c55e') {
      for (let i = 0; i < blades; i++) {
        const x = cx - w / 2 + (w * i) / Math.max(1, blades - 1);
        S.line(x, cy, x + (Math.random() - 0.5) * 10, cy - h * (0.6 + Math.random() * 0.4), color, 2);
      }
    },
    star5(cx, cy, r = 24, fill = '#f1c40f', stroke = null) { S.star(cx, cy, r, 5, 0.42, fill, stroke); },
    star6(cx, cy, r = 24, fill = '#38bdf8', stroke = null) { S.star(cx, cy, r, 6, 0.55, fill, stroke); },
    crystal(cx, cy, size = 32, fill = '#38bdf8', stroke = '#e0f2fe') {
      S.polygon([[cx, cy - size], [cx + size * 0.5, cy], [cx, cy + size], [cx - size * 0.5, cy]], fill, stroke, 1.5);
    },
    flame(cx, cy, size = 30, color = '#f97316') {
      const c = getCtx(); if (!c) return;
      c.save(); c.fillStyle = color; c.beginPath();
      c.moveTo(cx, cy - size);
      c.quadraticCurveTo(cx + size * 0.8, cy, cx, cy + size * 0.6);
      c.quadraticCurveTo(cx - size * 0.8, cy, cx, cy - size);
      c.fill(); c.restore();
    },
    drop(cx, cy, size = 24, fill = '#38bdf8', stroke = null) {
      const c = getCtx(); if (!c) return;
      c.save(); c.beginPath();
      c.moveTo(cx, cy - size);
      c.bezierCurveTo(cx + size, cy, cx + size * 0.6, cy + size, cx, cy + size);
      c.bezierCurveTo(cx - size * 0.6, cy + size, cx - size, cy, cx, cy - size);
      applyStyle(c, fill, stroke, 1); c.restore();
    },
    leaf(cx, cy, size = 26, fill = '#4ade80', stroke = '#166534') {
      const c = getCtx(); if (!c) return;
      c.save(); c.beginPath();
      c.moveTo(cx - size, cy);
      c.quadraticCurveTo(cx, cy - size * 0.9, cx + size, cy);
      c.quadraticCurveTo(cx, cy + size * 0.9, cx - size, cy);
      applyStyle(c, fill, stroke, 1.5); c.restore();
    },
    feather(cx, cy, size = 30, fill = '#e2e8f0', stroke = '#64748b') {
      S.ellipse(cx, cy, size * 0.28, size * 0.9, 0.3, fill, stroke);
      S.line(cx - size * 0.2, cy + size * 0.9, cx + size * 0.2, cy - size * 0.85, stroke, 1.5);
    },
    fish(cx, cy, size = 30, fill = '#fb923c', stroke = null) {
      S.ellipse(cx, cy, size * 0.8, size * 0.45, 0, fill, stroke);
      S.triangle([cx - size * 0.6, cy], [cx - size * 1.25, cy - size * 0.45], [cx - size * 1.25, cy + size * 0.45], fill, stroke);
      S.circle(cx + size * 0.38, cy - size * 0.1, size * 0.08, '#0b0d12');
    },
    bird(cx, cy, size = 20, color = '#e6e9f0') {
      const c = getCtx(); if (!c) return;
      c.save(); c.strokeStyle = color; c.lineWidth = 2; c.beginPath();
      c.moveTo(cx - size, cy);
      c.quadraticCurveTo(cx - size * 0.4, cy - size * 0.6, cx, cy);
      c.quadraticCurveTo(cx + size * 0.4, cy - size * 0.6, cx + size, cy);
      c.stroke(); c.restore();
    },
    house(cx, cy, size = 50, fill = '#64748b', stroke = '#e2e8f0') {
      S.rect(cx - size / 2, cy - size * 0.2, size, size * 0.7, fill, stroke, 1.5);
      S.triangle([cx - size * 0.62, cy - size * 0.2], [cx + size * 0.62, cy - size * 0.2], [cx, cy - size * 0.78], '#ef4444', stroke);
      S.rect(cx - size * 0.12, cy + size * 0.12, size * 0.24, size * 0.38, '#1e293b');
    },
    castle(cx, cy, size = 70, fill = '#475569', stroke = '#cbd5e1') {
      S.rect(cx - size * 0.6, cy - size * 0.3, size * 1.2, size * 0.65, fill, stroke, 1.5);
      S.rect(cx - size * 0.75, cy - size * 0.6, size * 0.3, size * 0.95, fill, stroke, 1.5);
      S.rect(cx + size * 0.45, cy - size * 0.6, size * 0.3, size * 0.95, fill, stroke, 1.5);
      S.triangle([cx - size * 0.8, cy - size * 0.6], [cx - size * 0.4, cy - size * 0.6], [cx - size * 0.6, cy - size * 0.9], '#7c5cff');
      S.triangle([cx + size * 0.4, cy - size * 0.6], [cx + size * 0.8, cy - size * 0.6], [cx + size * 0.6, cy - size * 0.9], '#7c5cff');
    },
    tower(cx, cy, w = 28, h = 76, fill = '#475569', stroke = '#cbd5e1') {
      S.rect(cx - w / 2, cy - h, w, h, fill, stroke, 1.5);
      S.triangle([cx - w * 0.65, cy - h], [cx + w * 0.65, cy - h], [cx, cy - h - w * 0.9], '#ef4444', stroke);
    }
  };
  return S;
}

export default createShapeDrawer;
