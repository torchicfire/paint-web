// Drawing and undo history only. No file access and no input events in here.
export function createEditor(base, live, changed) {
  const b = base.getContext('2d', { willReadFrequently: true }), l = live.getContext('2d');
  const LIMIT = 200e6; // bytes of undo memory
  let last = null, box = null, past = [], future = [];
  const stop = () => { l.clearRect(0, 0, live.width, live.height); last = box = null; };
  const cost = s => s.before.data.length * 2;
  // Remembers only the rectangle that changes, to save memory.
  function commit(x, y, w, h, draw) {
    const before = b.getImageData(x, y, w, h);
    draw();
    past.push({ x, y, before, after: b.getImageData(x, y, w, h) });
    future = [];
    let used = past.reduce((n, s) => n + cost(s), 0);
    while (used > LIMIT && past.length > 1) used -= cost(past.shift());
    changed();
  }
  const white = () => { b.fillStyle = '#fff'; b.fillRect(0, 0, base.width, base.height); };
  return {
    add(p, color, size) {
      const from = last || p, width = Math.max(1, size * p.pressure), pad = width / 2 + 2;
      l.strokeStyle = color; l.lineCap = 'round'; l.lineWidth = width;
      l.beginPath(); l.moveTo(from.x, from.y); l.lineTo(p.x + 0.01, p.y); l.stroke();
      box = box || [p.x, p.y, p.x, p.y];
      box = [Math.min(box[0], p.x - pad), Math.min(box[1], p.y - pad), Math.max(box[2], p.x + pad), Math.max(box[3], p.y + pad)];
      last = p;
    },
    end() {
      if (box) {
        const x = Math.max(0, Math.floor(box[0])), y = Math.max(0, Math.floor(box[1]));
        const w = Math.min(base.width, Math.ceil(box[2])) - x, h = Math.min(base.height, Math.ceil(box[3])) - y;
        if (w > 0 && h > 0) commit(x, y, w, h, () => b.drawImage(live, 0, 0));
      }
      stop();
    },
    cancel: stop,
    clear() { if (!last) commit(0, 0, base.width, base.height, white); },
    undo() { const s = !last && past.pop(); if (s) { b.putImageData(s.before, s.x, s.y); future.push(s); changed(); } },
    redo() { const s = !last && future.pop(); if (s) { b.putImageData(s.after, s.x, s.y); past.push(s); changed(); } },
    reset(w, h, image) {
      base.width = live.width = w; base.height = live.height = h;
      if (image) b.drawImage(image, 0, 0, w, h); else white();
      past = []; future = []; stop();
    },
    get canUndo() { return past.length > 0; },
    get canRedo() { return future.length > 0; }
  };
}
