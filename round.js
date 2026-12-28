/* round.js: the delivery round. Tie up, hand things over, choose jobs, set off again.
   The whole round is one plain object, T, saved every time you tie up. A job is {id, tag, from, to, by, pay, live}. */
(function () {
'use strict';
const P = window.Passages, PLACES = window.World.PLACES.filter(p => !p.outer), clock = P.clock, place = P.place, $ = id => document.getElementById(id);
const roll = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.floor(Math.random() * a.length)], cap = s => s[0].toUpperCase() + s.slice(1);
const nm = id => place(id).name.replace(/^The /, 'the '), /* some nights' work starts while there's still light. However early it starts, there are six and a half hours of it */
  STARTS = [17.5, 15.25, 17.5, 14, 16], starts = n => STARTS[n % 5], ends = T => (T.start || 17.5) + 6.5, BONUS = 5, HOLD = T => T.gear && T.gear.hold ? 6 : 4, WORD = n => ['no', 'one', 'two', 'three', 'four', 'five', 'six'][n];
const NIGHTS = ['Christmas Eve', 'New Year’s Eve', '8 January', '14 January', '18 January'];
const sky = T => T.night < 5 ? T.night : 1 + (T.night - 1) % 4, count = (n, w, ws = w + 's') => n === 1 ? `one ${w}` : `${n} ${ws}`;
/* what night n is called. After the fifth, the last four skies come round again a lunar month later each time, so the date still suits the moon */
/* the second time round it's the end of January and February, and after that it's light until too late, so it's the next winter */
const LUNAR = 29.53, moons = c => { const y = c >> 1; return Math.round(12.3683 * y) + (c & 1); }, DAY1 = [24, 31, 39, 45, 49];   // the five nights, counted in days from the start of December 2026
const dated = n => n < 5 ? NIGHTS[n] : new Date(Date.UTC(2026, 11, DAY1[sky({ night: n })] + Math.round(LUNAR * moons(Math.floor((n - 1) / 4))))).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' }), title = T => dated(T.night);
const list = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];

/* ---------- jobs that happen once, and lead to the next ----------
   after: the job that has to be done first; nights: how many nights ago; wait: or how many hours. note: why. done: what comes of it */
const STORY = [
  { id: 'ring', tag: 'an engagement ring', from: 'thoughts', to: 'nearly', night: 0, rush: 1, note: 'Mr Tarrant is asking Miss Penn to marry him.', done: 'Miss Penn has the ring. She’ll have an answer for you to take back shortly.' },
  { id: 'answer', tag: 'Miss Penn’s answer', from: 'nearly', to: 'thoughts', after: 'ring', wait: 0.7, note: 'It’s her reply to Mr Tarrant’s proposal.', done: 'She said yes. Next, the wedding dress has to go from Dunlin Bay to the Sisters to be altered.' },
  { id: 'dress', tag: 'a wedding dress', from: 'nearly', to: 'aunts', after: 'answer', wait: 1.5, note: 'It needs altering before Miss Penn’s wedding.', done: 'The dress will be ready to go back in an hour or so.' },
  { id: 'dressback', tag: 'the finished wedding dress', from: 'aunts', to: 'nearly', after: 'dress', wait: 1.2, note: 'Miss Penn needs it for the wedding.', done: 'It fits. The wedding will be at Seal Rock on 18 January.', then: T => `It fits. The wedding will be at Seal Rock on ${dated(T.night + 1)}.` },
  { id: 'form', tag: 'an application form', from: 'enough', to: 'interim', night: 0, note: 'Stennay is applying for a new lamp.', done: 'They’ll have it filled in for you by tomorrow night.' },
  { id: 'formback', tag: 'the completed form', from: 'interim', to: 'enough', after: 'form', nights: 1, note: 'It’s Stennay’s application for a new lamp.', done: 'It’s approved. The new lamp will be ready tomorrow night.' },
  { id: 'lamp', tag: 'a new lamp', from: 'enough', to: 'interim', after: 'formback', nights: 1, note: 'It’s the one Stennay applied for.', done: 'Stennay has its new lamp. You can see its light from 19 miles away now, instead of 11.' },
  { id: 'flour', tag: 'flour', from: 'enough', to: 'biscuit', night: 0, note: 'They’re going to start baking there.', done: 'The bakery’s lights are on. They’ll have a batch of biscuits for you to deliver tomorrow night.' },
  { id: 'batch', tag: 'a box of biscuits', from: 'biscuit', to: 'aunts', after: 'flour', nights: 1, note: 'It’s the first batch, for tasting.', done: 'The sisters like them, and are writing out a better recipe to send back.' },
  { id: 'recipe', tag: 'a recipe', from: 'aunts', to: 'biscuit', after: 'batch', wait: 0.6, note: 'It’s for the bakers on Gull Island.', done: 'They’ll use it for the wedding cake.' },
  { id: 'chess1', tag: 'a postcard', from: 'far', to: 'aunts', night: 0, note: 'The keeper is playing chess by post with the sisters: “Bishop to b5, check.”', done: 'The sisters are working out their reply.' },
  { id: 'chess2', tag: 'a postcard', from: 'aunts', to: 'far', after: 'chess1', wait: 0.5, note: 'The sisters’ reply in the chess game: “Bishop to d7.”', done: 'The keeper will have a move for you by tomorrow night.' },
  { id: 'chess3', tag: 'a postcard', from: 'far', to: 'aunts', after: 'chess2', nights: 1, note: 'The keeper’s next chess move: “Bishop takes d7, check.”', done: 'The sisters are working out their reply.' },
  { id: 'chess4', tag: 'a postcard and a cake', from: 'aunts', to: 'far', after: 'chess3', wait: 0.5, note: 'The sisters’ reply in the chess game: “Queen takes d7.”', done: 'The keeper will have a move for you by tomorrow night.' },
  { id: 'chess5', tag: 'a postcard', from: 'far', to: 'aunts', after: 'chess4', nights: 1, note: 'The keeper’s next chess move: “Castles.”', done: 'The sisters say they can take the game from here. That’s the last of the postcards.' },
  { id: 'groom', tag: 'Mr Tarrant', from: 'thoughts', to: 'far', after: 'dressback', nights: 1, night: 4, live: 1, note: 'He’s getting married at Seal Rock tonight.', done: 'Mr Tarrant is ready for the wedding.' },
  { id: 'bride', tag: 'Miss Penn', from: 'nearly', to: 'far', after: 'dressback', nights: 1, night: 4, live: 1, note: 'She’s getting married at Seal Rock tonight.', done: 'Miss Penn is ready for the wedding.' },
  { id: 'cake', tag: 'the wedding cake', from: 'biscuit', to: 'far', after: 'recipe', nights: 1, also: 'dressback', night: 4, note: 'It’s for tonight’s wedding.', done: 'The cake’s in place for the wedding.' },
  { id: 'band', tag: 'the band', from: 'enough', to: 'far', after: 'dressback', nights: 1, night: 4, live: 1, note: 'They’re playing at tonight’s wedding.', done: 'The band is setting up for the wedding.' },
  { id: 'guests', tag: 'the three sisters', from: 'aunts', to: 'far', after: 'dressback', nights: 1, night: 4, live: 1, note: 'They’re guests at tonight’s wedding.', done: 'The sisters have arrived for the wedding.' },
  /* the bell */
  { id: 'bell1', tag: 'a church bell', from: 'nearly', to: 'aunts', night: 1, note: 'It came up in a net, off the Teeth. The sisters can read old writing.', done: 'It says, “Stennay, 1788. I call the living. I mourn the dead.” The sisters think that it ought to go home.' },
  { id: 'bell2', tag: 'the church bell', from: 'aunts', to: 'interim', after: 'bell1', nights: 1, note: 'It was Stennay’s, until the chapel went into the sea.', done: 'They’ve hung it on the pier. They rang it once, and they all heard something ring back, out in the cove.' },
  { id: 'bell3', tag: 'a question for Mr Quill', from: 'interim', to: 'far', after: 'bell2', nights: 1, note: 'Stennay would like to know if he can hear the bell from there.', done: 'He hears it on still nights, and he’s written down the times. Nobody on Stennay was ringing it at any of them.' },
  /* the names */
  { id: 'names1', tag: 'a box of candles', from: 'enough', to: 'thoughts', night: 1, note: 'They’re for the people whom Calder Haven has lost at sea. Father Colm lights one for each of them.', done: 'There are 41 names. He reads them out with the door open, in case they’re listening.' },
  { id: 'names2', tag: 'Father Colm', from: 'thoughts', to: 'biscuit', after: 'names1', nights: 1, live: 1, note: 'Once a winter he visits a grave on Gull Island that hasn’t got a name on it.', done: 'He’ll stay the night, and want to come home tomorrow.' },
  { id: 'names3', tag: 'Father Colm', from: 'biscuit', to: 'thoughts', after: 'names2', nights: 1, live: 1, note: 'He’s ready to go home.', done: '“Somebody had been there before me and left flowers,” he says. “There aren’t any flowers on Gull Island.”' },
  /* after the wedding */
  { id: 'cradle', tag: 'a cradle', from: 'interim', to: 'thoughts', wed: 1, night: 5, note: 'Mr Tarrant ordered it. It’s meant to be a secret.', done: 'He’s hidden it in the boat shed. Mrs Tarrant found it before you’d finished tying up.' },
  { id: 'nurse', tag: 'the district nurse', from: 'enough', to: 'thoughts', after: 'cradle', nights: 2, live: 1, rush: 1, note: 'Mrs Tarrant’s baby is coming early.', done: 'It’s a girl. You can hear her from the dock, and probably from Stennay.' },
  { id: 'gown', tag: 'a christening gown', from: 'aunts', to: 'thoughts', after: 'nurse', nights: 1, note: 'The sisters made it from what was left over of the wedding dress.', done: 'She was christened tonight, with you standing by the font. She held on to one of your fingers all the way through, and wouldn’t give it back.' }
];
const story = id => STORY.find(s => s.id === id), WEDDING = ['groom', 'bride', 'band', 'cake', 'guests'];

/* ---------- the ordinary run of things ---------- [what, from, to, alive]; null means anywhere */
const RUNS = [
  ['groceries', ['enough'], null], ['the post', ['enough'], null], ['lamp oil', ['enough', 'nearly'], ['interim', 'far', 'biscuit', 'thoughts']], ['library books', ['enough'], ['thoughts', 'aunts', 'nearly', 'far']], ['medicine', ['enough'], ['thoughts', 'interim', 'biscuit', 'aunts', 'nearly', 'far']], ['coal', ['enough'], null], ['rope', ['enough'], null],
  ['a piano tuner', ['enough', 'nearly'], ['nearly', 'aunts', 'enough'], 1], ['a photographer', ['enough', 'nearly'], ['biscuit', 'aunts', 'thoughts', 'interim', 'far'], 1], ['a census taker', ['enough'], null, 1], ['the minister', ['enough', 'nearly'], null, 1], ['two hotel guests', ['nearly'], ['far', 'biscuit', 'interim', 'aunts'], 1], ['a patient', ['biscuit', 'interim', 'thoughts', 'far'], ['enough', 'nearly'], 1],
  ['a letter', ['thoughts', 'aunts', 'far'], null], ['a parcel', null, null], ['a sofa', ['thoughts', 'nearly'], ['aunts', 'enough', 'nearly', 'interim']], ['a hat', ['thoughts', 'aunts', 'far'], null], ['a ladder', ['interim', 'enough'], ['enough', 'thoughts', 'far', 'nearly', 'biscuit']], ['timber', ['interim', 'enough'], ['biscuit', 'thoughts', 'far', 'interim']], ['rock samples', ['biscuit'], ['enough', 'aunts', 'nearly']],
  ['empty bottles', ['far', 'interim', 'biscuit'], ['enough', 'nearly']], ['sherry', ['aunts', 'nearly'], ['far', 'thoughts', 'enough', 'interim', 'aunts']], ['hotel laundry', ['nearly'], ['enough', 'aunts', 'thoughts']], ['a potted palm', ['nearly'], ['aunts', 'enough', 'thoughts']], ['the lighthouse logbook', ['far'], ['enough']], ['a jersey', ['far', 'aunts'], null], ['a mattress', ['enough', 'nearly'], ['far', 'interim', 'biscuit', 'thoughts']],
  ['a goose', ['aunts', 'biscuit', 'thoughts'], null, 1], ['a sheep', null, null, 1], ['a cat', null, null, 1], ['a parrot', ['nearly', 'enough'], null, 1], ['jam', ['aunts', 'thoughts'], null], ['a telescope', ['enough', 'far'], ['biscuit', 'thoughts', 'interim', 'nearly', 'aunts']], ['a bicycle', ['enough', 'nearly'], ['biscuit', 'interim', 'far', 'aunts']], ['a barometer', ['enough', 'far', 'interim'], null], ['fish', ['biscuit', 'thoughts', 'interim'], ['enough', 'nearly', 'aunts']], ['wool', ['aunts', 'far', 'thoughts'], null],
  ['oranges', ['enough'], null], ['newspapers', ['enough'], ['far', 'biscuit', 'interim', 'aunts', 'thoughts']], ['an accordion', ['interim', 'thoughts'], ['far', 'nearly', 'biscuit']], ['seed potatoes', ['thoughts', 'enough'], ['biscuit', 'interim', 'far']], ['blankets', ['nearly', 'aunts'], ['far', 'biscuit', 'interim']], ['a ship’s compass', ['far', 'thoughts'], ['enough', 'nearly']], ['two fishermen', ['enough', 'nearly', 'interim'], ['thoughts', 'biscuit', 'interim', 'enough'], 1]
];

/* ---------- the round itself ---------- */
const COLS = P.GW, water = (a, b) => { const p = place(a), d = P.water(b)[Math.floor(p.y * 10) * COLS + Math.floor(p.x * 10)]; return d > 1e8 ? 8 : d; };
const quarter = h => Math.ceil(h * 4 - 0.01) / 4, thing = j => j.id && story(j.id) ? story(j.id).tag : j.tag, fee = j => Math.round(5 + water(j.from, j.to) * 1.5 + (j.id ? 3 : 0)), half = j => Math.ceil(j.pay / 2);
const job = j => j.live ? `Take ${thing(j)} to ${nm(j.to)}` : `Deliver ${thing(j)} to ${nm(j.to)}`;
function start() { const T = { v: 1, at: 'enough', aboard: [], waiting: [], offers: [], done: {}, count: 0, good: 0, miles: 0, touched: 0, cash: 0, spent: 0, gear: {}, landed: [], news: [], last: [], married: 0, night: -1, seq: 1, next: '' }; dawn(T); return T; }
/* a new night, where you left off */
function dawn(T) {
  T.night++; T.hours = T.start = starts(T.night); T.legs = 0; T.tonight = { n: 0, good: 0, miles: 0, touched: 0, cash: 0 }; T.over = 0; T.next = ''; const first = T.night === 0;
  T.vis = first ? 1 : pick([1, 1, 1, 0.66, 0.66, 0.45]); T.notices = first ? [] : P.troubles('enough').slice(0, 2); T.high = 17.5 + (first ? 0.4 : roll(-3, 9)); T.k = first ? 0.9 : roll(0.7, 1.25);
  T.wx = null; T.vows = 0; T.look = first ? { cover: 0.5, aurora: 0, frost: 0.55, sea: 0.9 } : P.looks(sky(T), { a: T.vis }); T.fallen = 0;
  for (const j of [...T.aboard, ...T.waiting]) if (j.by) { j.by = 0; j.late = 1; }
  const later = T.night > 8 && (T.night - 1) % 8 === 0 ? [{ t: 'The nights got shorter, and there was a summer. Now it’s dark by half past five again.' }] : [];
  T.news = first ? [{ t: 'Choose up to four jobs, then press Set off. Each job says where to go and when to be there. Late jobs pay half.' }] : T.aboard.length ? [{ t: `Still on board from last time: ${list(T.aboard.map(thing))}.` }] : []; T.news = [...later, ...T.news]; restock(T); return T;
}

/* is this part of the story ready to be asked for? */
function ready(T, s) {
  if (T.done[s.id] || T.married && WEDDING.includes(s.id) || [...T.aboard, ...T.waiting].some(j => j.id === s.id) || T.night < (s.night || 0) || s.wed && !T.married) return false;
  if (s.also && !T.done[s.also]) return false; if (!s.after) return true; const d = T.done[s.after]; if (!d) return false;
  return s.nights ? T.night >= d[0] + s.nights : T.night > d[0] || T.hours >= d[1] + (s.wait || 0);
}
/* story jobs waiting at other harbours */
const calls = T => STORY.filter(s => s.from !== T.at && ready(T, s));

function restock(T) {
  T.offers = []; if (T.hours >= ends(T)) return; const here = T.at, all = PLACES.map(p => p.id);
  for (const s of STORY) if (s.from === here && ready(T, s)) T.offers.push(make(T, s, here, s.to));
  if (T.hours >= ends(T) - 1) return;
  const want = Math.max(WEDDING.some(w => T.offers.some(o => o.id === w)) ? 1 : 2, 4 - T.offers.length), used = new Set([...T.last, ...[...T.aboard, ...T.waiting].map(j => j.tag)]);
  for (let i = 0, n = 0; i < 200 && n < want; i++) {
    const [tag, f, t, live] = pick(RUNS), away = n === want - 1 && T.legs > 0 && Math.random() < 0.5; if (used.has(tag)) continue; const froms = f || all, from = away ? pick(froms.filter(q => q !== here).concat([''])) : here; if (!from || !away && !froms.includes(here)) continue;
    const to = pick((t || all).filter(q => q !== from && q !== here)); if (!to || T.offers.some(o => o.to === to && o.from === from)) continue;
    const j = make(T, { tag, live, rush: 1 }, from, to); if (j.by > ends(T)) continue; used.add(tag); T.offers.push(j); n++;
  }
  T.last = [...T.offers.filter(o => !o.id).map(o => o.tag), ...T.last].slice(0, 11);
}
function make(T, s, from, to) {
  const far = (from === T.at ? 0 : water(T.at, from)) + water(from, to), by = s.rush ? quarter(T.hours + 0.17 + far / 6 + (from === T.at ? 0 : 0.25) + 0.12 * T.aboard.length + roll(0.6, 1.3)) : WEDDING.includes(s.id) && T.hours < ends(T) - 1 ? ends(T) - 0.5 : 0;
  const j = { n: T.seq++, id: s.id || '', tag: s.tag, from, to, by, live: s.live ? 1 : 0 }; j.pay = fee(j) + (from === T.at ? 0 : Math.round(water(T.at, from))); return j;
}
const full = T => T.aboard.length + T.offers.filter(o => o.taken && o.from === T.at).length >= HOLD(T);

/* tying up: hand over, collect, get paid. leg.own: you found your own way here */
function land(T, at, hours, leg) {
  T.at = at; T.hours = hours + 1 / 6; T.legs++; T.next = ''; T.vis = leg.vis; T.fallen = leg.fallen || 0; for (const o of [T, T.tonight]) { o.miles += leg.miles; o.touched += leg.touched; } const news = [], earn = n => { T.cash += n; T.tonight.cash += n; };
  const mine = T.aboard.filter(j => j.to === at); T.aboard = T.aboard.filter(j => j.to !== at); T.landed = mine;
  for (const j of mine) {
    const good = !j.late && (!j.by || hours <= j.by + 0.02), n = good ? j.pay : half(j); T.count++; T.tonight.n++; if (good) { T.good++; T.tonight.good++; } earn(n);
    const s = j.id && story(j.id), after = s ? (s.then && T.night >= 4 ? s.then(T) : s.done) : ''; if (s) T.done[j.id] = [T.night, hours]; news.push({ t: `${j.live ? 'Dropped off' : 'Delivered'} ${thing(j)}${good ? j.by ? ', on time' : '' : ', late'}.`, pay: n, sub: after });
  }
  const here = T.waiting.filter(j => j.from === at); for (const j of here) { if (T.aboard.length >= HOLD(T)) { news.push({ t: `There’s no room on board for ${thing(j)}. Come back when you’ve delivered something.` }); continue; } T.waiting = T.waiting.filter(k => k !== j); T.aboard.push(j); news.push({ t: `Collected ${thing(j)}. Next: ${j.live ? 'take' : 'deliver'} to ${nm(j.to)}${j.by ? ` by ${clock(j.by)}` : ''}.` }); }
  if (leg.saved) { if (leg.saved.pay) earn(leg.saved.pay); news.push({ t: leg.saved.text, pay: leg.saved.pay, sub: leg.saved.own ? 'They paid you more because you’d found your own way.' : '' }); }
  /* finding your own way pays a little more each time you do it running */
  if (leg.faced) { earn(6); news.push({ t: 'You met the squall bow first, and everything’s dry. They’ve heard, and they’ve added something for it.', pay: 6 }); }
  { const c = window.Creels.sell(T, leg.own); if (c) { earn(c.pay); news.push(c); } }
  T.own = leg.own ? (T.own || 0) + 1 : leg.miles > 1 ? 0 : T.own || 0; if (leg.own) { const n = Math.min(10, BONUS + T.own - 1); earn(n); news.push({ t: `You found your own way here, without the autopilot.${T.own > 1 ? ` That’s ${T.own < 7 ? WORD(T.own) : T.own} times running.` : ''}`, pay: n }); }
  if (T.night && T.notices.length < 2 && Math.random() < 0.18) { const t = P.troubles('enough').find(q => !T.notices.some(o => o.id === q.id)); if (t) { T.notices = [...T.notices, t]; news.push({ t: `Warning for sailors: ${t.text}` }); } }
  if (!news.length) news.push({ t: 'You had nothing to deliver or collect here.' });
  T.news = news; T.wx = null; T.vows = at === 'far' && T.done.groom && T.done.bride && !T.married ? 1 : 0; restock(T); return news;
}
/* who the wedding's waiting for */
const missing = T => WEDDING.filter(w => !T.done[w] && (ready(T, story(w)) || [...T.aboard, ...T.offers].some(j => j.id === w))).map(w => story(w).tag);
function marry(T) {
  const got = WEDDING.filter(w => w !== 'groom' && w !== 'bride' && T.done[w]), extra = 20 + 10 * got.length; T.married = 1; T.wed = T.night; T.vows = 0; T.offers = []; T.aboard = T.aboard.filter(o => !WEDDING.includes(o.id)); T.cash += extra; T.tonight.cash += extra;
  T.news = [{ t: 'Mr Tarrant and Miss Penn are married, and you delivered everything that made it happen.' }, { t: got.length === 3 ? 'The cake, the band and the three sisters were all there.' : got.length ? `${cap(list(got.map(w => story(w).tag)))} ${got.length > 1 || got[0] === 'guests' ? 'were' : 'was'} there too.` : 'It was a small wedding.', pay: extra }, { t: 'It’s late, so everyone’s staying the night at Seal Rock.' }]; T.over = 1; T.hours = Math.max(T.hours, 24);
}
/* choose a sensible load: the jobs that pay best for the distance, in an order that gets them there on time. The ones with a story to them count for a bit more */
function choose(T) {
  const O = T.offers, n = O.length, held = [...T.aboard, ...T.waiting].map(j => ({ j, have: T.aboard.includes(j) })), far = new Map(), D = (a, b) => { const k = a + b; if (!far.has(k)) far.set(k, a === b ? 0 : water(a, b)); return far.get(k); }; let best = null;
  const run = (at, h, todo, pay, miles) => {
    if (!todo.length) { const v = pay - 1.2 * miles; if (!best || v > best.v + 1e-9) best = { v, set: run.set, first: run.path[0] || '' }; return; }
    for (const id of new Set(todo.map(q => q.have ? q.j.to : q.j.from))) {
      const d = D(at, id), t = h + d / 7, rest = []; let got = 0; for (const q of todo) if (q.have && q.j.to === id) got += (q.j.late ? half(q.j) : q.j.by && t > q.j.by ? 1 : q.j.pay) * (t > ends(T) - 0.2 ? 0.3 : 1) + (WEDDING.includes(q.j.id) ? 14 : q.j.id ? 5 : 0); else rest.push(!q.have && q.j.from === id ? { j: q.j, have: true } : q);
      run.path.push(id); run(id, t + 1 / 6, rest, pay + got, miles + d); run.path.pop();
    }
  };
  for (let m = 0; m < 1 << n; m++) { const set = O.filter((_, i) => m >> i & 1); if (T.aboard.length + set.filter(o => o.from === T.at).length > HOLD(T) || new Set([...held.map(q => q.j.to), ...set.flatMap(o => o.from === T.at ? [o.to] : [o.from, o.to])]).size > 5) continue; run.set = set; run.path = []; run(T.at, T.hours, [...held, ...set.map(j => ({ j, have: j.from === T.at }))], 0, 0); }
  if (!best) return 0; for (const o of O) o.taken = best.set.includes(o) ? 1 : 0; T.next = best.first; return best.set.length;
}
/* the next leg, as a passage the boat can sail */
function weather(T) {
  const a = T.vis, r = Math.random(), first = T.night === 0; let b = a, extra = {}, turn = '';
  const r2 = first && T.legs < 2 ? 0.3 : Math.random() < 0.2 ? roll(0.8, 1) : roll(0.12, 0.6);
  if (a > 0.8) { if (first && T.legs < 2) b = a; else if (r < 0.19) { b = 0.45; turn = 'Haze is coming down, so lights will be harder to see.'; } else if (r < 0.36) { b = 0.36; extra = { snow: 1, back: roll(1, 1.8), over: 0.35 }; turn = 'A snow shower is passing over. It’ll clear in a few miles.'; } else if (r < 0.52) { b = 0.55; extra = { rain: 1, back: roll(1.2, 2.1), over: 0.35 }; turn = 'It’s starting to rain. It’ll pass in a few miles.'; } }
  else if (a > 0.55) { b = r < 0.45 ? 1 : r < 0.65 ? 0.45 : a; turn = b > a ? 'The haze is clearing.' : 'The haze is getting thicker.'; } else if (r < 0.7) { b = 1; turn = 'The haze is clearing, so you’ll see more lights.'; }
  return { a, b, at: b === a ? 99 : roll(0.6, 2), over: 1.1, turn, r: a < 0.55 ? r2 * 0.5 : r2, ...extra };
}
function tide(T, h) { const ph = ((h - T.high) / 12.4 % 1 + 1.5) % 1 - 0.5, on = Math.abs(ph) <= 0.25, top = h - ph * 12.4 + (on ? 0 : ph > 0 ? 6.2 : -6.2); return { flow: on ? 1 : -1, k: T.k * (0.55 + 0.45 * Math.abs(Math.cos(ph * 2 * Math.PI))), top, until: top + 3.1 }; }
function leg(T) { const p = place(T.at), next = ahead(T, p); return { to: next.id, night: 'any', sky: sky(T), wx: T.wx || (T.wx = weather(T)), look: T.look, hours: T.hours, by: next.by || 0, why: 0, notices: T.notices, tide: tide(T, T.hours), x: p.x, y: p.y, miles: 0, fallen: T.fallen }; }
/* set off with whatever's been chosen */
function depart(T) { for (const o of T.offers.filter(o => o.taken)) { delete o.taken; if (o.from === T.at && T.aboard.length < HOLD(T)) T.aboard.push(o); else T.waiting.push(o); } T.offers = []; T.news = []; T.landed = []; }

/* ---------- where to next ---------- */
function business(T) {
  const m = new Map(), at = id => { if (!m.has(id)) m.set(id, { id, drop: [], get: [], call: [], by: 0 }); return m.get(id); }, soon = (o, h) => { if (h && (!o.by || h < o.by)) o.by = h; };
  for (const j of T.aboard) { const o = at(j.to); o.drop.push(j); soon(o, j.by); } for (const j of T.waiting) { const o = at(j.from); o.get.push(j); soon(o, j.by ? j.by - water(j.from, j.to) / 7 - 0.3 : 0); } for (const s of calls(T)) at(s.from).call.push(s); return [...m.values()];
}
const RANK = o => o.drop.length || o.get.length ? 0 : 1;
/* every stop, the most pressing first. T.next is one the player has picked */
function stops(T, p) { const b = business(T).filter(o => o.id !== T.at || o.drop.length); for (const o of b) { const q = place(o.id); o.d = Math.hypot(q.x - p.x, q.y - p.y); } return b.sort((x, y) => (y.id === T.next) - (x.id === T.next) || RANK(x) - RANK(y) || (x.by || 99) - (y.by || 99) || x.d - y.d); }
function ahead(T, p) { const b = stops(T, p); return b[0] || { id: PLACES.filter(q => q.id !== T.at).sort((a, c) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(c.x - p.x, c.y - p.y))[0].id, by: 0, none: 1, drop: [], get: [], call: [] }; }
/* what there is to do at a stop, in a few words */
function goal(o) {
  if (o.none) return `Go to ${nm(o.id)} for new jobs`; const n = nm(o.id), people = o.drop.some(j => j.live);
  if (o.drop.length) return `${people ? 'Take' : 'Deliver'} ${o.drop.length > 2 ? `${o.drop.length} things` : list(o.drop.map(thing))} to ${n}`; if (o.get.length) return `Collect ${o.get.length > 2 ? `${o.get.length} things` : list(o.get.map(thing))} from ${n}`; return `Go to ${n} for a job`;
}
const rings = (T, p) => { const first = ahead(T, p || place(T.at)).id; return business(T).map(o => { const p = place(o.id), n = o.drop.length || o.get.length, by = o.by && o.drop.length ? ` by ${clock(o.by)}` : ''; return { id: o.id, x: p.x, y: p.y, first: o.id === first, faint: !n, label: o.drop.length ? `Deliver${n > 1 ? ` ${n}` : ''}${by}` : o.get.length ? `Collect${n > 1 ? ` ${n}` : ''}` : 'Job here' }; }); };

/* ---------- saying it on the page ---------- */
const el = (t, c, s) => { const e = document.createElement(t); if (c) e.className = c; if (s) e.textContent = s; return e; };
const when = j => j.late ? 'late' : j.by ? `by ${clock(j.by)}` : 'no deadline';
let hooks = {};
/* the to-do list beside the chart: press a line to go there next */
function manifest(T, p) {
  const box = $('cargo'); box.hidden = !T; if (!T) return; const u = $('cargoList'); u.innerHTML = ''; const b = stops(T, p || place(T.at)); $('cargoTip').hidden = b.length < 2;
  b.forEach((o, i) => { const li = el('li', i ? '' : 'first'), q = el('button', o.drop.length || o.get.length ? '' : 'faint'); q.append(el('b', '', goal(o)), el('span', '', `${i ? '' : 'Next. '}${o.by && o.drop.length ? cap(when(o)) : o.drop.some(j => j.late) ? 'Late' : 'No deadline'}`)); q.addEventListener('click', () => { T.next = o.id; hooks.chose && hooks.chose(); }); li.append(q); u.append(li); });
  if (!b.length) u.append(el('li', 'none', 'Nothing on board. Go to any harbour for new jobs.'));
}
function quay(T) {
  const box = $('quay'), late = T.hours >= ends(T) - 1, out = T.over, wedding = T.married && T.wed === T.night && T.at === 'far' && out; $('quayHead').textContent = wedding ? 'The wedding' : `${place(T.at).name}, ${clock(T.hours)}`;
  $('quayNight').textContent = `Night ${T.night + 1}${T.night < 5 ? ' of 5' : ''}, ${title(T)}. £${T.cash} earned so far${T.spent ? `, £${T.cash - T.spent} of it unspent` : ''}. Harbours close at midnight.`;
  const n = $('quayNews'); n.innerHTML = ''; for (const s of T.news) { const o = typeof s === 'string' ? { t: s } : s, p = el('p', o.pay ? 'paid' : ''); p.append(el('span', '', o.t)); if (o.pay) p.append(el('b', '', `+£${o.pay}`)); if (o.sub) p.append(el('small', '', o.sub)); n.append(p); }
  const wait = T.vows ? missing(T) : []; $('quayVows').hidden = !T.vows; if (T.vows) { $('vowsText').textContent = wait.length ? `Mr Tarrant and Miss Penn are both here. You can start the wedding now, or fetch ${list(wait)} first for a bigger bonus.` : 'Everyone’s here, so the wedding can start.'; $('bVows').textContent = 'Start the wedding'; }
  const u = $('quayJobs'); u.innerHTML = ''; $('quayAsk').hidden = !T.offers.length;
  for (const j of T.offers) {
    const li = el('li'), b = el('button', 'job' + (j.id ? ' plot' : '')), away = j.from !== T.at, s = j.id && story(j.id); b.setAttribute('aria-pressed', !!j.taken);
    b.append(el('span', '', away ? `Collect ${thing(j)} from ${nm(j.from)}, then ${j.live ? 'go' : 'deliver'} to ${nm(j.to)}` : job(j)), el('small', '', `${j.by ? cap(when(j)) : 'No deadline'}. ${(away ? water(T.at, j.from) + water(j.from, j.to) : water(j.from, j.to)).toFixed(1)} miles. Pays £${j.pay}.`)); if (s) b.append(el('em', '', s.note)); b.append(el('i', '', j.taken ? 'Taken' : 'Take'));
    b.addEventListener('click', () => { if (!j.taken && !away && full(T)) { $('quayHold').textContent = `The boat only holds ${WORD(HOLD(T))} things. Give one back to make room.`; return; } j.taken = j.taken ? 0 : 1; const k = [...u.querySelectorAll('button')].indexOf(b); quay(T); u.querySelectorAll('button')[k].focus(); hooks.changed && hooks.changed(); }); li.append(b); u.append(li);
  }
  const here = T.offers.filter(o => o.taken && o.from === T.at).length, room = HOLD(T) - T.aboard.length - here; $('quayHold').textContent = out ? '' : `${T.aboard.length ? `Already on board: ${T.aboard.map(j => `${thing(j)} for ${nm(j.to)} (${when(j)})`).join(', ')}. ` : ''}${T.offers.length ? room ? `Room for ${room === HOLD(T) ? `${WORD(room)} jobs` : `${room} more`}.` : 'The boat’s full.' : ''}`;
  const wed = !T.married && WEDDING.some(id => T.done[id] || ready(T, story(id))), w = calls(T); $('quayWord').innerHTML = ''; if (!out && !(late && !T.aboard.length)) { if (wed) { const left = missing(T).filter(t => !T.aboard.some(j => thing(j) === t)); $('quayWord').append(el('b', '', 'The wedding is at Seal Rock tonight. '), left.length ? `Still to collect: ${list(left)}.` : 'Everyone’s on board or already there.'); } else if (w.length) $('quayWord').append(el('b', '', 'Jobs waiting elsewhere: '), w.map(s => `${s.tag} at ${nm(s.from)}`).join(', ') + '.'); }
  $('quayWeather').textContent = out ? '' : late && !T.offers.length ? 'There are no more jobs tonight.' : hooks.outlook ? hooks.outlook(T) : '';
  shop(T, out); $('bCast').hidden = $('bCastAuto').hidden = !!out; $('bPick').hidden = !!out || T.offers.length < 2; $('bCast').className = late && !T.aboard.length ? '' : 'solid'; $('bTurn').className = late && !T.aboard.length || out ? 'solid' : ''; $('bTurn').textContent = 'Finish for tonight'; $('bWas').hidden = !(hooks.tracked && hooks.tracked()) || !!out; box.dataset.page = 'quay';
}
/* what your pay can buy, at the three bigger harbours */
const GEAR = [['creels', 'Three creels', 25, 'Drop them among the rocks, and come back for what’s in them.'], ['spot', 'Searchlight', 35, 'It lights up the water as you come into harbour.'], ['engine', 'Bigger engine', 60, 'Full speed goes up from 8 knots to 10.'], ['hold', 'More deck space', 45, 'You can carry six jobs at a time instead of four.'], ['aerial', 'Better aerial', 20, 'The radio gets much less static.'], ['bulbs', 'String of lights', 12, 'They’re coloured bulbs, hung along the rails.'], ['tables', 'Tide tables', 30, 'Plot course allows for most of the tide.'], ['tow', 'Towing gear', 25, 'You can tow at full speed, and it pays £10 more.'], ['horn', 'Ship’s horn', 15, 'Press Horn, or H, to sound it. Other ships will answer.'], ['cat', 'Ship’s cat', 8, 'She sits by the window and watches.']];
/* what to do with the money once the boat has everything: Port Merrin is saving up for a lifeboat */
const FUND = 8, SHARE = 100, funded = T => !!T && (T.fund || 0) >= FUND;
const PAINT = [['Blue-black', [.05, .11, .15]], ['Red', [.30, .035, .03]], ['Green', [.03, .15, .08]], ['Blue', [.05, .13, .34]], ['White', [.55, .55, .52]], ['Yellow', [.50, .33, .05]]], SHOPS = ['enough', 'nearly', 'thoughts'];
function shop(T, out) {
  const box = $('shop'), left = T.cash - T.spent, had = document.activeElement && document.activeElement.dataset.buy; box.hidden = !!out || !SHOPS.includes(T.at) || (!T.cash && !T.count); if (box.hidden) return; $('shopHead').textContent = `Improve your boat (you have £${left})`; const u = $('shopList'); u.innerHTML = '';
  const buy = (n, f) => { if (T.cash - T.spent < n) return; T.spent += n; f(); quay(T); hooks.changed && hooks.changed(); hooks.fitted && hooks.fitted(); };
  for (const [id, name, n, what] of GEAR) { const li = el('li'), b = el('button', 'fit'), got = T.gear[id]; b.dataset.buy = id; b.append(el('span', '', name), el('i', '', got ? 'Fitted' : `£${n}`), el('small', '', what)); if (id === 'cat' && got) b.children[1].textContent = 'Aboard'; b.disabled = !!got || left < n; b.addEventListener('click', () => buy(n, () => { T.gear[id] = 1; })); li.append(b); u.append(li); }
  if (T.at === 'enough') {
    const li = el('li'), b = el('button', 'fit'), n = T.fund || 0; b.dataset.buy = 'fund'; b.append(el('span', '', 'Lifeboat fund'), el('i', '', funded(T) ? 'Paid for' : `£${SHARE}`), el('small', '', funded(T) ? 'She’s moored by the quay, and there’s always somebody awake in the boathouse.' : `Port Merrin hasn’t had a lifeboat since the last one didn’t come back. ${n ? `You’ve given ${n} of the ${FUND} shares.` : `There are ${FUND} shares to pay for.`}`)); b.disabled = funded(T) || left < SHARE;
    b.addEventListener('click', () => buy(SHARE, () => { T.fund = n + 1; if (funded(T)) T.news = [{ t: 'Port Merrin has a lifeboat. They rowed her round from the slip tonight with every lamp lit.' }, { t: 'They’ve painted a line from a psalm along the inside, where only the crew will see it: “He brought them out of their distresses.”' }, ...T.news]; })); li.append(b); u.append(li);
  }
  const p = $('paints'); p.innerHTML = ''; p.append(el('span', '', 'Repaint the hull, £10')); PAINT.forEach(([name], i) => { const b = el('button'), now = (T.gear.paint || PAINT[0][0]) === name; b.dataset.buy = name; b.title = name; b.setAttribute('aria-label', name); b.setAttribute('aria-pressed', now); b.style.setProperty('--c', swatch(i)); b.disabled = !now && left < 10; b.addEventListener('click', () => now || buy(10, () => { T.gear.paint = name; })); p.append(b); });
  if (had) { const b = box.querySelector(`[data-buy="${had}"]`); b && !b.disabled ? b.focus({ preventScroll: true }) : $('shopHead').focus({ preventScroll: true }); }
}
const swatch = i => `rgb(${PAINT[i][1].map(v => Math.round(255 * Math.pow(v * 1.5, 1 / 2.2))).join()})`;
const paint = T => { const p = T && T.gear && T.gear.paint && PAINT.find(q => q[0] === T.gear.paint); return p ? p[1] : null; };
/* last thing at night */
function dusk(T) {
  const t = T.tonight, n = $('quayNews'); $('quay').dataset.page = 'dusk'; $('quayHead').textContent = `Night ${T.night + 1} finished`; $('quayNight').textContent = `£${T.cash} earned so far.`; n.innerHTML = ''; const say = s => n.append(el('p', '', s));
  say(t.n ? `Tonight you earned £${t.cash} and made ${count(t.n, 'delivery', 'deliveries')}, ${t.good === t.n ? (t.n === 1 ? 'on time' : 'all on time') : t.n === 1 ? 'late' : `${t.good} of them on time`}. You sailed ${t.miles.toFixed(1)} miles.` : `You didn’t deliver anything tonight. You sailed ${t.miles.toFixed(1)} miles.`); if (t.touched) say(`You ran aground ${t.touched === 1 ? 'once' : `${t.touched} times`}.`); if (T.aboard.length) say(`Still on board: ${list(T.aboard.map(thing))}. You can deliver ${T.aboard.length > 1 ? 'them' : 'it'} next time${T.aboard.some(j => j.by) ? ', but it’ll count as late' : ''}.`);
  if (T.night === 4) say(`That’s all five nights: £${T.cash}, from ${count(T.count, 'delivery', 'deliveries')}, ${T.good} of them on time. ${T.married ? 'You can keep going for as long as you like.' : 'There’s still a wedding to come if you keep going.'}`);
  $('shop').hidden = true; $('quayVows').hidden = $('quayAsk').hidden = $('bCast').hidden = $('bCastAuto').hidden = $('bPick').hidden = $('bWas').hidden = true; $('quayJobs').innerHTML = $('quayHold').textContent = $('quayWord').textContent = $('quayWeather').textContent = ''; $('bTurn').hidden = false; $('bTurn').className = 'solid'; $('bTurn').textContent = `Start night ${T.night + 2}`;
}
const where = T => `Night ${T.night + 1}${T.night < 5 ? ' of 5' : ''}, ${clock(T.hours)}. You’re at ${nm(T.at)}, and you’ve earned £${T.cash}.`;
const KEY = 'enough.round', save = T => { try { localStorage.setItem(KEY, JSON.stringify(T)); } catch (e) {} };
/* rounds saved before jobs paid money still open */
function load() { try { const T = JSON.parse(localStorage.getItem(KEY)); if (!T || T.v !== 1 || !place(T.at)) return null; for (const j of [...T.aboard, ...T.waiting, ...T.offers]) if (!j.pay) j.pay = fee(j); if (T.cash === undefined) { T.cash = T.count * 10; T.tonight.cash = T.tonight.n * 10; T.news = [{ t: 'Jobs now pay money. You’ve been credited £10 for each delivery you’d already made.' }]; } T.next = T.next || ''; T.gear = T.gear || {}; T.spent = T.spent || 0; T.landed = T.landed || []; return T; } catch (e) { return null; } }

window.Round = { FUND, funded, choose, dated, GEAR, PAINT, swatch, paint, HOLD, start, dawn, land, leg, depart, marry, missing, business, stops, ahead, goal, rings, calls, ready, restock, manifest, quay, dusk, where, title, save, load, nm, water, job, STORY, RUNS, wire: h => { hooks = h; }, forget: () => { try { localStorage.removeItem(KEY); } catch (e) {} } };
})();
