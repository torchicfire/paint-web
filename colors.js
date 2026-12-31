// The colour window: second colour, swap, hex code, opacity and palette.
export function createColors() {
  const $ = id => document.getElementById(id);
  const set = hex => { $('color').value = hex; $('hex').value = hex; };
  const swap = () => { const a = $('color').value; set($('color2').value); $('color2').value = a; };
  $('color').oninput = () => set($('color').value);
  $('hex').onchange = () => {
    const found = $('hex').value.trim().match(/^#?([0-9a-f]{6})$/i);
    set(found ? '#' + found[1].toLowerCase() : $('color').value);
  };
  $('hex').onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') $('hex').blur(); };
  $('swap').onclick = swap;
  $('colorMore').onclick = () => { if (!$('editWin').classList.contains('docked')) $('editWin').hidden = true; $('colorWin').hidden = !$('colorWin').hidden; };
  for (const hex of ['#000000', '#404040', '#808080', '#ffffff', '#ff0000', '#ff8000', '#ffff00', '#80ff00',
    '#00ff00', '#00ffff', '#0080ff', '#0000ff', '#8000ff', '#ff00ff', '#ff0080', '#804000']) {
    const b = document.createElement('button');
    b.style.background = hex; b.setAttribute('aria-label', hex); b.onclick = () => set(hex);
    $('swatches').append(b);
  }
  set($('color').value);
  return { set, swap, alpha: () => $('alpha').value / 100 };
}
