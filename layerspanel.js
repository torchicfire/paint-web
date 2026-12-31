// The Layers side panel: list, drag to reorder, rename, resize and collapse.
export function createLayersPanel(editor, say) {
  const $ = id => document.getElementById(id);
  const list = $('layerList'), panel = $('panel'), edge = $('edge'), toggle = $('panelToggle');
  const full = ok => { if (!ok) say('No room for more layers at this picture size'); };
  $('layerAdd').onclick = () => full(editor.addLayer());
  $('layerCopy').onclick = () => full(editor.duplicate());
  $('layerDelete').onclick = () => editor.remove();
  $('layerMerge').onclick = () => editor.merge();
  $('layerUp').onclick = () => editor.moveTo(editor.active, Math.min(editor.active + 1, editor.layers.length - 1));
  $('layerDown').onclick = () => editor.moveTo(editor.active, Math.max(editor.active - 1, 0));
  $('layerProps').onclick = () => $('props').hidden = !$('props').hidden;
  $('opacity').oninput = e => editor.set({ opacity: e.target.value / 100 }, true);
  $('opacity').onchange = e => editor.set({ opacity: e.target.value / 100 });
  $('mode').onchange = () => editor.set({ mode: $('mode').value });

  // Rename in place, so the keyboard opens without a pop-up window.
  $('layerName').onclick = () => {
    const pick = list.querySelector('.row.on button');
    if (!pick) return;
    const old = editor.layers[editor.active].name, field = document.createElement('input');
    field.type = 'text'; field.value = old; field.enterKeyHint = 'done';
    let done = false;
    const outside = e => { if (e.target !== field) field.blur(); };
    const finish = keep => {
      if (done) return;
      done = true; document.removeEventListener('pointerdown', outside, true);
      const name = field.value.trim();
      field.blur(); scrollTo(0, 0);
      if (keep && name && name !== old) editor.set({ name }); else refresh();
    };
    field.onblur = () => finish(true);
    field.onkeydown = e => {
      e.stopPropagation(); // typing must not trigger drawing shortcuts
      if (e.key === 'Enter') finish(true);
      if (e.key === 'Escape') finish(false);
    };
    pick.replaceWith(field); field.focus(); field.select();
    document.addEventListener('pointerdown', outside, true);
  };

  // Drag by the handle at once, or long-press anywhere on a layer row.
  let dragging = false;
  function drag(grip, row, index) {
    row.addEventListener('touchmove', e => { if (dragging) e.preventDefault(); }, { passive: false });
    row.oncontextmenu = e => e.preventDefault();
    row.onpointerdown = down => {
      if (down.button || dragging || down.target.matches('input')) return;
      let timer;
      const events = ['pointerup', 'pointercancel'];
      const quit = () => { clearTimeout(timer); removeEventListener('pointermove', moved); events.forEach(n => removeEventListener(n, quit)); };
      const go = () => { quit(); if (row.isConnected) lift(down, row, index); };
      const moved = e => {
        if (Math.hypot(e.clientX - down.clientX, e.clientY - down.clientY) < 8) return;
        if (down.pointerType === 'mouse') go(); else quit(); // a moving finger is scrolling
      };
      if (down.target === grip) return go();
      timer = setTimeout(go, 70);
      addEventListener('pointermove', moved); events.forEach(n => addEventListener(n, quit));
    };
  }
  function lift(start, row, index) {
    const rows = [...list.children], from = rows.indexOf(row);
    const top = () => list.getBoundingClientRect().top - list.scrollTop;
    const mids = rows.map(r => { const b = r.getBoundingClientRect(); return b.top + b.height / 2 - top(); });
    const gap = row.offsetHeight + 4, y0 = start.clientY - top();
    let to = from;
    dragging = true; row.classList.add('lift');
    const move = e => {
      if (e.pointerId !== start.pointerId) return;
      const box = list.getBoundingClientRect();
      if (e.clientY < box.top + 30) list.scrollTop -= 8;
      if (e.clientY > box.bottom - 30) list.scrollTop += 8;
      const y = e.clientY - top();
      row.style.transform = `translateY(${y - y0}px)`;
      to = mids.filter((m, i) => i !== from && m < y).length;
      rows.forEach((r, i) => {
        if (i !== from) r.style.transform = `translateY(${i > from && i <= to ? -gap : i < from && i >= to ? gap : 0}px)`;
      });
    };
    const stop = e => {
      if (e.pointerId !== start.pointerId) return;
      removeEventListener('pointermove', move); removeEventListener('pointerup', stop); removeEventListener('pointercancel', stop);
      dragging = false;
      const last = editor.layers.length - 1; // the list shows the top layer first
      if (e.type === 'pointerup') { if (to !== from) editor.moveTo(last - from, last - to); else editor.select(index); }
      refresh();
    };
    addEventListener('pointermove', move); addEventListener('pointerup', stop); addEventListener('pointercancel', stop);
  }

  // The thin edge: drag anywhere on it to resize, tap the small arrow to close or open.
  let width = +localStorage.getItem('paint-panel-width') || 220;
  let open = localStorage.getItem('paint-panel-open') !== 'no';
  function size() {
    width = Math.max(200, Math.min(width, 520, innerWidth * 0.7));
    panel.style.width = width + 'px'; panel.hidden = !open;
    toggle.textContent = open ? '›' : '‹';
    toggle.setAttribute('aria-label', open ? 'Close layers' : 'Open layers');
  }
  edge.onpointerdown = e => {
    const x0 = e.clientX, w0 = open ? width : 0, onArrow = e.target === toggle;
    let moved = false;
    edge.setPointerCapture(e.pointerId);
    edge.onpointermove = m => {
      if (!moved && Math.abs(m.clientX - x0) < 6) return;
      moved = true; open = true; width = w0 + x0 - m.clientX; size();
    };
    edge.onpointerup = edge.onpointercancel = up => {
      edge.onpointermove = edge.onpointerup = edge.onpointercancel = null;
      if (!moved && onArrow && up.type === 'pointerup') { open = !open; size(); }
      localStorage.setItem('paint-panel-width', width);
      localStorage.setItem('paint-panel-open', open ? 'yes' : 'no');
    };
  };
  size();

  // Swiping on a short layer list must not scroll the panel behind it.
  list.addEventListener('touchmove', e => { if (list.scrollHeight <= list.clientHeight + 1) e.preventDefault(); }, { passive: false });
  let tapped = {};
  function refresh() {
    list.replaceChildren(...editor.layers.map((layer, i) => {
      const row = document.createElement('div'), grip = document.createElement('span');
      const pick = document.createElement('button'), eye = document.createElement('input');
      const thumb = document.createElement('canvas'), label = document.createElement('span');
      thumb.width = 48; thumb.height = Math.max(1, Math.round(48 * layer.canvas.height / layer.canvas.width));
      thumb.getContext('2d').drawImage(layer.canvas, 0, 0, thumb.width, thumb.height);
      grip.className = 'grip'; grip.textContent = '≡'; drag(grip, row, i);
      label.textContent = layer.name; pick.append(thumb, label);
      pick.onclick = () => {
        const twice = tapped.i === i && Date.now() - tapped.time < 400;
        tapped = { i, time: twice ? 0 : Date.now() };
        if (twice) $('layerName').onclick(); else editor.select(i);
      };
      eye.type = 'checkbox'; eye.checked = layer.visible; eye.setAttribute('aria-label', 'Show layer');
      eye.onchange = () => { editor.select(i); editor.set({ visible: eye.checked }); };
      row.className = i === editor.active ? 'row on' : 'row'; row.append(grip, pick, eye);
      return row;
    }).reverse());
    const layer = editor.layers[editor.active];
    $('opacity').value = Math.round(layer.opacity * 100); $('mode').value = layer.mode;
    $('mode').closest('.split').querySelector('button').textContent = 'Blend: ' + $('mode').selectedOptions[0].text;
  }
  return refresh;
}
