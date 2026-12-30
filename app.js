import { createEditor } from './editor.js';
import { attachInput } from './input.js';
const $ = id => document.getElementById(id);
const stage = $('stage'), live = $('live'), size = $('size');
const editor = createEditor($('base'), live);
const names = { pen: 'Pencil', touch: 'Finger', mouse: 'Trackpad/mouse' };
let hadPen = false;

attachInput(live, {
  fingerDraws: () => $('finger').checked,
  penSeen: () => { if (!hadPen) { hadPen = true; $('finger').checked = false; } },
  point: p => {
    editor.add(p, $('color').value, +size.value);
    $('status').textContent = names[p.type] + ' · pressure ' + Math.round(p.pressure * 100) + '%';
  },
  end: () => editor.end(),
  cancel: () => editor.cancel()
});

const showSize = () => $('sizeOut').textContent = size.value;
size.oninput = showSize;
$('clear').onclick = () => editor.clear();
addEventListener('keydown', e => {
  if (e.key !== '[' && e.key !== ']') return;
  size.value = +size.value + (e.key === ']' ? 2 : -2);
  showSize();
  $('status').textContent = 'Keyboard · size ' + size.value;
});

// Largest 4:3 page that fits the space.
new ResizeObserver(([entry]) => {
  const { width, height } = entry.contentRect;
  const s = Math.min((width - 16) / 1600, (height - 16) / 1200);
  stage.style.width = 1600 * s + 'px';
  stage.style.height = 1200 * s + 'px';
}).observe(document.querySelector('main'));

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js');
  navigator.serviceWorker.ready.then(() => $('offline').textContent = 'Offline copy ready');
} else $('offline').textContent = 'Offline not available';
