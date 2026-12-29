/* settings.js: what you've chosen under Settings, and keeping a copy of everything the game remembers.
   window.Prefs.v holds the choices. Everything here is saved under one name, enough.prefs, so the rest of the game's saves know nothing about it. */
(function () {
'use strict';
const KEY = 'enough.prefs', $ = id => document.getElementById(id);
/* all, sea, boat: how loud, 0 to 100, where 70 is how it was made. look: how fast the view turns. bright: the picture, 0 to 2. still: no swaying or drifting. settle: the view centres on a light.
   odd: strange things. help: people in trouble. pages: the pilot book. squalls: sudden bad weather. speak: the dock people's lines read aloud. mini: the small map. words: size of the writing, 0 to 2.
   hull: your boat's colour, a place in Round.PAINT (in Deliveries you pay for paint, so it has its own). name: what she's called, or '' */
const USUAL = { all: 70, sea: 70, boat: 70, look: 1, bright: 0, still: 0, settle: 1, odd: 1, help: 1, pages: 1, squalls: 1, speak: 1, mini: 1, words: 0, hull: 0 }, LOOK = [0.6, 1, 1.6], BRIGHT = ['', 'brightness(1.3)', 'brightness(1.65)'], WORDS = ['', 'big', 'bigger'];
const tidy = s => String(s).replace(/[^\p{L}\p{N} ’'&.-]/gu, '').replace(/'/g, '’').replace(/\s+/g, ' ').trim().slice(0, 24);
const v = { ...USUAL, name: '' }; try { const b = JSON.parse(localStorage.getItem(KEY)); if (b && typeof b === 'object') for (const k in USUAL) if (Number.isFinite(b[k])) v[k] = b[k]; if (b && typeof b.name === 'string') v.name = tidy(b.name); } catch (e) {}
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches, still = () => reduced || !!v.still;
const loud = k => (v[k] / 70) ** 2;
function apply() { window.Sound.level(loud('all'), loud('sea'), loud('boat')); $('sea').style.filter = BRIGHT[v.bright] || ''; document.body.classList.toggle('still', still()); for (const c of WORDS) if (c) document.body.classList.toggle(c, WORDS[v.words] === c); }
function set(k, n) { v[k] = n; try { localStorage.setItem(KEY, JSON.stringify(v)); } catch (e) {} if (k === 'speak') window.Voice.stop(); apply(); show(); }

/* ---------- a copy of the game ---------- everything it keeps in the browser is under a name that starts with "enough." */
const MARK = 'Home by the Lights', names = () => Object.keys(localStorage).filter(k => k.startsWith('enough.'));
const pack = () => JSON.stringify({ game: MARK, saved: new Date().toISOString(), kept: Object.fromEntries(names().map(k => [k, localStorage.getItem(k)])) }, null, 1);
/* reads a copy, or gives null if it isn't one */
function unpack(text) { try { const o = JSON.parse(text); if (o.game !== MARK || !o.kept || typeof o.kept !== 'object') return null; const list = Object.entries(o.kept).filter(([k, s]) => /^enough\.\w+$/.test(k) && typeof s === 'string'); return list.length ? { list, saved: new Date(o.saved) } : null; } catch (e) { return null; } }
function putBack(copy) { const was = names().map(k => [k, localStorage.getItem(k)]), fill = list => { for (const k of names()) localStorage.removeItem(k); for (const [k, s] of list) localStorage.setItem(k, s); }; try { fill(copy.list); } catch (e) { fill(was); return false; } return true; }
function download() { const a = document.createElement('a'), u = URL.createObjectURL(new Blob([pack()], { type: 'application/json' })), d = new Date(), p = n => String(n).padStart(2, '0'); a.href = u; a.download = `home-by-the-lights-${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(u), 5000); tell('Saved. Look for it with your downloads.'); }

/* ---------- the panel ---------- */
const tell = s => { $('keptSay').textContent = s; };
let ready = null, sure = '';          // a copy waiting for you to say yes; what you've been asked to press twice
function ask(id, text) { if (sure === id) return true; calmDown(); sure = id; $(id).dataset.was = $(id).textContent; $(id).textContent = text; return false; }
function calmDown() { if (sure) $(sure).textContent = $(sure).dataset.was; sure = ''; }
function show() {
  for (const k of ['all', 'sea', 'boat']) $('s-' + k).value = v[k];
  for (const b of document.querySelectorAll('#settings [data-set]')) b.setAttribute('aria-pressed', String(+b.dataset.to === v[b.dataset.set]));
  for (const b of $('hulls').children) b.setAttribute('aria-pressed', String(+b.dataset.to === v.hull));
  if (document.activeElement !== $('s-name')) $('s-name').value = v.name;
  $('roomNote').hidden = matchMedia('(min-width: 861px) and (min-height: 560px), (pointer: coarse)').matches; $('stillNote').hidden = !reduced;
}
function open() { calmDown(); ready = null; tell(''); $('bPutBack').hidden = true; show(); if ($('help').open) $('help').close(); $('settings').showModal(); $('settings').scrollTop = 0; }
for (const k of ['all', 'sea', 'boat']) $('s-' + k).addEventListener('input', e => set(k, +e.target.value));
for (const b of document.querySelectorAll('#settings [data-set]')) b.addEventListener('click', () => set(b.dataset.set, +b.dataset.to));
window.Round.PAINT.forEach(([name], i) => { const b = document.createElement('button'); b.dataset.to = i; b.title = name; b.setAttribute('aria-label', name); b.style.setProperty('--c', window.Round.swatch(i)); b.addEventListener('click', () => set('hull', i)); $('hulls').append(b); });
$('s-name').addEventListener('input', e => set('name', tidy(e.target.value))); $('s-name').addEventListener('change', e => { e.target.value = v.name; });
for (const id of ['bSettings', 'bSettings2']) $(id).addEventListener('click', open);
$('bSetShut').addEventListener('click', () => $('settings').close()); $('bUsual').addEventListener('click', () => { for (const k in USUAL) v[k] = USUAL[k]; set('all', USUAL.all); });
$('bKeep').addEventListener('click', () => { calmDown(); download(); });
$('bFetch').addEventListener('click', () => { calmDown(); $('keptFile').value = ''; $('keptFile').click(); });
$('keptFile').addEventListener('change', async e => {
  const f = e.target.files[0]; if (!f) return; ready = f.size < 4e6 ? unpack(await f.text()) : null; $('bPutBack').hidden = !ready;
  tell(ready ? `That copy was saved ${isNaN(ready.saved) ? 'some time ago' : 'on ' + ready.saved.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) + ' at ' + ready.saved.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}. Using it replaces what you have now.` : 'That file isn’t a saved copy of this game.'); if (ready) $('bPutBack').focus();
});
$('bPutBack').addEventListener('click', () => { if (!ready) return; if (putBack(ready)) location.reload(); else tell('There wasn’t room to put it back, so nothing has changed.'); });
$('bWipe').addEventListener('click', () => { if (!ask('bWipe', 'Press again to erase it all')) return tell('This erases your Deliveries game, story, stars, logbook and settings. Save a copy first if you might want them.'); for (const k of names()) localStorage.removeItem(k); location.reload(); });

window.Prefs = { v, set, still, hull: () => v.hull > 0 && window.Round.PAINT[v.hull] ? window.Round.PAINT[v.hull][1] : null, look: () => LOOK[v.look] || 1, pack, unpack, putBack, open };
apply();
})();
