// Handles around a selection: move, resize and rotate. Each drag is one history step.
export function createFloating(editor, stage, hit, enabled, anywhere) {
  const $ = id => document.getElementById(id);
  const box = $('float'), bar = $('floatBar'), view = box.querySelector('canvas');
  let item = null, forced = null, tap = null, lifted = false;
  for (const [x, y] of [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]]) {
    const dot = document.createElement('i'); dot.className = 'dot'; dot.dataset.x = x; dot.dataset.y = y;
    dot.style.left = (x + 1) * 50 + '%'; dot.style.top = (y + 1) * 50 + '%'; box.append(dot);
  }
  const draw = () => Object.assign(box.style, { left: item.x - item.w / 2 + 'px', top: item.y - item.h / 2 + 'px', width: item.w + 'px', height: item.h + 'px', transform: `rotate(${item.a}rad)` });
  // forced = pasted or "select all": handles show whatever the tool is.
  function sync() {
    if (lifted) return;
    const s = editor.selection, on = s && (s === forced || enabled());
    box.hidden = !on; bar.hidden = !(on && s === forced);
    if (on) { item = editor.frame(); view.width = view.height = 1; box.classList.add('bare'); draw(); }
  }
  const deselect = () => { forced = null; editor.deselect(); sync(); };
  box.onpointerdown = e => {
    if (e.pointerType === 'touch' && !e.isPrimary) return; // second finger: zooming
    e.stopPropagation(); box.setPointerCapture(e.pointerId);
    // A second finger cancels the drag, so zooming never moves the selection.
    const quit = o => {
      if (o.pointerType !== 'touch' || o.pointerId === e.pointerId) return;
      box.onpointermove = box.onpointerup = box.onpointercancel = null; removeEventListener('pointerdown', quit, true);
      if (lifted) { lifted = false; editor.unlift(); sync(); }
    };
    if (e.pointerType === 'touch') addEventListener('pointerdown', quit, true);
    const from = { ...item }, t = e.target, r = stage.getBoundingClientRect(), k = hit.width / r.width, was = forced === editor.selection;
    box.onpointermove = m => {
      if (m.pointerId !== e.pointerId || (!lifted && Math.hypot(m.clientX - e.clientX, m.clientY - e.clientY) < 3)) return;
      if (!lifted) {
        const { image } = editor.lift(); lifted = true; box.classList.remove('bare');
        view.width = image.width; view.height = image.height; view.getContext('2d').drawImage(image, 0, 0);
      }
      const dx = (m.clientX - e.clientX) * k, dy = (m.clientY - e.clientY) * k;
      if (t.classList.contains('knob')) {
        const a = Math.atan2((m.clientY - r.top) * k - from.y, (m.clientX - r.left) * k - from.x) + Math.PI / 2;
        const step = Math.PI / 12, near = Math.round(a / step) * step;
        item.a = Math.abs(a - near) < 0.05 ? near : a; // snaps every 15 degrees
      } else if (t.classList.contains('dot')) {
        const c = Math.cos(from.a), s = Math.sin(from.a), hx = +t.dataset.x, hy = +t.dataset.y;
        let w = Math.max(8, from.w + hx * (dx * c + dy * s)), h = Math.max(8, from.h + hy * (dy * c - dx * s));
        if (m.shiftKey || document.getElementById('keepRatio').checked) {
          const f = hx && hy ? (w / from.w + h / from.h) / 2 : hx ? w / from.w : h / from.h; w = from.w * f; h = from.h * f;
        }
        const ox = hx * (w - from.w) / 2, oy = hy * (h - from.h) / 2;
        Object.assign(item, { w, h, x: from.x + ox * c - oy * s, y: from.y + ox * s + oy * c });
      } else { item.x = from.x + dx; item.y = from.y + dy; }
      if (!item.a && document.getElementById('snapMove').checked) { // keep to whole pixels so moved pictures stay crisp
        item.w = Math.round(item.w); item.h = Math.round(item.h);
        item.x = Math.round(item.x - item.w / 2) + item.w / 2; item.y = Math.round(item.y - item.h / 2) + item.h / 2;
      }
      draw();
    };
    box.onpointerup = box.onpointercancel = u => {
      box.onpointermove = box.onpointerup = box.onpointercancel = null; removeEventListener('pointerdown', quit, true);
      if (!lifted) return;
      lifted = false;
      if (u.type === 'pointerup') { editor.drop(item.x, item.y, item.w, item.h, item.a); if (was) forced = editor.selection; }
      else editor.unlift();
      sync();
    };
  };
  function requality() {
    const was = forced === editor.selection;
    if (!editor.requality()) return;
    if (was) forced = editor.selection;
    sync();
  }
  $('placeIt').onclick = deselect;
  // A tap on gray space deselects: around the canvas, or between the toolbar buttons.
  const space = e => e.target.closest('main,header,#options') && !e.target.closest('button,input,select,label,.split,#textBox') && !box.contains(e.target) && !document.querySelector('#fx.plugin[open]');
  addEventListener('pointerdown', e => { if (space(e)) tap = tap ? null : e; }, true); // two fingers means zooming
  addEventListener('pointerup', e => {
    if (tap && e.pointerId === tap.pointerId && editor.selection && Math.hypot(e.clientX - tap.clientX, e.clientY - tap.clientY) < 8) {
      const r = stage.getBoundingClientRect();
      const onCanvas = tap.target.closest('main') && e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
      if (!onCanvas || anywhere()) deselect();
    }
    tap = null;
  }, true);
  addEventListener('keydown', e => { if (editor.selection && (e.key === 'Escape' || e.key === 'Enter') && !e.target.matches('input')) deselect(); });
  return { sync, requality, force() { forced = editor.selection; sync(); }, get lifted() { return lifted; } };
}
