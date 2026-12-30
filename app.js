import { createEditor } from './editor.js';
import { attachInput } from './input.js';
import { createView } from './view.js';
import { files } from './files.js';
const $ = id => document.getElementById(id);
const stage = $('stage'), base = $('base'), live = $('live'), size = $('size'), main = document.querySelector('main');
const names = { pen: 'Pencil', touch: 'Finger', mouse: 'Trackpad/mouse' };
const say = text => $('status').textContent = text;
let input, name = 'drawing.png', dirty = false, hadPen = false, timer;

const buttons = () => { $('undo').setAttribute('aria-disabled', !editor.canUndo); $('redo').setAttribute('aria-disabled', !editor.canRedo); };
function keep() {
  clearTimeout(timer); timer = null;
  const info = { name, dirty };
  base.toBlob(blob => files.remember({ ...info, blob }).catch(() => say('Recovery copy failed. Save your work.')));
}
const later = () => { clearTimeout(timer); timer = setTimeout(keep, 1000); };
const editor = createEditor(base, live, () => { dirty = true; buttons(); later(); });

const view = createView(main, stage, base, {
  onStart: () => input.dropTouch(),
  penDown: () => input?.penDown(),
  label: text => $('zoom').textContent = text
});
$('zoomIn').onclick = () => view.zoom(1.5);
$('zoomOut').onclick = () => view.zoom(1 / 1.5);
$('zoomFit').onclick = view.fit;
function start(w, h, image, newName) {
  editor.reset(w, h, image); name = newName; dirty = false; view.fit(); buttons();
}
const okToReplace = () => !dirty || confirm('This picture has unsaved changes. Replace it?');

const actions = {
  new() { if (okToReplace()) { start(1600, 1200, null, 'drawing.png'); later(); say('New picture'); } },
  async open() {
    const file = await files.pick();
    if (!file || !okToReplace()) return;
    try {
      const img = await files.decode(file);
      const s = Math.min(1, Math.sqrt(16e6 / (img.naturalWidth * img.naturalHeight)));
      const w = Math.floor(img.naturalWidth * s), h = Math.floor(img.naturalHeight * s);
      start(w, h, img, file.name.replace(/\.[^.]*$/, '') + '.png'); later();
      say('Opened ' + w + ' × ' + h + (s < 1 ? ' (made smaller to fit in memory)' : ''));
    } catch { say('Could not open that file'); }
  },
  async save() {
    try {
      if (await files.save(base, name)) { dirty = false; keep(); say('Saved'); }
      else say('Save cancelled');
    } catch { say('Save failed'); }
  },
  undo: () => editor.undo(),
  redo: () => editor.redo(),
  clear: () => editor.clear()
};
for (const id in actions) $(id).onclick = actions[id];

input = attachInput(live, {
  busy: view.busy,
  fingerDraws: () => $('finger').checked,
  penSeen: () => { view.release(); if (!hadPen) { hadPen = true; $('finger').checked = false; } },
  point: p => { editor.add(p, $('color').value, +size.value); say(names[p.type]); },
  end: () => editor.end(),
  cancel: () => editor.cancel()
});

const showSize = () => $('sizeOut').textContent = size.value;
size.oninput = showSize;
addEventListener('keydown', e => {
  const key = e.key.toLowerCase();
  if (e.ctrlKey || e.metaKey) {
    if (['=', '+', '-', '0'].includes(key)) {
      e.preventDefault();
      return key === '0' ? view.fit() : view.zoom(key === '-' ? 1 / 1.5 : 1.5);
    }
    const action = { z: e.shiftKey ? 'redo' : 'undo', y: 'redo', o: 'open', s: 'save', n: 'new' }[key];
    if (action) { e.preventDefault(); actions[action](); }
  } else if (key === '[' || key === ']') {
    size.value = +size.value + (key === ']' ? 2 : -2); showSize();
  }
});
addEventListener('visibilitychange', () => { if (document.hidden && timer) keep(); });

start(1600, 1200, null, 'drawing.png');
// Bring back the picture from last time.
try {
  const saved = await files.recall();
  if (saved?.blob && !dirty) {
    const img = await files.decode(saved.blob);
    start(img.naturalWidth, img.naturalHeight, img, saved.name); dirty = saved.dirty;
    say('Restored your last picture');
  }
} catch { say('Could not restore the last picture'); }

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js');
  navigator.serviceWorker.ready.then(() => $('offline').textContent = 'Offline copy ready');
} else $('offline').textContent = 'Offline not available';
