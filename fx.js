import more from './fxmore.js';
import { GRAPHS, ABOUT, applyLut } from './fxgraph.js';
import { PLUGINS, PANELS } from './plugins.js';
// Adjustments and effects, with a live preview. Each gets the layer's pixels and slider values.
const each = change => (s, w, h, v) => {
  const o = new Uint8ClampedArray(s);
  for (let i = 0; i < o.length; i += 4) [o[i], o[i + 1], o[i + 2]] = change(o[i], o[i + 1], o[i + 2], v);
  return o;
};
const light = (r, g, b) => 0.299 * r + 0.587 * g + 0.114 * b;
function autoLevel(s) {
  const low = [255, 255, 255], high = [0, 0, 0];
  for (let i = 0; i < s.length; i += 4) if (s[i + 3]) for (let c = 0; c < 3; c++) { low[c] = Math.min(low[c], s[i + c]); high[c] = Math.max(high[c], s[i + c]); }
  const fit = (x, c) => high[c] > low[c] ? (x - low[c]) * 255 / (high[c] - low[c]) : x;
  return each((r, g, b) => [fit(r, 0), fit(g, 1), fit(b, 2)])(s);
}
function hueSat(s, w, h, [turn, sat, lift]) {
  const c = Math.cos(turn * Math.PI / 180), n = Math.sin(turn * Math.PI / 180);
  const m = [0.213 + c * 0.787 - n * 0.213, 0.715 - c * 0.715 - n * 0.715, 0.072 - c * 0.072 + n * 0.928,
    0.213 - c * 0.213 + n * 0.143, 0.715 + c * 0.285 + n * 0.14, 0.072 - c * 0.072 - n * 0.283,
    0.213 - c * 0.213 - n * 0.787, 0.715 - c * 0.715 + n * 0.715, 0.072 + c * 0.928 + n * 0.072];
  return each((r, g, b) => {
    const p = [0, 3, 6].map(k => m[k] * r + m[k + 1] * g + m[k + 2] * b), l = light(...p);
    return p.map(x => { const y = l + (x - l) * sat / 100; return y + (lift > 0 ? 255 - y : y) * lift / 100; });
  })(s);
}
function blur(s, w, h, [radius]) {
  const a = new Float32Array(s.length), b = new Float32Array(s.length);
  for (let i = 0; i < s.length; i += 4) { const k = s[i + 3] / 255; a[i] = s[i] * k; a[i + 1] = s[i + 1] * k; a[i + 2] = s[i + 2] * k; a[i + 3] = s[i + 3]; }
  const pass = (from, to, length, lines, step, jump) => {
    for (let line = 0; line < lines; line++) for (let c = 0; c < 4; c++) {
      const base = line * jump + c, at = n => from[base + Math.max(0, Math.min(length - 1, n)) * step];
      let sum = 0;
      for (let n = -radius; n <= radius; n++) sum += at(n);
      for (let n = 0; n < length; n++) { to[base + n * step] = sum / (2 * radius + 1); sum += at(n + radius + 1) - at(n - radius); }
    }
  };
  for (let n = 0; n < 3; n++) { pass(a, b, w, h, 4, w * 4); pass(b, a, h, w, w * 4, 4); }
  const o = new Uint8ClampedArray(s.length);
  for (let i = 0; i < s.length; i += 4) { const k = a[i + 3] / 255 || 1; o[i] = a[i] / k; o[i + 1] = a[i + 1] / k; o[i + 2] = a[i + 2] / k; o[i + 3] = a[i + 3]; }
  return o;
}
function pixelate(s, w, h, [size]) {
  const o = new Uint8ClampedArray(s);
  for (let y = 0; y < h; y += size) for (let x = 0; x < w; x += size) {
    const sum = [0, 0, 0, 0], cells = [];
    for (let v = y; v < Math.min(h, y + size); v++) for (let u = x; u < Math.min(w, x + size); u++) {
      const i = (v * w + u) * 4; cells.push(i); sum[3] += s[i + 3];
      for (let c = 0; c < 3; c++) sum[c] += s[i + c] * s[i + 3];
    }
    const mix = [0, 1, 2].map(c => sum[c] / (sum[3] || 1));
    for (const i of cells) o.set([...mix, sum[3] / cells.length], i);
  }
  return o;
}
function noise(s, w, h, [amount]) {
  const o = new Uint8ClampedArray(s);
  for (let i = 0; i < o.length; i += 4) {
    let x = Math.imul(i ^ 61, 0x45d9f3b); x = Math.imul(x ^ (x >>> 16), 0x45d9f3b); // same noise in preview and result
    const add = (((x ^ (x >>> 16)) >>> 0) / 2 ** 32 - 0.5) * amount * 2.55;
    for (let c = 0; c < 3; c++) o[i + c] = s[i + c] + add;
  }
  return o;
}
function grid3(s, w, h, k) {
  const o = new Uint8ClampedArray(s);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let c = 0; c < 3; c++) {
    let sum = 0;
    for (let n = 0; n < 9; n++) if (k[n]) sum += k[n] * s[(Math.max(0, Math.min(h - 1, y + (n / 3 | 0) - 1)) * w + Math.max(0, Math.min(w - 1, x + n % 3 - 1))) * 4 + c];
    o[(y * w + x) * 4 + c] = sum;
  }
  return o;
}
function vignette(s, w, h, [amount]) {
  const o = new Uint8ClampedArray(s);
  for (let i = 0; i < o.length; i += 4) {
    const x = (i / 4 % w + 0.5) / w - 0.5, y = (Math.floor(i / 4 / w) + 0.5) / h - 0.5, keep = 1 - amount / 100 * Math.min(1, (x * x + y * y) * 2);
    for (let c = 0; c < 3; c++) o[i + c] = s[i + c] * keep;
  }
  return o;
}
// name: [slider list as [label, min, max, start], function]
export const GROUPS = {
  Adjustments: {
    'Auto-Level': [[], autoLevel],
    'Black and White': [[], each((r, g, b) => Array(3).fill(light(r, g, b)))],
    'Brightness / Contrast': [[['Brightness', -100, 100, 0], ['Contrast', -100, 100, 0]], each((r, g, b, [add, con]) => [r, g, b].map(x => (x - 128) * (con > 0 ? 1 + con / 33 : 1 + con / 100) + 128 + add * 1.28))],
    'Hue / Saturation': [[['Hue', -180, 180, 0], ['Saturation', 0, 200, 100], ['Lightness', -100, 100, 0]], hueSat],
    'Invert Colors': [[], each((r, g, b) => [255 - r, 255 - g, 255 - b])],
    'Posterize': [[['Levels', 2, 16, 4]], each((r, g, b, [n]) => [r, g, b].map(x => Math.round(x * (n - 1) / 255) * 255 / (n - 1)))],
    'Sepia': [[['Intensity', 0, 100, 100]], each((r, g, b, [k]) => [[0.393, 0.769, 0.189], [0.349, 0.686, 0.168], [0.272, 0.534, 0.131]].map((m, i) => { const old = [r, g, b][i]; return old + (m[0] * r + m[1] * g + m[2] * b - old) * k / 100; }))]
  },
  Effects: {
    'Gaussian Blur': [[['Radius', 1, 30, 3]], blur],
    'Pixelate': [[['Cell size', 2, 50, 8]], pixelate],
    'Add Noise': [[['Amount', 0, 100, 25]], noise],
    'Sharpen': [[['Amount', 1, 20, 5]], (s, w, h, [a]) => grid3(s, w, h, [0, -a / 10, 0, -a / 10, 1 + a * 0.4, -a / 10, 0, -a / 10, 0])],
    'Emboss': [[], (s, w, h) => grid3(s, w, h, [-2, -1, 0, -1, 1, 1, 0, 1, 2])],
    'Edge Detect': [[], (s, w, h) => grid3(s, w, h, [-1, -1, -1, -1, 8, -1, -1, -1, -1])],
    'Vignette': [[['Strength', 0, 100, 60]], vignette]
  }
};
const svg = body => `<svg width="28" height="28" viewBox="0 0 24 24">${body}</svg>`;
const rect = (x, y, w, h, fill, more = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" ${more}/>`;
const path = (d, fill, more = '') => `<path d="${d}" fill="${fill}" ${more}/>`;
const ring = (cx, cy, r, fill, more = 'stroke="#777"') => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}" ${more}/>`;
const pie = (colors, cy = 12, r = 10) => colors.map((c, i) => {
  const at = n => { const a = n / colors.length * 2 * Math.PI; return `${12 + r * Math.sin(a)} ${cy - r * Math.cos(a)}`; };
  return path(`M12 ${cy}L${at(i)}A${r} ${r} 0 0 1 ${at(i + 1)}z`, c);
}).join('') + ring(12, cy, r, 'none');
const frame = 'stroke="#777"';
const ICON = {
  'Auto-Level': rect(3, 14, 5, 7, '#444') + rect(9.5, 9, 5, 12, '#999') + rect(16, 3, 5, 18, '#eee', frame),
  'Black and White': pie(['#fff', '#ddd', '#bbb', '#999', '#777', '#555', '#333', '#111']),
  'Brightness / Contrast': ring(12, 12, 6, '#fff') + path('M12 6a6 6 0 0 1 0 12z', '#888') + path('M12 1v3M12 20v3M1 12h3M20 12h3M4 4l2 2M18 18l2 2M20 4l-2 2M6 18l-2 2', 'none', 'stroke="#f5a623" stroke-width="2"'),
  'Hue / Saturation': pie(['#e53935', '#fb8c00', '#fdd835', '#43a047', '#1e88e5', '#8e24aa'], 9, 8) + path('M3 21h18', 'none', 'stroke="#888" stroke-width="2"') + ring(15, 21, 2.5, '#fff'),
  'Invert Colors': rect(2, 2, 20, 20, '#fff') + path('M2 2h20L2 22z', '#111') + path('M15.500 8.500a5 5 0 0 1-7 7z', '#111') + path('M8.500 15.500a5 5 0 0 1 7-7z', '#fff') + rect(2, 2, 20, 20, 'none', frame),
  'Posterize': rect(2, 5, 7, 14, '#444') + rect(9, 5, 6, 14, '#888') + rect(15, 5, 7, 14, '#ccc') + rect(2, 5, 20, 14, 'none', frame),
  'Sepia': pie(['#f3e6c8', '#e3cda3', '#cfae7e', '#b48c5e', '#96704a', '#7d5a3a']),
  'Gaussian Blur': path('M12 2C9 7 5 11 5 15a7 7 0 0 0 14 0c0-4-4-8-7-13z', '#2f7ed8') + path('M15.500 11c1 2 1.500 3 1.500 4.500a5 5 0 0 1-3 4.300', 'none', 'stroke="#fff" stroke-width="1.8" stroke-linecap="round"'),
  'Pixelate': rect(2, 2, 20, 20, '#fff', frame) + rect(3, 3, 11, 11, '#8e4fc4') + rect(10, 10, 11, 11, '#2f7ed8') + rect(10, 10, 4, 4, '#fff'),
  'Add Noise': path('M3 9h4l5-5v16l-5-5H3z', '#888') + path('M15 9q2.500 3 0 6M18 6q5 6 0 12', 'none', 'stroke="#2f7ed8" stroke-width="2" stroke-linecap="round"'),
  'Sharpen': path('M12 1L5 22h7z', '#2f7ed8') + path('M12 1l7 21h-7z', '#fff') + path('M12 1L5 22h14z', 'none', 'stroke="#2f7ed8"'),
  'Emboss': rect(4, 4, 16, 16, '#aaa') + path('M2 2h20l-2 2H4v16l-2 2z', '#eee') + path('M22 2v20H2l2-2h16V4z', '#555'),
  'Edge Detect': rect(2, 2, 20, 20, '#111') + path('M12 5l7 13H5z', 'none', 'stroke="#4df" stroke-width="2"'),
  'Vignette': rect(2, 2, 20, 20, '#222') + ring(12, 12, 8, '#777', '') + ring(12, 12, 5, '#fff', '')
};
// Merge in the other features, sorted by name, with Paint.NET's effect categories as headings.
const extra = more({ each, light, blur, grid3, rect, path, ring, pie });
const sorted = list => Object.fromEntries(Object.keys(list).sort().map(n => [n, list[n]]));
const known = GROUPS.Effects;
const also = { Blurs: ['Gaussian Blur'], Distort: ['Pixelate'], Noise: ['Add Noise'], Photo: ['Sharpen', 'Vignette'], Stylize: ['Edge Detect', 'Emboss'] };
const sections = Object.entries(extra.effects).map(([heading, list]) => [heading, sorted({ ...list, ...Object.fromEntries((also[heading] || []).map(n => [n, known[n]])) })]);
export const all = { Adjustments: sorted({ ...GROUPS.Adjustments, ...extra.adjust }), Effects: Object.assign({}, ...sections.map(([, list]) => list)) };
const headings = Object.fromEntries(sections.map(([heading, list]) => [Object.keys(list)[0], heading]));
// A pale orange border marks icons still waiting for approval.
const unapproved = new Set(['Auto-Level', 'Emboss', 'Edge Detect', 'Vignette', ...Object.keys(extra.icons)]);
Object.assign(ICON, extra.icons);
all.Plugins = PLUGINS;
ABOUT['Align Object'] = 'Moves the drawing on a transparent layer to the center, an edge or a corner.';
ABOUT['Replace Colors'] = 'Swaps one color for another. Tolerance decides how close a color must be.';
ICON['Align Object'] = rect(2, 2, 20, 20, 'none', 'stroke="#888"') + rect(8, 8, 8, 8, '#2f7ed8') + path('M12 2v4M12 18v4M2 12h4M18 12h4', 'none', 'stroke="#888" stroke-width="2"');
ICON['Replace Colors'] = rect(2, 2, 10, 10, '#e53935') + rect(12, 12, 10, 10, '#2f7ed8') + path('M14 5h5v5M5 14v5h5', 'none', 'stroke="#888" stroke-width="2"');
unapproved.add('Align Object'); unapproved.add('Replace Colors');
const SHADES = {
  Temperature: '#4a90ff,#fff,#ff9a2e',
  Tint: '#d44fd4,#fff,#3a9d4a',
  Hue: '#0ff,#00f,#f0f,#f00,#ff0,#0f0,#0ff',
  Saturation: 'hsl(180,0%,55%),hsl(240,17%,55%),hsl(300,33%,52%),hsl(0,50%,50%),hsl(60,67%,50%),hsl(120,83%,48%),hsl(180,100%,50%)',
  Lightness: '#000,#fff'
};
const BUTTONS = [
  ['pluginsButton', 'Plugins', 'Plugins', path('M4 7h5a2.5 2.5 0 1 1 5 0h5v5a2.5 2.5 0 1 1 0 5v4H4z', '#4caf50')],
  ['adjustButton', 'Adjustments', 'Adjust', ring(12, 12, 9, '#fff') + path('M12 3a9 9 0 0 1 0 18z', '#555')],
  ['effectsButton', 'Effects', 'Effects', path('M9 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2z', '#f5b921') + path('M18 13l1 3 3 1-3 1-1 3-1-3-3-1 3-1z', '#8e4fc4')]
];
export function createEffects({ editor, say, into, view: canvas }) {
  const box = document.createElement('dialog');
  box.id = 'fx'; box.tabIndex = -1;
  box.innerHTML = '<div class="fxcard"><h3></h3><small>Orange dot = new icon, waiting for your OK</small><div class="fxgrid"></div><div class="fxfoot"><p class="note" hidden></p><p><button class="about" aria-label="What does this do?" aria-pressed="false">?</button><button>Cancel</button><button>Apply</button></p></div></div><div class="fxcard fxset" hidden><div class="fxhead"><h3></h3><span class="fxseg"></span></div><div class="fxbody"></div></div>';
  document.body.append(box);
  const title = box.querySelector('h3'), grid = box.querySelector('.fxgrid'), panel = box.querySelector('.fxset'), sliders = panel.querySelector('.fxbody'), seg = panel.querySelector('.fxseg'), [why, no, yes] = box.querySelectorAll('p button'), note = box.querySelector('.note');
  let graph = null, view = 'graph', head = null;
  const explain = () => note.textContent = ABOUT[chosen] || 'Pick an icon first, then tap ? to read about it.';
  why.onclick = () => { note.hidden = !note.hidden; why.setAttribute('aria-pressed', !note.hidden); explain(); };
  let job = null, waiting = 0, chosen = '';
  const find = () => all.Adjustments[chosen] || all.Effects[chosen] || all.Plugins[chosen];
  let worker = null, busy = false, again = false, applying = false;
  const working = on => { busy = on; box.classList.toggle('busy', on); };
  const stop = () => { worker?.terminate(); worker = null; again = applying = false; working(false); yes.textContent = PLUGINS[chosen] ? 'OK' : 'Apply'; };
  const inputs = () => ({ width: job.source.width, height: job.source.height, extra: head?.data(),
    values: [...sliders.querySelectorAll('input[type=range]')].map(i => +i.value),
    colors: [document.getElementById('color').value, document.getElementById('color2').value] });
  const show = out => { head?.shown?.(out); editor.adjustShow(job, new ImageData(out, job.source.width, job.source.height)); };
  const here = () => { if (graph) return show(applyLut(job.source.data, graph.params())); const { width, height, values, colors, extra } = inputs(); show(find()[1](job.source.data, width, height, values, colors, extra)); };
  const run = () => {
    waiting = 0;
    if (!job || !find()) return;
    if (busy) { again = true; return; }
    const first = !worker;
    if (!worker) {
      worker = new Worker(new URL('./fxworker.js', import.meta.url), { type: 'module' });
      worker.onmessage = ({ data }) => {
        working(false); show(data);
        if (again) { again = false; run(); } else if (applying) close(true);
      };
      worker.onerror = () => { const apply = applying; stop(); here(); if (apply) close(true); };
    }
    working(true);
    worker.postMessage({ name: chosen, lut: graph?.params(), pixels: first ? job.source.data : null, ...inputs() });
  };
  const soon = () => { if (!waiting) waiting = setTimeout(run, 30); };
  // A pinned box is not modal: it stays open after Apply, and its tool icon closes it.
  let openGroup = '', opener = null;
  const pin = document.createElement('button');
  pin.className = 'fxpin'; pin.setAttribute('aria-label', 'Keep this window open');
  pin.innerHTML = '<svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M6 2h6l-1 5 3 3H4l3-3zM9 10v6"/></svg>';
  why.after(pin);
  // Replace Colors can be expanded, with a double arrow like the Colors window's More button.
  const grow = document.createElement('button');
  grow.className = 'fxgrow'; grow.setAttribute('aria-label', 'Expand or shrink');
  grow.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5l-7 7 7 7M20 5l-7 7 7 7"/></svg>';
  no.before(grow);
  // Every plugin window is non-modal, with the main picture beside it and zoom still working.
  box.classList.add('plugin'); // every window that edits the picture behaves the same
  const plugged = () => box.open;
  const beside = () => canvas.beside(plugged() && !box.classList.contains('wide') ? Math.max(0, document.querySelector('main').getBoundingClientRect().right - box.getBoundingClientRect().left + 8) : 0);
  grow.onclick = () => { localStorage.setItem('paint-rc-wide', box.classList.toggle('wide') ? 'yes' : 'no'); present(); };
  const pinned = () => pin.getAttribute('aria-pressed') === 'true';
  // Rule: a window that would need scrolling pushes the list to the side.
  const sideways = () => {
    box.classList.remove('side', 'strip'); box.style.height = ''; arrange();
    // Levels is finished (v49 layout): icons on top, window from the top of the screen.
    if (chosen === 'Levels') { box.style.top = box.style.marginTop = box.style.maxHeight = ''; return; }
    // Long windows take the top right corner (over dark mode); a short scroll stays below its icon.
    const long = box.classList.contains('rcmode') || (!panel.hidden && panel.scrollHeight - panel.clientHeight > 60);
    if (!long || box.classList.contains('wide')) return;
    const few = grid.querySelectorAll('button').length < 3; // 3 or more icons: a sideways row on top
    box.classList.add(few ? 'side' : 'strip'); arrange();
    if (few) box.style.height = `calc(100% - ${box.style.top} - 8px)`;
  };
  const present = () => {
    if (box.open) box.close();
    const wide = box.classList.contains('wide');
        box.style.top = wide ? '' : opener.parentElement.getBoundingClientRect().bottom + 4 + 'px';
    box.style.marginTop = wide ? '' : '0';
    box.style.maxHeight = box.style.top && `calc(100% - ${box.style.top} - 8px)`;
    box.style.height = '';
    box.show();
    sideways();
    box.focus(); beside();
  };
  pin.onclick = () => { pin.setAttribute('aria-pressed', !pinned()); localStorage.setItem('paint-fx-pin-' + openGroup, pinned() ? 'yes' : 'no'); present(); };
  // Replace Colors gives the buttons their own card, so the icons can sit beside it.
  const first = box.querySelector('.fxcard'), foot = first.querySelector('.fxfoot'), footCard = document.createElement('div');
  footCard.className = 'fxcard footcard';
  const arrange = () => {
    if (box.classList.contains('rcmode') || box.classList.contains('side') || box.classList.contains('strip')) { footCard.append(foot); box.append(footCard); } else { first.append(foot); footCard.remove(); }
  };
  // Drop the preview and clear the choice, keeping the box open.
  const rest = () => {
    clearTimeout(waiting); waiting = 0; stop();
    if (job) editor.adjustEnd(job, false);
    job = null; chosen = ''; yes.disabled = true; box.classList.remove('wide', 'rcmode', 'tool', 'side', 'strip'); box.querySelector('.rcswaps')?.remove(); box.querySelector('.fxhead .rcgrow')?.remove(); arrange(); panel.hidden = true; head = graph = null;
    for (const b of grid.children) b.dataset.fx && b.setAttribute('aria-pressed', false);
    beside();
  };
  const close = keep => {
    clearTimeout(waiting); waiting = 0; stop();
    if (job) editor.adjustEnd(job, keep && chosen);
    job = null;
    if (keep && pinned()) { rest(); present(); } else { box.close(); beside(); }
  };
  // Outside the box. Pinned: touching a control drops the preview. Replace Colors: the
  // picture can be zoomed and moved, and unpinned only one quick tap cancels.
  let out = null, swallow = 0;
  const outside = t => !box.contains(t) && !t.closest('footer,#darkButton,#pluginsButton,#adjustButton,#effectsButton');
  addEventListener('pointerdown', e => {
    if (!box.open || !outside(e.target)) return;
    out = e.isPrimary ? { x: e.clientX, y: e.clientY, time: e.timeStamp, main: !!e.target.closest('main') } : null;
  }, true);
  addEventListener('pointerup', e => {
    const t = out; out = null;
    if (!t || !box.open || !e.isPrimary || e.timeStamp - t.time >= 450 || Math.hypot(e.clientX - t.x, e.clientY - t.y) >= 15) return;
    if (t.main || pinned()) { // shake: this window stays open
      box.animate([0, -10, 10, -6, 0].map(x => ({ translate: x + 'px' })), 300); say('Use Cancel to close this window');
    } else if (!pinned() && document.getElementById('tapCancel').checked) { swallow = performance.now(); close(false); }
  }, true);
  addEventListener('pointercancel', () => out = null, true);
  addEventListener('click', e => { // the cancelling tap presses nothing else
    if (outside(e.target) && (performance.now() - swallow < 500 || (plugged() && !pinned()))) { e.stopPropagation(); e.preventDefault(); }
  }, true);
  // Apply waits for the preview that is still being worked out.
  const apply = () => {
    if (waiting) { clearTimeout(waiting); run(); }
    if (!busy) return close(true);
    applying = true; yes.disabled = true; yes.textContent = 'Working…';
  };
  function row([label, min, max, start]) {
    const el = document.createElement('div');
    el.className = 'fxrow';
    el.innerHTML = `<div><span>${label}</span><button class="step" aria-label="Decrease">−</button><input type="text" inputmode="${min < 0 ? 'text' : 'numeric'}" aria-label="${label}"><button class="step" aria-label="Increase">+</button></div>
      <div><input type="range" min="${min}" max="${max}" aria-label="${label}"><button class="reset" aria-label="Reset ${label}">↺</button></div>`;
    const [less, more, reset] = el.querySelectorAll('button'), [text, range] = el.querySelectorAll('input');
    const mark = n => { el.classList.toggle('changed', n !== start); reset.disabled = n === start; };
    const set = v => {
      const n = String(v).trim() === '' || !Number.isFinite(+v) ? +range.value : Math.max(min, Math.min(max, Math.round(+v)));
      range.value = text.value = n; mark(n); soon();
    };
    range.value = text.value = start; mark(start);
    if (SHADES[label]) { range.className = 'shade'; range.style.setProperty('--g', `linear-gradient(90deg,${SHADES[label]})`); }
    range.oninput = () => set(range.value);
    text.onchange = () => set(text.value);
    less.onclick = () => set(+range.value - 1); more.onclick = () => set(+range.value + 1);
    reset.onclick = () => set(start);
    less.onmousedown = more.onmousedown = e => e.preventDefault(); // keeps the keyboard open
    return el;
  }
  // Curves and Levels can be shown as a graph (like Paint.NET) or as sliders.
  function build() {
    const tool = GRAPHS[chosen];
    graph = tool && view === 'graph' ? tool(soon, job.source.data) : null;
    box.classList.toggle('tool', !!graph);
    box.querySelector('.rcswaps')?.remove(); box.querySelector('.fxhead .rcgrow')?.remove();
    head = PANELS[chosen]?.(job, soon, () => inputs().values) || null;
    if (head?.foot) box.querySelector('.fxfoot').prepend(head.foot);
    if (head?.grow) { head.grow.innerHTML = grow.innerHTML; head.grow.onclick = grow.onclick; panel.querySelector('.fxhead').append(head.grow); }
    const parts = graph ? [graph.el] : [...(head ? [head.el] : []), ...(find()?.[0] || []).map(row)];
    seg.replaceChildren(); seg.hidden = !tool;
    if (tool) {
      for (const [id, text] of [['graph', 'Graph'], ['sliders', 'Sliders']]) {
        const b = document.createElement('button'); b.textContent = text; b.setAttribute('aria-pressed', view === id);
        b.onclick = () => { stop(); view = id; build(); soon(); };
        seg.append(b);
      }
    }
    sliders.replaceChildren(...parts);
    panel.hidden = !parts.length; panel.querySelector('h3').textContent = chosen;
  }
  function choose(name) {
    clearTimeout(waiting); waiting = 0; stop();
    if (job) editor.adjustEnd(job, false);
    job = editor.adjustStart();
    if (!job) { say('Show the current layer first'); name = ''; }
    chosen = name;
    for (const b of grid.children) b.dataset.fx && b.setAttribute('aria-pressed', b.dataset.fx === name);
    explain(); build();
    yes.disabled = !find();
    yes.textContent = PLUGINS[name] ? 'OK' : 'Apply';
    box.classList.toggle('rcmode', name === 'Replace Colors');
    box.classList.toggle('wide', name === 'Replace Colors' && localStorage.getItem('paint-rc-wide') === 'yes');
    arrange();
    if (box.open) { const first = grid.parentElement, y = grid.scrollTop, x = grid.scrollLeft, y2 = first.scrollTop; present(); grid.scrollTop = y; grid.scrollLeft = x; first.scrollTop = y2; }
    soon();
  }
  for (const [id, group, short, icon] of BUTTONS) {
    const open = document.createElement('button');
    open.id = id; open.dataset.tip = group; open.setAttribute('aria-label', group);
    open.innerHTML = svg(icon) + `<span class="lbl">${short}</span>`;
    into.append(open);
    open.onclick = () => {
      if (box.open) { const same = openGroup === group; close(false); if (same) return; }
      openGroup = group; opener = open;
      pin.setAttribute('aria-pressed', localStorage.getItem('paint-fx-pin-' + group) === 'yes');
      title.textContent = group;
      grid.replaceChildren(...Object.keys(all[group]).flatMap(name => {
        const b = document.createElement('button');
        b.dataset.fx = name; b.classList.toggle('new', unapproved.has(name)); b.classList.toggle('long', /\S{10}/.test(name)); b.innerHTML = svg(ICON[name]) + `<span>${name}</span>`;
        b.onclick = () => choose(name);
        if (group !== 'Effects' || !headings[name]) return [b];
        const h = document.createElement('h4'); h.textContent = headings[name];
        return [h, b];
      }));
      rest(); present(); // focus on the box, so no ring on the first icon
    };
  }
  no.onclick = () => close(false);
  // Only a single short, still tap outside cancels: not a swipe, long press, palm or two fingers.
  let tap = null;
  box.addEventListener('pointerdown', e => {
    tap = !plugged() && e.target === box && e.isPrimary && Math.max(e.width, e.height) < 150 ? { id: e.pointerId, x: e.clientX, y: e.clientY, time: e.timeStamp } : null;
  });
  box.addEventListener('pointerup', e => {
    const t = tap; tap = null;
    if (t && document.getElementById('tapCancel').checked && t.id === e.pointerId && e.timeStamp - t.time < 450 && Math.hypot(e.clientX - t.x, e.clientY - t.y) < 15) close(false);
  });
  box.addEventListener('pointercancel', () => tap = null);
  box.addEventListener('touchend', e => { if (e.target === box) e.preventDefault(); }, { passive: false }); // no click-through
  box.addEventListener('cancel', e => { e.preventDefault(); close(false); });
  // Shortcuts such as undo wait until the box is closed.
  addEventListener('keydown', e => { if (box.open && job && e.key !== 'Escape') e.stopImmediatePropagation(); }, true);
}
