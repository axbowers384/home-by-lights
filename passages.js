/* passages.js: where you're going tonight, why, and what might go wrong on the way.
   Single trips have a mix of weather you can set. deal() makes a passage as plain data: destination, start, date, hour, weather, tide, troubles. */
(function () {
'use strict';
const { W, H, INNER, D2R, LIGHTS, PLACES, STARTS, ODD, elevAt, bearing, dist, reach, tonight, hash, through } = window.World;
const roll = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.floor(Math.random() * a.length)];
const place = id => PLACES.find(p => p.id === id), light = id => LIGHTS.find(l => l.id === id);
const clock = h => { const m = Math.floor(h * 60 + 1e-6); return String(Math.floor(m / 60) % 24).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };

/* hours: when a trip there might start. where: roughly where it is on the chart. near: what to look for close in */
const WORDS = {
  enough: { hours: [17.5, 19], where: 'on the right side of the chart', near: 'It’s between the two piers, with two red lights in line behind it.' },
  thoughts: { hours: [17.5, 21.5], where: 'on the left side of the chart', near: 'It’s just south of the light that flashes red twice.' },
  interim: { hours: [17.5, 22], where: 'at the top of the chart', near: 'It’s in the cove just east of the lighthouse.' },
  biscuit: { hours: [17.5, 22.5], where: 'at the lower left of the chart', near: 'It’s on the island’s east side.' },
  aunts: { hours: [17.5, 20], where: 'at the bottom of the chart, left of the middle', near: 'It’s on the north side of the biggest island. Keep clear of the two small ones.' },
  nearly: { hours: [17.5, 21], where: 'at the lower right of the chart', near: 'It’s on the north side of Dunlin, just west of the green light.' },
  far: { hours: [17.5, 23], where: 'above the middle of the chart', near: 'It’s on the south side of the rock.' },
  farrow: { hours: [17.5, 21], where: 'in the outer sound, at the top', near: 'It’s on the south side of the island, by the red light.' },
  kirk: { hours: [17.5, 22], where: 'in the outer sound, at the lower left', near: 'It’s on the north side of the island.' },
  ward: { hours: [17.5, 22], where: 'at the far right of the chart', near: 'It’s on the west side of the rock.' }
};
const DAYS = ['Christmas Eve', 'New Year’s Eve', '8 January', '14 January', '18 January'], MOONS = ['full moon', 'no moon', 'no moon', 'half moon', 'bright moon'];

/* the time of day a trip sets out: from and to, in hours. It's midwinter in the far north, so the sun's up from about nine until a quarter to four, and never gets high */
const WHENS = { dawn: { name: 'Dawn', hours: [7.6, 8.5] }, day: { name: 'Day', hours: [9.8, 12.2] }, evening: { name: 'Evening', hours: [13.3, 14.3] }, dusk: { name: 'Dusk', hours: [15.4, 16.2] }, night: { name: 'Night' }, any: { name: 'Any time' } };
const daylit = h => { const t = h % 24; return t > 8.4 && t < 16.3; }, partOf = h => { const t = h % 24; return t < 7 ? 'night' : t < 9.4 ? 'dawn' : t < 13.2 ? 'day' : t < 15.2 ? 'evening' : t < 17 ? 'dusk' : 'night'; };
const whenOf = w => w === 'any' ? pick(['dawn', 'day', 'evening', 'dusk', 'night', 'night']) : WHENS[w] ? w : 'night', setOff = (w, night) => Math.round(roll(...(WHENS[w].hours || night)) * 12) / 12;
/* what the trip's for. Each has a line for when you've done it */
const ERRANDS = {
  dawn: [['There’s bread in the boat, and it’s still warm.', 'The bread was nearly still warm.'], ['Somebody’s nurse has been up all night, and she’s going home.', 'She woke up as you touched the dock, and said she hadn’t been asleep.'], ['The morning papers are for yesterday, but nobody’s told them that.', 'They’ve already asked you what happened, before opening one.'], ['You’ve the schoolteacher aboard, and lessons start at half past nine.', 'You could hear the children groan from the end of the dock.']],
  day: [['It’s the post, and a new kettle for somebody.', 'The kettle’s already on.'], ['There’s a crate of hens in the bow. They don’t like boats.', 'You delivered six hens, and an egg.'], ['Two people want to see a house there, and they’ve stopped agreeing about it.', 'They’ve decided to take it. They told you separately.'], ['There’s a piano tuner aboard. He says that the engine’s flat.', 'He’s asked you for a lift home, if you’ll do something about that engine.']],
  evening: [['You’ve the children to take home from school, and they all want to steer.', 'Everybody got a turn at the wheel, and nobody’s mother needs to know.'], ['There’s a birthday cake under the seat, and the birthday’s today.', 'It arrived with all its candles, and most of its icing.'], ['Somebody’s been to the dentist, and doesn’t want to talk about it.', 'They said thank you. At least, you think that’s what it was.'], ['It’s a load of peat, for a house that burned its last piece this morning.', 'There’s smoke from the chimney already.']],
  dusk: [['There’s a fiddle player aboard, and a dance that can’t start without her.', 'They’d been dancing to somebody humming.'], ['Somebody’s left their glasses behind, and can’t see to come and get them.', 'They say you’re not at all how they’d pictured you.'], ['It’s tonight’s film, in two tins, and there’s a full hall waiting.', 'There’s cheering. You’ve never been cheered by a hall before.'], ['There’s a sheepdog aboard who took the wrong boat this morning.', 'He’d gone up the hill before you’d tied up. He knows what time it is.']],
  night: null
};
/* what it's like out there, for each part of the day that isn't night */
const LIGHT = { dawn: 'The sun comes up at about nine.', day: 'It’s broad daylight. The lights are kept lit all day in winter, but they’re pale, so look for the land as well.', evening: 'The sun’s low, and it sets at about a quarter to four.', dusk: 'The sun’s going down, and it’ll be dark by the time you’re there.' };

/* troubles. The list of lights is printed, so none of this is in it */
const OUT = { biscuit: 'Gull Island light is out.', crumbs: 'The light on the Teeth is out.', otherwise: 'Merrin Point light is out.', hours: 'The Anvil light is out.' };
const ODDLY = { reconsider: 'Calder Head is flashing twice, not once.', aunts: 'The Sisters light is flashing five times, not three.', nearly: 'Dunlin Head is showing a short flash before its long one.', far: 'Seal Rock is flashing every 12 seconds, not every 20.', interim: 'Stennay is going dark twice in every eight seconds, not once in six.' };
const ADRIFT = { oughts: 'The south buoy on Middle Bank has drifted away from its place on the chart.', oughtw: 'The west buoy on Middle Bank has drifted away from its place on the chart.', fairway: 'The Merrin fairway buoy has drifted away from its place on the chart.' };
function troubles(to) {
  const out = [], keep = place(to).light, n = Math.random(), many = n < 0.2 ? 0 : n < 0.72 ? 1 : 2, used = new Set([keep]);
  for (let i = 0; i < 30 && out.length < many; i++) {
    const kind = pick(['out', 'odd', 'odd', 'adrift']);
    if (kind === 'adrift') { const id = pick(Object.keys(ADRIFT)); if (used.has(id) || out.some(o => o.kind === kind)) continue; const L = light(id), a = roll(0, 6.28), d = roll(0.5, 0.9), x = L.cx + Math.cos(a) * d, y = L.cy + Math.sin(a) * d; if (elevAt(x, y) > -12) continue; used.add(id); out.push({ kind, id, x, y, text: ADRIFT[id] }); }
    else { const id = pick(Object.keys(kind === 'odd' ? ODDLY : { ...OUT, reconsider: 1, aunts: 1, nearly: 1, far: 1, interim: 1 })); if (used.has(id)) continue; used.add(id); out.push({ kind, id, text: kind === 'odd' ? ODDLY[id] : OUT[id] || `${LIGHTS.find(l => l.id === id).name} light is out.` }); }
  }
  return out;
}

/* the weather on a single trip is a mix you can set: five steps, 0 to 4, of cloud, haze, wind, sea and whatever's falling, with a moon, and a way it changes as you go */
const DIALS = {
  cloud: { name: 'Cloud', steps: ['Clear', 'Scattered', 'Broken', 'Heavy', 'Overcast'], said: ['Clear', 'Scattered cloud', 'Broken cloud', 'Heavy cloud', 'Overcast'] },
  haze: { name: 'Haze', steps: ['None', 'Light', 'Hazy', 'Thick', 'Dense'], said: ['', 'light haze', 'haze', 'thick haze', 'dense haze'] },
  wind: { name: 'Wind', steps: ['Calm', 'Light', 'Fresh', 'Strong', 'Gale'], said: ['no wind', 'a light wind', 'a fresh wind', 'a strong wind', 'a gale'] },
  sea: { name: 'Sea', steps: ['Smooth', 'Slight', 'Choppy', 'Rough', 'Very rough'], said: ['a smooth sea', 'a slight sea', 'a choppy sea', 'a rough sea', 'a very rough sea'] },
  wet: { name: 'Rain or snow', steps: ['None', 'Light', 'Steady', 'Heavy', 'Very heavy'], said: ['', 'light', 'steady', 'heavy', 'very heavy'] }
};
const KINDS = { rain: 'Rain', sleet: 'Sleet', snow: 'Snow' }, MOON = { none: { name: 'None', skies: [1, 2] }, half: { name: 'Half', skies: [3] }, full: { name: 'Full', skies: [0, 0, 4] } }, moonOf = sky => Object.keys(MOON).find(k => MOON[k].skies.includes(sky));
/* how far each thing moves by the end, and when: from and to are shares of the way there. Cloud and wind come first, then the rain, and the sea is slowest to get up */
const TURNS = {
  steady: { name: 'Stay the same' },
  building: { name: 'Get worse', by: { cloud: [2, 0.04, 0.45], wind: [2, 0.08, 0.55], haze: [1, 0.2, 0.7], wet: [2, 0.28, 0.75], sea: [2, 0.22, 0.8] }, said: 'It’ll get worse on the way.', turn: 'The weather’s getting worse.' },
  clearing: { name: 'Clear up', by: { wet: [-3, 0.04, 0.45], haze: [-3, 0.08, 0.6], cloud: [-2, 0.2, 0.7], wind: [-2, 0.12, 0.6], sea: [-2, 0.25, 0.85] }, said: 'It’ll clear up on the way.', turn: 'The weather’s clearing up.' },
  unsettled: { name: 'Keep changing', said: 'It’ll keep changing on the way.', turn: 'The weather’s changing.' }
};
const PLAIN = { cloud: 1, haze: 0, wind: 1, sea: 1, wet: 0, kind: 'rain', turn: 'steady' };
const NIGHTS = {
  moon: { name: 'Moonlight', skies: [0, 0, 3, 4], mix: () => ({ cloud: pick([0, 1, 1]), sea: pick([0, 1, 1]) }) }, dark: { name: 'No moon', skies: [1, 2], mix: () => ({ cloud: pick([0, 1, 1]), sea: pick([0, 1, 1]) }) }, hazy: { name: 'Hazy', skies: [0, 1, 3, 4], mix: () => ({ haze: 2 }) },
  thick: { name: 'Thick haze', skies: [0, 2, 3, 4], mix: () => ({ haze: 3, cloud: 2, wind: 0, sea: 0 }) }, rough: { name: 'Rough sea', skies: [0, 1, 3, 4], mix: () => ({ cloud: 2, wind: 3, sea: 3 }) },
  any: { name: 'Any weather', skies: [0, 1, 2, 3, 4], mix: () => { const wet = pick([0, 0, 0, 0, 1, 2, 3]), wind = pick([0, 1, 1, 2, 2, 3]); return { cloud: wet ? pick([2, 3, 4]) : pick([0, 1, 1, 2, 3]), haze: pick([0, 0, 0, 1, 1, 2, 3]), wind, sea: Math.max(0, Math.min(4, wind + pick([-1, 0, 0, 1]))), wet, kind: pick(['rain', 'rain', 'snow', 'snow', 'sleet']), turn: pick(Object.keys(TURNS)) }; } },
  own: { name: 'Mix your own' }
};
const step5 = v => Math.max(0, Math.min(4, v));
/* the weather for a trip of so many miles. from: where each thing starts; to: where it ends up; ph: where each is in its comings and goings */
function brew(mix, miles) {
  const T = TURNS[mix.turn], to = {}; for (const k in DIALS) to[k] = step5(mix[k] + (T.by ? T.by[k][0] : 0));
  const same = mix.turn !== 'unsettled' && Object.keys(DIALS).every(k => to[k] === mix[k]), gust = roll(0, 6.28), o = { from: { ...mix }, to, span: miles, same, ph: { wind: gust, sea: gust - 0.7, cloud: roll(0, 6.28), haze: roll(0, 6.28) }, long: roll(2.8, 4), turn: same ? '' : T.turn };
  o.ph.wet = o.ph.cloud - 0.5; o.a = weather(o, 0).vis; return o;
}
const ease = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
/* where each thing has got to, 0 to 4, after so many miles */
function levels(wx, run) {
  const { from, to, span } = wx, T = TURNS[from.turn], out = {};
  for (const k in DIALS) out[k] = T.by ? from[k] + (to[k] - from[k]) * ease(T.by[k][1] * span, T.by[k][2] * span, run) : from.turn === 'unsettled' ? step5(from[k] + ease(0, 0.8, run) * (k === 'haze' ? 1.3 : 1.8) * Math.sin(run / wx.long * 6.28 + wx.ph[k])) : from[k];
  out.cloud = Math.max(out.cloud, 2 * Math.min(1, out.wet)); return out;                /* nothing falls out of a clear sky */
}
/* what the steps mean. clear: how far you can see, as a share of a clear night. The last of these are as thick as it gets while most of the water still has two lights in sight */
const SCALE = { clear: [1, 0.8, 0.62, 0.45, 0.32], cover: [0.70, 0.53, 0.42, 0.27, 0.06], dull: [0, 0, 0.12, 0.45, 0.80], wind: [0, 0.22, 0.48, 0.78, 1.15], rough: [0, 0.25, 0.5, 0.78, 1], swell: [0.28, 0.68, 1.20, 1.95, 2.80], fall: [0, 0.18, 0.42, 0.72, 1], through: { rain: [1, 0.92, 0.82, 0.68, 0.55], sleet: [1, 0.89, 0.76, 0.60, 0.46], snow: [1, 0.86, 0.70, 0.52, 0.38] } }, MURK = 0.28;
const at = (a, v) => { const i = Math.min(3, Math.floor(v)); return a[i] + (a[i + 1] - a[i]) * (v - i); };
function mixed(wx, run) {
  const L = levels(wx, run), k = wx.from.kind, fall = at(SCALE.fall, L.wet), T = SCALE;
  return { vis: Math.max(MURK, at(T.clear, L.haze) * at(T.through[k], L.wet)), rain: k === 'rain' ? fall : k === 'sleet' ? fall * 0.6 : 0, snow: k === 'snow' ? fall : k === 'sleet' ? fall * 0.5 : 0, pelt: 0.85 + 0.35 * fall, thick: 1 + fall, rough: at(T.rough, L.sea), swell: at(T.swell, L.sea), wind: at(T.wind, L.wind), cover: at(T.cover, L.cloud), dull: at(T.dull, L.cloud), f: wx.same ? 0 : ease(0, wx.span * 0.35, run) };
}
/* what it's like after so many miles: how far you can see, how hard it's snowing or raining, and how rough it is. Deliveries and the lesson have a simpler weather than the mix: a is how clear it is at first, b what it turns to, at so many miles run, over so many more; back is when it lifts again; r is how rough the sea is */
function weather(wx, run) {
  if (wx.from) return mixed(wx, run); const s = ease; let f = s(wx.at, wx.at + wx.over, run); if (wx.back) f *= 1 - s(wx.at + wx.back, wx.at + wx.back + wx.over, run);
  const thick = wx.a < 0.5 && !wx.snow ? 0.15 : 0; return { vis: wx.a + (wx.b - wx.a) * f, snow: wx.snow ? f : 0, rain: wx.rain ? f : 0, rough: Math.min(1, Math.max(0.05, (wx.r === undefined ? 0.35 - thick : wx.r) + (wx.snow || wx.rain ? 0.3 * f : 0))), f };
}

/* how the sky, the sea and the ground look tonight: how broken the cloud is (higher is clearer), northern lights, snow lying, height of the waves */
const looks = (sky, wx) => ({ cover: wx.a < 0.5 ? 0.42 : roll(0.44, 0.60), aurora: (sky === 1 || sky === 2) && wx.a > 0.6 && Math.random() < 0.45 ? roll(0.55, 1) : 0, frost: Math.random() < 0.35 ? roll(0.45, 0.85) : 0, sea: wx.a < 0.5 ? roll(0.55, 0.85) : roll(0.75, 1.25) });

/* miles by water from a place to everywhere it can be reached from, on a coarse grid */
const G = 0.1, GW = Math.round(W / G), GH = Math.round(H / G), sea = new Map();
function water(id) {
  if (sea.has(id)) return sea.get(id); const P = place(id), d = new Float32Array(GW * GH).fill(1e9), ok = (i, j) => i >= 0 && j >= 0 && i < GW && j < GH && elevAt((i + 0.5) * G, (j + 0.5) * G) < -3.5;
  const s = [Math.floor(P.x / G), Math.floor(P.y / G)], q = [s]; d[s[1] * GW + s[0]] = 0.001;
  for (let k = 0; k < q.length; k++) { const [i, j] = q[k], c = d[j * GW + i]; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) { const m = i + a, n = j + b, e = c + G * Math.hypot(a, b); if (ok(m, n) && e < d[n * GW + m] - 1e-4 && (id !== 'enough' && c > 9 || through((i + 0.5) * G, (j + 0.5) * G, (m + 0.5) * G, (n + 0.5) * G) < 0)) { d[n * GW + m] = e; q.push([m, n]); } } }
  sea.set(id, d); return d;
}
function startFor(id, vis) {
  const d = water(id), P = place(id), east = P.outer, x0 = east ? INNER + 0.6 : 0.6, x1 = (east ? W : INNER) - 0.6;
  for (let t = 0; t < 900; t++) {
    const x = roll(x0, x1), y = roll(0.5, H - 0.7), far = d[Math.floor(y / G) * GW + Math.floor(x / G)], loose = t > 500; if (far < (loose ? 2.4 : 3.2) || far > 7.6 || elevAt(x, y) > -20) continue;
    let clear = true; for (let a = 0; a < 360 && clear; a += 30) if (elevAt(x + 0.32 * Math.sin(a * D2R), y + 0.32 * Math.cos(a * D2R)) > -5) clear = false; if (!clear) continue;
    /* at least three honest lights, and two of them well apart */
    const see = LIGHTS.filter(L => L.x === L.cx && L.y === L.cy && reach(L, x, y, 2.5, vis) > 0.15); if (see.length < (loose ? 2 : 3)) continue;
    let best = 0; for (const p of see) for (const q of see) best = Math.max(best, Math.abs(Math.sin((bearing(x, y, p.x, p.y) - bearing(x, y, q.x, q.y)) * D2R))); if (best < 0.6) continue;
    return { x, y, miles: far };
  }
  const s = east ? { x: 14.2, y: 4.3 } : pick(STARTS); return { ...s, miles: 5 };
}

let last = '';
function deal(where, night, own, when = 'any') {
  let to = where; if (to === 'any') do to = pick(PLACES).id; while (to === last); last = to;
  const D = WORDS[to], N = NIGHTS[night], mix = { ...PLAIN, ...(night === 'own' ? own : N.mix()) }, sky = pick(night === 'own' ? MOON[mix.moon].skies : N.skies), at = whenOf(when), hours = setOff(at, D.hours), notices = troubles(to), tide = { flow: Math.random() < 0.5 ? 1 : -1, k: roll(0.65, 1.25), top: hours + roll(-2, 2.5) }; mix.moon = moonOf(sky);
  tonight(notices, tide); const s = startFor(to, brew(mix, 5).a);
  return settle({ to, night, when, why: ERRANDS[at] ? pick(ERRANDS[at]) : 0, sky, look: { cover: 0.5, aurora: moonOf(sky) === 'none' && Math.random() < 0.45 ? roll(0.55, 1) : 0, frost: Math.random() < 0.35 ? roll(0.45, 0.85) : 0, sea: 1 }, hours, notices, tide }, mix, s);
}
/* exploring: just a harbour to start from, some weather, and low water a while after you set out */
function roam(from, night, own, when = 'night') {
  const at = from === 'any' ? pick(PLACES).id : from, N = NIGHTS[night], mix = { ...PLAIN, ...(night === 'own' ? own : N.mix()) }, sky = pick(night === 'own' ? MOON[mix.moon].skies : N.skies), hours = setOff(whenOf(when), [17.5, 19]), tide = { flow: Math.random() < 0.5 ? 1 : -1, k: roll(0.65, 1.25), top: hours + roll(-2, 2.5) }, [x, y] = window.World.way(at).gate; mix.moon = moonOf(sky); tonight([], tide);
  return settle({ free: 1, to: at, from: at, night, when, sky, look: { cover: 0.5, aurora: mix.moon === 'none' && Math.random() < 0.45 ? roll(0.55, 1) : 0, frost: Math.random() < 0.35 ? roll(0.45, 0.85) : 0, sea: 1 }, hours, notices: [], tide, low: hours + roll(1.2, 3.5) }, mix, { x, y, miles: 9 });
}
/* put a mix of weather and a starting place into a trip. There's already some snow lying if it's snowing when you start */
const settle = (p, mix, s) => ({ ...p, wx: brew(mix, s.miles), fallen: mix.kind === 'snow' && mix.wet ? 0.15 + 0.15 * mix.wet : 0, by: p.free ? 0 : Math.ceil((p.hours + s.miles / 7 + 0.42) * 4) / 4, x: s.x, y: s.y, miles: s.miles });
/* a trip that's always the same: where, when and in what weather are all given (quests.js) */
const fixed = (p, mix, s) => settle(p, { ...PLAIN, ...mix, moon: moonOf(p.sky) }, { ...s, miles: window.Route.length(s.x, s.y, window.Route.path(s.x, s.y, p.to)) });
/* a mix picked by chance, right across the scale, so the odd combinations come up too. It's dry half the time */
const chance = () => { const n = () => pick([0, 1, 2, 3, 4]), wet = Math.random() < 0.5 ? 0 : pick([1, 2, 3, 4]); return { cloud: wet ? pick([2, 3, 4]) : n(), haze: n(), wind: n(), sea: n(), wet, kind: pick(Object.keys(KINDS)), turn: pick(Object.keys(TURNS)), moon: pick(Object.keys(MOON)) }; };
/* the same trip in different weather. If you couldn't see two lights from where it starts any more, it starts somewhere else */
function remix(p, mix) {
  const vis = brew(mix, p.miles).a, sky = moonOf(p.sky) === mix.moon ? p.sky : pick(MOON[mix.moon].skies), seen = LIGHTS.filter(L => L.x === L.cx && L.y === L.cy && reach(L, p.x, p.y, 2.5, vis) > 0.15).length;
  return settle({ ...p, night: 'own', sky, look: { ...p.look, aurora: mix.moon === 'none' ? p.look.aurora : 0 } }, mix, p.free || seen > 1 ? p : startFor(p.to, vis));
}
/* the guided trip is always the same one */
const FIRST = { to: 'enough', night: 'moon', sky: 0, wx: { a: 1, b: 1, at: 99, over: 1 }, look: { cover: 0.5, aurora: 0, frost: 0, sea: 0.9 }, hours: 17.75, by: 19, notices: [], tide: { flow: 1, k: 1, top: 17.6 }, x: 3.9, y: 4.6, miles: 5 };
/* the weather in plain words, from the weather at the start and what it'll turn into */
const tideSaid = t => `The tide is running ${t.flow > 0 ? 'north-east' : 'south-west'}${t.k > 1.08 ? ', strongly' : t.k < 0.7 ? ', weakly' : ''}.`, and = a => a.length > 1 ? `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}` : a[0];
function mixSaid(w) {
  const m = w.from, S = k => DIALS[k].said[m[k]], bits = [S('haze'), m.wet && `${S('wet')} ${m.kind}`, S('wind'), S('sea')].filter(Boolean);
  return `${S('cloud')}, with ${and(bits)}.${w.same ? '' : ` ${TURNS[m.turn].said}`}`;
}
const forecast = P => { if (P.wx.from) return `${mixSaid(P.wx)} ${tideSaid(P.tide)}`; const w = P.wx, soon = w.at < 3 ? 'within the hour' : 'later', now = w.a > 0.8 ? 'Clear' : w.a > 0.55 ? 'Hazy' : 'Thick haze'; return `${now}${w.r > 0.75 ? ', with a rough sea' : ''}${w.at > 8 ? '' : w.rain ? `, with rain ${soon}` : w.snow ? `, with snow ${soon}` : w.b > w.a ? `, clearing ${soon}` : `, with haze ${soon}`}. ${tideSaid(P.tide)}`; };
const brief = P => P.free ? `Set out from ${place(P.from).name.replace(/^The /, 'the ')} and go where you like.` : `Sail to ${place(P.to).name.replace(/^The /, 'the ')} by ${clock(P.by)}.${P.why ? ` ${P.why[0]}` : ''}`;
const outlook = P => `${DAYS[P.sky]}, ${clock(P.hours)}, ${partOf(P.hours) === 'night' ? MOONS[P.sky] : { dawn: 'daybreak', day: 'daytime', evening: 'late sun', dusk: 'sunset' }[partOf(P.hours)]}${partOf(P.hours) === 'night' && P.look && P.look.aurora && !(P.wx.from && (P.wx.from.cloud > 2 || P.wx.from.haze > 2)) ? ' and northern lights' : ''}. ${LIGHT[partOf(P.hours)] ? `${LIGHT[partOf(P.hours)]} ` : ''}${forecast(P)}${P.free ? ` Low water’s at ${clock(P.low)}.` : ''}${P.notices.length ? ` ${P.notices.length === 1 ? 'One light isn’t' : 'Two lights aren’t'} working as listed ${daylit(P.hours) ? 'today' : 'tonight'}.` : ''}`;
const verdict = P => { const m = Math.round((P.by - P.hours) * 60); return m >= 1 ? `You arrived ${m === 1 ? 'one minute' : m < 60 ? `${m} minutes` : `${Math.floor(m / 60)} h ${m % 60} min`} early.` : m >= -1 ? 'You arrived right on time.' : `You arrived ${-m < 60 ? `${-m} minutes` : `${Math.floor(-m / 60)} h ${-m % 60} min`} late.`; };

window.Passages = { WHENS, daylit, partOf, GW, roam, fixed, OUT, ODDLY, DAYS, DIALS, KINDS, MOON, TURNS, remix, chance, levels, troubles, looks, PLACES, WORDS, NIGHTS, FIRST, deal, brief, outlook, forecast, verdict, weather, water, place, clock };
})();
