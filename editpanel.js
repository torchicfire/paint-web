// The Edit window: clipboard, crop, rotate, flip and sizes.
import { makeWindow } from './windows.js';
import { files, clipboard } from './files.js';
export function createEditPanel(editor, hit, say, floating) {
  const $ = id => document.getElementById(id);
  const win = $('editWin'), PER = { px: 1, in: 96, cm: 96 / 2.54 }, STEP = { px: 10, in: 0.1, cm: 0.5 };
  const show = px => Math.round(px / PER[$('unit').value] * 100) / 100;
  const pixels = id => Math.round($(id).value * PER[$('unit').value]);
  const fill = () => { $('newW').value = show(hit.width); $('newH').value = show(hit.height); };
  $('editButton').addEventListener('click', () => { fill(); });
  makeWindow(win, $('editButton'), true, say);
  win.onkeydown = e => e.stopPropagation();
  // Tapping into a size box puts the cursor after the last digit.
  for (const id of ['newW', 'newH']) $(id).addEventListener('focus', () =>
    setTimeout(() => $(id).setSelectionRange($(id).value.length, $(id).value.length), 50));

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
        if (!editor.paste(image, bigger ? w / 2 : hit.width / 2, bigger ? h / 2 : hit.height / 2)) return say('No room for more layers');
        floating.force();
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
  // While typing a size, the lock and the step buttons keep the keyboard open.
  const typing = () => ['newW', 'newH'].includes(document.activeElement?.id);
  const keepFocus = (el, act) => {
    let at;
    el.addEventListener('mousedown', e => { if (typing()) e.preventDefault(); });
    el.addEventListener('touchstart', e => at = e.touches[0], { passive: true });
    el.addEventListener('touchend', e => {
      if (!typing() || !e.cancelable) return;
      e.preventDefault();
      const to = e.changedTouches[0];
      if (Math.hypot(to.clientX - at.clientX, to.clientY - at.clientY) < 10) act();
    });
  };
  keepFocus($('lock').parentElement, () => $('lock').checked = !$('lock').checked);
  // A tap anywhere else closes the keyboard.
  let press = null;
  addEventListener('pointerdown', e => press = e, true);
  addEventListener('pointerup', e => {
    if (!typing() || !press || Math.hypot(e.clientX - press.clientX, e.clientY - press.clientY) > 8) return;
    if (!press.target.closest('#newW,#newH,[data-step]') && !$('lock').parentElement.contains(press.target)) document.activeElement.blur();
  }, true);
  // Steps of 1, 10 or 100 pixels (finer numbers for inches and cm).
  const FINE = { px: 1, in: 0.01, cm: 0.1 };
  const step = () => +$('stepSize').value * FINE[$('unit').value];
  const relabel = () => {
    for (const u of win.querySelectorAll('.unit')) u.textContent = $('unit').value;
    for (const o of $('stepSize').options) o.text = +(o.value * FINE[$('unit').value]).toFixed(2);
    for (const el of win.querySelectorAll('.split')) el.querySelector('button').textContent = el.dataset.title + el.querySelector('select').selectedOptions[0].text;
  };
  $('unit').onchange = () => { fill(); relabel(); };
  $('stepSize').onchange = relabel;
  for (const el of win.querySelectorAll('.split')) el.querySelector('button').addEventListener('click', relabel);
  $('quality').onchange = () => relabel();
  relabel();
  for (const b of win.querySelectorAll('[data-step]')) {
    let wait, repeat;
    const stop = () => { clearTimeout(wait); clearInterval(repeat); };
    const once = () => {
      const [id, way] = b.dataset.step.split(':');
      // With the aspect ratio locked, both sizes change by the same amount.
      const add = i => $(i).value = Math.max(0, Math.round((+$(i).value + way * step()) * 100) / 100);
      add(id); if ($('lock').checked) add(id === 'newW' ? 'newH' : 'newW');
    };
    let held = false;
    b.onpointerdown = () => { stop(); held = false; wait = setTimeout(() => { held = true; repeat = setInterval(once, 70); }, 350); };
    b.onpointerup = b.onpointercancel = b.onpointerleave = stop;
    b.onclick = () => { if (!held) once(); };
    keepFocus(b, () => { if (!held) once(); });
  }
  const change = stretch => {
    const w = pixels('newW'), h = pixels('newH');
    if (!(w > 0 && h > 0 && w * h <= 16e6 && w <= 8000 && h <= 8000)) return say('That size is not possible');
    editor.resize(w, h, stretch, document.getElementById('quality').value); say(w + ' × ' + h + ' px'); fill();
  };
  $('resize').onclick = () => change(true);
  $('canvasSize').onclick = () => change(false);
  actions.fill = fill;
  return actions;
}
