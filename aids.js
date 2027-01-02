// Grid, rulers and the on-screen Push button.
import { svg } from './icons.js';
export function createAids({ editor, main, stage, hit, say, pickTool, paint, pan }) {
  const $ = id => document.getElementById(id), on = id => localStorage.getItem('paint-' + id) === 'yes';
  const make = (tag, id, parent) => { const el = document.createElement(tag); el.id = id; el.hidden = true; parent.append(el); return el; };
  const grid = make('canvas', 'grid', main), top = make('canvas', 'rulerTop', main), left = make('canvas', 'rulerLeft', main);
  const markX = make('i', 'markX', main), markY = make('i', 'markY', main);
  const pen = make('i', 'penCursor', main), box = make('i', 'pixelBox', main);
  pen.innerHTML = svg('pencil').replace('<svg ', '<svg style="display:block" ');
  let showGrid = on('grid'), showRulers = on('rulers'), art = false, size = +localStorage.getItem('paint-gridsize') || 1;
  let cx = 0, cy = 0, drawing = false;
  let seen = null, following = false, byTouch = false;
  const limit = (v, size) => Math.max(0, Math.min(size - 0.01, v));
  let snap = on('snap');
  const geometry = () => { const s = stage.getBoundingClientRect(), m = main.getBoundingClientRect(); return { z: s.width / hit.width || 1, x: s.left - m.left, y: s.top - m.top, m }; };
  function ruler(canvas, length, origin, z, pixels, across) {
    const d = devicePixelRatio || 1, W = across ? length : 20, H = across ? 20 : length;
    canvas.width = Math.round(W * d); canvas.height = Math.round(H * d); canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
    const c = canvas.getContext('2d'); c.scale(d, d); c.fillStyle = '#fff'; c.fillRect(0, 0, W, H);
    c.fillStyle = '#333'; c.font = '9px sans-serif';
    const step = [1, 5, 10, 25, 50, 100, 250, 500, 1000, 2000].find(n => n * z >= 45) || 5000;
    for (let v = 0; v <= pixels; v += step) {
      const at = Math.round((origin + v * z) * d) / d; // on whole screen pixels
      if (across) { c.fillRect(at, 10, 1, 10); c.fillText(v, at + 2, 9); }
      else { c.fillRect(10, at, 10, 1); c.save(); c.translate(9, at + 2); c.rotate(Math.PI / 2); c.fillText(v, 0, 0); c.restore(); }
    }
  }
  // When cells would be under 6px on screen, only every 2nd, 5th, 10th... line is drawn.
  function lines(z, x, y) {
    const d = devicePixelRatio || 1, W = main.clientWidth, H = main.clientHeight;
    grid.width = Math.round(W * d); grid.height = Math.round(H * d);
    const c = grid.getContext('2d'); c.fillStyle = '#888c';
    const step = size * ([1, 2, 5, 10, 20, 50, 100, 200, 500].find(n => size * n * z >= 6) || 1000);
    const left = Math.max(0, x), right = Math.min(W, x + hit.width * z), top = Math.max(0, y), bottom = Math.min(H, y + hit.height * z);
    if (right <= left || bottom <= top) return;
    for (let v = Math.max(0, Math.ceil(-x / z / step)) * step; v <= hit.width && x + v * z <= W; v += step)
      c.fillRect(Math.round((x + v * z) * d), Math.round(top * d), 1, Math.round((bottom - top) * d));
    for (let v = Math.max(0, Math.ceil(-y / z / step)) * step; v <= hit.height && y + v * z <= H; v += step)
      c.fillRect(Math.round(left * d), Math.round((y + v * z) * d), Math.round((right - left) * d), 1);
  }
  function update() {
    const { z, x, y } = geometry();
    if (art && seen && !following && (Math.abs(z - seen.z) > 0.001 || Math.abs(x - seen.x) > 0.5 || Math.abs(y - seen.y) > 0.5)) {
      cx = limit((seen.x + cx * seen.z - x) / z, hit.width);
      cy = limit((seen.y + cy * seen.z - y) / z, hit.height);
    }
    seen = art ? { z, x, y } : null;
    grid.hidden = !showGrid;
    if (showGrid) lines(z, x, y);
    top.hidden = left.hidden = !showRulers;
    if (showRulers) { ruler(top, main.clientWidth, x, z, hit.width, true); ruler(left, main.clientHeight, y, z, hit.height, false); }
    else markX.hidden = markY.hidden = true;
    pen.hidden = !art; box.hidden = !art || z < 4;
    if (art) {
      const [px, py] = drawing && target ? target : [Math.floor(cx), Math.floor(cy)], sx = x + (snap ? px + 0.5 : cx) * z, sy = y + (snap ? py + 0.5 : cy) * z;
      pen.style.transform = `translate(${sx - 4}px,${sy - 20}px)`; // the pencil tip is at 4, 20
      Object.assign(box.style, { left: x + px * z + 'px', top: y + py * z + 'px', width: z + 'px', height: z + 'px' });
    }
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

  // Pixel art: swipe to move the pencil, hold Push to paint under it.
  const press = $('press'); main.append(press);
  press.innerHTML = svg('artButton').replaceAll('ic-push', 'ic-push2') + '<b>Push</b>';
  // Straight-line help: holds a line level, upright or at 45°, and lets go as soon as you turn.
  let straight = on('straight'), only = on('only'), line = null, target = null;
  const aim = () => {
    const raw = [Math.floor(cx), Math.floor(cy)];
    if (!(straight || only) || !document.querySelector('[data-tool=pencil][aria-pressed=true],[data-tool=brush][aria-pressed=true]')) return raw;
    line ||= { from: raw, last: raw, way: null };
    const dx = raw[0] - line.from[0], dy = raw[1] - line.from[1];
    if (!line.way) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 3) return line.last = only ? line.from : raw; // no wobble before the direction is known
      const a = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * Math.PI / 4;
      line.way = [Math.round(Math.cos(a)), Math.round(Math.sin(a))];
    }
    const [ux, uy] = line.way, size = ux * ux + uy * uy;
    if (!only && Math.abs(dx * uy - dy * ux) / Math.sqrt(size) > Math.max(1, 6 / geometry().z)) { line = { from: line.last, last: raw, way: null }; return raw; }
    const k = Math.round((dx * ux + dy * uy) / size);
    return line.last = [line.from[0] + ux * k, line.from[1] + uy * k];
  };
  const dot = () => { target = aim(); paint({ x: target[0] + 0.5, y: target[1] + 0.5, pressure: 1 }); };
  $('artButton').onclick = () => {
    stop(); art = !art; $('artButton').setAttribute('aria-pressed', art); press.hidden = !art;
    if (art) { const g = geometry(), within = (v, size) => Math.max(0, Math.min(size - 1, Math.floor(v)));
      cx = within((main.clientWidth / 2 - g.x) / g.z, hit.width) + 0.5; cy = within((main.clientHeight / 2 - g.y) / g.z, hit.height) + 0.5; say('Swipe to move, hold Push to paint'); }
    update();
  };
  // Move the view so the pencil never slips off screen or under the Push button.
  function follow() {
    const { z, x, y } = geometry(), px = x + cx * z, py = y + cy * z;
    const side = Math.min(70, main.clientWidth / 4), low = press.offsetHeight + 50;
    const dx = px < side ? side - px : Math.min(0, main.clientWidth - side - px);
    const dy = py < 70 ? 70 - py : Math.min(0, main.clientHeight - low - py);
    if (dx || dy) { following = true; pan(dx, dy); following = false; }
  }
  const start = () => { if (drawing) return; if (byTouch) follow(); drawing = true; press.setAttribute('aria-pressed', true); dot(); };
  const stop = () => {
    if (!drawing) return;
    drawing = false; line = null; press.setAttribute('aria-pressed', false);
    editor.end();
  };
  press.onpointerdown = e => { e.stopPropagation(); press.setPointerCapture(e.pointerId); start(); };
  press.onpointerup = press.onpointercancel = () => stop();
  // Holding the space bar is the same as holding Push (instead of panning).
  let space = false;
  const typing = () => document.activeElement?.matches('input[type=text],textarea');
  addEventListener('keydown', e => {
    if (e.code !== 'Space' || !art || typing()) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (!e.repeat) { space = true; start(); }
  }, true);
  addEventListener('keyup', e => {
    if (e.code !== 'Space' || !space) return;
    e.preventDefault(); e.stopImmediatePropagation(); space = false; stop();
  }, true);
  addEventListener('blur', () => { space = false; stop(); });
  $('straight').checked = straight;
  $('straight').onchange = () => { straight = $('straight').checked; localStorage.setItem('paint-straight', straight ? 'yes' : 'no'); };
  $('straightOnly').checked = only;
  $('straightOnly').onchange = () => { only = $('straightOnly').checked; localStorage.setItem('paint-only', only ? 'yes' : 'no'); };
  $('snapCursor').checked = snap;
  $('snapCursor').onchange = () => { snap = $('snapCursor').checked; localStorage.setItem('paint-snap', snap ? 'yes' : 'no'); update(); };
  press.oncontextmenu = e => e.preventDefault();
  let finger = null;
  main.addEventListener('pointerdown', e => { if (art && e.pointerType === 'touch') finger = finger ? null : { id: e.pointerId, x: e.clientX, y: e.clientY }; });
  main.addEventListener('pointermove', e => {
    if (!finger || e.pointerId !== finger.id) return;
    const { z } = geometry(); byTouch = true;
    cx = limit(cx + (e.clientX - finger.x) / z, hit.width); cy = limit(cy + (e.clientY - finger.y) / z, hit.height);
    finger.x = e.clientX; finger.y = e.clientY;
    if (drawing) dot(); follow(); mark(cx, cy); update();
  });
  for (const type of ['pointerup', 'pointercancel']) addEventListener(type, e => { if (finger?.id === e.pointerId) finger = null; });
  // Trackpad, mouse and Pencil: the pencil goes where the pointer is, hovering included.
  function point(e) {
    if (!art || e.pointerType === 'touch' || press.contains(e.target)) return;
    const { z, x, y, m } = geometry(); byTouch = false;
    cx = limit((e.clientX - m.left - x) / z, hit.width); cy = limit((e.clientY - m.top - y) / z, hit.height);
    if (drawing) dot();
    mark(cx, cy); update();
  }
  for (const type of ['pointermove', 'pointerdown']) main.addEventListener(type, point);
  function off() {
    if (!art) return;
    stop(); art = false; $('artButton').setAttribute('aria-pressed', false); press.hidden = true; update();
  }
  return { update, off, get art() { return art; } };
}
