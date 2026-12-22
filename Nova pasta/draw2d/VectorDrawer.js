// file: engine/draw2d/VectorDrawer.js
// Helpers para desenho vetorial com setas e eixos.
export function drawArrow(ctx, x1, y1, x2, y2, color = '#4f8cff', head = 8) {
  if (!ctx) return;
  const ang = Math.atan2(y2 - y1, x2 - x1);
  ctx.save(); ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x2, y2);
  ctx.lineTo(x2 - head * Math.cos(ang - 0.5), y2 - head * Math.sin(ang - 0.5));
  ctx.lineTo(x2 - head * Math.cos(ang + 0.5), y2 - head * Math.sin(ang + 0.5));
  ctx.closePath(); ctx.fill(); ctx.restore();
}
export default { drawArrow };
