// Paint.NET-style graph tools for Curves and Levels.
const clamp = (v, a = 0, b = 255) => Math.max(a, Math.min(b, v));
const CH = ['r', 'g', 'b'], COLOR = { r: '#e53935', g: '#3a9d4a', b: '#2f7ed8', l: '#888' };
const light = (r, g, b) => 0.299 * r + 0.587 * g + 0.114 * b;
const make = (tag, props = {}) => Object.assign(document.createElement(tag), props);
// Smooth curve through the points, as a table of 256 values.
function table(p) {
  const slope = i => { const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)]; return (b[1] - a[1]) / (b[0] - a[0]); };
  return Array.from({ length: 256 }, (_, x) => {
    const i = p.findIndex(q => q[0] >= x);
    if (i <= 0) return i ? p[p.length - 1][1] : p[0][1];
    const [x0, y0] = p[i - 1], [x1, y1] = p[i], d = x1 - x0, t = (x - x0) / d, u = 1 - t;
    return clamp(y0 * (1 + 2 * t) * u * u + slope(i - 1) * d * t * u * u + y1 * t * t * (3 - 2 * t) - slope(i) * d * t * t * u);
  });
}
function surface(height, label, down, move) {
  const c = make('canvas', { width: 256, height, className: 'fxcanvas' });
  c.setAttribute('aria-label', label);
  const at = e => { const r = c.getBoundingClientRect(); return [(e.clientX - r.left) * c.width / r.width, (e.clientY - r.top) * height / r.height]; };
  c.onpointerdown = e => { c.setPointerCapture(e.pointerId); down(...at(e)); };
  c.onpointermove = e => { if (c.hasPointerCapture(e.pointerId)) move(...at(e)); };
  c.addEventListener('touchstart', e => e.preventDefault(), { passive: false });
  return c;
}
function channels(on, changed) {
  const row = make('div', { className: 'fxrgb' });
  for (const ch of CH) {
    const b = make('button', { textContent: { r: 'Red', g: 'Green', b: 'Blue' }[ch] });
    b.style.color = COLOR[ch]; b.setAttribute('aria-pressed', true);
    b.onclick = () => { on[ch] = !on[ch]; b.setAttribute('aria-pressed', on[ch]); changed(); };
    row.append(b);
  }
  return row;
}
export function applyLut(data, { lum, t }) {
  const o = new Uint8ClampedArray(data);
  for (let i = 0; i < o.length; i += 4) {
    if (lum) { const l = Math.round(light(o[i], o[i + 1], o[i + 2])), add = t[0][l] - l; o[i] += add; o[i + 1] += add; o[i + 2] += add; }
    else for (let c = 0; c < 3; c++) o[i + c] = t[c][o[i + c]];
  }
  return o;
}
function curves(changed) {
  const fresh = () => [[0, 0], [255, 255]], points = { l: fresh(), r: fresh(), g: fresh(), b: fresh() };
  const on = { r: true, g: true, b: true };
  let mode = 'l', held = [];
  const el = make('div'), bar = make('div', { className: 'fxrgb' }), tap = make('button'), list = make('select'), reset = make('button', { textContent: 'Reset' });
  list.innerHTML = '<option value="l">Luminosity</option><option value="rgb">RGB</option>';
  list.setAttribute('aria-label', 'Curve type');
  const active = () => mode === 'l' ? ['l'] : CH.filter(ch => on[ch]);
  const drag = (x, y) => {
    const out = x < -25 || x > 280 || y < -25 || y > 280; // dragged off the graph: remove
    for (const h of held) {
      const p = points[h.ch], i = p.indexOf(h.point);
      if (i < 0) continue;
      if (out && i > 0 && i < p.length - 1) { p.splice(i, 1); continue; }
      if (i > 0 && i < p.length - 1) h.point[0] = clamp(Math.round(x), p[i - 1][0] + 1, p[i + 1][0] - 1);
      h.point[1] = clamp(Math.round(255 - y));
    }
    draw(); changed();
  };
  const graph = surface(256, 'Curve graph', (x, y) => {
    held = active().map(ch => {
      const p = points[ch];
      let point = p.find(q => Math.abs(q[0] - x) < 14);
      if (!point) { point = [clamp(Math.round(x), 1, 254), 0]; p.push(point); p.sort((a, b) => a[0] - b[0]); }
      return { ch, point };
    });
    drag(x, y);
  }, drag);
  function draw() {
    const c = graph.getContext('2d');
    c.fillStyle = '#fff'; c.fillRect(0, 0, 256, 256);
    c.strokeStyle = '#ccc'; c.lineWidth = 1; c.beginPath();
    for (const n of [64, 128, 192]) { c.moveTo(n, 0); c.lineTo(n, 256); c.moveTo(0, n); c.lineTo(256, n); }
    c.moveTo(0, 256); c.lineTo(256, 0); c.stroke();
    reset.classList.toggle('on', Object.values(points).some(p => JSON.stringify(p) !== JSON.stringify(fresh())));
    for (const ch of mode === 'l' ? ['l'] : CH) {
      c.strokeStyle = c.fillStyle = COLOR[ch]; c.lineWidth = 2; c.beginPath();
      table(points[ch]).forEach((v, x) => c.lineTo(x, 255 - v)); c.stroke();
      for (const [x, y] of points[ch]) { c.beginPath(); c.arc(x, 255 - y, 6, 0, 7); c.fill(); }
    }
  }
  const rgb = channels(on, draw);
  const setMode = m => { mode = m; list.value = m; tap.textContent = m === 'l' ? 'Luminosity' : 'RGB'; rgb.hidden = m === 'l'; draw(); changed(); };
  tap.onclick = () => setMode(mode === 'l' ? 'rgb' : 'l');
  list.onchange = () => setMode(list.value);
  reset.onclick = () => { for (const k in points) points[k] = fresh(); draw(); changed(); };
  const split = make('span', { className: 'split' }), arrow = make('span', { className: 'arrow', textContent: '▾' });
  arrow.append(list); split.append(tap, arrow);
  bar.append(split, reset); el.append(bar, rgb, make('h4', { textContent: 'Curve graph' }), graph, make('small', { textContent: 'Tap to add a point, drag to shape, drag off the graph to remove.' }));
  setMode('l');
  return {
    el,
    params: () => mode === 'rgb' ? { t: CH.map(ch => table(points[ch])) } : { lum: true, t: [table(points.l)] }
  };
}
// Like Paint.NET: upright histograms (255 at the top), a white-to-black slider, then number boxes.
function levels(changed, source) {
  const fresh = () => ({ lo: 0, hi: 255, gamma: 1, from: 0, to: 255 }), set = { r: fresh(), g: fresh(), b: fresh() };
  const on = { r: true, g: true, b: true }, count = CH.map(() => new Array(256).fill(0));
  for (let i = 0; i < source.length; i += 4) if (source[i + 3]) for (let c = 0; c < 3; c++) count[c][source[i + c]]++;
  const mean = count.map(d => { let n = 0, sum = 0; d.forEach((v, x) => { n += v; sum += v * x; }); return n ? Math.round(sum / n) : 128; });
  const table = s => Array.from({ length: 256 }, (_, x) => Math.round(s.from + (s.to - s.from) * clamp((x - s.lo) / (s.hi - s.lo), 0, 1) ** (1 / s.gamma)));
  const active = () => CH.filter(ch => on[ch]), first = () => set[active()[0] || 'r'];
  const place = (s, k) => k === 'gamma' ? s.from + (s.to - s.from) * 0.5 ** (1 / s.gamma) : s[k];
  const el = make('div'), fields = [];
  let held = null, queued = 0;
  const change = (key, value) => {
    for (const ch of active()) {
      const s = set[ch], v = clamp(Math.round(value));
      if (key === 'lo') s.lo = Math.min(v, s.hi - 2);
      else if (key === 'hi') s.hi = Math.max(v, s.lo + 2);
      else if (key === 'gamma') s.gamma = +clamp(value, 0.1, 10).toFixed(2);
      else s[key] = v;
    }
    queued ||= requestAnimationFrame(draw); changed();
  };
  const drag = y => {
    const v = 263 - y, s = first();
    change(held, held === 'gamma' ? Math.log(0.5) / Math.log(clamp((v - s.from) / (s.to - s.from || 1), 0.001, 0.999)) : v);
  };
  const panel = (label, keys) => {
    const canvas = surface(272, label, (x, y) => {
      const s = first();
      held = keys.reduce((best, k) => Math.abs(place(s, k) - (263 - y)) < Math.abs(place(s, best) - (263 - y)) ? k : best);
      drag(y);
    }, (x, y) => drag(y));
    canvas.width = 150;
    return canvas;
  };
  const field = (key, label) => {
    const row = make('div', { className: 'fxnum' }), swatch = make('i'), text = make('input', { type: 'text', inputMode: 'decimal' });
    const step = (sign, name) => {
      const b = make('button', { className: 'step', textContent: sign > 0 ? '+' : '−' });
      b.setAttribute('aria-label', `${name} ${label}`);
      b.onmousedown = e => e.preventDefault();
      b.onclick = () => change(key, first()[key] + sign * (key === 'gamma' ? 0.05 : 1));
      return b;
    };
    text.setAttribute('aria-label', label);
    text.onchange = () => { if (text.value.trim() !== '' && Number.isFinite(+text.value)) change(key, +text.value); else draw(); };
    row.append(swatch, step(-1, 'Decrease'), text, step(1, 'Increase'));
    fields.push({ key, swatch, text });
    return row;
  };
  const input = panel('Input histogram', ['hi', 'lo']), output = panel('Output histogram', ['to', 'gamma', 'from']);
  function paint(canvas, data, keys) {
    const c = canvas.getContext('2d'), s = first();
    c.clearRect(0, 0, 150, 272); c.fillStyle = '#fff'; c.fillRect(0, 8, 112, 256);
    const peak = Math.max(1, ...data.flatMap(d => [...d].sort((a, b) => b - a)[3]));
    c.globalCompositeOperation = 'multiply';
    CH.forEach((ch, n) => { if (!on[ch]) return; c.fillStyle = COLOR[ch] + '99'; data[n].forEach((v, x) => c.fillRect(0, 263 - x, Math.min(112, v / peak * 112), 1)); });
    c.globalCompositeOperation = 'source-over';
    const fade = c.createLinearGradient(0, 8, 0, 264);
    fade.addColorStop(0, '#fff'); fade.addColorStop(1, '#000');
    c.fillStyle = fade; c.fillRect(116, 8, 16, 256);
    for (const k of keys) {
      const y = 263 - place(s, k);
      c.fillStyle = '#2f7ed8'; c.strokeStyle = '#fff'; c.lineWidth = 1.5;
      c.beginPath(); c.moveTo(132, y); c.lineTo(149, y - 8); c.lineTo(149, y + 8); c.closePath(); c.fill(); c.stroke();
    }
  }
  function draw() {
    queued = 0;
    reset.classList.toggle('on', CH.some(ch => JSON.stringify(set[ch]) !== JSON.stringify(fresh())));
    const tables = CH.map(ch => table(set[ch]));
    const out = count.map((d, n) => { const o = new Array(256).fill(0); d.forEach((v, x) => o[tables[n][x]] += v); return o; });
    paint(input, count, ['hi', 'lo']); paint(output, out, ['to', 'gamma', 'from']);
    for (const { key, swatch, text } of fields) {
      text.value = key === 'gamma' ? first().gamma.toFixed(2) : first()[key];
      text.classList.toggle('on', first()[key] !== fresh()[key]);
      text.parentElement.querySelector('.fxone')?.classList.toggle('on', first()[key] !== fresh()[key]);
      swatch.style.background = `rgb(${CH.map((ch, n) => key === 'gamma' ? tables[n][mean[n]] : set[ch][key])})`;
    }
  }
  const section = (title, canvas, ...rows) => {
    const line = make('div', { className: 'fxlv' }), column = make('div', { className: 'fxnums' });
    column.append(...rows); line.append(canvas, column);
    return [make('h4', { textContent: title }), line];
  };
  const bar = make('div', { className: 'fxrgb' }), auto = make('button', { textContent: 'Auto' }), reset = make('button', { textContent: 'Reset' });
  auto.onclick = () => {
    for (const ch of active()) { const d = count[CH.indexOf(ch)], lo = d.findIndex(v => v), hi = d.findLastIndex(v => v); if (hi - lo > 1) Object.assign(set[ch], { lo, hi }); }
    draw(); changed();
  };
  reset.onclick = () => { for (const ch of CH) Object.assign(set[ch], fresh()); draw(); changed(); };
  bar.append(auto, reset);
  el.append(channels(on, draw), ...section('Input histogram', input, field('hi', 'input white'), field('lo', 'input black')),
    ...section('Output histogram', output, field('to', 'output white'), field('gamma', 'gamma'), field('from', 'output black')), bar);
  for (const f of fields) {
    const one = make('button', { className: 'fxone', textContent: '↺' });
    one.setAttribute('aria-label', 'Reset this number');
    one.onclick = () => { for (const ch of active()) set[ch][f.key] = fresh()[f.key]; draw(); changed(); };
    f.text.parentElement.append(one);
  }
  draw();
  return {
    el,
    params: () => ({ t: CH.map(ch => table(set[ch])) })
  };
}
export const GRAPHS = { Curves: curves, Levels: levels };
export const ABOUT = {
  'Auto-Level': 'Stretches the darkest and lightest colors to improve contrast automatically.', 'Black and White': 'Turns the picture gray.',
  'Brightness / Contrast': 'Makes it lighter or darker, and changes the difference between light and dark.', 'Curves': 'Reshapes tones. Pull the line up to lighten, down to darken.',
  'Exposure': 'Brightens or darkens like a camera letting in more or less light.', 'Highlights / Shadows': 'Adjusts only the bright parts or only the dark parts.',
  'Hue / Saturation': 'Shifts colors around the rainbow and makes them duller or more vivid.', 'Invert Alpha': 'Swaps see-through and solid areas.',
  'Invert Colors': 'Makes a photo negative.', 'Levels': 'Sets which tones become black, middle gray and white, using a histogram.',
  'Posterize': 'Uses only a few color steps, like a poster.', 'Sepia': 'Old brown photo look.', 'Temperature / Tint': 'Warmer or cooler, greener or pinker.',
  'Ink Sketch': 'Dark ink outlines with optional color.', 'Oil Painting': 'Smears colors into paint-like blobs.', 'Pencil Sketch': 'Looks like a pencil drawing.',
  'Gaussian Blur': 'A smooth, soft blur.', 'Bokeh': 'Camera-style blur where bright spots bloom.', 'Fragment': 'Overlaps several shifted copies.',
  'Motion Blur': 'Streaks in one direction, as if moving.', 'Radial Blur': 'Spins around the center.', 'Sketch Blur': 'Soft blur with a hand-drawn feel.',
  'Surface Blur': 'Smooths flat areas but keeps edges.', 'Unfocus': 'Looks like an out-of-focus lens.', 'Zoom Blur': 'Streaks outward from the center.',
  'Bulge': 'Pushes the middle out or pinches it in.', 'Crystalize': 'Breaks the picture into crystal-like cells.', 'Dents': 'Wavy, dented distortion.',
  'Frosted Glass': 'Scatters pixels like textured glass.', 'Morphology': 'Makes light or dark shapes thinner or thicker.', 'Pixelate': 'Big square pixels.',
  'Polar Inversion': 'Turns the picture inside out around its center.', 'Tile Reflection': 'Looks like it is seen through glass tiles.', 'Twist': 'Swirls the middle.',
  'Add Noise': 'Adds grain.', 'Median': 'Removes specks by using the middle value of nearby pixels.', 'Reduce Noise': 'Softens grain while keeping edges.',
  'Drop Shadow': 'Puts a shadow behind shapes on a transparent layer.', 'Glow': 'Soft shine around bright areas.', 'Red Eye Removal': 'Tones down red eyes. Select the eyes first.',
  'Sharpen': 'Makes edges crisper.', 'Soften Portrait': 'Gentle, warm softening for faces.', 'Straighten': 'Rotates a tilted photo slightly.',
  'Vignette': 'Darkens the corners.', 'Clouds': 'Draws clouds using your two colors.', 'Julia Fractal': 'Draws a repeating math pattern.',
  'Mandelbrot Fractal': 'Draws the famous Mandelbrot math shape.', 'Turbulence': 'Draws rough, smoky noise.', 'Edge Detect': 'Shows only the edges on black.',
  'Emboss': 'Gray raised-stamp look.', 'Outline': 'Draws outlines on white.', 'Relief': 'Raised look that keeps color.'
};
