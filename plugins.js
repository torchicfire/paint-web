// Built-in versions of the Replace Colors and Align Object plugins.
const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
const hex = c => '#' + c.map(v => v.toString(16).padStart(2, '0')).join('');
function hsv(r, g, b) {
  const max = Math.max(r, g, b), d = max - Math.min(r, g, b);
  const h = !d ? 0 : max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [Math.round(h * 60), Math.round(max ? d * 100 / max : 0), Math.round(max * 100 / 255)];
}
// values: tolerance, hardness, hue, saturation, value, old transparency, new transparency. Later swaps win.
function replace(s, w, h, values, colors, { list, from, to }) {
  const swaps = [...list, { from, to, v: values }].reverse().map(x => ({ from: rgb(x.from), to: rgb(x.to), v: x.v, hsv: hsv(...rgb(x.from)) }));
  const o = new Uint8ClampedArray(s);
  for (let i = 0; i < o.length; i += 4) {
    const own = hsv(s[i], s[i + 1], s[i + 2]);
    for (const { from: f, to: t, v: [tol, hard, hue, sat, val, oldClear, newClear], hsv: base } of swaps) {
      const d = (Math.abs(s[i] - f[0]) + Math.abs(s[i + 1] - f[1]) + Math.abs(s[i + 2] - f[2]) + Math.abs(s[i + 3] - (255 - oldClear))) / 4;
      if (d > tol || Math.abs(own[0] - base[0]) > hue || Math.abs(own[1] - base[1]) > sat || Math.abs(own[2] - base[2]) > val) continue;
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
export const PLUGINS = {
  'Align Object': [[], align],
  'Replace Colors': [[['Tolerance', 0, 255, 10], ['Color mixing hardness', 0, 255, 0], ['Max hue difference', 0, 360, 360], ['Max saturation difference', 0, 100, 100], ['Max lightness difference', 0, 100, 100], ['Old color transparency', 0, 255, 0], ['New color transparency', 0, 255, 0]], replace]
};
const make = (tag, props = {}, ...kids) => { const el = Object.assign(document.createElement(tag), props); el.append(...kids); return el; };
function picture({ data, width, height }) {
  const canvas = make('canvas', { width, height, className: 'fxcanvas plug' });
  canvas.getContext('2d').putImageData(new ImageData(data.slice(), width, height), 0, 0);
  return canvas;
}
export const PANELS = {
  'Replace Colors'({ source }, changed, values) {
    const list = [], view = picture(source), saved = make('div', { className: 'fxrgb' });
    let target = 'from';
    const input = value => make('input', { type: 'color', value, oninput: changed });
    const from = input('#ffffff'), to = input(document.getElementById('color').value);
    const seg = make('div', { className: 'fxrgb' }, 'Tap picture to pick: ');
    for (const [key, text] of [['from', 'Old'], ['to', 'New']]) {
      const b = make('button', { textContent: text, onclick: () => { target = key; for (const x of seg.querySelectorAll('button')) x.setAttribute('aria-pressed', x === b); } });
      b.setAttribute('aria-pressed', key === target); seg.append(b);
    }
    view.onpointerdown = e => {
      const r = view.getBoundingClientRect(), x = Math.floor((e.clientX - r.left) * source.width / r.width), y = Math.floor((e.clientY - r.top) * source.height / r.height);
      const i = (Math.max(0, Math.min(source.height - 1, y)) * source.width + Math.max(0, Math.min(source.width - 1, x))) * 4;
      (target === 'from' ? from : to).value = hex([...source.data.slice(i, i + 3)]); changed();
    };
    const chips = () => saved.replaceChildren(...list.map((x, n) => {
      const b = make('button', { textContent: '✕', onclick: () => { list.splice(n, 1); chips(); changed(); } });
      b.style.background = `linear-gradient(90deg,${x.from} 50%,${x.to} 50%)`; b.setAttribute('aria-label', `Remove swap ${n + 1}`);
      return b;
    }));
    const add = make('button', { textContent: 'Add another color +', onclick: () => { list.push({ from: from.value, to: to.value, v: values() }); from.value = '#000000'; chips(); changed(); } });
    const copy = make('button', { textContent: 'Copy old to new', onclick: () => { to.value = from.value; changed(); } });
    const quick = make('div', { className: 'fxrgb' }, 'Quick new: ', ...['#000000', '#ffffff', '#ff0000', '#ff8000', '#ffff00', '#00b000', '#0060ff', '#8000ff'].map(color => {
      const b = make('button', { onclick: () => { to.value = color; changed(); } });
      b.style.cssText = `background:${color};min-width:32px;width:32px;min-height:32px;padding:0`; b.setAttribute('aria-label', 'New color ' + color);
      return b;
    }));
    return {
      el: make('div', {}, seg, view, make('div', { className: 'fxrgb' }, 'Old ', from, ' → New ', to), quick, make('div', { className: 'fxrgb' }, copy, add), saved),
      data: () => ({ list, from: from.value, to: to.value })
    };
  },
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
    const key = (text, label, to, grid) => {
      const b = make('button', { textContent: text, onclick: () => { place = to; for (const x of grid.parentElement.querySelectorAll('.fxpos button')) x.setAttribute('aria-pressed', x === b); changed(); } });
      b.setAttribute('aria-label', label); b.setAttribute('aria-pressed', label === 'Center'); grid.append(b);
    };
    const both = make('div', { className: 'fxpos' }), flat = make('div', { className: 'fxpos' }), tall = make('div', { className: 'fxpos' });
    const ys = ['Top', 'Middle', 'Bottom'], xs = ['Left', 'Center', 'Right'], arrows = '↖↑↗←•→↙↓↘';
    for (let n = 0; n < 9; n++) key(arrows[n], n === 4 ? 'Center' : `${ys[n / 3 | 0]} ${xs[n % 3]}`, [n % 3 / 2, (n / 3 | 0) / 2], both);
    ['Left', 'Center', 'Right'].forEach((t, n) => key(t, 'Across ' + t, [n / 2, null], flat));
    ys.forEach((t, n) => key(t, 'Down ' + t, [null, n / 2], tall));
    const reset = make('button', { textContent: 'Reset position', onclick: () => { place = null; changed(); } });
    return {
      el: make('div', {}, note, make('h4', { textContent: 'Both' }), both, make('h4', { textContent: 'Across only' }), flat, make('h4', { textContent: 'Down only' }), tall,
        make('div', { className: 'fxrgb' }, reset), make('label', { className: 'fxrgb' }, faint, ' Show faint pixels'), view),
      data: () => ({ place, mask })
    };
  }
};
