// A pasted picture floats above the canvas until it is placed.
export function createFloating(editor, stage, hit, say) {
  const $ = id => document.getElementById(id);
  const box = $('float'), bar = $('floatBar'), view = box.querySelector('canvas');
  let item = null, tap = null;
  for (const [x, y] of [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]]) {
    const dot = document.createElement('i'); dot.className = 'dot'; dot.dataset.x = x; dot.dataset.y = y;
    dot.style.left = (x + 1) * 50 + '%'; dot.style.top = (y + 1) * 50 + '%'; box.append(dot);
  }
  const draw = () => Object.assign(box.style, { left: item.x - item.w / 2 + 'px', top: item.y - item.h / 2 + 'px', width: item.w + 'px', height: item.h + 'px', transform: `rotate(${item.a}rad)` });
  function close() { item = null; box.hidden = bar.hidden = true; hit.style.pointerEvents = ''; }
  function place() {
    if (!item) return;
    const { image, x, y, w, h, a } = item; close();
    say(editor.paste(image, x, y, w, h, a) ? 'Placed on a new layer' : 'No room for more layers');
  }
  box.onpointerdown = e => {
    e.stopPropagation(); box.setPointerCapture(e.pointerId);
    const from = { ...item }, t = e.target, r = stage.getBoundingClientRect(), k = hit.width / r.width;
    box.onpointermove = m => {
      if (!item || m.pointerId !== e.pointerId) return;
      const dx = (m.clientX - e.clientX) * k, dy = (m.clientY - e.clientY) * k;
      if (t.classList.contains('knob')) {
        const a = Math.atan2((m.clientY - r.top) * k - from.y, (m.clientX - r.left) * k - from.x) + Math.PI / 2;
        const step = Math.PI / 12, near = Math.round(a / step) * step;
        item.a = Math.abs(a - near) < 0.05 ? near : a; // snaps every 15 degrees
      } else if (t.classList.contains('dot')) {
        const c = Math.cos(from.a), s = Math.sin(from.a), hx = +t.dataset.x, hy = +t.dataset.y;
        let w = Math.max(8, from.w + hx * (dx * c + dy * s)), h = Math.max(8, from.h + hy * (dy * c - dx * s));
        if (hx && hy) { const f = (w / from.w + h / from.h) / 2; w = from.w * f; h = from.h * f; } // corners keep the shape
        const ox = hx * (w - from.w) / 2, oy = hy * (h - from.h) / 2;
        Object.assign(item, { w, h, x: from.x + ox * c - oy * s, y: from.y + ox * s + oy * c });
      } else { item.x = from.x + dx; item.y = from.y + dy; }
      draw();
    };
    box.onpointerup = box.onpointercancel = () => box.onpointermove = null;
  };
  $('placeIt').onclick = place; $('dropIt').onclick = close;
  // Tapping elsewhere places it. Two-finger zoom and pan do not.
  addEventListener('pointerdown', e => {
    if (!item || box.contains(e.target) || bar.contains(e.target)) return;
    if (!e.target.closest('main')) return place();
    tap = tap ? null : e;
  }, true);
  addEventListener('pointerup', e => {
    if (tap && e.pointerId === tap.pointerId && Math.hypot(e.clientX - tap.clientX, e.clientY - tap.clientY) < 8) place();
    tap = null;
  }, true);
  addEventListener('keydown', e => {
    if (!item) return;
    if (e.key === 'Escape') close(); else if (e.key === 'Enter' || e.metaKey || e.ctrlKey) place();
  }, true);
  addEventListener('visibilitychange', () => { if (document.hidden) place(); });
  return {
    start(image, x, y) {
      place();
      item = { image, x, y, w: image.naturalWidth, h: image.naturalHeight, a: 0 };
      view.width = item.w; view.height = item.h; view.getContext('2d').drawImage(image, 0, 0);
      box.hidden = bar.hidden = false; hit.style.pointerEvents = 'none'; draw();
    }
  };
}
