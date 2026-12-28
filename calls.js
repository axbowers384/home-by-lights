/* calls.js: people in trouble at sea. A flare, or a light where there shouldn't be one. You can go to them and tow them in to any harbour, or carry on, and somebody else will reach them.
   G.call is what's happening on this trip, as plain data. Who you've brought in is kept in the browser under its own name. The short ids are what's saved, so don't change them. */
(function () {
'use strict';
const { M, D2R, PLACES, bearing, dist, room, way } = window.World, { KINDS, C, part } = window.Props;
const roll = (a, b) => a + Math.random() * (b - a), turn = (a, b) => ((b - a + 540) % 360) - 180;

/* sign: how you notice them. boat: what they're in. crew: who's in it, and where they sit, in metres from the middle of it (across, along).
   hail: the first you know of it. met: when you reach them. home: when you've brought them in */
const PEOPLE = [
  { id: 'speedwell', name: 'The Speedwell', sign: 'flare', boat: 'fisher', crew: [['porter1', 0.9, 2.2], ['porter3', -0.8, 1.2]], hail: 'A red flare has gone up {where}. Somebody’s in trouble.',
    met: 'Two fishermen, with a dead engine. They’ve been drifting for three hours, and they’ve stopped talking. One of them catches your line at the second throw and holds on to it for a while before he ties it.', home: 'The Speedwell’s crew are ashore. One of them went straight down on his knees on the dock, and nobody said anything about it.' },
  { id: 'rower', name: 'A man with one oar', sign: 'lantern', boat: 'skiff', crew: [['sit_porter2', 0, -0.35]], hail: 'There’s a small light {where}, swinging from side to side. Somebody’s signalling.',
    met: 'He rowed out to lift his nets, and lost an oar when the wind got up. He’s been singing hymns to keep warm, and he’s run out of verses.', home: 'The rower is home. He’s left you his other oar, because he says he won’t be needing it for a bit.' },
  { id: 'empty', name: 'An empty boat', sign: 'still', boat: 'skiff', crew: [], hail: 'There’s a light low on the water {where}, where the chart shows nothing.',
    met: 'A rowing boat with a lantern burning in it. The oars are laid side by side and there’s a coat folded on the seat. There’s nobody in it. You call out, and listen, and call again. The water goes on as if you hadn’t spoken. You take the boat in tow.', home: 'The man who owns the boat is on the dock in a blanket. He slipped going ashore for driftwood, and it went without him. “I heard you calling,” he says. “I shouted till I’d no voice. You couldn’t have been fifty yards off.”' },
  { id: 'nurse', name: 'The district nurse', sign: 'flare', boat: 'skiff', crew: [['sit_census', 0, -0.35]], hail: 'A red flare has gone up {where}, and now another. Somebody’s in a hurry to be found.',
    met: 'It’s the district nurse, on her way to a birth, and she’s sprung a leak. She’s bailing with her hat. “Never mind me,” she says. “Mind the time.”', home: 'The nurse ran up the dock without looking back. An hour later somebody came down to tell you it’s a girl.' },
  { id: 'priest', name: 'Father Colm', sign: 'lantern', boat: 'skiff', crew: [['sit_minister', 0, -0.35]], hail: 'There’s a light {where} that dips out of sight and comes back. It isn’t on the chart.',
    met: 'An old priest, taking Communion to a sick man. The tide had him, and he’d put the oars in and started on the psalms. He’d got as far as “Out of the depths I have cried to thee, O Lord,” and then there was your lamp.', home: 'Father Colm is ashore. He asked your name, and wrote it down with some others in the back of his breviary.' },
  { id: 'lost', name: 'A boat going in circles', sign: 'flare', boat: 'fisher', crew: [['porter2', 0.9, 2.0]], hail: 'A flare has gone up {where}. It’s very red, and it takes a long time to come down.',
    met: 'She’s alone, and her compass has failed. She’d been steering by a star, and it went behind a cloud, and when it came out again she wasn’t sure it was the same one. “I’ve passed that same buoy four times,” she says. “I began to think it was following me.”', home: 'She’s tied up and gone to sleep in her boots. Her compass is on your deck, with a note: “Yours works. Keep both.”' },
  { id: 'brothers', name: 'Two men bailing', sign: 'lantern', boat: 'skiff', crew: [['sit_porter3', 0, -0.75], ['sit_porter1', 0, 0.55]], hail: 'There’s a light {where}, very low, and somebody’s blowing a whistle.',
    met: 'Two men up to their shins in water, bailing with a saucepan and a boot. They don’t stop when you come alongside. They’d agreed not to stop until one of them saw land, and neither has looked up.', home: 'The two of them are ashore, still holding the saucepan and the boot. The boat sank at the dock, quite gently, once everybody was out of it.' }
];
/* somebody the story sends you to find. They're never picked by chance, and they don't go in the book. Once they're with you they sit in your boat, so theirs is towed empty */
const SOUGHT = [
  { id: 'iain', name: 'Iain Lorne', sign: 'hat', boat: 'skiff', crew: [['sit_iain', 0, -0.35]], aboard: 1, met: 'It’s him. He rows out through the white water with one oar, shouting at the sea as if it were a dog. He gets a hand on your rail, and he doesn’t let go of it. He’s very thin. He looks at Ruth for a long time. “You’ve had your hair cut,” he says.', foot: 'Take him to Ward Rock.' },
  { id: 'four', name: 'Four men in a boat', sign: 'lantern', boat: 'skiff', crew: [['sit_porter3', 0, -1.05], ['sit_porter1', 0.12, -0.3], ['sit_third', -0.12, 0.45], ['sit_porter2', 0, 1.1]], met: 'There are four of them, in somebody else’s jerseys, with ice in their beards. “Is that the Merrin boat?” says one. “You’re late,” says another. There were five on the Wings of the Morning. Daniel counts them again. Then he says, very carefully, “Is there anybody lying down?” Nobody answers him. One of them picks up his oar, and looks at the end of it.', foot: 'Tow them home to Dunlin Bay.' }
];
const who = id => PEOPLE.find(p => p.id === id) || SOUGHT.find(p => p.id === id);
const KEY = 'enough.calls'; let book = { met: [], n: 0 };
try { const b = JSON.parse(localStorage.getItem(KEY)); if (b && Array.isArray(b.met)) book = { met: b.met.filter(id => PEOPLE.some(p => p.id === id)), n: +b.n || 0 }; } catch (e) {}

/* ---------- when, and where ----------
   how many miles into this trip it happens, or 0 if it doesn't. T is the Deliveries round, if there is one: never on the first two legs, and never very long without */
function plan(G, T) {
  if (T) { if (T.night === 0 && T.legs < 2) return 0; T.quiet = (T.quiet || 0) + 1; if (T.quiet < 4 && Math.random() > 0.3) return 0; T.quiet = 0; return roll(0.4, 1.1); }
  if (G.free) return G.run + roll(2.5, 5); return Math.random() < 0.35 ? roll(0.6, 1.3) : 0;
}
/* open water, within sight and not far out of your way */
function spot(G, end) {
  const left = end ? dist(G.x, G.y, ...end) : 0;
  for (let n = 0; n < 260; n++) {
    const b = (G.heading + roll(-75, 75)) * D2R, d = roll(0.6, 1.15), x = G.x + Math.sin(b) * d, y = G.y + Math.cos(b) * d; if (room(x, y) < 230 || !window.Route.open(G.x, G.y, x, y, 40)) continue;
    if (end && dist(x, y, ...end) > left + 0.45) continue; if (PLACES.some(p => dist(x, y, ...way(p.id).gate) < 0.35)) continue; if (G.free && window.Finds.FINDS.some(f => { const p = f.at(G); return p && dist(x, y, ...p) < 0.5; })) continue; return [x, y];
  } return null;
}
/* somebody you haven't met yet, if there's anybody left */
function pick() { const left = PEOPLE.filter(p => !book.met.includes(p.id)), a = left.length ? left : PEOPLE.filter(p => p.id !== book.met[book.met.length - 1]); return a[Math.floor(Math.random() * a.length)]; }
function start(G, p, at) { return G.call = { id: p.id, at, x: at[0], y: at[1], hd: roll(0, 360), run: G.run, state: 'seen', t: -1 }; }
/* once a frame under way. Gives anything that's just happened: seen, met, or gone (somebody else has reached them) */
function watch(G, end, going) {
  const c = G.call; if (!c) {
    if (G.quest || G.pilot || G.story) return null; if (G.callAt === undefined) G.callAt = plan(G, G.round); if (!G.callAt || G.run < G.callAt || G.run === 0) return null; if (end && dist(G.x, G.y, ...end) < 1.5) { G.callAt = 0; return null; }
    const at = spot(G, end); if (!at) { G.callAt = G.run + 0.3; return null; } start(G, pick(), at); return { seen: who(G.call.id) };
  }
  const d = dist(G.x, G.y, c.x, c.y);
  if (c.state === 'seen') { if (d < 0.034) { c.state = 'tow'; return { met: who(c.id) }; } if (!going && G.run - c.run > 1.3 && d > 0.45) { finish(G); return { gone: who(c.id) }; } }
  /* a boat on a line comes round after the one that's towing it */
  else if (c.state === 'tow') { const L = 0.0185; if (d > L) { c.x = G.x + (c.x - G.x) * L / d; c.y = G.y + (c.y - G.y) * L / d; } if (d > 1e-4) c.hd = (c.hd + turn(c.hd, bearing(c.x, c.y, G.x, G.y)) * 0.06 + 360) % 360; }
  return null;
}
function finish(G) { G.call = null; G.callAt = G.free ? G.run + roll(4, 8) : 0; }
/* tied up with somebody in tow. own: you found your own way with them. Gives what to say and what they pay */
function home(G) {
  const c = G.call; if (!c) return null; const p = who(c.id), towed = c.state === 'tow', own = !G.helped; finish(G); if (SOUGHT.includes(p)) return null; if (!towed) return { name: p.name, text: window.Round.funded(G.round) ? 'Whoever sent up that signal is safe. The lifeboat got to them.' : 'Whoever sent up that signal is safe. Another boat got to them.', pay: 0 };
  book.met = [...book.met.filter(i => i !== p.id), p.id]; book.n++; try { localStorage.setItem(KEY, JSON.stringify(book)); } catch (e) {} return { name: p.name, text: p.home, pay: (own ? 30 : 18) + (G.round && G.round.gear.tow ? 10 : 0), own };
}
/* the clock runs slowly when you're close, so you don't go past them */
const slow = G => { const c = G.call; return !c || c.state !== 'seen' ? 1 : Math.min(1, Math.max(0, (dist(G.x, G.y, c.x, c.y) - 0.12) / 0.4)); };
const drag = G => G.call && G.call.state === 'tow' && !G.story && !(G.round && G.round.gear.tow) ? 0.78 : 1;

/* ---------- what it looks like ---------- */
KINDS.skiff = () => [part('body', k => {
  /* a clinker rowing boat, 4 metres long, open, with three seats */
  const N = 14, L = 4.1, half = t => 0.74 * Math.pow(Math.sin(Math.min(1, 0.22 + t * 0.78) * Math.PI) , 0.55) * (t > 0.97 ? 0.35 : 1), top = t => 0.42 + 0.20 * (2 * t - 0.9) ** 2, y = t => (t - 0.5) * L, col = [.30, .28, .23], inn = [.20, .13, .07];
  for (let i = 0; i < N; i++) { const a = i / N, b = (i + 1) / N; for (const s of [-1, 1]) for (let j = 0; j < 4; j++) { const P = (t, u, w) => [s * half(t) * (0.42 + 0.58 * Math.sin(u * Math.PI / 2)) * w, y(t), -0.16 + (top(t) + 0.16) * u * u], u0 = j / 4, u1 = (j + 1) / 4, q = [P(a, u0, 1), P(b, u0, 1), P(b, u1, 1), P(a, u1, 1)], r = [P(a, u0, .95), P(b, u0, .95), P(b, u1, .95), P(a, u1, .95)]; if (s > 0) { k.quad(...q, col, 1); k.quad(r[1], r[0], r[3], r[2], inn, 1); } else { k.quad(q[1], q[0], q[3], q[2], col, 1); k.quad(...r, inn, 1); } }
    k.quad([-half(a) * .55, y(a), -.02], [half(a) * .55, y(a), -.02], [half(b) * .55, y(b), -.02], [-half(b) * .55, y(b), -.02], inn, 1); for (const s of [-1, 1]) k.rod([s * half(a), y(a), top(a)], [s * half(b), y(b), top(b)], .026, C.oak, 1, 6); }
  k.box([0, y(0), .22], [half(0) * .95, .02, .30], col, 1); for (const t of [.2, .48, .78]) k.box([0, y(t), .27], [half(t) * .96, .12, .018], C.pale, 1);
  for (const s of [-1, 1]) k.rod([s * .22, -1.3, .32], [s * .30, 1.5, .34], .02, C.pale, 1, 6); k.box([.20, y(.78), .31], [.16, .11, .03], C.navy, 16); k.rod([0, 1.05, -.02], [0, 1.05, .69], .022, C.oak, 1, 6);
})];
KINDS.towrope = () => [part('body', k => k.rod([0, 0, 0], [0, 1, 0], .022, C.rope, 7, 5))];
/* seconds a flare burns, and how often they send one up */
const BURN = 8.5, EVERY = 24; let whistle = 0;
/* put(kind, part, matrix, big) draws a thing; o has t, calm and Life's matrix tools */
function scene(G, o, put, lamps) {
  const c = G.call; if (!c) return; const { t, calm, mat, mul4, living, sit } = o, p = who(c.id), d = dist(G.x, G.y, c.x, c.y), X = c.x * M, Y = c.y * M, big = p.boat === 'fisher'; if (c.t < 0) c.t = t; if (d > 5) return;
  const rock = calm ? 0 : 1, m = sit(X, Y, -c.hd * D2R, big ? 3 : 1.1, Math.sin(t * 0.8) * 0.12 * rock, Math.sin(t * 0.9) * 0.05 * rock, Math.sin(t * 0.73 + 1) * (big ? 0.09 : 0.06) * rock), at = (a, b, z) => [m[0] * a + m[4] * b + m[8] * z + m[12], m[1] * a + m[5] * b + m[9] * z + m[13], m[2] * a + m[6] * b + m[10] * z + m[14]];
  if (d < 1.6) { put(big ? 'fisher' : 'skiff', 0, m, big ? 1 : 0); if (d < 0.5 && !(p.aboard && c.state === 'tow')) p.crew.forEach(([k, x, y], i) => living(k, mul4(m, mat(x, y, big ? 1.42 : 0.0, big ? 0 : i ? Math.PI : 0)), { t, seed: 31 + i * 7, still: calm, wave: k.startsWith('sit_') || c.state === 'tow' ? 0 : 1.5 }, put)); }
  /* the lantern: hung up, swung, or just burning */
  const swing = p.sign === 'lantern' && c.state === 'seen' && !calm ? Math.sin(t * 2.6) * 0.55 : 0; lamps.push({ p: big ? at(0, 0.8, 3.0) : at(swing, 1.05, 0.85 + Math.abs(swing) * 0.3), c: [1, .62, .24], k: 1.15 + (calm ? 0 : 0.12 * Math.sin(t * 8.1)), r: 1.15, soft: 60 });
  /* a hat held over a lantern, and taken away again, with no pattern to it */
  if (p.sign === 'hat' && c.state === 'seen') lamps[lamps.length - 1].k *= Math.sin(t * 1.1) + 0.8 * Math.sin(t * 1.83 + 1) + 0.5 * Math.sin(t * 0.47) > -0.25 ? 1.5 : 0.02;
  if (!big && d < 0.4) put('netlamp', 0, mul4(m, mat(swing, 1.05, 0.68)));
  if (p.sign === 'flare' && c.state === 'seen' && d > 0.07) {
    const u = (t - c.t) % EVERY; if (u < BURN) { const up = Math.min(1, u / 1.3), z = 6 + 108 * up * (2 - up) - Math.max(0, u - 1.3) * 8.5, fade = Math.min(1, (BURN - u) / 1.6), wind = Math.max(0, u - 1.3) * 3; lamps.push({ p: [X + wind, Y + wind * 0.4, z], c: [1, .10, .05], k: (up < 1 ? 0.7 : 2.2 + (calm ? 0 : 0.35 * Math.sin(t * 31) * Math.sin(t * 17))) * fade, r: 6, soft: 260 }); if (c.shot !== Math.floor((t - c.t) / EVERY)) { c.shot = Math.floor((t - c.t) / EVERY); window.Sound.call('flare', o.pan([c.x, c.y]), Math.max(0.15, 1 - d / 1.6)); } }
  } else if (p.sign === 'lantern' && c.state === 'seen' && d < 0.55 && t > whistle) { whistle = t + 5 + Math.random() * 4; window.Sound.call('whistle', o.pan([c.x, c.y]), (1 - d / 0.55) ** 1.3); }
  /* the line between you */
  if (c.state === 'tow') { const h = G.heading * D2R, a = [G.x * M - Math.sin(h) * 1.4, G.y * M - Math.cos(h) * 1.4, 0.9 + (o.heave || 0)], b = big ? at(0, 7, 1.6) : at(0, 2, 0.5), dx = b[0] - a[0], dy = b[1] - a[1], n = 7; let q = a; for (let i = 1; i <= n; i++) { const f = i / n, e = [a[0] + dx * f, a[1] + dy * f, a[2] + (b[2] - a[2]) * f - 0.9 * 4 * f * (1 - f)], v = [e[0] - q[0], e[1] - q[1], e[2] - q[2]], l = Math.hypot(...v) || 1, w = v.map(k => k / l), s = Math.hypot(w[0], w[1]) || 1, r = [w[1] / s, -w[0] / s, 0], g = [r[1] * w[2], -r[0] * w[2], r[0] * w[1] - r[1] * w[0]]; put('towrope', 0, [...r, 0, ...v, 0, ...g, 0, ...q, 1]); q = e; } }
}
/* what's in the middle of the view */
function inSight(G, az, tol, vis) { const c = G.call; if (!c || c.state === 'tow') return ''; const d = dist(G.x, G.y, c.x, c.y); if (d > 1.6 * vis || Math.abs(turn(az, bearing(G.x, G.y, c.x, c.y))) > tol + 1) return ''; return d < 0.15 ? 'A boat, not moving' : 'A small light, low on the water'; }
window.Calls = { PEOPLE, SOUGHT, who, watch, start, finish, home, slow, drag, scene, inSight, spot, get book() { return book; } };
})();
