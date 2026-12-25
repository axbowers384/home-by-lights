/* life.js: who and what is about. The other boats and their lights, the cargo and passengers on your deck, and the people on the landings.
   Works out where everything is each frame; fine.js and sea.js draw it. Boat space is metres from the middle of your boat (x right, y ahead, z up); the rest is world metres. */
(function () {
'use strict';
const { M, D2R, PLACES, elevAt, bearing, dist, norm360, dock, way, room, hash } = window.World, { parts, forJob, HOUSE, railing, string, BULB } = window.Props, TALL = 1.4;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ease = t => t * t * (3 - 2 * t), turn = (a, b) => ((b - a + 540) % 360) - 180;
/* 4x4s, by column */
const mat = (x, y, z, ang = 0) => { const c = Math.cos(ang), s = Math.sin(ang); return [c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, x, y, z, 1]; };
const mul4 = (a, b) => { const o = new Array(16).fill(0); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; };
const tilt = (rx, ry, rz, at) => { const [a, b] = [Math.cos(rx), Math.sin(rx)], [c, d] = [Math.cos(ry), Math.sin(ry)], [e, f] = [Math.cos(rz), Math.sin(rz)], m = [e * c, f * c, -d, 0, e * d * b - f * a, f * d * b + e * a, c * b, 0, e * d * a + f * b, f * d * a - e * b, c * a, 0, 0, 0, 0, 1]; if (at) { const [x, y, z] = at; m[12] = x - (m[0] * x + m[4] * y + m[8] * z); m[13] = y - (m[1] * x + m[5] * y + m[9] * z); m[14] = z - (m[2] * x + m[6] * y + m[10] * z); } return m; };
const apply = (m, p) => [m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]];
/* something that wanders smoothly between -1 and 1 */
const drift = (t, seed) => { const n = k => hash(Math.floor(t) + k, seed, 91) * 2 - 1, f = ease(t - Math.floor(t)); return n(0) * (1 - f) + n(1) * f; };

/* ================= other boats ================= */
const W = [1, .88, .66], R = [1, .06, .03], GR = [.05, 1, .42];
/* lights: x, y, z on the ship, colour, how far it carries in miles, and the arc it shows over, in degrees from dead ahead */
const SHIPS = { ferry: { len: 46, lights: [[0, 8.6, 15.6, W, 5, -112, 112], [0, -12.3, 13.6, W, 5, -112, 112], [-3.7, 7, 9, R, 3, -112, 2], [3.7, 7, 9, GR, 3, -2, 112], [0, -22.6, 5, W, 3, 112, 248]] },
  coaster: { len: 58, lights: [[0, 13.5, 11.7, W, 5, -112, 112], [0, -21, 15.4, W, 5, -112, 112], [-3.4, -19, 9.6, R, 3, -112, 2], [3.4, -19, 9.6, GR, 3, -2, 112], [0, -28.6, 4.4, W, 3, 112, 248]] },
  fisher: { len: 15, lights: [[0, -3.4, 8.3, W, 4, -112, 112], [-1.4, -3, 4.4, R, 2, -112, 2], [1.4, -3, 4.4, GR, 2, -2, 112], [0, -7.4, 2.6, W, 2, 112, 248]] } };
let fleet = null;
function build() {
  const cut = (pts, x, y, off) => { let left = window.Route.length(x, y, pts) - off; const out = []; for (const [a, b] of pts) { const d = Math.hypot(a - x, b - y); if (d >= left) { const f = d ? left / d : 0; out.push([x + (a - x) * f, y + (b - y) * f]); return out; } out.push([a, b]); left -= d; x = a; y = b; } return out; };
  const timed = (legs, kn, wait) => { let t = 0; const k = []; for (const leg of legs) { let [x, y] = leg[0]; k.push([t, x, y]); for (const [a, b] of leg.slice(1)) { t += Math.hypot(a - x, b - y) / kn; x = a; y = b; k.push([t, x, y]); } t += wait; k.push([t, x, y]); } return { k, T: t }; };
  /* the ferry calls everywhere, lying off each harbour for a quarter of an hour */
  /* well out, and to one side, so as not to block anyone's way in */
  const off = id => { const w = way(id), a = w.out * D2R, at = s => [w.gate[0] + Math.sin(a) * 0.12 + Math.cos(a) * 0.24 * s, w.gate[1] + Math.cos(a) * 0.12 - Math.sin(a) * 0.24 * s], [p, q] = [at(1), at(-1)]; return room(...p) > room(...q) ? p : q; };
  const call = ['enough', 'nearly', 'aunts', 'biscuit', 'thoughts', 'interim', 'far'], legs = []; let at = null; for (const id of [...call, 'enough']) { const o = id === 'enough' ? 0.62 : 0.3; if (!at) { const P = PLACES.find(p => p.id === id); at = off(id); continue; } const p = cut(window.Route.toGate(...at, id), ...at, 0.12); legs.push([at, ...p, off(id)]); at = off(id); }
  const there = pts => [pts, pts.slice().reverse()];
  fleet = [{ id: 'ferry', kind: 'ferry', name: 'The ferry', ...timed(legs, 11, 0.25), from: 0.3 },
    { id: 'f1', kind: 'fisher', name: 'A fishing boat', ...timed(there([[4.0, 5.3], [5.4, 4.6], [5.9, 5.0]]), 3.2, 0.1), from: 0.2 }, { id: 'f2', kind: 'fisher', name: 'A fishing boat', ...timed(there([[2.2, 3.1], [3.6, 2.9], [4.3, 2.5]]), 3.4, 0.1), from: 0.7 }, { id: 'f3', kind: 'fisher', name: 'A fishing boat', ...timed(there([[8.1, 3.6], [7.3, 2.75], [6.6, 2.5]]), 3.0, 0.1), from: 0.4 },
    { id: 'coaster', kind: 'coaster', name: 'A cargo ship', ...timed(there([[-0.5, 0.45], [5.4, 0.5], [11.5, 0.7]]), 9, 1.2), from: 0.35 }, { id: 'coaster2', kind: 'coaster', name: 'A cargo ship', ...timed(there([[3.0, 8.4], [3.35, 6.6], [4.3, 4.5], [4.1, 2.6], [4.2, -0.4]]), 9.5, 1.5), from: 0.6 }];
}
function pose(v, h) { const T = v.T, t = ((h + v.from * T) % T + T) % T, k = v.k; let i = 0; while (i < k.length - 2 && k[i + 1][0] <= t) i++; const a = k[i], b = k[i + 1], f = b[0] > a[0] ? (t - a[0]) / (b[0] - a[0]) : 0; return [a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f]; }
const ships = [];
/* where they all are. They keep out of your way */
function traffic(h, x, y) {
  if (!fleet) build(); ships.length = 0;
  for (const v of fleet) {
    let [a, b] = pose(v, h); const e = 0.012, [c, d] = pose(v, h - e), [m, n] = pose(v, h + e), go = Math.hypot(m - c, n - d); if (a < -0.3 || a > 11.3 || b < -0.3 || b > 8.3) { v.hd = undefined; continue; }
    if (go > 0.004) v.want = bearing(c, d, m, n); if (v.hd === undefined) v.hd = v.want || 0; v.hd = norm360(v.hd + clamp(turn(v.hd, v.want || 0), -2.5, 2.5));
    const q = Math.hypot(a - x, b - y); if (q < 0.24) { const w = 0.085 + q * 0.155 / 0.24, u = q > 1e-4 ? [(a - x) / q, (b - y) / q] : [1, 0]; a = x + u[0] * w; b = y + u[1] * w; }
    ships.push({ id: v.id, kind: v.kind, name: v.name, x: a, y: b, d: Math.hypot(a - x, b - y), hd: v.hd, moving: go > 0.004 });
  }
  return ships;
}
/* which one is in the sight, and which way she's going, as her lights show it */
function inSight(x, y, az, tol, vis) {
  let best = null, bd = tol; for (const s of ships) { if (s.d > 4.2 * vis) continue; const a = Math.abs(turn(az, bearing(x, y, s.x, s.y))), wide = Math.atan(SHIPS[s.kind].len / 2 / (s.d * M)) / D2R; if (a < bd + wide) { bd = a; best = s; } } if (!best) return null;
  const rel = turn(best.hd, bearing(best.x, best.y, x, y)); return { ship: best, text: `${best.name}, ${!best.moving ? 'stopped' : Math.abs(rel) < 22 ? 'red and green: coming towards you' : rel > 112 || rel < -112 ? 'white only: going away' : rel < 0 ? 'red light: going left' : 'green light: going right'}` };
}

/* ================= your deck and the landings ================= */
const actors = new Map(); let lastT = null;
const deckZ = (x, y) => y < 1.85 ? 0.03 : 0.80 + 0.52 * ((y + 3.4) / 8) ** 2.1 - 0.035 + 0.075 * (1 - (x / 0.95) ** 2);
/* foredeck first, where you can see them, then the well */
const SPOTS = [[0.52, 2.38], [-0.52, 2.38], [0, 3.02], [0.55, 1.22], [-0.55, 1.22], [0.06, 1.0], [0.55, 0.45], [-0.55, 0.45], [0, 3.55], [-0.2, 0.3]], LONG = { ladder: 1, timber: 1, mattress: 1, bicycle: 1 };
function stow(jobs) {
  const free = SPOTS.map(() => true), out = new Map(), take = i => { if (i < 0) return SPOTS[SPOTS.length - 1]; free[i] = false; return SPOTS[i]; }, any = () => take(free.indexOf(true));
  const all = jobs.map(j => ({ j, q: forJob(j) }));
  for (const { j, q } of all) if (q.kind === 'sofa') { out.set(j.n, [{ at: [0, 2.42], ang: Math.PI }]); free[0] = free[1] = false; }
  for (const { j, q } of all) if (LONG[q.kind]) { const s = free[2] ? take(2) : take(5); out.set(j.n, [{ at: [q.kind === 'bicycle' ? s[0] + 0.05 : s[0], s[1] - (q.kind === 'mattress' ? 0.25 : 0)], ang: 0 }]); }
  for (const { j, q } of all) if (q.folk) out.set(j.n, q.folk.map((_, i) => { const at = any(); return { at, ang: (at[0] > 0 ? -1 : 1) * (0.25 + 0.5 * hash(j.n, i, 3)) }; }));
  for (const { j, q } of all) if (!out.has(j.n) && j.live) { const at = any(); out.set(j.n, [{ at, ang: (hash(j.n, 1, 3) - 0.5) * 2.4 }]); }
  for (const { j } of all) if (!out.has(j.n)) { const at = any(); out.set(j.n, [{ at, ang: (hash(j.n, 1, 3) - 0.5) * 1.1 }]); }
  return out;
}
/* parts with a little life in them. o: {t, seed, pit, rol, walk, look} */
function living(kind, base, o, push) {
  const P = parts(kind), n = o.seed, t = o.t, person = !!window.Props.CAST[kind.replace('sit_', '')], still = o.still; let body = base;
  if (person) { const w = o.walk ? Math.abs(Math.sin(t * 7)) * 0.035 : 0, sway = still ? 0 : 1; body = mul4(base, tilt(-(o.pit || 0) * 0.75 + drift(t * 0.45, n) * 0.022 * sway, -(o.rol || 0) * 0.75 + drift(t * 0.4 + 9, n) * 0.022 * sway, 0)); body[14] += w; }
  if (kind === 'goose' && !still) { const a = t * 0.35 + n, r = 0.16 * (0.5 + 0.5 * drift(t * 0.2, n + 4)); body = mul4(base, mul4(mat(Math.cos(a) * r, Math.sin(a) * r, 0, a + 1.4), tilt(0, Math.sin(t * 6) * 0.07, 0))); }
  if (kind === 'sheep') body = mul4(base, tilt(-(o.pit || 0) * 0.4, -(o.rol || 0) * 0.5, still ? 0 : drift(t * 0.12, n) * 0.35));
  P.forEach((p, i) => {
    let m = body; if (!still) {
      if (p.name === 'head') { const yaw = o.look !== undefined ? clamp(o.look, -1.2, 1.2) + drift(t * 0.3, n + 2) * 0.12 : drift(t * 0.32, n + 2) * (kind === 'palm' ? 0.05 : 0.95), nod = kind === 'palm' ? drift(t * 0.9, n) * 0.06 : drift(t * 0.5, n + 5) * (kind === 'goose' ? 0.45 : 0.14); m = mul4(body, tilt(nod, 0, yaw, p.at)); }
      if (p.name === 'tail') m = mul4(body, tilt(0, 0, drift(t * 0.8, n) * 0.5, p.at));
      if ((p.name === 'armR' || p.name === 'extra') && o.wave) m = mul4(body, tilt(Math.sin(t * 2.2) * 0.07 * o.wave, Math.sin(t * 1.7) * 0.10 * o.wave, 0, P.find(q => q.name === 'armR').at));
      if ((p.name === 'armR' || p.name === 'armL') && o.walk) m = mul4(body, tilt(Math.sin(t * 7 + (p.name === 'armR' ? 0 : 3)) * 0.35, 0, 0, p.at));
    }
    push(kind, i, m);
  });
}
const GREET = { enough: 'hand1', thoughts: 'hand3', interim: 'hand2', biscuit: 'hand3', aunts: 'sis1', nearly: 'hand1', far: 'keeper' };
const frameOf = Q => [Q.rx, Q.ry, 0, 0, Q.dx, Q.dy, 0, 0, 0, 0, 1, 0, Q.E[0], Q.E[1], Q.deck, 1];          // the landing's own measurements: right, along, up from its outer end
function homely(id) { const P = PLACES.find(p => p.id === id), h = P.homes[0]; return [h[0] * M, h[1] * M]; }
let wedString = null;

/* everything for this frame. o: {G, T, gear, t, dt, motion:{pit,rol,heave}, house, calm} */
function scene(o) {
  const { G, T, t, dt } = o, aboard = [], ashore = [], lights = [], gear = o.gear || {}, mo = o.motion || { pit: 0, rol: 0, heave: 0 }, bx = G.x * M, by = G.y * M, hd = G.heading * D2R; let lantern = null; if (T !== lastT) { lastT = T; actors.clear(); }
  const boatM = [Math.cos(hd), -Math.sin(hd), 0, 0, Math.sin(hd), Math.cos(hd), 0, 0, 0, 0, 1, 0, bx, by, mo.heave, 1], onDeck = (k, i, m) => aboard.push({ k, i, m }), onLand = (k, i, m, big) => ashore.push({ k, i, m, big }); let wake = null;
  const moored = G.phase === 'quay' || G.phase === 'home', asleep = G.hours >= 24.3;
  /* --- the jobs --- */
  const inHand = T ? [...T.aboard, ...(G.phase === 'quay' ? T.offers.filter(j => j.taken && j.from === T.at) : [])] : [], spots = stow(inHand), seen = new Set();
  const want = (j, where, extra) => { const key = j.n + (j.id || j.tag); seen.add(key); let a = actors.get(key); if (!a) { a = { j, q: forJob(j), from: null, t0: 0, where: '' }; a.fresh = 1; actors.set(key, a); } if (a.where !== where) { if (a.where && !a.fresh) { a.from = a.now; a.t0 = t + (extra || 0); a.hush = !!a.q.folk; } a.where = where; } return a; };
  if (T && (G.phase === 'quay' || G.phase === 'truth')) {
    (T.landed || []).forEach((j, i) => { const a = want(j, 'land' + T.at, (o.dockIn || 0) + 0.5 + i * 0.8); a.spot = [0.45 - (i % 2) * 0.55, 5.6 + i * 1.15]; });
    T.offers.filter(j => j.from === T.at && !j.taken).forEach((j, i) => { const a = want(j, 'wait' + T.at, 0); a.spot = [0.55 - (i % 2) * 0.75, 6.4 + (T.landed || []).length * 0.9 + i * 1.5]; });
  }
  for (const j of inHand) want(j, 'boat', 0);
  for (const [n, a] of actors) if (!seen.has(n) && t > a.t0 + 2) actors.delete(n);
  const Q = T && dock(T.at), F = Q && frameOf(Q);
  for (const a of actors.values()) {
    const kinds = a.q.folk || [a.q.kind]; a.now = a.now || []; const move = a.from ? clamp((t - a.t0) / 1.7, 0, 1) : 1; a.fresh = 0;
    kinds.forEach((kind, i) => {
      let M4, local = null; if (a.from && a.loc && a.where !== 'boat' && t < a.t0) { local = a.loc[i]; living(a.q.folk ? 'sit_' + kind : kind, local, { t: t + i * 3.7, seed: a.j.n * 7 + i, still: o.calm, pit: mo.pit, rol: mo.rol }, onDeck); a.from[i] = a.now[i] = mul4(boatM, local); return; }
      if (a.where === 'boat') { const s = (spots.get(a.j.n) || [])[i] || { at: [0, 0.3], ang: 0 }; local = mat(s.at[0], s.at[1], deckZ(...s.at), s.ang); M4 = mul4(boatM, local); (a.loc = a.loc || [])[i] = local; } else { const s = a.spot || [0, 6]; M4 = mul4(F, mat(s[0] + (i % 2) * 0.62 - 0.1, s[1] + Math.floor(i / 2) * 0.7 + i * 0.12, 0, a.q.folk ? Math.PI * 0.75 + hash(a.j.n, i, 8) * 0.9 : hash(a.j.n, i, 8) * 3)); }
      const opt = { t: t + i * 3.7, seed: a.j.n * 7 + i, still: o.calm }; if (move < 1 && a.from[i]) { const f = ease(move), A = a.from[i], x = A[12] + (M4[12] - A[12]) * f, y = A[13] + (M4[13] - A[13]) * f, z = A[14] + (M4[14] - A[14]) * f + Math.sin(f * Math.PI) * (a.q.folk ? 0.12 : 0.45); const g = M4.slice(); g[12] = x; g[13] = y; g[14] = z; a.now[i] = g; living(kind, g, { ...opt, walk: a.q.folk ? 1 : 0 }, onLand); return; }
      if (move >= 1 && i === kinds.length - 1) { if (a.from && !a.hush) window.Sound.putDown(); a.from = null; } a.now[i] = M4.slice(); if (local) living(a.q.folk ? 'sit_' + kind : kind, local, { ...opt, pit: mo.pit, rol: mo.rol }, onDeck); else living(kind, M4, opt, onLand);
    });
  }
  /* --- whoever's meeting you, with a lantern --- */
  for (const P of PLACES) {
    const D = dock(P.id), d = Math.hypot(D.E[0] - bx, D.E[1] - by); if (d > 1500) continue; const f = frameOf(D), wedding = P.id === 'far' && T && (T.vows || T.wed === T.night);
    if (!asleep || (moored && G.to === P.id && G.hours < 24.6)) { const at = [-0.35, 3.7], w = apply(f, [at[0], at[1], 0]), helm = apply(boatM, [0, -2.2, 0]), look = Math.atan2(-(helm[0] - w[0]), helm[1] - w[1]), base = mat(w[0], w[1], w[2], look), wave = d < 160 ? 1.6 : 1; living(GREET[P.id], base, { t, seed: P.id.length * 13, look: 0, wave, still: o.calm }, onLand); const p = apply(base, GREET[P.id] === 'sis1' ? [0.3, 0.32, 1.3] : [0.30 + Math.sin(t * 1.7) * 0.05 * wave, 0.32, 1.35]); if (GREET[P.id] !== 'sis1') lights.push({ p, c: [1, .62, .24], k: 1, r: 2.2, soft: 60 }); if (!lantern || d < lantern.d) lantern = { p, d, k: 1 }; }
    if (wedding) {
      if (!wedString) { const pts = []; for (let i = 0; i <= 6; i++) pts.push([i % 2 ? -1.1 : 1.1, i * 5.2, 2.75 + (i % 2) * 0.1]); wedString = string(pts, 0.42); window.Props.KINDS.wedlights = () => [{ name: 'body', data: wedString.data, at: [0, 0, 0] }]; }
      onLand('wedlights', 0, f); if (d < 900) for (const b of wedString.bulbs) lights.push({ p: apply(f, b), c: BULB[b[3]], k: 0.16, r: 0.7, soft: 30, dry: 1 });
      const here = ['groom', 'bride', 'band', 'guests', 'cake'].filter(w => T.done[w] && !(T.landed || []).some(j => j.id === w)); let n = 0; for (const w of here) { const q = forJob({ id: w }); for (const k of q.folk || [q.kind]) { const m = mul4(f, mat(0.75 - (n % 3) * 0.72, 9.5 + Math.floor(n / 3) * 1.0, 0, Math.PI * (0.8 + 0.4 * hash(n, 2, 8)))); living(k, m, { t: t * (T.married && k.startsWith('fidd') ? 2.2 : 1), seed: n + 50, still: o.calm }, onLand); n++; } }
    }
  }
  /* --- the buoys that mark the way in. Where you're bound, a brighter flash runs up the channel towards the landing --- */
  for (const P of PLACES) {
    const w = way(P.id); if (dist(G.x, G.y, ...w.gate) > 1.7) continue; const bound = P.id === G.to, n = w.pairs.length;
    w.pairs.forEach((q, i) => { for (const [at, kind, c] of [[q.l, 'redmark', R], [q.r, 'greenmark', GR]]) { const x = at[0] * M, y = at[1] * M, d = Math.hypot(x - bx, y - by), z = o.calm ? 0 : Math.sin(t * 0.9 + x * 0.1) * 0.12; if (d < 900) onLand(kind, 0, mul4(mat(x, y, z), tilt(o.calm ? 0 : Math.sin(t * 0.8 + y) * 0.07, o.calm ? 0 : Math.sin(t * 0.67 + x) * 0.07, 0)), 1); const run = o.calm ? 0.5 : Math.max(0, 1 - Math.abs(((t * 0.8 - i / (n + 1)) % 1 + 1) % 1 - 0.15) / 0.15); lights.push({ p: [x, y, 2.5 + z], c, k: bound ? 0.62 + 0.75 * run : 0.5, r: 2.6, soft: 200 }); } });
  }
  /* --- things money bought, and what the deliveries changed --- */
  const steer = clamp(turn(G.heading, G.want), -40, 40);
  if (gear.cat) { const m = o.house ? mul4(mat(-0.53, -1.375, HOUSE.dash, 0.12), [0.84, 0, 0, 0, 0, 0.84, 0, 0, 0, 0, 0.84, 0, 0, 0, 0, 1]) : mat(-0.12, 2.2, 1.21, -0.2); living('shipcat', m, { t, seed: 77, still: o.calm }, onDeck); }
  if (gear.bulbs) { onDeck('bulbs', 0, mat(0, 0, 0)); }
  if (gear.spot) onDeck('spot', 0, mul4(o.house ? mat(0, HOUSE.front + 0.1, HOUSE.roof + 0.035) : mat(0, 3.62, 1.42), tilt(0, 0, -clamp(turn(G.heading, o.az), -75, 75) * D2R)));
  if (o.house) { onDeck('house', 0, mat(0, 0, 0)); const P = parts('house'); onDeck('house', 1, tilt(0, 0, hd, P[1].at)); onDeck('house', 2, tilt((1 - G.throttle) * 0.55, 0, 0, P[2].at)); onDeck('house', 3, tilt(0, -steer * 0.05 + (o.calm ? 0 : drift(t * 0.7, 5) * 0.12), 0, P[3].at)); onDeck('house', 4, mat(0, 0, 0)); onDeck('house', 5, mat(0, 0, 0)); }
  if (T && T.done.flour) { const [hx, hy] = homely('biscuit'), d = Math.hypot(hx - bx, hy - by); if (d < 9000) for (let i = 0; i < 7; i++) { const a = i * 2.4, x = hx + Math.cos(a) * 26, y = hy + Math.sin(a) * 26; lights.push({ p: [x, y, Math.max(3, elevAt(x / M, y / M) * TALL) + 3], c: T.done.batch && i % 2 ? BULB[i % 4].map(v => v * .5) : [1, .62, .26], k: 0.28, r: 0.9, soft: 25, dry: 1 }); } }
  /* --- the fleet --- */
  for (const s of ships) {
    if (s.d > 6) continue; const K = SHIPS[s.kind], a = -s.hd * D2R, roll = o.calm ? 0 : Math.sin(t * 0.7 + s.x * 9) * (s.kind === 'fisher' ? 0.07 : 0.018), m = mul4(mat(s.x * M, s.y * M, 0, a), tilt(o.calm ? 0 : Math.sin(t * 0.55 + s.y * 7) * 0.02, roll, 0)); if (s.d < 3) onLand(s.kind, 0, m, 1); if (s.moving && s.d < 1 && (!wake || s.d < wake.d)) wake = { d: s.d, x: s.x * M, y: s.y * M, a: s.hd * D2R, len: K.len, beam: s.kind === 'fisher' ? 4.6 : 10 };
    const rel = turn(s.hd, bearing(s.x, s.y, G.x, G.y)); for (const [x, y, z, c, far, a0, a1] of K.lights) { const w = a0 >= 0 && a1 > 180 ? (rel < 0 ? rel + 360 : rel) : rel; if (w < a0 || w > a1) continue; lights.push({ p: apply(m, [x, y, z]), c, k: 1, r: far, soft: 200 }); }
    if (s.kind === 'ferry' && s.d < 3) for (let i = 0; i < 6; i++) lights.push({ p: apply(m, [i % 2 ? 4.5 : -4.5, -13 + i * 4.6, 4.4]), c: [1, .7, .38], k: 0.4, r: 1.2, soft: 14 });
  }
  if (gear.bulbs) for (const b of railing().bulbs) lights.push({ boat: b, c: BULB[b[3]], k: 0.05, r: 0.35, soft: 30, dry: 1 });
  return { aboard, ashore, lights, lantern, wake };
}
window.Life = { traffic, inSight, scene, ships, stow, SHIPS, reset() { actors.clear(); }, nearest: () => ships.reduce((a, s) => Math.min(a, s.d), 9) };
})();
