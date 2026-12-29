/* folk.js: the people, in full detail. Their faces, clothes and movements were photographed and recorded from real people, in Microsoft's Rocketbox library (MIT licence: models/folk/LICENSE.txt); tools/people/rocketbox/ gets them ready for the game.
   life.js and crew.js still decide who stands where, which way they look, and what their hands and feet are doing, as the turned parts of a simple figure. pose() makes a real body do the same: a recorded clip for the way it stands and breathes, then arms and legs bent to reach whatever the simple figure reaches.
   A bone's turn is always measured from the way they were photographed, standing with their arms out, so every bone starts at no turn at all. If a file can't be had, fine.js draws the simpler people from people.js */
(function () {
'use strict';
const HERE = typeof document === 'undefined' ? '' : document.currentScript && document.currentScript.src || document.baseURI;
const { sin, cos, abs, min, max, hypot, atan2, sqrt, acos, floor, exp, PI } = Math, clamp = (v, a = 0, b = 1) => min(b, max(a, v)), lerp = (a, b, t) => a + (b - a) * t, step = (a, b, v) => { v = clamp((v - a) / (b - a)); return v * v * (3 - 2 * v); }, hash = (a, b = 0) => { const v = sin(a * 127.1 + b * 311.7) * 43758.5453; return v - floor(v); };
const N = 57, PEL = 0, NECK = 4, HEAD = 5, ARM = [7, 11], LEG = [14, 18], JAW = 22, EYES = [23, 24], LIDS = [25, 26], FING = 27;

/* ---------- who's who ---------- */
/* a: which person. top, bot, foot: what colour to dye their clothes, and how thoroughly. hat, and its colour. l, r: what each hand is doing when they stand about. s: how tall, against the model */
const K = { navy: [.017, .024, .040], ochre: [.155, .092, .030], red: [.062, .017, .015], green: [.026, .040, .027], brown: [.052, .032, .020], black: [.0075, .0075, .0085], grey: [.075, .074, .070], plum: [.042, .018, .032], tan: [.105, .078, .050], cream: [.27, .235, .175], blue: [.032, .050, .075], dark: [.014, .013, .013], rust: [.13, .045, .020], slate: [.040, .046, .054] };
const T = (c, k = .9) => [...K[c], k], UP = { r: 'up' }, HOLD = { l: 'hold', r: 'hold' };
const WHO = {
  quill: { a: 'm05', top: T('slate', .72), bot: T('dark'), foot: T('brown'), hat: 'cap', hc: K.navy, ...UP }, ned: { a: 'gm', top: T('ochre', .85), bot: T('dark'), foot: T('dark'), hat: 'wool', hc: K.navy, ...UP }, ted: { a: 'gm', top: T('red', .85), bot: T('navy'), foot: T('dark'), hat: 'cap', hc: K.dark, ...UP },
  tam: { a: 'm12', top: T('green', .8), bot: T('dark', .8), foot: T('dark'), hat: 'wool', hc: K.red, ...UP }, una: { a: 'f04', top: T('ochre', .8), bot: T('navy', .7), foot: T('dark'), hat: 'wool', hc: K.cream, ...UP, s: 1 }, maud: { a: 'bf2', top: T('black'), bot: T('black'), foot: T('black'), hat: 'brim', hc: K.black, hair: [.46, .45, .43, .92], ...UP, s: .95 },
  swimmer: { a: 'bf2', top: T('navy', 1), bot: T('navy', 1), foot: T('dark'), hat: 'wool', hc: K.red, hair: [.46, .45, .43, .92], s: .95 }, iain: { a: 'm03', bot: T('dark', .5), foot: T('dark'), hat: 'wool', hc: K.navy, ...UP, s: 1.03 }, ivy: { a: 'f09', top: T('brown'), bot: T('grey', .6), foot: T('dark'), hat: 'wool', hc: K.blue, ...UP, s: 1.02 }, bet: { a: 'f07', top: T('brown'), bot: T('navy', .9), foot: T('brown'), hat: 'cap', hc: K.cream, ...UP, s: .97 },
  augusta: { a: 'bf3', top: T('plum'), bot: T('plum', .8), foot: T('black'), hat: 'brim', hc: K.black, s: .98 }, ruth: { a: 'f14', hold: [.085, .20, 1.0, 2], top: T('navy', .8), bot: T('dark', .6), foot: T('dark'), hat: 'wool', hc: K.ochre, ...HOLD }, daniel: { a: 'bm5', top: T('black', 1), bot: T('black', .9), foot: T('black'), ...HOLD },
  nan: { a: 'bf2', hold: [.085, .20, 1.0, 2], hair: [.42, .40, .37, .8], top: T('green', .8), bot: T('navy', .7), foot: T('dark'), ...HOLD, s: .93 }, porter1: { a: 'dm', top: T('navy', .8), bot: T('brown', 1), foot: T('dark'), s: 1.01 }, porter2: { a: 'm07', top: T('tan', .5), bot: T('navy', .8), foot: T('dark', .6), hat: 'cap', hc: K.grey }, porter3: { a: 'm06', top: T('blue', 1), bot: T('dark', .8), foot: T('dark'), hat: 'cap', hc: K.brown, s: .99 },
  tuner: { a: 'bm4', hold: [.218, .235, .93, 1], hat: 'brim', hc: K.brown, ...HOLD }, photo: { a: 'm02', hold: [.118, .235, 1.0, 1], top: T('grey', .75), foot: T('brown', .5), hat: 'brim', hc: K.dark, ...HOLD }, census: { a: 'f15', top: T('plum', 1), bot: T('black', .6), foot: T('black'), hat: 'brim', hc: K.plum, ...HOLD }, minister: { a: 'bm3', up: [0, .012, .075], top: T('black', 1), bot: T('black', .9), foot: T('black'), hat: 'brim', hc: K.black },
  guestA: { a: 'm02', top: T('cream', .6), bot: T('tan', .6), foot: T('brown', .6), hat: 'brim', hc: K.tan }, guestB: { a: 'f15', top: T('red', 1), bot: T('dark', .6), foot: T('black'), hat: 'brim', hc: K.cream, s: .97 }, patient: { a: 'm06', top: T('cream', 1), bot: T('grey', .6), foot: T('dark') }, groom: { a: 'bm1', ...HOLD }, bride: { a: 'f11', top: [.42, .38, .32, .95], bot: [.30, .27, .23, .8], foot: T('cream', .8), ...HOLD, s: .97 },
  mother: { a: 'f15', top: T('blue', 1), bot: T('navy', .8), foot: T('dark'), hat: 'brim', hc: K.navy, s: .96 }, fiddler: { a: 'm07', top: T('green', .7), bot: T('dark', .6), foot: T('brown', .5), hat: 'cap', hc: K.brown, l: 'fiddle', r: 'bow' }, fiddler2: { a: 'bm4', top: T('rust', .5), l: 'fiddle', r: 'bow' }, third: { a: 'm03', hat: 'brim', hc: K.grey },
  sis2: { a: 'f14', hold: [.105, .27, .985, 0], top: T('green', .8), bot: T('dark', .6), foot: T('dark'), hat: 'brim', hc: K.plum, ...HOLD, s: .95 }, sis3: { a: 'f09', top: T('navy', .8), bot: T('navy', .6), foot: T('dark'), hat: 'brim', hc: K.ochre, s: .94 }
};
const plain = k => k.replace('sit_', ''), who = k => WHO[plain(k)];

/* ---------- turns, as quaternions [x, y, z, w] ---------- */
const mul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]], inv = a => [-a[0], -a[1], -a[2], a[3]];
const nq = a => { const l = hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l, a[3] / l]; }, mixq = (a, b, t) => { const s = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3] < 0 ? -t : t; return nq([0, 1, 2, 3].map(i => a[i] * (1 - t) + b[i] * s)); };
const rot = (q, v) => { const [x, y, z, w] = q, tx = 2 * (y * v[2] - z * v[1]), ty = 2 * (z * v[0] - x * v[2]), tz = 2 * (x * v[1] - y * v[0]); return [v[0] + w * tx + y * tz - z * ty, v[1] + w * ty + z * tx - x * tz, v[2] + w * tz + x * ty - y * tx]; };
const about = (x, y, z, a) => { const s = sin(a / 2) / (hypot(x, y, z) || 1); return [x * s, y * s, z * s, cos(a / 2)]; }, add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = a => { const l = hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const arc = (a, b) => { a = unit(a); b = unit(b); const d = dot(a, b); if (d < -.9999) return about(...cross(a, abs(a[0]) < .8 ? [1, 0, 0] : [0, 1, 0]), PI); const c = cross(a, b); return nq([c[0], c[1], c[2], 1 + d]); };
/* the turn in a 4x4, and what two of them are to each other */
const turnOf = m => { const t = m[0] + m[5] + m[10]; if (t > 0) { const s = sqrt(t + 1) * 2; return nq([(m[6] - m[9]) / s, (m[8] - m[2]) / s, (m[1] - m[4]) / s, s / 4]); } if (m[0] > m[5] && m[0] > m[10]) { const s = sqrt(1 + m[0] - m[5] - m[10]) * 2; return nq([s / 4, (m[1] + m[4]) / s, (m[8] + m[2]) / s, (m[6] - m[9]) / s]); } if (m[5] > m[10]) { const s = sqrt(1 + m[5] - m[0] - m[10]) * 2; return nq([(m[1] + m[4]) / s, s / 4, (m[6] + m[9]) / s, (m[8] - m[2]) / s]); } const s = sqrt(1 + m[10] - m[0] - m[5]) * 2; return nq([(m[8] + m[2]) / s, (m[6] + m[9]) / s, s / 4, (m[1] - m[4]) / s]); };
const at = (m, p) => [m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]], back = (m, p) => { const d = [p[0] - m[12], p[1] - m[13], p[2] - m[14]]; return [m[0] * d[0] + m[1] * d[1] + m[2] * d[2], m[4] * d[0] + m[5] * d[1] + m[6] * d[2], m[8] * d[0] + m[9] * d[1] + m[10] * d[2]]; };

/* ---------- the recorded movements ---------- */
let moves = null;
const inflate = async r => new Uint8Array(await new Response(r.body.pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
const get = async f => { const r = await fetch(new URL('models/folk/' + f, HERE)); if (!r.ok) throw new Error(f + ' ' + r.status); return r; };
function readMoves(u) { const h = new DataView(u.buffer).getUint32(0, true), hd = JSON.parse(new TextDecoder().decode(u.subarray(4, 4 + h))), o = 4 + h, out = {}; for (const s of ['m', 'f']) { out[s] = { grip: hd[s].grip }; for (const n in hd[s]) if (n !== 'grip') { const c = hd[s][n]; out[s][n] = { n: c.n, fps: c.fps, len: c.n / c.fps, p: new Int16Array(u.buffer, o + c.at, c.n * 3), q: new Int16Array(u.buffer, o + c.at + c.n * 6, c.n * 27 * 4), f: new Int16Array(u.buffer, o + c.at + c.n * 6 + c.n * 216, 120) }; } } return out; }
/* one moment of a clip */
function moment(c, t) {
  const f = ((t * c.fps) % c.n + c.n) % c.n, i = floor(f), j = (i + 1) % c.n, u = f - i, q = new Array(N), G = b => { const o = b * 4 * c.n, e = k => [c.q[o + k], c.q[o + c.n + k], c.q[o + 2 * c.n + k], c.q[o + 3 * c.n + k]]; return mixq(e(i), e(j), u); }; for (let b = 0; b < 27; b++) q[b] = G(b);
  for (let b = 0; b < 30; b++) q[27 + b] = nq([c.f[b * 4], c.f[b * 4 + 1], c.f[b * 4 + 2], c.f[b * 4 + 3]]); return { q, p: [0, 1, 2].map(k => lerp(c.p[i * 3 + k], c.p[j * 3 + k], u) / 16000), h: [q[9], q[13]] };
}
const blend = (a, b, t) => t <= 0 ? a : t >= 1 ? b : { q: a.q.map((v, i) => mixq(v, b.q[i], t)), p: a.p.map((v, i) => lerp(v, b.p[i], t)), h: [0, 1].map(i => mixq(a.h[i], b.h[i], t)) };

/* ---------- a body, posed ---------- */
/* e: {kind, M: {body, head, armL...: 4x4s}, now: what life.js or crew.js said about it}, S: the person's file, t */
const memory = new Map();
function pose(e, S, t) {
  const w = who(e.kind), sat = e.kind.startsWith('sit_'), H = S.H, P = S.P, B = e.M.body, C = moves[S.sex], now = e.now || {}, seed = now.seed === undefined ? hash(e.kind.length, e.kind.charCodeAt(0)) * 50 : now.seed, still = now.still, s = w.s || 1, T0 = still ? 7 : t + hash(seed, 1) * 300, inB = inv(turnOf(B));
  const tilts = n => e.M[n] ? mul(inB, turnOf(e.M[n])) : [0, 0, 0, 1];
  /* standing about: one recording after another, each for as long as it lasts, melting into the next */
  const about_ = (x, names, long) => { const k = floor(x / long), pick = n => names[floor(hash(n, seed + 3) * names.length)], u = (x - k * long) / 1.6, a = moment(C[pick(k)], x + hash(k, seed) * 40); return u < 1 ? blend(moment(C[pick(k - 1)], x + hash(k - 1, seed) * 40), a, step(0, 1, u)) : a; };
  let g = sat ? moment(C.sit, T0) : about_(T0, w.r === 'up' ? ['idle', 'shift', 'idle'] : ['idle', 'shift', 'wait'], 27);
  /* talking, faded in and out */
  const mem = memory.get(e.kind + seed) || { talk: 0, t }; memory.set(e.kind + seed, mem); const dt = clamp(t - mem.t, 0, .2); mem.t = t; mem.talk += clamp((now.talk ? 1 : 0) - mem.talk, -dt * 1.6, dt * 2.2); const talk = step(0, 1, mem.talk); if (talk > 0 && !sat && !e.M.thighL) g = blend(g, moment(C.talk, T0), talk);
  /* walking and carrying: crew.js says where the feet go, and the body above them only breathes */
  const go = clamp(now.go || 0), q = g.q; if (e.legs) { const calm = moment(C.idle, T0); for (let b = 0; b < 27; b++) q[b] = mixq(q[b], calm.q[b], 1); g.p = calm.p; g.h = calm.h; for (let b = 27; b < N; b++) q[b] = calm.q[b]; }
  const root = sat ? [g.p[0], g.p[1] - .02, .535 / s] : [g.p[0], g.p[1], g.p[2]], X = new Array(N);
  /* how the simple figure is bent at the hips is in its body's matrix already. This works out the places of the joints, from the hips up and out */
  const lay = (from = 0) => { for (let i = from; i < N; i++) X[i] = i ? add(X[P[i]], rot(q[P[i]], sub(H[i], H[P[i]]))) : root.slice(); };
  /* the head goes where it was told, and the neck half way with it. The rest of the way is their own */
  const hq = tilts('head'), half = mixq([0, 0, 0, 1], hq, .45), blinkT = T0 * .27 + seed, bk = floor(blinkT), bu = (blinkT - bk - .8 * hash(bk, seed)) / .055, blink = bu > 0 && bu < 1 ? sin(bu * PI) : 0; if (!sat) q[3] = mul(mixq([0, 0, 0, 1], hq, .15), q[3]); q[NECK] = mul(half, q[NECK]);
  const own = q[HEAD], face = mul(hq, own), dart = floor(T0 * .9 + seed), ex = (hash(dart, seed) - .5) * .22, ez = (hash(dart, seed + 5) - .5) * .10; for (const b of [HEAD, JAW, ...EYES, ...LIDS]) q[b] = face; for (const b of EYES) q[b] = mul(face, mul(about(0, 0, 1, ex), about(1, 0, 0, ez))); for (const b of LIDS) q[b] = mul(face, about(1, 0, 0, -min(.62, .13 + .09 * hash(seed, 7) + .55 * blink + .10 * max(0, -ez * 6))));
  const speak = talk * clamp(.30 + .5 * sin(t * 13.1 + 2 * sin(t * 4.3)) + .4 * sin(t * 8.7 + 1)) * (now.talk ? 1 : 0); q[JAW] = mul(face, about(1, 0, 0, -.15 * speak));
  lay();
  /* bend an arm or leg so that its end comes to a place, with the elbow or knee towards pole. The hand or foot keeps its angle to what it hangs from */
  const bend = (a, to, pole, k = 1) => { const b = a + 1, c = a + 2, l1 = hypot(...sub(H[b], H[a])), l2 = hypot(...sub(H[c], H[b])), A = X[a]; let d = sub(to, A), L = hypot(...d); const m = (l1 + l2) * .995; if (L > m) { d = d.map(v => v * m / L); L = m; } L = max(L, abs(l1 - l2) + .02); const u = unit(d), ca = clamp((l1 * l1 + L * L - l2 * l2) / (2 * l1 * L), -1, 1), pp = unit(sub(pole, u.map(v => v * dot(pole, u)))), E = add(add(A, u, l1 * ca), pp, l1 * sqrt(1 - ca * ca)), W = add(A, u, L);
    const q1 = mul(arc(rot(q[a], sub(H[b], H[a])), sub(E, A)), q[a]), q2 = mul(arc(rot(q[b], sub(H[c], H[b])), sub(W, E)), q[b]), hang = mul(inv(q[b]), q[c]); q[a] = k < 1 ? mixq(q[a], q1, k) : q1; q[b] = k < 1 ? mixq(q[b], q2, k) : q2; q[c] = mul(q[b], hang); X[b] = add(A, rot(q[a], sub(H[b], H[a]))); X[c] = add(X[b], rot(q[b], sub(H[c], H[b]))); };
  /* turn a hand so that its fingers point one way and its palm faces another */
  /* a closed hand: every finger curled round towards the palm */
  const fist = [0, 1].map(i => { const h = ARM[i] + 2, F = FING + i * 15, side = unit(sub(H[F + 3], H[F + 12])), n = i ? 1 : -1; return [...Array(15)].map((_, f) => { const j = f % 3, k = floor(f / 3); return k ? about(...side, n * [1.05, 2.45, 3.2][j] * (1 - .04 * k)) : mul(about(...side, n * [.25, .55, .9][j]), about(...unit(sub(H[F + 6], H[h])), n * -.5)); }); });
  /* and twist the forearm half of the way with it, as bones do */
  const roll = i => { const a = ARM[i], ax = unit(rot(q[a + 1], sub(H[a + 2], H[a + 1]))), d = mul(q[a + 2], inv(q[a + 1])), k = d[0] * ax[0] + d[1] * ax[1] + d[2] * ax[2]; let an = 2 * atan2(k, d[3]); if (an > PI) an -= 2 * PI; if (an < -PI) an += 2 * PI; q[a + 1] = mul(about(...ax, an * .55), q[a + 1]); };
  const facing = (i, f, p) => { const h = ARM[i] + 2, F = FING + i * 15, f0 = unit(sub(H[F + 6], H[h])), side = sub(H[F + 3], H[F + 12]), p0 = unit(i ? cross(side, f0) : cross(f0, side)), a = arc(f0, f), p1 = rot(a, p0), u = unit(f), g = unit(sub(p, u.map(v => v * dot(p, u)))), an = atan2(dot(u, cross(p1, g)), dot(p1, g)); q[h] = mul(about(...u, an), a); };
  /* --- arms --- */
  const armAt = (i, name) => { const a = ARM[i], sd = i ? 1 : -1, job = i ? w.r : w.l, r = tilts(name), ang = 2 * atan2(r[0], r[3]);
    const g = now.grab && now.grab[i]; if (g && g[3] > .01) { const was = [q[a], q[a + 1], q[a + 2]], P0 = g.slice(0, 3).map(v => v / s), up = g[4] === 'up', to = add(P0, up ? [0, -.07, -.03] : [sd * .025, -.075, 0]); bend(a, to, P0[2] > 1.5 ? [sd, .2, -.2] : [sd * .7, -.6, -.6]); facing(i, up ? [-sd * .25, .95, .05] : [-sd * .10, .95, -.22], up ? [0, 0, 1] : [-sd, 0, .15]); if (g[3] < 1) { for (let k = 0; k < 3; k++) q[a + k] = mixq(was[k], q[a + k], g[3]); X[a + 1] = add(X[a], rot(q[a], sub(H[a + 1], H[a]))); X[a + 2] = add(X[a + 1], rot(q[a + 1], sub(H[a + 2], H[a + 1]))); } return .4 * g[3]; }
    const wag = p => { const c = H[a]; return add(c, rot(r, sub(p, c))); };
    if (job === 'up' && !sat) { bend(a, wag([.322, .218, 1.235]).map(v => v / s), [.45, -.6, -.9]); facing(1, [-.05, .95, -.25], [-.75, 0, -.65]); return 1; }
    if (job === 'hold') { const c = w.hold || [.105, .245, 1.05, 0], z = c[2] - (sat ? LOW : 0); bend(a, wag([sd * c[0], c[1], z]).map(v => v / s), [sd * .9, -.5, -.55]); c[3] > 1 ? facing(i, [-sd * .72, .62, -.25], [-sd * .25, -.65, -.6]) : c[3] ? facing(i, [-sd * .10, .97, -.1], [-sd, 0, .1]) : facing(i, [-sd * .45, .85, .02], [-sd * .40, -.05, .9]); return .35; }
    if (job === 'fiddle' && !sat) { bend(a, [-.34, .33, 1.44], [-.5, .1, -1]); facing(i, [.2, .7, .7], [.6, -.2, .5]); return .7; } if (job === 'bow' && !sat) { bend(a, wag([.10 + .10 * sin(t * 3.2 + seed), .30, 1.42 + .03 * sin(t * 3.2 + seed)]), [.9, -.2, -.5]); facing(i, [-.6, .7, -.2], [-.2, -.3, -.9]); return .8; }
    if (sat || abs(ang) < .02 && !e.legs) return 0;
    /* hanging and swinging, or reaching out for what they're carrying */
    const k = step(.45, .95, ang), sw = about(1, 0, 0, ang); if (k < 1) { q[a] = mul(sw, q[a]); q[a + 1] = mul(about(1, 0, 0, ang * 1.0 + .22 * go + max(0, ang) * .5), q[a + 1]); q[a + 2] = mul(about(1, 0, 0, ang * 1.0 + .18 * go), q[a + 2]); X[a + 1] = add(X[a], rot(q[a], sub(H[a + 1], H[a]))); X[a + 2] = add(X[a + 1], rot(q[a + 1], sub(H[a + 2], H[a + 1]))); }
    if (k > 0) { const hand = add([sd * .235, .04, 1.40], rot(r, [0, .02, -.53])); if (ang < 2) hand[2] -= .06 * k; bend(a, hand, ang > 2 ? [sd, .3, 0] : [sd * .6, -.7, -.7], k); const was = q[a + 2]; if (ang < 2) facing(i, [-sd * .2, .95, .1], [-sd * .8, 0, .6]); else facing(i, [-sd * .1, .3, .95], [0, .9, -.3]); q[a + 2] = mixq(was, q[a + 2], k); }
    return .35 + .55 * k; };
  const grips = [armAt(0, 'armL'), armAt(1, 'armR')];
  /* fingers go with their hand, closed round what's in it */
  for (let i = 0; i < 2; i++) { const h = ARM[i] + 2, h0 = inv(g.h[i]); for (let f = 0; f < 15; f++) { const b = FING + i * 15 + f, loose = mul(h0, q[b]), tight = C.grip[i * 15 + f]; q[b] = mul(q[h], grips[i] > .95 ? fist[i][f] : grips[i] > 0 ? mixq(loose, tight, grips[i]) : loose); } if (grips[i]) roll(i); }
  /* --- legs --- */
  for (let i = 0; i < 2; i++) { const a = LEG[i], n = i ? 'bootR' : 'bootL', m = e.M[n];
    if (e.legs && m) { const r = tilts(n), rest_ = e.at[n], heel = back(B, at(m, rest_)), J = H[a + 2], to = add(heel.map(v => v / s), rot(r, sub(J, [J[0], rest_[1] / s, rest_[2] / s]))); bend(a, to, [i ? .10 : -.10, 1, .05]); q[a + 2] = mul(r, [0, 0, 0, 1]); const lift = max(0, -2 * atan2(r[0], r[3])); q[a + 3] = lift > 0 ? mul(q[a + 2], about(1, 0, 0, min(.6, lift * .9))) : q[a + 2]; }
    else if (sat) { const fem = S.sex === 'f', to = [H[a + 2][0] * (fem ? .75 : 1.25), .40, .095 / s]; bend(a, to, [(i ? 1 : -1) * (fem ? -.03 : .22), .6, 1]); q[a + 2] = about(0, 0, 1, i ? -.12 : .12); q[a + 3] = q[a + 2]; } }
  lay();
  /* rows of a 3x4 for every bone, in the simple figure's own measurements */
  const U = e.bones || (e.bones = new Float32Array(N * 12)); for (let b = 0; b < N; b++) { const [x, y, z, v] = q[b], h = H[b], o = b * 12, r = [1 - 2 * (y * y + z * z), 2 * (x * y - z * v), 2 * (x * z + y * v), 2 * (x * y + z * v), 1 - 2 * (x * x + z * z), 2 * (y * z - x * v), 2 * (x * z - y * v), 2 * (y * z + x * v), 1 - 2 * (x * x + y * y)]; for (let i = 0; i < 3; i++) { U[o + i * 4] = r[i * 3] * s; U[o + i * 4 + 1] = r[i * 3 + 1] * s; U[o + i * 4 + 2] = r[i * 3 + 2] * s; U[o + i * 4 + 3] = (X[b][i] - r[i * 3] * h[0] - r[i * 3 + 1] * h[1] - r[i * 3 + 2] * h[2]) * s; } }
  e.head = X[HEAD]; return e;
}

/* ---------- hats, made to measure ---------- */
/* S.R is how far out the head is, every way from its middle. The hat's edge runs above the brows, over the ears and down behind */
const RIM = { wool: [.050, -.028], cap: [.046, -.024], brim: [.056, -.012] };
function hat(S, kind) {
  const [front, rear] = RIM[kind], NA = 48, R = (t, a) => { const u = t / 1.95 * 13, v = ((a / 2 / PI * 32) % 32 + 32) % 32, i = min(12, floor(u)), j = floor(v), f = min(1, u - i), g = v - j, r = (x, y) => S.R[x * 32 + y % 32]; return lerp(lerp(r(i, j), r(i, j + 1), g), lerp(r(i + 1, j), r(i + 1, j + 1), g), f); };
  const soft = (t, a) => { let s = 0, w = 0; for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) { const k = exp(-(i * i + j * j) * .35), tt = abs(t + i * .13); s += R(min(1.95, tt), a + j * .16) * k; w += k; } return max(s / w, R(t, a) * .985); }, edge = a => lerp(front, rear, (1 - cos(a)) / 2), V = [], I = [];
  /* where the skull meets a given height, going round */
  const tAt = (a, z) => { let lo = .3, hi = 1.95; for (let i = 0; i < 14; i++) { const m = (lo + hi) / 2; if (cos(m) * soft(m, a) > z) lo = m; else hi = m; } return (lo + hi) / 2; };
  const dirv = (a, r, z) => [S.mid[0] + sin(a) * r, S.mid[1] + cos(a) * r, S.mid[2] + z], sheet = (m, f) => { const b = V.length; for (let j = 0; j <= m; j++) for (let i = 0; i <= NA; i++) V.push(f(j / m, i / NA * 2 * PI)); for (let j = 0; j < m; j++) for (let i = 0; i < NA; i++) { const p = b + j * (NA + 1) + i, q = p + NA + 1; I.push(p, q, p + 1, p + 1, q, q + 1); } };
  const edges = [...Array(NA + 1)].map((_, i) => tAt(i / NA * 2 * PI, edge(i / NA * 2 * PI))), E = a => { const v = a / 2 / PI * NA, i = min(NA - 1, floor(v)); return lerp(edges[i], edges[i + 1], v - i); };
  const skull = (u, a, off, up) => { const t = E(a) * u, r = soft(t, a) + off; return [sin(t) * r, cos(t) * r + up * (1 - u * u)]; };
  if (kind === 'wool') { sheet(26, (v, a) => { const lump = .0035 * sin(a * 3 + v * 5) + .003 * sin(a * 5 - v * 9 + 2), rib = .0012 * cos(a * 36) * step(.15, .5, v), fold = .006 * sin(v * 17 + sin(a) * 2.2) * step(.25, .55, v) * step(.98, .7, v); const [r, z] = skull(v, a, .010 + lump + rib + fold, .024); return { p: [dirv(a, r, z)[0], dirv(a, r, z)[1] - .014 * (1 - v) ** 2, dirv(a, r, z)[2]], u: [a * .092, v * .16] }; }); sheet(9, (v, a) => { const [r, z] = skull(1, a, 0, 0), h = .036 + .004 * sin(a * 2 + 1), k = v * PI; return { p: dirv(a, r + .0095 + .0065 * max(0, sin(k)) ** .5 + .0010 * cos(a * 36), z - .004 + h * (1 - v)), u: [a * .092, v * .044 + .3] }; }); }
  if (kind === 'cap') { sheet(26, (v, a) => { const [r, z] = skull(v, a, .012, 0), fr = (1 + cos(a)) / 2, puff = .010 * sin(PI * min(1, v * 1.02)) ** .8 * (v > .5 ? 1 : v * 2), top = .108 - .040 * fr * v; return { p: dirv(a, r - .003 + puff + .016 * fr * sin(PI * v), min(z + .012 * (1 - v), lerp(top, z, step(.60, 1, v)))), u: [sin(a) * r, cos(a) * r + z] }; });
    const b = V.length, m = 18, n = 6; for (let s = 0; s < 2; s++) for (let j = 0; j <= n; j++) for (let i = 0; i <= m; i++) { const x = i / m * 2 - 1, a = x * .98, [r, z] = skull(1, (a + 2 * PI) % (2 * PI), .007, 0), d = .056 * sqrt(max(0, 1 - x * x * .98)) * j / n, p = dirv(a, r, z); V.push({ p: [p[0] * (1 + d * .6), p[1] + d, p[2] + .004 - d * .34 - .012 * x * x * j / n + (s ? -.004 : .003)], u: [p[0], d + .4] }); } for (let s = 0; s < 2; s++) for (let j = 0; j < n; j++) for (let i = 0; i < m; i++) { const p = b + s * (n + 1) * (m + 1) + j * (m + 1) + i, q = p + m + 1; s ? I.push(p, p + 1, q, p + 1, q + 1, q) : I.push(p, q, p + 1, p + 1, q, q + 1); } for (let i = 0; i < m; i++) { const p = b + n * (m + 1) + i, q = p + (n + 1) * (m + 1); I.push(p, q, p + 1, p + 1, q, q + 1); } }
  if (kind === 'brim') { sheet(30, (v, a) => { const [r, z] = skull(1, a, .008, 0), [r2, z2] = skull(v, a, .010, .022), c = abs(sin(a)), dent = .016 * exp(-(((v - .15) / .22) ** 2)) , w = step(.30, .62, v), pinch = .012 * exp(-(((a > PI ? 2 * PI - a : a) - .5) ** 2) / .06) * step(.95, .5, v) * step(.1, .4, v); return { p: dirv(a, lerp(r2, max(r2, r * (.90 + .10 * v)), w) - pinch, lerp(z2 - dent * (1 - c * .6), max(z2, lerp(z + .098, z, (v - .42) / .58)), w)), u: [sin(a) * r2, cos(a) * r2 + z2] }; });
    for (const s of [0, 1]) { const b = V.length, n = 7; for (let j = 0; j <= n; j++) for (let i = 0; i <= NA; i++) { const a = i / NA * 2 * PI, [r, z] = skull(1, a, .006, 0), d = j / n * lerp(.056, .048, abs(sin(a))); V.push({ p: dirv(a, r + d, z + .002 - s * .004 + d * d * (3.2 * sin(a) ** 2 - 2.2 * max(0, cos(a))) + (j === n ? s * .002 : 0)), u: [a * .1, d + .5] }); } for (let j = 0; j < n; j++) for (let i = 0; i < NA; i++) { const p = b + j * (NA + 1) + i, q = p + NA + 1; s ? I.push(p, p + 1, q, p + 1, q + 1, q) : I.push(p, q, p + 1, p + 1, q, q + 1); } }
    sheet(3, (v, a) => { const [r, z] = skull(1, a, .0095, 0); return { p: dirv(a, r + .0012, z + .004 + .024 * (1 - v)), u: [a * .09, v * .024 + .9], z: 1 }; }); }
  const n = V.map(() => [0, 0, 0]); for (let i = 0; i < I.length; i += 3) { const [a, b, c] = [V[I[i]].p, V[I[i + 1]].p, V[I[i + 2]].p], f = cross(sub(b, a), sub(c, a)); for (let j = 0; j < 3; j++) { const k = n[I[i + j]]; k[0] += f[0]; k[1] += f[1]; k[2] += f[2]; } }
  const key = new Map(); V.forEach((v, i) => { const k = v.p.map(x => Math.round(x * 4000)).join(), q = key.get(k); if (q) { q[0] = add(q[0], n[i]); q[1].push(i); } else key.set(k, [n[i], [i]]); }); for (const [s, l] of key.values()) for (const i of l) n[i] = s;
  const buf = new ArrayBuffer(V.length * 24), d = new DataView(buf); V.forEach((v, i) => { const o = i * 24, m = unit(n[i]); for (let k = 0; k < 3; k++) { d.setInt16(o + k * 2, Math.round(v.p[k] * 16000), true); d.setInt8(o + 8 + k, Math.round(m[k] * 127)); } d.setInt16(o + 6, 24 + (v.z || 0), true); d.setUint16(o + 12, Math.round((v.u[0] + 1) * 16384), true); d.setUint16(o + 14, Math.round((v.u[1] + 1) * 16384), true); d.setUint8(o + 16, HEAD); d.setUint8(o + 20, 255); }); return { v: buf, i: new Uint16Array(I) };
}

/* ---------- on the graphics card ---------- */
const SKIN = `in vec3 p; in float z; in vec3 n; in vec2 t; in vec4 j, w; uniform vec4 uB[${N * 3}]; uniform mat4 uSM, uL;
void skin(out vec3 P,out vec3 Q){ vec4 a=vec4(0), b=vec4(0), c=vec4(0); for(int i=0;i<4;i++){ int k=int(j[i]+.5)*3; a+=uB[k]*w[i]; b+=uB[k+1]*w[i]; c+=uB[k+2]*w[i]; } vec4 s=vec4(p/16000.,1.); P=vec3(dot(a,s),dot(b,s),dot(c,s)); Q=vec3(dot(a.xyz,n),dot(b.xyz,n),dot(c.xyz,n)); }`;
const VS = SKIN + `
uniform mat3 uRot; uniform vec3 uOrg; uniform float uFlip; out vec3 vp, vn_, vc, vt, vl, vo; out float vh, vEye; out vec4 vz;
void main(){ vec3 P,Q; skin(P,Q); vec3 l=(uL*vec4(P,1.)).xyz, q=uRot*l+uOrg; vl=l; vo=p/16000.; vn_=uRot*(mat3(uL)*Q); vc=vec3(1.); vEye=j.x>22.5&&j.x<24.5?w.x:0.; float sl=floor((z+.5)/8.), zn=z-sl*8.; vt=vec3(t.x/16384.-1.,t.y/16384.-1.,sl); vz=vec4(abs(zn-1.)<.5,abs(zn-2.)<.5,abs(zn-3.)<.5,zn); float d=length(q.xy); vh=q.z+uCam.z-drop(d); vp=vec3(q.xy,vh-uCam.z); q.z=uFlip*vh-uCam.z; gl_Position=proj(q); }`;
const DEPTH = `#version 300 es
${SKIN}
void main(){ vec3 P,Q; skin(P,Q); gl_Position=uSM*(uL*vec4(P,1.)); }`;
/* what a person is made of. This takes the place of the long list of materials in SOLID_FS */
const LOOK = `int sl=int(vt.z+.5); u=vec2(vt.x,1.-vt.y); ux.y=-ux.y; uy.y=-uy.y;
  if(sl!=3&&uHat.x>.0){ vec3 q=vo-uHatAt; float up=q.z-mix(uHat.x-1.,uHat.y,.5-.5*q.y/max(length(q.xy),1e-3)); if(sl<3) shade_=1.-.62*smoothstep(uHat.z>1.5?-.075:-.050,.004,up)*smoothstep(-.02,.05,q.y+.05); if(sl==2?up>.010:up>mix(.022,.007,smoothstep(.02,.06,q.y))&&length(vec3(q.xy,q.z*.9))>.03&&q.z>mix(.03,.0,smoothstep(.02,.06,q.y))) discard; }
  if(sl<2){ float L=float(sl); vec3 t=textureGrad(uFace,vec3(u,L),ux,uy).rgb; t*=t*(.6+.4*t); vec3 d=textureGrad(uFace,vec3(u,L+2.),ux,uy).rgb; vec4 zs=sl==1?vec4(0.):vz; float cloth=clamp(zs.x+zs.y+zs.z,0.,1.), lu=dot(t,vec3(.3,.59,.11)); col=t;
    col=mix(col,uTop.rgb*pow(min((lu+.004)/(uMean.x+.004),3.),.8),uTop.a*zs.x); col=mix(col,uBot.rgb*pow(min((lu+.004)/(uMean.y+.004),3.),.8),uBot.a*zs.y); col=mix(col,uFoot.rgb*min((lu+.004)/(uMean.z+.004),2.6),uFoot.a*zs.z);
    if(sl==1&&uHair.a>0.){ vec3 h=vo-uHatAt; col=mix(col,uHair.rgb*lu*1.9,uHair.a*max(smoothstep(.055,.035,h.y+max(0.,-h.z-.06)*2.),smoothstep(.055,.075,h.z))*smoothstep(-.115,-.095,h.z)); }
    vec2 q=(d.xy-.5)*2.; float det=ux.x*uy.y-ux.y*uy.x; if(abs(det)>1e-20){ vec3 T=(px*uy.y-py*ux.y)*sign(det), Bt=(py*ux.x-px*uy.x)*sign(det); float s=inversesqrt(max(max(dot(T,T),dot(Bt,Bt)),1e-24)); n=normalize(n*sqrt(max(.05,1.-dot(q,q)))+(T*q.x-Bt*q.y)*s*mix(1.1,1.35,cloth)); }
    if(cloth>.5){ sp=.03+.22*d.b*d.b+zs.z*.22; gl=mix(6.,22.,max(d.b,zs.z)); sheen=.10*(1.-zs.z); float ln=vn(vec2(vo.x*420.+vo.y*300.,vo.z*420.)); n=bumpN(n,.00012*ln*smoothstep(.002,.0006,length(fwidth(vo))),near); }
    else if(vEye>.5){ float up=(vo.z-uEyeZ)/.0125, lu=dot(col,vec3(.3,.59,.11)); col=mix(vec3(lu),col,1.1)*vec3(.50,.44,.41)*(1.-.62*smoothstep(-.25,.75,up)); sp=.75; gl=70.; soft=.12; sheen=0.; }
    else { float gv=sl==0?smoothstep(.86,1.02,t.g/max(t.r,1e-3)):0.; col=mix(col,dot(t,vec3(.3,.59,.11))*vec3(1.05,.68,.40),gv*.85); col=pow(col,vec3(1.14))*vec3(.94,.89,.87); col=mix(col,vec3(dot(col,vec3(.36,.52,.12)))*vec3(1.06,.98,.95),.30*uSunny); sp=.06+.42*d.b; gl=mix(9.,30.,d.b); soft=.26; sheen=.02; } }
  else if(sl==2){ vec4 t=textureGrad(uFace,vec3(u,4.),ux,uy); float a=t.a; float hl=dot(t.rgb,vec3(.3,.59,.11)); alpha=clamp((a-.42)/max(fwidth(a),.06)+.5,0.,1.); if(alpha<uCut_) discard; col=t.rgb*t.rgb*(.6+.4*t.rgb); col=mix(col,uHair.rgb*hl*1.5,uHair.a); sp=.16; gl=14.; sheen=.10; soft=.22; }
  else { vec2 h=vt.xy; if(uHat.z<.5){ vec2 q=h/vec2(.0080,.0066); float c0=fract(q.x), s=abs(c0-.5)*2., v2=fract(q.y+s*.75), fw=length(fwidth(q)), k=smoothstep(.40,.12,fw), hh=sin(v2*PI)*(1.-.55*pow(abs(s-.5)*2.,3.)); col=uHatC*mix(.86,.52+.62*hh,k)*(.80+.4*fb3(h*34.)); n=bumpN(n,.0013*hh*k,near); sheen=.30; } else { vec3 t=shot(12.,h/.30,dFdx(h)/.30,dFdy(h)/.30); float r=lean(12.,h/.34,dFdx(h)/.34,dFdy(h)/.34,px,py,.22,n); col=uHatC*mix(vec3(1.),t,1.1)*(.78+.4*fb3(h*21.))*(1.-.75*vz.w); n=bumpN(n,.00016*vn(h*900.)*smoothstep(.002,.0006,length(fwidth(h))),near); sheen=.14; } sp=.02; gl=6.; }
  col*=shade_;`;
const fragment = solid => { const a = solid.indexOf('if(m>=100){'), b = solid.indexOf('float inn=uIn*uBoat'); return solid.slice(0, a).replace('void main(){', 'in vec4 vz; in float vEye; uniform vec4 uHair, uTop, uBot, uFoot, uHat; uniform vec3 uMean, uHatC, uHatAt; uniform float uCut_, uEyeZ;\nvoid main(){ float alpha=1., shade_=1.;') + LOOK + '\n  ' + solid.slice(b).replaceAll('uFrost>.02','false').replace('o=vec4(air(c+em,vp),1.)', 'o=vec4(air(c+em,vp),alpha)'); };

/* every person's file, asked for when somebody first needs it. phone: half the size */
function create(gl, o) {
  const files = new Map(), queue = [], half = o.half; let failed = 0;
  const TEX = gl.TEXTURE_2D_ARRAY, size = half ? 512 : 1024;
  fetch(new URL('models/folk/moves.bin', HERE)).then(r => { if (!r.ok) throw new Error('moves ' + r.status); return inflate(r); }).then(u => { moves = readMoves(u); }).catch(e => { failed++; console.warn('people: ' + e.message); });
  const picture = async (f, s) => { const b = await (await get(f)).blob(), opt = { premultiplyAlpha: 'none', colorSpaceConversion: 'none', resizeWidth: s, resizeHeight: s, resizeQuality: 'high' }; try { return await createImageBitmap(b, opt); } catch (e) { return createImageBitmap(b); } };
  function ask(a) {
    if (files.has(a)) return files.get(a); const S = { a, sex: /^f|^bf/.test(a) ? 'f' : 'm', ready: 0, hats: {} }; files.set(a, S);
    Promise.all([get(a + '.bin').then(inflate), ...['b', 'h', 'n', 'm'].map(k => picture(a + '-' + k + '.webp', size)), HAIRLESS.has(a) ? null : picture(a + '-o.webp', size)]).then(([u, ...pics]) => {
      const h = new DataView(u.buffer).getUint32(0, true), hd = JSON.parse(new TextDecoder().decode(u.subarray(4, 4 + h))); Object.assign(S, hd); S.v = u.slice(4 + h, 4 + h + hd.n * 24); S.i = new Uint16Array(u.slice(4 + h + hd.n * 24).buffer);
      /* a piece at a time, one a frame, so the picture doesn't stick */
      queue.push(() => { S.tex = gl.createTexture(); o.scratch(TEX, S.tex); gl.texStorage3D(TEX, Math.log2(size) + 1, gl.RGBA8, size, size, 5); const q = (k, v) => gl.texParameteri(TEX, k, v); q(gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); q(gl.TEXTURE_MAG_FILTER, gl.LINEAR); q(gl.TEXTURE_WRAP_S, gl.REPEAT); q(gl.TEXTURE_WRAP_T, gl.REPEAT); if (o.aniso) gl.texParameterf(TEX, o.aniso.TEXTURE_MAX_ANISOTROPY_EXT, min(8, gl.getParameter(o.aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT))); });
      pics.forEach((p, i) => p && queue.push(() => { o.scratch(TEX, S.tex); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texSubImage3D(TEX, 0, 0, 0, i, size, size, 1, gl.RGBA, gl.UNSIGNED_BYTE, p); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); p.close && p.close(); }));
      queue.push(() => { o.scratch(TEX, S.tex); gl.generateMipmap(TEX); }); queue.push(() => { S.g = arrays(S.v, S.i); S.v = null; S.ready = 1; });
    }).catch(e => { S.bad = 1; console.warn('people: ' + e.message); }); return S;
  }
  /* the same places in the list of corners for the picture and for the shadows */
  function arrays(v, i) { const vs = [], b = gl.createBuffer(), x = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, v, gl.STATIC_DRAW); for (const p of [o.prog, o.depth]) { const a = gl.createVertexArray(); gl.bindVertexArray(a); gl.bindBuffer(gl.ARRAY_BUFFER, b); for (const [n, s, t, norm, off] of [['p', 3, gl.SHORT, false, 0], ['z', 1, gl.SHORT, false, 6], ['n', 3, gl.BYTE, true, 8], ['t', 2, gl.UNSIGNED_SHORT, false, 12], ['j', 4, gl.UNSIGNED_BYTE, false, 16], ['w', 4, gl.UNSIGNED_BYTE, true, 20]]) { const l = gl.getAttribLocation(p.p, n); if (l < 0) continue; gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, s, t, norm, 24, off); } gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, x); if (!vs.length) gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, i, gl.STATIC_DRAW); vs.push(a); } gl.bindVertexArray(null); return { v: vs[0], d: vs[1], n: i.length }; }
  const has = k => { const w = who(k); return !!w && !failed && !(files.get(w.a) || {}).bad; }, want = k => { const w = who(k); if (w && !failed) ask(w.a); };
  /* sort a list of parts into people and everything else. Whoever's still on the way is left out, unless they can't be had at all */
  function sort(list, t) {
    const rest = [], people = []; let e = null;
    for (const q of list) {
      if (!has(q.k)) { rest.push(q); e = null; continue; } const S = ask(who(q.k).a), P = window.Props.parts(q.k), n = P[q.i].name; if (q.i === 0) { e = { kind: q.k, M: {}, at: {}, now: q.now, S }; if (S.ready && moves) people.push(e); } if (!e) continue;
      if (n === 'extra') { if (S.ready && moves) { const w = who(q.k); if (w.r === 'up') { const m = q.m.slice(); for (let i = 0; i < 3; i++) m[12 + i] -= m[8 + i] * DROP; rest.push({ ...q, m }); } else if (w.up) { const m = q.m.slice(); for (let i = 0; i < 3; i++) m[12 + i] += m[i] * w.up[0] + m[4 + i] * w.up[1] + m[8 + i] * w.up[2]; rest.push({ ...q, m }); } else rest.push(q); } } else { e.M[n] = q.m; e.at[n] = P[q.i].at; if (n === 'bootL') e.legs = q.now && q.now.legs; }
    }
    for (const p of people) pose(p, p.S, t); return { rest, people };
  }
  const tick = all => { let n = all ? 999 : 1; while (queue.length && n--) queue.shift()(); };
  const NIL = [0, 0, 0, 0], hatOf = (S, k) => S.hats[k] || (S.hats[k] = (h => arrays(h.v, h.i))(hat(S, k)));
  function draw(put, people, mat, ms) {
    for (const e of people) { const S = e.S, w = who(e.kind), r = w.hat && RIM[w.hat]; o.bind('uFace', TEX, S.tex); put(o.prog.u, { uL: mat(e.M.body), uB: e.bones, uHair: w.hair || NIL, uTop: w.top || NIL, uBot: w.bot || NIL, uFoot: w.foot || NIL, uMean: S.mean, uHat: r ? [r[0] + 1, r[1], w.hat === 'wool' ? 0 : w.hat === 'cap' ? 1 : 2, 0] : NIL, uHatC: w.hc || [0, 0, 0], uHatAt: S.mid, uEyeZ: S.H[EYES[0]][2], uCut_: .5 });
      const [a, b, c] = S.tris; gl.bindVertexArray(S.g.v); gl.drawElements(gl.TRIANGLES, (a + b) * 3, gl.UNSIGNED_SHORT, 0); if (c) { put(o.prog.u, { uCut_: ms > 1 ? .02 : .5 }); gl.colorMask(true, true, true, false); if (ms > 1) gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); gl.drawElements(gl.TRIANGLES, c * 3, gl.UNSIGNED_SHORT, (a + b) * 6); gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE); gl.colorMask(true, true, true, true); }
      if (r) { const h = hatOf(S, w.hat); gl.bindVertexArray(h.v); gl.drawElements(gl.TRIANGLES, h.n, gl.UNSIGNED_SHORT, 0); } }
  }
  function shade(put, people, mat) { for (const e of people) { const S = e.S, w = who(e.kind); put(o.depth.u, { uL: mat(e.M.body), uB: e.bones }); gl.bindVertexArray(S.g.d); gl.drawElements(gl.TRIANGLES, (S.tris[0] + S.tris[1]) * 3, gl.UNSIGNED_SHORT, 0); if (w.hat) { const h = hatOf(S, w.hat); gl.bindVertexArray(h.d); gl.drawElements(gl.TRIANGLES, h.n, gl.UNSIGNED_SHORT, 0); } } }
  const low = k => has(k) && moves && ask(who(k).a).ready ? DROP : 0; window.Folk.low = low; window.Folk.ready = k => !has(k) || !!moves && !!ask(who(k).a).ready; window.Folk.busy = () => queue.length || [...files.values()].some(S => !S.ready && !S.bad) || !moves && !failed;
  return { has, want, sort, tick, draw, shade };
}
const LOW = .44, HAIRLESS = new Set(['m12', 'dm', 'bm4', 'bm5']), DROP = .43;
window.Folk = { low: () => 0, ready: () => true, create, VS, DEPTH, fragment, WHO, DROP };
})();
