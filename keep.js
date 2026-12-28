/* keep.js: keeping the light on Ward Rock for a night. You stand on the gallery, 400 feet up, and look after whoever's out there.
   Everything's worked out here except drawing it: the vessels, the lamp's clockwork, the log, and what happens in the small hours. game.js has the buttons and the view.
   A watch is G.watch. Five nights, opened one at a time. What you've done is kept under its own name, enough.watch. Don't change the ids. */
(function () {
'use strict';
const { D2R, LIGHTS, elevAt, dist, bearing, norm360 } = window.World, turn = (a, b) => ((b - a + 540) % 360) - 180, WARD = LIGHTS.find(l => l.id === 'ward'), HERE = [WARD.cx, WARD.cy];
const rnd = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.floor(Math.random() * a.length)];
/* what each kind is called, and how many miles she covers in a second. The clock's hurried along, and so are they */
const KINDS = { ferry: { name: 'the night ferry', go: 0.021 }, coaster: { name: 'a cargo ship', go: 0.019 }, fisher: { name: 'a fishing boat', go: 0.014 } };
const WIND = 125, LENS = 4, SEEN = 2.4, REACH = 3.1, ROCKS = [{ at: HERE, name: 'Ward Rock' }, { at: [15.42, 1.45], name: 'the Hounds' }];

/* mix: the weather. ships: [seconds in, kind, d if she's going to hit something]. odd: [seconds in, what]. long: seconds from eight o'clock to six.
   before: what you're told. log: what the old logbook says for the same date, if you kept the night yourself. */
const NIGHTS = [
  { id: 'first', date: '31 December', name: 'The first night', sky: 1, long: 300, mix: { cloud: 1, wind: 1, sea: 1 }, ships: [[4, 'coaster'], [45, 'fisher', 'd'], [100, 'ferry'], [135, 'coaster', 'd']], odd: [[222, 'stars']],
    tease: 'The keeper on Ward Rock wants one night’s sleep. Four or five ships should come by.',
    before: ['The keeper’s asleep before you’ve got your coat off. He’s left you a list, and it’s short.', '“Keep her wound. Write down what you see. If one of them’s coming at the rock, put the hand lamp on her until she turns. You’ll find it’s mostly looking.”', 'Under that he’s put, “Don’t mind the small hours.”'],
    log: '1871. Clear. Four vessels. At three o’clock I had the feeling that I was being kept an eye on. I went round the gallery twice, and touched my cap, to be on the safe side.' },
  { id: 'snow', date: '14 January', name: 'Snow', sky: 3, long: 330, mix: { cloud: 3, wet: 1, kind: 'snow', wind: 2, sea: 2 }, ships: [[4, 'fisher'], [40, 'coaster', 'd'], [75, 'ferry'], [105, 'fisher', 'd'], [165, 'coaster']], odd: [[238, 'knock']],
    tease: 'It’s snowing, so you won’t see them until they’re closer.',
    before: ['It’s coming down in big slow flakes, and the beam turns through it like the spoke of a wheel.', 'You won’t see anybody as far off tonight. But they won’t see the rock, either.', 'You lock the door at the bottom, and climb the 132 stairs.'],
    log: '1888. Snow. Five vessels. Somebody knocked at a quarter to four. I went down, since you do go down. I said through the door that there was a fire, if it was wanted.' },
  { id: 'fog', date: '6 February', name: 'Fog', sky: 2, long: 330, mix: { cloud: 2, haze: 3, wind: 0, sea: 0 }, horn: 1, ships: [[4, 'coaster', 'd'], [45, 'fisher'], [75, 'fisher', 'd'], [125, 'ferry', 'd'], [165, 'coaster']], odd: [[250, 'answer']],
    tease: 'You’ve got the horn tonight, for the ones that can’t see you.',
    before: ['You can’t see the sea. You can hear it, a long way down, breathing against the rock.', 'The hand lamp’s no use much past a mile and a half. That’s what the horn’s for. It takes a minute to get its breath back.'],
    log: '1897. Fog. Sounded every minute until six. It was answered at ten to four, from the east. I have been at this station for eleven years, and there is nothing to the east.' },
  { id: 'fleet', date: '16 February', name: 'The fleet', sky: 4, long: 380, mix: { cloud: 1, wind: 2, sea: 2 }, ships: [[4, 'fisher'], [18, 'fisher', 'd'], [34, 'fisher'], [70, 'coaster', 'd'], [95, 'fisher', 'd'], [125, 'ferry'], [145, 'coaster', 'd'], [170, 'fisher'], [195, 'fisher', 'd']], odd: [[300, 'boats']],
    tease: 'The herring are in, so everybody’s out. It’s going to be a busy one.',
    before: ['The herring are in. You can smell it from the gallery, if you can believe that.', 'Everybody who owns a boat is out in one tonight, and they’ll all be looking down at the water, and not at you.'],
    log: '1912. Fine. Nine vessels, all home. Towards four, some more of them went by to the eastward, very low in the water, with old-fashioned lamps. I counted eleven. I took my hat off for them. I did not put them in the total.' },
  { id: 'last', date: '20 February', name: 'The last night', sky: 0, long: 380, mix: { cloud: 0, wind: 1, sea: 1 }, ships: [[6, 'coaster'], [50, 'ferry', 'd'], [70, 'fisher', 'd'], [115, 'coaster', 'd'], [150, 'fisher'], [180, 'coaster', 'd']], odd: [[290, 'light']],
    tease: 'There isn’t a cloud anywhere. The keeper says that you should look east tonight, if you get the chance.',
    before: ['It’s so clear that you can see the lamps in the windows on Farrow. You could count them.', '“You’ll be all right on your own,” the keeper says, “and you won’t be, if you follow me.” He looks at the east for a while before he goes down.'],
    log: '1866. Clear, and very still. At four in the morning a light was seen to the east, where there is no light. It showed as ours does. One flash, and thirty seconds. I put out my hand to it, as one does to a dog that one has not met.' }
];
const GOALS = ['Nobody touches the rocks', 'The light never stops', 'Every ship’s in the log, and put down right'];

const KEY = 'enough.watch', blank = () => ({ nights: {} }); let book = blank();
try { const b = JSON.parse(localStorage.getItem(KEY)); if (b && b.nights) for (const n of NIGHTS) { const q = b.nights[n.id]; if (q) book.nights[n.id] = { won: GOALS.map((_, i) => q.won && q.won[i] ? 1 : 0), own: q.own ? 1 : 0 }; } } catch (e) {}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(book)); } catch (e) {} };
const night = id => NIGHTS.find(n => n.id === id), kept = () => NIGHTS.filter(n => book.nights[n.id]).length, open = () => NIGHTS.slice(0, kept() + 1), next = () => (NIGHTS.find(n => !book.nights[n.id]) || NIGHTS[0]).id;
const stars = () => NIGHTS.reduce((a, n) => a + (book.nights[n.id] ? book.nights[n.id].won.reduce((x, y) => x + y, 0) : 0), 0), read = () => NIGHTS.filter(n => book.nights[n.id] && book.nights[n.id].own);

/* ---------- where they come from ---------- a straight run past the rock, or on to it. There's nothing drawn to the east of the chart, but it's all deep */
const depth = (x, y) => x > 18.6 ? 45 : y < -0.05 || y > 8.05 ? 45 : -elevAt(x, y);
function run(x, y, hd, far, least) { const s = Math.sin(hd * D2R) * 0.04, c = Math.cos(hd * D2R) * 0.04; let d = 0; for (; d < far; d += 0.04) if (depth(x + s * d / 0.04, y + c * d / 0.04) < least) return d; return far; }
function track(bad, busy) {
  for (let i = 0; i < 900; i++) {
    const a = rnd(0, 360), r = rnd(2.3, 2.9), x = HERE[0] + Math.sin(a * D2R) * r, y = HERE[1] + Math.cos(a * D2R) * r; if (x > 20.6 || depth(x, y) < 15 || busy.some(b => dist(b.x, b.y, x, y) < 0.7)) continue;
    if (bad) { const k = i % 4 === 3 ? ROCKS[1] : ROCKS[0], hd = bearing(x, y, ...k.at), d = run(x, y, hd, 5, 4), hit = [x + Math.sin(hd * D2R) * d, y + Math.cos(hd * D2R) * d]; if (dist(...hit, ...k.at) > 0.3 || d < 1.6 || dist(...hit, ...HERE) > 3.6) continue; return { x, y, hd, hit, rock: k.name }; }
    const side = rnd(0.75, 1.5) * pick([-1, 1]), to = bearing(x, y, ...HERE), hd = norm360(to + Math.atan2(side, r) / D2R); if (run(x, y, hd, 4.6, 9) < 4.6) continue; return { x, y, hd };
  }
  return null;
}
/* somewhere safe to turn to: the least turn that gives her a clear run and takes her away from the rock */
function away(v) { for (let d = 35; d <= 175; d += 7) for (const s of v.side > 0 ? [1, -1] : [-1, 1]) { const h = norm360(v.hd + d * s); if (run(v.x, v.y, h, 3.2, 7) >= 3.2) return h; } return norm360(v.hd + 180); }

/* ---------- a watch ---------- */
function start(id) { const n = night(id); return { id, t: 0, n: 0, o: 0, boats: [], wound: WIND, dark: 0, lamp: false, auto: false, helped: false, horn: 0, tally: { ships: 0, bad: 0, hit: 0, right: 0, wrong: 0, told: 0 }, odd: null, over: false, long: n.long, reach: n.mix.haze > 2 ? 1.5 : n.mix.wet ? 2.2 : REACH, view: n.mix.haze > 2 ? 1.9 : n.mix.wet ? 2.5 : 4 }; }
const out = w => w.wound <= 0, hours = w => 20 + 10 * Math.min(1, w.t / w.long), Kind = v => KINDS[v.kind].name, near = (w, v) => v.d < w.view;
function wayOf(v) { const rel = turn(v.hd, bearing(v.x, v.y, ...HERE)); return Math.abs(rel) < 22 ? 'coming towards you' : Math.abs(rel) > 112 ? 'going away' : rel < 0 ? 'going left' : 'going right'; }
/* once a frame. az: where you're looking. Gives a list of what's happened: {say, bell, sound} */
function watch(w, dt, az) {
  const ev = [], n = night(w.id), T = w.tally; if (w.over) return ev; w.t += dt; const was = w.wound; w.wound = Math.max(0, w.wound - dt); if (w.auto && w.wound < 25) w.wound = WIND;
  if (was > 22 && w.wound <= 22) ev.push({ say: 'The clockwork’s running down. It wants winding.' }); if (was > 0 && out(w)) ev.push({ say: 'The light’s stopped. It’s very dark, all of a sudden.', stop: 1 }); if (out(w)) w.dark += dt; w.horn = Math.max(0, w.horn - dt);
  while (w.n < n.ships.length && w.t >= n.ships[w.n][0]) { const [, kind, bad] = n.ships[w.n++], k = track(!!bad, w.boats); if (!k) continue; w.boats.push({ id: `w${w.n}`, kind, ...k, want: k.hd, side: pick([-1, 1]), bad: !!bad, state: 'going', lit: 0, glow: 0, log: 0, told: 0, d: dist(k.x, k.y, ...HERE) }); T.ships++; if (bad) T.bad++; }
  const lit = w.lamp ? beam(w, az) : null;
  for (const v of w.boats) {
    const go = KINDS[v.kind].go * (v.state === 'aground' ? 0 : 1); v.hd = norm360(v.hd + Math.max(-9 * dt, Math.min(9 * dt, turn(v.hd, v.want)))); v.x += Math.sin(v.hd * D2R) * go * dt; v.y += Math.cos(v.hd * D2R) * go * dt; v.d = dist(v.x, v.y, ...HERE);
    if (v.bad && v.state === 'going') {
      const left = dist(v.x, v.y, ...v.hit) / go; if (left < 38 && !v.late) { v.late = 1; ev.push({ say: near(w, v) ? 'She’s not turning. She’s heading straight for the rocks, {where}.' : 'There’s an engine somewhere {where}, and it’s getting louder.', at: v }); }
      if (left < 3) { v.state = 'aground'; v.gone = 14; T.hit++; ev.push({ say: `She’s touched on ${v.rock}. A red flare goes up, {where}. The Farrow boat’s on its way to her. They’ll be all right, but they’ll be cold.`, at: v, sound: 'flare' }); }
    }
    v.glow = Math.max(0, v.glow - dt * 1.5); if (lit === v) { v.glow = Math.min(1, v.glow + dt * 4); if (!v.told) { v.lit += dt; if (v.lit >= SEEN) heard(w, v, ev); } } else v.lit = Math.max(0, v.lit - dt * 0.5);
    if (v.answer > 0) v.answer -= dt; if (v.gone !== undefined) v.gone -= dt;
  }
  w.boats = w.boats.filter(v => { const keep = v.gone !== undefined ? v.gone > 0 : v.d < 3.3 || Math.abs(turn(v.hd, bearing(v.x, v.y, ...HERE))) < 70; if (!keep && !v.log && v.seen) { T.missed = (T.missed || 0) + 1; ev.push({ say: 'One of them’s gone out of sight, and you never wrote her down.' }); } if (!keep && !v.seen && !v.log) T.missed = (T.missed || 0) + 1; return keep; });
  for (const v of w.boats) if (!v.seen && near(w, v)) { v.seen = 1; ev.push({ say: 'There’s a light, {where}.', at: v, soft: 1 }); }
  if (w.odd) oddly(w, dt, az, ev); else if (w.o < n.odd.length && w.t >= n.odd[w.o][0] && w.n >= n.ships.length && !w.boats.some(v => v.bad || v.state === 'aground')) { w.odd = { id: n.odd[w.o++][1], t: 0, k: 0 }; }
  if (w.t >= w.long && !w.odd && w.o >= n.odd.length && !w.boats.some(v => v.bad)) { w.over = true; for (const v of w.boats) if (!v.log) T.missed = (T.missed || 0) + 1; ev.push({ over: 1 }); }
  return ev;
}
/* she's seen the lamp, or heard the horn */
function heard(w, v, ev, by) { v.told = 1; w.tally.told++; v.answer = 1.6; if (v.bad && v.state === 'going') { v.bad = false; v.want = away(v); ev.push({ say: by ? 'She’s heard you. She’s turning, {where}.' : 'Two short flashes. She’s seen you, and she’s turning.', at: v }); } else if (!by) ev.push({ say: 'Two short flashes. She’d seen you already, but it’s nice to be asked.', at: v }); }
/* whoever's in the beam, or in the sight */
const within = (w, az, a, far) => w.boats.filter(v => v.d < far && v.state !== 'aground').map(v => ({ v, a: Math.abs(turn(az, bearing(...HERE, v.x, v.y))) })).filter(q => q.a < a).sort((p, q) => p.a - q.a).map(q => q.v)[0] || null;
const beam = (w, az) => within(w, az, LENS, w.reach), sight = (w, az, tol) => within(w, az, Math.max(1.2, tol), w.view);
function horn(w, ev = []) { if (w.horn > 0) return null; w.horn = 26; w.blown = (w.blown || 0) + 1; for (const v of w.boats) if (v.bad && v.state === 'going' && v.d < 1.75) heard(w, v, ev, true); return ev; }

/* ---------- the log ---------- three ways to put her down, and one of them's right */
function choices(v) {
  const way = wayOf(v), say = (k, d) => `${KINDS[k].name[0].toUpperCase()}${KINDS[k].name.slice(1)}, ${d}`, kinds = Object.keys(KINDS).filter(k => k !== v.kind), ways = ['coming towards you', 'going away', 'going left', 'going right'].filter(d => d !== way), mirror = { 'going left': 'going right', 'going right': 'going left' }[way] || pick(ways);
  const all = [{ text: say(v.kind, way), right: true }, { text: say(v.kind, mirror) }, { text: say(v.kind === 'fisher' ? pick(kinds) : 'fisher', way) }]; return all.sort(() => Math.random() - 0.5);
}
function write(w, v, right) { v.log = 1; v.named = right; w.tally[right ? 'right' : 'wrong']++; return `${Kind(v)[0].toUpperCase()}${Kind(v).slice(1)}`; }

/* ---------- the small hours ---------- */
const ODD = {
  stars: [[0, 'It’s gone very quiet.'], [7, 'There’s a patch in the east with no stars in it. It’s near the water, and it’s getting taller.'], [17, 'It isn’t cloud. Cloud would have an edge.'], [27, 'They’re coming back, from the bottom up. Whatever it was has sat down again.']],
  knock: [[0, 'Somebody’s knocking.', 'knock'], [6, 'It’s the door, at the bottom of the stairs. There’s nobody else on the rock.'], [15, 'Again. It’s quite polite.', 'knock'], [23, 'You go down all 132, and open it. There’s nobody. There’s new snow right up to the step, and not a mark on it.'], [35, 'You say good night to it, anyway, and you leave the porch lamp lit.']],
  answer: [[0, 'You sound the horn, for whoever’s left.', 'farhorn0'], [8, 'Something’s answered.', 'farhorn'], [15, 'It’s low, and it’s a long way off, and it’s from the east. There isn’t anything to the east.'], [25, 'It’s waited exactly as long as you did.', 'farhorn'], [34, 'You don’t sound it again for a while. You find that you’re standing up straight.']],
  boats: [[0, 'There are more of them, a long way out to the east. They’re small and yellow, and very low.'], [11, 'You count them. There are eleven. None of them has a red light or a green one.'], [21, 'They aren’t fishing. They’re just going home, all together, and not hurrying.'], [32, 'One by one, they go out. The last of them stops for a moment before it does.']],
  light: [[0, 'There’s a light, due east.'], [8, 'One flash. You count without meaning to. It’s thirty before there’s another.'], [38, 'That’s your own light. That’s Ward Rock’s flash, out there where there’s nothing at all.'], [49, 'You lift the hand lamp, and hold it up for a moment, and put it down.'], [57, 'It does the same.'], [66, 'Then there’s only the sea. You go on looking at it until it’s morning.']]
};
function oddly(w, dt, az, ev) { const q = w.odd, k = ODD[q.id]; q.t += dt; if (q.k < k.length && q.t >= k[q.k][0]) { const [, say, sound] = k[q.k++]; ev.push({ say, sound, odd: 1 }); } if (q.k >= k.length && q.t > k[k.length - 1][0] + 12) w.odd = null; }
/* lights to draw for it, out to the east: where, how high, what colour, and how bright */
function lights(w, t) {
  const q = w.odd, L = []; if (!q) return L; if (q.id === 'boats') for (let i = 0; i < 11; i++) { const gone = 32 + i * 1.1 + (i === 10 ? 3 : 0), on = Math.min(1, Math.max(0, (q.t - i * 0.35) / 2)) * Math.min(1, Math.max(0, (gone - q.t) * 2)); if (on > 0) L.push({ x: 19.9 + (i % 3) * 0.13, y: 6.1 - i * 0.16 - q.t * 0.006, z: 3 + Math.sin(t * 0.8 + i * 2) * 0.7, c: [1, .6, .22], k: 0.8 * on }); }
  if (q.id === 'light') { const f = q.t % 30, on = q.t < 62 && (f < 0.9 || (q.t > 31 && f > 29.9)) ? 1 : q.t > 57 && q.t < 59.5 ? 0.8 : 0; if (on) L.push({ x: 20.9, y: 4.85, z: 60, c: [1, .96, .86], k: 1.5 * on, far: 1 }); }
  return L;
}
/* how much of the starlight's left */
const hush = w => w.odd && w.odd.id === 'stars' ? 1 - 0.55 * Math.sin(Math.min(1, w.odd.t / 38) * Math.PI) : 1;

/* ---------- morning ---------- */
function settle(w) {
  const T = w.tally, own = !w.helped, won = [T.hit === 0, w.dark === 0, T.right === T.ships && !T.wrong], had = book.nights[w.id] || { won: [0, 0, 0], own: 0 }, fresh = own && !had.own;
  book.nights[w.id] = { won: GOALS.map((_, i) => had.won[i] || (own && won[i]) ? 1 : 0), own: had.own || own ? 1 : 0 }; save(); return { own, won, had, fresh, last: kept() === NIGHTS.length };
}
window.Keep = { NIGHTS, GOALS, WARD, HERE, WIND, KINDS, start, watch, out, hours, night, open, next, kept, stars, read, beam, sight, horn, choices, write, lights, hush, settle, wayOf, near, wind: w => { w.wound = WIND; }, STARS: NIGHTS.length * GOALS.length, get book() { return book; } };
})();
