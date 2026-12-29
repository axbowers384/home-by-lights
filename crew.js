/* crew.js: loading and unloading. Two dockhands carry the cargo between the landing and your deck, and passengers walk aboard, sit down, and walk off again at the other end.
   Everything here is measured from the landing's outer end, in metres: x to the right, y along it towards the shore, z up from its planks. The middle of the boat lies at x = -2.75, y = 2.25, because G.x and G.y are where you stand at the helm.
   life.js says who's about; fine.js and sea.js draw them. */
(function () {
'use strict';
const { hash } = window.World, { parts, forJob } = window.Props, { mat, mul4, tilt, drift, deckZ, living } = window.Life;
const { sin, cos, abs, min, max, hypot, atan2, sqrt, acos, asin, PI, sign } = Math;
const clamp = (v, a = 0, b = 1) => min(b, max(a, v)), lerp = (a, b, t) => a + (b - a) * t, ease = t => { t = clamp(t); return t * t * (3 - 2 * t); }, near = (a, b) => { const d = (b - a) % (2 * PI); return d > PI ? d - 2 * PI : d < -PI ? d + 2 * PI : d; };
const BOAT = 2.75, FWD = -window.Models.HELM[1], DECK = 1.3, on = (x, y) => [x - BOAT, y + FWD], frac = v => v - Math.floor(v);

/* ================= the places they use ================= */
/* where things go on board: the foredeck first, where you can see them, then the well */
const SPOTS = [[0.52, 2.38], [-0.52, 2.38], [0, 3.02], [-0.55, 1.22], [-0.55, 0.45], [0.06, 1.0], [0.55, 0.45], [0.55, 1.22], [0, 3.55], [-0.2, 0.3]], LONG = { ladder: 1, timber: 1, mattress: 1, bicycle: 1 };
const HATCH = (x, y) => 0.148 * ease((0.46 - abs(x)) / 0.18) * ease((0.42 - abs(y - 2.25)) / 0.20);
/* how high the ground is: planks ashore, foredeck and hatch, or the bottom boards */
const ground = (zone, x, y) => zone === 'land' ? 0 : zone === 'A' ? deckZ(x + BOAT, max(1.86, y - FWD)) + HATCH(x + BOAT, y - FWD) - DECK : 0.03 - DECK;
/* two ways on board, both clear of the mooring piles: A over the bow on to the foredeck, and B by the rail and a thwart down into the well. Each is a list of footholds, from the landing inwards */
const WAYS = { A: [[-1.0, 4.62, 0], [...on(0.80, 2.12), deckZ(0.80, 2.12) - DECK]], B: [[-1.0, 3.34, 0], [...on(1.07, 1.28), 0.975 - DECK], [...on(0.62, 1.36), 0.565 - DECK], [...on(0.20, 1.02), 0.03 - DECK]] };
const OUT = -0.78, BACK = -0.2;                                    // keep to the right: down to the boat on one side, back up on the other
const HOMES = [[0.95, 5.65], [0.30, 6.05]], HANDS = ['porter1', 'porter2', 'porter3'], handsAt = id => { const n = Math.floor(hash(id.length, id.charCodeAt(1), 5) * 3); return [HANDS[n], HANDS[(n + 1) % 3]]; };
const FULL = { tuner: 1, photo: 1, census: 1, groom: 1, bride: 1, sis2: 1, fiddler: 1, fiddler2: 1 };   // their hands are busy

/* how big a thing is, and how it's carried */
const sizes = new Map();
function size(kind) {
  if (sizes.has(kind)) return sizes.get(kind); const lo = [9, 9, 9], hi = [-9, -9, -9]; for (const p of parts(kind)) for (let i = 0; i < p.data.length; i += 12) for (let j = 0; j < 3; j++) { lo[j] = min(lo[j], p.data[i + j]); hi[j] = max(hi[j], p.data[i + j]); }
  const s = { w: max(-lo[0], hi[0]), d: max(-lo[1], hi[1]), h: hi[2], how: kind === 'ladder' || kind === 'timber' ? 'shoulder' : kind === 'sofa' || kind === 'mattress' ? 'head' : kind === 'bicycle' ? 'wheel' : 'front' }; if (kind === 'sheep') [s.w, s.d, s.across] = [s.d, s.w, PI / 2];   // held across the chest
  sizes.set(kind, s); return s;
}
/* where it is while it's being carried, from the feet of whoever's carrying it: x, y, z and which way round */
function held(kind) {
  const s = size(kind); if (s.how === 'shoulder') return [-s.w - 0.055, 0.02, 1.455, 0]; if (s.how === 'head') return [0, 0, kind === 'sofa' ? 1.735 : 1.80, kind === 'sofa' ? PI / 2 : 0]; if (s.how === 'wheel') return [-0.46, 0.10, 0, 0];
  return [0, 0.17 + s.d, clamp(1.02 - s.h * 0.27, 0.66, 0.96) - (s.across ? 0.14 : 0), s.across || 0];
}

/* ================= a figure, posed ================= */
/* p: feet [[x, y, z, how far the heel is up], the other], drop, back: how far the hips are down and back; lean: forward; arms: [left, right] angles, 0 hanging and PI straight up; squeeze: hands together; nod, yaw */
const about = (at, to, rx, ry = 0, rz = 0) => { const m = tilt(rx, ry, rz); m[12] = to[0] - (m[0] * at[0] + m[4] * at[1] + m[8] * at[2]); m[13] = to[1] - (m[1] * at[0] + m[5] * at[1] + m[9] * at[2]); m[14] = to[2] - (m[2] * at[0] + m[6] * at[1] + m[10] * at[2]); return m; };
function figure(kind, p, push) {
  const P = parts(kind), by = {}; P.forEach((q, i) => { by[q.name] = i; }); const thigh = by.thighL !== undefined, hz = thigh ? P[by.thighL].at[2] : 0.86, foot = P[by.bootL].at, l1 = thigh ? hz - P[by.shinL].at[2] : 0.39, l2 = thigh ? P[by.shinL].at[2] - foot[2] : 0.385, hx = abs(foot[0]);
  const ankle = p.feet.map(([x, y, z, a]) => [x, y + 0.13 * (1 - cos(a)) + foot[2] * sin(a), z + 0.13 * sin(a) + foot[2] * cos(a)]);
  const low = hz - 0.012 - max(p.drop || 0, p.sag || 0); let hip = 9; ankle.forEach((a, i) => { const x = a[0] - (i ? hx : -hx), y = a[1] + (p.back || 0), r = (l1 + l2) * 0.994; hip = min(hip, a[2] + sqrt(max(0.02, r * r - x * x - y * y))); }); hip = min(low, hip + (p.sag === undefined ? 0 : 0.045));
  const B = about([0, 0, hz], [0, -(p.back || 0), hip], -(p.lean || 0), p.sway || 0, p.twist || 0), arms = p.arms || [0, 0];
  const now = p.now || { legs: 1 }; if (p.grab) now.grab = p.grab.map(g => g && [...[0, 1, 2].map(i => { const d = [g[0] - B[12], g[1] - B[13], g[2] - B[14]]; return B[i * 4] * d[0] + B[i * 4 + 1] * d[1] + B[i * 4 + 2] * d[2]; }), g[3], g[4]]); window.Life.doing(now); P.forEach((q, i) => {
    const n = q.name; if (n === 'head') return push(kind, i, mul4(B, tilt((p.nod || 0) + (p.lean || 0) * 0.55, 0, p.yaw || 0, q.at))); if (n === 'armL' || n === 'armR') { const e = n === 'armL' ? 0 : 1; return push(kind, i, mul4(B, tilt(arms[e], 0, (e ? 1 : -1) * (p.squeeze || 0) * sin(arms[e]), q.at))); }
    if (n === 'body' || n === 'extra') return push(kind, i, B);
    const e = n.endsWith('R') ? 1 : 0, a = ankle[e]; if (n.startsWith('boot')) return push(kind, i, about(q.at, a, -p.feet[e][3]));
    const h = [e ? hx : -hx, -(p.back || 0), hip], y = a[1] - h[1], z = max(0.02, h[2] - a[2]), side = -atan2(a[0] - h[0], z), Z = hypot(z, a[0] - h[0]), d = clamp(hypot(y, Z), 0.12, l1 + l2 - 1e-4), t = atan2(y, Z) + acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1)), T = about([h[0], 0, hz], h, t, side);
    if (n.startsWith('thigh')) return push(kind, i, T); const k = [T[0] * h[0] + T[4] * 0 + T[8] * (hz - l1) + T[12], T[1] * h[0] + T[9] * (hz - l1) + T[13], T[2] * h[0] + T[10] * (hz - l1) + T[14]]; push(kind, i, about([h[0], 0, hz - l1], k, atan2(a[1] - k[1], max(0.01, k[2] - a[2])), side));
  }); window.Life.doing(null);
}
/* the feet at one moment of a stride. ph goes up by one for every two steps, A is half the length of the part of a step when the foot's on the ground */
/* how far the hips have to come down for both feet to touch, so that what they're carrying comes down with them */
const dip = f => { let h = 0.848; for (const [, y, z, a] of f) { const Y = y + 0.13 * (1 - cos(a)) + 0.085 * sin(a); h = min(h, z + 0.13 * sin(a) + 0.085 * cos(a) + sqrt(max(0.02, 0.593 - Y * Y))); } return 0.848 - h; };
const DUTY = 0.62, gait = (ph, A, k) => { const c = frac(ph + k * 0.5); if (c < DUTY) { const u = c / DUTY; return [A * (1 - 2 * u), 0, u > 0.62 ? 0.62 * ease((u - 0.62) / 0.38) : u < 0.14 ? -0.20 * (1 - ease(u / 0.14)) : 0]; } const v = (c - DUTY) / (1 - DUTY); return [A * (2 * ease(v) - 1), sin(PI * v), lerp(0.62, -0.20, ease(v * 1.15))]; };

/* ================= getting about ================= */
let walkers = [], lock = {}, queue = [];
class Walker {
  constructor(kind, x, y, yaw, zone) { Object.assign(this, { kind, zone, x, y, z: ground(zone, x, y), yaw, w: zone === 'land' ? 0 : 1, v: 0, spin: 0, ph: 0, sag: 0, legs: [], off: 0, seed: hash(kind.length, kind.charCodeAt(kind.length - 1), kind.charCodeAt(0)) * 50, skirt: !parts(kind).some(p => p.name === 'thighL') }); walkers.push(this); }
  get pace() { return this.load ? 1.42 : this.hand ? 1.75 : this.skirt ? 1.05 : 1.2; }
  /* give back the way aboard, and any place in the queue */
  free() { for (const k in lock) if (lock[k] === this) delete lock[k]; queue = queue.map(q => q === this ? null : q); }
  take(zone) { if (lock[zone] && lock[zone] !== this) return false; lock[zone] = this; queue = queue.map(q => q === this ? null : q); return true; }
  /* the way from here to there. to: {zone, at: [x, y], yaw} */
  go(to) {
    if (this.legs[0] && this.legs[0].t === 'step') { this.next = to; return; } if (this.zone === 'land' && lock[to.zone] !== this) this.free(); this.next = null; this.legs = []; const L = this.legs; let zone = this.zone, at = [this.x, this.y];
    const walk = (pts, z = zone) => { L.push({ t: 'walk', pts, zone: z }); at = pts[pts.length - 1]; };
    if (zone !== 'land' && zone !== to.zone) { const W = WAYS[zone]; for (let i = W.length - 1; i > 0; i--) { if (i === W.length - 1) walk([W[i]]); const a = W[i - 1]; L.push({ t: 'step', to: a, w: i === 1 ? 0 : 1, zone: i === 1 ? 'land' : zone }); at = a; } L.push({ t: 'free' }); zone = 'land'; }
    if (zone === 'land') {
      const lane = (a, b) => { const s = sign(b[1] - a[1]); if (abs(b[1] - a[1]) < 1.3) return [b]; const x = s < 0 ? OUT : BACK; return [[x, a[1] + s * 0.55], [x, b[1] - s * 0.55], b]; };
      if (to.zone === 'land') walk(lane(at, to.at)); else { const W = WAYS[to.zone], a = W[0]; if (lock[to.zone] !== this) { let n = queue.findIndex(q => !q || q === this); if (n < 0) n = queue.length; queue[n] = this; const q = [OUT, 5.65 + n * 0.75]; walk(at[1] > q[1] + 1.3 ? [[OUT, at[1] - 0.55], q] : [q]); L[L.length - 1].wait = to.zone; } walk([a]); for (let i = 1; i < W.length; i++) L.push({ t: 'step', to: W[i], w: 1, zone: to.zone }); zone = to.zone; at = W[W.length - 1]; }
    }
    if (to.zone !== 'land') { const c = to.via; walk(c ? [...c, to.at] : [to.at]); } if (to.yaw !== undefined) L.push({ t: 'face', yaw: to.yaw });
  }
  get there() { return !this.legs.length && !this.next; }
  turn(yaw, dt, rate = 3.4) { const d = near(this.yaw, yaw), want = clamp(d * 5.5, -rate, rate); this.spin += (want - this.spin) * min(1, dt * 11); this.yaw += this.spin * dt; this.ph += abs(this.spin) * dt * 0.30; return abs(d); }
  still(dt) { this.v = max(0, this.v - dt * 3); this.spin *= max(0, 1 - dt * 11); }
  move(dt) {
    let l = this.legs[0]; if (!l) { this.still(dt); if (this.next) this.go(this.next); return; }
    if (l.t === 'free') { this.free(); this.legs.shift(); return this.move(dt); }
    if (l.t === 'face') { this.v = max(0, this.v - dt * 3); if (this.turn(l.yaw, dt) < 0.03 && abs(this.spin) < 0.25) this.legs.shift(); return; }
    if (l.t === 'walk') {
      if (!l.run) this.lay(l); if (l.wait && l.len - l.s < 1.5 && this.take(l.wait)) { const n = this.legs[1]; this.legs.shift(); n.run = null; this.lay(n); l = n; }
      const left = l.len - l.s, p = this.along(l, l.s), q = this.along(l, min(l.len, l.s + 0.22)), far = left > 0.02, dir = far && hypot(q[0] - p[0], q[1] - p[1]) > 1e-4 ? atan2(-(q[0] - p[0]), q[1] - p[1]) : this.yaw, off = left > 0.12 ? this.turn(dir, dt) : (this.spin *= max(0, 1 - dt * 9), this.yaw += this.spin * dt, 0);
      const goal = min(this.pace, sqrt(2 * 1.5 * max(0, left)) + 0.05) * clamp(1.25 - off * 1.05, 0, 1); this.v += clamp(goal - this.v, -dt * 3.2, dt * 2.1); l.s = min(l.len, l.s + this.v * dt); [this.x, this.y] = this.along(l, l.s); const A = this.half; this.ph += this.v * dt * DUTY / (2 * A);
      this.z += (ground(l.zone, this.x, this.y) - this.z) * min(1, dt * 9); if (l.len - l.s < 0.006) { if (l.wait) { this.v = 0; this.take(l.wait) && this.legs.shift(); if (this.legs[0] === l) this.load && this.load.size.how !== 'front' ? this.still(dt) : this.turn(PI * 0.62, dt); } else this.legs.shift(); } return;
    }
    /* one long step, from foothold to foothold: face it, then one foot, then the other */
    if (!l.from) { const yaw = atan2(-(l.to[0] - this.x), l.to[1] - this.y); this.v = max(0, this.v - dt * 4); if (this.turn(yaw, dt) > 0.12) return; const d = hypot(l.to[0] - this.x, l.to[1] - this.y); Object.assign(l, { from: [this.x, this.y, this.z], w0: this.w, yaw, u: 0, T: 0.62 + d * 0.52 + abs(l.to[2] - this.z) * 0.7 + (this.load ? 0.12 : 0), k: frac(this.ph) < 0.5 ? 1 : 0 }); }
    l.u = min(1, l.u + dt / l.T); this.v = 0; this.turn(l.yaw, dt); const e = ease((l.u - 0.06) / 0.88); this.x = lerp(l.from[0], l.to[0], e); this.y = lerp(l.from[1], l.to[1], e); this.z = lerp(l.from[2], l.to[2], ease((l.u - 0.10) / 0.80)); this.w = lerp(l.w0, l.w, e);
    if (l.u >= 1) { this.zone = l.zone; this.w = l.w; this.legs.shift(); this.ph = Math.floor(this.ph) + (l.k ? 0.31 : 0.81); if (this.next) this.go(this.next); }
  }
  get half() { return (0.19 + 0.115 * this.v) * (this.skirt ? 0.8 : this.load ? 0.92 : 1); }
  /* round the corners off a path, and measure it */
  lay(l) { let P = [[this.x, this.y], ...l.pts.map(p => [p[0], p[1]])].filter((p, i, a) => !i || hypot(p[0] - a[i - 1][0], p[1] - a[i - 1][1]) > 0.01); for (let n = 0; n < 3 && P.length > 2; n++) { const Q = [P[0]]; for (let i = 0; i < P.length - 1; i++) { const [a, b] = [P[i], P[i + 1]]; if (i) Q.push([lerp(a[0], b[0], 0.25), lerp(a[1], b[1], 0.25)]); if (i < P.length - 2) Q.push([lerp(a[0], b[0], 0.75), lerp(a[1], b[1], 0.75)]); } Q.push(P[P.length - 1]); P = Q; } l.run = P; l.at = [0]; for (let i = 1; i < P.length; i++) l.at.push(l.at[i - 1] + hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); l.len = l.at[P.length - 1]; l.s = 0; }
  along(l, s) { let i = 1; while (i < l.at.length - 1 && l.at[i] < s) i++; if (l.at.length < 2) return l.run[0]; const f = clamp((s - l.at[i - 1]) / (l.at[i] - l.at[i - 1] || 1)); return [lerp(l.run[i - 1][0], l.run[i][0], f), lerp(l.run[i - 1][1], l.run[i][1], f)]; }
  /* where the feet are, from where the body is */
  feet() {
    const l = this.legs[0], c = cos(this.yaw), s = sin(this.yaw);
    if (l && l.t === 'step' && l.from) return [0, 1].map(k => { const side = k ? 0.09 : -0.09, u = k === l.k ? clamp((l.u - 0.04) / 0.44) : clamp((l.u - 0.50) / 0.44), e = ease(u), C = cos(l.yaw), S = sin(l.yaw), x = lerp(l.from[0], l.to[0], e) + C * side - this.x, y = lerp(l.from[1], l.to[1], e) + S * side - this.y, up = l.to[2] > l.from[2] ? 0.16 : 0.13, z = lerp(l.from[2], l.to[2], l.to[2] > l.from[2] ? ease(u * 1.35) : ease(u * 1.35 - 0.35)) + up * sin(PI * u) - this.z; return [x * c + y * s, -x * s + y * c, z, k === l.k ? 0 : 0.5 * sin(PI * clamp((l.u - 0.36) / 0.34))]; });
    const m = clamp(max(this.v / 0.55, abs(this.spin) / 1.6)), go = clamp(this.v / 0.35), A = this.half * go; return [0, 1].map(k => { const [y, up, heel] = gait(this.ph, A, k), side = k ? 0.09 : -0.09, X = this.x + c * side - s * y, Y = this.y + s * side + c * y; return [side, y, (this.zone === 'land' || l && l.t === 'step' ? 0 : ground(this.zone, X, Y) - this.z) + up * 0.055 * m, heel * go * (this.skirt ? 0.6 : 1)]; });
  }
}

/* ================= who and what ================= */
let things = [], people = [], hands = [], here = null, last = 0, since = 0;
const rest = (e, p) => p.boat ? [...on(...p.boat), p.z - DECK, p.ang, 1] : [p.land[0], p.land[1], 0, p.ang, 0];
class Thing { constructor(job, kind, at) { Object.assign(this, { job, kind, at, want: at, by: null, live: 1, pose: rest(this, at), size: size(kind) }); things.push(this); } }
/* where to stand to pick something up or put it down there */
function beside(e, p) {
  const s = e.size, r = 0.17 + s.d; if (p.land) return s.how === 'front' ? { zone: 'land', at: [p.land[0] - r, p.land[1]], yaw: -PI / 2 } : s.how === 'head' && e.kind === 'sofa' ? { zone: 'land', at: [p.land[0] - 0.62, p.land[1]], yaw: PI } : { zone: 'land', at: [p.land[0] - s.w - 0.24, p.land[1]], yaw: PI };
  const [x, y] = p.boat; if (y > 1.85) { const long = LONG[e.kind]; return { zone: 'A', at: on(x + (long ? 0.30 : 0), long ? y - 0.55 : max(1.93, y - r)), yaw: 0, via: abs(x) < 0.3 && y > 2.6 ? [on(0.10, 2.0)] : null }; }
  const c = [0.05, 0.85], d = hypot(c[0] - x, c[1] - y), u = d > 0.2 ? [(c[0] - x) / d, (c[1] - y) / d] : [0, -1], at = [x + u[0] * r, y + u[1] * r]; return { zone: 'B', at: on(...at), yaw: atan2(u[0], -u[1]) };
}
/* a passenger, and the box they'll sit on */
class Passenger { constructor(job, kind, at) { Object.assign(this, { job, kind, at, want: at, sit: at.boat ? 1 : 0, busy: 0 }); this.w = at.boat ? null : this.up(at); people.push(this); } up(at) { return new Walker(this.kind, at.land[0], at.land[1], at.ang, 'land'); } }
/* where they stand just before sitting down */
const before = p => { const a = p.ang, [x, y] = p.boat, at = on(x - sin(a) * 0.385, y + cos(a) * 0.385); return y > 1.85 ? { zone: 'A', at, yaw: a, via: y < 2.6 ? [on(-0.02, 2.05), on(-0.02, 2.55)] : [on(-0.02, 2.05), on(0, 2.5), on(0.36, 2.95)] } : { zone: 'B', at, yaw: a }; };
const seatAt = p => ({ boat: [p.boat[0] + sin(p.ang) * 0.06, p.boat[1] - cos(p.ang) * 0.06], z: p.z, ang: p.ang, fills: p.fills });

/* room on board. Nothing that's already down is moved to make space */
const taken = (i, but) => [...things, ...people].some(e => e.job !== but && [e.at, e.want].some(p => p.boat && (p.fills || []).includes(i)));
function spotsFor(j, q) {
  const place = (at, ang, fills) => ({ boat: at, ang, fills, z: deckZ(at[0], at[1]) }), any = () => { const i = SPOTS.findIndex((_, k) => !taken(k) && !used.includes(k)); used.push(i < 0 ? 9 : i); return i < 0 ? 9 : i; }, used = [];
  if (q.kind === 'sofa') return [!taken(0) && !taken(1) ? place([0, 2.42], PI, [0, 1]) : place([0, 0.42], PI, [4, 6, 9])];
  if (LONG[q.kind]) return [!taken(2) ? place([q.kind === 'bicycle' ? 0.05 : 0, 3.02 - (q.kind === 'mattress' ? 0.25 : 0)], 0, [2]) : place([0.5, 0.3], 0, [6, 7])];
  if (q.folk) return q.folk.map((_, i) => { const k = any(), at = SPOTS[k]; return place(at, (at[0] > 0 ? -1 : 1) * (0.25 + 0.5 * hash(j.n, i, 3)), [k]); });
  const k = any(); return [place(SPOTS[k], (hash(j.n, 1, 3) - 0.5) * 0.9 + (size(q.kind).across || 0), [k])];
}
/* and room on the landing: the first gap that's long enough */
function berths(j, q) {
  const s = q.folk ? null : size(q.kind), len = q.folk ? q.folk.length * 0.85 + 0.35 : s.how === 'front' ? s.w * 2 + 0.5 : s.d * 2 + 0.4, used = [...things, ...people].flatMap(e => [e.at, e.want]).filter(p => p.land).map(p => p.fills).sort((a, b) => a[0] - b[0]); let y = 6.6; for (const [a, b] of used) if (b > y + 0.001 && a < y + len - 0.001) y = b; const fills = [y, y + len], x = 0.42 + 0.28 * hash(j.n, 4, 4);
  if (q.folk) return q.folk.map((_, i) => ({ land: [0.42 + 0.12 * hash(j.n, i, 6), y + 0.5 + i * 0.85], ang: PI * 0.75 + hash(j.n, i, 8) * 0.8, fills }));
  return [{ land: [x, y + len / 2], ang: s.how === 'front' || q.kind === 'sofa' ? -PI / 2 + (hash(j.n, 2, 8) - 0.5) * 0.5 * (q.kind === 'sofa' ? 0 : 1) + (s.across || 0) : (hash(j.n, 2, 8) - 0.5) * 0.06, fills }];
}

/* ================= from one moment to the next ================= */
const reset = () => { things = []; people = []; hands = []; walkers = []; lock = {}; queue = []; jobs.clear(); here = null; };
const jobs = new Map(), key = j => j.n + (j.id || j.tag);
function settle() { for (const p of [...people]) { if (p.w) { p.w.free(); walkers = walkers.filter(w => w !== p.w); } p.at = p.goal = p.want; p.busy = 0; p.sit = p.at.boat ? 1 : 0; p.w = p.at.boat ? null : p.up(p.at); } for (const e of things) { e.at = e.want; e.by = null; e.pose = rest(e, e.at); } for (const h of hands) homeward(h, true); lock = {}; queue = []; }
function homeward(h, now) { const [x, y] = h.home, yaw = PI * (0.62 + h.i * 0.16); h.job = null; h.load = null; h.u = 0; h.does = 'home'; if (now) Object.assign(h, { x, y, z: 0, yaw, w: 0, zone: 'land', v: 0, spin: 0, legs: [], next: null }); else h.go({ zone: 'land', at: [x, y], yaw }); }
/* o: {T, moored, open: whether the boat's fast alongside, t, calm} */
function update(o) {
  const { T, t } = o, dt = clamp(t - last, 0, 0.1); last = t; const at = o.moored ? T.at : null, want = new Map();
  if (at !== here) { here = at; since = t; walkers = walkers.filter(w => !w.hand); hands = []; lock = {}; queue = []; if (at) hands = handsAt(at).map((k, i) => { const h = new Walker(k, ...HOMES[i], 0, 'land'); Object.assign(h, { hand: 1, home: HOMES[i], i, seed: i * 17 + 3 }); homeward(h, true); return h; }); }
  for (const j of T.aboard) want.set(key(j), [j, 'boat']); if (at) { for (const j of T.landed || []) want.set(key(j), [j, 'land', 1]); for (const j of T.offers) if (j.from === at) want.set(key(j), [j, j.taken ? 'boat' : 'land']); }
  for (const [k, J] of jobs) if (!want.has(k)) { const out = e => e.job === J; for (const e of things.filter(out)) if (e.by) homeward(e.by, true); for (const p of people.filter(out)) if (p.w) { p.w.free(); walkers = walkers.filter(w => w !== p.w); } things = things.filter(e => e.job !== J); people = people.filter(e => e.job !== J); jobs.delete(k); }
  /* what's awkward to place goes first */
  const rank = q => q.kind === 'sofa' ? 0 : LONG[q.kind] ? 1 : q.folk ? 2 : 3, all = [...want].map(([k, w]) => ({ k, w, q: forJob(w[0]) })).sort((a, b) => rank(a.q) - rank(b.q));
  for (const { k, w: [j, where, landed], q } of all) {
    let J = jobs.get(k); const side = where === 'boat' ? 'boat' : 'land';
    if (!J) { J = { q, side, n: j.n }; J[side] = side === 'boat' ? spotsFor(j, q) : berths(j, q); jobs.set(k, J); if (q.folk) q.folk.forEach((f, i) => { const p = new Passenger(J, f, J[side][i]); p.i = i; p.seat = side === 'boat' || !landed ? new Thing(J, 'seat', side === 'boat' ? seatAt(J.boat[i]) : luggage(J.land[i])) : null; if (p.seat) side === 'boat' ? Object.assign(p.seat, { for: p.want, spot: p.seat.at }) : p.seat.home = p.seat.at; }); else new Thing(J, q.kind, J[side][0]); continue; }
    if (J.side !== side) { J.side = side; if (!J[side] || side === 'boat' && J.boat.some(p => p.fills.some(i => taken(i, J)))) J[side] = side === 'boat' ? spotsFor(j, q) : berths(j, q); J.landed = landed; if (q.folk) for (const p of people) { if (p.job === J) p.want = J[side][p.i]; } else for (const e of things) if (e.job === J) e.want = J[side][0]; }
  }
  /* someone's box goes aboard ahead of them, and only comes back if they've changed their mind and got off it */
  for (const p of people) if (p.seat) p.seat.want = p.want.boat ? seatAt2(p) : p.job.landed || p.at.boat || p.w && p.w.zone !== 'land' ? p.seat.at : p.seat.home || (p.seat.home = luggage(p.job.land[p.i]));
  if (!at || o.calm) return settle(); if (!o.open) since = t;
  if (t > since + 0.4) { for (const p of people) passenger(p, dt); for (const h of hands) hand(h, dt); }
  for (const e of things) e.live += ((e.by ? 0 : 1) - e.live) * min(1, dt * 3); for (const w of walkers) { const foot = Math.floor(w.ph * 2); w.move(dt); if (Math.floor(w.ph * 2) !== foot && w.v > 0.25) window.Sound.step(w.w ? 0.8 : clamp(0.75 - Math.hypot(w.x, w.y) / 14, 0.2, 0.7), w.x / 6); aside(w, dt); w.sag += (dip(w.feet()) - w.sag) * min(1, dt * 13); }
  for (const h of hands) if (h.load) carry(h);
}
const luggage = p => ({ land: [0.98, p.land[1] - 0.08], ang: -PI / 2, fills: p.fills }), seatAt2 = p => p.seat.for === p.want ? p.seat.spot : (p.seat.for = p.want, p.seat.spot = seatAt(p.want));
/* give way a little to anyone close by */
function aside(w, dt) { let push = 0; if (w.zone === 'land' && w.v > 0.3 && w.w === 0) { const rx = cos(w.yaw), ry = sin(w.yaw); for (const q of walkers) { if (q === w || q.w > 0) continue; const x = q.x - w.x, y = q.y - w.y, ahead = -x * ry + y * rx, side = x * rx + y * ry; if (ahead > -0.4 && ahead < 1.3 && abs(side) < 0.6) push -= (side < 0 ? -1 : 1) * (0.6 - abs(side)) * 0.7; } } w.off += (clamp(push, -0.24, 0.24) - w.off) * min(1, dt * 3.5); }
function passenger(p, dt) {
  const w = p.w; if (p.busy) { p.u += dt / 1.25; if (p.u < 1) return; if (p.busy < 0) { p.sit = 1; p.at = p.goal; w.free(); walkers = walkers.filter(q => q !== w); p.w = null; } p.busy = 0; return; }
  if (p.sit) {                                                       // time to get up?
    if (p.want.boat) return; const b = before(p.at); if (lock[b.zone]) return; const q = new Walker(p.kind, b.at[0], b.at[1], b.yaw, b.zone); q.take(b.zone); p.w = q; p.sit = 0; p.busy = 1; p.u = 0; p.at = {}; p.goal = null; return;
  }
  if (p.goal !== p.want) { if (p.want.boat ? p.seat && p.seat.at !== p.seat.want || p.seat && p.seat.by : !p.goal && p.at === p.want) return; if (p.want.boat && w.zone === 'land' && p.want !== p.at && things.some(e => e.at.boat && e.at !== e.want && e.at.fills && e.at.fills.some(f => p.want.fills.includes(f)))) return; p.goal = p.want; w.go(p.want.boat ? before(p.want) : { zone: 'land', at: p.want.land, yaw: p.want.ang }); return; }
  if (w.there && p.at !== p.want) { if (p.want.boat) { p.busy = -1; p.u = 0; } else p.at = p.want; }
}
function hand(h, dt) {
  const e = h.job; if (!e) {
    const c = things.filter(q => q.at !== q.want && !q.by && !(q.kind === 'seat' && q.want.land && people.some(p => p.seat === q && p.at.boat))); c.sort((a, b) => !!b.at.boat - !!a.at.boat || (b.kind === 'seat') - (a.kind === 'seat')); if (!c.length) { if (h.does !== 'home') homeward(h); return; } h.job = c[0]; c[0].by = h; h.does = 'fetch'; h.go(beside(c[0], c[0].at)); return;
  }
  if (h.does === 'fetch') { if (e.want === e.at) { e.by = null; homeward(h); return; } if (h.there) { h.does = 'lift'; h.u = 0; h.load = e; h.rest = e.pose.slice(); const a = h.yaw + held(e.kind)[3]; h.flip = near(a, h.rest[3] + swing(e, h.rest[3], a)); } return; }
  if (h.does === 'lift') { h.u += dt / (e.size.how === 'front' ? 1.15 : 1.5); if (h.u >= 1) { h.does = 'carry'; h.to = e.want; h.go(beside(e, e.want)); } return; }
  if (h.does === 'carry') { if (h.to !== e.want) { h.to = e.want; h.go(beside(e, e.want)); } else if (h.there) { h.does = 'lower'; h.u = 1; h.rest = rest(e, h.to); h.rest[3] = e.pose[3] + swing(e, e.pose[3], h.rest[3]); } return; }
  h.u -= dt / (e.size.how === 'front' ? 1.15 : 1.5); if (h.u <= 0) { e.at = h.to; e.by = null; e.pose = h.rest; h.load = null; window.Sound.putDown(); h.job = null; h.does = 'free'; }
}
/* long things look the same either way round, so turn them the short way */
const swing = (e, yaw, ang) => { const d = near(yaw, ang); return LONG[e.kind] && e.kind !== 'bicycle' && abs(d) > PI / 2 ? d - sign(d) * PI : d; };
/* how far through lifting it: the bend comes first, then it leaves the ground */
const lift = h => h.does === 'lift' || h.does === 'lower' ? { up: ease((h.u - 0.40) / 0.60), bend: ease(h.u / 0.42) * (1 - ease((h.u - 0.42) / 0.55)) } : { up: h.load ? 1 : 0, bend: 0 };
function carry(h) {
  const e = h.load, { up } = lift(h), [x, y, z, a] = held(e.kind), c = cos(h.yaw), s = sin(h.yaw), l = h.legs[0], step = l && l.t === 'step' && l.from ? sin(PI * l.u) : 0, bob = e.size.how === 'wheel' ? 0 : -h.sag, yaw = h.yaw + a + h.flip, fwd = e.size.how === 'head' ? 0.42 * sin(PI * up) : 0, X = h.x + c * (x + h.off) - s * (y + fwd), Y = h.y + s * (x + h.off) + c * (y + fwd), Z = h.z + z + bob + step * (e.size.how === 'wheel' ? 0.30 : 0.03);
  if (up >= 1) { e.pose = [X, Y, Z, yaw, h.w]; return; } const r = h.rest, k = e.size.how === 'head' ? ease(up * 1.05) : up; e.pose = [lerp(r[0], X, k), lerp(r[1], Y, k), lerp(r[2], Z, up), r[3] + swing(e, r[3], yaw) * k, h.w];
}

/* ================= the picture ================= */
/* angles for two hands to reach for a point ahead, from hanging straight down; the point is measured from the hips' upright position */
const reach = (y, z, lean, sz) => { const c = cos(lean), s = sin(lean), sy = 0.49 * s, zz = 0.86 * sz + 0.49 * c * sz, dy = y - sy, dz = z - zz, Y = dy * c - dz * s, Z = dy * s + dz * c; return clamp(atan2(Y, -Z) - 0.11, -0.4, 3.05); };
/* put a thing or a person where it belongs. frame: the landing's; boat: the boat as it's riding now */
function draw(o, onDeck, onLand) {
  const { frame, ride, t, calm, mo } = o, inBoat = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, BOAT, -FWD, DECK, 1], toBoat = mul4(ride, inBoat);
  const pusher = (base, w) => { if (w >= 1) { const b = mul4(inBoat, base); return (k, i, m) => onDeck(k, i, mul4(b, m)); } if (!frame) return () => {}; let b = mul4(frame, base); if (w > 0) { const q = mul4(toBoat, base); b = b.map((v, i) => lerp(v, q[i], w)); } return (k, i, m) => onLand(k, i, mul4(b, m)); };
  for (const e of things) { const [x, y, z, a, w] = e.pose; living(e.kind, I, { t: t + e.job.n, seed: e.job.n * 7, still: calm, live: e.live, pit: w * mo.pit, rol: w * mo.rol }, pusher(mat(x, y, z, a), w)); }
  for (const p of people) if (p.sit) living('sit_' + p.kind, I, { t: t + p.i * 3.7, seed: p.job.n * 7 + p.i, still: calm, pit: mo.pit, rol: mo.rol }, pusher(mat(...on(...p.at.boat), p.at.z - DECK, p.at.ang), 1)); else {
    const pose = stance(p.w, t, calm, mo); if (p.busy) { const f = p.busy < 0 ? p.u : 1 - p.u, e = ease(f); pose.back = 0.40 * e; pose.drop = 0.43 * e; pose.lean = 0.50 * sin(PI * ease(f * 0.92 + 0.04)) + 0.02; pose.arms = FULL[p.kind] ? [0, 0] : [0.55 * e, 0.55 * e]; pose.squeeze = 0.25 * e; }
    figure(p.kind, pose, pusher(mat(p.w.x + cos(p.w.yaw) * p.w.off, p.w.y + sin(p.w.yaw) * p.w.off, p.w.z, p.w.yaw), p.w.w)); }
  for (const h of hands) {
    const pose = stance(h, t, calm, mo), e = h.load; if (e) { const { up, bend } = lift(h);
      const s = e.size, low = clamp((0.72 - (h.rest[2] - h.z) - s.h * 0.5) / 0.6, 0.2, 1.25) * bend; pose.lean = (pose.lean || 0) * (1 - bend) + 0.95 * low - 0.06 * up; pose.drop = 0.42 * low; pose.back = 0.22 * low; pose.nod = -0.12 * bend; const hold = ease(h.u / 0.36), px = e.pose[0] - h.x, py = e.pose[1] - h.y, c = cos(h.yaw), sn = sin(h.yaw), ahead = -px * sn + py * c, z = e.pose[2] - h.z, swingA = pose.arms;
      const flat = s.how === 'front' ? [ahead - s.d * 0.35, z + (s.across ? 0.48 : min(s.h * 0.3, 0.12))] : s.how === 'head' ? [ahead + 0.10 * up, z + 0.02] : s.how === 'shoulder' ? [ahead + 0.30 * up, z + 0.04] : [0.30, z + 0.95], a = reach(flat[0], flat[1] + pose.drop, pose.lean, 1); pose.squeeze = s.how === 'front' ? clamp((0.24 - s.w) / 0.45, -0.12, 0.4) * hold : 0;
      /* and where each hand takes hold, for folk.js: x, y, z from the feet, how firmly, and which way the palm faces */
      const wide = min(s.w + 0.015, 0.34), grab = s.how === 'front' ? [-1, 1].map(k => [k * wide, ahead - 0.03, z + clamp(s.h * 0.42, 0.05, 0.22), hold, s.w > 0.34 || s.h < 0.12 ? 'up' : 'in']) : s.how === 'shoulder' ? [[-s.w - 0.07, ahead + 0.27, z + 0.004, hold, 'up'], up < 0.6 ? [0.2, ahead + 0.1, z, hold * (1 - ease(up / 0.6)), 'in'] : null] : s.how === 'head' ? [-1, 1].map(k => [k * 0.30, ahead + 0.05, z + (e.kind === 'sofa' ? 0.105 : -0.02), hold, 'up']) : null; if (grab) pose.grab = grab;
      const both = s.how === 'front' || s.how === 'head' || up < 0.6; pose.arms = [lerp(swingA[0], a, hold), both ? lerp(swingA[1], a, hold * (s.how === 'front' || s.how === 'head' ? 1 : 1 - ease(up / 0.6))) : swingA[1]]; }
    figure(h.kind, pose, pusher(mat(h.x + cos(h.yaw) * h.off, h.y + sin(h.yaw) * h.off, h.z, h.yaw), h.w));
  }
}
const I = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
/* walking, stepping over or standing about */
function stance(w, t, calm, mo) {
  const go = clamp(w.v / 0.9), idle = calm ? 0 : 1 - go, n = w.seed, beat = cos(2 * PI * w.ph), l = w.legs[0], step = l && l.t === 'step' && l.from ? sin(PI * l.u) : 0, swingA = FULL[w.kind] ? 0 : 0.42 * go, bal = FULL[w.kind] ? 0 : 0.22 * step;
  return { now: { legs: 1, go, seed: n, still: calm }, feet: w.feet(), sag: w.sag, lean: 0.05 * go + 0.10 * step + (mo.pit * 0.75 * w.w) + drift(t * 0.45, n) * 0.018 * idle, sway: -mo.rol * 0.75 * w.w + drift(t * 0.4 + 9, n) * 0.018 * idle + sin(2 * PI * w.ph) * 0.014 * go, twist: -beat * 0.05 * go, arms: [-beat * swingA + bal + 0.02, beat * swingA + bal + 0.02], nod: -0.03 * go - 0.12 * step + drift(t * 0.5, n + 5) * 0.12 * idle, yaw: drift(t * 0.32, n + 2) * lerp(0.18, 0.8, idle) + clamp(w.spin * 0.10, -0.3, 0.3) };
}
/* the two dockhands at a harbour you're coming in to, waiting */
function waiting(id, o, onLand) { handsAt(id).forEach((k, i) => { const w = { kind: k, x: HOMES[i][0], y: HOMES[i][1], z: 0, yaw: PI * (0.62 + i * 0.16), v: 0, spin: 0, ph: 0, w: 0, seed: i * 17 + 3, legs: [], feet: () => [[-0.09, 0, 0, 0], [0.09, 0, 0, 0]] }; const b = mul4(o.frame, mat(w.x, w.y, 0, w.yaw)); figure(k, stance(w, o.t, o.calm, { pit: 0, rol: 0 }), (q, j, m) => onLand(q, j, mul4(b, m))); }); }
/* models that will be wanted before long */
const soon = T => [...new Set([...handsAt(T.at), 'seat', ...[...T.aboard, ...T.offers].flatMap(j => (forJob(j).folk || []).flatMap(k => [k, 'sit_' + k]))])];
window.Crew = { update, draw, waiting, soon, reset, get state() { return { things, people, hands, lock, queue }; } };
})();
