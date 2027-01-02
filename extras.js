// Options for the newer tools: clone source and the text box.
// Fill patterns, 8 x 8 pixels: primary color on the secondary color.
const dither = percent => (x, y) => {
  let v = 0;
  for (let i = 0; i < 3; i++) v = v * 4 + (((x ^ y) >> i) & 1) * 2 + ((y >> i) & 1);
  return v < percent * 0.64;
};
const HATCH = {
  Solid: null, Horizontal: (x, y) => !y, Vertical: x => !x, 'Forward diagonal': (x, y) => x + y === 7,
  'Backward diagonal': (x, y) => x === y, Cross: (x, y) => !x || !y, 'Diagonal cross': (x, y) => x === y || x + y === 7,
  Checkerboard: (x, y) => (x < 4) !== (y < 4), '50 percent': (x, y) => (x + y) % 2, '25 percent': (x, y) => !(x % 2 || y % 2),
  'Dotted grid': (x, y) => !(x && y) && !((x + y) % 2), Brick: (x, y) => y % 4 === 3 || x === (y < 4 ? 0 : 4), Zigzag: (x, y) => y === (x < 4 ? x : 7 - x) + 2,
  '5 percent': dither(5), '10 percent': dither(10), '20 percent': dither(20), '30 percent': dither(30), '40 percent': dither(40),
  '60 percent': dither(60), '70 percent': dither(70), '75 percent': dither(75), '80 percent': dither(80), '90 percent': dither(90),
  'Light downward': (x, y) => !((x - y + 8) % 4), 'Light upward': (x, y) => (x + y) % 4 === 3,
  'Dark downward': (x, y) => (x - y + 8) % 4 < 2, 'Dark upward': (x, y) => (x + y) % 4 < 2,
  'Wide downward': (x, y) => (x - y + 8) % 8 < 3, 'Wide upward': (x, y) => (x + y) % 8 < 3,
  'Light vertical': x => !(x % 4), 'Light horizontal': (x, y) => !(y % 4), 'Narrow vertical': x => !(x % 2),
  'Narrow horizontal': (x, y) => !(y % 2), 'Dark vertical': x => x % 4 < 2, 'Dark horizontal': (x, y) => y % 4 < 2,
  'Dashed downward': (x, y) => y < 4 && x % 4 === y, 'Dashed upward': (x, y) => y < 4 && x % 4 === 3 - y,
  'Dashed horizontal': (x, y) => !(y % 4) && (x < 4) === !y, 'Dashed vertical': (x, y) => !(x % 4) && (y < 4) === !x,
  'Small confetti': (x, y) => !((x * 5 + y * 3) % 11), 'Large confetti': (x, y) => ((x >> 1) * 3 + (y >> 1) * 5) % 7 < 2,
  Wave: (x, y) => y % 4 === [1, 0, 0, 1, 2, 3, 3, 2][x], 'Diagonal brick': (x, y) => x + y === 7 || (x === y && x < 4),
  Weave: (x, y) => !((x + y) % 4) || (y < 4 && (x - y + 8) % 8 === 2), Plaid: (x, y) => y < 4 ? !((x + y) % 2) : x < 4,
  Divot: (x, y) => ['12', '23', '14', '56', '67', '58'].includes(`${x}${y}`), 'Dotted diamond': (x, y) => !(x % 2) && (!((x + y) % 8) || x === y),
  Shingle: (x, y) => y < 4 ? x === 3 - y || x === 4 + y : x === (y - 4) * 2, Trellis: (x, y) => !(y % 2) || x % 4 === 1 || x % 4 === 2,
  Sphere: (x, y) => Math.abs(Math.hypot(x - 3.5, y - 3.5) - 3) < 1, 'Small grid': (x, y) => !(x % 4 && y % 4),
  'Small checkerboard': (x, y) => ((x >> 1) + (y >> 1)) % 2,
  'Outlined diamond': (x, y) => Math.abs(x - 3.5) + Math.abs(y - 3.5) === 4, 'Solid diamond': (x, y) => Math.abs(x - 3.5) + Math.abs(y - 3.5) < 4
};
const tiles = {};
function hatchTile(name, on) {
  if (!HATCH[name]) return null;
  if (tiles[name + on]) return tiles[name + on];
  const tile = Object.assign(document.createElement('canvas'), { width: 8, height: 8 }), c = tile.getContext('2d');
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { if (HATCH[name](x, y)) { c.fillStyle = on; c.fillRect(x, y, 1, 1); } }
  return tiles[name + on] = tile;
}
export function createExtras(editor, colors, say) {
  const $ = id => document.getElementById(id), box = $('textBox'), field = box.querySelector('textarea');
  $('hatch').innerHTML = Object.keys(HATCH).map(n => `<option>${n}</option>`).join('');
  $('strokeBlend').innerHTML = document.querySelector('option[value="multiply"]').parentElement.innerHTML;
  $('strokeBlend').selectedIndex = 0;
  const hatch = () => hatchTile($('hatch').value, $('color').value);
  let source = null, offset = null, setting = false, at = null;
  const fontPx = () => Math.max(6, Math.min(500, parseInt($('fontSize').value, 10) || 48));
  const font = px => `${$('italic').checked ? 'italic ' : ''}${$('bold').checked ? 'bold ' : ''}${px}px ${$('font').value}`;
  let align = 'left';
  // Typing happens on the picture: an unseen box (only its cursor shows) over the drawn text.
  const stage = $('stage'), edit = Object.assign(document.createElement('div'), { id: 'textEdit', hidden: true });
  // The same frame and handles as a selection: 8 nodes, rotate on top, move at bottom right.
  const frame = document.createElement('div');
  frame.innerHTML = '<b class="knob" aria-label="Rotate text">↻</b><b class="mover" aria-label="Move text">✥</b>';
  for (const [x, y] of [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]]) {
    const dot = Object.assign(document.createElement('i'), { className: 'dot' });
    Object.assign(dot.dataset, { x, y }); Object.assign(dot.style, { left: (x + 1) * 50 + '%', top: (y + 1) * 50 + '%' }); frame.append(dot);
  }
  field.placeholder = ''; field.wrap = 'off'; field.setAttribute('aria-label', 'Text');
  edit.append(field, frame); stage.append(edit);
  const PART = { left: 0, center: 0.5, right: 1 };
  let shape = null; // the frame's size and alignment, for dragging
  function preview() {
    if (!at) return;
    const size = fontPx(), { sx, sy } = at;
    const m = editor.text({ ...at, value: field.value, size, color: $('color').value, alpha: colors.alpha(), align, underline: $('underline').checked, strike: $('strike').checked, font: font(size) });
    // At least 16px, then scaled, so the iPad never zooms the page to type.
    const big = Math.max(16, size), k = size / big, part = PART[align];
    const w0 = Math.max(m.wide, size * 2) + size / 2, h0 = field.value.split('\n').length * size * 1.2;
    const w = w0 * sx, h = h0 * sy, left = -w * part, top = -size * 0.1 * sy;
    shape = { w, h, left, top, part };
    Object.assign(edit.style, { left: at.x + 'px', top: at.y + 'px', transform: `rotate(${at.a}rad)` });
    Object.assign(field.style, { font: font(big), lineHeight: '1.2', textAlign: align, caretColor: $('color').value, transform: `scale(${k * sx}, ${k * sy})`,
      width: w0 / k + 'px', height: h0 / k + 'px', left: left + 'px', top: top + 'px' });
    Object.assign(frame.style, { left: left + 'px', top: top + 'px', width: w + 'px', height: h + 'px' });
  }
  edit.addEventListener('pointerdown', e => {
    e.stopPropagation();
    const grip = e.target === field ? field : e.target.closest('b,i');
    if (!grip || !e.isPrimary) return;
    if (grip !== field) e.preventDefault();
    grip.setPointerCapture(e.pointerId);
    const where = u => { const r = stage.getBoundingClientRect(), z = r.width / stage.offsetWidth; return { x: (u.clientX - r.left) / z, y: (u.clientY - r.top) / z }; };
    const from = where(e), was = { ...at }, old = { ...shape }, size = fontPx(), c = Math.cos(was.a), s = Math.sin(was.a);
    const place = (x, y) => ({ x: was.x + x * c - y * s, y: was.y + x * s + y * c });
    const cx = old.left + old.w / 2, cy = old.top + old.h / 2, mid = place(cx, cy);
    const angle = p => Math.atan2(p.y - mid.y, p.x - mid.x);
    // How far the anchor moves so the side opposite the dragged node stays put.
    const shift = (hand, a, b, p) => hand > 0 ? p * (b - a) : hand < 0 ? (1 - p) * (a - b) : (p - 0.5) * (b - a);
    grip.onpointermove = u => {
      if (grip === field && Math.hypot(u.clientX - e.clientX, u.clientY - e.clientY) < 5) return;
      const p = where(u), dx = p.x - from.x, dy = p.y - from.y;
      if (grip === field || grip.classList.contains('mover')) { at.x = Math.round(was.x + dx); at.y = Math.round(was.y + dy); }
      else if (grip.classList.contains('knob')) {
        const a = was.a + angle(p) - angle(from), step = Math.PI / 12, near = Math.round(a / step) * step;
        at.a = Math.abs(a - near) < 0.05 ? near : a;
        at.x = mid.x - cx * Math.cos(at.a) + cy * Math.sin(at.a); at.y = mid.y - cx * Math.sin(at.a) - cy * Math.cos(at.a);
      } else {
        const hx = +grip.dataset.x, hy = +grip.dataset.y;
        let w = Math.max(8, old.w + hx * (dx * c + dy * s)), h = Math.max(8, old.h + hy * (dy * c - dx * s));
        if (hx && hy) { // corners keep the shape and change the text size
          const next = Math.round(Math.max(6, Math.min(500, size * (w / old.w + h / old.h) / 2)));
          $('fontSize').value = next; w = old.w * next / size; h = old.h * next / size;
        } else if (hx) at.sx = was.sx * w / old.w; else at.sy = was.sy * h / old.h;
        Object.assign(at, place(shift(hx, old.w, w, old.part), shift(hy, old.h, h, -old.top / old.h)));
      }
      preview();
    };
    grip.onpointerup = grip.onpointercancel = () => grip.onpointermove = null;
  });
  // A still tap on the gray space places the text (a tap on the picture does it in textAt).
  let press = null;
  addEventListener('pointerdown', e => {
    press = at && e.isPrimary && e.target.closest('main,header,#options') && !e.target.closest('#stage,#textBox,.win,button,input,select,label,#panel') ? e : null;
  }, true);
  addEventListener('pointerup', e => {
    if (press && e.pointerId === press.pointerId && Math.hypot(e.clientX - press.clientX, e.clientY - press.clientY) < 8) finish(true);
    press = null;
  }, true);
  for (const b of $('align').children) {
    b.onmousedown = e => e.preventDefault();
    b.onclick = () => { align = b.dataset.align; for (const x of $('align').children) x.setAttribute('aria-pressed', x === b); preview(); };
  }
  function finish(keep) {
    if (!at) return;
    editor.textDone(keep && field.value.trim() !== ''); at = null; box.hidden = edit.hidden = true; field.blur(); field.value = '';
  }
  // Size: a tap picks the next common size. A double tap or a hold opens the keyboard.
  const sizeBox = $('fontSize'), tapper = Object.assign(document.createElement('button'), { id: 'sizeTap' });
  tapper.setAttribute('aria-label', 'Text size: tap for the next size, double tap or hold to type');
  sizeBox.parentElement.append(tapper);
  let downAt = 0, lastTap = 0, earlier = '';
  tapper.onpointerdown = () => downAt = performance.now();
  tapper.onpointerup = () => {
    const now = performance.now(), again = now - lastTap < 350;
    if (again || now - downAt > 350) {
      if (again) sizeBox.value = earlier;
      lastTap = 0; tapper.style.visibility = 'hidden'; sizeBox.focus(); sizeBox.select();
    } else {
      lastTap = now; earlier = sizeBox.value;
      const list = [...$('sizePreset').options].map(o => +o.value);
      sizeBox.value = list.find(n => n > fontPx()) ?? list[0];
    }
    preview();
  };
  sizeBox.addEventListener('blur', () => tapper.style.visibility = '');
  sizeBox.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') sizeBox.blur(); };
  $('sizePreset').onchange = () => { sizeBox.value = $('sizePreset').value; preview(); };
  field.oninput = preview;
  field.onkeydown = e => { e.stopPropagation(); if (e.key === 'Escape') finish(false); };
  $('textPlace').onclick = () => finish(true); $('textCancel').onclick = () => finish(false);
  for (const id of ['font', 'fontSize', 'bold', 'italic', 'underline', 'strike', 'color']) { $(id).addEventListener('change', preview); $(id).addEventListener('input', preview); }
  // Saving or changing the picture places the text first.
  addEventListener('click', e => { if (e.target.closest('#save,#new,#open,#copy,#undo,#redo,#layerList,.tools,#adjustButton,#effectsButton,#pluginsButton')) finish(true); }, true);
  $('setSource').onclick = () => { setting = true; say('Tap the spot to copy from'); };
  return {
    hatch,
    needsSource: () => setting || !source,
    setSource(x, y) { source = { x, y }; offset = null; setting = false; say('Source set. Now paint somewhere else.'); },
    textAt(x, y) { if (at) return finish(true); at = { x, y: Math.round(y - fontPx() * 0.6), a: 0, sx: 1, sy: 1 }; box.hidden = edit.hidden = false; preview(); field.focus({ preventScroll: true }); },
    finish,
    options(p, tool) {
      if (tool === 'clone' && !offset) offset = { x: Math.round(p.x - source.x), y: Math.round(p.y - source.y) };
      return { offset, blend: $('strokeBlend').value, hatch: hatch(), second: $('color2').value, form: $('form').value, style: $('paintStyle').value, grad: $('grad').value, tolerance: +$('tolerance').value };
    }
  };
}
