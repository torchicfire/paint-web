// Selection border and handles drawn at screen resolution (sharp at any zoom), window
// button highlights, and the "how to deselect" note.
const $ = id => document.getElementById(id);
const main = document.querySelector('main'), stage = $('stage'), box = $('float');
const canvas = document.createElement('canvas'), note = document.createElement('div');
canvas.id = 'handles'; note.id = 'selNote'; note.hidden = true; main.append(canvas, note);
const c = canvas.getContext('2d');
function frame(time) {
  requestAnimationFrame(frame);
  const d = devicePixelRatio || 1, W = Math.round(main.clientWidth * d), H = Math.round(main.clientHeight * d);
  if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
  c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, W, H);
  const at = stage.style.transform.match(/translate\((.+?)px,\s*(.+?)px\) scale\((.+?)\)/), ants = stage.querySelector('svg.sel');
  const path = ants?.firstElementChild, shown = !!path?.getAttribute('d') && ants.style.visibility !== 'hidden';
  const selected = shown || !box.hidden;
  note.hidden = !selected;
  if (!selected || !at) return;
  const pick = document.querySelector('[data-tool=select][aria-pressed=true],[data-tool=move][aria-pressed=true]');
  const inside = $('anywhere').checked && (pick || !box.hidden);
  const text = `Tap anywhere <b style="color:${inside ? '#ff8078' : '#6fe08a'}">outside the ${inside ? 'selection' : 'canvas'}</b> to deselect`;
  if (note.dataset.text !== text) note.innerHTML = note.dataset.text = text;
  const [x, y, s] = at.slice(1).map(Number);
  const dashed = shape => {
    c.lineWidth = 2; c.setLineDash([]); c.strokeStyle = '#fff'; c.stroke(shape);
    if (path.getAttribute('d').length > 20000) return;
    c.setLineDash([6, 6]); c.lineDashOffset = -(time / 50 % 12); c.strokeStyle = '#000'; c.stroke(shape); c.setLineDash([]);
  };
  if (shown) {
    const border = new Path2D(), own = path.getAttribute('transform');
    border.addPath(new Path2D(path.getAttribute('d')), new DOMMatrix().translate(x, y).scale(s).multiply(own ? new DOMMatrix(own) : new DOMMatrix()));
    if (ants.dataset.tint) {
      const live = $('live');
      c.save(); c.beginPath(); c.rect(x, y, live.width * s, live.height * s); c.clip();
      c.fillStyle = '#1e90ff40'; c.fill(border); c.restore();
    }
    dashed(border);
  }
  if (box.hidden) return;
  const [L, T, Wd, Hd] = ['left', 'top', 'width', 'height'].map(p => parseFloat(box.style[p])), w = Wd * s, h = Hd * s;
  c.translate(x + (L + Wd / 2) * s, y + (T + Hd / 2) * s); c.rotate(parseFloat(box.style.transform.slice(7)) || 0);
  if (!box.classList.contains('bare')) { const edge = new Path2D(); edge.rect(-w / 2, -h / 2, w, h); dashed(edge); }
  c.fillStyle = '#fff'; c.strokeStyle = '#000'; c.lineWidth = 2;
  const blob = (draw) => { c.beginPath(); draw(); c.fill(); c.stroke(); };
  for (const [i, j] of [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]]) blob(() => c.arc(i * w / 2, j * h / 2, 7, 0, 7));
  blob(() => c.arc(0, -h / 2 - 43, 17, 0, 7));
  blob(() => c.roundRect(w / 2 + 14, h / 2 + 14, 34, 34, 6));
  c.fillStyle = '#000'; c.font = '22px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillText('↻', 0, -h / 2 - 43); c.fillText('✥', w / 2 + 31, h / 2 + 31);
}
requestAnimationFrame(frame);

// Light up Colors, History and Edit while their window is open.
const pairs = [['colorWin', 'colorMore'], ['histWin', 'histButton'], ['editWin', 'editButton']];
const light = () => {
  for (const [win, button] of pairs) {
    const open = !$(win).hidden && !($(win).classList.contains('docked') && $('panel').hidden);
    $(button).setAttribute('aria-pressed', open);
  }
};
const watch = new MutationObserver(light);
for (const id of ['colorWin', 'histWin', 'editWin', 'panel']) watch.observe($(id), { attributes: true, attributeFilter: ['hidden', 'class'] });
light();
