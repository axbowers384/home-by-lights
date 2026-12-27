/* route.js: a safe way by water from anywhere to any harbour. Used by the autopilot and by Plot course. */
(function () {
'use strict';
const { W, H, PLACES, elevAt, through, offPier, way, room, M } = window.World;
const S = 0.05, NX = Math.round(W / S), NY = Math.round(H / S), DIAG = Math.SQRT2;
let cost = null, fields = new Map(), berth = 0;
/* two charts: one for the autopilot, which corrects for the tide as it goes, and one that keeps further off the land, for a course that you steer yourself. Only the numbers for the second are different */
let other = { cost: null, fields: new Map(), berth: 1 };
const swap = () => { const was = { cost, fields, berth }; ({ cost, fields, berth } = other); other = was; };
function wide(x, y, id) { swap(); try { return path(x, y, id); } finally { swap(); } }
/* what each square costs to cross: 0 can't be crossed, 1 is open water, more is close to something hard */
function survey() {
  cost = new Float32Array(NX * NY);
  for (let j = 1; j < NY - 1; j++) for (let i = 1; i < NX - 1; i++) {
    const x = (i + 0.5) * S, y = (j + 0.5) * S; if (elevAt(x, y) > -3) continue; const off = Math.abs(x - 8.7) < 0.5 && Math.abs(y - 5.3) < 0.5 ? offPier(x, y) : 1; if (off < 0.028) continue; let c = off < 0.06 ? 4 : 1;
    for (let a = 0; a < 12; a++) { const s = Math.sin(a * Math.PI / 6), k = Math.cos(a * Math.PI / 6); if (elevAt(x + s * 0.08, y + k * 0.08) > -3) { c = 9; break; } if (elevAt(x + s * 0.17, y + k * 0.17) > -3) c = Math.max(c, berth ? 5 : 3); else if (berth && c < 3 && elevAt(x + s * 0.3, y + k * 0.3) > -3) c = 3; else if (berth && c < 2 && elevAt(x + s * 0.42, y + k * 0.42) > -3) c = 2; }
    cost[j * NX + i] = c;
  }
}
/* the cheapest way to a harbour, or to any point given as [x, y], from every square at once: next[] says which square to go to */
function field(id) {
  if (fields.has(id)) return fields.get(id); for (const k of fields.keys()) if (Array.isArray(k)) fields.delete(k);      // only the last point is kept
  if (!cost) survey();
  const [px, py] = Array.isArray(id) ? id : way(id).gate, P = { x: px, y: py }, d = new Float64Array(NX * NY).fill(1e9), next = new Int32Array(NX * NY).fill(-1), heap = [], push = (v, k) => { let n = heap.length; heap.push([v, k]); while (n) { const p = (n - 1) >> 1; if (heap[p][0] <= heap[n][0]) break; [heap[p], heap[n]] = [heap[n], heap[p]]; n = p; } }, pop = () => { const top = heap[0], end = heap.pop(); if (heap.length) { heap[0] = end; let n = 0; for (;;) { let m = n, a = 2 * n + 1; if (a < heap.length && heap[a][0] < heap[m][0]) m = a; if (a + 1 < heap.length && heap[a + 1][0] < heap[m][0]) m = a + 1; if (m === n) break; [heap[m], heap[n]] = [heap[n], heap[m]]; n = m; } } return top; };
  const home = Math.floor(P.y / S) * NX + Math.floor(P.x / S); d[home] = 0; push(0, home);
  while (heap.length) {
    const [v, k] = pop(); if (v > d[k]) continue; const i = k % NX, j = (k - i) / NX, x = (i + 0.5) * S, y = (j + 0.5) * S, wall = offPier(x, y) < 0.1;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { if (!a && !b) continue; const m = (j + b) * NX + i + a, c = cost[m]; if (!c) continue; if (wall && through(x, y, x + a * S, y + b * S) >= 0) continue; const e = v + S * (a && b ? DIAG : 1) * c; if (e < d[m] - 1e-6) { d[m] = e; next[m] = k; push(e, m); } }
  }
  const f = { d, next, P, home }; fields.set(id, f); return f;
}
const at = (x, y) => Math.floor(y / S) * NX + Math.floor(x / S);
/* can you go straight from one point to another without getting closer to anything than the worst of the way round? */
function clear(x0, y0, x1, y1, worst) { if (through(x0, y0, x1, y1) >= 0) return false; const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 0.02); for (let i = 1; i < n; i++) { const c = cost[at(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n)]; if (!c || c > worst) return false; } return true; }
/* is there room for the boat all along a straight line? */
function open(x0, y0, x1, y1, m) { const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 0.008), r0 = Math.min(m, room(x0, y0) * 0.95); for (let i = 1; i <= n; i++) if (room(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n) < (i === n ? Math.min(m, 24) : r0)) return false; return true; }
/* the way, as a few straight legs: to the outer buoys, then up the channel to the landing. If you're already part of the way in, it starts from there */
function path(x, y, id) {
  if (Array.isArray(id)) return open(x, y, ...id, 40) ? [id] : toGate(x, y, id);
  const w = way(id), n = w.pts.length; for (let i = n - 1; i > 0; i--) { const [a, b] = w.pts[i - 1], [c, d] = w.pts[i], l = Math.hypot(c - a, d - b), u = [(c - a) / l, (d - b) / l], t = (x - a) * u[0] + (y - b) * u[1], off = Math.abs((x - a) * u[1] - (y - b) * u[0]); if (t > -0.01 && t < l + 0.05 && off < 0.05 && open(x, y, c, d, 24)) return w.pts.slice(i); }
  if (Math.hypot(x - w.end[0], y - w.end[1]) < 0.3) for (let i = n - 1; i > 0; i--) if (open(x, y, ...w.pts[i], 40)) return w.pts.slice(i);
  return [...toGate(x, y, id), ...w.pts.slice(1)];
}
/* out of a tight corner, such as an inlet too narrow for the big grid: feel the way along a finer one until there's open water */
function creep(x, y, f) {
  const Z = 0.012, w = Math.round(W / Z), key = (i, j) => j * w + i, from = new Map(), i0 = Math.round(x / Z), j0 = Math.round(y / Z), q = [[i0, j0]]; from.set(key(i0, j0), -1); const tight = Math.min(15, room(x, y) * 0.8);
  for (let n = 0; n < q.length && n < 24000; n++) {
    const [i, j] = q[n], px = i * Z, py = j * Z; if (n && f.next[at(px, py)] >= 0 && room(px, py) > 45) { const pts = []; let k = key(i, j); while (k >= 0) { pts.push([(k % w) * Z, Math.floor(k / w) * Z]); k = from.get(k); } pts.reverse(); pts[0] = [x, y]; const out = []; let a = 0; while (a < pts.length - 1) { let b = a + 1; for (let m = pts.length - 1; m > a + 1; m--) if (open(...pts[a], ...pts[m], 15)) { b = m; break; } out.push(pts[b]); a = b; } return out; }
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) { const m = i + a, o = j + b, k = key(m, o); if (m < 1 || o < 1 || m >= w - 1 || o * Z > H - 0.02 || from.has(k) || room(m * Z, o * Z) < tight) continue; from.set(k, key(i, j)); q.push([m, o]); }
  }
  return null;
}
function toGate(x, y, id) {
  const p = follow(x, y, id); if (open(x, y, ...p[0], 9)) return p; const out = creep(x, y, field(id)); if (!out) return p; const e = out[out.length - 1]; return [...out, ...follow(e[0], e[1], id)];
}
function follow(x, y, id) {
  const f = field(id), P = f.P; let k = at(x, y);
  if (k !== f.home && f.next[k] < 0) { let best = -1, bd = 1e9; for (let b = -8; b <= 8; b++) for (let a = -8; a <= 8; a++) { const m = k + b * NX + a; if (m >= 0 && m < f.next.length && f.next[m] >= 0) { const v = Math.hypot(a, b); if (v < bd + 40) { const w = v + (open(x, y, (m % NX + 0.5) * S, (Math.floor(m / NX) + 0.5) * S, 9) ? 0 : 40); if (w < bd) { bd = w; best = m; } } } } if (best < 0) return [[P.x, P.y]]; k = best; }
  const pts = [[x, y]]; let guard = 0; while (k !== f.home && k >= 0 && guard++ < 2000) { pts.push([(k % NX + 0.5) * S, (Math.floor(k / NX) + 0.5) * S]); k = f.next[k]; } pts.push([P.x, P.y]);
  const out = []; let i = 0; while (i < pts.length - 1) { let j = Math.min(pts.length - 1, i + 1), worst = 1; for (let n = i + 1, w = 1; n < pts.length; n++) { w = Math.max(w, cost[at(...pts[n])] || 9); if (clear(...pts[i], ...pts[n], w)) { j = n; worst = w; } } out.push(pts[j]); i = j; } return out;
}
/* can a point be reached by water from here? */
const reaches = (x, y, p) => { if (p[0] < 0.1 || p[1] < 0.1 || p[0] > W - 0.1 || p[1] > H - 0.1 || room(...p) < 40 || elevAt(...p) > -3) return false; const f = field(p); for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) { const k = at(x, y) + b * NX + a; if (k === f.home || f.next[k] >= 0) return true; } return open(x, y, ...p, 9); };
const length = (x, y, way) => { let d = 0; for (const [a, b] of way) { d += Math.hypot(a - x, b - y); x = a; y = b; } return d; };
window.Route = { wide, open, reaches, toGate, path, length, field };
})();
