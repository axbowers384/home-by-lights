/* record.js: how far you've sailed, and the things worth having done. Kept under its own name in the browser.
   A mark is won once and stays won. The short ids are what's saved, so don't change them. */
(function () {
'use strict';
const { PLACES, INNER, dist } = window.World, Q = window.Quests, F = window.Finds, S = window.Story, C = window.Calls, O = window.Omens, $ = id => document.getElementById(id);
const KEY = 'enough.record', blank = () => ({ miles: 0, own: 0, trips: 0, best: 0, marks: {} }); let book = blank();
try { const b = JSON.parse(localStorage.getItem(KEY)); if (b && b.marks && typeof b.marks === 'object') { for (const k of ['miles', 'own', 'trips', 'best']) if (Number.isFinite(b[k])) book[k] = b[k]; book.marks = b.marks; } } catch (e) {}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(book)); } catch (e) {} };
const ports = () => { try { const l = JSON.parse(localStorage.getItem('enough.log')) || {}; return PLACES.filter(p => l[p.id]).length; } catch (e) { return 0; } };

/* t: the trip that's just ended, or nothing if there wasn't one. t.own: you found the way yourself. far: how far along you are, for the ones that take a while */
const MARKS = [
  { id: 'home', name: 'Tied up', how: 'Reach a harbour, any way you like.', won: () => book.trips > 0 || ports() > 0 },
  { id: 'own', name: 'By your own hand', how: 'Make a trip without the autopilot, and without asking where you are.', won: t => t && t.own },
  { id: 'fix', name: 'Within fifty metres', how: 'Cross two bearings, and mark your position to within 50 metres.', won: () => book.best > 0 && book.best <= 50 },
  { id: 'tow', name: 'Brought in', how: 'Tow in somebody who’s in trouble.', won: () => C.book.n > 0 },
  { id: 'squall', name: 'Bow to the wind', how: 'Turn into a squall, and take it on the bow.', won: t => t && t.faced },
  { id: 'gale', name: 'Through the worst of it', how: 'Make harbour in a gale, finding your own way.', won: t => t && t.own && t.rough > 0.72 },
  { id: 'thick', name: 'Blind', how: 'Make harbour in thick haze or snow, finding your own way.', won: t => t && t.own && t.vis < 0.36 },
  { id: 'race', name: 'Past the Race', how: 'Sail between the sound and the outer sound in one trip, finding your own way.', won: t => t && t.own && t.crossed },
  { id: 'ports', name: 'Every harbour', how: 'Tie up at all ten.', far: () => [ports(), PLACES.length] },
  { id: 'hundred', name: 'A hundred miles', how: 'Sail a hundred miles.', far: () => [Math.floor(book.miles), 100] },
  { id: 'far', name: 'Five hundred miles', how: 'Sail five hundred.', far: () => [Math.floor(book.miles), 500] },
  { id: 'ten', name: 'Ten boats', how: 'Bring in ten boats that were in trouble.', far: () => [C.book.n, 10] },
  { id: 'week', name: 'Seven nights running', how: 'Sail tonight’s trip, in Challenges, seven days in a row.', far: () => [Q.running(), 7] },
  { id: 'stars', name: 'Every star', how: 'Win all the stars in Challenges.', far: () => [Q.won(), Q.TOTAL] },
  { id: 'watch', name: 'The Long Watch', how: 'Finish the story.', far: () => [Math.min(S.book.leg, 8), 8] },
  { id: 'pages', name: 'The whole journal', how: 'Win every page of it, by finding your own way in The Long Watch.', far: () => [S.pagesOf(S.BOOKS[0]), 8] },
  { id: 'candles', name: 'The Candle Boat', how: 'Finish the second story.', far: () => [Math.min(6, Math.max(0, S.book.leg - 8)), 6] },
  { id: 'wings', name: 'The Wings of the Morning', how: 'Finish the third story.', far: () => [Math.max(0, S.book.leg - 14), 6] },
  { id: 'notebook', name: 'The whole notebook', how: 'Win every page of it, by finding your own way in The Wings of the Morning.', far: () => [S.pagesOf(S.BOOKS[2]), 6] },
  { id: 'chapel', name: 'The whole chapel book', how: 'Win every page of it, by finding your own way in The Candle Boat.', far: () => [S.pagesOf(S.BOOKS[1]), 6] },
  { id: 'boat', name: 'The lifeboat', how: 'Pay for all of it, in Deliveries.', won: t => t && t.funded },
  { id: 'finds', name: 'Nothing left to find', how: 'Find everything there is, in Explore.', far: () => [F.count(), F.FINDS.length] },
  { id: 'pages2', name: 'The whole pilot book', how: 'Pass every place that has a page in it.', far: () => [window.Pilot.count(), window.Pilot.PAGES.length] },
  { id: 'post', name: 'The post', how: 'Deliver every letter, in Explore.', far: () => [window.Post.count(), window.Post.TOTAL] },
  { id: 'post2', name: 'Read out loud', how: 'Have every letter read to you, by finding your own way with it.', far: () => [window.Post.book.read.length, window.Post.TOTAL] },
  { id: 'keeper', name: 'Keeper of Ward Rock', how: 'Keep the light yourself on all five nights.', far: () => [window.Keep.read().length, window.Keep.NIGHTS.length] },
  { id: 'stars15', name: 'All’s well', how: 'Win every star on Ward Rock.', far: () => [window.Keep.stars(), window.Keep.STARS] },
  { id: 'odd', name: 'You’ve stopped asking', how: 'Meet everything that can’t be explained.', far: () => [O.count(), O.OMENS.length] }
];
const won = (m, t) => m.far ? (([n, all]) => n >= all)(m.far()) : !!m.won(t);
/* anything newly won. Gives the names */
function check(t) { const fresh = MARKS.filter(m => !book.marks[m.id] && won(m, t)); if (fresh.length) { for (const m of fresh) book.marks[m.id] = new Date().toISOString().slice(0, 10); save(); } return fresh.map(m => m.name); }
/* you've tied up. In Explore one outing can have many landings, so only what's been sailed since the last one counts */
function arrive(G, wx, funded) {
  const miles = Math.max(0, G.run - (G.logged || 0)), own = !G.helped && miles > 1, from = G.loggedAt || G.track[0] || [G.x, G.y]; G.logged = G.run; G.loggedAt = [G.x, G.y];
  book.miles += miles; if (own) book.own += miles; book.trips++;
  if (!G.pilot) for (const f of G.fixes) if (!f.told && f.lines > 1) { const e = Math.max(1, Math.round(dist(f.x, f.y, f.tx, f.ty) * 1852)); if (!book.best || e < book.best) book.best = e; }
  save(); return check({ own, rough: wx.rough || 0, vis: wx.vis, faced: G.faced, crossed: (from[0] - INNER) * (G.x - INNER) < 0, funded });
}
const news = names => names.length ? `New in your record: ${names.join(', ')}.` : '';

function show() {
  check(); const el = (tag, text, to, cls) => { const e = document.createElement(tag); e.textContent = text; if (cls) e.className = cls; to.append(e); return e; }, T = $('recTotals'), L = $('recMarks'), miles = n => n < 10 ? n.toFixed(1) : Math.round(n).toLocaleString('en-GB'); T.innerHTML = L.innerHTML = ''; const boat = window.Prefs && window.Prefs.v.name; $('recTitle').textContent = boat ? `The record of ${boat}` : 'Your record';
  for (const [n, what] of [[miles(book.miles), 'miles sailed'], [miles(book.own), 'of them finding your own way'], [book.trips.toLocaleString('en-GB'), 'times tied up'], [book.best ? `${book.best} m` : '–', 'your closest position by two bearings'], [C.book.n, C.book.n === 1 ? 'boat brought in' : 'boats brought in']]) { const d = el('div', '', T); el('b', n, d); el('span', what, d); }
  const n = MARKS.filter(m => book.marks[m.id]).length; $('recCount').textContent = n === MARKS.length ? `All ${n} marks. There’s nothing else to prove.` : `${n} of ${MARKS.length} marks`;
  for (const m of MARKS) { const got = book.marks[m.id], li = el('li', '', L, got ? 'got' : ''); el('b', m.name, li); if (got) el('i', new Date(got + 'T12:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }), li); else if (m.far) { const [a, b] = m.far(); el('i', `${a} of ${b}`, li); } el('p', m.how, li); }
  { const B = window.Pilot, D = $('recPages'), U = D.querySelector('ul'), all = B.pages(); D.hidden = !all.length; D.querySelector('summary').textContent = `The pilot book, ${all.length} of ${B.PAGES.length} pages`; U.innerHTML = ''; for (const p of all) { const li = el('li', '', U); el('b', p.name, li); el('p', p.text, li); } }
  $('record').showModal(); $('record').scrollTop = 0;
}
$('bRecord').addEventListener('click', show); $('bShutRec').addEventListener('click', () => $('record').close());
check();
window.Record = { MARKS, arrive, news, check, show, get book() { return book; } };
})();
