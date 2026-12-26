/* talk.js: the seven people who meet you on the docks, when you're exploring, and everything they say.
   A person has a greeting and a list of things you can ask. Each thing is {id, q, a}: what you say, and what they answer (a list is several paragraphs).
   if: only offered when this is true. then: what you can say straight after. hear: something it puts in your logbook. once: not offered again.
   What you've already said is kept in the logbook (Finds) as 'person.id', so don't change the short ids. */
(function () {
'use strict';
const Finds = window.Finds;
const said = k => !!Finds.book.said[k], got = id => Finds.got(id);

/* ---------- news ---------- things to find, as somebody on a dock would put it */
const NEWS = {
  whales: 'There are whales about. You can hear them at night, blowing, somewhere between Calder Head and the Anvil.',
  sofa: 'There’s a small light drifting about in the South Channel, and something honking at it. Make of that what you like.',
  seals: 'You can hear singing off the west end of Stennay. Nobody lives at the west end of Stennay.',
  light: 'There’s a light in the south-east some nights, out past Merrin Point. It isn’t in the list, and nobody knows who keeps it.',
  gleam: 'Somebody rowed home from east of Stennay last week and says the water lit up at every stroke.',
  radio: 'Try your radio. There’s something very faint between the carols and the beacon, and it sounds like tapping.'
};
const ORDER = ['whales', 'sofa', 'seals', 'light', 'gleam', 'radio'];
const fresh = id => id === 'radio' ? !got('steeple') && Finds.book.heard.steeple === undefined : !got(id) && Finds.book.heard[id] === undefined;
/* what this person would tell you next: what they know best first, then whatever's going round. The tapping only comes round again when there's nothing else, and never twice from the same person */
const news = id => { const p = PEOPLE[id], all = [...p.knows, ...ORDER].filter(k => fresh(k) && !(p.not || []).includes(k) && !(k === 'radio' && said(id + '.radio'))); return all.find(k => k !== 'radio' || !said('news.radio')) || all[0] || ''; };

/* ---------- the people ---------- seen: what you'd call them before you've met. knows: the news they'd tell first; not: news that's theirs to explain another way. lead: how they start a piece of news. again: how they greet you after the first time */
const PEOPLE = {
  enough: {
    name: 'Ned Pascoe', seen: 'the man on the dock', job: 'He takes the ropes at Port Merrin.', knows: ['gleam', 'whales'],
    hello: 'Evening. You’re very late or very early. I’ve stopped asking which. Ned Pascoe. I take the ropes.',
    again: ['You again. Rope, please.', 'Back already? The sea’s still there, then.', 'Evening. Mind the third plank. I keep meaning to.'],
    lead: 'I only know what comes in on the boats.', none: 'Nothing tonight. You’re the only boat that’s come in.', bye: 'Mind how you go. I’ll be here. I’m always here.',
    asks: [
      { id: 'float', if: () => got('float'), once: 1, q: 'I found a bottle tied to a net float.', a: ['So somebody does read them. That one’s mine. I put one out whenever I think of it.', 'My great-grandfather was mate of the Constance. Nobody’s looked for her since, and I get seasick.'], then: [
        { id: 'sick', q: 'You work on a dock and you get seasick?', a: 'That’s why it’s a dock.' }] },
      { id: 'wreck', if: () => got('wreck'), once: 1, q: 'I found the Constance.', a: 'You never. Is the mast still up?', then: [
        { id: 'mast', q: 'There’s a stump of it left.', a: ['Then it was true. He always said he held on to that mast until morning.', 'We used to do him at Christmas, holding on to the hatstand. He laughed as well. He never once said, “But I did, though.”'] }] },
      { id: 'why', q: 'Why are you out so late?', a: 'Somebody has to take the ropes. That’s what I tell my wife. The truth is that she snores, and the harbour doesn’t.' },
      { id: 'twin', q: 'Have you always lived here?', a: 'Always. My brother Ted went to Dunlin Bay. We haven’t spoken for nine years.', then: [
        { id: 'row', q: 'What happened?', a: 'He told somebody he was the better-looking one. We’re twins.' },
        { id: 'ladder', q: 'Shall I tell him anything from you?', a: 'You can tell him he’s still got my ladder.' }] },
      { id: 'reply', if: () => said('nearly.ladder'), once: 1, q: 'Ted says the ladder’s safe, and it’s your turn to visit.', a: 'He said that? My turn?', then: [
        { id: 'go', q: 'Those were his words.', a: ['Well. It was never really about the ladder.', 'I’ll need to go when it’s flat calm. And I’ll need a bucket. But I’ll go.'] }] }
    ]
  },
  thoughts: {
    name: 'Ivy Kell', seen: 'the woman on the dock', job: 'She looks after the harbour at Calder Haven.', knows: ['whales', 'radio'],
    hello: 'Shh. Sorry. Hello. I’m Ivy. I was listening, but it’s only you.',
    again: ['Hello again. No, nothing yet.', 'It’s you. I heard your engine a mile off, and I’d rather not have.', 'Hello, love. Quiet tonight.'],
    lead: 'You hear all sorts, if you stand still.', none: 'Not a thing. It’s been lovely.', bye: 'Go on, then. Quietly.',
    asks: [
      { id: 'bell', if: () => got('steeple') && said('thoughts.gran'), once: 1, q: 'I found the steeple on Middle Bank.', a: 'Is the bell still in it?', then: [
        { id: 'rings', q: 'Yes. The swell rings it.', a: ['Then it does ring. It’s me that’s been standing in the wrong place.', 'Will you do something for me? Next time you go by, stop the engine for a minute. She’d have liked somebody to stop.'] }] },
      { id: 'whales', if: () => got('whales'), once: 1, q: 'I found the whales.', a: 'How many did you see?', then: [
        { id: 'three', q: 'Three.', a: 'There were two last winter. Oh, that’s good. That’s very good.' }] },
      { id: 'why', q: 'What were you listening for?', a: 'A bell. It’s silly. My gran was born on Middle Bank.', then: [
        { id: 'gran', q: 'I thought Middle Bank was under water.', a: ['It is now. There was a village, with a church. One winter the sea came over it, and they rowed away with the chairs.', 'Gran said you could still hear the church bell on a quiet night. I’ve been coming out here for thirty years, and I never have.'] }] },
      { id: 'coat', q: 'That’s a good coat.', a: 'It was in the sale at Port Merrin. Bet Marrack on Gull Island bought the same one on the same day, and tells everybody I copied her.' }
    ]
  },
  interim: {
    name: 'Tam Rowe', seen: 'the man on the dock', job: 'He fishes from Stennay.', knows: ['gleam', 'sofa'], not: ['seals'],
    hello: 'La, la, laaa. Oh. How long have you been there? Tam Rowe. I was just clearing my throat.',
    again: ['Evening. I wasn’t singing.', 'Back again? Then you’ve heard me, and you still came. Good.', 'Evening. Lovely night for a baritone.'],
    lead: 'This came from my cousin, so take a bit off it.', none: 'Nothing new. I did hear a very good low C.', bye: 'Safe home. If you hear anybody joining in, that’s me.',
    asks: [
      { id: 'seals', if: () => got('seals') && said('interim.why'), once: 1, q: 'I found your choir. They’re seals.', a: 'Seals.', then: [
        { id: 'seven', q: 'Seven of them, on a ledge.', a: 'I’ve been standing out here since November, singing harmony with seals.', then: [
          { id: 'better', q: 'They sound better with you.', a: 'That’s the kindest thing anybody’s ever said about my voice, and it’s about seals.' },
          { id: 'stop', q: 'Will you stop?', a: 'I don’t think so. They come in on time, and that’s more than the chapel does.' }] }] },
      { id: 'gleam', if: () => got('gleam'), once: 1, q: 'I’ve been in the water that lights up.', a: ['Isn’t it something? I told them about it at the harbour office, and they gave me a leaflet about drink.', 'I don’t drink. I just row slowly and look over the side.'] },
      { id: 'why', q: 'Were you singing?', hear: 'seals', a: ['Practising. There’s a choir, off the west end of the island. I hear them most nights. I’ve no idea who they are. Nobody lives there.', 'They’re short of a baritone, so I fill in from here.'], then: [
        { id: 'ask', q: 'Have you ever gone to look?', a: 'And say what? “I’ve been singing with you for a month without asking”? No.' }] },
      { id: 'lamp', q: 'Is it always this dark on Stennay?', a: 'We’ve asked for a bigger lamp. There’s a form. There’s always a form. I don’t mind it dark. You sing better when nobody can see your face.' }
    ]
  },
  biscuit: {
    name: 'Bet Marrack', seen: 'the woman on the dock', job: 'She bakes on Gull Island.', knows: ['sofa', 'whales'],
    hello: 'If you’re after bread, it’s not ready. If you’re after company, I’ve got eleven minutes. Bet Marrack.',
    again: ['Nine minutes this time. Go.', 'Oh, good. I was about to start talking to the gulls.', 'It’s still not ready.'],
    lead: 'Quickly, then.', none: 'Nothing. Ask me about yeast.', bye: 'That’s my bread. Off you go.',
    asks: [
      { id: 'sofa', if: () => got('sofa'), once: 1, q: 'That honking in the South Channel is a goose, on a sofa.', a: 'I told them. I said, that’s a goose. They said it was the wind. I said the wind doesn’t stop to breathe in.', then: [
        { id: 'fine', q: 'She seems to like it there.', a: 'Well, she would. It’s a seat, it’s a sea view, and nobody’s asking her for bread.' }] },
      { id: 'why', q: 'Why are you out here in the cold?', a: 'The ovens. I stand in there until I’m too hot, and then out here until I’m too cold. In between, there’s about a minute when I’m perfectly happy. That’s baking.' },
      { id: 'gulls', q: 'Are there a lot of gulls?', a: 'Four hundred or so. They get the burnt ones. They know what time it is better than I do.', then: [
        { id: 'burn', q: 'Do you burn many?', a: 'I didn’t use to. Then I got fond of a few of them.' }] },
      { id: 'coat', q: 'That’s a good coat.', a: 'Thank you. It’s the only one like it, whatever Ivy Kell at Calder Haven tells you.', then: [
        { id: 'same', if: () => said('thoughts.coat'), q: 'She says you bought them on the same day.', a: 'We did. I was in front of her in the queue. That’s what copying is.' }] }
    ]
  },
  aunts: {
    name: 'Miss Augusta Thripp', seen: 'the woman on the dock', job: 'She lives at the Sisters, with her sisters.', knows: ['gleam'], not: ['sofa', 'light'],
    hello: 'Good evening. Oh. You’re not a sofa.',
    again: ['Good evening. Still not a sofa, I see.', 'Good evening. I thought you were something else for a moment. One does.'],
    after: ['Good evening. It’s good of you to stop.', 'Good evening. I was hoping it would be you.'],
    lead: 'My sisters read me the newspaper, so I know very little. But I’m told this.', none: 'Nothing at all. It’s very restful.', bye: 'Goodnight. Do keep to the middle of the channel.',
    asks: [
      { id: 'light', if: () => got('light') && said('aunts.real'), once: 1, q: 'I’ve seen the light, where the island’s meant to be.', a: 'Tell me exactly, please. Don’t be kind about it.', then: [
        { id: 'five', q: 'Five flashes, over and over. When I got close it went out, and there was nothing there.', a: ['Five.', 'He wrote down five. It’s in his journal. We’ve never told anybody, because they’d laughed at enough already.'], then: [
          { id: 'right', q: 'So he was right.', a: ['He was wrong about the island. There isn’t one. But he said what he saw, and he went on saying it when it would have been much easier to stop.', 'I should like to go in and tell my sisters now. I think I’ll stay a minute first.'] }] }] },
      { id: 'sofa', if: () => got('sofa') && said('aunts.why'), once: 1, q: 'I’ve seen your sofa. It’s still afloat.', a: 'I knew it. It was a very well-made sofa. And Philippa?', then: [
        { id: 'goose', q: 'If Philippa’s a goose, she’s sitting on it. She doesn’t want to be rescued.', a: 'No. She wouldn’t. Well, good for her.', then: [
          { id: 'in', q: 'So you can go indoors now.', a: 'Yes. I suppose I can.' }] }] },
      { id: 'real', if: () => said('aunts.sofa'), hear: 'light', q: 'You’re still out here.', a: ['It was never only the sofa. You were good enough not to say so.', 'Commander Thripp was family. In 1851 he saw a light, out past Merrin Point, and he drew an island under it on the chart. Nobody’s found it since. They printed “E.D.” beside it. Existence doubtful. After that, people rather thought the same of him.'], then: [
        { id: 'far', q: 'Can you see that far from here?', a: 'It’s seven miles, and I can see about five. I’ve done the sum. I come out anyway.' },
        { id: 'think', q: 'Do you think he saw it?', a: 'I think he was a dull man who never made anything up in his life. That’s what makes it so interesting.' }] },
      { id: 'why', q: 'What are you doing out here by yourself?', hear: 'sofa', a: ['Waiting for a sofa. It was coming to us from Dunlin Bay in October, and it went over the side in the South Channel. My sisters say that it sank.', 'It had a lantern on it. I’d have thought somebody would notice.'], then: [
        { id: 'comes', q: 'What will you do if it turns up?', a: 'Sit down, I should think. I’ve been standing since October.' },
        { id: 'cold', q: 'Aren’t you cold?', a: 'They send out a hot-water bottle at eleven. It’s Philippa I worry about. She was sitting on it at the time.' }] },
      { id: 'lamp', if: () => said('aunts.why'), q: 'Everybody else on the docks has a lantern.', a: 'Everybody else wants to be seen. You can’t see out if you’re holding a light. I’m looking.', then: [
        { id: 'for', if: () => !said('aunts.sofa'), q: 'Looking for what?', a: 'I told you. The sofa.' }] }
    ]
  },
  nearly: {
    name: 'Ted Pascoe', seen: 'the man on the dock', job: 'He’s the porter for the hotel at Dunlin Bay.', knows: ['light', 'seals'],
    hello: 'Welcome to Dunlin Bay! Oh, you’re not a guest. Never mind, I’ve said it now. Ted Pascoe.',
    again: ['Welcome to Dunlin Bay! Oh, it’s you.', 'Evening. Any luggage? No. There never is.', 'Evening. You’ve still not booked, then.'],
    lead: 'One of the guests was saying.', none: 'All quiet. They’ve gone to bed with their brochures.', bye: 'Do come again! Sorry. It just comes out.',
    asks: [
      { id: 'sofa', if: () => said('aunts.why'), once: 1, q: 'Did you load a sofa for the Sisters?', a: 'Don’t. I said it wanted another rope. Everybody heard me say it wanted another rope.', then: [
        { id: 'goose', q: 'There was a goose on it.', a: 'There was a what? Nobody told me. That explains a great deal about how it left.' }] },
      { id: 'ladder', if: () => said('enough.ladder'), once: 1, q: 'Ned says you’ve still got his ladder.', a: ['Does he? It’s in the shed. I oil it. I don’t know why. You don’t oil a ladder.', 'Tell him it’s safe. And tell him it’s his turn to visit.'], then: [
        { id: 'turn', q: 'His turn?', a: 'I went last. Nine years ago. He was out, so I borrowed a ladder.' }] },
      { id: 'why', q: 'What’s a porter doing out here at night?', a: 'The guests like to look out and see a man with a lantern. It’s in the brochure. I’m in the brochure. Page four.' },
      { id: 'twin', q: 'I think I’ve met you before.', if: () => said('enough.hello'), a: 'No, that’s Ned, at Port Merrin. We’re twins. He got the harbour, and I got the looks.' },
      { id: 'hotel', q: 'What’s the hotel like?', a: 'It’s got a palm in it. People come a long way to look at the sea, and then they sit by the palm.' }
    ]
  },
  far: {
    name: 'Mr Quill', seen: 'the man on the dock', job: 'He keeps the light on Seal Rock.', knows: ['radio', 'light'],
    hello: 'Good evening. Quill. I keep the light. Come in out of the wind. There isn’t an in, but you’re welcome to it.',
    again: ['Good evening. The light’s still on, you’ll have noticed.', 'Ah, a visitor. That’s two this month, and both of them were you.', 'Good evening. Watch the step. There isn’t one, and that’s the trouble with it.'],
    lead: 'I write everything down, so this is exact.', none: 'Nothing. I’ve written that down as well.', bye: 'Fair winds. I’ll make a note that you left.',
    asks: [
      { id: 'light', if: () => got('light'), once: 1, q: 'I’ve seen the light that isn’t in the list.', a: 'Have you? How many flashes?', then: [
        { id: 'five', q: 'Five, every 20 seconds.', a: ['I’ve had it in the logbook eleven times. I send the logbook to Port Merrin every year, and every year they send it back with a question mark on it.', 'Eleven question marks. I’ve grown rather fond of them.'], then: [
          { id: 'miss', if: () => said('aunts.hello'), q: 'Have you told Miss Thripp?', a: 'I wrote it on a postcard once, under my move. She took my bishop, and didn’t mention it. But she’s kept the postcard. Her sister told me.' }] }] },
      { id: 'why', q: 'Does the light need somebody up all night?', a: 'No. It has a switch that knows when it’s dark. I’m here in case it’s wrong. It hasn’t been wrong since they put it in, but I like to think it knows I’m here.' },
      { id: 'lonely', q: 'Isn’t it lonely?', a: 'I play chess by post with the sisters. One move each, whenever there’s a boat. They’re winning. There are three of them. I’ve raised that.', then: [
        { id: 'mind', q: 'Do you mind losing?', a: 'I’d mind if it finished.' }] },
      { id: 'seals', q: 'Are there any seals on Seal Rock?', a: 'Not one. They left the year the rock was named. I’ve always thought that was about the name.' }
    ]
  }
};

/* ---------- a conversation ---------- */
const nice = a => Array.isArray(a) ? a : [a], pick = a => a[Math.floor(Math.random() * a.length)];
const met = id => said(id + '.hello'), name = id => met(id) ? PEOPLE[id].name : PEOPLE[id].seen;
/* what they say when you walk up */
function greet(id) { const p = PEOPLE[id]; if (!met(id)) { Finds.note(id + '.hello'); return nice(p.hello); } return nice(pick(p.after && said(id + '.sofa') ? p.after : p.again)); }
/* a thing's done when you've said it and everything that follows from it, so you can't lose the end of a story by leaving early */
const on = n => !n.if || n.if(), done = (id, n) => said(`${id}.${n.id}`) && (n.then || []).every(m => !on(m) || done(id, m));
const open = (id, list) => list.filter(n => on(n) && !(n.once && done(id, n))).map(n => ({ n, q: n.q, old: done(id, n) }));
/* everything you could ask now, with what you haven't asked yet first */
const asks = id => { const all = open(id, PEOPLE[id].asks); return [...all.filter(o => !o.old), ...all.filter(o => o.old)]; };
/* say one of them. rest: what else you could have said at that point. Gives their answer, and what follows from it, or else whatever's left of the rest */
function ask(id, n, place, rest = []) {
  Finds.note(`${id}.${n.id}`); if (n.hear) Finds.hear(n.hear, place); rest = rest.filter(m => m !== n); const then = open(id, n.then || []);
  return { a: nice(n.a), then: then.length ? then : open(id, rest).filter(o => !o.old), rest: then.length ? [...n.then, ...rest] : rest };
}
function tell(id, place) { const p = PEOPLE[id], k = news(id); if (!k) return [p.none]; if (k === 'radio') { Finds.note('news.radio'); Finds.note(id + '.radio'); } else Finds.hear(k, place); return [p.lead, NEWS[k]]; }

window.Talk = { PEOPLE, greet, asks, ask, tell, met, name, bye: id => PEOPLE[id].bye, job: id => PEOPLE[id].job };
})();
