// The rest of Paint.NET's adjustments and effects.
const hash = (x, y, k = 0) => { let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(k, 1442695041); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
const mix = (a, b, t) => a + (b - a) * t;
const noiseAt = (x, y, k) => {
  const X = Math.floor(x), Y = Math.floor(y), a = (x - X) ** 2 * (3 - 2 * (x - X)), b = (y - Y) ** 2 * (3 - 2 * (y - Y));
  return mix(mix(hash(X, Y, k), hash(X + 1, Y, k), a), mix(hash(X, Y + 1, k), hash(X + 1, Y + 1, k), a), b);
};
const fractal = (x, y, k, ridged) => { let sum = 0, amp = 0.5; for (let o = 0; o < 5; o++, x *= 2, y *= 2, amp /= 2) { const v = noiseAt(x, y, k + o); sum += amp * (ridged ? Math.abs(v * 2 - 1) : v); } return sum; };
export default function more({ each, light, blur, grid3, rect, path, ring, pie }) {
  const loop = (s, w, h, f) => { const o = new Uint8ClampedArray(s); for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i += 4) f(o, i, x, y); return o; };
  const at = (x, y, w, h) => (Math.max(0, Math.min(h - 1, Math.round(y))) * w + Math.max(0, Math.min(w - 1, Math.round(x)))) * 4;
  const warp = from => (s, w, h, v) => loop(s, w, h, (o, i, x, y) => {
    const [u, t] = from(x, y, v, w, h), j = at(u, t, w, h);
    for (let c = 0; c < 4; c++) o[i + c] = s[j + c];
  });
  const polar = f => warp((x, y, v, w, h) => {
    const dx = x - w / 2, dy = y - h / 2, [r, a] = f(Math.hypot(dx, dy), Math.atan2(dy, dx), v, Math.min(w, h) / 2);
    return [w / 2 + r * Math.cos(a), h / 2 + r * Math.sin(a)];
  });
  const smear = (n, from) => (s, w, h, v) => loop(s, w, h, (o, i, x, y) => {
    let r = 0, g = 0, b = 0, a = 0;
    for (let k = 0; k < n; k++) { const [u, t] = from(x, y, k / (n - 1) - 0.5, v, w, h, k), j = at(u, t, w, h), q = s[j + 3]; r += s[j] * q; g += s[j + 1] * q; b += s[j + 2] * q; a += q; }
    o[i] = r / a; o[i + 1] = g / a; o[i + 2] = b / a; o[i + 3] = a / n;
  });
  const area = (s, w, h, radius, f) => {
    const near = [];
    for (let y = -radius; y <= radius; y++) for (let x = -radius; x <= radius; x++) if (x * x + y * y <= radius * radius + 1) near.push([x, y]);
    const list = new Int32Array(near.length);
    return loop(s, w, h, (o, i, x, y) => { for (let n = 0; n < near.length; n++) list[n] = at(x + near[n][0], y + near[n][1], w, h); f(o, i, list); });
  };
  const disc = (s, w, h, radius, weigh) => area(s, w, h, radius, (o, i, list) => {
    let r = 0, g = 0, b = 0, t = 0;
    for (const j of list) { const q = weigh(s, j, i); r += s[j] * q; g += s[j + 1] * q; b += s[j + 2] * q; t += q; }
    if (t) { o[i] = r / t; o[i + 1] = g / t; o[i + 2] = b / t; }
  });
  const similar = limit => (s, j, i) => Math.abs(light(s[j], s[j + 1], s[j + 2]) - light(s[i], s[i + 1], s[i + 2])) <= limit ? 1 : 0;
  const rank = (s, w, h, radius, place) => { const box = new Uint8Array((2 * radius + 1) ** 2 + 4); return area(s, w, h, radius, (o, i, list) => {
    for (let c = 0; c < 3; c++) { for (let n = 0; n < list.length; n++) box[n] = s[list[n] + c]; const sorted = box.subarray(0, list.length).sort(); o[i + c] = sorted[Math.round((list.length - 1) * place)]; }
  }); };
  const rgb = hex => [1, 3, 5].map(n => parseInt(hex.slice(n, n + 2), 16));
  const render = value => (s, w, h, v, colors) => { const [a, b] = colors.map(rgb); return loop(s, w, h, (o, i, x, y) => { const t = Math.max(0, Math.min(1, value(x, y, v, w, h))); for (let c = 0; c < 3; c++) o[i + c] = mix(a[c], b[c], t); o[i + 3] = 255; }); };
  const escape = (x, y, cx, cy, max) => { let n = 0; while (n < max && x * x + y * y < 4) { [x, y] = [x * x - y * y + cx, 2 * x * y + cy]; n++; } return n / max; };
  const over = (s, under) => { const o = new Uint8ClampedArray(s.length); for (let i = 0; i < s.length; i += 4) { const a = s[i + 3] / 255, b = under[i + 3] / 255 * (1 - a), t = a + b || 1; for (let c = 0; c < 3; c++) o[i + c] = (s[i + c] * a + under[i + c] * b) / t; o[i + 3] = (a + b) * 255; } return o; };
  const D = Math.PI / 180;
  const adjust = {
    'Curves': [[['Shadows', -100, 100, 0], ['Midtones', -100, 100, 0], ['Highlights', -100, 100, 0]], each((r, g, b, v) => [r, g, b].map(x => x + [64, 128, 192].reduce((sum, p, n) => sum + v[n] * 0.6 * Math.exp(-(((x - p) / 48) ** 2)), 0)))],
    'Exposure': [[['Exposure', -100, 100, 0]], each((r, g, b, [e]) => [r, g, b].map(x => x * 2 ** (e / 50)))],
    'Highlights / Shadows': [[['Highlights', -100, 100, 0], ['Shadows', -100, 100, 0]], each((r, g, b, [hi, lo]) => { const l = light(r, g, b) / 255, add = hi * l * l + lo * (1 - l) * (1 - l); return [r + add, g + add, b + add]; })],
    'Invert Alpha': [[], s => loop(s, s.length / 4, 1, (o, i) => o[i + 3] = 255 - s[i + 3])],
    'Levels': [[['Input black', 0, 254, 0], ['Input white', 1, 255, 255], ['Gamma %', 10, 300, 100], ['Output black', 0, 255, 0], ['Output white', 0, 255, 255]], each((r, g, b, [lo, hi, gamma, from, to]) => [r, g, b].map(x => mix(from, to, Math.max(0, Math.min(1, (x - lo) / Math.max(1, hi - lo))) ** (100 / gamma))))],
    'Temperature / Tint': [[['Temperature', -100, 100, 0], ['Tint', -100, 100, 0]], each((r, g, b, [t, n]) => [r + t * 0.5 + n * 0.2, g - n * 0.4, b - t * 0.5 + n * 0.2])]
  };
  const effects = {
    'Artistic': {
      'Ink Sketch': [[['Ink outline', 0, 100, 50], ['Coloring', 0, 100, 50]], (s, w, h, [ink, tone]) => { const e = grid3(s, w, h, [-1, -1, -1, -1, 8, -1, -1, -1, -1]); return loop(s, w, h, (o, i) => { const line = 1 - Math.min(1, light(e[i], e[i + 1], e[i + 2]) * ink / 4000), l = light(s[i], s[i + 1], s[i + 2]); for (let c = 0; c < 3; c++) o[i + c] = mix(l, s[i + c], tone / 50) * line; }); }],
      'Oil Painting': [[['Brush size', 1, 6, 3], ['Coarseness', 3, 40, 12]], (s, w, h, [size, bins]) => area(s, w, h, size, (o, i, list) => {
        const sum = Array.from({ length: bins }, () => [0, 0, 0, 0]); let best = sum[0];
        for (const j of list) { const b = sum[Math.min(bins - 1, light(s[j], s[j + 1], s[j + 2]) * bins / 256 | 0)]; b[0] += s[j]; b[1] += s[j + 1]; b[2] += s[j + 2]; if (++b[3] > best[3]) best = b; }
        for (let c = 0; c < 3; c++) o[i + c] = best[c] / best[3];
      })],
      'Pencil Sketch': [[['Tip size', 1, 20, 4]], (s, w, h, v) => { const soft = blur(s, w, h, v); return each((r, g, b) => [r, g, b])(loop(s, w, h, (o, i) => { const dark = light(soft[i], soft[i + 1], soft[i + 2]), l = light(s[i], s[i + 1], s[i + 2]); o[i] = o[i + 1] = o[i + 2] = 255 * Math.min(1, (l + 1) / (dark + 1)) ** 4; }), w, h, []); }]
    },
    'Blurs': {
      'Bokeh': [[['Radius', 2, 10, 5]], (s, w, h, [r]) => disc(s, w, h, r, (p, j) => 1 + (light(p[j], p[j + 1], p[j + 2]) / 64) ** 4)],
      'Fragment': [[['Fragments', 2, 10, 4], ['Distance', 1, 60, 10]], (s, w, h, v) => smear(v[0], (x, y, t, v, w, h, k) => [x + v[1] * Math.cos(k / v[0] * 360 * D), y + v[1] * Math.sin(k / v[0] * 360 * D)])(s, w, h, v)],
      'Motion Blur': [[['Angle', -180, 180, 0], ['Distance', 1, 100, 20]], smear(16, (x, y, t, [a, d]) => [x + t * d * Math.cos(a * D), y - t * d * Math.sin(a * D)])],
      'Radial Blur': [[['Angle', 1, 45, 8]], smear(16, (x, y, t, [a], w, h) => { const c = Math.cos(t * a * D), n = Math.sin(t * a * D), dx = x - w / 2, dy = y - h / 2; return [w / 2 + dx * c - dy * n, h / 2 + dx * n + dy * c]; })],
      'Sketch Blur': [[['Radius', 1, 6, 3]], (s, w, h, [r]) => rank(disc(s, w, h, r, similar(60)), w, h, 1, 0.3)],
      'Surface Blur': [[['Radius', 1, 8, 4], ['Threshold', 1, 100, 25]], (s, w, h, [r, t]) => disc(s, w, h, r, similar(t))],
      'Unfocus': [[['Radius', 1, 10, 4]], (s, w, h, [r]) => disc(s, w, h, r, () => 1)],
      'Zoom Blur': [[['Amount', 1, 100, 20]], smear(16, (x, y, t, [a], w, h) => [w / 2 + (x - w / 2) * (1 + t * a / 200), h / 2 + (y - h / 2) * (1 + t * a / 200)])]
    },
    'Distort': {
      'Bulge': [[['Amount', -100, 100, 45]], polar((r, a, [n], R) => [r < R ? r * (1 - n / 100 * (1 - r / R) ** 2) : r, a])],
      'Crystalize': [[['Cell size', 4, 60, 12]], warp((x, y, [n]) => {
        let best = 1e9, seed; const X = x / n | 0, Y = y / n | 0;
        for (let j = Y - 1; j <= Y + 1; j++) for (let i = X - 1; i <= X + 1; i++) { const u = (i + hash(i, j)) * n, t = (j + hash(i, j, 1)) * n, d = (u - x) ** 2 + (t - y) ** 2; if (d < best) { best = d; seed = [u, t]; } }
        return seed;
      })],
      'Dents': [[['Scale', 5, 100, 25], ['Strength', 1, 50, 10]], warp((x, y, [k, p]) => [x + (noiseAt(x / k, y / k, 1) - 0.5) * p * 2, y + (noiseAt(x / k, y / k, 2) - 0.5) * p * 2])],
      'Frosted Glass': [[['Amount', 1, 30, 5]], warp((x, y, [n]) => [x + (hash(x, y, 1) - 0.5) * 2 * n, y + (hash(x, y, 2) - 0.5) * 2 * n])],
      'Morphology': [[['Thin − / Thicken +', -5, 5, 2]], (s, w, h, [n]) => n ? rank(s, w, h, Math.abs(n), n > 0 ? 0 : 1) : new Uint8ClampedArray(s)],
      'Polar Inversion': [[['Amount', -200, 200, 100]], polar((r, a, [n], R) => [mix(r, R * R / Math.max(1, r), n / 100), a])],
      'Tile Reflection': [[['Tile size', 8, 200, 40], ['Curve', -100, 100, 40]], warp((x, y, [n, k]) => [x + k / 200 * n * Math.sin(x / n * 2 * Math.PI), y + k / 200 * n * Math.sin(y / n * 2 * Math.PI)])],
      'Twist': [[['Amount', -200, 200, 50]], polar((r, a, [n], R) => [r, a + (r < R ? n / 100 * Math.PI * (1 - r / R) ** 2 : 0)])]
    },
    'Noise': {
      'Median': [[['Radius', 1, 5, 2], ['Percentile', 0, 100, 50]], (s, w, h, [r, p]) => rank(s, w, h, r, p / 100)],
      'Reduce Noise': [[['Radius', 1, 6, 3], ['Strength', 1, 100, 30]], (s, w, h, [r, k]) => disc(s, w, h, r, similar(k / 2))]
    },
    'Object': {
      'Drop Shadow': [[['Right', -50, 50, 8], ['Down', -50, 50, 8], ['Softness', 0, 20, 4], ['Opacity', 0, 100, 60]], (s, w, h, [dx, dy, soft, a]) => {
        let shade = loop(s, w, h, (o, i, x, y) => { const u = x - dx, t = y - dy; o[i] = o[i + 1] = o[i + 2] = 0; o[i + 3] = u < 0 || t < 0 || u >= w || t >= h ? 0 : s[(t * w + u) * 4 + 3] * a / 100; });
        if (soft) shade = blur(shade, w, h, [soft]);
        return over(s, shade);
      }]
    },
    'Photo': {
      'Glow': [[['Radius', 1, 20, 6], ['Brightness', 0, 100, 60]], (s, w, h, [r, k]) => { const g = blur(s, w, h, [r]); return loop(s, w, h, (o, i) => { for (let c = 0; c < 3; c++) o[i + c] = 255 - (255 - s[i + c]) * (255 - g[i + c] * k / 100) / 255; }); }],
      'Red Eye Removal': [[['Strength', 0, 100, 80]], each((r, g, b, [k]) => [r > 1.6 * Math.max(g, b) ? mix(r, (g + b) / 2, k / 100) : r, g, b])],
      'Soften Portrait': [[['Softness', 1, 10, 4], ['Warmth', 0, 40, 10]], (s, w, h, [r, warm]) => { const g = blur(s, w, h, [r]); return loop(s, w, h, (o, i) => { for (let c = 0; c < 3; c++) o[i + c] = mix(s[i + c], g[i + c], 0.6) + [warm, warm / 3, -warm / 2][c] / 2; }); }],
      'Straighten': [[['Angle', -45, 45, 0]], polar((r, a, [n]) => [r, a - n * D])]
    },
    'Render': {
      'Clouds': [[['Scale', 10, 500, 120], ['Pattern', 0, 100, 1]], render((x, y, [n, k]) => (fractal(x / n, y / n, k * 9) - 0.2) * 1.7)],
      'Julia Fractal': [[['Zoom', 5, 100, 10], ['Shape', 0, 360, 140]], render((x, y, [z, a], w, h) => { const m = Math.min(w, h) * z / 30; return escape((x - w / 2) / m, (y - h / 2) / m, 0.7885 * Math.cos(a * D), 0.7885 * Math.sin(a * D), 80) ** 0.5; })],
      'Mandelbrot Fractal': [[['Zoom', 10, 500, 10], ['Detail', 20, 300, 80]], render((x, y, [z, max], w, h) => { const m = Math.min(w, h) * z / 25, u = (x - w / 2) / m - (z > 10 ? 0.745 : 0.6), t = (y - h / 2) / m + (z > 10 ? 0.11 : 0), n = escape(0, 0, u, t, max); return n === 1 ? 0 : n ** 0.5; })],
      'Turbulence': [[['Scale', 10, 500, 100], ['Pattern', 0, 100, 1]], render((x, y, [n, k]) => fractal(x / n, y / n, k * 9, true) * 2)]
    },
    'Stylize': {
      'Outline': [[['Thickness', 1, 5, 2], ['Intensity', 1, 100, 50]], (s, w, h, [r, k]) => { const lo = rank(s, w, h, r, 0), hi = rank(s, w, h, r, 1); return loop(s, w, h, (o, i) => { for (let c = 0; c < 3; c++) o[i + c] = 255 - (hi[i + c] - lo[i + c]) * k / 25; }); }],
      'Relief': [[['Angle', -180, 180, 45]], (s, w, h, [a]) => grid3(s, w, h, [225, 270, 315, 180, null, 0, 135, 90, 45].map(d => d === null ? 1 : Math.cos((d - a) * D)))]
    }
  };
  // Simple icons, one per new feature.
  const line = (d, color = '#2f7ed8') => path(d, 'none', `stroke="${color}" stroke-width="2" stroke-linecap="round"`);
  const dot = (x, y, r = 2, color = '#2f7ed8') => ring(x, y, r, color, '');
  const box = rect(3, 3, 18, 18, 'none', 'stroke="#888"');
  const icons = {
    'Curves': box + line('M3 21C12 21 12 3 21 3'),
    'Exposure': rect(3, 3, 18, 18, '#222') + path('M3 21L21 3v18z', '#eee') + line('M5 8h6M8 5v6M13 17h6', '#f5a623'),
    'Highlights / Shadows': ring(12, 12, 10, '#444') + path('M12 2a10 10 0 0 1 0 20z', '#ffd54a'),
    'Invert Alpha': box + rect(3, 3, 9, 9, '#999') + rect(12, 12, 9, 9, '#999'),
    'Levels': line('M3 20v-4M7 20v-9M11 20V5M15 20v-8M19 20v-5', '#777'),
    'Temperature / Tint': rect(9, 2, 6, 15, '#2f7ed8') + rect(9, 2, 6, 7, '#e53935') + dot(12, 18, 5, '#e53935'),
    'Ink Sketch': path('M4 20l3-7L17 3l4 4-10 10z', '#222') + line('M3 22h16', '#222'),
    'Oil Painting': path('M14 3l7 7-7 4-4-4z', '#b5651d') + path('M10 10l4 4c-3 8-8 7-11 7 3-3 1-9 7-11z', '#8e4fc4'),
    'Pencil Sketch': path('M4 20l1-5L16 4l4 4L9 19z', '#ddd', 'stroke="#555"'),
    'Bokeh': dot(8, 9, 6, '#f5a623') + dot(16, 14, 6, '#4fc3f7') + dot(9, 18, 3, '#e573b5'),
    'Fragment': box + rect(5, 5, 10, 10, 'none', 'stroke="#2f7ed8"') + rect(9, 9, 10, 10, 'none', 'stroke="#8e4fc4"'),
    'Motion Blur': line('M3 7h11M2 12h9M3 17h11') + dot(17, 12, 5),
    'Radial Blur': line('M12 3a9 9 0 0 1 9 9M12 21a9 9 0 0 1-9-9M12 7a5 5 0 0 1 5 5M12 17a5 5 0 0 1-5-5'),
    'Sketch Blur': line('M3 8q5-6 9 0t9 0M3 14q5-6 9 0t9 0M3 20q5-6 9 0t9 0', '#777'),
    'Surface Blur': rect(3, 3, 9, 18, '#9cc4ee') + rect(12, 3, 9, 18, '#1d4f86'),
    'Unfocus': ring(12, 12, 10, '#2f7ed833', '') + ring(12, 12, 7, '#2f7ed855', '') + dot(12, 12, 4),
    'Zoom Blur': line('M3 3l5 5M21 3l-5 5M3 21l5-5M21 21l-5-5') + dot(12, 12, 3),
    'Bulge': ring(12, 12, 10, 'none') + line('M12 2q9 10 0 20M12 2q-9 10 0 20M2 12h20'),
    'Crystalize': path('M3 3h9l-3 8-6 2z', '#4fc3f7') + path('M12 3h9v10l-7 1-5-3z', '#2f7ed8') + path('M3 13l6-2 5 3-2 7H3z', '#8e4fc4') + path('M14 14l7-1v8h-9z', '#9cc4ee'),
    'Dents': box + line('M3 9q5 5 9 0t9 0M3 16q4-4 8 0t10 0'),
    'Frosted Glass': rect(3, 3, 18, 18, '#cfe8f7') + [7, 12, 17].map(x => dot(x, x, 1.5) + dot(x, 24 - x, 1.5) + dot(x, 5, 1, '#fff')).join(''),
    'Morphology': line('M4 12h6', '#222') + path('M14 6h7v12h-7z', '#222'),
    'Polar Inversion': ring(12, 12, 10, '#222') + ring(12, 12, 4, '#fff'),
    'Tile Reflection': [3, 13].map(x => [3, 13].map(y => rect(x, y, 8, 8, (x + y) % 20 ? '#2f7ed8' : '#9cc4ee')).join('')).join(''),
    'Twist': line('M12 12a2 2 0 0 1 4 0 4 4 0 0 1-8 0 6 6 0 0 1 12 0 8 8 0 0 1-16 0'),
    'Median': box + dot(7, 8) + dot(17, 16) + line('M5 12h14', '#777'),
    'Reduce Noise': dot(5, 6, 1) + dot(7, 17, 1.5) + dot(6, 11, 1) + path('M11 3h10v18H11z', '#9cc4ee'),
    'Drop Shadow': rect(8, 8, 13, 13, '#777') + rect(3, 3, 13, 13, '#4fc3f7'),
    'Glow': ring(12, 12, 11, '#ffd54a44', '') + ring(12, 12, 8, '#ffd54a99', '') + dot(12, 12, 5, '#ffd54a'),
    'Red Eye Removal': path('M2 12q10-12 20 0-10 12-20 0z', '#fff', 'stroke="#555"') + dot(12, 12, 5, '#e53935') + dot(12, 12, 2, '#111'),
    'Soften Portrait': ring(12, 8, 5, '#f2c6a0', '') + path('M3 22c0-11 18-11 18 0z', '#e573b5'),
    'Straighten': line('M3 17L21 9', '#777') + line('M3 13h18'),
    'Clouds': path('M6 19a5 5 0 0 1 1-10 6 6 0 0 1 11 2 4 4 0 0 1 0 8z', '#9cc4ee'),
    'Julia Fractal': pie(['#8e4fc4', '#fff', '#2f7ed8', '#fff', '#8e4fc4', '#fff', '#2f7ed8', '#fff']),
    'Mandelbrot Fractal': ring(15, 12, 7, '#222', '') + dot(6, 12, 4, '#222') + dot(13, 4, 2, '#222') + dot(13, 20, 2, '#222'),
    'Turbulence': line('M3 6l4 5 3-7 4 9 3-5 4 3M3 17l4-3 4 6 4-7 6 6', '#8e4fc4'),
    'Outline': path('M12 3l9 17H3z', 'none', 'stroke="#222" stroke-width="3"'),
    'Relief': rect(3, 3, 18, 18, '#999') + line('M5 19V5h14', '#eee') + line('M19 6v13H6', '#444')
  };
  return { adjust, effects, icons };
}
