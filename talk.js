/* talk.js: the people who meet you on the docks, when you're exploring, and everything they say.
   A person has a greeting and a list of things you can ask. Each thing is {id, q, a}: what you say, and what they answer (a list is several paragraphs).
   if: only offered when this is true. then: what you can say straight after. hear: something it puts in your logbook. once: not offered again.
   What you've already said is kept in the logbook (Finds) as 'person.id', so don't change the short ids. */
(function () {
'use strict';
const Finds = window.Finds;
const said = k => !!Finds.book.said[k], got = id => Finds.got(id);

/* ---------- news ---------- things to find, as anybody might put it. The people who know most about each have their own way of telling it, in tells */
const NEWS = {
  whales: 'There are whales about. You can hear them at night, blowing, somewhere between Calder Head and the Anvil.',
  sofa: 'There’s a small light drifting about in the South Channel, and something honking at it. Make of that what you like.',
  seals: 'You can hear singing off the west end of Stennay. Nobody lives at the west end of Stennay.',
  light: 'There’s a light in the south-east some nights, out past Merrin Point. It isn’t in the list, and nobody knows who keeps it.',
  gleam: 'Somebody rowed home from east of Stennay last week and says the water lit up at every stroke.',
  radio: 'Try your radio. There’s something very faint between the carols and the beacon, and it sounds like tapping.',
  ice: 'Out past Merrin Point there’s something white going round and round the Deep. A boat hailed it, and it didn’t hail back.',
  pack: 'The seals on Farrow have come right up the beach and won’t go back in. Something’s hunting south of the Head.',
  door: 'Somebody was becalmed between Ward Rock and the Hounds, and heard a knock. Not on the hull. Just out there.'
};
const ORDER = ['whales', 'sofa', 'seals', 'light', 'gleam', 'ice', 'pack', 'door', 'radio'];
const fresh = id => id === 'radio' ? !got('steeple') && Finds.book.heard.steeple === undefined : !got(id) && Finds.book.heard[id] === undefined;
/* what this person would tell you next: what they know best first, then whatever's going round. The tapping only comes round again when there's nothing else, from somebody who has their own way of telling it */
const news = id => { const p = PEOPLE[id], all = [...Object.keys(p.tells), ...ORDER].filter(k => fresh(k) && !(p.not || []).includes(k) && !(k === 'radio' && said('news.radio') && !p.tells.radio)); return all.find(k => k !== 'radio' || !said('news.radio')) || all[0] || ''; };

/* ---------- the people ---------- seen: what you'd call them before you've met. news and leave: how you ask them for news and say goodnight, never the same for two people. tells: the news they'd give first, in their own words; not: news that's theirs to explain another way. lead: how they start a piece of news that's going round. again: how they greet you after the first time */
const PEOPLE = {
  enough: {
    name: 'Ned Pascoe', seen: 'the man on the dock', job: 'He takes the ropes at Port Merrin.',
    hello: 'Evening. You’re very late or very early. I’ve stopped asking which. Ned Pascoe. I take the ropes.',
    again: ['You again. Rope, please.', 'Back already? The sea’s still there, then.', 'Evening. Mind the third plank. I keep meaning to.'],
    news: 'What are the other boats saying?', leave: 'I’ll let you get on.', tells: {
      gleam: 'There’s a lad who rowed home from east of Stennay last week. He says the water lit up at every stroke. He hadn’t been drinking. I asked.',
      whales: 'The last boat in says that something breathed on them. Whales, they think, somewhere between Calder Head and the Anvil.' },
    lead: 'I only know what comes in on the boats.', none: 'Nothing tonight. You’re the only boat that’s come in.', bye: 'Mind how you go. I’ll be here. I’m always here.',
    asks: [
      { id: 'float', if: () => got('float'), once: 1, q: 'I found a bottle tied to a net float.', a: ['So somebody does read them. That one’s mine. I put one out whenever I think of it.', 'My great-grandfather was mate of the Constance. Nobody’s looked for her since, and I get seasick.'], then: [
        { id: 'sick', q: 'You work on a dock and you get seasick?', a: 'That’s why it’s a dock.' }] },
      { id: 'wreck', if: () => got('wreck'), once: 1, q: 'I found the Constance.', a: 'You never. Is the mast still up?', then: [
        { id: 'mast', q: 'There’s a stump of it left.', a: ['Then it was true. He always said he held on to that mast until morning.', 'We used to do him at Christmas, holding on to the hatstand. He laughed as well. He never once said, “But I did, though.”'] }] },
      { id: 'why', q: 'Do you take the ropes all night?', a: 'Somebody has to. That’s what I tell my wife. The truth is that she snores, and the harbour doesn’t.' },
      { id: 'twin', q: 'Have you always lived here?', a: 'Always. My brother Ted went to Dunlin Bay. We haven’t spoken for nine years.', then: [
        { id: 'row', q: 'What happened?', a: 'He told somebody he was the better-looking one. We’re twins.' },
        { id: 'ladder', q: 'Shall I tell him anything from you?', a: 'You can tell him he’s still got my ladder.' }] },
      { id: 'reply', if: () => said('nearly.ladder'), once: 1, q: 'Ted says the ladder’s safe, and it’s your turn to visit.', a: 'He said that? My turn?', then: [
        { id: 'go', q: 'Those were his words.', a: ['Well. It was never really about the ladder.', 'I’ll need to go when it’s flat calm. And I’ll need a bucket. But I’ll go.'] }] }
    ]
  },
  thoughts: {
    name: 'Ivy Kell', seen: 'the woman on the dock', job: 'She looks after the harbour at Calder Haven.',
    hello: 'Shh. Sorry. Hello. I’m Ivy. I was listening, but it’s only you.',
    again: ['Hello again. No, nothing yet.', 'It’s you. I heard your engine a mile off, and I’d rather not have.', 'Hello, love. Quiet tonight.'],
    news: 'Have you heard anything else tonight?', leave: 'I’ll leave you to listen.', tells: {
      whales: 'Whales. They come up to breathe, somewhere between Calder Head and the Anvil. It’s like somebody sighing in the next room.',
      radio: 'There’s something on the radio, very faint, between the carols and the beacon. It sounds like tapping. I thought it was my set, so I hit it. It’s not my set.' },
    lead: 'You hear all sorts, if you stand still.', none: 'Not a thing. It’s been lovely.', bye: 'Go on, then. Quietly.',
    asks: [
      { id: 'bell', if: () => got('steeple') && said('thoughts.gran'), once: 1, q: 'I found the steeple on Middle Bank.', a: 'Is the bell still in it?', then: [
        { id: 'rings', q: 'Yes. The swell rings it.', a: ['Then it does ring. It’s me that’s been standing in the wrong place.', 'Will you do something for me? Next time you go by, stop the engine for a minute. She’d have liked somebody to stop.'] }] },
      { id: 'post', if: () => window.Post.done(), once: 1, q: 'I put your letter over the side.', a: ['I know. I saw you stop. And then I heard them all, one after another, right round the Sound.', 'And then there was the other one. Thirty years I’ve stood here, and I’ve heard it once, and it was underneath everything. Don’t tell me what it was.'] },
      { id: 'whales', if: () => got('whales'), once: 1, q: 'I found the whales.', a: 'How many did you see?', then: [
        { id: 'three', q: 'Three.', a: 'There were two last winter. Oh, that’s good. That’s very good.' }] },
      { id: 'why', q: 'What were you listening for?', a: 'A bell. It’s silly. My gran was born on Middle Bank.', then: [
        { id: 'gran', q: 'I thought Middle Bank was under water.', a: ['It is now. There was a village, with a church. One winter the sea came over it, and they rowed away with the chairs.', 'Gran said you could still hear the church bell on a quiet night. I’ve been coming out here for thirty years, and I never have.'] }] },
      { id: 'coat', q: 'That’s a good coat.', a: 'It was in the sale at Port Merrin. Bet Marrack on Gull Island bought the same one on the same day, and tells everybody I copied her.' }
    ]
  },
  interim: {
    name: 'Tam Rowe', seen: 'the man on the dock', job: 'He fishes from Stennay.', not: ['seals'],
    hello: 'La, la, laaa. Oh. How long have you been there? Tam Rowe. I was just clearing my throat.',
    again: ['Evening. I wasn’t singing.', 'Back again? Then you’ve heard me, and you still came. Good.', 'Evening. Lovely night for a baritone.'],
    news: 'Does anything ever happen round here?', leave: 'Good luck with the throat.', tells: {
      gleam: 'Go round to the east of the island, and look over the side. I won’t say any more than that. Nobody believes me when I do.',
      sofa: 'I passed a small light drifting in the South Channel. Something on it honked at me. I said sorry, and I don’t know what for.' },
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
    name: 'Bet Marrack', seen: 'the woman on the dock', job: 'She bakes on Gull Island.',
    hello: 'If you’re after bread, it’s not ready. If you’re after company, I’ve got eleven minutes. Bet Marrack.',
    again: ['Nine minutes this time. Go.', 'Oh, good. I was about to start talking to the gulls.', 'It’s still not ready.'],
    news: 'What’s everybody talking about on the island?', leave: 'I’ll let you get back to the ovens.', tells: {
      sofa: 'A light. It’s drifting about in the South Channel, and something on it honks. They say it’s the wind. I’ve told them what it is, and they won’t have it.',
      whales: 'Whales, out between Calder Head and the Anvil. One of them breathed on my brother’s boat, and he says he’s smelled of fish ever since. He’s a fisherman.' },
    lead: 'Quickly, then.', none: 'Nothing. Ask me about yeast.', bye: 'That’s my bread. Off you go.',
    asks: [
      { id: 'sofa', if: () => got('sofa'), once: 1, q: 'That honking in the South Channel is a goose, on a sofa.', a: 'I told them. I said, that’s a goose. They said it was the wind. I said the wind doesn’t stop to breathe in.', then: [
        { id: 'fine', q: 'She seems to like it there.', a: 'Well, she would. It’s a seat, it’s a sea view, and nobody’s asking her for bread.' }] },
      { id: 'why', q: 'Shouldn’t you be watching the ovens?', a: 'I’ve just come from them. I stand in there until I’m too hot, and then out here until I’m too cold. In between, there’s about a minute when I’m perfectly happy. That’s baking.' },
      { id: 'gulls', q: 'Are there a lot of gulls?', a: 'Four hundred or so. They get the burnt ones. They know what time it is better than I do.', then: [
        { id: 'burn', q: 'Do you burn many?', a: 'I didn’t use to. Then I got fond of a few of them.' }] },
      { id: 'bun', q: 'What are you baking?', a: 'Forty loaves and one bun. Nobody knows about the bun.', then: [
        { id: 'jam', q: 'I won’t tell anybody.', a: 'See that you don’t. It’s got jam in it.' }] },
      { id: 'coat', if: () => said('thoughts.hello'), q: 'Do you know Ivy Kell, at Calder Haven?', a: 'I know her coat. It’s this one. She’ll tell you I copied it.', then: [
        { id: 'same', if: () => said('thoughts.coat'), q: 'She says you bought them on the same day.', a: 'We did. I was in front of her in the queue. That’s what copying is.' }] }
    ]
  },
  aunts: {
    name: 'Miss Augusta Thripp', seen: 'the woman on the dock', job: 'She lives at the Sisters, with her sisters.', not: ['sofa', 'light'],
    hello: 'Good evening. Oh. You’re not a sofa.',
    again: ['Good evening. Still not a sofa, I see.', 'Good evening. I thought you were something else for a moment. One does.'],
    after: ['Good evening. It’s good of you to stop.', 'Good evening. I was hoping it would be you.'],
    news: 'Is there anything in the newspaper?', leave: 'Goodnight, Miss Thripp.', tells: {
      gleam: 'My sisters read it to me. Somebody was rowing home from the east of Stennay, and the water lit up at every stroke. It was on page six, under a lost umbrella.' },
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
    name: 'Ted Pascoe', seen: 'the man on the dock', job: 'He’s the porter for the hotel at Dunlin Bay.',
    hello: 'Welcome to Dunlin Bay! Oh, you’re not a guest. Never mind, I’ve said it now. Ted Pascoe.',
    again: ['Welcome to Dunlin Bay! Oh, it’s you.', 'Evening. Any luggage? No. There never is.', 'Evening. You’ve still not booked, then.'],
    news: 'What do the guests find to talk about?', leave: 'I’d better be going.', tells: {
      light: 'One of them asked me who keeps the light in the south-east, out past Merrin Point. It isn’t in the list. I said I’d find out, and then I hid.',
      seals: 'The couple in room four heard singing off the west end of Stennay. Nobody lives there. They asked if it was included, so I said yes.' },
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
    name: 'Mr Quill', seen: 'the man on the dock', job: 'He keeps the light on Seal Rock.',
    hello: 'Good evening. Quill. I keep the light. Come in out of the wind. There isn’t an in, but you’re welcome to it.',
    again: ['Good evening. The light’s still on, you’ll have noticed.', 'Ah, a visitor. That’s two this month, and both of them were you.', 'Good evening. Watch the step. There isn’t one, and that’s the trouble with it.'],
    news: 'What’s in your logbook tonight?', leave: 'I’ll be on my way.', tells: {
      radio: '“Radio: tapping, very faint, between the carols and the beacon.” I’ve underlined “tapping”. I don’t often underline.',
      light: '“Light seen in the south-east, out past Merrin Point. Not in the list.” It’s the last three words that I’m proud of.' },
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
Object.assign(PEOPLE, {
  farrow: {
    name: 'Una Mair', seen: 'the young woman on the jetty', job: 'She looks after the boats at Farrow.',
    hello: 'We saw your lights an hour ago. Everybody did. We don’t get many. I’m Una Mair, and that’s the whole town looking out of its windows.',
    again: ['They’ve been watching you since the Head.', 'You came back. My gran owes me a shilling.', 'Tie her up well. It gets up quickly here.'],
    news: 'Does any news get out as far as Farrow?', leave: 'I ought to look to the boat.', tells: {
      ice: 'There’s a white thing in the Deep. It comes round about twice a night and it’s got no lights. Gran says not to point at it.',
      pack: 'The seals have come up as far as the net shed and they won’t go back in the water. There’s something south of the Head, and they know what it is.' }, lead: 'It’s old by the time it gets here, but this is what we had last.', none: 'You’ve heard more than we have.', bye: 'Keep your lamp lit. We like to know.',
    asks: [
      { id: 'windows', q: 'Why is there a lamp in every window?', a: 'So nobody out there thinks they’re alone. We take turns to buy the oil. My gran says it’s for the boats. Her gran said it was so that something would know we were awake.', then: [
        { id: 'something', q: 'What sort of something?', a: 'She never said. You could tell she’d thought about it.' }] },
      { id: 'deep', q: 'How deep is it south of here?', a: 'Nobody’s found the bottom of the middle. We call it the Deep. The men go round it. It’s not that anything happens. It’s that you can feel how much of it there is.', then: [
        { id: 'round', q: 'Even in daylight?', a: 'It’s worse in daylight. The colour changes, and there’s a line.' }] },
      { id: 'sing', q: 'I heard singing as I came in.', a: 'That’s the psalm. They sing one on the shore every night. It’s never been stopped for weather, and it’s never been any good.' },
      { id: 'ice', if: () => got('ice'), once: 1, q: 'I went to look at your white thing. It’s ice.', a: ['Is that all it is? Gran’s had the whole street down on its knees about it.', 'I shan’t tell her. They’ve been getting on so well.'] },
      { id: 'pack', if: () => got('pack'), once: 1, q: 'It’s killer whales that are frightening the seals.', a: 'How close did they come?', then: [
        { id: 'close', q: 'Close enough to look at me.', a: 'And you stood there and let them. Well, what else would you do? Row?' }] }
    ]
  },
  kirk: {
    name: 'Sister Maud', seen: 'the old woman in black', job: 'She keeps the chapel on Kirk Holm.',
    hello: 'Good. I’d put the kettle on for somebody, and I didn’t know who. I’m Maud. There used to be eleven of us.',
    again: ['There you are. Mind the step, it’s older than the church.', 'You’re in time for the bell. You’re always in time for it, it goes every hour.', 'Come in out of that. It isn’t going anywhere.'],
    news: 'Do people bring you news here?', leave: 'I’ll leave you to your prayers.', tells: {
      stones: 'I’ll show you something. It’s in the back of the prayer book, in eleven different hands: two bearings, and “at low water”. We were each told to look once, and not to make a habit of it.' }, lead: 'They do, and I keep it for whoever comes next.', none: 'No, and I can’t say I’ve missed it.', bye: 'Go carefully. You’ve been prayed for, whether you like it or not.',
    asks: [
      { id: 'alone', q: 'Do you live here by yourself?', a: 'I live here with the sea, and He’s louder. I’m not being clever. Stay a week and you’ll stop saying “it”.', then: [
        { id: 'afraid', q: 'Doesn’t it frighten you?', a: 'Of course it does. I’d be worried if it didn’t. People think being afraid is the opposite of being looked after. I’ve found they come in together.' }] },
      { id: 'bell', q: 'Who’s the bell for?', a: 'Whoever’s out there. Most hours it’s nobody, and I ring it for nobody. You can’t choose which hour will be the one.' },
      { id: 'chapel', q: 'What happened to the roof?', a: 'The sea took it in 1851. The same winter the Navy came to draw the chart. They drew it with a roof on, and by the time it was printed that was wrong. I think about that when people are certain.' },
      { id: 'stones', if: () => got('stones'), once: 1, q: 'I found the ring of stones. There are nine.', a: 'Nine. Good. That’s what I made it. The sister before me made it eight.', then: [
        { id: 'count', q: 'Perhaps she miscounted.', a: ['Perhaps she did.', 'She was a very careful woman.'] }] }
    ]
  },
  ward: {
    name: 'Iain Lorne', seen: 'the keeper', job: 'He keeps the light on Ward Rock.',
    hello: 'Mind the weed. It’s killed better sailors than you. Iain Lorne. I’d shake your hand, but mine are all oil.',
    again: ['Lamp’s lit. Kettle’s on. That’s the whole job.', 'I watched you all the way from the Head. You’ve a heavy hand on the wheel.', 'Sit if you like. I’ve to be up those stairs in ten minutes.'],
    news: 'What do you hear, all the way out here?', leave: 'I’ll let you see to the lamp.', tells: {
      door: 'On a still night there’s knocking, over towards the Hounds. I’ve put the lamp on it and there’s nothing to see. It isn’t loud. It’s only patient.' }, lead: 'The radio, when it’s in the mood. It said this.', none: 'Wind, mostly.', bye: 'Go on, then. I’ll see you as far as I can see.',
    asks: [
      { id: 'east', q: 'What’s further out than this?', a: 'Nothing. I’ve looked at it for nineteen years, and I’ll tell you, there’s more of it than there is of anything else.' },
      { id: 'lonely', q: 'Isn’t it a lonely place?', a: 'It’s lonely in Port Merrin. Here you’re just on your own.', then: [
        { id: 'diff', q: 'What’s the difference?', a: 'Every half a minute I tell the whole sea there’s a man here, and nobody’s ever answered. But they’ve all steered by it. You can live on that.' }] },
      { id: 'stairs', q: 'How many stairs are there?', a: 'A hundred and thirty-two going up. I’ve never counted them coming down.' },
      { id: 'door', if: () => got('door'), once: 1, q: 'There’s a front door floating out there. It’s doing the knocking.', a: 'Green? Number four? That’s off my mother’s house in Farrow. The sea took it the winter she died, frame and all.', then: [
        { id: 'back', q: 'Would you like it back?', a: 'No. She was never one for staying in.' }] }
    ]
  }
});
/* is there anybody there? Nobody meets you on Ward Rock until the story (story.js) has been played through */
const there = id => !(window.Story && window.Story.away(id)) && (id !== 'ward' || !!(window.Story && window.Story.finished()));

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
function tell(id, place) { const p = PEOPLE[id], k = news(id); if (!k) return [p.none]; if (k === 'radio') Finds.note('news.radio'); else Finds.hear(k, place); return p.tells[k] ? [p.tells[k]] : [p.lead, NEWS[k]]; }

window.Talk = { there, PEOPLE, NEWS, greet, asks, ask, tell, met, name, news: id => PEOPLE[id].news, leave: id => PEOPLE[id].leave, bye: id => PEOPLE[id].bye, job: id => PEOPLE[id].job };
})();
