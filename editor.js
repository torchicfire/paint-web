// Layers, drawing and undo only. No file access and no input events in here.
export function createEditor(holder, hit, changed) {
  const LIMIT = 200e6; // bytes of undo memory
  const stroke = document.createElement('canvas'), pen = stroke.getContext('2d');
  let layers = [], active = 0, last = null, box = null, past = [], future = [], before = null;
  let width = 0, height = 0, tool = 'brush', strength = 1;
  // Copy of the layer taken when an eraser stroke starts, for undo and cancel.
  const backup = document.createElement('canvas'), saved = backup.getContext('2d', { willReadFrequently: true });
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
  const update = () => { show(); changed(); };
  const stop = () => { pen.clearRect(0, 0, width, height); last = box = null; };
  function push(step) {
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
  return {
    get layers() { return layers; }, get active() { return active; },
    get canUndo() { return past.length > 0; }, get canRedo() { return future.length > 0; },
    reset(w, h, sources, index = 0) {
      width = stroke.width = hit.width = w; height = stroke.height = hit.height = h;
      if (sources) layers = sources.map(s => make(s.name, s.image, s.props));
      else { layers = [make('Background')]; layers[0].ctx.fillStyle = '#fff'; layers[0].ctx.fillRect(0, 0, w, h); }
      active = Math.min(index, layers.length - 1); past = []; future = []; before = null; stop(); show();
    },
    add(p, color, size, kind, alpha) {
      if (!layers[active].visible) return false;
      const from = last || p, wide = Math.max(1, size * p.pressure), pad = wide / 2 + 2;
      if (!last) {
        tool = kind; strength = alpha; stroke.style.opacity = alpha;
        if (tool === 'eraser') { backup.width = width; backup.height = height; saved.drawImage(layers[active].canvas, 0, 0); }
      }
      if (tool === 'pencil') dots(from, p, color);
      else {
        const ctx = tool === 'eraser' ? layers[active].ctx : pen;
        ctx.globalCompositeOperation = tool === 'eraser' ? 'destination-out' : 'source-over';
        ctx.strokeStyle = tool === 'eraser' ? '#000' : color; ctx.lineCap = 'round'; ctx.lineWidth = wide;
        ctx.beginPath(); ctx.moveTo(from.x, from.y); ctx.lineTo(p.x + 0.01, p.y); ctx.stroke();
        ctx.globalCompositeOperation = 'source-over';
      }
      box = box || [p.x, p.y, p.x, p.y];
      box = [Math.min(box[0], p.x - pad), Math.min(box[1], p.y - pad), Math.max(box[2], p.x + pad), Math.max(box[3], p.y + pad)];
      last = p; return true;
    },
    end() {
      if (box) {
        const x = Math.max(0, Math.floor(box[0])), y = Math.max(0, Math.floor(box[1]));
        const w = Math.min(width, Math.ceil(box[2])) - x, h = Math.min(height, Math.ceil(box[3])) - y;
        if (w > 0 && h > 0) {
          const layer = layers[active];
          if (tool !== 'eraser') pixels(layer, x, y, w, h, ctx => { ctx.globalAlpha = strength; ctx.drawImage(stroke, 0, 0); ctx.globalAlpha = 1; });
          else {
            const a = saved.getImageData(x, y, w, h), b = layer.ctx.getImageData(x, y, w, h);
            push({ bytes: a.data.length * 2, undo: () => layer.ctx.putImageData(a, x, y), redo: () => layer.ctx.putImageData(b, x, y) });
            changed();
          }
        }
      }
      stop();
    },
    cancel() {
      if (last && tool === 'eraser') {
        const ctx = layers[active].ctx;
        ctx.globalCompositeOperation = 'copy'; ctx.drawImage(backup, 0, 0);
        ctx.globalCompositeOperation = 'source-over';
      }
      stop();
    },
    clear() {
      if (last) return;
      pixels(layers[active], 0, 0, width, height, ctx => {
        ctx.clearRect(0, 0, width, height);
        if (active === 0) { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, width, height); }
      });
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
    // Paint bucket: fills the connected area of similar colour.
    fill(x, y, color, alpha, tolerance) {
      x = Math.floor(x); y = Math.floor(y);
      const layer = layers[active];
      if (last || !layer.visible || x < 0 || y < 0 || x >= width || y >= height) return;
      const src = layer.ctx.getImageData(0, 0, width, height).data, out = pen.createImageData(width, height), o = out.data;
      const [r, g, b] = [1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16));
      const first = y * width + x, ref = src.slice(first * 4, first * 4 + 4), limit = tolerance * 2.55;
      const seen = new Uint8Array(width * height), todo = new Int32Array(width * height);
      let n = 0, x0 = x, x1 = x, y0 = y, y1 = y;
      const visit = i => {
        if (seen[i]) return;
        seen[i] = 1;
        for (let k = 0; k < 4; k++) if (Math.abs(src[i * 4 + k] - ref[k]) > limit) return;
        todo[n++] = i;
      };
      visit(first);
      while (n) {
        const i = todo[--n], px = i % width, py = (i - px) / width;
        o[i * 4] = r; o[i * 4 + 1] = g; o[i * 4 + 2] = b; o[i * 4 + 3] = 255;
        x0 = Math.min(x0, px); x1 = Math.max(x1, px); y0 = Math.min(y0, py); y1 = Math.max(y1, py);
        if (px) visit(i - 1);
        if (px < width - 1) visit(i + 1);
        if (py) visit(i - width);
        if (py < height - 1) visit(i + width);
      }
      pen.putImageData(out, 0, 0); stroke.style.opacity = 1;
      pixels(layer, x0, y0, x1 - x0 + 1, y1 - y0 + 1, ctx => { ctx.globalAlpha = alpha; ctx.drawImage(stroke, 0, 0); ctx.globalAlpha = 1; });
      stop();
    },
    // Color picker: the colour you see at that spot.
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
}
