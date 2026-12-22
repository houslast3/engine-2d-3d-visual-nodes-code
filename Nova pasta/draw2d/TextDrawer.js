// file: engine/draw2d/TextDrawer.js
// Funções de texto e tipografia programática (itens 41–55 do catálogo §7).

export function createTextDrawer(getCtx) {
  return {
    text(str, x, y, color = '#e6e9f0', font = '14px Inter, sans-serif', align = 'left') {
      const c = getCtx(); if (!c) return;
      c.save(); c.fillStyle = color; c.font = font; c.textAlign = align; c.fillText(String(str), x, y); c.restore();
    },
    textOutlined(str, x, y, fill = '#e6e9f0', stroke = '#0b0d12', width = 3) {
      const c = getCtx(); if (!c) return;
      c.save(); c.lineWidth = width; c.strokeStyle = stroke; c.strokeText(String(str), x, y);
      c.fillStyle = fill; c.fillText(String(str), x, y); c.restore();
    },
    textGradient(str, x, y, gradient = ['#4f8cff', '#7c5cff']) {
      const c = getCtx(); if (!c) return;
      c.save();
      const grad = typeof gradient === 'object' && Array.isArray(gradient)
        ? (() => { const g = c.createLinearGradient(x, y - 16, x + 160, y); g.addColorStop(0, gradient[0]); g.addColorStop(1, gradient[1] || gradient[0]); return g; })()
        : gradient;
      c.fillStyle = grad; c.fillText(String(str), x, y); c.restore();
    },
    textShadow(str, x, y, color = '#e6e9f0', offset = { x: 2, y: 2 }) {
      const c = getCtx(); if (!c) return;
      c.save(); c.shadowColor = 'rgba(0,0,0,0.75)'; c.shadowOffsetX = offset.x ?? 2; c.shadowOffsetY = offset.y ?? 2; c.shadowBlur = 4;
      c.fillStyle = color; c.fillText(String(str), x, y); c.restore();
    },
    textPath(str, path = [], onGlyph = null) {
      const c = getCtx(); if (!c || !path.length) return;
      const chars = String(str).split('');
      chars.forEach((ch, i) => {
        const p = path[Math.min(i, path.length - 1)];
        const px = p.x ?? p[0], py = p.y ?? p[1];
        if (onGlyph) onGlyph(ch, px, py, i);
        else { c.fillText(ch, px, py); }
      });
    },
    textVertical(str, x, y, color = '#e6e9f0') {
      const c = getCtx(); if (!c) return;
      c.save(); c.fillStyle = color;
      String(str).split('').forEach((ch, i) => c.fillText(ch, x, y + i * 16));
      c.restore();
    },
    textWave(str, x, y, color = '#4f8cff', amp = 6, freq = 0.7) {
      const c = getCtx(); if (!c) return;
      c.save(); c.fillStyle = color;
      String(str).split('').forEach((ch, i) => c.fillText(ch, x + i * 10, y + Math.sin(i * freq) * amp));
      c.restore();
    },
    textGlitch(str, x, y, color = '#e6e9f0', intensity = 3) {
      this.text(str, x - intensity, y, 'rgba(239,68,68,0.7)');
      this.text(str, x + intensity, y, 'rgba(56,189,248,0.7)');
      this.text(str, x, y, color);
    },
    textMultiline(str, x, y, w = 200, color = '#e6e9f0') {
      const lines = this.wrapText(str, w);
      lines.forEach((line, i) => this.text(line, x, y + i * 18, color));
    },
    textRun(fragments = [], x = 0, y = 0) {
      const c = getCtx(); if (!c) return;
      let cx = x;
      for (const f of fragments) {
        c.save(); c.fillStyle = f.color || '#e6e9f0'; c.font = f.font || '14px Inter, sans-serif';
        c.fillText(String(f.text || ''), cx, y);
        cx += c.measureText(String(f.text || '')).width;
        c.restore();
      }
    },
    measureText(str, font = '14px Inter, sans-serif') {
      const c = getCtx();
      if (!c) return { width: String(str).length * 8, height: 14 };
      c.save(); c.font = font; const m = c.measureText(String(str)); c.restore();
      return { width: m.width, height: 14 };
    },
    measureMultiline(str, font = '14px Inter, sans-serif', w = 200) {
      const lines = this.wrapText(str, w, font);
      return { width: w, height: lines.length * 18, lines: lines.length };
    },
    fitText(str, maxW = 160, font = '14px Inter, sans-serif') {
      const m = this.measureText(str, font);
      return m.width <= maxW ? str : this.truncateText(str, maxW, font);
    },
    wrapText(str, maxW = 200, font = '14px Inter, sans-serif') {
      const words = String(str).split(/\s+/);
      const lines = [];
      let cur = '';
      for (const word of words) {
        const test = cur ? `${cur} ${word}` : word;
        if (this.measureText(test, font).width > maxW && cur) { lines.push(cur); cur = word; }
        else cur = test;
      }
      if (cur) lines.push(cur);
      return lines;
    },
    truncateText(str, maxW = 120, font = '14px Inter, sans-serif') {
      let s = String(str);
      while (s.length > 3 && this.measureText(s + '…', font).width > maxW) s = s.slice(0, -1);
      return s.length < String(str).length ? s + '…' : s;
    }
  };
}

export default createTextDrawer;
