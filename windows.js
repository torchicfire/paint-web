// A small window that can be moved, resized, merged into the Layers panel, or closed.
export function makeWindow(win, button, startDocked, say) {
  const $ = id => document.getElementById(id), q = s => win.querySelector(s);
  const key = 'paint-dock2-' + win.id, clamp = (v, a, b) => Math.max(a, Math.min(v, b));
  const icon = d => `<svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.6"><path d="${d}"/></svg>`;
  function dock(on) {
    win.classList.toggle('docked', on);
    (on ? $('panel') : document.body).append(win);
    // Merged windows always sit in this order below Layers: History, then Edit.
    for (const id of ['histWin', 'editWin', 'colorWin']) if ($(id).classList.contains('docked')) $('panel').append($(id));
    q('.dock').innerHTML = icon(on ? 'M7 3H3v12h12v-4M10 2h6v6M16 2l-7 7' : 'M2 3h14v12H2zM11 3v12M4 9h5M7 7l2 2-2 2');
    q('.dock').setAttribute('aria-label', on ? 'Pop out' : 'Merge into Layers');
    localStorage.setItem(key, on ? 'yes' : 'no');
  }
  q('.dock').onclick = () => { if ($('panel').hidden) return say('Open the Layers panel first'); dock(!win.classList.contains('docked')); };
  q('.close').onclick = () => win.hidden = true;
  button.addEventListener('click', () => {
    if (win.classList.contains('docked') && $('panel').hidden) { dock(false); win.hidden = false; }
    else win.hidden = !win.hidden;
  });
  const grab = (handle, apply) => handle.onpointerdown = e => {
    if (e.target.closest('button') || win.classList.contains('docked')) return;
    e.stopPropagation(); handle.setPointerCapture(e.pointerId);
    const w = win.offsetWidth, h = win.offsetHeight;
    const b = { w, h, r: innerWidth - win.offsetLeft - w, b: innerHeight - win.offsetTop - h };
    handle.onpointermove = m => apply(b, m.clientX - e.clientX, m.clientY - e.clientY);
    handle.onpointerup = handle.onpointercancel = () => handle.onpointermove = null;
  };
  grab(q('.title'), (b, x, y) => { win.style.right = clamp(b.r - x, 0, innerWidth - b.w) + 'px'; win.style.bottom = clamp(b.b - y, 0, innerHeight - b.h) + 'px'; });
  grab(q('.wgrip'), (b, x, y) => { win.style.width = clamp(b.w - x, 220, innerWidth - b.r) + 'px'; win.style.height = clamp(b.h - y, 130, innerHeight - b.b) + 'px'; });
  const saved = localStorage.getItem(key);
  dock(saved ? saved === 'yes' : startDocked);
}
