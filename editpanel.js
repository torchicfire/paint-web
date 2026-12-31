// The Edit window: clipboard, crop, rotate, flip and sizes.
import { files, clipboard } from './files.js';
export function createEditPanel(editor, hit, say, pickTool) {
  const $ = id => document.getElementById(id);
  const fill = () => { $('newW').value = hit.width; $('newH').value = hit.height; };
  $('editButton').onclick = () => { $('colorWin').hidden = true; $('editWin').hidden = !$('editWin').hidden; fill(); };
  $('editWin').onkeydown = e => e.stopPropagation();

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
        const image = await files.decode(blob);
        if (!editor.paste(image)) return say('No room for more layers');
        pickTool('move'); say('Pasted on a new layer');
      } catch { say('Paste was not allowed'); }
    }
  };
  for (const id in actions) $(id).onclick = actions[id];

  $('crop').onclick = () => { if (!editor.crop()) say('Select an area first'); fill(); };
  for (const b of document.querySelectorAll('[data-turn]')) b.onclick = () => { editor.turn(b.dataset.turn); fill(); };
  // Keep proportions: typing one size works out the other.
  $('newW').oninput = () => { if ($('lock').checked) $('newH').value = Math.round($('newW').value * hit.height / hit.width) || ''; };
  $('newH').oninput = () => { if ($('lock').checked) $('newW').value = Math.round($('newH').value * hit.width / hit.height) || ''; };
  const change = stretch => {
    const w = Math.round($('newW').value), h = Math.round($('newH').value);
    if (!(w > 0 && h > 0 && w * h <= 16e6 && w <= 8000 && h <= 8000)) return say('That size is not possible');
    editor.resize(w, h, stretch); say(w + ' × ' + h); fill();
  };
  $('resize').onclick = () => change(true);
  $('canvasSize').onclick = () => change(false);
  return actions;
}
