// A pasted picture, or "select all", floats with a moving border and handles.
export function createFloating(editor, stage, hit, say) {
  const $ = id => document.getElementById(id);
  const box = $('float'), bar = $('floatBar'), view = box.querySelector('canvas');
  let item = null, tap = null;
  for (const [x, y] of [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]]) {
    const dot = document.createElement('i'); dot.className = 'dot'; dot.dataset.x = x; dot.dataset.y = y;
    dot.style.left = (x + 1) * 50 + '%'; dot.style.top = (y + 1) * 50 + '%'; box.append(dot);
  }
  const draw = () => Object.assign(box.style, { left: item.x - item.w / 2 + 'px', top: item.y - item.h / 2 + 'px', width: item.w + 'px', height: item.h + 'px', transform: `rotate(${item.a}rad)` });
  const preview = image => { view.width = image.width; view.height = image.height; view.getContext('2d').drawImage(image, 0, 0); };
  function close() { item = null; box.hidden = bar.hidden = true; hit.style.pointerEvents = ''; editor.tint(true); }
  function open(next) {
    item = next; box.hidden = bar.hidden = false; hit.style.pointerEvents = 'none'; draw();
  }
  // "Select all" leaves the pixels alone until they are actually moved.
  const untouched = () => item && item.all && !item.lifted;
  function place() {
    if (!item) return;
    const { lifted, all, image, x, y, w, h, a } = item; close();
    if (lifted) editor.drop(image, x, y, w, h, a);
    else if (!all) say(editor.paste(image, x, y, w, h, a) ? 'Placed on a new layer' : 'No room for more layers');
  }
  function cancel() {
    if (item.lifted) editor.unlift();
    const all = untouched(); close(); if (all) editor.deselect();
  }
  box.onpointerdown = e => {
    e.stopPropagation(); box.setPointerCapture(e.pointerId);
    const from = { ...item }, t = e.target, r = stage.getBoundingClientRect(), k = hit.width / r.width;
    box.onpointermove = m => {
      if (!item || m.pointerId !== e.pointerId) return;
      const dx = (m.clientX - e.clientX) * k, dy = (m.clientY - e.clientY) * k;
      if (untouched()) { item.image = editor.lift(); item.lifted = true; preview(item.image); }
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
  $('placeIt').onclick = () => untouched() ? cancel() : place(); $('dropIt').onclick = () => cancel();
  // Only a tap on the grey area sets it down. Two fingers zoom and pan.
  addEventListener('pointerdown', e => {
    if (!item || !e.target.closest('main') || box.contains(e.target) || bar.contains(e.target)) return;
    tap = tap ? null : e;
  }, true);
  addEventListener('pointerup', e => {
    if (item && tap && e.pointerId === tap.pointerId && Math.hypot(e.clientX - tap.clientX, e.clientY - tap.clientY) < 8) {
      const r = stage.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) untouched() ? cancel() : place();
      else say('Tap the grey area or Place to set it down');
    }
    tap = null;
  }, true);
  addEventListener('click', e => {
    if (!item) return;
    const is = s => e.target.closest(s);
    if (is('#undo')) { if (untouched()) return close(); e.stopPropagation(); cancel(); }
    else if (is('#historyList button')) { if (untouched()) close(); else cancel(); }
    else if (is('#none')) { if (untouched()) close(); else place(); }
    else if (is('#save,#new,#open,#copy,#cut,#crop,#resize,#canvasSize,#turnImage button,#turnLayer button') || (item.lifted && is('#panel'))) place();
  }, true);
  addEventListener('keydown', e => {
    if (!item) return;
    const key = e.key.toLowerCase(), command = e.metaKey || e.ctrlKey;
    if (key === 'escape' || (command && key === 'z' && !untouched())) { e.preventDefault(); e.stopImmediatePropagation(); cancel(); }
    else if (command && key === 'z') close();
    else if (key === 'enter' || (command && 'cxsnovd'.includes(key))) place();
  }, true);
  addEventListener('visibilitychange', () => { if (document.hidden && item?.lifted) place(); });
  return {
    get lifted() { return !!item?.lifted; },
    start(image, x, y) {
      place();
      open({ image, x, y, w: image.naturalWidth, h: image.naturalHeight, a: 0 });
      view.width = image.naturalWidth; view.height = image.naturalHeight; view.getContext('2d').drawImage(image, 0, 0);
    },
    all() {
      place(); editor.selectAll(); editor.tint(false); view.width = view.height = 1;
      open({ all: true, x: hit.width / 2, y: hit.height / 2, w: hit.width, h: hit.height, a: 0 });
    }
  };
}
