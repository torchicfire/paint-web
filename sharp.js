// Crisp pixels when zoomed in. iPad blurs stretched canvases, so from 200% zoom the
// visible part of the picture is redrawn at screen resolution with smoothing off.
const main = document.querySelector('main'), stage = document.getElementById('stage');
const holder = document.getElementById('layers'), live = document.getElementById('live');
const make = () => document.createElement('canvas');
const out = make(), comp = make(), temp = make(), checks = make();
out.id = 'sharp'; out.hidden = true; main.insertBefore(out, stage);
checks.width = checks.height = 16;
const k = checks.getContext('2d');
k.fillStyle = '#fff'; k.fillRect(0, 0, 16, 16); k.fillStyle = '#ccc'; k.fillRect(8, 0, 8, 8); k.fillRect(0, 8, 8, 8);
function frame() {
  requestAnimationFrame(frame);
  const at = stage.style.transform.match(/translate\((.+?)px,\s*(.+?)px\) scale\((.+?)\)/);
  const on = !!at && +at[3] >= 2;
  out.hidden = !on; stage.classList.toggle('sharp', on);
  if (!on) return;
  const [x, y, s] = at.slice(1).map(Number), d = devicePixelRatio || 1;
  const W = Math.round(main.clientWidth * d), H = Math.round(main.clientHeight * d);
  // The part of the picture that is on screen, in whole pixels.
  const left = Math.max(0, Math.floor(-x / s)), top = Math.max(0, Math.floor(-y / s));
  const w = Math.min(live.width, Math.ceil((main.clientWidth - x) / s)) - left;
  const h = Math.min(live.height, Math.ceil((main.clientHeight - y) / s)) - top;
  const ready = canvas => {
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
    const c = canvas.getContext('2d');
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, W, H);
    c.setTransform(d * s, 0, 0, d * s, d * x, d * y); c.imageSmoothingEnabled = false;
    return c;
  };
  const screen = ready(out), all = ready(comp);
  if (w <= 0 || h <= 0) return;
  const paint = (c, source) => c.drawImage(source, left, top, w, h, left, top, w, h);
  const alpha = el => el.style.opacity === '' ? 1 : +el.style.opacity;
  const blend = (source, el) => {
    all.globalAlpha = alpha(el);
    const mode = el.style.mixBlendMode;
    all.globalCompositeOperation = !mode || mode === 'normal' ? 'source-over' : mode === 'plus-lighter' ? 'lighter' : mode;
    if (source === temp) { all.save(); all.setTransform(1, 0, 0, 1, 0, 0); all.drawImage(temp, 0, 0); all.restore(); }
    else paint(all, source);
  };
  for (const layer of holder.children) {
    if (layer.style.display === 'none') continue;
    const parts = layer.children;
    if (parts.length === 1) { blend(parts[0], layer); continue; }
    const group = ready(temp); // a layer with a stroke still being drawn
    for (const part of parts) { group.globalAlpha = alpha(part); group.globalCompositeOperation = part.style.mixBlendMode || 'source-over'; paint(group, part); }
    blend(temp, layer);
  }
  screen.fillStyle = screen.createPattern(checks, 'repeat'); screen.fillRect(left, top, w, h);
  screen.setTransform(1, 0, 0, 1, 0, 0);
  screen.drawImage(comp, 0, 0);
  screen.setTransform(d * s, 0, 0, d * s, d * x, d * y); screen.imageSmoothingEnabled = false;
  const mark = holder.nextElementSibling;
  if (mark.style.visibility !== 'hidden') paint(screen, mark);
  const box = document.getElementById('float');
  if (!box.hidden && !box.classList.contains('bare')) {
    const [L, T, Wd, Hd] = ['left', 'top', 'width', 'height'].map(p => parseFloat(box.style[p]));
    screen.save(); screen.translate(L + Wd / 2, T + Hd / 2); screen.rotate(parseFloat(box.style.transform.slice(7)) || 0);
    screen.drawImage(box.querySelector('canvas'), -Wd / 2, -Hd / 2, Wd, Hd); screen.restore();
  }
  screen.globalAlpha = alpha(live); paint(screen, live);
}
requestAnimationFrame(frame);
