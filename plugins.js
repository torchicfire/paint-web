// Built-in versions of the Replace Colors and Align Object plugins.
import { svg } from './icons.js';
const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
const hex = c => '#' + c.map(v => v.toString(16).padStart(2, '0')).join('');
function hsv(r, g, b) {
  const max = Math.max(r, g, b), d = max - Math.min(r, g, b);
  const h = !d ? 0 : max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [Math.round(h * 60), Math.round(max ? d * 100 / max : 0), Math.round(max * 100 / 255)];
}
// How far a pixel is from a swap's affected color, or -1 if it is not affected.
function distance(s, i, from, [tol, , hue, sat, val, oldClear], base) {
  const d = (Math.abs(s[i] - from[0]) + Math.abs(s[i + 1] - from[1]) + Math.abs(s[i + 2] - from[2]) + Math.abs(s[i + 3] - (255 - oldClear))) / 4;
  if (d > tol) return -1;
  const own = hsv(s[i], s[i + 1], s[i + 2]);
  return Math.abs(own[0] - base[0]) > hue || Math.abs(own[1] - base[1]) > sat || Math.abs(own[2] - base[2]) > val ? -1 : d;
}
// values: tolerance, hardness, hue, saturation, value, old transparency, new transparency. Later swaps win.
function replace(s, w, h, values, colors, { swaps: list }) {
  const swaps = list.filter(x => x.on).reverse().map(x => ({ from: rgb(x.from), to: rgb(x.to), v: x.v, hsv: hsv(...rgb(x.from)) }));
  const o = new Uint8ClampedArray(s);
  for (let i = 0; i < o.length; i += 4) {
    for (const { from: f, to: t, v, hsv: base } of swaps) {
      const [tol, hard, , , , , newClear] = v, d = distance(s, i, f, v, base);
      if (d < 0) continue;
      const soft = Math.max(hard, tol), k = d === 0 || soft === 255 ? 1 : 1 - d / soft;
      [...t, 255 - newClear].forEach((goal, c) => o[i + c] = Math.trunc(s[i + c] + (goal - s[i + c]) * k));
      break;
    }
  }
  return o;
}
// Smallest box around everything that is not empty (inside the selection, if any).
function bounds(w, h, filled) {
  let l = w, t = h, r = 0, b = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (filled(y * w + x)) { l = Math.min(l, x); t = Math.min(t, y); r = Math.max(r, x + 1); b = Math.max(b, y + 1); }
  return r ? { l, t, w: r - l, h: b - t } : null;
}
// place: [across, down], each 0, 0.5, 1 or null to stay.
function align(s, w, h, values, colors, { place, mask }) {
  const o = new Uint8ClampedArray(s), inside = i => !mask || mask[i] > 0;
  const area = bounds(w, h, inside), item = bounds(w, h, i => inside(i) && s[i * 4 + 3] > 0);
  if (!place || !area || !item) return o;
  const move = (at, from, span, size, have) => at === null ? have : from + Math.trunc((span - size) * at);
  const dx = move(place[0], area.l, area.w, item.w, item.l) - item.l, dy = move(place[1], area.t, area.h, item.h, item.t) - item.t;
  for (let i = 0; i < w * h; i++) if (inside(i)) o.fill(0, i * 4, i * 4 + 4);
  for (let y = item.t; y < item.t + item.h; y++) for (let x = item.l; x < item.l + item.w; x++) {
    const i = y * w + x, u = x + dx, v = y + dy;
    if (inside(i) && u >= 0 && v >= 0 && u < w && v < h && inside(v * w + u)) o.set(s.subarray(i * 4, i * 4 + 4), (v * w + u) * 4);
  }
  return o;
}
export const PLUGINS = { 'Align Object': [[], align], 'Replace Colors': [[], replace] };
const make = (tag, props = {}, ...kids) => { const el = Object.assign(document.createElement(tag), props); el.append(...kids); return el; };
const toRgb = ([h, s, v]) => [5, 3, 1].map(n => { const k = (n + h / 60) % 6; return Math.round((v / 100) * (1 - s / 100 * Math.max(0, Math.min(k, 4 - k, 1))) * 255); });
const QUICK = ['#ffffff', '#c0c0c0', '#808080', '#404040', '#000000', '#ff0000', '#ff6a00', '#ffff00', '#00ff00', '#00ffff', '#0000ff', '#ff00ff'];
const ADJUST = [['Tolerance', 255, 10], ['Color mixing hardness', 255, 0], ['Max hue difference', 360, 360], ['Max saturation difference', 100, 100], ['Max lightness difference', 100, 100], ['Old color transparency', 255, 0], ['New color transparency', 255, 0]];
// One labeled control: slider (optional), number box, up/down steps and reset (optional).
function control(label, max, write, start, slide = true, past) {
  const range = make('input', { type: 'range', min: 0, max }), text = make('input', { type: 'text', inputMode: 'numeric', className: 'rcnum' });
  const set = v => write(Math.max(0, Math.min(max, Math.round(+v) || 0)));
  const note = (v = range.value) => { if (past && past().at(-1) !== +v) past().push(+v); };
  const up = make('button', { textContent: '▲', onclick: () => { note(); set(+text.value + 1); } }), down = make('button', { textContent: '▼', onclick: () => { note(); set(+text.value - 1); } });
  up.ariaLabel = 'Increase ' + label; down.ariaLabel = 'Decrease ' + label; range.ariaLabel = text.ariaLabel = label;
  range.oninput = () => set(range.value); text.onchange = () => { note(); set(text.value); };
  range.onpointerdown = () => note();
  const el = make('div', { className: 'rcrow' }, make('span', { textContent: label }), ...(slide ? [range] : []), text, make('i', {}, up, down));
  let undo;
  if (past) el.append(undo = make('button', { innerHTML: svg('undo'), className: 'rcreset', ariaLabel: 'Undo ' + label, onclick: () => { if (past().length) set(past().pop()); } }));
  else if (start !== undefined) el.append(make('button', { textContent: '↺', className: 'rcreset', ariaLabel: 'Reset ' + label, onclick: () => set(start) }));
  return { el, range, show: v => { if (undo) undo.disabled = !past().length; range.value = v; if (document.activeElement !== text) text.value = v; } };
}
function replacePanel({ source }, changed) {
  const { width, height } = source, fresh = () => ({ from: document.getElementById('color').value, to: document.getElementById('color2').value, v: ADJUST.map(a => a[2]) });
  const swaps = [fresh()];
  let n = 0, pick = 'from', hsvNow = [0, 0, 100], open = false;
  const cur = () => swaps[n];
  const done = () => { render(); changed(); };
  const put = (key, value) => { if (key === 'from') cur().to = value; // New color starts as a copy
    cur()[key] = value; cur().on = key === 'to'; // a new affected color waits for a New color
    done(); };
  const hexBox = key => { const t = make('input', { type: 'text', className: 'rchex', maxLength: 7, ariaLabel: 'Hex' }); t.onchange = () => { const v = t.value.trim().replace(/^#?/, '#').toLowerCase(); /^#[0-9a-f]{6}$/.test(v) ? put(key, v) : render(); }; return t; };
  const swatch = key => make('button', { className: 'rcswatch', ariaLabel: key === 'from' ? 'Affected color' : 'New color', onclick: () => { pick = key; render(); } });
  const sw = { from: swatch('from'), to: swatch('to') }, hx = { from: hexBox('from'), to: hexBox('to') };
  const channel = (key, i, v) => { const c = rgb(cur()[key]); c[i] = v; put(key, hex(c)); };
  const past = label => () => (cur().past ||= {})[label] ||= [];
  const affected = ['R', 'G', 'B'].map((l, i) => control(l, 255, v => channel('from', i, v), undefined, false));
  const news = ['R', 'G', 'B'].map((l, i) => control(l, 255, v => channel('to', i, v), 255, true, past(l)));
  const hsvs = ['H', 'S', 'V'].map((l, i) => control(l, i ? 100 : 360, v => { hsvNow[i] = v; put('to', hex(toRgb(hsvNow))); }, [0, 0, 100][i], true, past(l)));
  const adjust = ADJUST.map(([l, max, start], i) => control(l, max, v => { cur().v[i] = v; done(); }, start));
  const group = (title, ...kids) => make('fieldset', {}, make('legend', { textContent: title }), ...kids);
  const copy = make('button', { textContent: 'Copy affected color', onclick: () => put('to', cur().from) });
  const groups = { from: group('Affected color', make('div', { className: 'rcline' }, sw.from, ...affected.map(c => c.el), hx.from)), to: group('New color', make('div', { className: 'rcline' }, sw.to, copy, hx.to)) };
  // Pressing anywhere in a box (except Copy) makes it the one a tap picks for.
  for (const key of ['from', 'to']) groups[key].onclick = e => { if (e.target !== copy && pick !== key) { pick = key; render(); } };
  const chips = QUICK.map(c => { const b = make('button', { ariaLabel: 'New color ' + c, onclick: () => put('to', c) }); b.style.background = c; return b; });
  const extra = make('div', {}, ...adjust.map(c => c.el));
  const toggle = make('button', { onclick: () => { open = !open; render(); } });
  const prev = make('button', { textContent: '◂ Previous', onclick: () => { n--; pick = 'from'; done(); } }), count = make('span');
  const next = make('button', { onclick: () => { if (n === swaps.length - 1) swaps.push(fresh()); n++; pick = 'from'; done(); } });
  const remove = make('button', { innerHTML: svg('discard'), className: 'rcdiscard', ariaLabel: 'Remove this swap', onclick: () => { swaps.splice(n, 1); n = Math.min(n, swaps.length - 1); pick = 'from'; done(); } });
  const radios = ['from', 'to'].map(key => { const r = make('input', { type: 'radio', name: 'rcpick', onchange: () => { pick = key; render(); } }); return [r, make('label', {}, r, key === 'from' ? ' Affected' : ' New')]; });
  // Two pictures that zoom together: the original and the result. Small window shows the result.
  const orig = make('canvas', { width, height }), art = make('canvas', { width, height }), artx = art.getContext('2d');
  orig.getContext('2d').putImageData(source, 0, 0); artx.putImageData(source, 0, 0);
  const panes = [[orig, 'Original'], [art, 'New color']].map(([image, title]) => {
    const view = make('canvas'), frame = make('div', { className: 'rcview' }, view);
    return { image, view, frame, el: make('div', { className: 'rcpane' }, make('small', { textContent: title }), frame) };
  });
  let z = 1, ox = 0, oy = 0, scale = 1, mark = null, markAt = 0, tap = null, timer = 0; const fingers = new Map();
  const draw = () => {
    for (const [i, { image, view, frame }] of panes.entries()) {
      const W = frame.clientWidth, H = frame.clientHeight, d = devicePixelRatio || 1, ctx = view.getContext('2d');
      if (!W || !H) continue;
      view.width = Math.round(W * d); view.height = Math.round(H * d);
      scale = Math.min(W / width, H / height) * z;
      const fit = (o, size, room) => size <= room ? (room - size) / 2 : Math.min(0, Math.max(room - size, o));
      ox = fit(ox, width * scale, W); oy = fit(oy, height * scale, H);
      ctx.setTransform(d * scale, 0, 0, d * scale, d * ox, d * oy); ctx.imageSmoothingEnabled = false; ctx.drawImage(image, 0, 0);
      if (!mark || (i !== markAt && panes[1 - i].frame.clientWidth)) continue; // only on the picture pressed
      ctx.setTransform(d, 0, 0, d, 0, 0);
      const cx = ox + (mark[0] + 0.5) * scale, cy = oy + (mark[1] + 0.5) * scale, cross = new Path2D();
      cross.arc(cx, cy, 8, 0, 7);
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { cross.moveTo(cx + a * 8, cy + b * 8); cross.lineTo(cx + a * 18, cy + b * 18); }
      for (const [color, w] of [['#000', 4], ['#fff', 1.5]]) { ctx.strokeStyle = color; ctx.lineWidth = w; ctx.stroke(cross); }
    }
  };
  const zoom = (by, cx, cy, frame) => {
    const r = frame.getBoundingClientRect(), old = z; z = Math.max(1, Math.min(60, z * by));
    ox = cx - r.left - (cx - r.left - ox) * z / old; oy = cy - r.top - (cy - r.top - oy) * z / old; draw();
  };
  const pixel = e => {
    const r = e.currentTarget.getBoundingClientRect(), px = Math.floor((e.clientX - r.left - ox) / scale), py = Math.floor((e.clientY - r.top - oy) / scale);
    return px >= 0 && py >= 0 && px < width && py < height ? [px, py] : null;
  };
  const sample = (e, key) => {
    const p = pixel(e); if (!p) return;
    mark = p; markAt = e.frame === panes[1].frame ? 1 : 0;
    // Affected colors always come from the original; a new color comes from the picture tapped.
    const from = key === 'to' && e.frame === panes[1].frame ? art : orig;
    put(key, hex([...from.getContext('2d').getImageData(p[0], p[1], 1, 1).data.slice(0, 3)]));
  };
  for (const [i, { frame }] of panes.entries()) {
    const kept = e => ({ clientX: e.clientX, clientY: e.clientY, button: e.button, type: e.pointerType, currentTarget: frame, frame });
    const keyFor = (button, type) => button === 2 ? pick = 'to' : type === 'mouse' ? pick = 'from' : pick;
    frame.onpointerdown = e => {
      frame.setPointerCapture(e.pointerId); fingers.set(e.pointerId, e); clearTimeout(timer);
      tap = fingers.size === 1 ? kept(e) : null;
      if (tap) timer = setTimeout(() => { if (tap && !tap.slid) { pick = 'to'; sample(tap, 'to'); tap = null; } }, 500);
    };
    // One finger slides the cursor; two fingers zoom and move the picture.
    frame.onpointermove = e => {
      const old = fingers.get(e.pointerId);
      if (!old) { if (mark && markAt === i) { mark = pixel(e) || mark; draw(); } return; }
      fingers.set(e.pointerId, e);
      const other = [...fingers.values()].find(f => f.pointerId !== e.pointerId);
      if (other) {
        tap = null; clearTimeout(timer);
        ox += (e.clientX - old.clientX) / 2; oy += (e.clientY - old.clientY) / 2;
        zoom(Math.hypot(e.clientX - other.clientX, e.clientY - other.clientY) / (Math.hypot(old.clientX - other.clientX, old.clientY - other.clientY) || 1), (e.clientX + other.clientX) / 2, (e.clientY + other.clientY) / 2, frame);
      } else if (tap && (tap.slid || Math.hypot(e.clientX - tap.clientX, e.clientY - tap.clientY) > 8)) {
        tap.slid = true; clearTimeout(timer); sample(kept(e), keyFor(tap.button, tap.type));
      }
    };
    frame.onpointerup = frame.onpointercancel = e => { clearTimeout(timer); fingers.delete(e.pointerId); if (tap && !tap.slid && e.type === 'pointerup') sample(tap, keyFor(e.button, e.pointerType)); tap = null; };
    frame.onwheel = e => { e.preventDefault(); zoom(e.deltaY < 0 ? 1.2 : 1 / 1.2, e.clientX, e.clientY, frame); };
    frame.oncontextmenu = e => e.preventDefault();
    new ResizeObserver(draw).observe(frame);
  }
  const reset = make('button', { textContent: '↺ Reset', onclick: () => { swaps.splice(0, swaps.length, fresh()); n = 0; mark = null; done(); } });
  const waiting = make('small', { textContent: 'Pick a New color to see the change.' });
  const shade = (range, colors) => { range.className = 'shade'; range.style.setProperty('--g', `linear-gradient(90deg,${colors.map(hex)})`); };
  function render() {
    const { from, to, v } = cur(), a = rgb(from), b = rgb(to);
    draw(); waiting.hidden = !!cur().on;
    if (hex(toRgb(hsvNow)) !== to) hsvNow = hsv(...b);
    for (const key of ['from', 'to']) { sw[key].style.background = cur()[key]; if (document.activeElement !== hx[key]) hx[key].value = cur()[key].toUpperCase(); groups[key].classList.toggle('picked', pick === key); }
    radios.forEach(([r], i) => r.checked = pick === ['from', 'to'][i]);
    affected.forEach((c, i) => c.show(a[i]));
    news.forEach((c, i) => { c.show(b[i]); shade(c.range, [0, 255].map(end => b.map((old, j) => i === j ? end : old))); });
    hsvs.forEach((c, i) => { c.show(hsvNow[i]); const at = end => toRgb(hsvNow.map((old, j) => i === j ? end : old)); shade(c.range, i ? [at(0), at(100)] : [0, 60, 120, 180, 240, 300, 360].map(at)); });
    adjust.forEach((c, i) => c.show(v[i]));
    chips.forEach((chip, i) => chip.setAttribute('aria-pressed', QUICK[i] === to));
    extra.hidden = !open; toggle.textContent = open ? 'Hide adjustment sliders ▾' : 'Show adjustment sliders ▸';
    prev.disabled = !n; remove.disabled = swaps.length === 1; count.textContent = `Swap ${n + 1} of ${swaps.length}`;
    next.classList.toggle('rcadd', n === swaps.length - 1);
    next.textContent = n === swaps.length - 1 ? 'Add next +' : 'Next ▸';
  }
  render();
  const part = (name, ...kids) => make('div', { className: name }, ...kids);
  const left = part('rcctl', part('rctop', groups.from, groups.to),
    part('rcmid', part('', make('h4', { textContent: 'RGB' }), ...news.map(c => c.el)), part('', make('h4', { textContent: 'HSV' }), ...hsvs.map(c => c.el))),
    part('rcq', make('div', { textContent: 'Quick colors for New color' }), make('div', { className: 'rcquick' }, ...chips)),
    part('rcend', toggle, extra));
  const bigger = make('button', { className: 'rcgrow', ariaLabel: 'Expand or shrink' });
  const right = make('div', { className: 'rcright' }, make('small', { className: 'rchint', textContent: 'Press: affected color (New, if selected)\nLong press: new color\nSlide: move cursor · Two fingers: zoom, move' }),
    make('div', { className: 'rcline rcpick' }, radios[0][1], radios[1][1], reset), waiting, part('rcpics', ...panes.map(p => p.el)));
  return {
    el: make('div', { className: width / height > 1.5 ? 'rc flat' : 'rc' }, right, left),
    data: () => ({ swaps }),
    grow: bigger, foot: part('rcswaps', prev, count, next, remove),
    shown: out => { artx.putImageData(new ImageData(out.slice(), width, height), 0, 0); draw(); }
  };
}
const arrow = (turn, shape) => `<svg width="24" height="24" viewBox="0 0 24 24"><g transform="rotate(${turn} 12 12)">${shape === 'mid' ? '<path d="M2 5l9 7-9 7zM22 5l-9 7 9 7z" fill="#2f7ed8"/>' : shape === 'ring' ? '<circle cx="12" cy="12" r="7" fill="none" stroke="#2f7ed8" stroke-width="4"/>' : '<path d="M12 21V6M5 12l7-7 7 7" fill="none" stroke="#2f7ed8" stroke-width="4"/>'}</g></svg>`;
function picture({ data, width, height }) {
  const canvas = make('canvas', { width, height, className: 'fxcanvas plug' });
  canvas.getContext('2d').putImageData(new ImageData(data.slice(), width, height), 0, 0);
  return canvas;
}
export const PANELS = {
  'Replace Colors': replacePanel,
  'Align Object'({ source, mask }, changed) {
    const { data, width, height } = source, inside = i => !mask || mask[i] > 0;
    const item = bounds(width, height, i => inside(i) && data[i * 4 + 3] > 0), area = bounds(width, height, inside);
    let place = [0.5, 0.5];
    const note = make('small', { textContent: !item ? 'There is no object on this layer or selection.' : item.w === area.w && item.h === area.h ? 'The area is filled, so there is nothing to move. This works on a transparent layer.' : 'Tap where the object should go.' });
    const view = picture(source), faint = make('input', { type: 'checkbox' });
    faint.onchange = () => {
      const shown = data.slice();
      if (faint.checked) for (let i = 0; i < shown.length; i += 4) if (shown[i + 3]) shown.set([0, 0, 0, 255], i);
      view.getContext('2d').putImageData(new ImageData(shown, width, height), 0, 0);
    };
    const at = make('b', { textContent: 'Center' });
    const key = (icon, label, to, grid) => {
      const b = make('button', { innerHTML: icon, onclick: () => { place = to; at.textContent = label; for (const x of grid.parentElement.querySelectorAll('.fxpos button')) x.setAttribute('aria-pressed', x === b); changed(); } });
      b.setAttribute('aria-label', label); b.setAttribute('aria-pressed', label === 'Center'); grid.append(b);
    };
    const both = make('div', { className: 'fxpos' }), flat = make('div', { className: 'fxpos' }), tall = make('div', { className: 'fxpos' });
    const ys = ['Top', 'Middle', 'Bottom'], xs = ['Left', 'Center', 'Right'], turns = [-45, 0, 45, -90, 0, 90, -135, 180, 135];
    turns.forEach((t, n) => key(arrow(t, n === 4 ? 'ring' : ''), n === 4 ? 'Center' : `${ys[n / 3 | 0]} ${xs[n % 3]}`, [n % 3 / 2, (n / 3 | 0) / 2], both));
    xs.forEach((t, n) => key(arrow([-90, 0, 90][n], n === 1 ? 'mid' : ''), 'Horizontal ' + t, [n / 2, null], flat));
    ys.forEach((t, n) => key(arrow([0, 90, 180][n], n === 1 ? 'mid' : ''), 'Vertical ' + t, [null, n / 2], tall));
    const help = make('small', { hidden: true, textContent: 'Temporarily shows every pixel that is not fully empty as solid black, so you can spot very faint ones that affect the alignment. Your picture is not changed.' });
    const why = make('button', { textContent: '?', className: 'help', ariaLabel: 'About reveal low opacity pixels', onclick: () => help.hidden = !help.hidden });
    const reset = make('button', { textContent: 'Reset position', onclick: () => { place = null; at.textContent = 'Not moved'; for (const x of both.parentElement.querySelectorAll('.fxpos button')) x.setAttribute('aria-pressed', false); changed(); } });
    return {
      el: make('div', {}, note, make('h4', { textContent: 'Both' }), both, make('h4', { textContent: 'Horizontal' }), flat, make('h4', { textContent: 'Vertical' }), tall,
        make('div', { className: 'fxrgb' }, reset), at, make('div', { className: 'fxrgb' }, make('label', {}, faint, ' Reveal low opacity pixels'), why), help, view),
      data: () => ({ place, mask })
    };
  }
};
