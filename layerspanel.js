// The Layers side panel: list, drag to reorder, rename, resize and collapse.
export function createLayersPanel(editor, say) {
  const $ = id => document.getElementById(id);
  const list = $('layerList'), panel = $('panel'), edge = $('edge'), toggle = $('panelToggle');
  const full = ok => { if (!ok) say('No room for more layers at this picture size'); };
  $('layerAdd').onclick = () => full(editor.addLayer());
  $('layerCopy').onclick = () => full(editor.duplicate());
  $('layerDelete').onclick = () => editor.remove();
  $('layerMerge').onclick = () => editor.merge();
  $('opacity').oninput = e => editor.set({ opacity: e.target.value / 100 }, true);
  $('opacity').onchange = e => editor.set({ opacity: e.target.value / 100 });
  $('mode').onchange = e => editor.set({ mode: e.target.value });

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

  // Drag the handle to move a layer. Other rows slide to make room.
  function drag(grip, row) {
    grip.onpointerdown = start => {
      const rows = [...list.children], from = rows.indexOf(row);
      const top = () => list.getBoundingClientRect().top;
      const mids = rows.map(r => { const b = r.getBoundingClientRect(); return b.top + b.height / 2 - top(); });
      const gap = row.offsetHeight + 4, y0 = start.clientY - top();
      let to = from;
      grip.setPointerCapture(start.pointerId); row.classList.add('lift');
      grip.onpointermove = e => {
        if (e.pointerId !== start.pointerId) return;
        const box = panel.getBoundingClientRect();
        if (e.clientY < box.top + 40) panel.scrollTop -= 8;
        if (e.clientY > box.bottom - 40) panel.scrollTop += 8;
        const y = e.clientY - top();
        row.style.transform = `translateY(${y - y0}px)`;
        to = mids.filter((m, i) => i !== from && m < y).length;
        rows.forEach((r, i) => {
          if (i !== from) r.style.transform = `translateY(${i > from && i <= to ? -gap : i < from && i >= to ? gap : 0}px)`;
        });
      };
      const stop = e => {
        if (e.pointerId !== start.pointerId) return;
        grip.onpointermove = grip.onpointerup = grip.onpointercancel = null;
        const last = editor.layers.length - 1; // the list shows the top layer first
        if (e.type === 'pointerup' && to !== from) editor.moveTo(last - from, last - to);
        refresh();
      };
      grip.onpointerup = grip.onpointercancel = stop;
    };
  }

  // The edge strip: drag to resize, tap the arrow to close or open.
  let width = +localStorage.getItem('paint-panel-width') || 220;
  let open = localStorage.getItem('paint-panel-open') !== 'no';
  function size() {
    width = Math.max(180, Math.min(width, 420, innerWidth * 0.6));
    panel.style.width = width + 'px'; panel.hidden = !open;
    toggle.textContent = open ? '›' : '‹';
    toggle.setAttribute('aria-label', open ? 'Close layers' : 'Open layers');
  }
  toggle.onclick = () => { open = !open; localStorage.setItem('paint-panel-open', open ? 'yes' : 'no'); size(); };
  edge.onpointerdown = e => {
    if (!open || e.target === toggle) return;
    const x0 = e.clientX, w0 = width;
    edge.setPointerCapture(e.pointerId);
    edge.onpointermove = m => { width = w0 + x0 - m.clientX; size(); };
    edge.onpointerup = edge.onpointercancel = () => {
      edge.onpointermove = null; localStorage.setItem('paint-panel-width', width);
    };
  };
  size();

  function refresh() {
    list.replaceChildren(...editor.layers.map((layer, i) => {
      const row = document.createElement('div'), grip = document.createElement('span');
      const pick = document.createElement('button'), eye = document.createElement('input');
      const thumb = document.createElement('canvas'), label = document.createElement('span');
      thumb.width = 48; thumb.height = Math.max(1, Math.round(48 * layer.canvas.height / layer.canvas.width));
      thumb.getContext('2d').drawImage(layer.canvas, 0, 0, thumb.width, thumb.height);
      grip.className = 'grip'; grip.textContent = '≡'; drag(grip, row);
      label.textContent = layer.name; pick.append(thumb, label);
      pick.onclick = () => editor.select(i);
      eye.type = 'checkbox'; eye.checked = layer.visible; eye.setAttribute('aria-label', 'Show layer');
      eye.onchange = () => { editor.select(i); editor.set({ visible: eye.checked }); };
      row.className = i === editor.active ? 'row on' : 'row'; row.append(grip, pick, eye);
      return row;
    }).reverse());
    const layer = editor.layers[editor.active];
    $('opacity').value = Math.round(layer.opacity * 100); $('mode').value = layer.mode;
  }
  return refresh;
}
