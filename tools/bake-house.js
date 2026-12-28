/* Works out the light in the wheelhouse ahead of time, so the game only has to look it up.
   Run it again if the wheelhouse in props.js changes shape:  node tools/bake-house.js
   For every 4 cm of the room it finds how much of the chart lamp can be seen (red), how much of the outdoors (green),
   and how much lamplight comes back off the walls (blue), and writes them to light/house.bin */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm'), root = path.join(__dirname, '..');
global.window = global; global.self = global; for (const f of ['world', 'models', 'props']) vm.runInThisContext(fs.readFileSync(path.join(root, f + '.js'), 'utf8'), f + '.js');
const parts = window.Props.parts('house').filter(p => ['body', 'radio', 'face'].includes(p.name)), tris = [], alb = [];
const take = d => { for (let i = 0; i < d.length; i += 36) { tris.push(d[i], d[i + 1], d[i + 2], d[i + 12], d[i + 13], d[i + 14], d[i + 24], d[i + 25], d[i + 26]); const m = d[i + 11]; alb.push(m === 18 ? -1 : Math.min(.6, (d[i + 6] + d[i + 7] + d[i + 8]) / 3 * 1.3)); } };
for (const p of parts) take(p.data); take(window.Models.boat().data);
/* the lamp itself, and its bulb, mustn't shade the room */
const LAMP = [0, -1.82, 2.74], N = tris.length / 9, use = []; for (let i = 0; i < N; i++) { const c = [0, 1, 2].map(k => (tris[i * 9 + k] + tris[i * 9 + 3 + k] + tris[i * 9 + 6 + k]) / 3); if (alb[i] >= 0 && Math.hypot(c[0] - LAMP[0], c[1] - LAMP[1], c[2] - LAMP[2]) > .16) use.push(i); }
/* a tree of boxes, so each ray only meets the few triangles near it */
const node = ids => { const lo = [9, 9, 9], hi = [-9, -9, -9]; for (const i of ids) for (let k = 0; k < 9; k++) { const v = tris[i * 9 + k]; if (v < lo[k % 3]) lo[k % 3] = v; if (v > hi[k % 3]) hi[k % 3] = v; } const n = { lo, hi }; if (ids.length <= 6) { n.ids = ids; return n; } const a = [0, 1, 2].sort((p, q) => (hi[q] - lo[q]) - (hi[p] - lo[p]))[0], key = i => tris[i * 9 + a] + tris[i * 9 + 3 + a] + tris[i * 9 + 6 + a]; ids.sort((p, q) => key(p) - key(q)); const h = ids.length >> 1; n.a = node(ids.slice(0, h)); n.b = node(ids.slice(h)); return n; };
const tree = node(use), stack = [];
function hit(ox, oy, oz, dx, dy, dz, far, any) {
  let best = far, id = -1, back = 0; stack.length = 0; stack.push(tree); const ix = 1 / dx, iy = 1 / dy, iz = 1 / dz;
  while (stack.length) { const n = stack.pop(), a = (n.lo[0] - ox) * ix, b = (n.hi[0] - ox) * ix, c = (n.lo[1] - oy) * iy, d = (n.hi[1] - oy) * iy, e = (n.lo[2] - oz) * iz, f = (n.hi[2] - oz) * iz, t0 = Math.max(Math.min(a, b), Math.min(c, d), Math.min(e, f)), t1 = Math.min(Math.max(a, b), Math.max(c, d), Math.max(e, f)); if (t1 < Math.max(t0, 0) || t0 > best) continue; if (!n.ids) { stack.push(n.a, n.b); continue; }
    for (const i of n.ids) { const o = i * 9, x = tris[o], y = tris[o + 1], z = tris[o + 2], ax = tris[o + 3] - x, ay = tris[o + 4] - y, az = tris[o + 5] - z, bx = tris[o + 6] - x, by = tris[o + 7] - y, bz = tris[o + 8] - z, px = dy * bz - dz * by, py = dz * bx - dx * bz, pz = dx * by - dy * bx, det = ax * px + ay * py + az * pz; if (Math.abs(det) < 1e-12) continue; const q = 1 / det, tx = ox - x, ty = oy - y, tz = oz - z, u = (tx * px + ty * py + tz * pz) * q; if (u < 0 || u > 1) continue; const vx = ty * az - tz * ay, vy = tz * ax - tx * az, vz = tx * ay - ty * ax, v = (dx * vx + dy * vy + dz * vz) * q; if (v < 0 || u + v > 1) continue; const t = (bx * vx + by * vy + bz * vz) * q; if (t > 1e-4 && t < best) { best = t; id = i; back = det < 0; if (any) return { t, id, back }; } } }
  return id < 0 ? null : { t: best, id, back };
}
const LO = [-1.06, -3.26, 1.0], STEP = .04, S = [54, 53, 52], RAYS = 72, out = new Uint8Array(S[0] * S[1] * S[2] * 4), dirs = []; for (let i = 0; i < RAYS; i++) { const z = 1 - (2 * i + 1) / RAYS, r = Math.sqrt(1 - z * z), a = i * 2.399963; dirs.push([r * Math.cos(a) + 1e-7, r * Math.sin(a) + 1e-7, z + 1e-7]); }
const bulb = dirs.filter((_, i) => i % 6 === 0).map(d => [LAMP[0] + d[0] * .035, LAMP[1] + d[1] * .035, LAMP[2] + d[2] * .035]);
const sees = (x, y, z, n) => { let k = 0; for (let i = 0; i < n; i++) { const b = bulb[i * Math.floor(bulb.length / n)], dx = b[0] - x, dy = b[1] - y, dz = b[2] - z; if (!hit(x, y, z, dx + 1e-7, dy + 1e-7, dz + 1e-7, .999, true)) k++; } return k / n; };
const bad = new Uint8Array(S[0] * S[1] * S[2]), BOUNCE = 1.6; let at = 0;
for (let k = 0; k < S[2]; k++) for (let j = 0; j < S[1]; j++) for (let i = 0; i < S[0]; i++, at++) {
  const x = LO[0] + (i + .5) * STEP, y = LO[1] + (j + .5) * STEP, z = LO[2] + (k + .5) * STEP; let sky = 0, back = 0, warm = 0, near = 9;
  for (const d of dirs) { const h = hit(x, y, z, d[0], d[1], d[2], 30); if (!h) { sky += d[2] > -.15 ? 1 : .4; continue; } near = Math.min(near, h.t); const o = h.id * 9, a = [0, 1, 2].map(q => tris[o + 3 + q] - tris[o + q]), b = [0, 1, 2].map(q => tris[o + 6 + q] - tris[o + q]); let n = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; const l = Math.hypot(...n) || 1; n = n.map(v => v / l); if (n[0] * d[0] + n[1] * d[1] + n[2] * d[2] > 0) { back++; n = n.map(v => -v); }
    const p = [x + d[0] * h.t + n[0] * .003, y + d[1] * h.t + n[1] * .003, z + d[2] * h.t + n[2] * .003], L = [LAMP[0] - p[0], LAMP[1] - p[1], LAMP[2] - p[2]], q = L[0] ** 2 + L[1] ** 2 + L[2] ** 2, c = (L[0] * n[0] + L[1] * n[1] + L[2] * n[2]) / Math.sqrt(q); if (c > 0) warm += alb[h.id] * c / (q + .18) * sees(...p, 2); }
  if (near < .006 || back > RAYS * .45) bad[at] = 1; out.set([Math.round(sees(x, y, z, 12) * 255), Math.min(255, Math.round(sky / RAYS * 255)), Math.min(255, Math.round(warm / RAYS * BOUNCE * 255)), 255], at * 4);
}
/* spots buried in a plank take their light from their neighbours, so none of the dark inside shows on the surface */
for (let pass = 0; pass < 3; pass++) { const was = bad.slice(); at = 0; for (let k = 0; k < S[2]; k++) for (let j = 0; j < S[1]; j++) for (let i = 0; i < S[0]; i++, at++) if (was[at]) { const s = [0, 0, 0]; let n = 0; for (let c = -1; c < 2; c++) for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) { const I = i + a, J = j + b, K = k + c; if (I < 0 || J < 0 || K < 0 || I >= S[0] || J >= S[1] || K >= S[2]) continue; const q = (K * S[1] + J) * S[0] + I; if (was[q]) continue; n++; for (let v = 0; v < 3; v++) s[v] += out[q * 4 + v]; } if (n) { for (let v = 0; v < 3; v++) out[at * 4 + v] = Math.round(s[v] / n); bad[at] = 0; } } }
fs.mkdirSync(path.join(root, 'light'), { recursive: true }); const rgb = Buffer.alloc(out.length / 4 * 3); for (let c = 0; c < 3; c++) for (let i = 0; i < out.length / 4; i++) rgb[c * out.length / 4 + i] = out[i * 4 + c];
fs.writeFileSync(path.join(root, 'light/house.bin'), rgb); console.log('size', S, 'triangles', use.length, 'bytes', rgb.length, 'gzipped', require('zlib').gzipSync(rgb).length, 'still buried', bad.reduce((a, b) => a + b, 0));
