// The Edit window: clipboard, crop, rotate, flip and sizes.
import { files, clipboard } from './files.js';
export function createEditPanel(editor, hit, say, floating) {
  const $ = id => document.getElementById(id);
  const win = $('editWin'), PER = { px: 1, in: 96, cm: 96 / 2.54 }, STEP = { px: 10, in: 0.1, cm: 0.5 };
  const show = px => Math.round(px / PER[$('unit').value] * 100) / 100;
  const pixels = id => Math.round($(id).value * PER[$('unit').value]);
  const fill = () => { $('newW').value = show(hit.width); $('newH').value = show(hit.height); };
  $('editButton').onclick = () => { $('colorWin').hidden = true; win.hidden = !win.hidden; fill(); };
  $('editClose').onclick = () => win.hidden = true;
  win.onkeydown = e => e.stopPropagation();

  // Drag the title to move, or the top-left corner to resize. It stays anchored from the bottom right.
  const clamp = (v, a, b) => Math.max(a, Math.min(v, b));
  const grab = (handle, apply) => handle.onpointerdown = e => {
    if (e.target.closest('button') || win.classList.contains('docked')) return;
    e.stopPropagation(); handle.setPointerCapture(e.pointerId);
    const w = win.offsetWidth, h = win.offsetHeight;
    const b = { w, h, r: innerWidth - win.offsetLeft - w, b: innerHeight - win.offsetTop - h };
    handle.onpointermove = m => apply(b, m.clientX - e.clientX, m.clientY - e.clientY);
    handle.onpointerup = handle.onpointercancel = () => handle.onpointermove = null;
  };
  grab($('editTitle'), (b, x, y) => { win.style.right = clamp(b.r - x, 0, innerWidth - b.w) + 'px'; win.style.bottom = clamp(b.b - y, 0, innerHeight - b.h) + 'px'; });
  grab($('editGrip'), (b, x, y) => { win.style.width = clamp(b.w - x, 260, innerWidth - b.r) + 'px'; win.style.height = clamp(b.h - y, 160, innerHeight - b.b) + 'px'; });

  // Merge puts this window inside the Layers panel. Pop out floats it again.
  const icon = d => `<svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.6"><path d="${d}"/></svg>`;
  function dock(on) {
    win.classList.toggle('docked', on);
    (on ? $('panel') : document.body).append(win);
    $('editDock').innerHTML = icon(on ? 'M7 3H3v12h12v-4M10 2h6v6M16 2l-7 7' : 'M2 3h14v12H2zM11 3v12M4 9h5M7 7l2 2-2 2');
    $('editDock').setAttribute('aria-label', on ? 'Pop out' : 'Merge into Layers');
    localStorage.setItem('paint-edit-docked', on ? 'yes' : 'no');
  }
  $('editDock').onclick = () => { if ($('panel').hidden) return say('Open the Layers panel first'); dock(!win.classList.contains('docked')); };
  dock(localStorage.getItem('paint-edit-docked') === 'yes');
  $('editButton').addEventListener('click', () => { if (win.classList.contains('docked') && $('panel').hidden) { dock(false); win.hidden = false; } });

  // Scroll by hand: it glides after a swipe and stops firmly at both ends.
  const content = win.querySelector('.content');
  let dragged = false, glide = 0;
  content.addEventListener('pointerdown', e => {
    dragged = !!glide; cancelAnimationFrame(glide); glide = 0; // touching a gliding list only stops it
    if (e.pointerType === 'mouse' || win.classList.contains('docked') || e.target.closest('input,select,[data-step]')) return;
    let y = e.clientY, time = e.timeStamp, speed = 0, moving = false;
    const move = m => {
      if (m.pointerId !== e.pointerId || (!moving && Math.abs(m.clientY - e.clientY) < 8)) return;
      moving = dragged = true;
      speed = (y - m.clientY) / Math.max(1, m.timeStamp - time);
      content.scrollTop += y - m.clientY; y = m.clientY; time = m.timeStamp;
    };
    const coast = () => {
      const before = content.scrollTop;
      content.scrollTop += speed * 16; speed *= 0.95;
      glide = Math.abs(speed) > 0.05 && content.scrollTop !== before ? requestAnimationFrame(coast) : 0;
    };
    const stop = u => {
      removeEventListener('pointermove', move); removeEventListener('pointerup', stop); removeEventListener('pointercancel', stop);
      if (moving && u.timeStamp - time < 80) coast();
    };
    addEventListener('pointermove', move); addEventListener('pointerup', stop); addEventListener('pointercancel', stop);
  });
  content.addEventListener('click', e => { if (dragged) { dragged = false; e.preventDefault(); e.stopPropagation(); } }, true);
  content.addEventListener('wheel', e => {
    if (!win.classList.contains('docked')) { e.preventDefault(); content.scrollTop += e.deltaY; }
  }, { passive: false });

  const actions = {
    async copy() {
      const picture = editor.copy();
      if (!picture) return say('Nothing to copy');
      try { await clipboard.write(picture); say('Copied'); return true; }
      catch { say('Copy was not allowed'); }
    },
    async cut() { if (await actions.copy()) editor.clear(); },
    async paste() {
      try {
        const blob = await clipboard.read();
        if (!blob) return say('No picture on the clipboard');
        const image = await files.decode(blob), w = image.naturalWidth, h = image.naturalHeight;
        const bigger = w > hit.width || h > hit.height;
        if (bigger) {
          const answer = await ask();
          if (answer === 'cancel') return;
          const W = Math.max(w, hit.width), H = Math.max(h, hit.height);
          if (answer === 'ok') { if (W * H > 16e6) say('Too big to expand the canvas'); else editor.resize(W, H, false); }
        }
        floating.start(image, bigger ? w / 2 : hit.width / 2, bigger ? h / 2 : hit.height / 2);
      } catch { say('Paste was not allowed'); }
    }
  };
  const ask = () => new Promise(done => {
    $('ask').hidden = false; $('askOk').focus();
    for (const [id, answer] of [['askOk', 'ok'], ['askKeep', 'keep'], ['askCancel', 'cancel']])
      $(id).onclick = () => { $('ask').hidden = true; done(answer); };
  });
  for (const id in actions) $(id).onclick = actions[id];

  // The same turn buttons for the whole image and for one layer.
  for (const [where, turn] of [['turnImage', k => editor.turn(k)], ['turnLayer', k => editor.turnLayer(k)]])
    for (const [kind, text] of [['left', '↺ 90°'], ['right', '↻ 90°'], ['half', '180°'], ['flipx', 'Flip <svg width="18" height="18" viewBox="0 0 18 18" style="transform:rotate(0deg)"><path d="M1 9h16M5 5L1 9l4 4M13 5l4 4-4 4" fill="none" stroke="currentColor" stroke-width="2"/></svg>'], ['flipy', 'Flip <svg width="18" height="18" viewBox="0 0 18 18" style="transform:rotate(90deg)"><path d="M1 9h16M5 5L1 9l4 4M13 5l4 4-4 4" fill="none" stroke="currentColor" stroke-width="2"/></svg>']]) {
      const b = document.createElement('button'); b.innerHTML = text; b.onclick = () => { turn(kind); fill(); }; $(where).append(b);
    }
  $('crop').onclick = () => { if (!editor.crop()) say('Select an area first'); fill(); };

  // Keep the shape: changing one size works out the other.
  const match = id => {
    if (!$('lock').checked) return;
    const other = id === 'newW' ? 'newH' : 'newW', ratio = id === 'newW' ? hit.height / hit.width : hit.width / hit.height;
    $(other).value = Math.round($(id).value * ratio * 100) / 100 || '';
  };
  $('newW').oninput = () => match('newW'); $('newH').oninput = () => match('newH');
  // Steps of 1, 10 or 100 pixels (finer numbers for inches and cm).
  const FINE = { px: 1, in: 0.01, cm: 0.1 };
  const step = () => +$('stepSize').value * FINE[$('unit').value];
  const relabel = () => {
    for (const o of $('stepSize').options) o.text = +(o.value * FINE[$('unit').value]).toFixed(2);
    for (const el of win.querySelectorAll('.split')) el.querySelector('button').textContent = el.dataset.title + el.querySelector('select').selectedOptions[0].text;
  };
  $('unit').onchange = () => { fill(); relabel(); };
  $('stepSize').onchange = relabel;
  for (const el of win.querySelectorAll('.split')) el.querySelector('button').addEventListener('click', relabel);
  relabel();
  for (const b of win.querySelectorAll('[data-step]')) {
    let wait, repeat;
    const stop = () => { clearTimeout(wait); clearInterval(repeat); };
    const once = () => {
      const [id, way] = b.dataset.step.split(':');
      $(id).value = Math.max(0, Math.round((+$(id).value + way * step()) * 100) / 100); match(id);
    };
    b.onpointerdown = () => { stop(); once(); wait = setTimeout(() => repeat = setInterval(once, 70), 350); };
    b.onpointerup = b.onpointercancel = b.onpointerleave = stop;
  }
  const change = stretch => {
    const w = pixels('newW'), h = pixels('newH');
    if (!(w > 0 && h > 0 && w * h <= 16e6 && w <= 8000 && h <= 8000)) return say('That size is not possible');
    editor.resize(w, h, stretch); say(w + ' × ' + h + ' px'); fill();
  };
  $('resize').onclick = () => change(true);
  $('canvasSize').onclick = () => change(false);
  return actions;
}
