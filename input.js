// Turns finger, Pencil and mouse/trackpad events into strokes.
export function attachInput(el, { fingerDraws, penSeen, busy, point, end, cancel }) {
  let penUp = -1000;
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
  const dropTouch = () => { if (active?.type === 'touch') drop(); };

  el.addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (e.pointerType === 'pen') { dropTouch(); penSeen(); }
    else if (e.pointerType === 'touch') {
      if (active?.type === 'touch') return drop(); // second finger: a gesture
      if (!fingerDraws() || e.timeStamp - penUp < 500) return;
    }
    if (active || (e.pointerType !== 'pen' && busy())) return;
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
    if (e.pointerType === 'pen') penUp = e.timeStamp;
    if (active && e.pointerId === active.id) { active = null; end(); }
  });
  el.addEventListener('pointercancel', e => {
    if (active && e.pointerId === active.id) drop();
  });
  // Stops Scribble, scrolling and the magnifier on the drawing area.
  for (const t of ['touchstart', 'touchmove', 'contextmenu'])
    el.addEventListener(t, e => e.preventDefault(), { passive: false });
  return { dropTouch, penDown: () => active?.type === 'pen' };
}
