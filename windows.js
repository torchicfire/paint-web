// Small windows: move, resize, merge into the Layers panel, reorder there, or close.
const HOLD = 200; // long press on a window title, in milliseconds
const WINDOWS = ['colorWin', 'histWin', 'editWin']; // default order under Layers
const $ = id => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(v, b));
function order() {
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem('paint-win-order')); } catch {}
  return saved?.length === WINDOWS.length ? saved : WINDOWS;
}
// Put the merged windows into the panel in the chosen order.
function arrange() {
  for (const id of order()) if ($(id).classList.contains('docked')) $('panel').append($(id));
}
export function makeWindow(win, button, startDocked, say) {
  const q = s => win.querySelector(s);
  const key = 'paint-dock2-' + win.id + (win.id === 'colorWin' ? '-b' : '');
  const icon = d => `<svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.6"><path d="${d}"/></svg>`;
  function dock(on, save = true) {
    win.classList.toggle('docked', on);
    (on ? $('panel') : document.body).append(win);
    arrange();
    q('.dock').innerHTML = icon(on ? 'M7 3H3v12h12v-4M10 2h6v6M16 2l-7 7' : 'M2 3h14v12H2zM11 3v12M4 9h5M7 7l2 2-2 2');
    q('.dock').setAttribute('aria-label', on ? 'Pop out' : 'Merge into Layers');
    if (save) localStorage.setItem(key, on ? 'yes' : 'no');
  }
  q('.dock').onclick = () => { if ($('panel').hidden) return say('Open the Layers panel first'); dock(!win.classList.contains('docked')); };
  // With the panel collapsed, a merged window pops out only for now, unless it is pinned.
  let temp = null;
  const pin = document.createElement('button');
  pin.className = 'pin'; pin.hidden = true; pin.innerHTML = icon('M6 2h6l-1 5 3 3H4l3-3zM9 10v6');
  pin.setAttribute('aria-label', 'Keep this window popped out');
  const pinned = () => pin.getAttribute('aria-pressed') === 'true';
  const setPin = on => pin.setAttribute('aria-pressed', on);
  const finish = () => { temp = null; pin.hidden = true; setPin(false); };
  const back = () => { const { was } = temp; finish(); dock(true); win.hidden = was; };
  q('.close').before(pin);
  pin.onclick = () => { setPin(!pinned()); localStorage.setItem(key, pinned() ? 'no' : 'yes'); };
  q('.close').onclick = () => temp ? back() : win.hidden = true;
  button.addEventListener('click', () => {
    if (temp) back();
    else if (win.classList.contains('docked') && $('panel').hidden) {
      temp = { was: win.hidden }; dock(false, false); win.hidden = false; pin.hidden = false; setPin(false);
    } else win.hidden = !win.hidden;
  });
  new MutationObserver(() => {
    if (!temp || $('panel').hidden) return;
    pinned() ? finish() : back();
  }).observe($('panel'), { attributes: true, attributeFilter: ['hidden'] });
  // Follow one finger until it lifts.
  function track(start, move, end) {
    const mine = f => e => { if (e.pointerId === start.pointerId) f(e); };
    const onMove = mine(move), onStop = mine(e => {
      removeEventListener('pointermove', onMove); removeEventListener('pointerup', onStop); removeEventListener('pointercancel', onStop); end(e);
    });
    addEventListener('pointermove', onMove); addEventListener('pointerup', onStop); addEventListener('pointercancel', onStop);
  }
  const geometry = () => {
    const w = win.offsetWidth, h = win.offsetHeight;
    return { w, h, r: innerWidth - win.offsetLeft - w, b: innerHeight - win.offsetTop - h };
  };
  function lift(start) {
    win.classList.add('lift');
    const g = geometry(), docked = win.classList.contains('docked');
    track(start, e => {
      const x = e.clientX - start.clientX, y = e.clientY - start.clientY;
      if (docked) win.style.transform = `translateY(${y}px)`;
      else Object.assign(win.style, { left: 'auto', top: 'auto', right: clamp(g.r - x, 0, innerWidth - g.w) + 'px', bottom: clamp(g.b - y, 0, innerHeight - g.h) + 'px' });
    }, e => {
      win.classList.remove('lift'); win.style.transform = '';
      if (!docked || e.type !== 'pointerup') return;
      const list = order().filter(id => id !== win.id);
      const next = list.findIndex(id => {
        const other = $(id), r = other.getBoundingClientRect();
        return other.classList.contains('docked') && !other.hidden && e.clientY < r.top + r.height / 2;
      });
      list.splice(next < 0 ? list.length : next, 0, win.id);
      localStorage.setItem('paint-win-order', JSON.stringify(list)); arrange();
    });
  }
  // Long-press anywhere on the top bar (not its buttons) to move.
  // Swiping over a title scrolls the panel; only a long press picks the window up.
  q('.title').addEventListener('touchmove', e => { if (win.classList.contains('lift')) e.preventDefault(); }, { passive: false });
  q('.title').oncontextmenu = e => e.preventDefault();
  q('.title').onpointerdown = e => {
    if (e.button || e.target.closest('button,.wgrip')) return;
    const quit = () => { clearTimeout(timer); removeEventListener('pointermove', moved); removeEventListener('pointerup', quit); removeEventListener('pointercancel', quit); };
    const moved = m => { if (Math.hypot(m.clientX - e.clientX, m.clientY - e.clientY) > 8) quit(); };
    const timer = setTimeout(() => { quit(); lift(e); }, HOLD);
    addEventListener('pointermove', moved); addEventListener('pointerup', quit); addEventListener('pointercancel', quit);
  };
  q('.wgrip').onpointerdown = e => {
    if (win.classList.contains('docked')) return;
    const g = geometry();
    track(e, m => {
      win.style.width = clamp(g.w - m.clientX + e.clientX, 220, innerWidth - g.r) + 'px';
      win.style.height = clamp(g.h - m.clientY + e.clientY, 130, innerHeight - g.b) + 'px';
      Object.assign(win.style, { left: 'auto', top: 'auto', right: g.r + 'px', bottom: g.b + 'px' });
    }, () => {});
  };
  const saved = localStorage.getItem(key);
  dock(saved ? saved === 'yes' : startDocked);
}
