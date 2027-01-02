// Options for the newer tools: clone source and the text box.
export function createExtras(editor, colors, say) {
  const $ = id => document.getElementById(id), box = $('textBox'), field = box.querySelector('textarea');
  let source = null, offset = null, setting = false, at = null;
  const fontPx = () => Math.max(6, Math.min(500, parseInt($('fontSize').value, 10) || 48));
  const font = px => `${$('italic').checked ? 'italic ' : ''}${$('bold').checked ? 'bold ' : ''}${px}px ${$('font').value}`;
  let align = 'left';
  // Typing happens on the picture: an unseen box (only its cursor shows) over the drawn text.
  const stage = $('stage'), edit = Object.assign(document.createElement('div'), { id: 'textEdit', hidden: true });
  const handle = (kind, sign, label) => { const b = Object.assign(document.createElement('b'), { className: 'mover', textContent: sign }); b.dataset.kind = kind; b.setAttribute('aria-label', label); return b; };
  const mover = handle('move', '✥', 'Move text'), turner = handle('turn', '↻', 'Rotate text'), sizer = handle('size', '⤡', 'Resize text');
  field.placeholder = ''; field.wrap = 'off'; field.setAttribute('aria-label', 'Text');
  edit.append(field, mover, turner, sizer); stage.append(edit);
  function preview() {
    if (!at) return;
    const size = fontPx();
    const m = editor.text({ ...at, value: field.value, size, color: $('color').value, alpha: colors.alpha(), align, underline: $('underline').checked, strike: $('strike').checked, font: font(size) });
    // At least 16px, then scaled, so the iPad never zooms the page to type.
    const big = Math.max(16, size), k = size / big, part = { left: 0, center: 0.5, right: 1 }[align];
    const w = Math.max(m.wide, size * 2) + size / 2, h = field.value.split('\n').length * size * 1.2;
    Object.assign(edit.style, { left: at.x + 'px', top: at.y + 'px', transform: `rotate(${at.a}rad)` });
    Object.assign(field.style, { font: font(big), lineHeight: '1.2', textAlign: align, caretColor: $('color').value, transform: `scale(${k})`,
      width: w / k + 'px', height: h / k + 'px', left: -w * part + 'px', top: -size * 0.1 + 'px', outlineWidth: `calc(2px * var(--k) / ${k})` });
    Object.assign(mover.style, { left: w * (0.5 - part) + 'px', top: -size * 0.1 + 'px' });
    Object.assign(turner.style, { left: w * (0.5 - part) + 'px', top: h + 'px' });
    Object.assign(sizer.style, { left: w * (1 - part) + 'px', top: h + 'px' });
  }
  edit.addEventListener('pointerdown', e => {
    e.stopPropagation();
    const grip = e.target.closest('b');
    if (!grip) return;
    e.preventDefault(); grip.setPointerCapture(e.pointerId);
    const where = u => { const r = stage.getBoundingClientRect(), z = r.width / stage.offsetWidth; return { x: (u.clientX - r.left) / z, y: (u.clientY - r.top) / z }; };
    const from = where(e), was = { ...at }, size = fontPx(), away = p => Math.hypot(p.x - was.x, p.y - was.y) || 1, angle = p => Math.atan2(p.y - was.y, p.x - was.x);
    grip.onpointermove = u => {
      const p = where(u);
      if (grip === mover) { at.x = Math.round(was.x + p.x - from.x); at.y = Math.round(was.y + p.y - from.y); }
      else if (grip === turner) at.a = was.a + angle(p) - angle(from);
      else $('fontSize').value = Math.round(Math.max(6, Math.min(500, size * away(p) / away(from))));
      preview();
    };
    grip.onpointerup = grip.onpointercancel = () => grip.onpointermove = null;
  });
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
    needsSource: () => setting || !source,
    setSource(x, y) { source = { x, y }; offset = null; setting = false; say('Source set. Now paint somewhere else.'); },
    textAt(x, y) { finish(true); at = { x, y: Math.round(y - fontPx() * 0.6), a: 0 }; box.hidden = edit.hidden = false; preview(); field.focus({ preventScroll: true }); },
    finish,
    options(p, tool) {
      if (tool === 'clone' && !offset) offset = { x: Math.round(p.x - source.x), y: Math.round(p.y - source.y) };
      return { offset, second: $('color2').value, form: $('form').value, style: $('paintStyle').value, grad: $('grad').value, tolerance: +$('tolerance').value };
    }
  };
}
