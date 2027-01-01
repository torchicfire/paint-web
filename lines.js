// A line stays editable until you finish it: drag its 4 nodes, or change size, color and style.
export function createLines({ editor, stage, hit, say, colors }) {
  const $ = id => document.getElementById(id);
  let nodes = null, start = null;
  let only = localStorage.getItem('paint-lineonly') === 'yes';
  // b moved so that a to b is level, upright or 45 degrees.
  const level = (a, b) => { const t = Math.round(Math.atan2(b.y - a.y, b.x - a.x) / (Math.PI / 4)) * Math.PI / 4, x = Math.cos(t), y = Math.sin(t), d = (b.x - a.x) * x + (b.y - a.y) * y; return { x: a.x + x * d, y: a.y + y * d }; };
  const span = (a, b) => [0, 1, 2, 3].map(i => ({ x: a.x + (b.x - a.x) * i / 3, y: a.y + (b.y - a.y) * i / 3 }));
  const dots = [0, 1, 2, 3].map(i => {
    const d = document.createElement('i'); d.className = 'node'; d.hidden = true; stage.append(d);
    d.onpointerdown = e => {
      e.stopPropagation(); d.setPointerCapture(e.pointerId);
      d.onpointermove = m => {
        const r = stage.getBoundingClientRect(), k = hit.width / r.width;
        const p = { x: (m.clientX - r.left) * k, y: (m.clientY - r.top) * k };
        if (!only) nodes[i] = p;
        else if (i === 0) nodes = span(level(nodes[3], p), nodes[3]);
        else if (i === 3) nodes = span(nodes[0], level(nodes[0], p));
        else { const dx = p.x - nodes[i].x, dy = p.y - nodes[i].y; nodes = nodes.map(n => ({ x: n.x + dx, y: n.y + dy })); }
        render();
      };
      d.onpointerup = d.onpointercancel = () => d.onpointermove = null;
    };
    return d;
  });
  function render() {
    if (!nodes) return;
    const size = +$('size').value, color = $('color').value, style = $('lineStyle').value, curve = $('lineType').value === 'curve';
    const xs = nodes.map(p => p.x), ys = nodes.map(p => p.y), pad = size * 4;
    editor.sketch(ctx => {
      ctx.strokeStyle = ctx.fillStyle = color; ctx.lineWidth = size; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.setLineDash(style === 'dashed' ? [size * 3, size * 2] : style === 'dotted' ? [0, size * 2] : []);
      ctx.beginPath(); ctx.moveTo(nodes[0].x, nodes[0].y);
      let from = nodes[2];
      for (let i = 0; i < 3; i++) {
        const [a, b, c, d] = [nodes[Math.max(i - 1, 0)], nodes[i], nodes[i + 1], nodes[Math.min(i + 2, 3)]];
        if (!curve) { ctx.lineTo(c.x, c.y); continue; }
        from = { x: c.x - (d.x - b.x) / 6, y: c.y - (d.y - b.y) / 6 };
        ctx.bezierCurveTo(b.x + (c.x - a.x) / 6, b.y + (c.y - a.y) / 6, from.x, from.y, c.x, c.y);
      }
      ctx.stroke(); ctx.setLineDash([]);
      if (style === 'arrow') {
        const end = nodes[3], t = Math.atan2(end.y - from.y, end.x - from.x), long = size * 3 + 6;
        ctx.beginPath(); ctx.moveTo(end.x + Math.cos(t) * size, end.y + Math.sin(t) * size);
        for (const side of [-1, 1]) ctx.lineTo(end.x - Math.cos(t + side * 0.5) * long, end.y - Math.sin(t + side * 0.5) * long);
        ctx.fill();
      }
    }, { x: Math.min(...xs) - pad, y: Math.min(...ys) - pad, w: Math.max(...xs) - Math.min(...xs) + pad * 2, h: Math.max(...ys) - Math.min(...ys) + pad * 2 }, colors.alpha(), 'Line');
    dots.forEach((d, i) => { d.hidden = false; d.style.left = nodes[i].x + 'px'; d.style.top = nodes[i].y + 'px'; });
  }
  function finish(keep) {
    if (!nodes) return;
    editor.textDone(keep); nodes = null; dots.forEach(d => d.hidden = true);
  }
  for (const id of ['size', 'color', 'alpha', 'lineStyle', 'lineType']) for (const type of ['input', 'change']) $(id).addEventListener(type, render);
  addEventListener('keyup', e => { if (e.key === '[' || e.key === ']') render(); });
  const button = $('lineOnly');
  button.setAttribute('aria-pressed', only);
  button.onclick = () => {
    only = !only; localStorage.setItem('paint-lineonly', only ? 'yes' : 'no'); button.setAttribute('aria-pressed', only);
    if (only && nodes) { nodes = span(nodes[0], level(nodes[0], nodes[3])); render(); }
  };
  $('lineDone').onclick = () => finish(true);
  addEventListener('click', e => {
    if (!nodes) return;
    if (e.target.closest('#undo')) { e.stopPropagation(); finish(false); }
    else if (e.target.closest('#save,#new,#open,#copy,#redo,#layerList,.tools,#swatches,#editButton')) { if (e.target.closest('#swatches')) setTimeout(render); else finish(true); }
  }, true);
  addEventListener('visibilitychange', () => { if (document.hidden) finish(true); });
  return {
    point(p) {
      if (!start) { finish(true); start = p; return; }
      if (Math.hypot(p.x - start.x, p.y - start.y) < 3) return;
      nodes = span(start, only ? level(start, p) : p); render();
    },
    end() { if (start && nodes) say('Drag the nodes. Tap Done when finished.'); start = null; },
    cancel() { if (start) finish(false); start = null; },
    finish
  };
}
