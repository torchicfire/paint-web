// Turns finger, Pencil and mouse/trackpad events into strokes.
export function attachInput(el, { fingerDraws, penSeen, point, end, cancel }) {
  let active = null; // the one pointer that is drawing
  const toPoint = e => {
    const r = el.getBoundingClientRect();
    return {
      x: (e.clientX - r.left) * el.width / r.width,
      y: (e.clientY - r.top) * el.height / r.height,
      pressure: e.pointerType === 'pen' ? e.pressure : 1,
      type: e.pointerType
    };
  };
  const drop = () => { active = null; cancel(); };

  el.addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (e.pointerType === 'pen') {
      penSeen();
      if (active && active.type === 'touch') drop(); // palm landed before the Pencil
    } else if (e.pointerType === 'touch') {
      // A second finger cancels, ready for two-finger gestures later.
      if (active && active.type === 'touch') return drop();
      if (!fingerDraws()) return;
    }
    if (active) return; // palm rejection while drawing
    active = { id: e.pointerId, type: e.pointerType };
    el.setPointerCapture(e.pointerId);
    point(toPoint(e));
  });
  el.addEventListener('pointermove', e => {
    if (!active || e.pointerId !== active.id) return;
    const list = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
    for (const ev of (list.length ? list : [e])) point(toPoint(ev));
  });
  el.addEventListener('pointerup', e => {
    if (active && e.pointerId === active.id) { active = null; end(); }
  });
  el.addEventListener('pointercancel', e => {
    if (active && e.pointerId === active.id) drop();
  });
  // Stops Scribble, scrolling and the magnifier on the drawing area.
  for (const t of ['touchstart', 'touchmove', 'contextmenu'])
    el.addEventListener(t, e => e.preventDefault(), { passive: false });
}
