// The Layers window.
export function createLayersPanel(editor, say) {
  const $ = id => document.getElementById(id);
  const full = ok => { if (!ok) say('No room for more layers at this picture size'); };
  $('layerAdd').onclick = () => full(editor.addLayer());
  $('layerCopy').onclick = () => full(editor.duplicate());
  $('layerDelete').onclick = () => editor.remove();
  $('layerUp').onclick = () => editor.move(1);
  $('layerDown').onclick = () => editor.move(-1);
  $('layerMerge').onclick = () => editor.merge();
  $('layerName').onclick = () => {
    const name = prompt('Layer name', editor.layers[editor.active].name);
    if (name) editor.set({ name });
  };
  $('opacity').oninput = e => editor.set({ opacity: e.target.value / 100 }, true);
  $('opacity').onchange = e => editor.set({ opacity: e.target.value / 100 });
  $('mode').onchange = e => editor.set({ mode: e.target.value });
  return function refresh() {
    $('layerList').replaceChildren(...editor.layers.map((layer, i) => {
      const row = document.createElement('div'), pick = document.createElement('button'), eye = document.createElement('input');
      const thumb = document.createElement('canvas'), label = document.createElement('span');
      thumb.width = 48; thumb.height = Math.max(1, Math.round(48 * layer.canvas.height / layer.canvas.width));
      thumb.getContext('2d').drawImage(layer.canvas, 0, 0, thumb.width, thumb.height);
      label.textContent = layer.name; pick.append(thumb, label);
      pick.onclick = () => editor.select(i);
      eye.type = 'checkbox'; eye.checked = layer.visible; eye.setAttribute('aria-label', 'Show layer');
      eye.onchange = () => { editor.select(i); editor.set({ visible: eye.checked }); };
      row.className = i === editor.active ? 'row on' : 'row'; row.append(pick, eye);
      return row;
    }).reverse());
    const layer = editor.layers[editor.active];
    $('opacity').value = Math.round(layer.opacity * 100); $('mode').value = layer.mode;
  };
}
