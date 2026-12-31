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
  // Only a tap on the grey area sets it down (or Place, or Return). Tools and windows leave it alone.
  addEventListener('pointerdown', e => {
    if (!item || !e.target.closest('main') || box.contains(e.target) || bar.contains(e.target)) return;
    tap = tap ? null : e; // a second finger means zooming
  }, true);
  addEventListener('pointerup', e => {
    if (item && tap && e.pointerId === tap.pointerId && Math.hypot(e.clientX - tap.clientX, e.clientY - tap.clientY) < 8) {
      const r = stage.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) place();
      else say('Tap the grey area or Place to set the picture down');
    }
    tap = null;
  }, true);
  // Actions that change or save the picture include it first. Undo discards it.
  addEventListener('click', e => {
    if (!item) return;
    if (e.target.closest('#undo')) { e.stopPropagation(); close(); }
    else if (e.target.closest('#save,#new,#open,#copy,#cut,#crop,#resize,#canvasSize,#turnImage button,#turnLayer button')) place();
  }, true);
  addEventListener('keydown', e => {
    if (!item) return;
    const key = e.key.toLowerCase(), command = e.metaKey || e.ctrlKey;
    if (key === 'escape' || (command && key === 'z')) { e.preventDefault(); e.stopImmediatePropagation(); close(); }
    else if (key === 'enter' || (command && 'cxsnov'.includes(key))) place();
  }, true);
  return {
    start(image, x, y) {
      place();
      item = { image, x, y, w: image.naturalWidth, h: image.naturalHeight, a: 0 };
      view.width = item.w; view.height = item.h; view.getContext('2d').drawImage(image, 0, 0);
      box.hidden = bar.hidden = false; hit.style.pointerEvents = 'none'; draw();
    }
  };
}
