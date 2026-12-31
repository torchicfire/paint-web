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
  // Tap selects a square. Hold, then lift, opens the system color window.
  for (const [sq, id] of [['sq1', 'color'], ['sq2', 'color2']]) {
    const button = $(sq), picker = $('colorNow');
    let down = null;
    const act = time => {
      const held = down !== null && time - down >= 250;
      down = null; target = id; set($(id).value);
      if (!held) return;
      Object.assign(picker.style, { left: button.offsetLeft + 'px', top: button.offsetTop + 'px' });
      picker.value = $(id).value; picker.click();
    };
    button.oncontextmenu = e => e.preventDefault();
    button.onpointerdown = e => down = e.timeStamp;
    // iPad drops the click after a long press, so finger and Pencil act as they lift.
    button.ontouchend = e => { if (e.cancelable) e.preventDefault(); act(e.timeStamp); };
    button.onclick = e => act(e.timeStamp);
  }
  // Keep the keyboard open when pressing -/+.
  for (const b of document.querySelectorAll('.val button')) b.onmousedown = e => e.preventDefault();
  $('value').oninput = () => setHsv([hsv[0], hsv[1], +$('value').value]);
  wheel.onpointerdown = wheel.onpointermove = e => {
    if (e.type === 'pointerdown') wheel.setPointerCapture(e.pointerId); else if (!wheel.hasPointerCapture(e.pointerId)) return;
    const box = wheel.getBoundingClientRect(), x = e.clientX - box.left - box.width / 2, y = e.clientY - box.top - box.height / 2;
    setHsv([(Math.atan2(y, x) * 180 / Math.PI + 360) % 360, Math.min(100, Math.hypot(x, y) / (box.width * 65 / 144) * 100), hsv[2] || 100]);
  };
  $('colorWin').addEventListener('keydown', e => e.stopPropagation());
  $('swap').onclick = swap;
  $('moreColor').onclick = () => { $('more').hidden = !$('more').hidden; $('moreColor').textContent = $('more').hidden ? 'More' : 'Less'; };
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
