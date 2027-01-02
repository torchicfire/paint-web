import { createEditor } from './editor.js';
import { createLayersPanel } from './layerspanel.js';
import { attachInput } from './input.js';
import { createView } from './view.js';
import { makeWindow } from './windows.js';
import { applyIcons, svg } from './icons.js';
import { createEffects } from './fx.js';
import { createExtras } from './extras.js';
import { createLines } from './lines.js';
import { createAids } from './aids.js';
import { createFloating } from './floating.js';
import { createEditPanel } from './editpanel.js';
import { createColors } from './colors.js';
import { files } from './files.js';
const $ = id => document.getElementById(id);
let blocked = false;
const typingIn = () => {
  const box = document.activeElement;
  if (!box?.matches('input[type=text]')) return null;
  if (box.getClientRects().length) return box;
  box.blur(); return null; // a hidden box must never keep buttons blocked
};
function allowed(target) {
  const box = typingIn();
  if (target === box) return true;
  // While typing a size: the other size box, plus, minus and the aspect ratio box still work.
  if (box.closest('#fx')) return !!target.closest('#fx input[type=range],#fx input[type=text],#fx .step');
  if (target.closest('#fontList')) return true;
  // While typing a color value: sliders, -/+, the wheel and swatches still work.
  if (box.closest('#colorWin')) return !!target.closest('#colorWin input[type=range],#colorWin input[type=text],#colorWin .val button,#wheel,#swatches');
  return ['newW', 'newH'].includes(box.id) && (!!target.closest('#newW,#newH,[data-step]') || $('lock').parentElement.contains(target));
}
const swallow = e => { e.stopImmediatePropagation(); if (e.cancelable) e.preventDefault(); };
addEventListener('pointerdown', e => { blocked = !!typingIn() && !allowed(e.target); if (blocked) swallow(e); }, true);
addEventListener('pointerup', e => { if (blocked) { swallow(e); typingIn()?.blur(); setTimeout(() => blocked = false, 400); } }, true);
for (const type of ['mousedown', 'touchend', 'click']) addEventListener(type, e => { if (blocked) swallow(e); }, { capture: true, passive: false });
const stage = $('stage'), hit = $('live'), size = $('size'), main = document.querySelector('main');
const names = { pen: 'Stylus', touch: 'Finger', mouse: 'Trackpad/mouse' };
const say = text => $('status').textContent = text;
const colors = createColors(say);
const KEYS = { b: 'brush', e: 'eraser', p: 'pencil', f: 'fill', k: 'picker', s: 'select', m: 'move', t: 'text', g: 'gradient', l: 'clone', r: 'recolor', o: 'shapes', h: 'pan' };
let aids, lines, dims = '', tap = null, previous = 'brush', tool = 'brush', input, refresh, name = 'drawing.png', dirty = false, timer;

const buttons = () => {
  $('undo').setAttribute('aria-disabled', !editor.canUndo);
  $('redo').setAttribute('aria-disabled', !editor.canRedo);
  $('histUndo').setAttribute('aria-disabled', !editor.canUndo); $('histRedo').setAttribute('aria-disabled', !editor.canRedo);
  const { first, done, undone } = editor.history, list = $('historyList');
  list.replaceChildren(...[first, ...done, ...undone].map((text, i) => {
    const b = document.createElement('button'); b.textContent = text;
    b.className = i === done.length ? 'now' : i > done.length ? 'later' : '';
    b.onclick = () => editor.jump(i);
    return b;
  }));
  const now = list.querySelector('.now'); list.scrollTop = now.offsetTop - list.offsetTop - 50;
  floating.sync();
};
const blobOf = canvas => new Promise((ok, no) => canvas.toBlob(b => b ? ok(b) : no(new Error('empty'))));
async function keep() {
  if (floating.lifted) return later();
  clearTimeout(timer); timer = null;
  const info = { name, dirty, active: editor.active };
  try {
    const layers = await Promise.all(editor.layers.map(async ({ canvas, name, visible, opacity, mode }) =>
      ({ props: { visible, opacity, mode }, name, blob: await blobOf(canvas) })));
    await files.remember({ ...info, layers });
  } catch { say('Recovery copy failed. Save your work.'); }
}
const later = () => { clearTimeout(timer); timer = setTimeout(keep, 1000); };
const editor = createEditor($('layers'), hit, soft => { if (soft) return buttons(); dirty = true; buttons(); if (hit.width + 'x' + hit.height !== dims) { dims = hit.width + 'x' + hit.height; view.reset(); edits.fill(); } refresh(); later(); });
refresh = createLayersPanel(editor, say);

$('keepZoom').checked = localStorage.getItem('paint-keep-zoom') !== 'no';
$('keepZoom').onchange = () => localStorage.setItem('paint-keep-zoom', $('keepZoom').checked ? 'yes' : 'no');
const view = createView(main, stage, hit, {
  onStart: () => input.dropTouch(),
  penDown: () => input?.penDown(),
  keepZoom: () => $('keepZoom').checked,
  label: text => { $('zoom').textContent = text; aids?.update(); }
});

function start(w, h, sources, newName, index) {
  editor.reset(w, h, sources, index); dims = w + 'x' + h; edits.fill(); name = newName; dirty = false; buttons(); refresh();
}
const okToReplace = () => !(dirty || editor.layers.length > 1) ||
  confirm('Unsaved changes and separate layers will be lost. Replace this picture?');

const actions = {
  new() { if (okToReplace()) { start(800, 600, null, 'drawing.png'); view.reset(); later(); say('New picture'); } },
  async open() {
    const file = await files.pick();
    if (!file || !okToReplace()) return;
    try {
      const image = await files.decode(file);
      const s = Math.min(1, Math.sqrt(16e6 / (image.naturalWidth * image.naturalHeight)));
      const w = Math.floor(image.naturalWidth * s), h = Math.floor(image.naturalHeight * s);
      start(w, h, [{ name: 'Background', image }], file.name.replace(/\.[^.]*$/, '') + '.png');
      view.reset(); later();
      say('Opened ' + w + ' × ' + h + (s < 1 ? ' (made smaller to fit in memory)' : ''));
    } catch { say('Could not open that file'); }
  },
  async save() {
    try {
      if (await files.save(editor.compose(), name)) { dirty = false; keep(); say('Saved as one flat PNG'); }
      else say('Save cancelled');
    } catch { say('Save failed'); }
  },
  undo: () => editor.undo(),
  redo: () => editor.redo(),
  clear: () => editor.clear()
};
for (const id in actions) $(id).onclick = actions[id];
$('zoomIn').onclick = () => view.zoom(1.5);
$('zoomOut').onclick = () => view.zoom(1 / 1.5);
$('zoomFit').onclick = () => view.reset();

input = attachInput(hit, {
  area: document.querySelector('main'),
  fromArea: () => tool === 'select' && $('shape').value !== 'wand',
  busy: () => view.busy() || !!aids?.art,
  fingerDraws: () => $('finger').checked,
  penSeen: () => view.release(),
  point: p => {
    const kind = tool === 'select' ? $('shape').value : tool === 'move' && $('outlineOnly').checked ? 'movesel' : tool;
    if (kind === 'pan') return;
    // Selections stop at the picture's edge, even when dragged from the gray space.
    if (['rect', 'ellipse', 'lasso'].includes(kind)) p = { ...p, x: Math.max(0, Math.min(hit.width, p.x)), y: Math.max(0, Math.min(hit.height, p.y)) };
    if (kind === 'line') return lines.point(p);
    if (['fill', 'picker', 'wand', 'text'].includes(kind) || (kind === 'clone' && extras.needsSource())) tap = tap || { ...p, kind }; // acts on lifting, so pinching never fills
    else if (!editor.add(p, $('color').value, +size.value, kind, colors.alpha(), extras.options(p, kind))) return say('This layer is hidden');
    say(names[p.type]);
  },
  end: () => {
    lines.end();
    if (!tap) return editor.end();
    const { x, y, kind } = tap; tap = null;
    if (kind === 'fill') editor.fill(x, y, $('color').value, colors.alpha(), +$('tolerance').value, extras.hatch(), $('strokeBlend').value);
    else if (kind === 'wand') editor.wand(x, y, +$('tolerance').value);
    else if (kind === 'text') extras.textAt(x, y);
    else if (kind === 'clone') extras.setSource(x, y);
    else {
      const hex = editor.pick(x, y); if (hex) colors.set(hex);
      pickTool({ stay: 'picker', previous, pencil: 'pencil', fill: 'fill' }[$('after').value]);
    }
  },
  cancel: () => { lines.cancel(); tap = null; editor.cancel(); }
});

const floating = createFloating(editor, stage, hit, () => tool === 'select' && $('movable').checked,
  () => $('anywhere').checked && (tool === 'select' || tool === 'move' || !$('float').hidden));
makeWindow($('histWin'), $('histButton'), true, say);
// Settings drop down, right under the cog.
$('setButton').onclick = () => {
  const menu = $('setWin'), at = $('setButton').getBoundingClientRect();
  menu.hidden = !menu.hidden;
  menu.style.top = at.bottom + 4 + 'px';
  menu.style.left = Math.max(8, Math.min(at.left, innerWidth - menu.offsetWidth - 8)) + 'px';
};
addEventListener('pointerdown', e => { if (!e.target.closest('#setWin,#setButton') && $('pinSet').getAttribute('aria-pressed') !== 'true') $('setWin').hidden = true; });
for (const b of document.querySelectorAll('.help')) b.onclick = () => {
  const info = b.parentElement.nextElementSibling; info.hidden = !info.hidden;
};
$('anywhere').checked = localStorage.getItem('paint-anywhere') !== 'no';
$('anywhere').onchange = () => { localStorage.setItem('paint-anywhere', $('anywhere').checked ? 'yes' : 'no'); editor.setTapDeselect($('anywhere').checked); };
editor.setTapDeselect($('anywhere').checked);
const theme = () => document.documentElement.classList.toggle('dark', $('dark').checked);
$('dark').checked = localStorage.getItem('paint-dark') === 'yes';
$('dark').onchange = () => { localStorage.setItem('paint-dark', $('dark').checked ? 'yes' : 'no'); theme(); };
theme();
const look = () => { document.body.classList.remove('btn-icons', 'btn-both', 'btn-text'); document.body.classList.add('btn-' + $('style').value); };
$('style').value = localStorage.getItem('paint-style') || 'both';
if (!$('style').value) $('style').value = 'both';
$('style').onchange = () => { localStorage.setItem('paint-style', $('style').value); look(); labels(); };
look();
$('histUndo').onclick = () => editor.undo();
$('histRedo').onclick = () => editor.redo();
$('restore').onclick = () => {
  if (!confirm('Restore all settings to their defaults?')) return;
  for (const [id, value] of [['finger', true], ['keepZoom', true], ['movable', true], ['anywhere', true], ['snapCursor', false], ['straight', false], ['smoothDefault', false], ['tapCancel', true], ['snapMove', true], ['straightOnly', false], ['dark', false]]) { $(id).checked = value; $(id).onchange?.(); }
  $('style').value = 'both'; $('style').onchange();
};
// iPad can leave the page nudged after the keyboard closes, so taps miss. Put it back,
// several times because the keyboard takes a moment to slide away.
const settle = () => [50, 350, 800].forEach(t => setTimeout(() => {
  if (!typingIn()) { scrollTo(0, 0); document.documentElement.scrollTop = document.body.scrollTop = 0; }
}, t));
addEventListener('focusout', settle);
let keyboardGone = true;
visualViewport?.addEventListener('resize', () => {
  const gone = visualViewport.height > innerHeight * 0.85;
  if (gone && !keyboardGone) { typingIn()?.blur(); settle(); }
  keyboardGone = gone;
});
// Small "i" buttons that explain the toolbar options.
const HELP = {
  antialias: 'Smooths edges for Brush, Line, Shapes and Fill.\nOn: soft edges.\nOff: hard edges, best for pixel art.',
  artButton: 'Draw one pixel exactly where you want.\n1. Tap this to turn Push on.\n2. Swipe to move the little pencil.\n3. Hold Push to paint.\nTo draw a line, hold Push and swipe with another finger.\nKeyboard: hold the space bar instead of Push.',
  helpClone: 'Copies one part of the picture onto another.\n1. Tap the spot to copy.\n2. Paint where you want the copy.\nUse Set source to pick a new spot.',
  helpRecolor: 'Changes one color into another.\n1. Pick the new color.\n2. Paint over the old color.\nTolerance sets how close a color must be.',
  tolerance: 'How picky Fill and Magic Wand are.\nLow: only nearly the same color.\nHigh: similar colors too.',
  outlineOnly: 'Moves only the selection border. The picture stays where it is.',
  qualityHelp: 'How pixels are made when you resize.\nNearest Neighbor: sharp blocks. Best for pixel art.\nBilinear: smooth and a little soft.\nBicubic: smooth but crisper. Best for photos.'
};
const tip = document.createElement('div'); tip.id = 'tip'; tip.hidden = true; document.body.append(tip);
for (const [id, text] of Object.entries(HELP)) {
  const b = document.createElement('button'); b.className = 'info'; b.textContent = 'i'; b.setAttribute('aria-label', 'What is this?');
  b.onclick = e => {
    e.preventDefault(); e.stopPropagation();
    const same = !tip.hidden && tip.textContent === text, at = b.getBoundingClientRect();
    tip.textContent = text; tip.hidden = same;
    tip.style.top = at.bottom + 6 + 'px';
    tip.style.left = Math.max(8, Math.min(at.left - 130, innerWidth - 288)) + 'px';
    if (!same && at.bottom + 6 + tip.offsetHeight > innerHeight - 8) tip.style.top = Math.max(8, at.top - 6 - tip.offsetHeight) + 'px';
  };
  $(id).parentElement.append(b);
}
addEventListener('pointerdown', e => { if (!e.target.closest('.info,#tip')) tip.hidden = true; });
$('movable').checked = localStorage.getItem('paint-movable') !== 'no';
$('movable').onchange = () => { localStorage.setItem('paint-movable', $('movable').checked ? 'yes' : 'no'); editor.setClear($('movable').checked); floating.sync(); };
editor.setClear($('movable').checked);
const edits = createEditPanel(editor, hit, say, floating);
// Tool options get their own row of fixed height. Tolerance always sits first.
const optionBar = document.createElement('div');
optionBar.id = 'options'; document.querySelector('header').after(optionBar);
optionBar.append($('shape').closest('.split'), $('outlineOnly').parentElement, $('all'), $('none'), $('clearSel'), $('after').closest('.split'), $('tolWrap'));
const ratio = Object.assign(document.createElement('label'), { innerHTML: '<input id="keepRatio" type="checkbox"> Keep ratio' });
ratio.dataset.for = 'select move'; ratio.hidden = true; $('clearSel').after(ratio);
const extras = createExtras(editor, colors, say);
// Resize quality is also beside the selection options, and redoes the last resize.
const quick = document.createElement('span');
quick.className = 'split'; quick.dataset.for = 'select move'; quick.dataset.title = 'Resize: '; quick.hidden = true;
quick.innerHTML = '<button></button><span class="arrow">▾<select aria-label="Resize quality"></select></span>';
const quickList = quick.querySelector('select'), relabelEdit = $('quality').onchange;
quickList.innerHTML = $('quality').innerHTML; quickList.value = $('quality').value;
quickList.onchange = () => { $('quality').value = quickList.value; $('quality').onchange(); };
$('quality').onchange = () => { relabelEdit?.(); quickList.value = $('quality').value; labels(); floating.requality(); };
optionBar.insertBefore(quick, $('all'));
optionBar.append($('extraOptions'));
function syncAA() {
  if (!aa || !(tool in aa)) return;
  $('antialias').setAttribute('aria-pressed', aa[tool]); editor.smoothFill = aa.fill; editor.hard = !aa[tool];
}
const toolButtons = document.querySelectorAll('[data-tool]');
const sizeRow = Object.assign(document.createElement('div'), { id: 'sizeRow' });
$('size').parentElement.before(sizeRow); sizeRow.append($('size').parentElement, $('align'));
function pickTool(next) {
  if (next !== tool && tool !== 'picker') previous = tool;
  if (next !== 'text') extras.finish(true);
  if (next !== 'brush' && next !== 'pencil') aids?.off();
  if (next !== 'line') lines?.finish(true);
  tool = next;
  syncAA();
  document.querySelectorAll('[data-for]').forEach(el => el.hidden = !el.dataset.for.split(' ').includes(tool));
  labels(); floating.sync();
  $('tolWrap').hidden = !['fill', 'select', 'picker', 'recolor'].includes(tool);
  $('tolWrap').style.visibility = tool === 'fill' || tool === 'recolor' || (tool === 'select' && $('shape').value === 'wand') ? '' : 'hidden';
  toolButtons.forEach(b => b.setAttribute('aria-pressed', b.dataset.tool === tool));
  const tolUp = ['fill', 'select', 'picker'].includes(tool); // uses the Size row when Size is not needed
  if (tolUp) sizeRow.prepend($('tolWrap')); else optionBar.prepend($('tolWrap'));
  size.parentElement.hidden = tool === 'text' || tolUp;
  size.parentElement.style.visibility = ['brush', 'eraser', 'line', 'shapes', 'clone', 'recolor'].includes(tool) ? '' : 'hidden'; // the pencil is always 1 pixel
}
// Tapping the tool you are already on cycles through its options.
const CYCLE = { select: 'shape', picker: 'after', shapes: 'form', gradient: 'grad', line: 'lineStyle' };
toolButtons.forEach(b => b.onclick = () => {
  const next = b.dataset.tool;
  if (next !== tool) return pickTool(next);
  if (next === 'brush' || next === 'pencil') return $('artButton').click(); // tap again: Push on/off
  if (next === 'move') { $('outlineOnly').checked = !$('outlineOnly').checked; return say($('outlineOnly').checked ? 'Outline only' : 'Move pixels'); }
  const list = CYCLE[next] && $(CYCLE[next]);
  if (!list) return;
  do list.selectedIndex = (list.selectedIndex + 1) % list.length; while (list.options[list.selectedIndex].disabled);
  list.onchange();
  say(list.selectedOptions[0].text);
});
// Pan tool: drag with one finger, the Pencil or the mouse.
main.addEventListener('pointerdown', start => {
  if (tool !== 'pan') return;
  let x = start.clientX, y = start.clientY;
  const move = e => {
    if (e.pointerId !== start.pointerId) return;
    view.pan(e.clientX - x, e.clientY - y); x = e.clientX; y = e.clientY;
  };
  const stop = e => {
    if (e.type === 'pointerup' && e.pointerId !== start.pointerId) return;
    removeEventListener('pointermove', move); removeEventListener('pointerup', stop); removeEventListener('pointercancel', stop); removeEventListener('pointerdown', stop);
  };
  addEventListener('pointermove', move); addEventListener('pointerup', stop); addEventListener('pointercancel', stop);
  setTimeout(() => addEventListener('pointerdown', stop)); // a second finger means zooming
});
$('shape').onchange = () => pickTool('select');
function labels() {
  for (const el of document.querySelectorAll('.split'))
  {
      const list = el.querySelector('select'), text = el.dataset.title + list.selectedOptions[0].text, b = el.querySelector('button');
      if (list.id === 'shape') b.innerHTML = svg(list.value) + ' ' + text; else b.textContent = text;
    }
}
for (const el of document.querySelectorAll('.split')) el.querySelector('button').onclick = () => {
  const list = el.querySelector('select');
  do list.selectedIndex = (list.selectedIndex + 1) % list.length; while (list.options[list.selectedIndex].disabled);
  list.onchange();
};
$('after').value = localStorage.getItem('paint-after-click') || 'stay';
if (!$('after').value) $('after').value = 'stay';
$('after').onchange = () => { localStorage.setItem('paint-after-click', $('after').value); labels(); };
labels();
$('all').onclick = () => { editor.selectAll(); floating.force(); };
$('none').onclick = () => editor.deselect();
$('clearSel').onclick = () => { if (editor.selected) editor.clear(); };
const showSize = () => $('sizeOut').textContent = size.value;
size.oninput = showSize;
addEventListener('keydown', e => {
  const key = e.key.toLowerCase();
  if (e.ctrlKey || e.metaKey) {
    if (['=', '+', '-', '0'].includes(key)) {
      e.preventDefault();
      return key === '0' ? view.reset() : view.zoom(key === '-' ? 1 / 1.5 : 1.5);
    }
    const clip = { c: 'copy', x: 'cut', v: 'paste' }[key];
    if (clip) { e.preventDefault(); return edits[clip](); }
    if (key === 'a' || (key === 'd' && !e.shiftKey)) { e.preventDefault(); return key === 'a' ? $('all').onclick() : editor.deselect(); }
    const layer = e.shiftKey && { n: 'layerAdd', d: 'layerCopy' }[key];
    const action = { z: e.shiftKey ? 'redo' : 'undo', y: 'redo', o: 'open', s: 'save', n: 'new' }[key];
    if (layer) { e.preventDefault(); $(layer).click(); }
    else if (action) { e.preventDefault(); actions[action](); }
  } else if (KEYS[key] && !(key === 's' && tool === 'select')) {
    pickTool(KEYS[key]);
  } else if (key === 'delete' || key === 'backspace') {
    if (editor.selected) editor.clear();
  } else if (key === 's' && tool === 'select') {
    $('shape').selectedIndex = ($('shape').selectedIndex + 1) % $('shape').length; pickTool('select');
  } else if (key === 'x') {
    colors.swap();
  } else if (key === '[' || key === ']') {
    size.value = +size.value + (key === ']' ? 2 : -2); showSize();
  }
});
addEventListener('visibilitychange', () => { if (document.hidden && timer) keep(); });

// Fonts this device does not have are grayed out rather than silently swapped.
const probe = document.createElement('canvas').getContext('2d');
const wide = family => { probe.font = `72px ${family}`; return probe.measureText('mmmwwwlli1230').width; };
let explained = false;
for (const o of $('font').options) if (!['monospace', 'serif'].some(base => wide(`'${o.text}', ${base}`) !== wide(base))) { o.disabled = true; if (!explained) o.text += ' (not on this device)'; explained = true; }
for (const id of ['strokeBlend', 'hatch', 'form', 'paintStyle', 'grad', 'font', 'lineType', 'lineStyle']) { const list = $(id); list.onchange = () => { labels(); list.dispatchEvent(new Event('input')); }; }
// Window buttons sit together at the top right, with Settings always last.
const icons = document.createElement('div'); icons.id = 'winIcons';
icons.append($('colorMore'), $('histButton'), $('editButton'), $('setButton'));
document.querySelector('header').append(icons);
// Dark mode switch under the Settings cog.
const column = document.createElement('div'), night = document.createElement('button');
column.id = 'cogColumn'; night.id = 'darkButton'; column.append($('setButton'), night); icons.append(column);
const face = () => {
  const dark = $('dark').checked;
  night.innerHTML = `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">${dark
    ? '<circle cx="12" cy="12" r="4.5" fill="#f7cf2e" stroke="#e8a623"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2" stroke="#e8a623"/>'
    : '<path d="M20 14.500A8.500 8.500 0 1 1 9.500 4a7 7 0 0 0 10.500 10.500z" fill="#8e9fd6" stroke="#4b5a94"/>'}</svg>`;
  night.setAttribute('aria-label', dark ? 'Switch to light mode' : 'Switch to dark mode');
};
const applyDark = $('dark').onchange;
$('dark').onchange = () => { applyDark(); face(); };
night.onclick = () => { $('dark').checked = !$('dark').checked; $('dark').onchange(); };
face();
new ResizeObserver(() => document.querySelector('header').style.minHeight = icons.offsetHeight + 'px').observe(icons);
createEffects({ editor, say, into: icons, view });
// Antialias (smooth edges). Fill starts from the Settings choice; brush, line and shapes start on.
$('smoothDefault').checked = localStorage.getItem('paint-smooth') === 'yes';
var aa = { fill: $('smoothDefault').checked, brush: true, line: true, shapes: true, text: true };
$('smoothDefault').onchange = () => { const on = $('smoothDefault').checked; localStorage.setItem('paint-smooth', on ? 'yes' : 'no'); aa.fill = on; syncAA(); };
$('antialias').innerHTML = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke-width="2"><path d="M3 20h5v-5h5v-5h5V5h3" stroke="#999"/><path d="M3 20C6 9 12 5 21 5" stroke="#2f7ed8" stroke-width="2.6"/></svg><span>Antialias</span>';
$('antialias').onclick = () => { aa[tool] = !aa[tool]; syncAA(); $('size').dispatchEvent(new Event('input')); $('font').dispatchEvent(new Event('input')); };
syncAA();
// Font list of our own, so missing fonts can be shown light gray.
const fontList = document.createElement('div'), fontArrow = $('font').parentElement;
fontList.id = 'fontList'; fontList.hidden = true; document.body.append(fontList); $('font').tabIndex = -1;
const fontSplit = fontArrow.parentElement; // the name and the arrow both open the list
fontSplit.addEventListener('click', e => {
  e.stopPropagation();
  if (!fontList.hidden) return fontList.hidden = true;
  fontList.replaceChildren(...[...$('font').options].map(o => {
    const b = document.createElement('button');
    const [name, gone] = o.text.split(' (');
    b.textContent = name; if (gone) b.append(Object.assign(document.createElement('small'), { textContent: '(' + gone }));
    b.style.fontFamily = o.value; b.disabled = o.disabled; b.setAttribute('aria-pressed', o.selected);
    b.onmousedown = e => e.preventDefault();
    b.onclick = () => { $('font').value = o.value; $('font').onchange(); fontList.hidden = true; };
    return b;
  }));
  fontList.hidden = false;
  const at = fontSplit.getBoundingClientRect();
  fontList.style.left = Math.max(8, Math.min(at.left, innerWidth - 256)) + 'px';
  fontList.style.top = at.bottom + 4 + 'px';
}, true);
addEventListener('pointerdown', e => { if (!fontList.contains(e.target) && !fontSplit.contains(e.target)) fontList.hidden = true; });
// Tool icons beside the settings that belong to one tool.
// Every setting shows the icon of what it belongs to, in one column so the rows line up.
const line = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round">${d}</svg>`;
const OWN = {
  finger: line('<path d="M10 13V4.5a1.6 1.6 0 0 1 3.2 0V10l5 1.5c1 .3 1.4 1 1.2 2L18 21h-7l-5-6c-1-1.5.5-2.8 2-1.5z"/>'),
  dark: line('<path d="M20 15A9 9 0 0 1 9 4a9 9 0 1 0 11 11z" fill="#8a7bd0"/>'),
  tapCancel: line('<path d="M4 7h16M4 12h16M4 17h16"/><path d="M9 5v4M15 10v4M8 15v4" stroke="#2f7ed8" stroke-width="3"/>'),
  style: line('<rect x="4" y="3" width="16" height="11" rx="2"/><path d="M6 19h12" stroke="#2f7ed8" stroke-width="3"/>'),
  smoothDefault: line('<path d="M3 20C6 9 12 5 21 5" stroke="#2f7ed8" stroke-width="2.6"/>')
};
// Same picture as the tool or button each setting belongs to.
Object.assign(OWN, { tapCancel: svg('editButton'), smoothDefault: $('antialias').querySelector('svg').outerHTML, straightOnly: $('onlyButton').querySelector('svg').outerHTML, dark: night.innerHTML });
for (const [id, names] of [['finger'], ['keepZoom', ['zoomFit']], ['movable', ['select']], ['anywhere', ['select', 'move']], ['snapCursor', ['artButton']], ['straight', ['artButton']], ['straightOnly'], ['snapMove', ['move']], ['gridSetting', ['gridButton']], ['tapCancel'], ['smoothDefault'], ['dark']]) {
  const mark = `<span class="seticon">${names ? names.map(n => svg(n).replaceAll('ic-push', 'ic-push3')).join('') : OWN[id]}</span>`, el = $(id);
  if (el.type === 'checkbox') el.insertAdjacentHTML('afterend', mark);
  else el.closest('.set').insertAdjacentHTML('afterbegin', mark);
}
const darkChange = $('dark').onchange;
$('dark').onchange = () => { darkChange(); $('dark').nextElementSibling.innerHTML = night.innerHTML; };
// Second Undo/Redo above the zoom buttons: they press the main ones.
for (const [quick, main_] of [['quickUndo', 'undo'], ['quickRedo', 'redo']]) {
  const b = $(quick), source = $(main_), match = () => b.setAttribute('aria-disabled', source.getAttribute('aria-disabled'));
  b.innerHTML = svg(main_); b.onclick = () => source.click();
  new MutationObserver(match).observe(source, { attributes: true }); match();
}
new ResizeObserver(() => document.querySelector('header').style.paddingRight = icons.offsetWidth + 16 + 'px').observe(icons);
aids = createAids({ editor, main, stage, hit, say, pickTool, pan: (x, y) => view.pan(x, y),
  paint: p => editor.add(p, $('color').value, +size.value, tool, colors.alpha(), {}) });
pickTool(tool);
lines = createLines({ editor, stage, hit, say, colors });
const pinLook = on => {
  $('pinSet').setAttribute('aria-pressed', on);
  $('pinSet').innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="#e0382f" stroke="#8f1d17" stroke-width="1.5"><path d="M8 3h8l-1 6 3 4H6l3-4z"/><path d="M12 13v9" fill="none"/></svg> Keep open: ' + (on ? 'On' : 'Off');
};
$('pinSet').onpointerdown = e => { e.stopPropagation(); pinLook($('pinSet').getAttribute('aria-pressed') !== 'true'); };
pinLook(false);
const onlySetting = $('straightOnly').onchange;
const onlyLook = () => $('onlyButton').setAttribute('aria-pressed', $('straightOnly').checked);
$('straightOnly').onchange = () => { onlySetting(); onlyLook(); };
$('onlyButton').onclick = () => { $('straightOnly').checked = !$('straightOnly').checked; $('straightOnly').onchange(); };
onlyLook();
$('snapMove').checked = localStorage.getItem('paint-snapmove') !== 'no';
$('snapMove').onchange = () => localStorage.setItem('paint-snapmove', $('snapMove').checked ? 'yes' : 'no');
$('tapCancel').checked = localStorage.getItem('paint-tapcancel') !== 'no';
$('tapCancel').onchange = () => localStorage.setItem('paint-tapcancel', $('tapCancel').checked ? 'yes' : 'no');
applyIcons(); labels();
// Footer: picture size and the last cursor spot on the picture.
const where = Object.assign(document.createElement('span'), { id: 'where' });
$('status').before(where);
let spot = '';
const showWhere = () => where.textContent = `${hit.width} × ${hit.height}${spot} · `;
for (const type of ['pointerdown', 'pointermove']) addEventListener(type, e => {
  if (!e.isPrimary || !e.target.closest('main')) return;
  const r = stage.getBoundingClientRect(), x = Math.floor((e.clientX - r.left) * hit.width / r.width), y = Math.floor((e.clientY - r.top) * hit.height / r.height);
  if (x >= 0 && y >= 0 && x < hit.width && y < hit.height) { spot = ` · ${x}, ${y}`; showWhere(); }
}, true);
setInterval(showWhere, 300);
let used = false;
for (const type of ['pointerdown', 'keydown']) addEventListener(type, () => { used = true; if ($('offline').textContent === 'Offline copy ready') $('offline').textContent = 'OCR'; }, { capture: true, once: true });
start(800, 600, null, 'drawing.png'); view.settle();
// Bring back the picture from last time (also reads the older one-layer copy).
try {
  const saved = await files.recall();
  if (saved && !dirty) {
    const stored = saved.layers || [{ name: 'Background', blob: saved.blob }];
    const sources = await Promise.all(stored.map(async l => ({ ...l, image: await files.decode(l.blob) })));
    start(sources[0].image.naturalWidth, sources[0].image.naturalHeight, sources, saved.name, saved.active);
    dirty = saved.dirty; view.settle(); say('Restored your last picture');
  }
} catch { say('Could not restore the last picture'); }

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js');
  navigator.serviceWorker.ready.then(() => $('offline').textContent = used ? 'OCR' : 'Offline copy ready');
} else $('offline').textContent = 'Offline not available';
