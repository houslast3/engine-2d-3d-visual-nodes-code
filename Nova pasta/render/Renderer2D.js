// file: engine/render/Renderer2D.js
// Pipeline de renderização 2D via Canvas2D com ordenação por layer/zIndex, fallback visual de erro e câmera ortográfica.

export class Renderer2D {
  constructor(canvas = null) {
    this.canvas = canvas;
    this.ctx = canvas?.getContext ? canvas.getContext('2d') : null;
    this.width = canvas?.width || 800;
    this.height = canvas?.height || 450;
    this.clearColor = '#0b0e18';
    this.lastError = null;
    this._stats = { drawCalls: 0, entities: 0 };
  }

  setSize(w, h) {
    this.width = Math.max(1, Math.floor(w));
    this.height = Math.max(1, Math.floor(h));
    if (this.canvas) {
      this.canvas.width = this.width;
      this.canvas.height = this.height;
    }
    return this;
  }

  clear() {
    if (!this.ctx) return;
    this.ctx.clearRect(0, 0, this.width, this.height);
  }

  getStats() { return { ...this._stats }; }

  render(scene) {
    if (!this.ctx && this.canvas?.getContext) {
      this.ctx = this.canvas.getContext('2d');
    }
    const ctx = this.ctx;
    if (!ctx || !scene) return;

    // Garante tamanho real mesmo se o ResizeObserver ainda não disparou
    if (this.canvas && this.canvas.clientWidth > 10 && this.canvas.clientHeight > 10) {
      if (this.canvas.width !== Math.floor(this.canvas.clientWidth) || this.canvas.height !== Math.floor(this.canvas.clientHeight)) {
        this.setSize(this.canvas.clientWidth, this.canvas.clientHeight);
      }
    }

    this._stats.drawCalls = 0;
    this._stats.entities = 0;

    const w = this.width, h = this.height;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.fillStyle = scene.backgroundColor?.toHex ? scene.backgroundColor.toHex() : this.clearColor;
    ctx.fillRect(0, 0, w, h);

    // Hook de render customizado de jogos 2D (ex.: Pixel Dash 2D)
    if (typeof scene.onRender2DFn === 'function') {
      try {
        scene.onRender2DFn(ctx, w, h);
        this.lastError = null;
      } catch (err) {
        this.lastError = err?.message || String(err);
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.fillStyle = '#2a0f14';
        ctx.fillRect(16, 48, Math.max(200, w - 32), 76);
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 2;
        ctx.strokeRect(16, 48, Math.max(200, w - 32), 76);
        ctx.fillStyle = '#fca5a5';
        ctx.font = 'bold 13px monospace';
        ctx.fillText(`Erro ao renderizar 2D: ${this.lastError}`, 28, 82);
        ctx.fillStyle = '#e2e8f0';
        ctx.font = '11px monospace';
        ctx.fillText('Abra o Console abaixo para detalhes.', 28, 106);
      }
      this._stats.drawCalls++;
      ctx.restore();
      return;
    }

    // Pipeline padrão de cena 2D: ordenação por layer e zIndex
    const cam = scene.camera2D || { x: 0, y: 0, zoom: 1 };
    ctx.translate(w * 0.5, h * 0.5);
    ctx.scale(cam.zoom || 1, cam.zoom || 1);
    ctx.translate(-(cam.x || 0), -(cam.y || 0));

    ctx.strokeStyle = 'rgba(79,140,255,0.12)';
    ctx.lineWidth = 1;
    for (let x = -800; x <= 800; x += 40) {
      ctx.beginPath(); ctx.moveTo(x, -600); ctx.lineTo(x, 600); ctx.stroke();
    }
    for (let y = -600; y <= 600; y += 40) {
      ctx.beginPath(); ctx.moveTo(-800, y); ctx.lineTo(800, y); ctx.stroke();
    }

    const items = [];
    scene.traverse((n) => {
      if (n.visible && n !== scene.root && n.type !== 'Camera') items.push(n);
    });
    items.sort((a, b) => (a.layer - b.layer) || (a.zIndex - b.zIndex));

    for (const n of items) {
      const sz = n.size2d || { w: 36 * n.scale.x, h: 36 * n.scale.y };
      ctx.save();
      ctx.translate(n.position.x, n.position.y);
      ctx.rotate(n.rotation.z);
      ctx.fillStyle = n.material?.colorHex || n.color || '#4f8cff';
      ctx.fillRect(0, 0, sz.w, sz.h);
      ctx.strokeStyle = '#e6e9f0';
      ctx.lineWidth = 1;
      ctx.strokeRect(0, 0, sz.w, sz.h);
      ctx.fillStyle = '#e6e9f0';
      ctx.font = '11px Inter, sans-serif';
      ctx.fillText(n.name, 0, -6);
      ctx.restore();
      this._stats.drawCalls++;
      this._stats.entities++;
    }
    ctx.restore();
  }

  dispose() { this.ctx = null; }
}
export default Renderer2D;
