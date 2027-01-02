// Original icons for every button, with a name bubble on hover or long press.
const B = '#2f7ed8', G = '#3a9d4a', R = '#d9483b', Y = '#e8a623';
const page = `<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4"/>`;
const dash = `stroke="${B}" stroke-dasharray="3 2"`;
const lens = `<circle cx="10" cy="10" r="6"/><path d="M15 15l6 6"/>`;
const turn = `<path d="M5 12a7 7 0 1 0 3-6"/><path d="M8 2v5h5"/>`;
// A gear with eight teeth, and a six-slice color wheel.
const at = (r, a) => (12 + r * Math.cos(a)).toFixed(1) + ' ' + (12 + r * Math.sin(a)).toFixed(1);
const gear = 'M' + Array.from({ length: 32 }, (_, i) => at(i % 4 < 2 ? 11 : 8, (i - 0.5) * Math.PI / 16)).join('L') + 'Z';
const wheel = ['#e5393a', '#f59a23', '#f7e02e', '#3a9d4a', '#2f7ed8', '#8e4fc4'].map((c, i) =>
  `<path d="M12 12L${at(10, i * Math.PI / 3)}A10 10 0 0 1 ${at(10, (i + 1) * Math.PI / 3)}Z" fill="${c}" stroke="none"/>`).join('');
const ICONS = {
  gridButton: [`<path d="M3 3h18v18H3zM9 3v18M15 3v18M3 9h18M3 15h18"/>`, 'Pixel Grid'],
  rulerButton: [`<path d="M3 3h18v5H8v13H3z" fill="#bfddf5"/><path d="M11 3v3M15 3v3M3 11h3M3 15h3"/>`, 'Rulers'],
  artButton: [`<defs><linearGradient id="ic-push" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#e5393a"/><stop offset="0.25" stop-color="#f59a23"/><stop offset="0.5" stop-color="#3a9d4a"/><stop offset="0.75" stop-color="#2f7ed8"/><stop offset="1" stop-color="#8e4fc4"/></linearGradient></defs><path d="M7 15l1-4.500L16.500 2l4 4L12 14.500z" fill="url(#ic-push)"/><path d="M7 15l1-4.500 4 4z" fill="#333" stroke="none"/><path d="M2 21c2-4 4-4 5-1s3 2 5 0 3-2 4 0 4 1 6-2" stroke="url(#ic-push)" stroke-width="2.200"/>`, 'On-screen Push button'],
  pan: [`<path d="M7 13V6a1.5 1.5 0 0 1 3 0v5-7a1.5 1.5 0 0 1 3 0v7-6a1.5 1.5 0 0 1 3 0v7-4a1.5 1.5 0 0 1 3 0v7c0 4-3 7-7 7s-5-2-8-8c-1-3 2-3 3-1z" fill="#f7cf2e" stroke="#8a6d0a" stroke-width="1.3"/>`, 'Pan'],
  line: [`<path d="M3 4l9 16" stroke="${B}" stroke-width="2.4"/><path d="M19 4c-6 4 6 8-1 16" stroke="${B}" stroke-width="2.4"/>`, 'Line'],
  shapes: [`<path d="M2 3h10v8H2z" fill="#2f7ed8"/><circle cx="17" cy="8" r="5" fill="#8e4fc4"/><path d="M10 12l7 10H3z" fill="#8fd96b"/>`, 'Shapes'],
  text: [`<path d="M4 7V4h16v3M12 4v16M9 20h6"/>`, 'Text'],
  gradient: [`<defs><linearGradient id="ic-gradient" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2f7ed8"/><stop offset="1" stop-color="#8e4fc4"/></linearGradient></defs><path d="M3 3h18v18H3z" fill="url(#ic-gradient)"/>`, 'Gradient'],
  clone: [`<path d="M9 2h6l-1 9h-4z" fill="#c3c8d0" stroke="#777"/><path d="M5 11h14v5H5z" fill="${Y}"/><path d="M5 20h14"/>`, 'Clone Stamp'],
  recolor: [`<circle cx="7" cy="7" r="4" fill="${R}"/><circle cx="17" cy="17" r="4" fill="${G}"/><path d="M13 5h6v6M17 9l2 2 2-2"/>`, 'Recolor'],
  new: [page, 'New'], open: [`<path d="M3 6h6l2 3h10v10H3z" fill="${Y}"/>`, 'Open'],
  save: [`<path d="M4 4h13l3 3v13H4z" fill="${B}" stroke="#1c5a9e"/><path d="M8 4v6h8V4M7 20v-6h10v6" stroke="#fff"/>`, 'Save'],
  undo: [`<path d="M9 5L4 10l5 5M4 10h10a6 6 0 0 1 0 12" stroke="${B}"/>`, 'Undo'],
  redo: [`<path d="M15 5l5 5-5 5M20 10H10a6 6 0 0 0 0 12" stroke="${B}"/>`, 'Redo'],
  discard: [`<path d="M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14M10 11v6M14 11v6"/>`, 'Discard'],
  clear: [`${page}<path d="M9 11l6 6M15 11l-6 6" stroke="${R}"/>`, 'Clear layer'],
  brush: [`<path d="M20 3L10 13l2 2 9-10z" fill="${Y}"/><path d="M9 14c-4 0-2 5-6 6 5 2 9 0 8-4z" fill="${B}"/>`, 'Paintbrush'],
  eraser: [`<path d="M4 15l9-9 7 7-7 7H9z" fill="#f4a6b8"/><path d="M13 20h8"/>`, 'Eraser'],
  pencil: [`<path d="M4 20l1-5L16 4l4 4L9 19z" fill="${Y}"/><path d="M4 20l4-1-3-3z" fill="#333"/>`, 'Pencil'],
  fill: [`<path d="M4 11l7-7 8 8-7 7z" fill="#ddd"/><path d="M20 15s3 4 0 5-2-2 0-5z" fill="${B}"/>`, 'Paint Bucket'],
  picker: [`<path d="M4 20l1-4 8-8 3 3-8 8z" fill="#fff"/><path d="M11 6l7 7"/><path d="M14 9l3-5a2.4 2.4 0 0 1 3 3l-5 3z" fill="${B}" stroke="${B}"/>`, 'Color Picker'],
  select: [`<rect x="4" y="5" width="16" height="14" ${dash}/>`, 'Select'],
  rect: [`<rect x="4" y="5" width="16" height="14" fill="#bfddf5" ${dash}/>`, 'Rectangle Select'],
  lasso: [`<path d="M5 14C2 6 12 2 18 6s2 11-7 10c-4 0-7-1-4 5" ${dash}/>`, 'Lasso Select'],
  ellipse: [`<ellipse cx="12" cy="12" rx="9" ry="7" fill="#bfddf5" ${dash}/>`, 'Ellipse Select'],
  wand: [`<path d="M4 20L15 9"/><path d="M17 2v6M14 5h6M20 10v3M9 4v3" stroke="${Y}"/>`, 'Magic Wand'],
  move: [`<path d="M3 2l11 8-5 1-3 5z" fill="${B}" stroke="${B}"/><path d="M17 12v10M12 17h10M15.5 13.5L17 12l1.5 1.5M15.5 20.5L17 22l1.5-1.5M13.5 15.5L12 17l1.5 1.5M20.5 15.5L22 17l-1.5 1.5"/>`, 'Move'],
  all: [`<rect x="3" y="3" width="18" height="18" ${dash}/><rect x="7" y="7" width="10" height="10" fill="${B}"/>`, 'Select All'],
  clearSel: [`<rect x="2" y="1" width="20" height="22" ${dash}/>${page}<path d="M9 11l6 6M15 11l-6 6" stroke="${R}"/>`, 'Clear selection'],
  none: [`<rect x="4" y="4" width="16" height="16" ${dash}/><path d="M8 8l8 8M16 8l-8 8" stroke="${R}"/>`, 'Deselect'],
  editButton: [`<path d="M7 2v15h15M2 7h15v15"/><path d="M10 14l7-7" stroke="${B}"/>`, 'Edit window'],
  histButton: [`<circle cx="12" cy="12" r="9"/><path d="M12 7v5l4 2"/>`, 'History window'],
  setButton: [`<path d="${gear}" fill="#9a9a9a" stroke="#666"/><circle cx="12" cy="12" r="3.5" fill="#fff" stroke="#666"/>`, 'Settings'],
  colorMore: [wheel, 'Colors window'],
  zoomOut: [`${lens}<path d="M7 10h6"/>`, 'Zoom out'], zoomIn: [`${lens}<path d="M7 10h6M10 7v6"/>`, 'Zoom in'],
  zoomFit: [`<path d="M3 8V3h5M16 3h5v5M21 16v5h-5M8 21H3v-5"/><rect x="7" y="8" width="10" height="8"/>`, 'Fit to window'],
  layerAdd: [`${page}<path d="M12 10v8M8 14h8" stroke="${G}"/>`, 'Add New Layer'],
  layerDelete: [`${page}<path d="M9 11l6 6M15 11l-6 6" stroke="${R}" stroke-width="2.6"/>`, 'Delete Layer'],
  layerCopy: [`<path d="M4 4h11v13H4z"/><path d="M9 8h11v13H9z" fill="#bfddf5"/>`, 'Duplicate Layer'],
  layerMerge: [`<path d="M3 2h18v8H3zM3 14h18v8H3z" fill="#bfddf5" stroke="${B}"/><path d="M12 5v12M8 13l4 4 4-4" stroke="#174a80" stroke-width="2.4"/>`, 'Merge Layer Down'],
  layerName: [`<rect x="2" y="7" width="20" height="10" rx="1"/><path d="M9 4h6M9 20h6M12 4v16" stroke="${B}"/>`, 'Rename Layer'],
  copy: [`<path d="M3 3h7l3 3v11H3zM10 3v3h3"/><path d="M10 8h7l4 4v10H10z" fill="#fff" stroke="#555"/><path d="M17 8v4h4" stroke="#555"/>`, 'Copy'],
  cut: [`<path d="M8 15L18 2M16 15L6 2"/><circle cx="6" cy="18" r="3" stroke="${B}" stroke-width="2.8"/><circle cx="18" cy="18" r="3" stroke="${B}" stroke-width="2.8"/>`, 'Cut'],
  paste: [`<path d="M3 4h13v15H3z" fill="${Y}"/><path d="M7 2h5v4H7z" fill="#ccc" stroke="#555"/><path d="M9 9h12v8l-5 5H9z" fill="#fff" stroke="#555"/><path d="M21 17h-5v5" stroke="#555"/>`, 'Paste'],
  crop: [`<path d="M6 2v16h16M2 6h16v16" stroke="${B}"/>`, 'Crop to Selection'],
  resize: [`<path d="M3 11h10v10H3zM11 13l10-10M14 3h7v7"/>`, 'Resize Image'],
  canvasSize: [`<rect x="3" y="3" width="18" height="18" stroke-dasharray="3 2"/><rect x="3" y="3" width="11" height="11" fill="#bfddf5"/>`, 'Canvas Size'],
  layerUp: [`<path d="M3 14h18v8H3z" fill="#bfddf5" stroke="${B}"/><path d="M12 17V3M7 8l5-5 5 5" stroke="#174a80" stroke-width="2.4"/>`, 'Move Layer Up'],
  layerDown: [`<path d="M3 2h18v8H3z" fill="#bfddf5" stroke="${B}"/><path d="M12 7v14M7 16l5 5 5-5" stroke="#174a80" stroke-width="2.4"/>`, 'Move Layer Down'],
  layerProps: [`<path transform="translate(-2.2 0)" d="M13 9a5 5 0 0 1 7-6l-3 3 1 3 3 1 2-3a5 5 0 0 1-7 7l-9 8-3-3 9-8z" fill="${B}" stroke="${B}" stroke-width="1"/>`, 'Layer Properties'],
  histUndo: [`<path d="M9 5L4 10l5 5M4 10h10a6 6 0 0 1 0 12" stroke="${B}"/>`, 'Undo'],
  histRedo: [`<path d="M15 5l5 5-5 5M20 10H10a6 6 0 0 0 0 12" stroke="${B}"/>`, 'Redo'],
  swap: [`<path d="M4 8h13M13 4l4 4-4 4M20 16H7M11 12l-4 4 4 4"/>`, 'Swap colors'],
  placeIt: [`<rect x="4" y="4" width="16" height="16" ${dash}/><path d="M8 12l3 3 5-6" stroke="${G}"/>`, 'Deselect'],
  left: [turn, 'Rotate 90° left'], right: [`<g transform="matrix(-1 0 0 1 24 0)">${turn}</g>`, 'Rotate 90° right'],
  half: [`<path d="M5 9a8 8 0 0 1 14 0M19 4v5h-5M19 15a8 8 0 0 1-14 0M5 20v-5h5"/>`, 'Rotate 180°'],
  flipx: [`<path d="M12 2v20" stroke-dasharray="2 2"/><path d="M9 4v16H2zM15 4v16h7z" fill="${B}" stroke="${B}"/>`, 'Flip Horizontal'],
  flipy: [`<path d="M2 12h20" stroke-dasharray="2 2"/><path d="M4 9h16V2zM4 15h16v7z" fill="${B}" stroke="${B}"/>`, 'Flip Vertical'],
};
const SHORT = {
  clear: 'Clear', brush: 'Brush', fill: 'Fill', picker: 'Picker', all: 'All', none: 'None', clearSel: 'Clear', editButton: 'Edit', histButton: 'History',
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
