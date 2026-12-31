// The Colors window: main and second color, wheel, palette, and exact values under More.
import { makeWindow } from './windows.js';
export function createColors(say) {
  const $ = id => document.getElementById(id), wheel = $('wheel'), c = wheel.getContext('2d');
  makeWindow($('colorWin'), $('colorMore'), true, say);
  const rgbOf = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
  const hexOf = rgb => '#' + rgb.map(v => Math.round(Math.max(0, Math.min(255, v || 0))).toString(16).padStart(2, '0')).join('');
  const hsvOf = ([r, g, b]) => {
    const max = Math.max(r, g, b), d = max - Math.min(r, g, b);
    const h = !d ? 0 : max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return [h * 60, max ? d / max * 100 : 0, max / 2.55];
  };
  const fromHsv = (h, s, v) => [5, 3, 1].map(n => { const k = (n + h / 60) % 6; return v * 2.55 * (1 - s / 100 * Math.max(0, Math.min(k, 4 - k, 1))); });
  let hsv = [0, 0, 0];
  for (const [rows, list] of [['rgbRows', [['rgbR', 'R', 255], ['rgbG', 'G', 255], ['rgbB', 'B', 255]]], ['hsvRows', [['hsvH', 'H', 359], ['hsvS', 'S', 100], ['hsvV', 'V', 100]]]]) {
    for (const [id, name, max] of list) {
      $(rows).insertAdjacentHTML('beforeend', `<div class="val"><span>${name}</span><input id="${id}S" type="range" min="0" max="${max}"><input id="${id}" type="text" inputmode="numeric"><button data-by="-1">−</button><button data-by="1">+</button></div>`);
    }
  }
  function draw() {
    const r = 65, mid = 72;
    c.clearRect(0, 0, wheel.width, wheel.height);
    const hues = c.createConicGradient(0, mid, mid);
    for (let i = 0; i <= 6; i++) hues.addColorStop(i / 6, `hsl(${i * 60},100%,50%)`);
    c.fillStyle = hues; c.beginPath(); c.arc(mid, mid, r, 0, 7); c.fill();
    const white = c.createRadialGradient(mid, mid, 0, mid, mid, r); white.addColorStop(0, '#fff'); white.addColorStop(1, '#fff0');
    c.fillStyle = white; c.fill();
    const a = hsv[0] * Math.PI / 180, d = hsv[1] / 100 * r;
    c.lineWidth = 2; c.strokeStyle = '#000'; c.beginPath(); c.arc(mid + Math.cos(a) * d, mid + Math.sin(a) * d, 5, 0, 7); c.stroke();
  }
  let target = 'color';
  function squares() {
    for (const [sq, id] of [['sq1', 'color'], ['sq2', 'color2']]) {
      $(sq).style.background = $(id).value; $(sq).setAttribute('aria-pressed', id === target);
      // Moved only when the selection changes, so an open color window is not closed.
      if (id === target && $('colorNow').parentElement !== $(sq).parentElement) $(sq).parentElement.append($('colorNow'));
      if (id === target) $('colorNow').value = $(id).value;
    }
  }
  function set(hex, keep) {
    const rgb = rgbOf(hex); hsv = keep || hsvOf(rgb);
    $(target).value = hex; $('hex').value = hex; $('value').value = hsv[2];
    ['rgbR', 'rgbG', 'rgbB'].forEach((id, i) => $(id).value = rgb[i]);
    ['hsvH', 'hsvS', 'hsvV'].forEach((id, i) => $(id).value = Math.round(hsv[i]));
    for (const id of ['rgbR', 'rgbG', 'rgbB', 'hsvH', 'hsvS', 'hsvV']) $(id + 'S').value = $(id).value;
    const shade = (el, list) => $(el).style.setProperty('--g', `linear-gradient(90deg,${list})`);
    ['rgbR', 'rgbG', 'rgbB'].forEach((id, i) => shade(id + 'S', [0, 255].map(v => hexOf(rgb.map((old, j) => j === i ? v : old)))));
    shade('hsvHS', [0, 1, 2, 3, 4, 5, 6].map(n => hexOf(fromHsv(n * 60, 100, 100))));
    shade('hsvSS', [0, 100].map(s => hexOf(fromHsv(hsv[0], s, hsv[2]))));
    for (const el of ['hsvVS', 'value']) shade(el, [0, 100].map(v => hexOf(fromHsv(hsv[0], hsv[1], v))));
    draw(); squares();
    $(target).dispatchEvent(new Event('change')); // lets a line or text being edited update
  }
  const setHsv = next => set(hexOf(fromHsv(...next)), next);
  const swap = () => {
    const a = $('color').value; $('color').value = $('color2').value; $('color2').value = a;
    set($(target).value);
  };
  $('color').oninput = () => target === 'color' ? set($('color').value) : squares();
  $('colorNow').oninput = () => set($('colorNow').value);
  $('hex').onchange = () => {
    const found = $('hex').value.trim().match(/^#?([0-9a-f]{6})$/i);
    set(found ? '#' + found[1].toLowerCase() : $('color').value);
  };
  for (const id of ['rgbR', 'rgbG', 'rgbB']) $(id).onchange = () => set(hexOf(['rgbR', 'rgbG', 'rgbB'].map(i => +$(i).value)));
  for (const id of ['hsvH', 'hsvS', 'hsvV']) $(id).onchange = () => setHsv([+$('hsvH').value % 360, Math.min(100, +$('hsvS').value), Math.min(100, +$('hsvV').value)]);
  // Slider, typed number and -/+ all feed the same value.
  for (const row of document.querySelectorAll('.val')) {
    const [slider, field] = row.querySelectorAll('input');
    const use = v => { field.value = Math.max(0, Math.min(+slider.max, Math.round(v) || 0)); field.onchange(); };
    slider.oninput = () => use(+slider.value);
    for (const b of row.querySelectorAll('button')) b.onclick = () => use(+field.value + +b.dataset.by);
  }
  // Tap selects a square. The system color input lies over the selected one, so tapping
  // it again is a real tap on the input, which iPad always accepts.
  for (const [sq, id] of [['sq1', 'color'], ['sq2', 'color2']]) {
    $(sq).onclick = () => { target = id; set($(id).value); };
  }
  // Keep the keyboard open when pressing -/+.
  for (const b of document.querySelectorAll('.val button')) b.onmousedown = e => e.preventDefault();
  $('value').oninput = () => setHsv([hsv[0], hsv[1], +$('value').value]);
  // Wheel: tap or slide picks a color. A quick up or down swipe scrolls instead.
  const at = e => {
    const box = wheel.getBoundingClientRect(), x = e.clientX - box.left - box.width / 2, y = e.clientY - box.top - box.height / 2;
    setHsv([(Math.atan2(y, x) * 180 / Math.PI + 360) % 360, Math.min(100, Math.hypot(x, y) / (box.width * 65 / 144) * 100), hsv[2] || 100]);
  };
  // Stops iPad's blue selection and magnifier while a finger is on the wheel.
  for (const type of ['touchstart', 'touchmove']) wheel.addEventListener(type, e => e.preventDefault(), { passive: false });
  const scroller = () => $('colorWin').classList.contains('docked') ? $('panel') : wheel.closest('.content');
  let touch = null, glide = 0;
  wheel.onpointerdown = e => {
    cancelAnimationFrame(glide); clearTimeout(touch?.timer);
    wheel.setPointerCapture(e.pointerId);
    const t = touch = { id: e.pointerId, x: e.clientX, y: e.clientY, last: e.clientY, time: e.timeStamp, speed: 0, event: e, mode: e.pointerType === 'touch' ? '' : 'color' };
    if (t.mode) at(e); else t.timer = setTimeout(() => { t.mode = 'color'; at(t.event); }, 100);
  };
  wheel.onpointermove = e => {
    const t = touch;
    if (t?.id !== e.pointerId) return;
    const dx = Math.abs(e.clientX - t.x), dy = Math.abs(e.clientY - t.y);
    t.event = e;
    if (!t.mode) {
      if (Math.hypot(dx, dy) < 12) return;
      t.mode = dy > dx * 1.5 ? 'scroll' : 'color'; clearTimeout(t.timer);
    }
    if (t.mode === 'color') return at(e);
    const step = t.last - e.clientY;
    scroller().scrollTop += step; t.speed = step / Math.max(8, e.timeStamp - t.time); t.last = e.clientY; t.time = e.timeStamp;
  };
  wheel.onpointerup = wheel.onpointercancel = e => {
    const t = touch;
    if (t?.id !== e.pointerId) return;
    touch = null; clearTimeout(t.timer);
    if (!t.mode && e.type === 'pointerup') at(e);
    if (t.mode !== 'scroll' || e.timeStamp - t.time > 80) return;
    let v = t.speed * 16; const box = scroller();
    const slide = () => { if (Math.abs(v) < 0.5) return; box.scrollTop += v; v *= 0.95; glide = requestAnimationFrame(slide); };
    slide();
  };
  $('colorWin').addEventListener('keydown', e => e.stopPropagation());
  $('swap').onclick = swap;
  $('moreColor').onclick = () => { $('more').hidden = !$('more').hidden; $('moreColor').classList.toggle('open', !$('more').hidden); $('moreColor').setAttribute('aria-label', $('more').hidden ? 'More' : 'Less'); };
  // The first 8 show in one row; the arrow opens the rest.
  for (const hex of ['#000000', '#ffffff', '#ff0000', '#ff8000', '#ffff00', '#00ff00', '#0000ff', '#8000ff',
    '#404040', '#808080', '#804000', '#80ff00', '#00ffff', '#0080ff', '#ff00ff', '#ff0080']) {
    const b = document.createElement('button');
    b.style.background = hex; b.setAttribute('aria-label', hex); b.onclick = () => set(hex);
    $('swatches').append(b);
  }
  const arrow = document.createElement('button');
  arrow.id = 'palMore';
  const show = open => { $('swatches').classList.toggle('open', open); arrow.textContent = open ? '▴' : '▾'; arrow.setAttribute('aria-label', open ? 'Fewer colors' : 'More colors'); };
  arrow.onclick = () => show(!$('swatches').classList.contains('open'));
  $('swatches').append(arrow); show(false);
  set($('color').value);
  return { set: hex => { target = 'color'; set(hex); }, swap, alpha: () => $('alpha').value / 100 };
}
