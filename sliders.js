// Sliders are dragged by our own code, which stops iPad's magnifier popping up over them.
let drag = null;
const setFrom = (el, touch) => {
  const r = el.getBoundingClientRect(), up = r.height > r.width;
  const part = Math.max(0, Math.min(1, up ? (r.bottom - touch.clientY) / r.height : (touch.clientX - r.left) / r.width));
  const min = +el.min || 0, max = el.max === '' ? 100 : +el.max, step = +el.step || 1;
  const value = String(+(min + Math.round(part * (max - min) / step) * step).toFixed(4));
  if (el.value !== value) { el.value = value; el.dispatchEvent(new Event('input', { bubbles: true })); }
};
addEventListener('touchstart', e => {
  const el = e.target.closest?.('input[type=range]');
  if (!el || e.touches.length > 1) return;
  e.preventDefault(); drag = { el, before: el.value }; setFrom(el, e.changedTouches[0]);
}, { passive: false });
addEventListener('touchmove', e => { if (drag) { e.preventDefault(); setFrom(drag.el, e.changedTouches[0]); } }, { passive: false });
for (const type of ['touchend', 'touchcancel']) addEventListener(type, () => {
  if (drag && drag.el.value !== drag.before) drag.el.dispatchEvent(new Event('change', { bubbles: true }));
  drag = null;
});
