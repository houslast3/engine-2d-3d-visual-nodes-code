// file: engine/draw2d/Canvas2D.js
// Hub unificado `Draw.*` agregando todas as 120 funções de desenho 2D do catálogo §7.

import { createShapeDrawer } from './ShapeDrawer.js';
import { createBezierDrawer } from './BezierDrawer.js';
import { createTextDrawer } from './TextDrawer.js';
import { createProceduralDrawer } from './ProceduralDrawer.js';
import { createFractalDrawer } from './FractalDrawer.js';
import { createChartDrawer } from './ChartDrawer.js';

export function createDrawAPI(initialCtx = null) {
  let ctx = initialCtx;
  const getCtx = () => ctx;
  const shapes = createShapeDrawer(getCtx);
  const bezier = createBezierDrawer(getCtx, shapes);
  const text = createTextDrawer(getCtx);
  const pattern = createProceduralDrawer(getCtx, shapes);
  const fractal = createFractalDrawer(getCtx, shapes);
  const chart = createChartDrawer(getCtx, shapes);

  return {
    setContext(newCtx) { ctx = newCtx; },
    getContext() { return ctx; },
    clear(color = '#0b0d12', w = 800, h = 450) {
      if (!ctx) return;
      ctx.fillStyle = color;
      ctx.fillRect(0, 0, w, h);
    },
    ...shapes,
    ...bezier,
    ...text,
    pattern,
    fractal,
    chart
  };
}

export const Draw = createDrawAPI(null);
export default Draw;
