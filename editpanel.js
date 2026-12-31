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
  $('unit').onchange = fill;
  win.onkeydown = e => e.stopPropagation();

  // Drag the title to move the window, or the corner to resize it.
  const grab = (handle, apply) => handle.onpointerdown = e => {
    if (e.target.closest('button')) return;
    handle.setPointerCapture(e.pointerId);
    const b = { x: win.offsetLeft, y: win.offsetTop, w: win.offsetWidth, h: win.offsetHeight };
    handle.onpointermove = m => apply(b, m.clientX - e.clientX, m.clientY - e.clientY);
    handle.onpointerup = handle.onpointercancel = () => handle.onpointermove = null;
  };
  const clamp = (v, a, b) => Math.max(a, Math.min(v, b));
  grab($('editTitle'), (b, x, y) => { win.style.left = clamp(b.x + x, 0, innerWidth - 100) + 'px'; win.style.top = clamp(b.y + y, 0, innerHeight - 60) + 'px'; });
  grab($('editGrip'), (b, x, y) => { win.style.width = clamp(b.w + x, 280, innerWidth - b.x) + 'px'; win.style.height = clamp(b.h + y, 180, innerHeight - b.y) + 'px'; });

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
    for (const [kind, text] of [['left', '↺ 90°'], ['right', '↻ 90°'], ['half', '180°'], ['flipx', 'Flip ↔'], ['flipy', 'Flip ↕']]) {
      const b = document.createElement('button'); b.textContent = text; b.onclick = () => { turn(kind); fill(); }; $(where).append(b);
    }
  $('crop').onclick = () => { if (!editor.crop()) say('Select an area first'); fill(); };

  // Keep the shape: changing one size works out the other.
  const match = id => {
    if (!$('lock').checked) return;
    const other = id === 'newW' ? 'newH' : 'newW', ratio = id === 'newW' ? hit.height / hit.width : hit.width / hit.height;
    $(other).value = Math.round($(id).value * ratio * 100) / 100 || '';
  };
  $('newW').oninput = () => match('newW'); $('newH').oninput = () => match('newH');
  // Plus and minus: tap for one step, hold to keep going.
  for (const b of win.querySelectorAll('[data-step]')) {
    let wait, repeat;
    const stop = () => { clearTimeout(wait); clearInterval(repeat); };
    const once = () => {
      const [id, way] = b.dataset.step.split(':');
      $(id).value = Math.max(0, Math.round((+$(id).value + way * STEP[$('unit').value]) * 100) / 100); match(id);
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
