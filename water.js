/* water.js: a real sea surface. A wind-sea spectrum (JONSWAP, about 6.5 m/s over 20 km) and a longer swell are turned into
   moving water with Fourier transforms, in three sizes of square tile. Each tile is worked out once, as 64 moments of a
   loop, in a background worker, and then only played back. */
(function () {
'use strict';
function bake() {
  const N = 128, F = 64, G = 9.81, TAU = Math.PI * 2;
  const TILES = [{ L: 97, T: 20, a: 0, b: 1.1, disp: 1 }, { L: 23, T: 9, a: 1.1, b: 5.2, disp: 1 }, { L: 5.3, T: 4.6, a: 5.2, b: 62 }];
  let seed = 20261224; const rnd = () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const gauss = () => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(TAU * rnd());
  /* energy of waves of wavenumber k running in direction th (0 is downwind) */
  const wind = 0.75, U = 6.5, fetch = 20000, wp = 22 * Math.pow(G * G / (U * fetch), 1 / 3), al = 0.076 * Math.pow(U * U / (fetch * G), 0.22);
  const energy = (k, th) => {
    const w = Math.sqrt(G * k), s = w <= wp ? 0.07 : 0.09, r = Math.exp(-((w - wp) ** 2) / (2 * s * s * wp * wp));
    const J = al * G * G / w ** 5 * Math.exp(-1.25 * (wp / w) ** 4) * 3.3 ** r, c = Math.max(0, Math.cos(th / 2)), sp = w < wp ? 9 : 9 * (w / wp) ** -1.4 + 1.2;
    let D = Math.pow(c, 2 * sp) * (0.36 * Math.sqrt(sp) + 0.09);
    let e = J * D; const sw = 1.05, ds = Math.max(0, Math.cos((th + 0.5) / 2)); e += 0.020 * Math.exp(-((w - sw) ** 2) / 0.012) * Math.pow(ds, 60) * 2.2;
    return e * (0.5 * Math.sqrt(G / k)) / k;                     // from per-frequency to per-area of wavenumber
  };
  /* one-dimensional FFT along rows or columns, in place */
  const cosT = new Float64Array(N / 2), sinT = new Float64Array(N / 2), rev = new Uint8Array(N); for (let i = 0; i < N / 2; i++) { cosT[i] = Math.cos(TAU * i / N); sinT[i] = Math.sin(TAU * i / N); }
  for (let i = 0; i < N; i++) { let r = 0; for (let b = 0; b < 7; b++) if (i >> b & 1) r |= 64 >> b; rev[i] = r; }
  const br = new Float64Array(N), bi = new Float64Array(N);
  function line(re, im, o, st) {
    for (let i = 0; i < N; i++) { const j = o + rev[i] * st; br[i] = re[j]; bi[i] = im[j]; }
    for (let h = 1; h < N; h <<= 1) { const q = N / (h << 1); for (let i = 0; i < N; i += h << 1) for (let j = 0, t = 0; j < h; j++, t += q) { const a = i + j, b = a + h, c = cosT[t], s = sinT[t], x = br[b] * c - bi[b] * s, y = br[b] * s + bi[b] * c; br[b] = br[a] - x; bi[b] = bi[a] - y; br[a] += x; bi[a] += y; } }
    for (let i = 0; i < N; i++) { const j = o + i * st; re[j] = br[i]; im[j] = bi[i]; }
  }
  const fft = (re, im) => { for (let y = 0; y < N; y++) line(re, im, y * N, 1); for (let x = 0; x < N; x++) line(re, im, x, N); };
  const f32 = new Float32Array(1), u32 = new Uint32Array(f32.buffer);
  const half = v => { f32[0] = v; const x = u32[0], s = x >>> 16 & 0x8000, e = (x >>> 23 & 255) - 112, m = x & 0x7fffff; return e <= 0 ? (e < -10 ? s : s | (m | 0x800000) >> 14 - e) : e >= 31 ? s | 0x7bff : s | e << 10 | m >> 13; };
  const out = [], n2 = N * N; let swell = null;
  for (const t of TILES) {
    const dk = TAU / t.L, h0r = new Float64Array(n2), h0i = new Float64Array(n2), om = new Float64Array(n2), KX = new Float64Array(n2), KY = new Float64Array(n2), w0 = TAU / t.T;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const q = j * N + i, kx = (i < N / 2 ? i : i - N) * dk, ky = (j < N / 2 ? j : j - N) * dk, k = Math.hypot(kx, ky); KX[q] = kx; KY[q] = ky; const g1 = gauss(), g2 = gauss();
      if (k < 1e-6 || k < t.a || k >= t.b || i === N / 2 || j === N / 2) continue;
      const a = Math.sqrt(energy(k, Math.atan2(kx, ky) - wind) * dk * dk / 2) ; h0r[q] = g1 * a; h0i[q] = g2 * a; om[q] = Math.max(1, Math.round(Math.sqrt(G * k + 7.4e-5 * k * k * k) / w0)) * w0;
    }
    const slope = new Uint16Array(n2 * 4 * F), disp = t.disp ? new Uint16Array(n2 * 4 * F) : null, H = t.L > 50 ? new Float32Array(n2 * F) : null;
    const A = [0, 1, 2, 3, 4, 5].map(() => new Float64Array(n2)), LAM = 0.9;
    for (let f = 0; f < F; f++) {
      const tm = f / F * t.T, [sr, si, dr, di, hr, hi] = A;
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
        const q = j * N + i, m = (N - j) % N * N + (N - i) % N, c = Math.cos(om[q] * tm), s = Math.sin(om[q] * tm), c2 = Math.cos(om[m] * tm), s2 = Math.sin(om[m] * tm);
        /* h(k) = h0(k) e^{-iwt} + conj(h0(-k)) e^{+iwt}: waves run along +k */
        const a = h0r[q] * c + h0i[q] * s + h0r[m] * c2 + h0i[m] * s2, b = h0i[q] * c - h0r[q] * s - h0i[m] * c2 + h0r[m] * s2, x = KX[q], y = KY[q], k = Math.hypot(x, y) || 1;
        sr[q] = -b * x - a * y; si[q] = a * x - b * y;             // slope east + i * slope north
        if (disp) { dr[q] = b * x / k + a * y / k; di[q] = -a * x / k + b * y / k; hr[q] = a; hi[q] = b; }
      }
      fft(sr, si); if (disp) { fft(dr, di); fft(hr, hi); }
      const o = f * n2 * 4;
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
        const q = j * N + i, p = o + q * 4, sx = sr[q], sy = si[q]; let fold = 0;
        if (disp) { const e = t.L / N * 2, r = j * N + (i + 1) % N, l = j * N + (i + N - 1) % N, u = (j + 1) % N * N + i, d = (j + N - 1) % N * N + i, xx = 1 - LAM * (dr[r] - dr[l]) / e, yy = 1 - LAM * (di[u] - di[d]) / e, xy = LAM * (dr[u] - dr[d]) / e; fold = 1 - (xx * yy - xy * xy); disp[p] = half(-LAM * dr[q]); disp[p + 1] = half(-LAM * di[q]); disp[p + 2] = half(hr[q]); disp[p + 3] = 0; if (H) H[f * n2 + q] = hr[q]; }
        slope[p] = half(sx); slope[p + 1] = half(sy); slope[p + 2] = half(sx * sx + sy * sy); slope[p + 3] = half(fold);
      }
    }
    out.push({ L: t.L, T: t.T, slope, disp }); if (H) swell = H;
  }
  return { N, F, tiles: out, swell };
}
/* bake in a worker if the browser allows it, on the page if not */
function get() {
  if (get.p) return get.p;
  return (get.p = new Promise(done => {
    const here = () => setTimeout(() => done(bake()), 20);
    try {
      const src = `const bake=${bake.toString()};const r=bake();postMessage(r,[r.swell.buffer,...r.tiles.flatMap(t=>[t.slope.buffer,...(t.disp?[t.disp.buffer]:[])])]);`;
      const url = URL.createObjectURL(new Blob([src], { type: 'text/javascript' })), w = new Worker(url); let ok = false;
      w.onmessage = e => { ok = true; done(e.data); w.terminate(); URL.revokeObjectURL(url); }; w.onerror = () => { if (!ok) { ok = true; here(); } };
    } catch (e) { here(); }
  }));
}
/* height of the biggest waves at a spot, for floating things: x, y in metres, t in seconds */
function heightAt(W, x, y, t) {
  const { N, F, swell: H } = W, L = W.tiles[0].L, f = (t / W.tiles[0].T % 1 + 1) % 1 * F, f0 = Math.floor(f) % F, f1 = (f0 + 1) % F, ft = f - Math.floor(f);
  const u = (x / L % 1 + 1) % 1 * N, v = (y / L % 1 + 1) % 1 * N, i = Math.floor(u) % N, j = Math.floor(v) % N, a = u - Math.floor(u), b = v - Math.floor(v), i1 = (i + 1) % N, j1 = (j + 1) % N;
  const s = o => (H[o + j * N + i] * (1 - a) + H[o + j * N + i1] * a) * (1 - b) + (H[o + j1 * N + i] * (1 - a) + H[o + j1 * N + i1] * a) * b;
  return s(f0 * N * N) * (1 - ft) + s(f1 * N * N) * ft;
}
/* how far the drawn sea has moved from flat at a spot, as [east, north, up], blurred the way the picture blurs it further off: each level of lod is twice as coarse.
   n: which tile. u, v: where, in tiles. f: which moment, 0 to F. It gives what the water shader reads from the same tile, so things can sit in the water that's drawn */
let halves = null; const slices = new Map();
function unhalf() { halves = new Float32Array(65536); for (let i = 0; i < 65536; i++) { const e = i >> 10 & 31, m = i & 1023; halves[i] = (i & 0x8000 ? -1 : 1) * (e ? 2 ** (e - 15) * (1 + m / 1024) : m * 2 ** -24); } }
function levels(W, n, k) {
  const id = n * 64 + k; let L = slices.get(id); if (L) return L; if (!halves) unhalf(); if (slices.size > 11) slices.delete(slices.keys().next().value);
  let N = W.N, a = new Float32Array(N * N * 3); const src = W.tiles[n].disp, o = k * N * N * 4; for (let i = 0; i < N * N; i++) for (let c = 0; c < 3; c++) a[i * 3 + c] = halves[src[o + i * 4 + c]];
  L = [a]; while (N > 1) { const H = N >> 1, b = new Float32Array(H * H * 3); for (let y = 0; y < H; y++) for (let x = 0; x < H; x++) for (let c = 0; c < 3; c++) { const q = (y * 2 * N + x * 2) * 3 + c; b[(y * H + x) * 3 + c] = (a[q] + a[q + 3] + a[q + N * 3] + a[q + N * 3 + 3]) / 4; } L.push(b); a = b; N = H; }
  slices.set(id, L); return L;
}
function moved(W, n, u, v, f, lod) {
  const out = [0, 0, 0], f0 = Math.floor(f), top = Math.log2(W.N), l = Math.min(top, Math.max(0, lod)), l0 = Math.floor(l);
  for (const [k, wk] of [[f0 % W.F, 1 - f + f0], [(f0 + 1) % W.F, f - f0]]) for (const [j, wj] of [[l0, 1 - l + l0], [Math.min(top, l0 + 1), l - l0]]) {
    if (wk * wj < 1e-6) continue; const N = W.N >> j, a = levels(W, n, k)[j], x = (u - Math.floor(u)) * N - 0.5 + N, y = (v - Math.floor(v)) * N - 0.5 + N, x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
    for (let d = 0; d < 4; d++) { const w = wk * wj * (d & 1 ? fx : 1 - fx) * (d & 2 ? fy : 1 - fy), q = ((y0 + (d >> 1)) % N * N + (x0 + (d & 1)) % N) * 3; for (let c = 0; c < 3; c++) out[c] += a[q + c] * w; }
  }
  return out;
}
window.Water = { bake, get, heightAt, moved };
})();
