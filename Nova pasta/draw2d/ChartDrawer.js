// file: engine/draw2d/ChartDrawer.js
// Gráficos e visualização de dados (itens 111–120: Draw.chart.*).

export function createChartDrawer(getCtx, shapes) {
  return {
    bar(data = [10, 25, 18, 32], opts = {}) {
      const { x = 20, y = 20, w = 220, h = 110, color = '#4f8cff' } = opts;
      const max = Math.max(1, ...data);
      const bw = w / Math.max(1, data.length);
      data.forEach((v, i) => {
        const bh = (v / max) * h;
        shapes.rect(x + i * bw + 3, y + h - bh, Math.max(2, bw - 6), bh, color);
      });
    },
    line(data = [10, 22, 16, 30, 28], opts = {}) {
      const { x = 20, y = 20, w = 220, h = 110, color = '#2ecc71' } = opts;
      const max = Math.max(1, ...data);
      const pts = data.map((v, i) => [x + (i / Math.max(1, data.length - 1)) * w, y + h - (v / max) * h]);
      shapes.polyline(pts, color, 2.5, false);
    },
    pie(data = [30, 50, 20], opts = {}) {
      const { cx = 100, cy = 80, r = 52, colors = ['#4f8cff', '#7c5cff', '#2ecc71', '#f1c40f', '#e74c3c'] } = opts;
      const total = data.reduce((a, b) => a + b, 0) || 1;
      let a = -Math.PI / 2;
      data.forEach((v, i) => {
        const slice = (v / total) * Math.PI * 2;
        shapes.pie(cx, cy, r, a, a + slice, colors[i % colors.length]);
        a += slice;
      });
    },
    donut(data = [30, 50, 20], opts = {}) {
      this.pie(data, opts);
      shapes.circle(opts.cx ?? 100, opts.cy ?? 80, (opts.r ?? 52) * 0.55, '#11141c');
    },
    scatter(data = [[10,20],[30,50],[60,30]], opts = {}) {
      const { x = 20, y = 20, color = '#38bdf8' } = opts;
      for (const p of data) shapes.circle(x + (p[0] ?? p.x), y + (p[1] ?? p.y), 4, color);
    },
    radar(data = [0.8, 0.6, 0.9, 0.5, 0.7], opts = {}) {
      const { cx = 100, cy = 80, r = 50, color = '#7c5cff' } = opts;
      shapes.regularPolygon(cx, cy, r, data.length, null, 'rgba(255,255,255,0.2)');
      const pts = data.map((v, i) => {
        const a = (i / data.length) * Math.PI * 2 - Math.PI / 2;
        return [cx + Math.cos(a) * r * v, cy + Math.sin(a) * r * v];
      });
      shapes.polygon(pts, 'rgba(124,92,255,0.35)', color, 2);
    },
    candlestick(data = [[10,20,8,18],[18,24,14,15]], opts = {}) {
      const { x = 20, y = 20, h = 100 } = opts;
      data.forEach(([o, hi, lo, cl], i) => {
        const col = cl >= o ? '#2ecc71' : '#e74c3c';
        const px = x + i * 24 + 12;
        shapes.line(px, y + h - hi * 2, px, y + h - lo * 2, col, 1.5);
        shapes.rect(px - 6, y + h - Math.max(o, cl) * 2, 12, Math.max(2, Math.abs(cl - o) * 2), col);
      });
    },
    heatmap(data = [[0.2,0.8],[0.5,1]], opts = {}) {
      const { x = 20, y = 20, cell = 24 } = opts;
      const c = getCtx(); if (!c) return;
      data.forEach((row, r) => row.forEach((v, col) => {
        c.fillStyle = `hsl(${(1 - v) * 240},80%,50%)`;
        c.fillRect(x + col * cell, y + r * cell, cell - 1, cell - 1);
      }));
    },
    treemap(data = [40, 30, 20, 10], opts = {}) {
      const { x = 20, y = 20, w = 200, h = 100, colors = ['#4f8cff', '#7c5cff', '#2ecc71', '#f1c40f'] } = opts;
      const total = data.reduce((a, b) => a + b, 0) || 1;
      let cx = x;
      data.forEach((v, i) => {
        const rw = (v / total) * w;
        shapes.rect(cx, y, Math.max(1, rw - 2), h, colors[i % colors.length]);
        cx += rw;
      });
    },
    gauge(value = 0.72, opts = {}) {
      const { cx = 100, cy = 90, r = 50, color = '#2ecc71' } = opts;
      shapes.arc(cx, cy, r, Math.PI, Math.PI * 2, null, '#2a3042', 10);
      shapes.arc(cx, cy, r, Math.PI, Math.PI + Math.PI * Math.max(0, Math.min(1, value)), null, color, 10);
    }
  };
}

export default createChartDrawer;
