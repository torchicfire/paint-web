// Original icons for every button, with a name bubble on hover or long press.
const B = '#2f7ed8', G = '#3a9d4a', R = '#d9483b', Y = '#e8a623';
const page = `<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4"/>`;
const dash = `stroke="${B}" stroke-dasharray="3 2"`;
const lens = `<circle cx="10" cy="10" r="6"/><path d="M15 15l6 6"/>`;
const turn = `<path d="M5 12a7 7 0 1 0 3-6"/><path d="M8 2v5h5"/>`;
const ICONS = {
  new: [page, 'New'], open: [`<path d="M3 6h6l2 3h10v10H3z" fill="${Y}"/>`, 'Open'],
  save: [`<path d="M4 4h13l3 3v13H4z" fill="${B}"/><path d="M8 4v6h8V4M7 20v-6h10v6" stroke="#fff"/>`, 'Save'],
  undo: [`<path d="M9 5L4 10l5 5M4 10h10a6 6 0 0 1 0 12" stroke="${B}"/>`, 'Undo'],
  redo: [`<path d="M15 5l5 5-5 5M20 10H10a6 6 0 0 0 0 12" stroke="${B}"/>`, 'Redo'],
  clear: [`${page}<path d="M9 11l6 6M15 11l-6 6" stroke="${R}"/>`, 'Clear layer'],
  brush: [`<path d="M20 3L10 13l2 2 9-10z" fill="${Y}"/><path d="M9 14c-4 0-2 5-6 6 5 2 9 0 8-4z" fill="${B}"/>`, 'Paintbrush'],
  eraser: [`<path d="M4 15l9-9 7 7-7 7H9z" fill="#f4a6b8"/><path d="M13 20h8"/>`, 'Eraser'],
  pencil: [`<path d="M4 20l1-5L16 4l4 4L9 19z" fill="${Y}"/><path d="M4 20l4-1-3-3z" fill="#333"/>`, 'Pencil'],
  fill: [`<path d="M4 11l7-7 8 8-7 7z" fill="#ddd"/><path d="M20 15s3 4 0 5-2-2 0-5z" fill="${B}"/>`, 'Paint Bucket'],
  picker: [`<path d="M14 5l5 5-2 1-4-4zM13 9l-8 8-1 3 3-1 8-8" fill="${G}"/>`, 'Color Picker'],
  select: [`<rect x="4" y="5" width="16" height="14" ${dash}/>`, 'Select'],
  rect: [`<rect x="4" y="5" width="16" height="14" fill="#bfddf5" ${dash}/>`, 'Rectangle Select'],
  lasso: [`<path d="M5 14C2 6 12 2 18 6s2 11-7 10c-4 0-7-1-4 5" ${dash}/>`, 'Lasso Select'],
  ellipse: [`<ellipse cx="12" cy="12" rx="9" ry="7" fill="#bfddf5" ${dash}/>`, 'Ellipse Select'],
  wand: [`<path d="M4 20L15 9"/><path d="M17 2v6M14 5h6M20 10v3M9 4v3" stroke="${Y}"/>`, 'Magic Wand'],
  move: [`<path d="M12 3v18M3 12h18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3" stroke="${B}"/>`, 'Move'],
  all: [`<rect x="3" y="3" width="18" height="18" ${dash}/><rect x="7" y="7" width="10" height="10" fill="${B}"/>`, 'Select All'],
  none: [`<rect x="4" y="4" width="16" height="16" ${dash}/><path d="M8 8l8 8M16 8l-8 8" stroke="${R}"/>`, 'Deselect'],
  editButton: [`<path d="M4 7h16M4 12h16M4 17h16"/><circle cx="9" cy="7" r="2" fill="${B}"/><circle cx="15" cy="12" r="2" fill="${B}"/><circle cx="8" cy="17" r="2" fill="${B}"/>`, 'Edit window'],
  histButton: [`<circle cx="12" cy="12" r="9"/><path d="M12 7v5l4 2"/>`, 'History window'],
  setButton: [`<path d="M12 2v4M12 18v4M2 12h4M18 12h4M5 5l3 3M16 16l3 3M19 5l-3 3M8 16l-3 3"/><circle cx="12" cy="12" r="5"/>`, 'Settings'],
  colorMore: [`<circle cx="9" cy="9" r="5" fill="${R}"/><circle cx="15" cy="9" r="5" fill="${G}"/><circle cx="12" cy="15" r="5" fill="${B}"/>`, 'Colors window'],
  zoomOut: [`${lens}<path d="M7 10h6"/>`, 'Zoom out'], zoomIn: [`${lens}<path d="M7 10h6M10 7v6"/>`, 'Zoom in'],
  zoomFit: [`<path d="M3 8V3h5M16 3h5v5M21 16v5h-5M8 21H3v-5"/><rect x="7" y="8" width="10" height="8"/>`, 'Fit to window'],
  layerAdd: [`${page}<path d="M12 10v8M8 14h8" stroke="${G}"/>`, 'Add New Layer'],
  layerDelete: [`<path d="M6 7h12l-1 14H7zM4 7h16M9 7V4h6v3" stroke="${R}"/>`, 'Delete Layer'],
  layerCopy: [`<path d="M4 4h11v13H4z"/><path d="M9 8h11v13H9z" fill="#bfddf5"/>`, 'Duplicate Layer'],
  layerMerge: [`<path d="M12 3v11M7 10l5 5 5-5" stroke="${B}"/><path d="M4 20h16"/>`, 'Merge Layer Down'],
  layerName: [`<path d="M3 7h18v10H3zM7 14v-4M11 10v4M15 10v4"/>`, 'Rename Layer'],
  copy: [`<path d="M4 4h11v13H4z"/><path d="M9 8h11v13H9z"/>`, 'Copy'],
  cut: [`<circle cx="6" cy="18" r="3"/><circle cx="18" cy="18" r="3"/><path d="M8 16L18 3M16 16L6 3"/>`, 'Cut'],
  paste: [`<path d="M5 5h14v16H5z" fill="${Y}"/><path d="M9 3h6v4H9zM8 11h8M8 15h8" stroke="#333"/>`, 'Paste'],
  crop: [`<path d="M6 2v16h16M2 6h16v16" stroke="${B}"/>`, 'Crop to Selection'],
  resize: [`<path d="M3 11h10v10H3zM11 13l10-10M14 3h7v7"/>`, 'Resize Image'],
  canvasSize: [`<rect x="3" y="3" width="18" height="18" stroke-dasharray="3 2"/><rect x="3" y="3" width="11" height="11" fill="#bfddf5"/>`, 'Canvas Size'],
  layerUp: [`<path d="M12 20V5M6 11l6-6 6 6" stroke="${B}"/>`, 'Move Layer Up'],
  layerDown: [`<path d="M12 4v15M6 13l6 6 6-6" stroke="${B}"/>`, 'Move Layer Down'],
  layerProps: [`<rect x="4" y="4" width="16" height="16"/><path d="M8 9h8M8 13h8M8 17h5"/>`, 'Layer Properties'],
  histUndo: [`<path d="M9 5L4 10l5 5M4 10h10a6 6 0 0 1 0 12" stroke="${B}"/>`, 'Undo'],
  histRedo: [`<path d="M15 5l5 5-5 5M20 10H10a6 6 0 0 0 0 12" stroke="${B}"/>`, 'Redo'],
  swap: [`<path d="M4 8h13M13 4l4 4-4 4M20 16H7M11 12l-4 4 4 4"/>`, 'Swap colors'],
  placeIt: [`<rect x="4" y="4" width="16" height="16" ${dash}/><path d="M8 12l3 3 5-6" stroke="${G}"/>`, 'Deselect'],
  left: [turn, 'Rotate 90° left'], right: [`<g transform="matrix(-1 0 0 1 24 0)">${turn}</g>`, 'Rotate 90° right'],
  half: [`<path d="M5 9a8 8 0 0 1 14 0M19 4v5h-5M19 15a8 8 0 0 1-14 0M5 20v-5h5"/>`, 'Rotate 180°'],
  flipx: [`<path d="M12 3v18" stroke-dasharray="2 2"/><path d="M9 7l-6 5 6 5zM15 7l6 5-6 5z" fill="${B}"/>`, 'Flip Horizontal'],
  flipy: [`<path d="M3 12h18" stroke-dasharray="2 2"/><path d="M7 9l5-6 5 6zM7 15l5 6 5-6z" fill="${B}"/>`, 'Flip Vertical']
};
const SHORT = {
  clear: 'Clear', brush: 'Brush', fill: 'Fill', picker: 'Picker', all: 'All', none: 'None', editButton: 'Edit', histButton: 'History',
  setButton: 'Settings', colorMore: 'Colors', zoomOut: '−', zoomIn: '+', zoomFit: 'Fit', layerAdd: 'New', layerDelete: 'Delete',
  layerCopy: 'Duplicate', layerMerge: 'Merge', layerUp: 'Up', layerDown: 'Down', layerProps: 'Properties', layerName: 'Rename',
  crop: 'Crop', resize: 'Resize Image', swap: 'Swap', placeIt: 'Deselect', left: '↺ 90°', right: '↻ 90°', half: '180°',
  flipx: 'Flip H', flipy: 'Flip V', histUndo: 'Undo', histRedo: 'Redo'
};
export const svg = name => `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round">${ICONS[name][0]}</svg>`;
function set(button, name, tip = ICONS[name][1]) {
  if (!button) return;
  button.innerHTML = svg(name) + `<span class="lbl">${SHORT[name] || ICONS[name][1]}</span>`; button.dataset.tip = tip; button.setAttribute('aria-label', tip);
}
export function applyIcons() {
  for (const name in ICONS) set(document.getElementById(name), name);
  for (const b of document.querySelectorAll('[data-tool]')) set(b, b.dataset.tool);
  for (const [where, kind] of [['turnImage', 'Image'], ['turnLayer', 'Layer']])
    ['left', 'right', 'half', 'flipx', 'flipy'].forEach((name, i) => set(document.getElementById(where).children[i], name, ICONS[name][1] + ' (' + kind + ')'));
  for (const b of document.querySelectorAll('.title .dock')) b.dataset.tip = 'Merge or pop out';
  for (const b of document.querySelectorAll('.title .close')) b.dataset.tip = 'Close';

  const hint = document.createElement('div'); hint.id = 'hint'; hint.hidden = true; document.body.append(hint);
  let timer, held = false, from;
  const show = el => {
    hint.textContent = el.dataset.tip; hint.hidden = false;
    const at = el.getBoundingClientRect(), below = at.bottom + 40 < innerHeight;
    hint.style.top = (below ? at.bottom + 6 : at.top - 36) + 'px';
    hint.style.left = Math.max(6, Math.min(at.left, innerWidth - hint.offsetWidth - 6)) + 'px';
  };
  addEventListener('pointerdown', e => {
    clearTimeout(timer); hint.hidden = true; held = false; from = e;
    const el = e.target.closest?.('[data-tip]');
    if (el) timer = setTimeout(() => { held = true; show(el); }, 500);
  }, true);
  addEventListener('pointermove', e => { if (from && e.pointerId === from.pointerId && Math.hypot(e.clientX - from.clientX, e.clientY - from.clientY) > 10) clearTimeout(timer); }, true);
  for (const type of ['pointerup', 'pointercancel']) addEventListener(type, () => clearTimeout(timer), true);
  addEventListener('contextmenu', e => { if (e.target.closest?.('[data-tip]')) e.preventDefault(); });
  // Holding to read a name must not also press the button.
  addEventListener('click', e => { if (held) { held = false; e.stopImmediatePropagation(); e.preventDefault(); } }, true);
}
