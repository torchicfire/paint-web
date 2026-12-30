// Drawing only. No file access and no input events in here.
export function createEditor(base, live) {
  const b = base.getContext('2d'), l = live.getContext('2d');
  let last = null;
  const clear = ctx => ctx.clearRect(0, 0, base.width, base.height);
  function segment(from, to, color, size) {
    l.strokeStyle = color; l.lineCap = 'round';
    l.lineWidth = Math.max(1, size * to.pressure);
    l.beginPath(); l.moveTo(from.x, from.y); l.lineTo(to.x + 0.01, to.y); l.stroke();
  }
  return {
    add(p, color, size) { segment(last || p, p, color, size); last = p; },
    end() { b.drawImage(live, 0, 0); clear(l); last = null; },
    cancel() { clear(l); last = null; },
    clear() { clear(b); this.cancel(); }
  };
}
