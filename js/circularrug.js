/** Compact cyclic ordering by exact position azimuth; direction from displacement.
 * Image coordinates: +x right, +y down, north=0°, clockwise.
 */
const mod = (a, n) => ((a % n) + n) % n;
const DIRECTION_NAMES = ['Norte', 'Leste', 'Sul', 'Oeste', 'Indefinida'];
const RUG_HEIGHT = 760;
function angleNorth(dx, dy) { return mod(Math.atan2(dx, -dy) * 180 / Math.PI, 360) }
function deformableData(D, deciles) {
  const { N, T, x, y, speed, cx, cy } = D, M = N * T;
  const azimuth = new Float64Array(M), radius = new Float64Array(M), heading = new Float64Array(M), direction = new Uint8Array(M), directionStatus = new Uint8Array(M), order = new Uint8Array(M), inverse = new Uint8Array(M), diameter = new Float64Array(T), farthest = new Uint8Array(T), rms = new Float64Array(T), meanSpeed = new Float64Array(T), level = new Uint8Array(M), contrast = new Uint8Array(M);
  let maxDiameter = 0, minDiameter = Infinity;
  const breaks = [D.vmin, ...deciles, D.vmax], ids = Array.from({ length: N }, (_, i) => i);
  for (let t = 0; t < T; t++) {
    const base = t * N; let maxRadius = 0, dist2 = 0, v = 0;
    for (let i = 0; i < N; i++) {
      const a = base + i, dx = x[a] - cx[t], dy = y[a] - cy[t];
      radius[a] = Math.hypot(dx, dy); azimuth[a] = radius[a] === 0 ? 0 : angleNorth(dx, dy); dist2 += radius[a] ** 2; v += speed[a];
      if (t === T - 1 || (x[a + N] === x[a] && y[a + N] === y[a])) { heading[a] = NaN; direction[a] = 4; directionStatus[a] = 3 }
      else { heading[a] = angleNorth(x[a + N] - x[a], y[a + N] - y[a]); direction[a] = Math.floor(mod(heading[a] + 45, 360) / 90) }
      level[a] = Math.round(255 * Math.max(0, Math.min(1, D.vmax === D.vmin ? 0 : (speed[a] - D.vmin) / (D.vmax - D.vmin))));
      const b = speedBin(speed[a], deciles), range = breaks[b + 1] - breaks[b], fraction = range ? Math.max(0, Math.min(1, (speed[a] - breaks[b]) / range)) : 0;
      contrast[a] = Math.round((b + fraction) * 25.5);
      if (radius[a] > maxRadius) { maxRadius = radius[a]; farthest[t] = i }
    }
    rms[t] = Math.sqrt(dist2 / N); meanSpeed[t] = v / N;
    ids.sort((a, b) => azimuth[base + a] - azimuth[base + b] || a - b); order.set(ids, base);
    for (let r = 0; r < N; r++)inverse[base + ids[r]] = r;
    diameter[t] = 2 * maxRadius; maxDiameter = Math.max(maxDiameter, diameter[t]); minDiameter = Math.min(minDiameter, diameter[t]);
  }
  // Retain the last observed displacement direction; only leading nulls need
  // a nearest following valid heading; an entirely stationary trajectory stays undefined.
  for (let i = 0; i < N; i++) {
    let last = -1, first = -1;
    for (let t = 0; t < T; t++) { const p = t * N + i; if (directionStatus[p] === 0) { if (first < 0) first = p; last = p } else if (last >= 0) { heading[p] = heading[last]; direction[p] = direction[last]; directionStatus[p] = 1 } }
    if (first >= 0) for (let p = i; p < first; p += N) { heading[p] = heading[first]; direction[p] = direction[first]; directionStatus[p] = 2 }
  }
  return { azimuth, radius, heading, direction, directionStatus, order, inverse, diameter, farthest, rms, meanSpeed, level, contrast, maxDiameter, minDiameter };
}
function labRGB(L, C, h) {
  const theta = h * Math.PI / 180, fy = (L + 16) / 116, fx = fy + C * Math.cos(theta) / 500, fz = fy - C * Math.sin(theta) / 200;
  const f = z => z > 6 / 29 ? z ** 3 : 3 * (6 / 29) ** 2 * (z - 4 / 29);
  const X = f(fx) * .95047, Y = f(fy), Z = f(fz) * 1.08883;
  return [3.2404542 * X - 1.5371385 * Y - .4985314 * Z, -.969266 * X + 1.8760108 * Y + .041556 * Z, .0556434 * X - .2040259 * Y + 1.0572252 * Z];
}
function bivariateLUT() {
  const data = new Uint8Array(5 * 256 * 3), hues = [255, 145, 52, 315, 0];
  for (let g = 0; g < 5; g++)for (let i = 0; i < 256; i++) {
    const L = 24 + 60 * i / 255; let lo = 0, hi = g === 4 ? 0 : 55; for (let k = 0; k < 16; k++) { let c = (lo + hi) / 2, rgb = labRGB(L, c, hues[g]); if (rgb.every(v => v >= 0 && v <= 1)) lo = c; else hi = c }
    const rgb = labRGB(L, lo, hues[g]).map(x => { x = Math.max(0, Math.min(1, x)); return Math.round(255 * (x <= .0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - .055)) }); data.set(rgb, (g * 256 + i) * 3)
  }
  return data;
}
function frameOrder(A, D, t, wrap, rank) { return A.order[t * D.N + mod(rank + wrap, D.N)] }
function displayedRank(A, D, t, id, wrap) { return mod(A.inverse[t * D.N + id] - wrap, D.N) }
function cutAzimuth(A, D, t, wrap) {
  // Physical ray in the angular gap between last and first fish in the displayed order.
  const a = A.azimuth[t * D.N + frameOrder(A, D, t, wrap, D.N - 1)], b = A.azimuth[t * D.N + frameOrder(A, D, t, wrap, 0)];
  return mod(a + mod(b - a, 360) / 2, 360);
}
function columnGeometry(A, t, variable, H = RUG_HEIGHT) {
  const height = variable ? Math.round(H * (A.maxDiameter ? A.diameter[t] / A.maxDiameter : 0)) : H;
  return { height, top: Math.floor((H - height) / 2) };
}
function proposalPixels(D, A, lut, wrap, variable, contrast, H = RUG_HEIGHT) {
  const { T, N } = D, rgba = new Uint8ClampedArray(T * H * 4), words = new Uint32Array(rgba.buffer), palette = new Uint32Array(5 * 256);
  for (let q = 0; q < palette.length; q++) { const k = q * 3; palette[q] = (255 << 24) | (lut[k + 2] << 16) | (lut[k + 1] << 8) | lut[k] }
  words.fill(0xffffffff);
  const levels = contrast ? A.contrast : A.level;
  for (let t = 0; t < T; t++) {
    const { height, top } = columnGeometry(A, t, variable, H);
    for (let y = 0; y < height; y++) { const rank = Math.min(N - 1, Math.floor(y * N / height)), i = frameOrder(A, D, t, wrap, rank), p = t * N + i; words[(top + y) * T + t] = palette[A.direction[p] * 256 + levels[p]] }
  }
  return rgba;
}
