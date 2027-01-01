// Works out effects off the main thread, so taps are never held up.
import { all } from './fx.js';
onmessage = ({ data: { name, pixels, width, height, values, colors } }) => {
  const out = (all.Adjustments[name] || all.Effects[name])[1](pixels, width, height, values, colors);
  postMessage(out, [out.buffer]);
};
