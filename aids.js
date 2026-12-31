// Grid, rulers and the on-screen Push button.
import { svg } from './icons.js';
export function createAids({ editor, main, stage, hit, say, pickTool, paint }) {
  const $ = id => document.getElementById(id), on = id => localStorage.getItem('paint-' + id) === 'yes';
  const make = (tag, id, parent) => { const el = document.createElement(tag); el.id = id; el.hidden = true; parent.append(el); return el; };
  const grid = make('div', 'grid', stage), top = make('canvas', 'rulerTop', main), left = make('canvas', 'rulerLeft', main);
  const markX = make('i', 'markX', main), markY = make('i', 'markY', main), cross = make('i', 'cross', stage);
  let showGrid = on('grid'), showRulers = on('rulers'), art = false, size = +localStorage.getItem('paint-gridsize') || 1;
  let cx = 0, cy = 0, drawing = false;
  const geometry = () => { const s = stage.getBoundingClientRect(), m = main.getBoundingClientRect(); return { z: s.width / hit.width || 1, x: s.left - m.left, y: s.top - m.top, m }; };
  function ruler(canvas, length, origin, z, pixels, across) {
    canvas.width = across ? length : 20; canvas.height = across ? 20 : length;
    const c = canvas.getContext('2d'); c.fillStyle = '#fff'; c.fillRect(0, 0, canvas.width, canvas.height);
    c.fillStyle = '#333'; c.font = '9px sans-serif';
    const step = [1, 5, 10, 25, 50, 100, 250, 500, 1000, 2000].find(n => n * z >= 45) || 5000;
    for (let v = 0; v <= pixels; v += step) {
      const at = origin + v * z;
      if (across) { c.fillRect(at, 10, 1, 10); c.fillText(v, at + 2, 9); }
      else { c.fillRect(10, at, 10, 1); c.save(); c.translate(9, at + 2); c.rotate(Math.PI / 2); c.fillText(v, 0, 0); c.restore(); }
    }
  }
  function update() {
    const { z, x, y } = geometry();
    grid.hidden = !showGrid || size * z < 4; grid.style.setProperty('--n', size + 'px');
    top.hidden = left.hidden = !showRulers;
    if (showRulers) { ruler(top, main.clientWidth, x, z, hit.width, true); ruler(left, main.clientHeight, y, z, hit.height, false); }
    else markX.hidden = markY.hidden = true;
    cross.hidden = !art; Object.assign(cross.style, { left: Math.floor(cx) + 'px', top: Math.floor(cy) + 'px' });
  }
  // Blue marks on both rulers for the pixel under the pointer.
  function mark(px, py) {
    if (!showRulers) return;
    const { z, x, y } = geometry(), wide = Math.max(2, z) + 'px';
    markX.hidden = markY.hidden = false;
    markX.style.left = x + Math.floor(px) * z + 'px'; markX.style.width = wide;
    markY.style.top = y + Math.floor(py) * z + 'px'; markY.style.height = wide;
  }
  for (const type of ['pointermove', 'pointerdown']) main.addEventListener(type, e => {
    if (art) return;
    const { z, x, y, m } = geometry(); mark((e.clientX - m.left - x) / z, (e.clientY - m.top - y) / z);
  });
  const toggle = (id, key, value) => { $(id).setAttribute('aria-pressed', value); localStorage.setItem('paint-' + key, value ? 'yes' : 'no'); update(); };
  $('gridButton').onclick = () => {
    toggle('gridButton', 'grid', showGrid = !showGrid);
    if (showGrid && grid.hidden) say('Zoom in to see the grid');
  };
  $('rulerButton').onclick = () => toggle('rulerButton', 'rulers', showRulers = !showRulers);
  for (const id of ['gridSize', 'gridSetting']) {
    $(id).value = size;
    $(id).onchange = () => { size = +$(id).value; $('gridSize').value = $('gridSetting').value = size; showGrid = true; localStorage.setItem('paint-gridsize', size); toggle('gridButton', 'grid', true); };
  }
  $('gridButton').setAttribute('aria-pressed', showGrid); $('rulerButton').setAttribute('aria-pressed', showRulers);

  // Pixel art: swipe to move the crosshair, hold Push to paint under it.
  const press = $('press'); main.append(press);
  press.innerHTML = svg('artButton').replaceAll('ic-push', 'ic-push2') + '<b>Push</b>';
  const dot = () => { paint({ x: Math.floor(cx) + 0.5, y: Math.floor(cy) + 0.5, pressure: 1 }); };
  $('artButton').onclick = () => {
    art = !art; $('artButton').setAttribute('aria-pressed', art); press.hidden = !art;
    if (art) { cx = hit.width / 2; cy = hit.height / 2; say('Swipe to move, hold Push to paint'); }
    update();
  };
  press.onpointerdown = e => { e.stopPropagation(); press.setPointerCapture(e.pointerId); drawing = true; dot(); };
  press.onpointerup = press.onpointercancel = () => { if (drawing) editor.end(); drawing = false; };
  press.oncontextmenu = e => e.preventDefault();
  let finger = null;
  main.addEventListener('pointerdown', e => { if (art) finger = finger ? null : { id: e.pointerId, x: e.clientX, y: e.clientY }; });
  main.addEventListener('pointermove', e => {
    if (!finger || e.pointerId !== finger.id) return;
    const { z } = geometry();
    cx = Math.max(0, Math.min(hit.width - 1, cx + (e.clientX - finger.x) / z)); cy = Math.max(0, Math.min(hit.height - 1, cy + (e.clientY - finger.y) / z));
    finger.x = e.clientX; finger.y = e.clientY;
    mark(cx, cy); if (drawing) dot(); update();
  });
  for (const type of ['pointerup', 'pointercancel']) addEventListener(type, e => { if (finger?.id === e.pointerId) finger = null; });
  function off() {
    if (!art) return;
    art = false; $('artButton').setAttribute('aria-pressed', false); press.hidden = true; update();
  }
  return { update, off, get art() { return art; } };
}
