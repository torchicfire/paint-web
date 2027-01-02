// Zoom and pan only. Never changes the picture.
export function createView(main, stage, base, { onStart, penDown, keepZoom, label }) {
  let inset = 0, before = null; // room taken on the right by a window
  let s = 1, x = 0, y = 0, space = false, drag = null, used = false, lastScale = 1;
  const touches = new Map(), down = new Set();
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const rel = e => { const r = main.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  const centre = () => ({ x: main.clientWidth / 2, y: main.clientHeight / 2 });
  const fitScale = () => Math.min((main.clientWidth - inset - 16) / base.width, (main.clientHeight - 16) / base.height);
  function draw() {
    x = clamp(x, 40 - base.width * s, main.clientWidth - 40);
    y = clamp(y, 40 - base.height * s, main.clientHeight - 40);
    stage.style.width = base.width + 'px'; stage.style.height = base.height + 'px';
    stage.style.setProperty('--k', 1 / s);
    stage.style.transform = `translate(${x}px,${y}px) scale(${s})`;
    stage.style.imageRendering = s >= 3 ? 'pixelated' : 'auto';
    label(Math.round(s * 100) + '%');
  }
  function fit() {
    s = fitScale();
    x = (main.clientWidth - inset - base.width * s) / 2; y = (main.clientHeight - base.height * s) / 2;
    draw();
  }
  // Zoom level and the picture point in the middle of the screen.
  let kept = null;
  try { kept = JSON.parse(localStorage.getItem('paint-view')); } catch {}
  const store = () => { try { localStorage.setItem('paint-view', JSON.stringify(kept)); } catch {} };
  function remember() {
    kept = { s, u: (main.clientWidth / 2 - x) / s, v: (main.clientHeight / 2 - y) / s }; store();
  }
  function apply() {
    if (inset || !kept || !keepZoom()) return fit();
    s = kept.s; x = main.clientWidth / 2 - kept.u * s; y = main.clientHeight / 2 - kept.v * s; draw();
  }
  function reset() { kept = null; store(); fit(); }
  function zoom(k, at = centre()) {
    const next = clamp(s * k, Math.min(fitScale(), 1) / 4, 32);
    x = at.x - (at.x - x) * next / s; y = at.y - (at.y - y) * next / s;
    s = next; draw(); remember();
  }
  function pan(dx, dy) { x += dx; y += dy; draw(); remember(); }
  const pair = () => {
    const [a, b] = [...touches.values()];
    return { at: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, d: Math.hypot(a.x - b.x, a.y - b.y) || 1 };
  };

  main.addEventListener('pointerdown', e => {
    if (e.pointerType === 'touch') {
      down.add(e.pointerId);
      if (penDown()) return;
      touches.set(e.pointerId, rel(e));
      if (touches.size === 2) { used = true; onStart(); }
    } else if (e.button === 1 || (space && e.pointerType === 'mouse')) {
      drag = rel(e); main.setPointerCapture(e.pointerId);
    }
  });
  main.addEventListener('pointermove', e => {
    const p = rel(e);
    if (drag && e.pointerType === 'mouse') { pan(p.x - drag.x, p.y - drag.y); drag = p; }
    if (!touches.has(e.pointerId) || penDown()) return;
    if (touches.size !== 2) return void touches.set(e.pointerId, p);
    const a = pair(); touches.set(e.pointerId, p); const b = pair();
    zoom(b.d / a.d, a.at); pan(b.at.x - a.at.x, b.at.y - a.at.y);
  });
  const up = e => {
    touches.delete(e.pointerId); down.delete(e.pointerId);
    if (!touches.size) used = false;
    if (e.pointerType === 'mouse') drag = null;
  };
  addEventListener('pointerup', up); addEventListener('pointercancel', up);
  addEventListener('touchend', e => { if (!e.touches.length) { touches.clear(); down.clear(); used = false; } });

  // Trackpad: two-finger scroll pans, pinch or Cmd/Ctrl + scroll zooms.
  main.addEventListener('wheel', e => {
    e.preventDefault();
    if (e.ctrlKey || e.metaKey) zoom(Math.exp(-clamp(e.deltaY, -30, 30) * 0.01), rel(e));
    else pan(-e.deltaX, -e.deltaY);
  }, { passive: false });
  document.addEventListener('gesturestart', e => { e.preventDefault(); lastScale = 1; });
  document.addEventListener('gesturechange', e => {
    e.preventDefault();
    // Only pinches on the picture itself, not ones inside a window's preview.
    if (main.contains(e.target) && !down.size && !penDown()) zoom(e.scale / lastScale, e.clientX == null ? centre() : rel(e));
    lastScale = e.scale;
  });
  // Hold Space and drag to pan, as in Paint.NET.
  addEventListener('keydown', e => { if (e.code === 'Space') { e.preventDefault(); space = true; } });
  addEventListener('keyup', e => { if (e.code === 'Space') space = false; });
  addEventListener('blur', () => { space = false; drag = null; });
  // Go back to the fitted view after rotating or returning to the app.
  // iPad can report old sizes at first, so fit again shortly afterwards.
  let timers = [];
  function settle() {
    const run = () => {
      scrollTo(0, 0); main.scrollTop = main.scrollLeft = 0;
      if (main.clientWidth > 16 && main.clientHeight > 16) apply();
    };
    timers.forEach(clearTimeout); timers = [50, 300, 800].map(t => setTimeout(run, t)); run();
  }
  new ResizeObserver(settle).observe(main);
  addEventListener('orientationchange', settle);
  addEventListener('pageshow', settle);
  document.addEventListener('visibilitychange', () => {
    touches.clear(); down.clear(); used = false; drag = null; space = false; // forget stuck fingers
    if (!document.hidden) settle();
  });

  function beside(room) {
    if (room) { before ||= { s, x, y, kept }; inset = room; return fit(); }
    if (!before) return;
    ({ s, x, y, kept } = before); before = null; inset = 0; store(); draw();
  }
  return { beside, pan, reset, settle, zoom, busy: () => used || space, release: () => { touches.clear(); used = false; } };
}
