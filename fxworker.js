// Works out effects off the main thread, so taps are never held up.
import { all } from './fx.js';
import { applyLut } from './fxgraph.js';
let kept; // the picture is sent once, then reused while sliders move
onmessage = ({ data: { name, lut, pixels, width, height, values, colors, extra } }) => {
  if (pixels) kept = pixels;
  const out = lut ? applyLut(kept, lut) : (all.Adjustments[name] || all.Effects[name] || all.Plugins[name])[1](kept, width, height, values, colors, extra);
  postMessage(out, [out.buffer]);
};
