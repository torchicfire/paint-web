// Turns finger, Pencil and mouse/trackpad events into strokes.
export function attachInput(el, { area, fromArea, fingerDraws, penSeen, busy, point, end, cancel }) {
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
  // A finger stroke is held back briefly; if a second finger arrives it is never drawn.
  let pending = null, gesture = false;
  const fingers = new Set();
  const forget = () => { clearTimeout(pending?.timer); pending = null; };
  const begin = () => { const held = pending; if (!held) return; forget(); held.points.forEach(p => point(p)); };
  const drop = () => { const drawn = !pending; forget(); active = null; if (drawn) cancel(); };
  addEventListener('pointerdown', e => {
    if (e.pointerType !== 'touch' || !e.target.closest('main')) return;
    if (e.isPrimary) { fingers.clear(); gesture = false; }
    fingers.add(e.pointerId);
    if (fingers.size > 1) { gesture = true; if (active?.type === 'touch') drop(); }
  }, true);
  for (const type of ['pointerup', 'pointercancel']) addEventListener(type, e => fingers.delete(e.pointerId), true);
  const dropTouch = () => { if (active?.type === 'touch') drop(); };

  el.addEventListener('pointerdown', start);
  // A crosshair marks a selection drag that has left the canvas.
  const cross = Object.assign(document.createElement('i'), { id: 'dragCross', hidden: true });
  document.body.append(cross);
  el.addEventListener('pointermove', e => {
    const r = el.getBoundingClientRect();
    cross.hidden = !(active?.id === e.pointerId && fromArea() && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom));
    cross.style.left = e.clientX + 'px'; cross.style.top = e.clientY + 'px';
  });
  for (const type of ['pointerup', 'pointercancel']) addEventListener(type, () => cross.hidden = true, true);
  // A selection may start in the gray space. It begins once the drag moves, so a tap still deselects.
  let wait = null;
  area.addEventListener('pointerdown', e => { wait = !wait && e.target === area && fromArea() ? e : null; });
  area.addEventListener('pointermove', e => {
    if (!wait || e.pointerId !== wait.pointerId || Math.hypot(e.clientX - wait.clientX, e.clientY - wait.clientY) < 8) return;
    const first = wait; wait = null; start(first);
  });
  for (const type of ['pointerup', 'pointercancel']) addEventListener(type, () => wait = null);
  function start(e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (document.querySelector('#fx.plugin[open]')) return; // plugin windows: look, don't draw
    if (e.pointerType === 'pen') { dropTouch(); penSeen(); }
    else if (e.pointerType === 'touch') {
      if (active?.type === 'touch') return drop(); // second finger: a gesture
      if (gesture || !fingerDraws() || e.timeStamp - penUp < 500) return;
    }
    if (active || (e.pointerType !== 'pen' && busy())) return;
    active = { id: e.pointerId, type: e.pointerType };
    el.setPointerCapture(e.pointerId);
    if (e.pointerType !== 'touch') return point(toPoint(e));
    pending = { x: e.clientX, y: e.clientY, points: [toPoint(e)], timer: setTimeout(begin, 110) };
  }
  el.addEventListener('pointermove', e => {
    if (!active || e.pointerId !== active.id) return;
    const list = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
    for (const ev of (list.length ? list : [e])) pending ? pending.points.push(toPoint(ev)) : point(toPoint(ev));
    if (pending && Math.hypot(e.clientX - pending.x, e.clientY - pending.y) > 16) begin();
  });
  el.addEventListener('pointerup', e => {
    if (e.pointerType === 'pen') penUp = e.timeStamp;
    if (active && e.pointerId === active.id) { begin(); active = null; end(); }
  });
  el.addEventListener('pointercancel', e => {
    if (active && e.pointerId === active.id) drop();
  });
  // Stops Scribble, scrolling and the magnifier on the drawing area.
  for (const t of ['touchstart', 'touchmove', 'contextmenu'])
    el.addEventListener(t, e => e.preventDefault(), { passive: false });
  return { dropTouch, penDown: () => active?.type === 'pen' };
}
