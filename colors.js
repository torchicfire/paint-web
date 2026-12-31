// The color window: second color, swap, hex code, opacity and palette.
import { makeWindow } from './windows.js';
export function createColors(say) {
  const win = document.getElementById('colorWin'), open = document.getElementById('colorMore');
  makeWindow(win, open, true, say);
  // When it first floats, make it just tall enough for the whole first row of colors.
  const fit = () => {
    const first = document.querySelector('#swatches button');
    if (win.hidden || win.style.height || win.classList.contains('docked') || !first) return;
    win.style.height = Math.ceil(first.getBoundingClientRect().bottom - win.getBoundingClientRect().top) + 10 + 'px';
  };
  for (const el of [open, win.querySelector('.dock')]) el.addEventListener('click', fit);
  requestAnimationFrame(fit);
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
  for (const hex of ['#000000', '#404040', '#808080', '#ffffff', '#ff0000', '#ff8000', '#ffff00', '#80ff00',
    '#00ff00', '#00ffff', '#0080ff', '#0000ff', '#8000ff', '#ff00ff', '#ff0080', '#804000']) {
    const b = document.createElement('button');
    b.style.background = hex; b.setAttribute('aria-label', hex); b.onclick = () => set(hex);
    $('swatches').append(b);
  }
  set($('color').value);
  return { set, swap, alpha: () => $('alpha').value / 100 };
}
