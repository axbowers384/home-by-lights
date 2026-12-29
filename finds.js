/* finds.js: what there is to discover when you're exploring. Where each thing is, what it looks like, how you hear about it, and the logbook that remembers it.
   The logbook is kept apart from Deliveries, under its own name in the browser. The short ids (float, wreck and so on) are what's saved, so don't change them. */
(function () {
'use strict';
const { M, W, D2R, LIGHTS, bearing, dist, room, way, reach, hash } = window.World, { KINDS, C, egg, part, mark, bend } = window.Props, { sheet, loft, swimmer, step, mix } = window.Wild;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ease = t => t * t * (3 - 2 * t), light = id => LIGHTS.find(L => L.id === id);

/* ---------- the tide going up and down. low is the time of a low water; it's back again every 12.4 hours ---------- */
const ROUND = 12.4, height = G => -Math.cos((G.hours - G.low) / ROUND * 2 * Math.PI);          // -1 at low water, 1 at high
const nextLow = G => G.low + ROUND * Math.ceil((G.hours - G.low) / ROUND - 1e-6), bare = G => height(G) < -0.5;      // showing for about two hours either side
/* the same day comes round again at dusk, a day and a night after the first one. The tide carries on from where it was */
const DUSK = 17.5, DAWN = 32.4;      // half past five, and nearly half past eight the next morning, when it's light enough to see by
function turn(G) { if (G.hours < DUSK + 24) return false; G.hours -= 24; G.low -= 24; G.tide = { ...G.tide, top: G.tide.top - 24 }; return true; }
function waitLow(G) { G.hours = G.low = nextLow(G); return turn(G); }

/* ---------- things ----------
   at: where it is, in miles. r: how close you have to come. hail: what you notice first, from so many miles off. hard: how close you can get, in miles, before you'd hit it.
   lines: the two lights to rule bearings from. told: how you hear of it. */
const lap = (G, x, y, a, b, hours) => { const t = G.hours / hours * 2 * Math.PI; return [x + Math.cos(t) * a, y + Math.sin(t) * b]; };
const THRIPP = [9.95, 2.72], GLEAM = [6.95, 6.75, 0.6];
const FINDS = [
  { id: 'float', name: 'A bottle on a net float', at: G => G.float || null, r: 0.045, hail: [0.7, 'There’s a small light low on the water'],
    text: 'An old net float with a lantern wired to it, and a bottle tied underneath. There’s a note inside: “The Constance lies where Merrin Point bears {otherwise} and Dunlin Head bears {nearly}. She shows at low water.” Both bearings are now ruled on your chart.' },
  { id: 'wreck', name: 'The Constance', at: () => [9.85, 1.25], r: 0.11, hard: 0.013, hail: [0.4, 'Something dark is standing out of the water'], lines: ['otherwise', 'nearly'], low: 1,
    told: 'The note in the bottle: the Constance lies where Merrin Point bears {otherwise} and Dunlin Head bears {nearly}. She shows at low water.',
    text: 'Her ribs stand out of the water in two rows, with the stump of a mast between them. She went down in 1911 with a cargo of slates, and most of them are still here. In an hour or two the tide will cover her again.' },
  { id: 'steeple', name: 'The steeple on Middle Bank', at: () => [6.8, 3.8], r: 0.1, hard: 0.01, hail: [0.4, 'There’s a bell ringing, and no harbour near it. It’s'], lines: ['far', 'hours'],
    told: 'Tapped out on the radio, over and over: a bell rings on Middle Bank where two lights cross. One flashes four times every 20 seconds, and bears {far}. The other flashes once every five seconds, and bears {hours}.',
    text: 'The top of a church steeple, with a weathercock on it. There was a village here once, before the sea came over Middle Bank. The bell is still hung, and the swell rings it.' },
  { id: 'light', name: 'The light on Thripp Island', at: () => THRIPP, r: 0.36, hail: [2.6, 'There’s a light that isn’t in the list. It’s'],
    told: 'At {place} they say there’s a light in the south-east some nights, out past Merrin Point. Nobody knows who keeps it.',
    text: 'It flashed five times, over and over, until you were close. Then it went out. There’s no tower, no rock and no island, only deep water. Commander Thripp drew an island here in 1851. Perhaps he saw it too.' },
  { id: 'whales', name: 'Three whales', at: G => lap(G, 2.9, 3.9, 0.5, 0.4, 4), r: 0.13, hail: [0.5, 'Something big is breathing out there'],
    told: 'At {place} they’ve heard whales at night, blowing somewhere between Calder Head and the Anvil.',
    text: 'Three humpbacks, going round and round over the deep water off Calder Head. You can hear each breath, and smell it: they’ve been eating herring.' },
  { id: 'gleam', name: 'Glowing water', at: () => GLEAM, r: 0.36, 
    told: 'At {place} somebody rowed home from east of Stennay and says the water lit up at every stroke.',
    text: 'The water is full of tiny living things that light up when they’re disturbed. Every breaking wave does it, and so do you. Keep moving, and look back at your wake.' },
  { id: 'seals', name: 'The singing ledge', at: () => [3.95, 7.0], r: 0.1, hard: 0.016, hail: [0.45, 'Somebody seems to be singing, badly. It’s'],
    told: 'At {place} they say you can hear singing off the west end of Stennay, where nobody lives.',
    text: 'Seven grey seals on a ledge that the chart doesn’t show. They sing at night to tell each other where they are, and they aren’t at all pleased to see your light.' },
  { id: 'sofa', name: 'A sofa, with a goose', at: G => lap(G, 7.6, 3.0, 0.7, 0.3, 9), r: 0.05, hail: [0.7, 'There’s a small light low on the water'],
    told: 'At {place} there’s talk of a small light drifting about in the South Channel, and of something honking at it.',
    text: 'It must have slid off somebody’s deck. There’s a lantern on one arm of it, still lit, and a goose sitting in the middle. The goose has plainly been at sea for some time and doesn’t want to be rescued.' },
  /* the outer sound, east of Merrin Point */
  { id: 'ice', name: 'A piece of ice', at: G => lap(G, 15.6, 3.9, 0.55, 0.4, 11), r: 0.09, hard: 0.008, hail: [0.6, 'There’s something pale on the water'],
    told: 'At {place} they’ve seen something white going round the edge of the Deep. It had no lights, and it didn’t answer.',
    text: 'It’s about the size of a cottage, and blue where your lantern catches it. It has come a very long way south and it’s nearly finished. Now and then it cracks, and lets out air that was shut in before there was anybody to breathe it.' },
  { id: 'stones', name: 'The nine stones', at: () => [13.65, 3.15], r: 0.1, hard: 0.011, low: 1, hail: [0.4, 'There are things standing up out of the water'], lines: ['fhead', 'kirk'],
    told: 'The stones stand where Farrow Head bears {fhead} and Kirk Holm light bears {kirk}. They show at low water.',
    text: 'Nine stones in a ring, black and wet, standing a little way out of the sea. The chart gives sixty metres here. Either they’re very tall, or they’re standing on something that isn’t on the chart. In an hour or two they’ll be gone again.' },
  { id: 'pack', name: 'Six fins', at: G => lap(G, 14.0, 4.3, 0.55, 0.3, 5), r: 0.12, hail: [0.4, 'Something breathed out, quite close. It’s'],
    told: 'At {place} they say something’s hunting south of Farrow Head, and that the seals have all come ashore.',
    text: 'Killer whales, going along together in the dark and in no hurry. They came over to look at you. The biggest turned on its side so that it could see you better, and then they went back to what they were doing. You’ve been considered, and left alone.' },
  { id: 'door', name: 'A front door', at: G => lap(G, 16.4, 2.5, 0.35, 0.3, 10), r: 0.06, hail: [0.4, 'Somebody’s knocking. It’s'],
    told: 'At {place} they say that on a still night you can hear somebody knocking, out in the open water between Ward Rock and the Hounds.',
    text: 'It’s a green front door, floating flat, with a brass 4 on it and a knocker. The swell lifts the knocker and lets it drop. There’s nothing underneath it. You did look.' }
];
const find = id => FINDS.find(f => f.id === id);
/* the bearing of a light from a thing, as you'd write it down */
const bears = (f, id) => { const L = light(id); return Math.round(bearing(...f.at(), L.cx, L.cy)) % 360; }, deg = b => String(b).padStart(3, '0') + '°';
const fill = (s, id, place) => s.replace(/\{(\w+)\}/g, (_, k) => k === 'place' ? place || 'the harbour' : deg(bears(find(id === 'float' ? 'wreck' : id), k)));

/* ---------- the logbook ---------- found: when. heard: where you heard of it. ruled: how many of the lines from the radio you've put on the chart. said: what you've asked the people on the docks */
const KEY = 'enough.finds', blank = () => ({ found: {}, heard: {}, said: {}, ruled: 0 }); let book = blank();
try { const b = JSON.parse(localStorage.getItem(KEY)); if (b && b.found && b.heard) book = Object.assign(blank(), b); } catch (e) {}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(book)); } catch (e) {} };
const got = id => !!book.found[id], count = () => FINDS.filter(f => got(f.id)).length;
function hear(id, place = '') { if (book.heard[id] !== undefined || got(id)) return false; book.heard[id] = place; save(); return true; }
/* something you've said to somebody on a dock (talk.js) */
function note(k) { if (!book.said[k]) { book.said[k] = 1; save(); } }
const heard = () => FINDS.filter(f => !got(f.id) && book.heard[f.id] !== undefined).map(f => ({ id: f.id, text: fill(f.told, f.id, book.heard[f.id]), left: f.id === 'steeple' ? 2 - book.ruled : 0 }));
/* the lines on your chart, for things you've been told of and haven't found: a light and its bearing */
const lines = () => FINDS.filter(f => f.lines && !got(f.id) && book.heard[f.id] !== undefined).flatMap(f => f.lines.slice(0, f.id === 'steeple' ? book.ruled : 2).map(id => ({ i: light(id).i, b: bears(f, id), for: f.id })));
/* the next line from the radio that still needs its light picking out of the list */
const unruled = () => { const f = find('steeple'), id = f.lines[book.ruled]; return got('steeple') || book.heard.steeple === undefined || !id ? null : { real: light(id).i, b: bears(f, id), first: !book.ruled }; };
function rule() { book.ruled++; save(); }
/* things that stay where they are are drawn on the chart once you've found them */
const drawn = () => ['wreck', 'steeple', 'light', 'gleam', 'seals', 'stones'].filter(got).map(id => { const [x, y] = find(id).at(); return [x, y, { wreck: 'the Constance', steeple: 'steeple', light: 'a light?', gleam: 'glowing water', seals: 'seals', stones: 'standing stones' }[id]]; });

/* ---------- each time you set out ---------- */
/* somewhere in open water within sight of the way out, with nothing between */
function drop(id) {
  const w = way(id); for (let n = 0; n < 400; n++) { const b = (w.out + (Math.random() - 0.5) * (n < 200 ? 90 : 160)) * D2R, d = 0.6 + Math.random() * 0.35, x = w.gate[0] + Math.sin(b) * d, y = w.gate[1] + Math.cos(b) * d; if (x > 0.4 && y > 0.4 && x < W - 0.4 && y < 7.6 && room(x, y) > 220 && window.Route.open(...w.gate, x, y, 40)) return [x, y]; } return null;
}
/* dawn: straight on to the next dusk, with the tide where it would have been */
function setOut(G) { G.hailed = {}; if (!got('float')) G.float = drop(G.from); }

/* ---------- looking out ---------- gives the nearest thing, and anything that's just happened: { hail } or { found } */
const near = { id: '', d: 99, x: 0, y: 0, low: false };      // low: it only shows near low water
function watch(G, vis) {
  near.id = ''; near.d = 99; let news = null;
  for (const f of FINDS) {
    const p = f.at(G); if (!p || (f.id === 'float' && got('float'))) continue; const d = dist(G.x, G.y, p[0], p[1]);
    if (d < near.d && f.id !== 'light') { near.id = f.id; near.d = d; near.x = p[0]; near.y = p[1]; near.low = !!f.low; }
    if (got(f.id)) continue; const hidden = f.low && !bare(G);
    if (!hidden && d < f.r) { book.found[f.id] = { sky: G.sky, at: G.hours }; if (f.id === 'float') { book.heard.wreck = ''; G.float = null; } save(); return { found: f }; }
    if (hidden && d < 0.16 && !G.hailed['deep' + f.id]) { G.hailed['deep' + f.id] = 1; news = { hail: 'There’s something under the water here, too deep to see. It might show when the tide’s low.' }; }
    if (f.hail && !hidden && !G.hailed[f.id] && d < f.hail[0] * (f.id === 'seals' || f.id === 'whales' || f.id === 'steeple' || f.id === 'pack' || f.id === 'door' ? 1 : vis)) { G.hailed[f.id] = 1; news = { hail: f.hail[1], b: bearing(G.x, G.y, p[0], p[1]) }; }
  }
  return news;
}
/* the clock runs slowly close to anything, so you don't go past it */
const slow = () => clamp((near.d - 0.18) / 0.5, 0, 1);
/* somewhere to slide off to, if you're about to hit something */
function fend(G, x, y) { const f = near.id && find(near.id); if (!f || !f.hard || (f.low && !bare(G))) return null; const d = dist(x, y, near.x, near.y); if (d >= f.hard) return null; const u = d > 1e-5 ? [(x - near.x) / d, (y - near.y) / d] : [1, 0]; return [near.x + u[0] * f.hard, near.y + u[1] * f.hard]; }
/* how brightly the water glows where you are */
const gleam = G => 1 - ease(clamp((dist(G.x, G.y, GLEAM[0], GLEAM[1]) - 0.3) / (GLEAM[2] - 0.3), 0, 1));

/* ---------- the light that isn't in the list: five flashes, then a long dark. It goes out as you come up to it ---------- */
function stray(G, t, vis) {
  const d = dist(G.x, G.y, ...THRIPP); if (d < 0.42 || d > 2.8 * vis || !reach({ x: THRIPP[0], y: THRIPP[1], h: 21, r: 2.8 }, G.x, G.y, 2.5, vis)) return null; const u = t % 20, k = Math.floor(u / 2), a = u - k * 2, on = k < 5 ? clamp(a / 0.08, 0, 1) * (a < 0.5 ? 1 : Math.exp(-(a - 0.5) / 0.07)) : 0;
  return { on, d, b: bearing(G.x, G.y, ...THRIPP), k: Math.min(1, (1 - d / (2.8 * vis)) * 4) };
}
const lamp = (G, id) => id === 'sofa' || id === 'float';
/* what's in the middle of the view, in a few words */
function inSight(G, az, tol, vis) {
  for (const f of FINDS) { const p = f.at(G); if (!p || (f.id === 'float' && got('float')) || f.id === 'light' || f.id === 'gleam' || (f.low && !bare(G))) continue; const d = dist(G.x, G.y, ...p); if (d > (lamp(G, f.id) ? 0.9 * vis : 0.22)) continue;
    const a = Math.abs(((bearing(G.x, G.y, ...p) - az + 540) % 360) - 180), wide = Math.atan(8 / (d * M)) / D2R; if (a < tol + wide) return got(f.id) ? f.name : lamp(G, f.id) ? 'A small light, low on the water' : 'Something in the water'; }
  return '';
}

/* ---------- models ---------- */
const STONE = [.17, .165, .155], WET = [.055, .05, .042], HIDE = [.030, .034, .040];
KINDS.wreck = () => [part('body', k => {
  for (let i = 0; i < 15; i++) { const u = i / 14 * 2 - 1, y = u * 11.5, w = 3.1 * Math.pow(1 - Math.abs(u) ** 2.6, .6) + .25; for (const s of [-1, 1]) { const top = .9 + 2.3 * hash(i, s + 4, 61), pts = []; for (let j = 0; j <= 5; j++) { const t = j / 5; pts.push([s * w * Math.sin(Math.min(1, t * 1.25) * 1.45), y + .10 * t * s, -2.2 + (top + 2.2) * t]); } k.path(pts, .13 - .03 * hash(i, s, 62), WET.map(v => v * (.7 + .7 * hash(i, s, 63))), 1, 6); } }
  for (const [s, z, a, b] of [[1, .1, -7, 3], [1, -.35, -9, 8], [-1, -.1, -3, 9], [-1, .45, 1, 6]]) { const n = 6; for (let i = 0; i < n; i++) { const p = q => { const y = a + (b - a) * q, w = 3.1 * Math.pow(1 - Math.abs(y / 11.5) ** 2.6, .6) + .33; return [s * w * .97, y, z]; }; k.rod(p(i / n), p((i + 1) / n), .11, WET, 1, 5); } }
  k.rod([0, -12.2, -3], [0, -13.1, 3.6], .24, WET, 1, 8); k.rod([0, 11.6, -3], [0, 13.6, 2.9], .22, WET, 1, 8, .13); k.rod([.2, 2.6, -2.5], [1.5, 4.2, 5.4], .24, C.brown.map(v => v * .7), 1, 9, .17); k.path([[1.5, 4.2, 5.2], [2.4, 1.4, 2.4], [2.7, -.8, .7]], .025, C.rope, 7, 5);
  for (let i = 0; i < 9; i++) k.box([(hash(i, 1, 64) - .5) * 3, -6 + i * 1.3, -.25 + .3 * hash(i, 2, 64)], [.7, .4, .22], [.05, .055, .066], 3, hash(i, 3, 64) * 3);
})];
KINDS.steeple = () => [part('body', k => {
  k.turn(0, 0, [[2.1, -5], [2.1, .5], [2.35, .62], [2.35, .8]], 8, STONE, 2, false); k.turn(0, 0, [[2.2, .8], [1.5, 2.6], [.75, 5.3], [.05, 8.1]], 8, [.05, .055, .066], 3, false);
  for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI * 2 + Math.PI / 8, x = Math.cos(a), y = Math.sin(a); k.box([x * 1.62, y * 1.62, 1.75], [.30, .34, .52], STONE, 2, a); k.box([x * 1.93, y * 1.93, 1.75], [.015, .22, .40], C.black, 0, a); }
  k.rod([0, 0, 7.9], [0, 0, 9.3], .035, C.iron, 4, 6);
}), part('head', k => { const y = 0; for (const s of [-1, 1]) { const q = (a, b, c, d) => s > 0 ? k.quad(a, b, c, d, C.brass, 4) : k.quad(b, a, d, c, C.brass, 4); q([-.05, y - .30, 9.32], [-.05, y + .20, 9.32], [-.05, y + .26, 9.60], [-.05, y - .22, 9.56]); q([-.05, y + .14, 9.55], [-.05, y + .36, 9.62], [-.05, y + .32, 9.86], [-.05, y + .16, 9.84]); q([-.05, y - .24, 9.44], [-.05, y - .16, 9.60], [-.05, y - .48, 9.96], [-.05, y - .58, 9.72]); } k.rod([0, -.7, 9.2], [0, .7, 9.2], .018, C.iron, 4, 5); }, [0, 0, 9.3])];
/* a lump of the sea's own making: R rings from the bottom up, [height, half-width across, half-width along], pushed in and out by smooth noise. big and small: how far. seed picks which one */
const lump = (k, R, seed, big, small, col, m, o = {}) => {
  const h3 = (x, y, z) => hash(x + z * 57, y - z * 31, seed), n3 = (x, y, z) => { const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), f = [x - X, y - Y, z - Z].map(t => t * t * (3 - 2 * t)); let v = 0; for (let i = 0; i < 8; i++) { const a = i & 1, b = i >> 1 & 1, c = i >> 2; v += h3(X + a, Y + b, Z + c) * (a ? f[0] : 1 - f[0]) * (b ? f[1] : 1 - f[1]) * (c ? f[2] : 1 - f[2]); } return v - .5; };
  const { nu = 40, nv = 44, at = [0, 0], lean = [0, 0], turn = 0, size = 1, square = 1 } = o, c = Math.cos(turn), s = Math.sin(turn);
  sheet(k, nu, nv, (u, v) => { const f = u * (R.length - 1), i = Math.min(R.length - 2, Math.floor(f)), t = f - i, [z, a, b] = R[i].map((q, n) => q + (R[i + 1][n] - q) * (n ? t * t * (3 - 2 * t) : t)), w = v * Math.PI * 2, C = Math.cos(w), S = Math.sin(w), e = q => Math.sign(q) * Math.abs(q) ** square, x0 = a * e(C), y0 = b * e(S);
    const l = Math.min(1, Math.min(a, b) / (big * 1.7)), q = size, d = big * (n3(x0 / q + 9, y0 / q, z / q) * 1.5 - Math.abs(n3(x0 / q * 2.1, y0 / q * 2.1 + 5, z / q * 1.6))) + small * (n3(x0 / q * 6, y0 / q * 6, z / q * 5 + 3) + .5 * n3(x0 / q * 13, y0 / q * 13, z / q * 11)), x = x0 + C * d * l + lean[0] * z, y = y0 + S * d * l + lean[1] * z, zz = z + small * n3(x0 / q * 5, y0 / q * 5, 7) * (1 - .5 * l); return [at[0] + x * c - y * s, at[1] + x * s + y * c, zz]; }, col, m);
};
KINDS.ledge = () => [part('body', k => { for (let i = 0; i < 17; i++) { const a = i * 2.4, r = Math.sqrt(i / 17), h = (.75 + .35 * hash(i, 3, 65)) * (1.1 - .55 * r), w = 2.6 + 1.9 * hash(i, 1, 65), l = 2 + 1.3 * hash(i, 2, 65); lump(k, [[-1.4, w * 1.1, l * 1.1], [-.2, w, l], [h * .55, w * .84, l * .84], [h * .86, w * .55, l * .55], [h * .97, .05, .05]], 60 + i, .55, .16, STONE.map(v => v * (.75 + .4 * hash(i, 4, 65))), 39, { at: [Math.cos(a) * r * 8.5, Math.sin(a) * r * 5.5], nu: 18, nv: 34, size: 1.6 }); } })];
/* a grey seal, hauled out: heavy in the middle, spotted, with a dog's face and long whiskers */
const coat = seed => (f, up) => { const s = hash(Math.round(f * 26), Math.round(up * 7 + 9), seed); return mix(mix([.105, .102, .096], [.27, .255, .225], step(-up, -.1, .75)), [.035, .034, .034], s > .80 ? .75 : s > .70 ? .35 : 0); };
KINDS.seal = () => [part('body', k => {
  loft(k, [[-1.32, .035, .018, .10], [-1.12, .10, .07, .12], [-.82, .19, .17, .18], [-.42, .31, .28, .27], [0, .39, .335, .33], [.34, .345, .335, .385], [.60, .245, .26, .48], [.80, .165, .185, .59], [.90, .10, .11, .65]], coat(66), 29, 40, 60);
  for (const s of [-1, 1]) { let m = mark(k); egg(k, [0, 0, 0], [.075, .23, .022], [.085, .080, .075], 29, 14, 8); bend(k, m, (x, y, z) => { const u = (y + .23) / .46; return [s * (.05 + (1 - u) * .15) + x * (1.25 - .7 * u), -1.24 + y, .10 + z + .05 * (1 - u)]; }); m = mark(k); egg(k, [0, 0, 0], [.17, .10, .030], [.085, .080, .075], 29, 14, 8); bend(k, m, (x, y, z) => [s * .43 + x, .30 + y - .5 * Math.max(0, x * s), .10 + z - .22 * (x * s)]); }
}), part('head', k => {
  loft(k, [[.70, .11, .13, .59], [.80, .152, .152, .69], [.90, .168, .156, .750], [1.0, .145, .130, .752], [1.075, .100, .092, .728], [1.13, .080, .070, .712], [1.17, .052, .048, .712], [1.188, .008, .010, .715]], (f, up) => f > .72 && up < .1 ? [.24, .225, .20] : coat(67)(f, up), 29, 30, 40);
  egg(k, [0, 1.178, .738], [.026, .016, .018], C.black, 24, 10, 7); for (const s of [-1, 1]) { egg(k, [s * .120, 1.010, .796], [.024, .027, .029], C.black, 24, 14, 10); k.rod([s * .012, 1.184, .728], [s * .010, 1.186, .700], .004, C.black, 0, 4); for (let i = 0; i < 9; i++) k.rod([s * (.045 + .004 * (i % 3)), 1.13 + .008 * (i % 3), .705 - .012 * Math.floor(i / 3)], [s * (.17 + .02 * (i % 3)), 1.10 - .02 * (i % 3), .66 - .03 * Math.floor(i / 3) + .012 * (i % 3)], .0016, [.46, .44, .38], 0, 3, .0006); }
}, [0, .66, .55])];
/* a humpback: a long flat head, a small stepped fin a long way back, and flippers a third as long as itself, white underneath */
KINDS.whale = swimmer({ L: 14.2, g: 1.62, R: [[-.5, .04, .07, .07], [-.46, .06, .13, .12], [-.40, .11, .25, .22], [-.31, .27, .44, .40], [-.20, .54, .68, .66], [-.07, .84, .90, .93], [.06, 1, .99, 1.04], [.18, .98, .92, 1.08], [.29, .86, .74, 1.02], [.38, .68, .52, .84], [.445, .45, .33, .58], [.485, .22, .17, .30], [.5, .03, .03, .05]], arch: .15, fin: .42, finAt: -.13, fluke: 2.15, flip: 3.9, eye: [.30, .99, -.30], under: [.42, .43, .43], rake: 1.5, paint: (y, up) => up < -1.5 ? [.055, .060, .066] : mix(mix([.030, .034, .040], [.30, .31, .31], step(-up, .62, .85) * step(y, .02, .12)), [.016, .018, .022], step(-up, .5, 1) * .7 * (Math.sin(Math.acos(clampUp(up)) * 46) > .55 ? 1 : 0) * step(y, .04, .1)) });
function clampUp(v) { return Math.max(-1, Math.min(1, v)); }
/* ice from somewhere far to the north: undercut at the waterline, blue where it's hard and white where it's rotten */
KINDS.ice = () => [part('body', k => {
  for (const [x, y, a, b, h, s] of [[0, 0, 5.2, 3.6, 4.3, 1], [3.6, 1.4, 3.0, 2.4, 2.4, 2], [-3.8, -.8, 2.8, 2.2, 1.7, 3], [-1.0, 1.0, 2.5, 2.0, 6.6, 4]]) lump(k, [[-3.2, a, b], [-.5, a * 1.06, b * 1.06], [.45, a * .93, b * .93], [h * .32, a * .97, b * .95], [h * .62, a * .66, b * .68], [h * .84, a * .34, b * .40], [h * .97, a * .10, b * .14], [h, .02, .02]], 70 + s, 1.7, .30, [.46, .52, .55], 40, { at: [x, y], nu: 54, nv: 72, size: 2.1, lean: [.05 * (s - 2), .04] });
})];
KINDS.stones = () => [part('body', k => { for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2, h = 2.1 + 1.5 * hash(i, 1, 81), w = .50 + .16 * hash(i, 3, 81), b = .95 + .25 * hash(i, 5, 81), t = .62 + .3 * hash(i, 6, 81); lump(k, [[-8, w * 1.25, b * 1.15], [-1, w * 1.12, b * 1.06], [h * .4, w, b], [h * .78, w * .86, b * .84], [h * .94, w * .62, b * t * .8], [h + .12, w * .22, b * .25], [h + .14, .01, .01]], 90 + i, .26, .12, STONE.map(v => v * (.58 + .28 * hash(i, 2, 81))), 39, { at: [Math.cos(a) * 9, Math.sin(a) * 9], turn: a, nu: 46, nv: 40, size: .9, square: .72, lean: [(hash(i, 4, 81) - .5) * .16, (hash(i, 7, 81) - .5) * .10] }); } })];
/* killer whales: black and white, with a tall fin */
KINDS.orca = swimmer({ L: 6.8, g: .80, R: [[-.5, .05, .07, .07], [-.46, .07, .15, .14], [-.39, .13, .30, .27], [-.28, .40, .58, .54], [-.14, .78, .86, .84], [0, .98, 1, 1], [.13, 1, .97, 1.02], [.25, .88, .84, .94], [.35, .70, .66, .76], [.43, .48, .44, .52], [.48, .26, .23, .30], [.5, .02, .02, .04]], arch: .22, fin: 1.12, finAt: .03, fluke: .92, flip: .95, eye: [.355, .97, -.02], rake: .62, back: [.014, .015, .018], paint: (y, up) => {
  if (up < -1.5) return [.014, .015, .018]; let c = [.014, .015, .018]; const oval = (a, b, w, h) => 1 - step(((y - a) / w) ** 2 + ((up - b) / h) ** 2, .75, 1.15), white = [.52, .525, .51]; c = mix(c, [.15, .16, .17], .6 * oval(-.09, .80, .075, .36)); c = mix(c, white, oval(.315, .30, .062, .20)); return mix(c, white, Math.max(step(-up, .62, .74) * step(y, -.24, -.18), oval(-.19, -.42, .11, .26), step(-up, .10 + (.5 - y) * 1.6, .22 + (.5 - y) * 1.6) * step(y, .28, .33))); } });
KINDS.door = () => [part('body', k => {
  const g = [.022, .062, .040]; k.box([0, 0, 0], [.46, 1.02, .04], g, 0); for (const [x, y, b] of [[-.21, -.50, .34], [.21, -.50, .34], [-.21, .42, .40], [.21, .42, .40]]) { k.box([x, y, .045], [.15, b, .006], g.map(v => v * .55), 0); k.box([x, y, .05], [.125, b - .025, .008], g.map(v => v * 1.15), 0); }
  k.box([0, -.10, .048], [.13, .022, .006], C.brass, 4); k.rod([.37, -.12, .03], [.37, -.12, .10], .022, C.brass, 4, 9); egg(k, [.37, -.12, .115], [.04, .04, .03], C.brass, 4, 10, 7); k.rod([-.035, .90, .05], [-.06, .80, .05], .008, C.brass, 4, 6); k.rod([-.06, .80, .05], [.04, .80, .05], .008, C.brass, 4, 6); k.rod([.015, .90, .05], [.015, .74, .05], .008, C.brass, 4, 6);
}), part('knock', k => { const pts = []; for (let i = 0; i <= 12; i++) { const a = i / 12 * Math.PI * 2; pts.push([Math.cos(a) * .055, .60 + Math.sin(a) * .06, .055]); } k.path(pts, .010, C.brass, 4, 6); egg(k, [0, .54, .06], [.02, .02, .018], C.brass, 4, 8, 6); }, [0, .66, .055])];
KINDS.netfloat = () => [part('body', k => {
  egg(k, [0, 0, .10], [.42, .42, .42], [.27, .085, .030], 33, 36, 24); k.turn(0, 0, [[.425, .05], [.435, .10], [.425, .15]], 36, C.rope, 7); k.rod([0, 0, .4], [0, 0, 1.25], .025, C.iron, 4, 6); k.turn(0, 0, [[.10, 1.24], [.11, 1.27], [.09, 1.29]], 10, C.iron, 4); k.turn(0, 0, [[.07, 1.29], [.08, 1.38], [.07, 1.46]], 10, [5.5, 3.0, 1.1], 10); k.turn(0, 0, [[.10, 1.46], [.06, 1.54], [.01, 1.60]], 10, C.iron, 4);
  k.path([[.38, .1, .1], [.62, .2, .06], [.80, .22, .02]], .012, C.rope, 7, 5); k.rod([.80, .22, .02], [1.06, .30, .03], .05, [.03, .09, .045], 24, 14); k.rod([1.06, .30, .03], [1.17, .33, .04], .018, [.03, .09, .045], 24, 10);
})];

/* ---------- where they all are this frame ---------- put(kind, part, matrix, big) draws a thing; o has t, calm and Life's matrix tools */
const calls = { whale: [0, 0, 0], seal: 0, pack: [], ice: 0, door: -1 };
function scene(G, o, put, lamps) {
  const { t, calm, mat, mul4, tilt, living, sit } = o, bob = (s, k = 1) => calm ? 0 : (Math.sin(t * 0.9 + s) * 0.14 + Math.sin(t * 0.53 + s * 2) * 0.08) * k, rock = (s, k) => [calm ? 0 : Math.sin(t * 0.83 + s) * k, calm ? 0 : Math.sin(t * 0.69 + s * 3) * k];
  const far = p => dist(G.x, G.y, p[0], p[1]);
  { const p = find('wreck').at(); if (far(p) < 1.2) { const z = -5.6 * (height(G) + 0.94) / 1.5; if (z > -7.5) put('wreck', 0, mul4(mat(p[0] * M, p[1] * M, Math.min(0.1, z), 0.9), tilt(0.03, 0.16, 0)), 1); } }
  { const p = find('steeple').at(); if (far(p) < 1.6) { const m = mat(p[0] * M, p[1] * M, -0.35 - 0.6 * height(G)); put('steeple', 0, m, 1); put('steeple', 1, mul4(m, tilt(0, 0, calm ? 0.6 : 0.6 + Math.sin(t * 0.21) * 0.3 + Math.sin(t * 0.9) * 0.06, [0, 0, 9.3])), 1); } }
  { const p = find('seals').at(), d = far(p); if (d < 1.2) { put('ledge', 0, mat(p[0] * M, p[1] * M, 0, 0.5), 1); for (let i = 0; i < 7; i++) { const a = i * 2.4 + 1, r = 1.2 + i * 0.95, x = p[0] * M + Math.cos(a) * r, y = p[1] * M + Math.sin(a) * r * 0.6, look = bearing(p[0], p[1], G.x, G.y) * D2R, m = mat(x, y, 0.62 - i * 0.045, d < 0.12 && i % 3 ? -look + (hash(i, 1, 66) - 0.5) : hash(i, 2, 66) * 6.28); put('seal', 0, m); put('seal', 1, mul4(m, tilt(calm ? 0.2 : 0.22 + 0.30 * Math.max(0, Math.sin(t * 0.5 + i * 2.1)), 0, calm ? 0 : Math.sin(t * 0.33 + i) * 0.4, [0, 0.66, 0.55]))); }
    if (d < 0.6 && t > calls.seal) { calls.seal = t + 2.5 + Math.random() * 4; window.Sound.call('seal', o.pan(p), (1 - d / 0.6) ** 1.5); } } }
  { const p = find('whales').at(G), d = far(p); if (d < 1.2) { const q = lap({ hours: G.hours + 0.02 }, 2.9, 3.9, 0.5, 0.4, 4), hd = bearing(...p, ...q), s = Math.sin(hd * D2R), c = Math.cos(hd * D2R); for (let i = 0; i < 3; i++) {
    const T = 15 + i * 2.3, u = ((t + i * 6.1) % T) / T, up = u / 0.52, on = Math.floor((t + i * 6.1) / T); if (up > 1) continue; const rise = Math.sin(up * Math.PI), along = -7 + up * 15 - i * 11, side = (i - 1) * 13, x = p[0] * M + s * along + c * side, y = p[1] * M + c * along - s * side, z = calm ? -0.75 : -4.2 + 3.55 * Math.pow(rise, 0.6), m = mul4(mat(x, y, z, -hd * D2R), tilt(calm ? 0 : 0.16 - 0.30 * up * up - 0.75 * up ** 5, 0, 0)); put('whale', 0, m, 1);
    if (up > 0.24 && up < 0.62) { const f = (up - 0.24) / 0.38, bx = x + s * 4.4, by = y + c * 4.4; for (let j = 0; j < 12; j++) { const h = (j + 1) / 12, w = h * (0.3 + 1.1 * f), a = hash(j, on, 67) * 6.28; lamps.push({ p: [bx + Math.cos(a) * w + 0.8 * f * h, by + Math.sin(a) * w, 0.9 + h * 4.4 * Math.sqrt(f) + 0.3 * hash(j, on, 68)], c: [.62, .72, .85], k: 0.17 * (1 - f) * (1.2 - 0.6 * h), r: 0.5, soft: 3, dry: 1 }); } if (calls.whale[i] !== on) { calls.whale[i] = on; if (d < 0.8) window.Sound.call('whale', o.pan(p), (1 - d / 0.8) ** 1.4); } }
  } } }
  { const p = find('sofa').at(G), d = far(p); if (d < 1.4) { const x = p[0] * M, y = p[1] * M, m = mul4(sit(x, y, 0.5 - bearing(...p, G.x, G.y) * D2R + (calm ? 0 : 0.5 * Math.sin(t * 0.07)), 0.8, bob(1), ...rock(2, 0.10)), mat(0, 0, -0.16)), at = (a, b, c) => [m[0] * a + m[4] * b + m[8] * c + m[12], m[1] * a + m[5] * b + m[9] * c + m[13], m[2] * a + m[6] * b + m[10] * c + m[14]]; if (d < 0.6) { put('sofa', 0, m, 1); living('goose', mul4(m, mat(-0.12, 0.08, 0.47, 0.5)), { t, seed: 9, still: calm }, put); put('netlamp', 0, mul4(m, mat(0.76, 0.1, 0.64)), 1); } lamps.push({ p: at(0.76, 0.1, 0.80), c: [1, .62, .24], k: 1.3 + (calm ? 0 : 0.10 * Math.sin(t * 9)), r: 0.95, soft: 60 }); } }
  if (G.float && !got('float')) { const d = far(G.float); if (d < 1.4) { const m = sit(G.float[0] * M, G.float[1] * M, 0.4, 0.6, bob(5), ...rock(4, 0.16)); if (d < 0.5) put('netfloat', 0, m, 1); lamps.push({ p: [m[12] + m[8] * 1.38, m[13] + m[9] * 1.38, m[14] + 1.38], c: [1, .62, .24], k: 1.3 + (calm ? 0 : 0.12 * Math.sin(t * 7.3)), r: 0.95, soft: 60 }); } }
  { const p = find('ice').at(G), d = far(p); if (d < 1.6) { const x = p[0] * M, y = p[1] * M; put('ice', 0, mul4(sit(x, y, t * 0.01, 5, bob(3, 0.5) - 0.5), tilt(calm ? 0 : 0.03 * Math.sin(t * 0.23), calm ? 0 : 0.025 * Math.sin(t * 0.31 + 1), 0)), 1); lamps.push({ p: [x + 5, y, 0.5], c: [.40, .62, .78], k: 0.05, r: 0.9, soft: 220, dry: 1 }); if (d < 0.7 && t > calls.ice) { calls.ice = t + 7 + Math.random() * 11; window.Sound.call('crack', o.pan(p), (1 - d / 0.7) ** 1.3); } } }
  { const p = find('stones').at(), d = far(p); if (d < 1.2) { const z = -5.6 * (height(G) + 0.94) / 1.5; if (z > -5) put('stones', 0, mat(p[0] * M, p[1] * M, Math.min(0.1, z), 0.3), 1); } }
  { const p = find('pack').at(G), d = far(p); if (d < 1) { const q = lap({ hours: G.hours + 0.02 }, 14.0, 4.3, 0.55, 0.3, 5), hd = bearing(...p, ...q), s = Math.sin(hd * D2R), c = Math.cos(hd * D2R); for (let i = 0; i < 6; i++) {
    const T = 8.5 + (i % 3) * 0.9, u = ((t + i * 2.3) % T) / T, up = u / 0.55, on = Math.floor((t + i * 2.3) / T); if (up > 1) continue; const size = i ? 0.72 + 0.1 * (i % 3) : 1.15, along = -3 + up * 11 - Math.floor(i / 2) * 9, side = (i % 2 ? -5 : 5) + (i === 0 ? -5 : 0), x = p[0] * M + s * along + c * side, y = p[1] * M + c * along - s * side, z = calm ? -0.35 : -2.6 + 2.3 * Math.sin(up * Math.PI) ** 0.7, m = mul4(mul4(mat(x, y, z, -hd * D2R), tilt(calm ? 0 : 0.14 - 0.28 * up, 0, 0)), [size, 0, 0, 0, 0, size, 0, 0, 0, 0, size, 0, 0, 0, 0, 1]); put('orca', 0, m, 1);
    if (calls.pack[i] !== on && up > 0.3) { calls.pack[i] = on; if (d < 0.6) window.Sound.call('whale', o.pan(p), (1 - d / 0.6) ** 1.4 * 0.45); } } } }
  { const p = find('door').at(G), d = far(p); if (d < 0.7) { const u = t % 5.6, hit = u < 0.18 ? u / 0.18 : u > 0.62 && u < 0.8 ? (u - 0.62) / 0.18 : u > 1.24 && u < 1.42 ? (u - 1.24) / 0.18 : -1, m = mul4(sit(p[0] * M, p[1] * M, 0.9 + t * 0.02, 0.9, bob(4, 0.6), ...rock(6, 0.07)), mat(0, 0, 0.07)); if (d < 0.35) { put('door', 0, m, 1); put('door', 1, mul4(m, tilt(calm || hit < 0 ? 0 : -0.6 * Math.sin(hit * Math.PI), 0, 0, [0, 0.66, 0.055]))); } const n = Math.floor(t / 5.6); if (d < 0.45 && calls.door !== n) { calls.door = n; window.Sound.call('knock', o.pan(p), (1 - d / 0.45) ** 1.3 * 0.9); } } }
  { const s = stray(G, t, o.vis); if (s && s.on > 0.01) lamps.push({ p: [THRIPP[0] * M, THRIPP[1] * M, 21], c: [1, .93, .74], k: s.on * s.k, r: 2.8, soft: 300 }); }
}
KINDS.netlamp = () => [part('body', k => { k.turn(0, 0, [[.09, 0], [.10, .03], [.07, .05]], 10, C.iron, 4); k.turn(0, 0, [[.06, .05], [.07, .16], [.06, .26]], 10, [5.5, 3.0, 1.1], 10); k.turn(0, 0, [[.09, .26], [.05, .33], [.01, .38]], 10, C.iron, 4); })];

window.Finds = { FINDS, DUSK, DAWN, watch, near, slow, fend, gleam, stray, inSight, scene, setOut, turn, waitLow, nextLow, bare, height, hear, heard, note, lines, unruled, rule, drawn, got, count, fill, get book() { return book; }, forget() { book = blank(); try { localStorage.removeItem(KEY); } catch (e) {} } };
})();
