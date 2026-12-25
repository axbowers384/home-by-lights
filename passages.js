/* passages.js: where you're going tonight, why, and what might go wrong on the way.
   deal() makes a passage as plain data: destination, start, date, hour, weather, tide, troubles. */
(function () {
'use strict';
const { W, H, D2R, LIGHTS, PLACES, STARTS, ODD, elevAt, bearing, dist, reach, tonight, hash, through } = window.World;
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
  far: { hours: [17.5, 23], where: 'above the middle of the chart', near: 'It’s on the south side of the rock.' }
};
const DAYS = ['Christmas Eve', 'New Year’s Eve', '8 January', '14 January', '18 January'], MOONS = ['full moon', 'no moon', 'no moon', 'half moon', 'bright moon'];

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

/* weather: a is how clear it is at first, b what it turns to, at so many miles run, over so many more; back is when it lifts again; r is how rough the sea is */
const SPELLS = {
  closing: () => ({ a: 1, b: 0.45, at: roll(0.8, 2.2), over: 1.1, turn: 'Haze is coming down, so lights will be harder to see.' }),
  lifting: () => ({ a: 0.45, b: 1, at: roll(0.6, 1.8), over: 1.2, turn: 'The haze is clearing, so you’ll see more lights.' }),
  rain: () => ({ a: 1, b: 0.55, at: roll(0.4, 1.5), over: 0.35, back: roll(1.3, 2.2), rain: 1, r: roll(0.35, 0.7), turn: 'It’s starting to rain. It’ll pass in a few miles.' }),
  windy: () => ({ a: 1, b: 1, at: 9, over: 1, r: roll(0.85, 1) }),
  snow: () => ({ a: 1, b: 0.36, at: roll(0.5, 1.6), over: 0.35, back: roll(1.0, 1.7), snow: 1, turn: 'A snow shower is passing over. It’ll clear in a few miles.' }),
  clear: () => ({ a: 1, b: 1, at: 9, over: 1, r: roll(0.12, 0.4) }), hazy: () => ({ a: 0.66, b: 0.66, at: 9, over: 1 }), thick: () => ({ a: 0.42, b: 0.42, at: 9, over: 1 })
};
const NIGHTS = {
  moon: { name: 'Moonlight', skies: [0, 0, 3, 4], wx: ['clear'] }, dark: { name: 'No moon', skies: [1, 2], wx: ['clear'] }, hazy: { name: 'Hazy', skies: [0, 1, 3, 4], wx: ['hazy'] },
  thick: { name: 'Thick haze', skies: [0, 2, 3, 4], wx: ['thick'] }, rough: { name: 'Rough sea', skies: [0, 1, 3, 4], wx: ['windy'] }, any: { name: 'Any weather', skies: [0, 1, 2, 3, 4], wx: ['clear', 'clear', 'hazy', 'closing', 'closing', 'lifting', 'snow', 'snow', 'rain', 'rain', 'windy'] }
};
/* what it's like after so many miles: how far you can see, how hard it's snowing or raining, and how rough it is */
function weather(wx, run) {
  const s = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
  let f = s(wx.at, wx.at + wx.over, run); if (wx.back) f *= 1 - s(wx.at + wx.back, wx.at + wx.back + wx.over, run);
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
  const d = water(id), P = place(id);
  for (let t = 0; t < 900; t++) {
    const x = roll(0.6, W - 0.6), y = roll(0.5, H - 0.7), far = d[Math.floor(y / G) * GW + Math.floor(x / G)], loose = t > 500; if (far < (loose ? 2.4 : 3.2) || far > 7.6 || elevAt(x, y) > -20) continue;
    let clear = true; for (let a = 0; a < 360 && clear; a += 30) if (elevAt(x + 0.32 * Math.sin(a * D2R), y + 0.32 * Math.cos(a * D2R)) > -5) clear = false; if (!clear) continue;
    /* at least three honest lights, and two of them well apart */
    const see = LIGHTS.filter(L => L.x === L.cx && L.y === L.cy && reach(L, x, y, 2.5, vis) > 0.15); if (see.length < (loose ? 2 : 3)) continue;
    let best = 0; for (const p of see) for (const q of see) best = Math.max(best, Math.abs(Math.sin((bearing(x, y, p.x, p.y) - bearing(x, y, q.x, q.y)) * D2R))); if (best < 0.6) continue;
    return { x, y, miles: far };
  }
  const s = pick(STARTS); return { ...s, miles: 5 };
}

let last = '';
function deal(where, night) {
  let to = where; if (to === 'any') do to = pick(PLACES).id; while (to === last); last = to;
  const D = WORDS[to], N = NIGHTS[night], sky = pick(N.skies), wx = SPELLS[pick(N.wx)](), hours = Math.round(roll(...D.hours) * 12) / 12, notices = troubles(to), tide = { flow: Math.random() < 0.5 ? 1 : -1, k: roll(0.65, 1.25), top: hours + roll(-2, 2.5) };
  tonight(notices, tide); const s = startFor(to, wx.a), by = Math.ceil((hours + s.miles / 7 + 0.42) * 4) / 4;
  return { to, night, sky, wx, look: looks(sky, wx), hours, by, notices, tide, x: s.x, y: s.y, miles: s.miles };
}
/* the guided trip is always the same one */
const FIRST = { to: 'enough', night: 'moon', sky: 0, wx: { a: 1, b: 1, at: 99, over: 1 }, look: { cover: 0.5, aurora: 0, frost: 0, sea: 0.9 }, hours: 17.75, by: 19, notices: [], tide: { flow: 1, k: 1, top: 17.6 }, x: 3.9, y: 4.6, miles: 5 };
/* the weather in plain words, from the weather at the start and what it'll turn into */
const forecast = P => { const w = P.wx, soon = w.at < 3 ? 'within the hour' : 'later', now = w.a > 0.8 ? 'Clear' : w.a > 0.55 ? 'Hazy' : 'Thick haze'; return `${now}${w.r > 0.75 ? ', with a rough sea' : ''}${w.at > 8 ? '' : w.rain ? `, with rain ${soon}` : w.snow ? `, with snow ${soon}` : w.b > w.a ? `, clearing ${soon}` : `, with haze ${soon}`}. The tide is running ${P.tide.flow > 0 ? 'north-east' : 'south-west'}${P.tide.k > 1.08 ? ', strongly' : P.tide.k < 0.7 ? ', weakly' : ''}.`; };
const brief = P => `Sail to ${place(P.to).name.replace(/^The /, 'the ')} by ${clock(P.by)}.`;
const outlook = P => `${DAYS[P.sky]}, ${clock(P.hours)}, ${MOONS[P.sky]}${P.look && P.look.aurora ? ' and northern lights' : ''}. ${forecast(P)}${P.notices.length ? ` ${P.notices.length === 1 ? 'One light isn’t' : 'Two lights aren’t'} working as listed tonight.` : ''}`;
const verdict = P => { const m = Math.round((P.by - P.hours) * 60); return m >= 1 ? `You arrived ${m === 1 ? 'one minute' : m < 60 ? `${m} minutes` : `${Math.floor(m / 60)} h ${m % 60} min`} early.` : m >= -1 ? 'You arrived right on time.' : `You arrived ${-m < 60 ? `${-m} minutes` : `${Math.floor(-m / 60)} h ${-m % 60} min`} late.`; };

window.Passages = { troubles, looks, PLACES, WORDS, NIGHTS, FIRST, deal, brief, outlook, forecast, verdict, weather, water, place, clock };
})();
