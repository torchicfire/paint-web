// Line, shapes and gradient, drawn from where the drag started (a) to where it is now (b).
const CORNERS = { triangle: [[.5, 0], [1, 1], [0, 1]], diamond: [[.5, 0], [1, .5], [.5, 1], [0, .5]],
  star: Array.from({ length: 10 }, (_, i) => { const r = i % 2 ? .2 : .5, t = i * Math.PI / 5; return [.5 + r * Math.sin(t), .5 - r * Math.cos(t)]; }) };
export function figure(ctx, kind, a, b, color, size, o) {
  ctx.strokeStyle = ctx.fillStyle = color; ctx.lineWidth = size; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  if (kind === 'gradient') {
    const g = o.grad === 'radial' ? ctx.createRadialGradient(a.x, a.y, 0, a.x, a.y, Math.hypot(b.x - a.x, b.y - a.y) || 1) : ctx.createLinearGradient(a.x, a.y, b.x, b.y);
    g.addColorStop(0, color); g.addColorStop(1, o.second); ctx.fillStyle = g;
    return ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  }
  ctx.beginPath();
  if (kind === 'line') { ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); return ctx.stroke(); }
  const x = Math.min(a.x, b.x), y = Math.min(a.y, b.y), w = Math.abs(b.x - a.x), h = Math.abs(b.y - a.y);
  if (o.form === 'rectangle') ctx.rect(x, y, w, h);
  else if (o.form === 'rounded') ctx.roundRect(x, y, w, h, Math.min(w, h) / 5);
  else if (o.form === 'ellipse') ctx.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, 7);
  else { for (const [px, py] of CORNERS[o.form]) ctx.lineTo(x + px * w, y + py * h); ctx.closePath(); }
  if (o.style !== 'outline') { ctx.fillStyle = o.style === 'both' ? o.second : color; ctx.fill(); }
  if (o.style !== 'fill') ctx.stroke();
}
