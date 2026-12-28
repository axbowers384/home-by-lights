/* omens.js: things that happen on a long crossing that nobody can quite explain. They don't cost you anything and there's nothing to do about them.
   Most trips have none, and some have one. Each is a short run of lines over a few seconds, with something to see or hear.
   G.omen is the one that's happening now: {id, t: seconds since it began, n: lines said, x, y, hd}. What you've seen is kept in the browser under its own name.
   Never rename the ids. */
(function () {
'use strict';
const { M, D2R, INNER, bearing, dist, room, elevAt } = window.World;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), roll = (a, b) => a + Math.random() * (b - a), ease = (v, a, b) => { const f = clamp((v - a) / (b - a), 0, 1); return f * f * (3 - 2 * f); };

/* long: how many seconds. when: what it needs, from o (see watch). say: [seconds in, the line]; {where} is filled in with which way to look.
   name and text: the card, the first time, and the logbook */
const OMENS = [
  { id: 'under', long: 30, when: (G, o) => elevAt(G.x, G.y) < -26, say: [[4, 'The depth’s dropping, and the chart says it shouldn’t be.'], [15, 'It’s right underneath you. The engine sounds different.'], [25, 'Deep water again. Whatever it was has gone on.']],
    name: 'Something underneath', text: 'It was bigger than the boat, by a long way. Either it came up to have a look at you, or it didn’t notice you at all. You can’t decide which you’d rather.' },
  { id: 'dark', long: 27, when: (G, o) => !o.day && o.lights > 1 && o.vis > 0.5, say: [[3, 'Every light’s gone out. All of them, at once.'], [15, 'There’s nothing out there at all.'], [23, 'They’re back. None of them has missed a flash.']],
    name: 'The lights out', text: 'It isn’t in anybody’s logbook. They’ll tell you ashore that you nodded off. You know how long it was, because you were counting, and you know what you said while you counted.' },
  { id: 'ship', long: 75, when: (G, o) => !o.day && room(G.x, G.y) > 900, say: [[2, 'There’s something very big {where}, with no lights on.'], [24, 'It isn’t answering. There’s nobody at the rail.'], [62, 'It’s gone into the dark. You never heard an engine.']],
    name: 'The ship with no lights', text: 'There was rust down to the water, and a name you couldn’t read. It was keeping a perfectly straight course. You’d like to think somebody was steering it.' },
  { id: 'elmo', long: 40, when: (G, o) => !o.day && o.rough > 0.35 && o.cloud > 0.45, say: [[3, 'There’s a blue light on the bow, and nothing’s burning.'], [19, 'It’s on your fingers too, if you hold them up.'], [36, 'It’s gone. The air smells of metal.']],
    name: 'Blue fire', text: 'Sailors called it St Elmo’s fire, and took it as a sign that they’d been heard. Nobody ever wrote down what the answer was.' },
  { id: 'fire', long: 24, when: (G, o) => !o.day && o.cloud < 0.52 && o.vis > 0.8, say: [[1, 'Look up.'], [16, 'That’s the sound of it, only just arriving.']],
    name: 'The fireball', text: 'It went from one side of the sky to the other without hurrying, and for three seconds you could have read the chart by it. Then it was darker than before.' },
  { id: 'knock', long: 27, when: () => true, say: [[2.6, 'Something knocked on the hull. Three times, quite politely.'], [12.5, 'There it is again, further aft.'], [23, 'Nothing else. You find you’re holding the wheel very hard.']],
    name: 'Three knocks', text: 'It was driftwood. You’ve decided that it was driftwood, and you’re going to go on having decided it.' },
  { id: 'still', long: 48, when: (G, o) => o.rough > 0.12, say: [[3, 'The wind’s dropped.'], [11, 'The sea’s gone completely flat. You’ve never seen it do that.'], [27, 'You’d like to turn the engine off, the way you’d take off a hat.'], [43, 'There’s the wind again.']],
    name: 'Flat calm', text: 'It lasted about a minute. The whole time, you had the feeling that somebody was about to speak.' },
  { id: 'birds', long: 30, when: (G, o) => o.vis > 0.3, say: [[3, 'Birds, hundreds of them, going over very low. You can hear the wings.'], [15, 'They’re all going the other way.'], [26, 'That’s the last of them.']],
    name: 'The birds', text: 'Every one of them was heading back the way you’d come. You checked the barometer, and it was steady. You kept on checking it.' }
];
const find = id => OMENS.find(q => q.id === id);

/* ---------- what you've seen ---------- */
const KEY = 'enough.omens'; let book = {};
try { const b = JSON.parse(localStorage.getItem(KEY)); if (b && typeof b === 'object') for (const q of OMENS) if (b[q.id]) book[q.id] = b[q.id]; } catch (e) {}
const count = () => Object.keys(book).length;
function note(id, G) { const first = !book[id]; if (first) { book[id] = { sky: G.sky || 0, at: G.hours }; try { localStorage.setItem(KEY, JSON.stringify(book)); } catch (e) {} } return first; }

/* ---------- when ----------
   how many miles into a trip, or 0 for not this time. It's likelier the further out you go */
function plan(G) {
  if (G.quest || G.pilot || G.story) return 0; const far = G.x > INNER; if (G.free) return G.run + roll(1.5, far ? 3 : 5);
  if (G.round && G.round.night === 0 && G.round.legs < 3) return 0; return Math.random() < (far ? 0.85 : 0.42) ? roll(0.7, 2.2) : 0;
}
/* lines: what to say instead, if it's part of a story */
function start(G, id, lines) {
  const q = G.omen = { id, t: 0, n: 0, shot: 0, lines }; if (id !== 'ship') return q;
  q.side = Math.random() < 0.5 ? -1 : 1; q.h = G.heading; q.hd = (G.heading - q.side * 90 + 360) % 360; cross(G, q); return q;
}
/* the ship crosses ahead of you from one side to the other. The clock's running fast, so she's placed by where you are, or you'd be past her before you'd seen her */
function cross(G, q) { const h = q.h * D2R, off = q.side * (0.40 - q.t * 0.0112), on = 0.115 + 0.05 * Math.abs(off) / 0.4; q.x = G.x + Math.sin(h) * on + Math.cos(h) * off; q.y = G.y + Math.cos(h) * on - Math.sin(h) * off; }
/* once a frame under way. o: {dt, vis, rough, cloud, lights: how many you can see, busy: something else is going on, left: miles still to go, where: a way to say which way to look}.
   Gives the next line, and at the end, whether it's new to you */
function watch(G, o) {
  const q = G.omen;
  if (!q) {
    if (G.omenAt === undefined) G.omenAt = plan(G); if (!G.omenAt || G.run < G.omenAt || o.busy || G.speed < 3) return null; if (o.left < 1.1 || room(G.x, G.y) < 480) { G.omenAt = G.run + 0.2; return null; }
    const fit = OMENS.filter(k => k.when(G, o)), fresh = fit.filter(k => !book[k.id]), all = fresh.length ? fresh : fit; if (all.length) start(G, all[Math.floor(Math.random() * all.length)].id); G.omenAt = G.free ? G.run + roll(4, 8) : 0; return null;
  }
  const k = find(q.id); q.t += o.dt; if (q.id === 'ship') cross(G, q);
  if (q.t > k.long) { G.omen = null; return { end: k, fresh: note(k.id, G) }; }
  const say = q.lines || k.say, next = say[q.n]; if (next && q.t > next[0]) { q.n++; return { say: next[1].replace('{where}', q.x === undefined ? '' : o.where(bearing(G.x, G.y, q.x, q.y))), secs: (say[q.n] ? say[q.n][0] : k.long + 4) - next[0] }; } return null;
}

/* ---------- what it does to the world ---------- */
const on = (G, id) => G.phase === 'sail' && G.omen && G.omen.id === id ? G.omen.t : -1;
/* the depth it says, from the depth it is */
const depth = (G, d) => { const t = on(G, 'under'); if (t < 0) return d; const up = ease(t, 1, 14) * (1 - ease(t, 19, 27)); return d + (Math.min(d, 6 + 1.5 * Math.sin(t * 1.3)) - d) * up; };
/* how much of every shore light is left */
const dim = G => { const t = on(G, 'dark'); return t < 0 ? 1 : 1 - ease(t, 0.6, 2.2) * (1 - ease(t, 21, 22.5)); };
/* how much of the sea and the wind is left */
const sea = G => { const t = on(G, 'still'); return t < 0 ? 1 : 1 - 0.93 * ease(t, 0, 9) * (1 - ease(t, 38, 48)); };

/* put(kind, part, matrix, big) draws a thing; lamps are lights, as in life.js; sound(kind, pan, how loud) */
function scene(G, o, put, lamps) {
  const q = G.phase === 'sail' && G.omen; if (!q) return; const { t: T, calm, mat, sound } = o, t = q.t, once = (n, at, ...s) => { if (q.shot === n && t > at) { q.shot++; sound(...s); } };
  if (q.id === 'under') { once(0, 2, 'rumble', 0, 0.7); once(1, 11, 'rumble', 0, 1); }
  if (q.id === 'knock') { once(0, 1.4, 'knock', -0.2, 1); once(1, 11.4, 'knock', 0.35, 0.8); }
  if (q.id === 'birds') { once(0, 0.5, 'wings', 0.7, 0.5); once(1, 5, 'wings', 0.2, 1); once(2, 11, 'wings', -0.3, 1); once(3, 17, 'wings', -0.7, 0.6); }
  if (q.id === 'ship') { const m = mat(q.x * M, q.y * M, -1.2, -q.hd * D2R); for (let i = 0; i < 12; i++) if (i % 4 < 3) m[i] *= 1.9; put('coaster', 0, m, 1); }
  if (q.id === 'elmo') {
    const k = ease(t, 0, 5) * (1 - ease(t, 32, 36)); for (let i = 0; i < 9; i++) { const h = i / 8, w = calm ? 0.8 : 0.62 + 0.38 * Math.sin(T * (7 + i) + i * 2.1) * Math.sin(T * 3.1 + i), at = i < 3 ? [0, 4.45, 1.45 + i * 0.09] : [(i % 2 ? 1 : -1) * (0.35 + 0.12 * (i - 3)), 4.1 - 0.42 * (i - 3), 1.36]; lamps.push({ boat: at, c: [.30, .42, 1], k: (i < 3 ? 0.85 : 0.34) * k * w * (1 - h * 0.3), r: 0.35, soft: 30, dry: 1 }); }
    if (o.house) for (const s of [-1, 1]) for (let i = 0; i < 5; i++) lamps.push({ boat: [s * (0.92 - i * 0.05), -1.22, 2.93], c: [.30, .42, 1], k: (0.24 - i * 0.04) * k * (calm ? 1 : 0.7 + 0.3 * Math.sin(T * 9 + i * 3 + s)), r: 0.3, soft: 30, dry: 1 });
    for (let n = 0; n < 8; n++) once(n, 2 + n * 3.7, 'crackle', roll(-0.5, 0.5), 0.6 * k);
  }
  if (q.id === 'fire') {
    /* it crosses in front of you, high up and a long way off */
    if (q.az === undefined) q.az = o.az; const f = (t - 1.6) / 4.6; if (f > 0 && f < 1) { const a = (q.az - 46 + 92 * f) * D2R, D = 3200, z = 1750 - 900 * f, g = Math.sin(Math.min(1, f * 1.15) * Math.PI) ** 0.6, X = G.x * M + Math.sin(a) * D, Y = G.y * M + Math.cos(a) * D; lamps.push({ p: [X, Y, z], c: [.86, 1, .92], k: 0.9 * g, r: 9, soft: 420 }); for (let i = 1; i < 34; i++) { const b = a - i * 0.0075, s = 1 - i / 34; lamps.push({ p: [G.x * M + Math.sin(b) * D, G.y * M + Math.cos(b) * D, z + i * 6.4], c: [1, .35 + .6 * s, .12 + .7 * s * s], k: 0.34 * g * s, r: 5, soft: 60, dry: 1 }); } }
    once(0, 14.5, 'boom', 0.3, 1);
  }
}
/* the light a fireball throws on everything, for a moment */
const flash = G => { const t = on(G, 'fire'), f = (t - 1.6) / 4.6; return f > 0 && f < 1 ? Math.sin(f * Math.PI) : 0; };
window.Omens = { OMENS, find, start, watch, depth, dim, sea, scene, flash, count, get book() { return book; } };
})();
