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
    'Sepia': [[], each((r, g, b) => [0.393 * r + 0.769 * g + 0.189 * b, 0.349 * r + 0.686 * g + 0.168 * b, 0.272 * r + 0.534 * g + 0.131 * b])]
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
export function createEffects({ editor, say, into }) {
  const open = document.createElement('button'), box = document.createElement('dialog');
  open.id = 'fxButton'; open.dataset.tip = 'Adjustments and effects';
  open.setAttribute('aria-label', open.dataset.tip);
  open.innerHTML = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="9"/><path d="M12 3a9 9 0 0 1 0 18z" fill="currentColor"/></svg><span class="lbl">Effects</span>';
  into.insertBefore(open, into.lastElementChild);
  box.id = 'fx';
  box.innerHTML = '<select aria-label="Adjustment or effect"><option value="">Choose…</option>' + Object.entries(GROUPS).map(([group, list]) =>
    `<optgroup label="${group}">${Object.keys(list).map(n => `<option>${n}</option>`).join('')}</optgroup>`).join('') +
    '</select><div></div><p><button>Cancel</button><button>Apply</button></p>';
  document.body.append(box);
  const list = box.querySelector('select'), sliders = box.querySelector('div'), [no, yes] = box.querySelectorAll('button');
  let job = null, waiting = 0;
  const find = () => GROUPS.Adjustments[list.value] || GROUPS.Effects[list.value];
  const run = () => {
    waiting = 0;
    if (!job || !find()) return;
    const { data, width, height } = job.source;
    const out = find()[1](data, width, height, [...sliders.querySelectorAll('input')].map(i => +i.value));
    editor.adjustShow(job, new ImageData(out, width, height));
  };
  const soon = () => { if (!waiting) waiting = setTimeout(run, 30); };
  const close = keep => {
    if (!job) return;
    clearTimeout(waiting); if (keep) run();
    waiting = 0; editor.adjustEnd(job, keep && list.value); job = null; box.close();
  };
  open.onclick = () => {
    job = editor.adjustStart();
    if (!job) return say('Show the current layer first');
    list.value = ''; sliders.replaceChildren(); yes.disabled = true; box.showModal();
  };
  list.onchange = () => {
    sliders.innerHTML = (find()?.[0] || []).map(([label, min, max, start]) =>
      `<label>${label} <output>${start}</output><input type="range" min="${min}" max="${max}" value="${start}"></label>`).join('');
    for (const input of sliders.querySelectorAll('input')) input.oninput = () => { input.previousElementSibling.value = input.value; soon(); };
    yes.disabled = !find();
    if (find()) soon(); else editor.adjustShow(job, job.source);
  };
  no.onclick = () => close(false); yes.onclick = () => close(true);
  box.addEventListener('cancel', e => { e.preventDefault(); close(false); });
  // Shortcuts such as undo wait until the box is closed.
  addEventListener('keydown', e => { if (box.open && e.key !== 'Escape') e.stopImmediatePropagation(); }, true);
}
