// Options for the newer tools: clone source and the text box.
export function createExtras(editor, colors, say, floating) {
  const $ = id => document.getElementById(id), box = $('textBox'), field = box.querySelector('textarea');
  let source = null, offset = null, setting = false, at = null;
  const fontPx = () => Math.max(6, Math.min(500, parseInt($('fontSize').value, 10) || 48));
  const preview = () => at && editor.text({ ...at, value: field.value, size: fontPx(), color: $('color').value, alpha: colors.alpha(), align, underline: $('underline').checked, strike: $('strike').checked,
    font: `${$('italic').checked ? 'italic ' : ''}${$('bold').checked ? 'bold ' : ''}${fontPx()}px ${$('font').value}` });
  let align = 'left';
  for (const b of $('align').children) {
    b.onmousedown = e => e.preventDefault();
    b.onclick = () => { align = b.dataset.align; for (const x of $('align').children) x.setAttribute('aria-pressed', x === b); preview(); };
  }
  function finish(keep) {
    if (!at) return;
    editor.textDone(keep && field.value.trim() !== ''); at = null; box.hidden = true; field.blur(); field.value = '';
  }
  $('textAdjust').onclick = () => {
    const made = field.value.trim() && editor.textLift();
    finish(false);
    if (made && editor.paste(made.image, made.x, made.y)) floating.force();
  };
  $('fontSize').onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') $('fontSize').blur(); };
  $('sizePreset').onchange = () => { $('fontSize').value = $('sizePreset').value; preview(); };
  field.oninput = preview;
  field.onkeydown = e => { e.stopPropagation(); if (e.key === 'Escape') finish(false); };
  $('textPlace').onclick = () => finish(true); $('textCancel').onclick = () => finish(false);
  for (const id of ['font', 'fontSize', 'bold', 'italic', 'underline', 'strike', 'color']) { $(id).addEventListener('change', preview); $(id).addEventListener('input', preview); }
  // Saving or changing the picture places the text first.
  addEventListener('click', e => { if (e.target.closest('#save,#new,#open,#copy,#undo,#redo,#layerList,.tools')) finish(true); }, true);
  $('setSource').onclick = () => { setting = true; say('Tap the spot to copy from'); };
  return {
    needsSource: () => setting || !source,
    setSource(x, y) { source = { x, y }; offset = null; setting = false; say('Source set. Now paint somewhere else.'); },
    textAt(x, y) { at = { x, y }; box.hidden = false; field.focus(); preview(); },
    finish,
    options(p, tool) {
      if (tool === 'clone' && !offset) offset = { x: Math.round(p.x - source.x), y: Math.round(p.y - source.y) };
      return { offset, second: $('color2').value, form: $('form').value, style: $('paintStyle').value, grad: $('grad').value, tolerance: +$('tolerance').value };
    }
  };
}
