import { figure } from './figures.js';
// Layers, drawing and undo only. No file access and no input events in here.
// Bicubic (Catmull-Rom) resize: one direction, then the other.
function bicubic(image, w, h) {
  const copy = document.createElement('canvas'); copy.width = image.width; copy.height = image.height;
  const ctx = copy.getContext('2d'); ctx.drawImage(image, 0, 0);
  let data = Float32Array.from(ctx.getImageData(0, 0, image.width, image.height).data);
  for (let i = 0; i < data.length; i += 4) for (let c = 0; c < 3; c++) data[i + c] *= data[i + 3] / 255;
  const pass = (src, from, rows, to) => { // resizes the width and turns the picture on its side
    const out = new Float32Array(to * rows * 4), scale = from / to, spread = Math.max(1, scale);
    for (let x = 0; x < to; x++) {
      const mid = (x + 0.5) * scale - 0.5, taps = [];
      let total = 0;
      for (let n = Math.ceil(mid - 2 * spread); n <= mid + 2 * spread; n++) {
        const t = Math.abs(n - mid) / spread, k = t < 1 ? 1.5 * t ** 3 - 2.5 * t * t + 1 : t < 2 ? -0.5 * t ** 3 + 2.5 * t * t - 4 * t + 2 : 0;
        taps.push([Math.max(0, Math.min(from - 1, n)), k]); total += k;
      }
      for (let y = 0; y < rows; y++) for (const [n, k] of taps) for (let c = 0; c < 4; c++) out[(x * rows + y) * 4 + c] += src[(y * from + n) * 4 + c] * k / total;
    }
    return out;
  };
  data = pass(pass(data, image.width, image.height, w), image.height, w, h);
  const result = new ImageData(w, h);
  for (let i = 0; i < data.length; i += 4) {
    const alpha = Math.max(0, Math.min(255, data[i + 3]));
    for (let c = 0; c < 3; c++) result.data[i + c] = alpha ? data[i + c] * 255 / alpha : 0;
    result.data[i + 3] = alpha;
  }
  return result;
}
export function createEditor(holder, hit, changed) {
  const LIMIT = 200e6; // bytes of undo memory
  const stroke = document.createElement('canvas'), pen = stroke.getContext('2d');
  let blend = 'normal';
  let layers = [], active = 0, last = null, box = null, past = [], future = [], before = null;
  let width = 0, height = 0, tool = 'brush', strength = 1;
  // Copy of the layer taken when an eraser stroke starts, for undo and cancel.
  const backup = document.createElement('canvas'), saved = backup.getContext('2d', { willReadFrequently: true });
  // Selection: a path, shown by a tinted overlay. Tools only change what is inside it.
  let sel = null, origin, points, shape, lifted, dx = 0, dy = 0;
  const mark = document.createElement('canvas'), mk = mark.getContext('2d');
  mark.style.display = 'none'; holder.after(mark);
  const ants = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  ants.setAttribute('class', 'sel'); ants.innerHTML = '<path/><path class="ants"/>'; mark.after(ants);
  let clear = true, anywhere = false;
  function outline(path, drawing) {
    mk.clearRect(0, 0, width, height);
    ants.setAttribute('viewBox', `0 0 ${width} ${height}`);
    for (const p of ants.children) {
      p.setAttribute('d', path?.d || '');
      p.setAttribute('transform', path?.m ? path.m.toString() : '');
    }
    ants.dataset.tint = path && (drawing || !clear) ? '1' : '';
  }
  const moved = (base, m) => { const p = new Path2D(); p.addPath(base, m); p.d = base.d; p.m = m.multiply(base.m || new DOMMatrix()); return p; };
  const rectangle = (x, y, w, h) => { const p = new Path2D(); p.rect(x, y, w, h); p.d = `M${x} ${y}h${w}v${h}h${-w}z`; return p; };
  const copyTo = (ctx, image) => { ctx.globalCompositeOperation = 'copy'; ctx.drawImage(image, 0, 0); ctx.globalCompositeOperation = 'source-over'; };
  const floatOf = () => sel.float && sel.float.layer === layers[active] && past[past.length - 1] === sel.float.stamp ? sel.float : null;
  const boxOf = () => sel.box || (sel.box = bounds() || { x: 0, y: 0, w: 1, h: 1 });
  // Keep the right selection when a step is undone or redone.
  function tie(was, now) {
    const step = past[past.length - 1], { undo, redo } = step;
    step.undo = () => { undo(); sel = was; }; step.redo = () => { redo(); sel = now; };
    return step;
  }
  function select(next) {
    if (!next && !sel) return outline(null);
    if (!next) label = 'Deselect';
    const a = sel; sel = next;
    push({ bytes: 0, undo: () => { sel = a; }, redo: () => { sel = next; } });
    outline(sel); changed(true);
  }
  const clipped = (ctx, draw) => { ctx.save(); if (sel) ctx.clip(sel); draw(ctx); ctx.restore(); };
  const shifted = () => moved(sel, new DOMMatrix([1, 0, 0, 1, dx, dy]));
  const everything = () => rectangle(0, 0, width, height);
  const restore = () => {
    const ctx = layers[active].ctx;
    ctx.globalCompositeOperation = 'copy'; ctx.drawImage(backup, 0, 0); ctx.globalCompositeOperation = 'source-over';
  };
  const keepCopy = () => { backup.width = width; backup.height = height; saved.drawImage(layers[active].canvas, 0, 0); };
  function flood(x, y, tolerance) {
    x = Math.floor(x); y = Math.floor(y);
    if (x < 0 || y < 0 || x >= width || y >= height) return null;
    const src = layers[active].ctx.getImageData(0, 0, width, height).data;
    const first = y * width + x, ref = src.slice(first * 4, first * 4 + 4), limit = tolerance * 2.55;
    const seen = new Uint8Array(width * height), hit = new Uint8Array(width * height), todo = new Int32Array(width * height);
    let n = 0, x0 = x, x1 = x, y0 = y, y1 = y;
    const visit = i => {
      if (seen[i]) return;
      seen[i] = 1;
      for (let k = 0; k < 4; k++) if (Math.abs(src[i * 4 + k] - ref[k]) > limit) return;
      hit[i] = 1; todo[n++] = i;
    };
    visit(first);
    while (n) {
      const i = todo[--n], px = i % width, py = (i - px) / width;
      x0 = Math.min(x0, px); x1 = Math.max(x1, px); y0 = Math.min(y0, py); y1 = Math.max(y1, py);
      if (px) visit(i - 1);
      if (px < width - 1) visit(i + 1);
      if (py) visit(i - width);
      if (py < height - 1) visit(i + width);
    }
    return { hit, x0, x1, y0, y1 };
  }
  function setSize(w, h) {
    width = stroke.width = hit.width = mark.width = w; height = stroke.height = hit.height = mark.height = h;
  }
  // Rebuild every layer at a new size (crop, rotate, flip, resize).
  function reshape(w, h, paint) {
    const a = { layers, width, height, sel };
    setSize(w, h);
    const next = a.layers.map(l => {
      const n = make(l.name, null, { visible: l.visible, opacity: l.opacity, mode: l.mode });
      paint(n.ctx, l.canvas); return n;
    });
    const b = { layers: next, width: w, height: h, sel: null };
    const set = s => { setSize(s.width, s.height); layers = s.layers; sel = s.sel; };
    set(b); push({ bytes: a.layers.length * a.width * a.height * 4, undo: () => set(a), redo: () => set(b) }); update();
  }
  // The box around the selection.
  function bounds() {
    if (!sel) return { x: 0, y: 0, w: width, h: height };
    const c = document.createElement('canvas'); c.width = width; c.height = height;
    const ctx = c.getContext('2d', { willReadFrequently: true }); ctx.fill(sel);
    const d = ctx.getImageData(0, 0, width, height).data;
    let x0 = width, y0 = height, x1 = -1, y1 = -1;
    for (let i = 3, p = 0; i < d.length; i += 4, p++) if (d[i] > 127) {
      const x = p % width, y = (p - x) / width;
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    }
    return x1 < 0 ? null : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
  }
  // One-pixel, hard-edged line.
  function dots(a, b, color) {
    let x = Math.floor(a.x), y = Math.floor(a.y);
    const x1 = Math.floor(b.x), y1 = Math.floor(b.y), dx = Math.abs(x1 - x), dy = -Math.abs(y1 - y);
    const sx = x < x1 ? 1 : -1, sy = y < y1 ? 1 : -1;
    pen.fillStyle = color;
    for (let err = dx + dy; ;) {
      pen.fillRect(x, y, 1, 1);
      if (x === x1 && y === y1) return;
      const e2 = 2 * err;
      if (e2 >= dy) { err += dy; x += sx; }
      if (e2 <= dx) { err += dx; y += sy; }
    }
  }
  function make(name, image, props = {}) {
    const el = document.createElement('div'), canvas = document.createElement('canvas');
    canvas.width = width; canvas.height = height; el.append(canvas);
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (image) ctx.drawImage(image, 0, 0, width, height);
    return { el, canvas, ctx, name, visible: true, opacity: 1, mode: 'source-over', ...props };
  }
  function show() {
    for (const l of layers) {
      l.el.style.display = l.visible ? '' : 'none';
      l.el.style.opacity = l.opacity;
      l.el.style.mixBlendMode = { 'source-over': 'normal', lighter: 'plus-lighter' }[l.mode] || l.mode;
    }
    holder.replaceChildren(...layers.map(l => l.el));
    layers[active].el.append(stroke);
  }
  const update = () => { show(); outline(sel); changed(); };
  const stop = () => { pen.clearRect(0, 0, width, height); last = box = null; };
  let label = '', first = '', held = null;
  function push(step) {
    step.name = label;
    past.push(step); future = [];
    let used = past.reduce((n, s) => n + s.bytes, 0);
    while (used > LIMIT && past.length > 1) used -= past.shift().bytes;
  }
  function pixels(layer, x, y, w, h, draw) {
    const a = layer.ctx.getImageData(x, y, w, h); draw(layer.ctx);
    const b = layer.ctx.getImageData(x, y, w, h);
    push({ bytes: a.data.length * 2, undo: () => layer.ctx.putImageData(a, x, y), redo: () => layer.ctx.putImageData(b, x, y) });
    changed();
  }
  // Add, delete, move and merge: remember which layers existed, in what order.
  function arrange(list, index) {
    const a = layers, i = active, gone = a.filter(l => !list.includes(l)).length;
    const set = (l, n) => { layers = l; active = n; };
    set(list, index);
    push({ bytes: gone * width * height * 4, undo: () => set(a, i), redo: () => set(list, index) });
    update();
  }
  const room = () => layers.length < Math.max(2, Math.floor(64e6 / (width * height)));
  function insert(layer) {
    const list = [...layers]; list.splice(active + 1, 0, layer); arrange(list, active + 1);
  }
  const draw = (ctx, l) => {
    ctx.globalAlpha = l.opacity; ctx.globalCompositeOperation = l.mode;
    ctx.drawImage(l.canvas, 0, 0);
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  };
  let paint = null, writing = null;
  function harden(x, y, w, h) {
    x = Math.max(0, Math.floor(x)); y = Math.max(0, Math.floor(y));
    w = Math.min(width - x, Math.ceil(w) + 1); h = Math.min(height - y, Math.ceil(h) + 1);
    if (w <= 0 || h <= 0) return;
    const image = pen.getImageData(x, y, w, h), d = image.data;
    for (let i = 3; i < d.length; i += 4) d[i] = d[i] < 128 ? 0 : 255;
    pen.putImageData(image, x, y);
  }
  const api = {
    // Live preview of text, then textDone() puts it on the layer.
    text(t) {
      pen.clearRect(0, 0, width, height); stroke.style.opacity = t.alpha;
      const lines = t.value.split('\n'); let wide = 0;
      const part = { left: 0, center: 0.5, right: 1 }[t.align] || 0;
      clipped(pen, ctx => {
        ctx.save(); ctx.translate(t.x, t.y); ctx.rotate(t.a || 0); ctx.scale(t.sx || 1, t.sy || 1); ctx.translate(-t.x, -t.y);
        ctx.font = t.font; ctx.textBaseline = 'top'; ctx.textAlign = 'left'; ctx.fillStyle = t.color;
        wide = Math.max(...lines.map(line => ctx.measureText(line).width));
        const thick = Math.max(1, Math.round(t.size / 14));
        lines.forEach((line, i) => {
          const w = ctx.measureText(line).width, x = t.x - w * part, y = t.y + i * t.size * 1.2;
          ctx.fillText(line, x, y);
          if (t.underline) ctx.fillRect(x, y + t.size, w, thick);
          if (t.strike) ctx.fillRect(x, y + t.size * 0.5, w, thick);
        });
        ctx.restore();
      });
      const left = t.x - wide * part, high = lines.length * t.size * 1.2;
      // The upright box around the turned text, for hard edges and undo.
      const cos = Math.cos(t.a || 0), sin = Math.sin(t.a || 0), pad = t.size / 2;
      const ends = [[left - pad, t.y - pad], [left + wide + pad, t.y - pad], [left - pad, t.y + high + pad], [left + wide + pad, t.y + high + pad]]
        .map(([x, y]) => [(x - t.x) * (t.sx || 1), (y - t.y) * (t.sy || 1)]).map(([x, y]) => [t.x + x * cos - y * sin, t.y + x * sin + y * cos]);
      const xs = ends.map(p => p[0]), ys = ends.map(p => p[1]), x0 = Math.floor(Math.min(...xs)), y0 = Math.floor(Math.min(...ys));
      const across = Math.ceil(Math.max(...xs)) - x0, down = Math.ceil(Math.max(...ys)) - y0;
      if (api.hard) harden(x0, y0, across, down);
      writing = { ...t, x: x0, y: y0, wide: across, high: down };
      return { wide, high };
    },
    textLift() {
      const t = writing; writing = null;
      if (!t) return null;
      const pad = t.size / 4, image = document.createElement('canvas');
      image.width = image.naturalWidth = Math.ceil(t.wide + pad * 2); image.height = image.naturalHeight = Math.ceil(t.high + pad * 2);
      const ctx = image.getContext('2d'); ctx.globalAlpha = t.alpha; ctx.drawImage(stroke, pad - t.x, pad - t.y); stop();
      return { image, x: t.x - pad + image.width / 2, y: t.y - pad + image.height / 2 };
    },
    sketch(draw, box, alpha, name) {
      pen.clearRect(0, 0, width, height); stroke.style.opacity = alpha;
      clipped(pen, draw);
      if (api.hard) harden(box.x, box.y, box.w, box.h);
      writing = { x: box.x, y: box.y, wide: box.w, high: box.h, size: 2, alpha, name };
    },
    textDone(keep) {
      const t = writing; writing = null;
      if (t && keep) {
        const x = Math.max(0, Math.floor(t.x - t.size)), y = Math.max(0, Math.floor(t.y - t.size));
        const w = Math.min(width, Math.ceil(t.x + t.wide + t.size)) - x, h = Math.min(height, Math.ceil(t.y + t.high + t.size)) - y;
        label = t.name || 'Text';
        if (w > 0 && h > 0) pixels(layers[active], x, y, w, h, ctx => { ctx.globalAlpha = t.alpha; ctx.drawImage(stroke, 0, 0); ctx.globalAlpha = 1; });
      }
      stop();
    },
    get history() { return { first, done: past.map(s => s.name), undone: future.map(s => s.name).reverse() }; },
    jump(n) { while (past.length > n && !last) api.undo(); while (past.length < n && future.length && !last) api.redo(); },
    tint(on) { mark.style.visibility = ants.style.visibility = on ? '' : 'hidden'; },
    get selection() { return sel; },
    setTapDeselect(on) { anywhere = on; },
    setClear(on) { clear = on; outline(sel); },
    frame() {
      const f = floatOf();
      if (f) return { x: f.x, y: f.y, w: f.w, h: f.h, a: f.a };
      const b = boxOf(); return { x: b.x + b.w / 2, y: b.y + b.h / 2, w: b.w, h: b.h, a: 0 };
    },
    // Adjustments and effects: preview on the current layer, then keep as one undo step.
    adjustStart() {
      const layer = layers[active];
      if (last || held || !layer.visible) return null;
      const before = make('', layer.canvas).canvas;
      let mask = null;
      if (sel) { const m = make('').ctx; clipped(m, c => c.fillRect(0, 0, width, height)); mask = m.getImageData(0, 0, width, height).data.filter((v, i) => i % 4 === 3); }
      return { layer, before, mask, result: document.createElement('canvas'), source: before.getContext('2d').getImageData(0, 0, width, height) };
    },
    adjustShow(job, image) {
      job.result.width = width; job.result.height = height; job.result.getContext('2d').putImageData(image, 0, 0);
      copyTo(job.layer.ctx, job.before);
      clipped(job.layer.ctx, c => { c.clearRect(0, 0, width, height); c.drawImage(job.result, 0, 0); });
    },
    adjustEnd(job, name) {
      copyTo(job.layer.ctx, job.before);
      if (!name || !job.result.width) return;
      label = name;
      pixels(job.layer, 0, 0, width, height, ctx => clipped(ctx, c => { c.clearRect(0, 0, width, height); c.drawImage(job.result, 0, 0); }));
      update();
    },
    // Pick up the selected pixels, leaving the rest of the layer as it was underneath.
    lift() {
      const layer = layers[active];
      let f = floatOf();
      if (!f) {
        const box = boxOf(), image = document.createElement('canvas'); image.width = box.w; image.height = box.h;
        const ctx = image.getContext('2d'); ctx.translate(-box.x, -box.y); clipped(ctx, c => c.drawImage(layer.canvas, 0, 0));
        const under = make('', layer.canvas); clipped(under.ctx, c => c.clearRect(0, 0, width, height));
        f = { layer, image, under: under.canvas, box, shape: sel, x: box.x + box.w / 2, y: box.y + box.h / 2, w: box.w, h: box.h, a: 0 };
      }
      held = { f, before: make('', layer.canvas).canvas };
      copyTo(layer.ctx, f.under); api.tint(false); return f;
    },
    // Redo the last resize or rotation with the quality now chosen.
    requality() {
      const f = floatOf();
      if (!f || (f.w === f.box.w && f.h === f.box.h && !f.a)) return false;
      api.lift(); api.drop(f.x, f.y, f.w, f.h, f.a); return true;
    },
    unlift() { if (held) { copyTo(held.f.layer.ctx, held.before); held = null; api.tint(true); } },
    drop(x, y, w, h, a) {
      const { f, before } = held, was = sel; held = null;
      copyTo(f.layer.ctx, before); label = 'Move Pixels';
      const m = new DOMMatrix().translate(x, y).rotate(a * 180 / Math.PI).scale(w / f.box.w, h / f.box.h).translate(-f.box.x - f.box.w / 2, -f.box.y - f.box.h / 2);
      const now = moved(f.shape, m); now.float = { ...f, x, y, w, h, a }; sel = now;
      pixels(f.layer, 0, 0, width, height, ctx => {
        copyTo(ctx, f.under); ctx.imageSmoothingEnabled = document.getElementById('quality').value !== 'nearest'; ctx.translate(x, y); ctx.rotate(a);
        let src = f.image;
        if (document.getElementById('quality').value === 'bicubic' && (w !== f.box.w || h !== f.box.h)) {
          src = document.createElement('canvas'); src.width = Math.max(1, Math.round(w)); src.height = Math.max(1, Math.round(h));
          src.getContext('2d').putImageData(bicubic(f.image, src.width, src.height), 0, 0);
        }
        ctx.drawImage(src, -w / 2, -h / 2, w, h); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.imageSmoothingEnabled = true;
      });
      now.float.stamp = tie(was, now); api.tint(true); outline(sel);
    },
    get layers() { return layers; }, get active() { return active; },
    get canUndo() { return past.length > 0; }, get canRedo() { return future.length > 0; },
    reset(w, h, sources, index = 0) {
      width = stroke.width = hit.width = w; height = stroke.height = hit.height = h;
      if (sources) layers = sources.map(s => make(s.name, s.image, s.props));
      else { layers = [make('Background')]; layers[0].ctx.fillStyle = '#fff'; layers[0].ctx.fillRect(0, 0, w, h); }
      active = Math.min(index, layers.length - 1); past = []; future = []; before = null; sel = null; held = null; first = sources ? 'Open Image' : 'New Image'; mark.width = w; mark.height = h; stop(); outline(null); show();
    },
    add(p, color, size, kind, alpha, opt) {
      if (!last) {
        pen.clearRect(0, 0, width, height); // never stamp a leftover preview
        tool = kind; origin = p; points = [p]; dx = dy = 0;
        const selecting = ['rect', 'ellipse', 'lasso', 'movesel'].includes(tool);
        if (!selecting && !layers[active].visible) return false;
        strength = alpha; stroke.style.opacity = tool === 'move' ? 1 : alpha;
        if (tool === 'eraser') keepCopy();
        paint = null; box = null;
        blend = (tool === 'brush' || tool === 'pencil') && opt.blend || 'normal';
        stroke.style.mixBlendMode = blend === 'normal' ? '' : blend;
        if ((tool === 'brush' || tool === 'pencil') && opt.hatch) paint = pen.createPattern(opt.hatch, 'repeat');
        if (tool === 'clone' || tool === 'recolor') {
          keepCopy(); // clone paints from a copy of the layer
          if (tool === 'recolor') {
            // Keep only pixels close to the starting color, turned into the new color.
            const image = saved.getImageData(0, 0, width, height), d = image.data;
            const i = (Math.max(0, Math.min(height - 1, p.y | 0)) * width + Math.max(0, Math.min(width - 1, p.x | 0))) * 4;
            const ref = d.slice(i, i + 4), rgb = [1, 3, 5].map(n => parseInt(color.slice(n, n + 2), 16)), limit = opt.tolerance * 2.55;
            for (let n = 0; n < d.length; n += 4) {
              if (ref.every((v, k) => Math.abs(d[n + k] - v) <= limit)) { d[n] = rgb[0]; d[n + 1] = rgb[1]; d[n + 2] = rgb[2]; } else d[n + 3] = 0;
            }
            saved.putImageData(image, 0, 0);
          }
          paint = pen.createPattern(backup, 'no-repeat');
          if (tool === 'clone') paint.setTransform(new DOMMatrix().translate(opt.offset.x, opt.offset.y));
        }
        if (tool === 'move') {
          keepCopy(); lifted = { canvas: document.createElement('canvas'), was: sel };
          if (!sel) sel = everything();
          lifted.canvas.width = width; lifted.canvas.height = height;
          clipped(lifted.canvas.getContext('2d'), c => c.drawImage(layers[active].canvas, 0, 0));
          clipped(layers[active].ctx, c => c.clearRect(0, 0, width, height));
        }
      }
      const from = last || p; last = p;
      if (tool === 'move' || tool === 'movesel') {
        dx = Math.round(p.x - origin.x); dy = Math.round(p.y - origin.y);
        if (tool === 'move') { pen.clearRect(0, 0, width, height); pen.drawImage(lifted.canvas, dx, dy); }
        if (sel) outline(shifted());
      } else if (tool === 'rect' || tool === 'ellipse' || tool === 'lasso') {
        points.push(p); shape = new Path2D();
        const x = Math.min(origin.x, p.x), y = Math.min(origin.y, p.y), w = Math.abs(p.x - origin.x), h = Math.abs(p.y - origin.y);
        if (tool === 'rect') shape.rect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
        else if (tool === 'ellipse') shape.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, 7);
        else { points.forEach(q => shape.lineTo(q.x, q.y)); shape.closePath(); }
        shape.d = tool === 'rect' ? `M${Math.round(x)} ${Math.round(y)}h${Math.round(w)}v${Math.round(h)}h${-Math.round(w)}z`
          : tool === 'ellipse' ? `M${x} ${y + h / 2}a${w / 2} ${h / 2} 0 1 0 ${w} 0a${w / 2} ${h / 2} 0 1 0 ${-w} 0`
          : 'M' + points.map(q => q.x + ' ' + q.y).join('L') + 'Z';
        outline(shape, true);
      } else if (tool === 'line' || tool === 'shapes' || tool === 'gradient') {
        pen.clearRect(0, 0, width, height); box = null;
        if (Math.hypot(p.x - origin.x, p.y - origin.y) > 2) {
          clipped(pen, ctx => figure(ctx, tool, origin, p, color, size, opt));
          if (api.hard && tool === 'shapes') harden(Math.min(origin.x, p.x) - size, Math.min(origin.y, p.y) - size, Math.abs(p.x - origin.x) + size * 2, Math.abs(p.y - origin.y) + size * 2);
          box = tool === 'gradient' ? [0, 0, width, height]
            : [Math.min(origin.x, p.x) - size, Math.min(origin.y, p.y) - size, Math.max(origin.x, p.x) + size, Math.max(origin.y, p.y) + size];
        }
      } else {
        const wide = Math.max(1, size * p.pressure), pad = wide / 2 + 2;
        clipped(tool === 'eraser' ? layers[active].ctx : pen, ctx => {
          if (tool === 'pencil') return dots(from, p, paint || color);
          ctx.globalCompositeOperation = tool === 'eraser' ? 'destination-out' : 'source-over';
          ctx.strokeStyle = tool === 'eraser' ? '#000' : paint || color; ctx.lineCap = 'round'; ctx.lineWidth = wide;
          ctx.beginPath(); ctx.moveTo(from.x, from.y); ctx.lineTo(p.x + 0.01, p.y); ctx.stroke();
        });
        if (api.hard && tool === 'brush') harden(Math.min(from.x, p.x) - pad, Math.min(from.y, p.y) - pad, Math.abs(p.x - from.x) + pad * 2, Math.abs(p.y - from.y) + pad * 2);
        box = box || [p.x, p.y, p.x, p.y];
        box = [Math.min(box[0], p.x - pad), Math.min(box[1], p.y - pad), Math.max(box[2], p.x + pad), Math.max(box[3], p.y + pad)];
      }
      return true;
    },
    end() {
      if (!last) return;
      label = { brush: 'Paintbrush', eraser: 'Eraser', pencil: 'Pencil', rect: 'Rectangle Select', lasso: 'Lasso Select', ellipse: 'Ellipse Select', movesel: 'Move Selection', move: 'Move Pixels', line: 'Line', shapes: 'Shapes', gradient: 'Gradient', clone: 'Clone Stamp', recolor: 'Recolor' }[tool];
      const layer = layers[active];
      if (tool === 'rect' || tool === 'ellipse' || tool === 'lasso') {
        const tap = points.every(q => Math.hypot(q.x - origin.x, q.y - origin.y) < 3);
        stop();
        if (!tap) select(shape); else if (anywhere) select(null); else outline(sel);
      } else if (tool === 'movesel') {
        stop(); if (sel && (dx || dy)) select(shifted()); else outline(sel);
      } else if (tool === 'move') {
        if (!dx && !dy) { restore(); sel = lifted.was; }
        else {
          layer.ctx.drawImage(stroke, 0, 0);
          const a = saved.getImageData(0, 0, width, height), b = layer.ctx.getImageData(0, 0, width, height);
          const was = lifted.was, now = was ? shifted() : null;
          sel = now;
          push({ bytes: a.data.length * 2, undo: () => { layer.ctx.putImageData(a, 0, 0); sel = was; }, redo: () => { layer.ctx.putImageData(b, 0, 0); sel = now; } });
          changed();
        }
        lifted = null; stop(); outline(sel);
      } else {
        if (!box) return stop();
        const x = Math.max(0, Math.floor(box[0])), y = Math.max(0, Math.floor(box[1]));
        const w = Math.min(width, Math.ceil(box[2])) - x, h = Math.min(height, Math.ceil(box[3])) - y;
        if (w > 0 && h > 0) {
          if (tool !== 'eraser') pixels(layer, x, y, w, h, ctx => { ctx.globalAlpha = strength; ctx.globalCompositeOperation = blend === 'normal' ? 'source-over' : blend === 'plus-lighter' ? 'lighter' : blend; ctx.drawImage(stroke, 0, 0); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; stroke.style.mixBlendMode = ''; });
          else {
            const a = saved.getImageData(x, y, w, h), b = layer.ctx.getImageData(x, y, w, h);
            push({ bytes: a.data.length * 2, undo: () => layer.ctx.putImageData(a, x, y), redo: () => layer.ctx.putImageData(b, x, y) });
            changed();
          }
        }
        stop();
      }
    },
    cancel() {
      if (last && (tool === 'eraser' || tool === 'move')) restore();
      if (last && tool === 'move') sel = lifted.was;
      stop(); outline(sel);
    },
    clear() {
      if (last) return;
      pixels(layers[active], 0, 0, width, height, c => clipped(c, ctx => {
        ctx.clearRect(0, 0, width, height);
        if (!sel && active === 0) { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, width, height); }
      }));
    },
    copy() {
      const b = !last && bounds();
      if (!b) return null;
      const out = document.createElement('canvas'); out.width = b.w; out.height = b.h;
      const ctx = out.getContext('2d'); ctx.translate(-b.x, -b.y);
      clipped(ctx, c => c.drawImage(layers[active].canvas, 0, 0));
      return out;
    },
    paste(image, x, y) {
      if (last || !room()) return false;
      const layer = make('Pasted'), w = image.naturalWidth, h = image.naturalHeight, was = sel;
      const box = { x: Math.round(x - w / 2), y: Math.round(y - h / 2), w, h };
      layer.ctx.drawImage(image, box.x, box.y);
      const now = rectangle(box.x, box.y, w, h); now.box = box; sel = now;
      insert(layer);
      now.float = { layer, image, under: make('').canvas, box, shape: now, x: box.x + w / 2, y: box.y + h / 2, w, h, a: 0, stamp: tie(was, now) };
      return true;
    },
    // Rotate or flip only the selected layer, around the middle of the canvas.
    turnLayer(kind) {
      if (last) return;
      const layer = layers[active], copy = make('', layer.canvas).canvas;
      pixels(layer, 0, 0, width, height, ctx => {
        ctx.clearRect(0, 0, width, height); ctx.translate(width / 2, height / 2);
        if (kind === 'flipx') ctx.scale(-1, 1); else if (kind === 'flipy') ctx.scale(1, -1);
        else ctx.rotate({ left: -0.5, right: 0.5, half: 1 }[kind] * Math.PI);
        ctx.drawImage(copy, -width / 2, -height / 2); ctx.setTransform(1, 0, 0, 1, 0, 0);
      });
    },
    crop() {
      const b = !last && sel && bounds();
      if (!b) return false;
      reshape(b.w, b.h, (ctx, old) => ctx.drawImage(old, -b.x, -b.y)); return true;
    },
    turn(kind) {
      if (last) return;
      const w = width, h = height, side = kind === 'left' || kind === 'right';
      const m = { right: [0, 1, -1, 0, h, 0], left: [0, -1, 1, 0, 0, w], half: [-1, 0, 0, -1, w, h], flipx: [-1, 0, 0, 1, w, 0], flipy: [1, 0, 0, -1, 0, h] }[kind];
      reshape(side ? h : w, side ? w : h, (ctx, old) => { ctx.setTransform(...m); ctx.drawImage(old, 0, 0); ctx.setTransform(1, 0, 0, 1, 0, 0); });
    },
    // stretch = resize the picture; otherwise change only the canvas around it.
    resize(w, h, stretch, quality) {
      if (!last && stretch && quality === 'bicubic') return reshape(w, h, (ctx, old) => ctx.putImageData(bicubic(old, w, h), 0, 0));
      if (!last) reshape(w, h, (ctx, old) => { ctx.imageSmoothingEnabled = quality !== 'nearest'; stretch ? ctx.drawImage(old, 0, 0, w, h) : ctx.drawImage(old, 0, 0); ctx.imageSmoothingEnabled = true; });
    },
    get selected() { return !!sel; },
    selectAll() { if (!last) select(everything()); },
    deselect() { if (!last) select(null); },
    // Magic wand: selects the connected area of similar color.
    wand(x, y, tolerance) {
      const f = !last && flood(x, y, tolerance);
      if (!f) return select(null);
      const path = new Path2D();
      for (let py = f.y0; py <= f.y1; py++) for (let px = f.x0; px <= f.x1; px++) {
        if (!f.hit[py * width + px]) continue;
        const from = px;
        while (px < f.x1 && f.hit[py * width + px + 1]) px++;
        path.rect(from, py, px - from + 1, 1);
      }
      // Border: join neighbouring edge pixels into straight lines.
      let d = '';
      const on = (x, y) => x >= 0 && y >= 0 && x < width && y < height && f.hit[y * width + x];
      const edges = (outer, inner, test, line) => {
        for (let a = outer[0]; a <= outer[1]; a++) for (let b = inner[0]; b <= inner[1]; b++) {
          if (!test(a, b)) continue;
          const start = b; while (b < inner[1] && test(a, b + 1)) b++;
          d += line(a, start, b - start + 1);
        }
      };
      const xs = [f.x0, f.x1], ys = [f.y0, f.y1];
      edges(ys, xs, (y, x) => on(x, y) && !on(x, y - 1), (y, x, n) => `M${x} ${y}h${n}`);
      edges(ys, xs, (y, x) => on(x, y) && !on(x, y + 1), (y, x, n) => `M${x} ${y + 1}h${n}`);
      edges(xs, ys, (x, y) => on(x, y) && !on(x - 1, y), (x, y, n) => `M${x} ${y}v${n}`);
      edges(xs, ys, (x, y) => on(x, y) && !on(x + 1, y), (x, y, n) => `M${x + 1} ${y}v${n}`);
      path.d = d; select(path);
    },
    undo() { const s = !last && past.pop(); if (s) { s.undo(); future.push(s); update(); } },
    redo() { const s = !last && future.pop(); if (s) { s.redo(); past.push(s); update(); } },
    select(i) { if (!last) { active = i; update(); } },
    addLayer() { if (last || !room()) return false; insert(make('Layer ' + (layers.length + 1))); return true; },
    duplicate() {
      if (last || !room()) return false;
      const { name, canvas, visible, opacity, mode } = layers[active];
      insert(make(name + ' copy', canvas, { visible, opacity, mode })); return true;
    },
    remove() {
      if (!last && layers.length > 1) arrange(layers.filter((_, i) => i !== active), Math.max(0, active - 1));
    },
    moveTo(from, to) {
      if (last || from === to) return;
      const list = [...layers], [layer] = list.splice(from, 1);
      list.splice(to, 0, layer); arrange(list, to);
    },
    merge() {
      if (last || !active) return;
      const top = layers[active], low = layers[active - 1];
      const { name, canvas, visible, opacity, mode } = low;
      const result = make(name, canvas, { visible, opacity, mode });
      if (top.visible) draw(result.ctx, top);
      const list = [...layers]; list.splice(active - 1, 2, result); arrange(list, active - 1);
    },
    // Change name, visibility, opacity or blend mode. preview = slider still moving.
    set(changes, preview) {
      if (last) return;
      const l = layers[active];
      before = before || { name: l.name, visible: l.visible, opacity: l.opacity, mode: l.mode };
      Object.assign(l, changes);
      if (preview) return show();
      const a = before, b = { ...a, ...changes }; before = null;
      push({ bytes: 0, undo: () => Object.assign(l, a), redo: () => Object.assign(l, b) });
      update();
    },
    // Paint bucket: fills the connected area of similar color.
    fill(x, y, color, alpha, tolerance, hatch, mode = 'source-over') {
      const p = past[past.length - 1], i = (y | 0) * width + (x | 0);
      const again = hatch && p?.area?.layer === layers[active] && x >= 0 && y >= 0 && x < width && y < height && p.area.f.hit[i];
      const f = !last && layers[active].visible && (again ? p.area.f : flood(x, y, tolerance));
      if (!f) return;
      const out = pen.createImageData(width, height), o = out.data;
      const rgb = [1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16));
      f.hit.forEach((v, i) => { if (v) { o[i * 4] = rgb[0]; o[i * 4 + 1] = rgb[1]; o[i * 4 + 2] = rgb[2]; o[i * 4 + 3] = 255; } });
      if (this.smoothFill) for (let i = 0; i < f.hit.length; i++) {
        if (f.hit[i]) continue;
        const x = i % width, near = (x > 0 && f.hit[i - 1]) + (x < width - 1 && f.hit[i + 1]) + (f.hit[i - width] || 0) + (f.hit[i + width] || 0);
        if (near) { o.set(rgb, i * 4); o[i * 4 + 3] = Math.min(3, near) * 64; }
      }
      pen.putImageData(out, 0, 0); stroke.style.opacity = 1; stroke.style.mixBlendMode = '';
      if (hatch) { pen.globalCompositeOperation = 'source-in'; pen.fillStyle = pen.createPattern(hatch, 'repeat'); pen.fillRect(0, 0, width, height); pen.globalCompositeOperation = 'source-over'; }
      const left = Math.max(0, f.x0 - 1), top = Math.max(0, f.y0 - 1);
      pixels(layers[active], left, top, Math.min(width, f.x1 + 2) - left, Math.min(height, f.y1 + 2) - top, c => clipped(c, ctx => { ctx.globalAlpha = alpha; ctx.globalCompositeOperation = mode === 'plus-lighter' ? 'lighter' : mode; ctx.drawImage(stroke, 0, 0); }));
      if (hatch && past.length) past[past.length - 1].area = { layer: layers[active], f };
      stop();
    },
    // Color picker: the color you see at that spot.
    pick(x, y) {
      const d = this.compose().getContext('2d').getImageData(Math.floor(x), Math.floor(y), 1, 1).data;
      return d[3] ? '#' + [0, 1, 2].map(i => d[i].toString(16).padStart(2, '0')).join('') : null;
    },
    compose() {
      const out = document.createElement('canvas'); out.width = width; out.height = height;
      const ctx = out.getContext('2d');
      for (const l of layers) if (l.visible) draw(ctx, l);
      return out;
    }
  };
  const NAMES = { clear: 'Erase', selectAll: 'Select All', deselect: 'Deselect', wand: 'Magic Wand', fill: 'Paint Bucket', addLayer: 'Add Layer', duplicate: 'Duplicate Layer', remove: 'Delete Layer', moveTo: 'Reorder Layers', merge: 'Merge Down', set: 'Layer Properties', paste: 'Paste', crop: 'Crop', turn: 'Rotate / Flip Image', turnLayer: 'Rotate / Flip Layer', resize: 'Resize' };
  for (const [key, name] of Object.entries(NAMES)) {
    const run = api[key];
    api[key] = (...args) => { label = name; return run.apply(api, args); };
  }
  return api;
}
