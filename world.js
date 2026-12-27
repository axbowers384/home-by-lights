/* world.js: the sea, the islands, the lights.
   West of INNER is the sound everyone sails. East of it is the outer sound, which was added later: nothing there may change the ground west of it.
   Units: x is miles east, y is miles north, from the chart's south-west corner.
   Heights and depths are metres. A light's rhythm runs in real seconds. */
(function () {
'use strict';
const W = 18.5, H = 8, INNER = 11, STEP = 0.02, NX = Math.round(W / STEP) + 1, NY = Math.round(H / STEP) + 1;
const M = 1852, D2R = Math.PI / 180;

/* ---------- noise ---------- */
function hash(i, j, s) { let n = Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(s, 1442695041); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967295; }
function vnoise(x, y, s) {
  const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j;
  const u = a * a * a * (a * (a * 6 - 15) + 10), v = b * b * b * (b * (b * 6 - 15) + 10);
  const p = hash(i, j, s), q = hash(i + 1, j, s), r = hash(i, j + 1, s), t = hash(i + 1, j + 1, s);
  return (p + (q - p) * u + (r - p) * v + (p - q - r + t) * u * v) * 2 - 1;
}
function fbm(x, y, oct, s) { let a = 0.5, f = 1, r = 0; for (let o = 0; o < oct; o++) { r += a * vnoise(x * f, y * f, s + o); f *= 2.03; a *= 0.5; } return r; }

/* ---------- islands: x, y, half-widths, turn, height, steepness ---------- */
const ISLES = [
  { x: 1.35, y: 6.15, rx: 0.95, ry: 1.45, rot: 14, h: 215, k: 0.62 },   // Calder
  { x: 1.75, y: 4.62, rx: 0.34, ry: 0.72, rot: -10, h: 74, k: 0.4 },    //   and its Cape
  { x: 0.55, y: 7.5, rx: 0.8, ry: 0.7, rot: 0, h: 120, k: 0.6 },
  { x: 4.95, y: 6.9, rx: 0.98, ry: 0.34, rot: 12, h: 38, k: 0.5 },      // Stennay
  { x: 5.75, y: 7.25, rx: 0.4, ry: 0.3, rot: 0, h: 26, k: 0.5 },
  { x: 9.75, y: 6.55, rx: 1.75, ry: 1.35, rot: -28, h: 262, k: 0.7 },   // Merrin, the big one
  { x: 9.55, y: 4.75, rx: 0.62, ry: 0.95, rot: 12, h: 128, k: 0.5 },    //   and its Point
  { x: 8.25, y: 7.15, rx: 0.75, ry: 0.6, rot: 20, h: 96, k: 0.5 },
  { x: 6.72, y: 5.72, rx: 0.17, ry: 0.11, rot: 30, h: 17, k: 0.25 },    // Seal Rock
  { x: 4.62, y: 3.62, rx: 0.07, ry: 0.05, rot: 60, h: 5, k: 0.2 },      // The Anvil
  { x: 2.92, y: 1.72, rx: 0.15, ry: 0.11, rot: 20, h: 58, k: 0.18 },    // the Sisters
  { x: 3.26, y: 1.5, rx: 0.1, ry: 0.08, rot: -30, h: 41, k: 0.18 },
  { x: 3.42, y: 1.83, rx: 0.075, ry: 0.06, rot: 0, h: 33, k: 0.18 },
  { x: 8.75, y: 1.5, rx: 1.0, ry: 0.55, rot: 8, h: 112, k: 0.55 },      // Dunlin
  { x: 7.85, y: 1.72, rx: 0.42, ry: 0.2, rot: -14, h: 52, k: 0.4 },     //   and its Head
  { x: 0.95, y: 2.35, rx: 0.3, ry: 0.19, rot: 35, h: 29, k: 0.4 },      // Gull Island
  { x: 5.55, y: 1.72, rx: 0.05, ry: 0.035, rot: 0, h: 4, k: 0.2 },      // the Crumbs
  { x: 5.72, y: 1.55, rx: 0.035, ry: 0.03, rot: 0, h: 3, k: 0.2 },
  { x: 5.4, y: 1.5, rx: 0.03, ry: 0.03, rot: 0, h: 3, k: 0.2 },
  { x: 5.68, y: 1.86, rx: 0.03, ry: 0.03, rot: 0, h: 2.5, k: 0.2 },
  { x: 14.6, y: 6.25, rx: 1.05, ry: 0.72, rot: -12, h: 172, k: 0.62 },  // Farrow
  { x: 13.72, y: 5.72, rx: 0.42, ry: 0.36, rot: 20, h: 66, k: 0.45 },   //   and its Head
  { x: 15.5, y: 6.7, rx: 0.5, ry: 0.42, rot: 30, h: 92, k: 0.5 },
  { x: 12.95, y: 2.35, rx: 0.2, ry: 0.13, rot: 35, h: 24, k: 0.35 },    // Kirk Holm
  { x: 17.35, y: 4.85, rx: 0.15, ry: 0.1, rot: 70, h: 64, k: 0.16 },    // Ward Rock
  { x: 15.42, y: 1.45, rx: 0.06, ry: 0.045, rot: 10, h: 7, k: 0.2 },    // the Hounds
  { x: 15.58, y: 1.3, rx: 0.035, ry: 0.03, rot: 0, h: 4, k: 0.2 }, { x: 15.24, y: 1.36, rx: 0.03, ry: 0.03, rot: 0, h: 3.5, k: 0.2 }, { x: 15.66, y: 1.55, rx: 0.03, ry: 0.03, rot: 0, h: 3, k: 0.2 }, { x: 15.3, y: 1.62, rx: 0.03, ry: 0.025, rot: 0, h: 3, k: 0.2 }
];
/* shoals: x, y, half-widths, turn, height of the top (negative is under water) */
const SHOALS = [
  { x: 6.42, y: 3.72, rx: 0.62, ry: 0.27, rot: 24, top: -0.5 },         // Middle Bank
  { x: 6.05, y: 3.5, rx: 0.3, ry: 0.2, rot: 0, top: -1.2 },
  { x: 5.55, y: 1.66, rx: 0.42, ry: 0.36, rot: 0, top: -3 },
  { x: 3.2, y: 1.68, rx: 0.55, ry: 0.4, rot: 0, top: -9 },
  { x: 4.6, y: 3.6, rx: 0.36, ry: 0.28, rot: 0, top: -6 },
  { x: 3.3, y: 6.2, rx: 0.8, ry: 0.35, rot: 60, top: -14 },
  { x: 15.45, y: 1.45, rx: 0.42, ry: 0.3, rot: 0, top: -4 }             // round the Hounds
];
/* inlets: x, y of the middle, half-length, half-width, direction of the length */
const INLETS = [
  { x: 2.2, y: 5.5, l: 0.42, w: 0.09, rot: 20 }, { x: 0.55, y: 5.75, l: 0.55, w: 0.12, rot: -35 }, { x: 1.35, y: 5.05, l: 0.3, w: 0.08, rot: 30 },
  { x: 10.35, y: 5.35, l: 0.75, w: 0.12, rot: 24 }, { x: 8.75, y: 6.62, l: 0.6, w: 0.1, rot: -14 }, { x: 9.98, y: 4.55, l: 0.3, w: 0.08, rot: 50 },
  { x: 8.35, y: 2.05, l: 0.38, w: 0.12, rot: 100 }, { x: 9.2, y: 0.98, l: 0.3, w: 0.08, rot: 70 }, { x: 5.1, y: 7.2, l: 0.32, w: 0.09, rot: -50 }, { x: 9.3, y: 7.75, l: 0.5, w: 0.13, rot: 75 }
];
const HARBOUR = { x: 8.74, y: 5.36 };
/* the two piers at Port Merrin, shore end first. They're solid: see through() and pier() */
const PIERS = [[[8.44, 5.61], [8.413, 5.19]], [[8.985, 5.172], [8.516, 5.067]]];
const beside = (x, y, p) => { const a = p[0], b = p[1]; const dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy))); return Math.hypot(x - a[0] - t * dx, y - a[1] - t * dy); };
/* how far you are from the nearer pier */
const offPier = (x, y) => Math.min(beside(x, y, PIERS[0]), beside(x, y, PIERS[1]));
/* which pier a straight line runs into, or -1 */
const through = (x0, y0, x1, y1) => PIERS.findIndex(([a, b]) => { const s = (px, py, qx, qy, rx, ry) => Math.sign((qx - px) * (ry - py) - (qy - py) * (rx - px)); return s(x0, y0, x1, y1, ...a) !== s(x0, y0, x1, y1, ...b) && s(...a, ...b, x0, y0) !== s(...a, ...b, x1, y1); });
/* which pier you're touching, or -1 */
const pier = (x, y) => PIERS.findIndex(p => beside(x, y, p) < 0.0065);

for (const o of [...ISLES, ...SHOALS, ...INLETS]) { o.c = Math.cos(o.rot * D2R); o.s = Math.sin(o.rot * D2R); }
function local(o, x, y) { const c = o.c, s = o.s, dx = x - o.x, dy = y - o.y; return [dx * c + dy * s, -dx * s + dy * c]; }

function elevation(x, y) {
  let e = -44 - 26 * fbm(x * 0.55 + 3, y * 0.55, 3, 11) - 9 * fbm(x * 2.2, y * 2.2, 2, 21);
  /* the Deep, in the middle of the outer sound */
  if (x > 12.6) e -= 190 * Math.min(1, (x - 12.6) / 0.8) * Math.exp(-(((x - 15.5) / 1.25) ** 2) - (((y - 3.75) / 0.95) ** 2));
  for (const o of ISLES) {
    const mr = Math.min(o.rx, o.ry), far = Math.max(o.rx, o.ry) + 0.9;
    if (Math.abs(x - o.x) > far || Math.abs(y - o.y) > far) continue;
    const wf = 1.25 / Math.max(0.16, mr), wa = mr * (mr > 0.25 ? 0.8 : 0.45);
    /* too far off to be any higher than the sea floor, however the noise falls: 0.94 is as big as four octaves get */
    const low = (Math.hypot(x - o.x, y - o.y) - wa * 1.34) / Math.max(o.rx, o.ry); if (low > 1 && (1 - low) * mr * (mr < 0.2 ? 150 : 95) < e) continue;
    const wx = x + wa * fbm(x * wf, y * wf, 4, 31), wy = y + wa * fbm(x * wf + 40, y * wf, 4, 37);
    const [u, v] = local(o, wx, wy), d = Math.hypot(u / o.rx, v / o.ry), s = (1 - d) * mr;
    let h;
    if (s > 0) {
      const t = 1 - Math.exp(-s / (mr * o.k));
      const rough = 1 - 0.42 * Math.abs(fbm(x * 2.6, y * 2.6, 4, 51)) * 2 + 0.1 * fbm(x * 9, y * 9, 3, 57);
      h = Math.min(9, o.h * 0.18) * Math.min(1, s / 0.02) + o.h * t * Math.max(0.25, rough);
    } else h = s * (mr < 0.2 ? 150 : 95);
    if (h > e) e = h;
  }
  if (e > -8) for (const o of INLETS) {
    const [u, v] = local(o, x + 0.09 * fbm(x * 4, y * 4, 3, 101), y + 0.09 * fbm(x * 4 + 5, y * 4, 3, 107));
    const d = Math.hypot(u / o.l, v / o.w); if (d < 3) e = Math.min(e, -9 + 34 * Math.max(0, d - 0.55) ** 1.3 * (o.w / 0.1) * (1 + e / 60));
  }
  for (const o of SHOALS) {
    if (Math.hypot(x - o.x, y - o.y) > 2.4 * Math.max(o.rx, o.ry) + 0.13) continue;      // the noise moves it 0.124 at most
    const [u, v] = local(o, x + 0.1 * fbm(x * 3, y * 3, 3, 61), y + 0.1 * fbm(x * 3 + 9, y * 3, 3, 67));
    const d = Math.hypot(u / o.rx, v / o.ry); if (d > 2.4) continue;
    const h = o.top - 26 * Math.pow(Math.max(0, d - 0.45), 1.5) + 1.3 * fbm(x * 8, y * 8, 2, 71);
    if (h > e) e = h;
  }
  if (e > -30 && e < 26) e += 9.5 * fbm(x * 5, y * 5, 4, 81) * Math.exp(-Math.abs(e) / 12);
  /* the bay at Enough, and a dredged way in on 050 degrees */
  const ax = Math.sin(50 * D2R), ay = Math.cos(50 * D2R), px = x - HARBOUR.x, py = y - HARBOUR.y;
  const along = px * ax + py * ay, across = px * ay - py * ax;
  const warp = Math.abs(along) < 1 && Math.abs(across) < 1 ? 0.1 * fbm(x * 5, y * 5, 3, 111) : 0, bay = Math.hypot((along + 0.06 + warp) / 0.3, (across + warp) / 0.25);
  if (bay < 2.2) e = Math.min(e, -6 + 26 * Math.max(0, bay - 0.92) ** 1.1);
  /* a valley running up behind the quay, where the village is */
  if (along > 0.02 && along < 1.15 && Math.abs(across) < 1.3) {
    const side = Math.max(0, Math.abs(across + 0.05 * Math.sin(along * 9) + 0.12 * fbm(x * 4, y * 4, 3, 121)) - 0.1);
    e = Math.min(e, Math.max(2.5, (along - 0.24) * 95) + 420 * side ** 1.35 + 1500 * Math.max(0, 0.22 - along) * Math.min(1, side * 8) + 620 * Math.max(0, along - 0.62) ** 1.2);
  }
  if (along < 0 && along > -1.9) { const w = 0.2 + 0.12 * -along; e = Math.min(e, -9 - 6 * Math.min(1, -along) + 90 * Math.max(0, Math.abs(across) - w)); }
  /* the piers stand on banks of tipped rock */
  if (Math.abs(px) < 0.6 && Math.abs(py) < 0.6) for (const p of PIERS) { const d = beside(x, y, p); if (d < 0.06) e = Math.max(e, Math.min(-3.6, -3.6 - 520 * (d - 0.014))); }
  return e;
}

const E = new Float32Array(NX * NY);
for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) E[j * NX + i] = elevation(i * STEP, j * STEP);
/* nothing hard lies out of sight. A shoal with no land showing beside it is sunk well below the keel, and the smallest rocks stand up clear of the waves */
{
  const dry = k => E[k] > 1, sink = [], seen = new Uint8Array(NX * NY);
  for (let j = 1; j < NY - 1; j++) for (let i = 1; i < NX - 1; i++) { const k = j * NX + i; if (E[k] <= -3.4 || E[k] > 1) continue; let by = false; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if (dry(k + b * NX + a)) by = true; if (!by) sink.push(k); }
  for (const k of sink) E[k] = -3.4 - 1.4 * hash(k % NX, k / NX | 0, 77);
  for (let k = 0; k < E.length; k++) if (dry(k) && !seen[k]) { const all = [k]; seen[k] = 1; let top = 0; for (let n = 0; n < all.length; n++) { const q = all[n], i = q % NX; top = Math.max(top, E[q]); for (const m of [q - 1, q + 1, q - NX, q + NX]) if (m >= 0 && m < E.length && Math.abs(m % NX - i) < 2 && dry(m) && !seen[m]) { seen[m] = 1; all.push(m); } } if (top < 5.5 && all.length < 60) for (const q of all) E[q] *= 5.5 / top; }
}
function elevAt(x, y) {
  const fx = x / STEP, fy = y / STEP; if (fx < 0 || fy < 0 || fx >= NX - 1 || fy >= NY - 1) return -45;
  const i = fx | 0, j = fy | 0, a = fx - i, b = fy - j, k = j * NX + i;
  return (E[k] * (1 - a) + E[k + 1] * a) * (1 - b) + (E[k + NX] * (1 - a) + E[k + NX + 1] * a) * b;
}

/* the same ground, seen close to: a smooth surface through the grid, with rock and ledges added. Used for drawing, never for navigating */
function smoothAt(x, y) {
  const fx = x / STEP, fy = y / STEP, i = Math.floor(fx), j = Math.floor(fy), a = fx - i, b = fy - j; if (i < 1 || j < 1 || i > NX - 3 || j > NY - 3) return elevAt(x, y);
  const w = t => [(1 - t) ** 3 / 6, (3 * t ** 3 - 6 * t * t + 4) / 6, (-3 * t ** 3 + 3 * t * t + 3 * t + 1) / 6, t ** 3 / 6], u = w(a), v = w(b); let s = 0; for (let n = 0; n < 4; n++) { const k = (j + n - 1) * NX + i - 1; s += v[n] * (u[0] * E[k] + u[1] * E[k + 1] + u[2] * E[k + 2] + u[3] * E[k + 3]); } return s;
}
function fineAt(x, y) {
  let h = smoothAt(x, y); if (h < -8) return h;
  const g = Math.hypot(smoothAt(x + 0.008, y) - h, smoothAt(x, y + 0.008) - h) / 14.8, steep = Math.min(1, Math.max(0, (g - 0.18) / 0.5)), low = Math.exp(-Math.max(0, h) / 26);
  const n = fbm(x * 34, y * 34, 4, 141), r = 1 - Math.abs(fbm(x * 58, y * 58, 3, 151)) * 2; h += n * (1.1 + 5.5 * steep) + (r - 0.72) * (0.4 + 3.2 * steep) * (0.35 + 0.65 * low);
  if (h > 0.3 && steep > 0.05) { const q = 3.4 + 1.2 * n, f = h / q, k = Math.floor(f), t = f - k; h += (k + t * t * t * (t * (t * 6 - 15) + 10) - f) * q * 0.75 * steep * (0.4 + 0.6 * low); }
  return h;
}

/* ---------- rhythms: a list of [start, length, colour] within a period ---------- */
const group = (n, each, on, from = 0, c) => Array.from({ length: n }, (_, i) => [from + i * each, on, c]);
const R = {
  fl: (n, T, each = 2.6, on = 0.45) => ({ T, seq: group(n, each, on) }),
  long: (T, on) => ({ T, seq: [[0, on]] }),
  quick: (n, T, tail) => ({ T, seq: group(n, 1, 0.36).concat(tail ? [[n * 1 + 0.35, 2.3]] : []) }),
  morse: (code, T, u = 0.5) => { let t = 0; const seq = []; for (const c of code) { const d = c === '-' ? 3 * u : u; seq.push([t, d]); t += d + u; } return { T, seq }; }
};

/* ---------- the lights. b is the published height in metres, r the range in miles ---------- */
const LIGHTS = [
  { id: 'reconsider', no: 1, name: 'Calder Head', x: 1.78, y: 4.05, h: 52, r: 16, ch: 'Fl W 10s', col: 'W', ...R.fl(1, 10), rot: 1, tower: 24, band: 1,
    d: 'White round tower, black band.', n: 'The south end of Calder.' },
  { id: 'thoughts', no: 2, name: 'Calder Haven, pierhead', x: 2.38, y: 5.56, h: 7, r: 5, ch: 'Fl(2) R 8s', col: 'R', ...R.fl(2, 8, 1.7, 0.5), tower: 5,
    d: 'Red post on the pierhead.', n: 'Marks the harbour at Calder Haven.' },
  { id: 'aunts', no: 3, name: 'The Sisters', x: 2.93, y: 1.72, h: 66, r: 15, ch: 'Fl(3) W 15s', col: 'W', ...R.fl(3, 15), rot: 1, tower: 16,
    d: 'Grey granite tower on the largest of the three.', n: 'The landing is on the north side.' },
  { id: 'biscuit', no: 4, name: 'Gull Island', x: 0.98, y: 2.36, h: 24, r: 8, ch: 'Fl G 6s', col: 'G', ...R.fl(1, 6, 0, 0.6), tower: 8,
    d: 'White hut, green lantern.', n: 'The landing is on the east side.' },
  { id: 'hours', no: 5, name: 'The Anvil', x: 4.62, y: 3.62, h: 19, r: 9, ch: 'Fl WR 5s', col: 'W', ...R.fl(1, 5, 0, 0.6), tower: 15, frame: 1,
    sectors: [[253, 291, 'R']],
    d: 'Iron frame on a rock.', n: 'Shows red over Middle Bank and white everywhere else. If you see it red, you are over the shallows.' },
  { id: 'interim', no: 6, name: 'Stennay', x: 4.35, y: 6.62, h: 27, r: 11, ch: 'Oc W 6s', col: 'W', ...R.long(6, 4.5), tower: 9,
    d: 'White hut with a lantern on the roof.', n: 'The landing is in the cove just east of the light.' },
  { id: 'crumbs', no: 7, name: 'The Teeth', x: 5.55, y: 1.72, h: 9, r: 6, ch: 'Mo(U) W 15s', col: 'W', ...R.morse('..-', 15, 0.6), tower: 7, frame: 1,
    d: 'Yellow beacon on the biggest of the rocks.', n: 'Marks dangerous rocks. Keep clear.' },
  { id: 'nearly', no: 8, name: 'Dunlin Head', x: 7.52, y: 1.78, h: 44, r: 14, ch: 'LFl W 10s', col: 'W', ...R.long(10, 2.6), tower: 17,
    d: 'White square tower.', n: 'Easy to confuse with Calder Head. This one’s flash is longer.' },
  { id: 'oughts', no: 9, name: 'Middle Bank, south', x: 6.5, y: 3.12, h: 4, r: 4.5, ch: 'Q(6)+LFl W 15s', col: 'W', ...R.quick(6, 15, 1), buoy: 'S',
    d: 'Yellow and black buoy, both cones pointing down.', n: 'Pass south of it.' },
  { id: 'oughtw', no: 10, name: 'Middle Bank, west', x: 5.42, y: 3.32, h: 4, r: 4.5, ch: 'Q(9) W 15s', col: 'W', ...R.quick(9, 15), buoy: 'W',
    d: 'Yellow and black buoy, cones point to point.', n: 'Pass west of it.' },
  { id: 'far', no: 11, name: 'Seal Rock', x: 6.72, y: 5.72, h: 31, r: 12, ch: 'Fl(4) W 20s', col: 'W', ...R.fl(4, 20), rot: 1, tower: 18,
    d: 'Grey tower on bare rock.', n: 'The landing is on the south side. It also has a radio beacon.' },
  { id: 'otherwise', no: 12, name: 'Merrin Point', x: 9.42, y: 3.92, h: 41, r: 13, ch: 'Al Fl WR 8s', col: 'W', T: 8, seq: [[0, 0.55, 'W'], [4, 0.55, 'R']], tower: 19, band: 2,
    d: 'White tower, red bands.', n: 'Flashes white and red in turn.' },
  { id: 'fairway', no: 13, name: 'Merrin Fairway', x: 7.629, y: 4.428, h: 4, r: 5, ch: 'Mo(A) W 8s', col: 'W', ...R.morse('.-', 8, 0.55), buoy: 'A',
    d: 'Red and white striped buoy.', n: 'Marks the start of the way in to Port Merrin.' },
  { id: 'front', no: 14, name: 'Port Merrin, lower leading light', x: 8.962, y: 5.546, h: 9, r: 4, ch: 'Iso R 2s', col: 'R', T: 2, seq: [[0, 1]], tower: 6, lead: 1, only: [41, 59],
    d: 'White post on the quay.', n: 'Can only be seen from the way in.' },
  { id: 'rear', no: 15, name: 'Port Merrin, upper leading light', x: 9.161, y: 5.714, h: 34, r: 4, ch: 'Oc R 4s', col: 'R', T: 4, seq: [[0, 3]], tower: 8, lead: 1, only: [41, 59],
    d: 'White post up the hill.', n: 'Keep it directly above the lower one, bearing 050°, and the water is deep all the way in.' },
  { id: 'npier', no: 16, name: 'Port Merrin, north pier', x: 8.413, y: 5.19, h: 6, r: 3.5, ch: 'Fl R 3s', col: 'R', ...R.fl(1, 3, 0, 0.6), tower: 4,
    d: 'Red post.', n: 'Keep it on your left going in.' },
  { id: 'spier', no: 17, name: 'Port Merrin, south pier', x: 8.516, y: 5.067, h: 6, r: 3.5, ch: 'Fl G 3s', col: 'G', ...R.fl(1, 3, 0, 0.6), tower: 4,
    d: 'Green post.', n: 'Keep it on your right going in.' },
  { id: 'jetty', no: 18, name: 'Dunlin Bay, jetty', x: 8.51, y: 1.935, h: 8, r: 5, ch: 'Oc G 5s', col: 'G', ...R.long(5, 3.5), tower: 4,
    d: 'White post on the jetty.', n: 'Can only be seen from the north, which is the way in.' },
  { id: 'race', no: 19, name: 'Merrin Race', x: 11.35, y: 2.85, h: 4, r: 5, ch: 'Iso W 4s', col: 'W', T: 4, seq: [[0, 2]], buoy: 'A',
    d: 'Red and white striped buoy.', n: 'Marks the way out to the outer sound. The last buoy going east.' },
  { id: 'fhead', no: 20, name: 'Farrow Head', x: 13.5, y: 5.52, h: 48, r: 14, ch: 'Fl(2) W 20s', col: 'W', ...R.fl(2, 20), rot: 1, tower: 18, band: 1,
    d: 'White round tower, black band.', n: 'The south-west end of Farrow.' },
  { id: 'fjetty', no: 21, name: 'Farrow, jetty', x: 14.62, y: 5.5, h: 7, r: 5, ch: 'Oc R 8s', col: 'R', ...R.long(8, 5.5), tower: 5,
    d: 'Red post by the jetty.', n: 'The landing is on the south side of the island.' },
  { id: 'kirk', no: 22, name: 'Kirk Holm', x: 12.95, y: 2.35, h: 22, r: 9, ch: 'Iso W 10s', col: 'W', T: 10, seq: [[0, 5]], tower: 8,
    d: 'White hut by a ruined chapel.', n: 'Five seconds on, five seconds off. The landing is on the north side.' },
  { id: 'ward', no: 23, name: 'Ward Rock', x: 17.35, y: 4.85, h: 82, r: 18, ch: 'Fl W 30s', col: 'W', ...R.fl(1, 30, 0, 0.7), rot: 1, tower: 24,
    d: 'Grey tower on a high rock.', n: 'The furthest light east. There’s nothing after it.' },
  { id: 'hounds', no: 24, name: 'The Hounds', x: 15.42, y: 1.45, h: 14, r: 7, ch: 'Fl(3) R 12s', col: 'R', ...R.fl(3, 12, 1.6, 0.5), tower: 9, frame: 1,
    d: 'Red beacon on legs, with a refuge hut under the lamp.', n: 'Marks dangerous rocks. Keep clear.' }
];
/* what a few of them have been known to do instead */
const ODD = {
  reconsider: { ch: 'Fl(2) W 10s', ...R.fl(2, 10) }, aunts: { ch: 'Fl(5) W 15s', ...R.fl(5, 15, 1.9) }, nearly: { ch: 'Fl+LFl W 10s', T: 10, seq: [[0, 0.45], [2, 2.6]] },
  far: { ch: 'Fl(4) W 12s', ...R.fl(4, 12, 2) }, interim: { ch: 'Oc(2) W 8s', T: 8, seq: [[0, 4.6], [5.6, 1.2]] }
};
/* settle each lighthouse on the nearest bit of land */
for (const L of LIGHTS) if (!L.buoy && !/pier/.test(L.id) && elevAt(L.x, L.y) < 1.5) {
  search: for (let r = 0.01; r < 0.4; r += 0.01) for (let a = 0; a < 360; a += 15) {
    const x = L.x + r * Math.cos(a * D2R), y = L.y + r * Math.sin(a * D2R);
    if (elevAt(x, y) > 1.5) { L.x = x; L.y = y; break search; }
  }
}
LIGHTS.forEach((L, i) => { L.i = i; L.cx = L.x; L.cy = L.y; L.was = { T: L.T, seq: L.seq }; L.ph = hash(i, 7, 99) * L.T; L.ground = L.buoy ? 0 : Math.max(1, elevAt(L.x, L.y)); if (!L.buoy && !/pier/.test(L.id)) L.h = Math.max(L.h, Math.round(L.ground + L.tower)); });

/* ---------- places to go. x, y is where you fetch up; az is the way you're facing; homes: x, y, how many, how far spread ---------- */
/* bell: the note of the bell at the landing, in Hz. No two are the same */
const PLACES = [
  { id: 'enough', name: 'Port Merrin', bell: 330, light: 'front', x: HARBOUR.x, y: HARBOUR.y, az: 50, r: 0.17, on: [HARBOUR.x + 0.13 * Math.sin(50 * D2R), HARBOUR.y + 0.13 * Math.cos(50 * D2R)] },
  { id: 'thoughts', name: 'Calder Haven', bell: 392, light: 'thoughts', x: 2.45, y: 5.57, az: 288, r: 0.19, on: [2.4, 5.59], homes: [[2.17, 5.7, 13, 0.16], [2.12, 5.62, 5, 0.08]] },
  { id: 'interim', name: 'Stennay', bell: 440, light: 'interim', x: 4.58, y: 6.48, az: 318, r: 0.18, on: [4.57, 6.52], homes: [[4.6, 6.7, 7, 0.16]] },
  { id: 'biscuit', name: 'Gull Island', bell: 587, light: 'biscuit', x: 1.3, y: 2.37, az: 268, r: 0.19, on: [1.25, 2.37], homes: [[1.08, 2.4, 2, 0.06]] },
  { id: 'aunts', name: 'The Sisters', bell: 494, light: 'aunts', x: 2.95, y: 1.97, az: 186, r: 0.17, on: [2.95, 1.92], manor: [2.955, 1.775] },
  { id: 'nearly', name: 'Dunlin Bay', bell: 370, light: 'jetty', x: 8.35, y: 2.1, az: 160, r: 0.19, on: [8.36, 2.06], homes: [[8.6, 1.92, 12, 0.13], [8.18, 1.92, 5, 0.1]] },
  { id: 'far', name: 'Seal Rock', bell: 659, light: 'far', x: 6.72, y: 5.5, az: 356, r: 0.17, on: [6.72, 5.54], homes: [[6.68, 5.67, 1, 0.04]] },
  { id: 'farrow', name: 'Farrow', outer: 1, bell: 294, light: 'fjetty', x: 14.7, y: 5.3, az: 350, r: 0.18, on: [14.7, 5.4], homes: [[14.62, 5.66, 11, 0.15], [14.9, 5.7, 5, 0.1]] },
  { id: 'kirk', name: 'Kirk Holm', outer: 1, bell: 262, light: 'kirk', x: 13.0, y: 2.65, az: 190, r: 0.17, on: [12.98, 2.55], homes: [[12.93, 2.33, 1, 0.05]] },
  { id: 'ward', name: 'Ward Rock', outer: 1, bell: 698, light: 'ward', x: 17.2, y: 4.85, az: 90, r: 0.17, on: [17.18, 4.85] }
];


/* ---------- geometry ---------- */
const norm360 = a => ((a % 360) + 360) % 360;
const bearing = (x0, y0, x1, y1) => norm360(Math.atan2(x1 - x0, y1 - y0) / D2R);
const dist = (x0, y0, x1, y1) => Math.hypot(x1 - x0, y1 - y0);
const inArc = (b, a0, a1) => a0 <= a1 ? b >= a0 && b <= a1 : b >= a0 || b <= a1;

/* ---------- what a light looks like from (x, y) at time t ---------- */
function shine(L, t, x, y) {
  const b = bearing(x, y, L.x, L.y);
  if (L.only && !inArc(b, L.only[0], L.only[1])) return { on: 0, c: L.col, b };
  /* a turning lens reaches each bearing at its own moment */
  let u = (t + L.ph - (L.rot ? norm360(b + 180) / 360 * L.T : 0)) % L.T; if (u < 0) u += L.T;
  let on = 0, c = L.col;
  for (const [s, d, sc] of L.seq) {
    const a = u - s;
    if (a > -0.08 && a < d + 0.25) {
      const v = L.rot ? Math.exp(-(((a - d / 2) / (d * 0.42)) ** 2)) : Math.min(1, Math.max(0, a / 0.07)) * (a < d ? 1 : Math.exp(-(a - d) / 0.07));
      if (v > on) { on = v; if (sc) c = sc; }
    }
  }
  if (L.sectors) for (const s of L.sectors) if (inArc(b, s[0], s[1])) c = s[2];
  return { on, c, b };
}
/* 0 when out of range or behind land, 1 when close */
function reach(L, x, y, eye, vis) {
  if (L.out) return 0;
  const d = dist(x, y, L.x, L.y), rng = Math.min(L.r * vis, 2.08 * (Math.sqrt(L.h) + Math.sqrt(eye)));
  if (d > rng) return 0;
  const n = Math.min(160, Math.max(6, Math.ceil(d / 0.025)));
  for (let i = 1; i < n - 1; i++) {
    const f = i / n, px = x + (L.x - x) * f, py = y + (L.y - y) * f, dd = d * f;
    if (d - dd < 0.09) break;
    const drop = (dd * M) * ((d - dd) * M) / (2 * 6371000 * 1.17);
    if (elevAt(px, py) + drop > eye + (L.h - eye) * f) return 0;
  }
  return Math.min(1, (1 - d / rng) * 6);
}

/* ---------- tidal stream, knots east and north. flow is 1 for the flood (north-east) and -1 for the ebb ---------- */
const TIDE = { flow: 1, k: 1, top: 17.6 };
function stream(x, y, hours) {
  const turn = Math.cos((hours - TIDE.top) / 12.4 * 2 * Math.PI) * 0.55 + 0.6;
  const swirl = fbm(x * 0.35, y * 0.35, 2, 91), q = TIDE.flow * TIDE.k * 1.35 * turn;
  const a = (62 + 70 * swirl) * D2R, narrows = 1 + 0.7 * Math.exp(-(((x - 5.4) / 1.6) ** 2) - (((y - 4.6) / 1.2) ** 2));
  return [Math.sin(a) * q * narrows, Math.cos(a) * q * narrows];
}

/* put every light back as printed, then apply tonight's troubles: { kind: 'out' | 'odd' | 'adrift', id, x, y } */
function tonight(notices, tide) {
  for (const L of LIGHTS) { L.x = L.cx; L.y = L.cy; L.T = L.was.T; L.seq = L.was.seq; L.out = 0; if (L.id === 'interim') L.r = 11; }
  for (const n of notices || []) { const L = LIGHTS.find(l => l.id === n.id); if (!L) continue; if (n.kind === 'out') L.out = 1; if (n.kind === 'odd') { L.T = ODD[n.id].T; L.seq = ODD[n.id].seq; } if (n.kind === 'adrift') { L.x = n.x; L.y = n.y; } }
  Object.assign(TIDE, { flow: 1, k: 1, top: 17.6 }, tide);
}

const STARTS = [
  { x: 2.9, y: 3.05 }, { x: 4.55, y: 0.85 }, { x: 1.75, y: 1.45 }, { x: 6.55, y: 0.85 }, { x: 3.35, y: 4.55 }, { x: 0.75, y: 3.4 }, { x: 4.4, y: 2.35 }
];

/* where the boat lies at each harbour: alongside a landing on your right-hand side. In metres, with the landing's outer end and the way it runs */
const docks = {}, dock = id => docks[id] || (docks[id] = (() => {
  const P = PLACES.find(p => p.id === id), t = P.az * D2R, dx = Math.sin(t), dy = Math.cos(t), rx = dy, ry = -dx; let S, len = 34, quay = false;
  if (id === 'enough') { const a = 0.243, c = -0.018; S = [(HARBOUR.x + a * dx + c * dy) * M, (HARBOUR.y + a * dy - c * dx) * M]; quay = true; }
  else { let d = 0; while (d < 0.35 && fineAt(P.on[0] + dx * d, P.on[1] + dy * d) < 1) d += 0.002; if (d > 0.34) d = 0.1; S = [(P.on[0] + dx * d) * M, (P.on[1] + dy * d) * M]; len = Math.max(16, Math.min(34, d * M * 0.55)); }
  const E = [S[0] - dx * len, S[1] - dy * len]; return { az: P.az, dx, dy, rx, ry, S, E, len, quay, deck: 1.3, x: E[0] - rx * 2.75, y: E[1] - ry * 2.75, at: (along, right) => [E[0] + dx * along + rx * right, E[1] + dy * along + ry * right] };
})());
/* the way in to each harbour: a straight channel between pairs of small lit buoys, red on the left and green on the right, ending at the landing. In miles. pts: the middle of the channel, from the outside in */
const ways = {}, way = id => ways[id];
for (const P of PLACES) {
  const Q = dock(P.id), end = [Q.x / M, Q.y / M], back = d => [end[0] - Q.dx * d, end[1] - Q.dy * d]; let pts, marks;
  if (P.id === 'enough') { const gap = [(PIERS[0][1][0] + PIERS[1][1][0]) / 2, (PIERS[0][1][1] + PIERS[1][1][1]) / 2], b = bearing(...gap, ...end) * D2R, out = d => [gap[0] + Math.sin(b) * d, gap[1] + Math.cos(b) * d]; pts = [out(-0.32), gap, out(0.25), out(0.48), end]; marks = [0, 2, 3]; }
  else { let far = 0.36; while (far > 0.24 && elevAt(...back(far + 0.05)) > -6) far -= 0.02; pts = [back(far), back(far * 0.6), back(far * 0.26), end]; marks = [0, 1, 2]; }
  /* dredge it, stopping short of the landing */
  for (let n = 0; n < pts.length - 1; n++) { const a = pts[n], b = pts[n + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), m = Math.ceil(l / 0.01); for (let i = 0; i <= m; i++) { const x = a[0] + (b[0] - a[0]) * i / m, y = a[1] + (b[1] - a[1]) * i / m, left = Math.hypot(x - end[0], y - end[1]); for (let v = -4; v <= 4; v++) for (let u = -4; u <= 4; u++) { const gi = Math.round(x / STEP) + u, gj = Math.round(y / STEP) + v, d = Math.hypot(gi * STEP - x, gj * STEP - y); if (d > 0.075 || Math.hypot(gi * STEP - end[0], gj * STEP - end[1]) < 0.03 || ((gi * STEP - end[0]) * Q.dx + (gj * STEP - end[1]) * Q.dy) > -0.012) continue; const k = gj * NX + gi; E[k] = Math.min(E[k], d < 0.045 ? -6 : -6 + (d - 0.045) * 90); } } }
  const pairs = marks.map(n => { const a = pts[n], b = pts[n + 1], t = bearing(...a, ...b) * D2R, w = n ? 0.024 : 0.032; return { l: [a[0] - Math.cos(t) * w, a[1] + Math.sin(t) * w], r: [a[0] + Math.cos(t) * w, a[1] - Math.sin(t) * w], c: a, n }; });
  ways[P.id] = { id: P.id, pts, pairs, end, az: Q.az, gate: pts[0], out: (bearing(...pts[0], ...pts[1]) + 180) % 360 };
}
/* metres of clear water around a point: to the nearest shore, rock or pier. Worked out once, on a fine grid */
const RS = 0.01, RX = Math.round(W / RS) + 1, RY = Math.round(H / RS) + 1; let clearGrid = null;
function survey() {
  const D = clearGrid = new Float32Array(RX * RY).fill(1e6), s = RS * M, q = s * Math.SQRT2; for (let j = 0; j < RY; j++) for (let i = 0; i < RX; i++) { const x = i * RS, y = j * RS; if (elevAt(x, y) > -0.45 || offPier(x, y) < 0.0062) D[j * RX + i] = 0; }
  for (let j = 1; j < RY; j++) for (let i = 1; i < RX - 1; i++) { const k = j * RX + i; D[k] = Math.min(D[k], D[k - 1] + s, D[k - RX] + s, D[k - RX - 1] + q, D[k - RX + 1] + q); } for (let j = RY - 2; j >= 0; j--) for (let i = RX - 2; i > 0; i--) { const k = j * RX + i; D[k] = Math.min(D[k], D[k + 1] + s, D[k + RX] + s, D[k + RX + 1] + q, D[k + RX - 1] + q); }
}
function room(x, y) { if (!clearGrid) survey(); const fx = Math.min(RX - 1.001, Math.max(0, x / RS)), fy = Math.min(RY - 1.001, Math.max(0, y / RS)), i = fx | 0, j = fy | 0, a = fx - i, b = fy - j, k = j * RX + i, D = clearGrid; return (D[k] * (1 - a) + D[k + 1] * a) * (1 - b) + (D[k + RX] * (1 - a) + D[k + RX + 1] * a) * b; }
window.World = { INNER, way, room, dock, W, H, STEP, NX, NY, M, D2R, E, elevAt, fineAt, fbm, vnoise, hash, LIGHTS, PIERS, HARBOUR, STARTS, PLACES, ODD, TIDE, through, pier, offPier, tonight, bearing, dist, norm360, inArc, shine, reach, stream };
})();
