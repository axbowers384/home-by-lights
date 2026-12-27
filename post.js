/* post.js: carrying the post, when you're exploring. There's always one letter aboard, so there's always somewhere to go: whoever you take it to gives you the next one.
   Bring a letter in yourself, without the autopilot, and they'll read it out to you. Otherwise they thank you, and read it when you've gone.
   to: whose dock it's for (or 'sea'). who: the name on it. q: how you hand it over, never the same twice. says: what's in it. own: what they say when they've read it to you. led: what they say if the autopilot brought you.
   ask and on: what you can say next, and what they answer when they give you the next letter.
   How far you've got is kept in the browser under its own name, enough.post, and nothing else knows about it. Don't change the short ids. */
(function () {
'use strict';
const { dist } = window.World, SEA = [6.45, 3.32];      // the edge of Middle Bank, with plenty of water under you
const LETTERS = [
  { id: 'office', to: 'thoughts', who: 'Ivy Kell', from: 'the harbour office', q: 'I’ve a letter for you, from the harbour office.',
    says: 'Dear Madam. We have looked for the form that lets a person ring a bell for a village that isn’t there. We haven’t got one. Nor can we find the one that stops you.',
    own: ['Well. That’s the nicest thing they’ve ever sent anybody.'], led: ['Oh. It’s come, then. I’ll read it when I’ve sat down. Thank you for bringing it.'],
    ask: 'What did you want to ring for?', on: ['It’s a hundred years this winter since the sea took Middle Bank. Nobody’s ever rung for it. Everybody meant to, and then there was a war, and then there was another one.', 'I can’t do it by myself. So I’m writing to anybody who’s got something that makes a noise. This one’s for Bet Marrack, on Gull Island. Don’t tell her I said please.'] },
  { id: 'trays', to: 'biscuit', who: 'Bet Marrack', from: 'Ivy Kell', q: 'This is for you. It’s from Ivy Kell.',
    says: 'Dear Bet. You’ve got forty baking trays, and I’ve only got a saucepan. I’m asking you to bang them for Middle Bank, on the night that a boat goes out there and stops its engine. I don’t mind any more about the coat. Ivy.',
    own: ['She doesn’t mind about the coat. She’s got a nerve.', 'It’s forty-two trays.'], led: ['From Ivy? Is it about the coat? I’ll read it with the oven door shut.'],
    ask: 'Will you do what she’s asking?', on: ['Bang some trays? Of course I will. My great-aunt came off that island with a cat in a bread crock. The cat was called Sunday.', 'Now take this to the Thripps. They’ve got a dinner gong, and nobody’s been to dinner since the old king died.'] },
  { id: 'gong', to: 'aunts', who: 'the Miss Thripps', from: 'Bet Marrack', q: 'Bet Marrack’s sent you a letter, Miss Thripp.',
    says: 'Miss Thripps, all of you. You’ve got a gong, and we want it. Not to keep. Bang it out of the window when you see a lamp stop over Middle Bank. The flour on this is because I’m busy. B. Marrack.',
    own: ['We’ve never been asked for the gong before. My sisters will say that it’s vulgar.', 'I’ll tell them after I’ve done it.'], led: ['How kind. My sisters like to be there when one’s opened. I’ll take it in with me when I go.'],
    ask: 'Do you know what happened at Middle Bank?', on: ['Only what our grandmother told us. When they’d all rowed across, they counted, and they were one short. It was the man who rang the bell. He’d gone back up, so that the boats would know which way to row, and which way not to. They could hear him for some time.', 'I’ve written to Mr Quill about it. He likes a thing to be exact. There’s a chess move on the back.'] },
  { id: 'flash', to: 'far', who: 'Mr Quill', from: 'Miss Thripp', q: 'Miss Thripp’s written to you, and there’s a chess move on the back.',
    says: 'Dear Mr Quill. We are ringing for Middle Bank. You have no bell, so we wondered about the light. Perhaps it could stop for once, and then start again. We do know what we’re asking. A.T. Rook takes rook.',
    own: ['Rook takes rook. I didn’t see that at all.', 'And she wants me to put out the light. I’ve never put it out in my life. I’d like to sit down, and there’s nowhere to do it.'], led: ['Thank you. I’ll enter it, and then I’ll read it. That’s the proper order.'],
    ask: 'Could you put the light out, if you had to?', on: ['For the length of one flash. Nobody would know, except for every ship within twelve miles.', 'I’ve looked up the night in the old book. “Bell heard from the Bank, from eleven until ten past two.” And under that, the keeper’s left a line empty. One doesn’t leave lines empty.', 'Would you take this to Tam Rowe, on Stennay? It only tells him when to sing.'] },
  { id: 'psalm', to: 'interim', who: 'Tam Rowe', from: 'Mr Quill', q: 'Mr Quill’s written to you. He says that you’re wanted, to sing.',
    says: 'Dear Mr Rowe. When my light misses a flash, please begin. Something slow would be best. I have timed this letter at eleven seconds, read aloud. J. Quill.',
    own: ['Somebody’s asked me. On paper. Did you hear it? It says “please”.'], led: ['For me? I don’t get many. I’ll save it, and read it somewhere with a bit of an echo.'],
    ask: 'What are you going to sing?', on: ['Low. I’ll sing low. It’s what you’d want, if you were down there.', 'My cousin won’t sail over the Bank. He says that when it’s flat you feel looked at. It isn’t by anything bad. It’s like walking up the middle of a church in your boots, when you thought that it was empty.', 'This one’s for Ted Pascoe. He’s got the bell on the desk at the hotel.'] },
  { id: 'desk', to: 'nearly', who: 'Ted Pascoe', from: 'Tam Rowe', q: 'There’s a letter for the porter. It’s from Tam Rowe.',
    says: 'Dear Ted. You know the little bell that people hit when you’re not there? Hit it. Tam.',
    own: ['That’s the best letter I’ve ever had. There’s hardly anything in it.'], led: ['Is it for me? Nothing’s ever for me. I’ll have it on my break.'],
    ask: 'Will anybody hear a bell that small?', on: ['They can hear it in the kitchen, if the door’s open. I’ll hit it, though. I’ll open the front door first.', 'Would you take this on to Port Merrin? It’s for my brother. It isn’t about the other thing. It’s only that he’s got the harbour bell, and it’s the biggest there is. I’ve checked the spelling.'] },
  { id: 'brother', to: 'enough', who: 'Ned Pascoe', from: 'Ted Pascoe', q: 'I’ve one for you, Ned, and it’s come from Dunlin Bay.',
    says: 'Dear Ned. Please ring the harbour bell for Middle Bank, when you see the lamp. I’ll be ringing mine. So if you listen, after yours, that’s me. Your brother, Edward Pascoe (Ted).',
    own: ['He’s put his surname. In case I got him mixed up with another one.', 'I’ll listen, then.'], led: ['Dunlin Bay? Put it down there. No. Give it here. I’ll see to it by and by.'],
    ask: 'Can you hear a hotel bell from here?', on: ['It’s four miles off, and it’s the size of an egg. But nobody needs to tell him that.', 'There’s one to go to Farrow. I’ve only told them what we’re doing. I haven’t asked them for anything. You don’t have to ask Farrow. You just let them know, and they’re already up.'] },
  { id: 'farrow', to: 'farrow', who: 'the whole town', from: 'Ned Pascoe', q: 'Ned Pascoe’s written to the whole town.',
    says: 'To Farrow. We’re ringing for Middle Bank, on the first night that there’s a lamp over it. You won’t hear it from there. I only thought that you’d want to be told. N. Pascoe.',
    own: ['Won’t hear it? Gran will have something to say about that. Her mother heard it the first time.'], led: ['I’ll read it to them tonight, after the psalm. They’ll want to hear it twice.'],
    ask: 'How could you hear a bell from there?', on: ['It came round Merrin Point in the middle of the night. They were all awake, because of the wind. It was one bell, going steadily. So they stood on the shore and hit pans, so that he’d know it had got somewhere. And then they heard him stop.', 'We’ll put the lamps out, in every window, and light them again. Will you go across to Sister Maud with this? She’s got the book with his name in it.'] },
  { id: 'name', to: 'kirk', who: 'Sister Maud', from: 'Una Mair', q: 'Una Mair sent me across with this, Sister.',
    says: 'Dear Sister Maud. Gran says that you’ve got his name. We’d like to know what it was, before we put the lamps out for him. We’ve only ever called him the ringer. Una.',
    own: ['So they’ve never known it. And they’ve put him in the psalm every night for a hundred years. “And him that rang.” I thought that somebody had got the words wrong.'], led: ['Leave it on the book, there. I’ll see to it between the hours.'],
    ask: 'What was his name?', on: ['Daniel Hale. He was twenty-six. His wife was in the second boat, and she’d their daughter on her lap. That little girl was Ivy Kell’s gran.', 'Ivy doesn’t know. Everybody’s thought for years that somebody else ought to be the one to say so. We’ve all been so careful.', 'Take her this. Go in slowly, so that she hears you coming.'] },
  { id: 'daniel', to: 'thoughts', who: 'Ivy Kell', from: 'Sister Maud', q: 'This is from Kirk Holm. You might want to sit down for it.',
    says: 'My dear Ivy. The man who rang the bell was Daniel Hale, and he was your great-grandfather. It’s in the chapel register, in brown ink. They haven’t written “Drowned” beside it. They’ve written “Rang”. I’ve always thought that was right. Maud.',
    own: ['She told me that you could hear it. She told me every winter. She never once said that it was her dad.'], led: ['From the sister? I’ll go in for this one. Don’t go. Stay there until I’ve read it.'],
    ask: 'What would you like to do?', on: ['I’ve written to him. It isn’t long. I don’t suppose that it’s the sort of thing you can do. But they couldn’t find the form that stops me.', 'Will you take it? It’s where the chart says Middle Bank. Stop the engine, and put it over the side, and then stay there for a bit. They’re all watching for your lamp.'] },
  { id: 'bank', to: 'sea', who: 'Daniel Hale', from: 'Ivy Kell', says: 'Dear Daniel. They all got across. Every one of them. I thought that somebody ought to say. Ivy.' }
];
const LAST = LETTERS.length, KEY = 'enough.post'; let book = { n: 0, read: [] };
try { const b = JSON.parse(localStorage.getItem(KEY)); if (b && Number.isInteger(b.n)) book = { n: Math.max(0, Math.min(LAST, b.n)), read: Array.isArray(b.read) ? LETTERS.map(l => l.id).filter(id => b.read.includes(id)) : [] }; } catch (e) {}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(book)); } catch (e) {} };
const now = () => LETTERS[book.n] || null, done = () => book.n >= LAST;
/* handed over. own: you found your own way in, so you get to hear it */
function give(own) { const l = now(); if (own && !book.read.includes(l.id)) book.read.push(l.id); book.n++; save(); return l; }
/* on the dock: what you can say, if the letter's for whoever's here. Gives what they answer, and what you can say after that */
function here(id, own) { const l = now(); if (!l || l.to !== id) return null; return { q: l.q, give: () => { give(own); return { a: own ? ['It says this.', `“${l.says}”`, ...l.own] : l.led, ask: l.ask, on: l.on }; } }; }

/* ---------- the last one ---------- [seconds, what you see and hear, which bells: the place, how loud]. dark: when Seal Rock misses its flash */
const RINGS = [
  [0, 'This is the place. You stop the engine, and put the letter over the side.'], [9, 'It’s quiet. You hold the lamp up, and wait.'],
  [17, 'There. That’s Calder Haven.', ['thoughts', 0.42]], [22, '', ['thoughts', 0.4]], [26, 'And Port Merrin, very deep. And something a long way off that might be forty-two baking trays.', ['enough', 0.5], ['biscuit', 0.2]], [30, '', ['thoughts', 0.34], ['biscuit', 0.2]], [33, '', ['enough', 0.5], ['aunts', 0.36]],
  [37, 'Seal Rock’s missed a flash. You’d never have thought that you would mind.', ['thoughts', 0.4]], [42, '', ['enough', 0.46], ['aunts', 0.34]], [46, 'Somebody’s singing, on Stennay. And in between, when everything else stops for breath, there’s a very small bell.', ['nearly', 0.12]], [50, '', ['enough', 0.5], ['nearly', 0.12]], [54, '', ['thoughts', 0.4], ['aunts', 0.34]],
  [58, 'Kirk Holm’s the last to start. She’s been listening to the others.', ['kirk', 0.3]], [62, '', ['kirk', 0.3], ['enough', 0.48]], [66, '', ['thoughts', 0.38], ['kirk', 0.28]],
  [71, 'They’ve stopped. They’ve all stopped at once, and nobody told them to.'], [83, 'There’s one more.', ['', 0.55]], [90, 'It isn’t from any of the harbours. It’s from right underneath you.', ['', 0.4]], [99, 'Nobody rings after that. You find you’ve taken your hat off.'], [109, '']
];
const DARK = [35, 44];
/* once a frame. free: nothing else is going on. Gives what to say, and which bells to ring; begin and end once each */
function watch(G, dt, free) {
  if (G.ringing) { const r = G.ringing; r.t += dt; const s = RINGS[r.n]; if (!s || r.t < s[0]) return null; r.n++; if (r.n === RINGS.length) { G.ringing = null; return { end: { name: 'Middle Bank', text: r.own ? `You put Ivy’s letter over the side. She’d let you read it. “${LETTERS[LAST - 1].says}”` : 'You put Ivy’s letter over the side. It was sealed, and you didn’t ask.' } }; } return { say: s[1], bells: s.slice(2), begin: r.n === 1 }; }
  const l = now(); if (!l || l.to !== 'sea' || !free || dist(G.x, G.y, ...SEA) > 0.09) return null; const own = !G.led; give(own); G.ringing = { t: 0, n: 0, own }; return watch(G, 0, free);
}
const dark = G => !!G.ringing && G.ringing.t > DARK[0] && G.ringing.t < DARK[1];
window.Post = { LETTERS, SEA, TOTAL: LAST, now, done, here, watch, dark, again: () => { book.n = 0; save(); }, count: () => book.n, get book() { return book; } };
})();
