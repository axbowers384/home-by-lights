/* story.js: The Long Watch, a story in eight trips, then The Candle Boat, which has six, and then The Wings of the Morning, which has six more. They're played in order. Each one is a few words on the dock, a trip, and what happens when you get there.
   There's always one thing to do next. The autopilot can finish every trip, but only finding your own way earns a page: of the Commander's journal in the first story, of the chapel book in the second, and of the curate's notebook in the third.
   What you've done is kept in the browser under its own name. The short ids are what's saved, so don't change them. */
(function () {
'use strict';
const P = window.Passages, { dist, bearing, way, dock, M } = window.World, clock = P.clock;

/* ---------- the trips ----------
   from, to, sky (which night), leave (hours), mix and tide as in quests.js. out: lights that aren't working. tease: the line on the title screen.
   before and after: pages. A page is {t: paragraphs, say: [[what you can say, the answer]], act: a button that does something, go: what the button says, dawn: it's morning by now, at this hour}.
   crew: who's aboard. wait and meet: who else is on the dock before you go, and when you arrive.
   beats: what's said on the way, in order. at: how much of the trip has gone; near: how close you are to whoever you're looking for; tow: miles since you picked them up; omen: something from omens.js instead of a line.
   squall: a squall instead of a line. seek: somebody to find on the way (they're in calls.js), and what the chart calls the place. leaf: the page of the journal.
   date: the day, when it's a later one than its sky was made for. The moon's about right. away: who isn't on the dock, though they usually are. candles: put them on the water. ring: a bell, when the page is shown */
const LEGS = [
  { id: 'parcel', name: 'A parcel for Seal Rock', from: 'enough', to: 'far', sky: 0, leave: 19, mix: { cloud: 1, sea: 1 }, tide: [1, 0.7], out: ['ward'],
    tease: 'Christmas Eve. There’s one parcel left to deliver, and it’s for the keeper on Seal Rock.',
    before: [
      { t: ['It’s Christmas Eve, and everybody’s gone home except Ned Pascoe, who takes the ropes.', '“One parcel,” he says. “Seal Rock. It’s from the Thripp sisters.” He holds it out, and he doesn’t let go of it straight away.', '“Did you look east at all, coming in? No. You wouldn’t. It’s only that the loom’s gone.”'],
        say: [['What’s the loom?', ['“Ward Rock. You can’t see the light itself from here, because the Point’s in the way. But on a clear night you get the glow of it on the sky. Once every half a minute. My father set his watch by it.”', '“I’ve not seen it since Monday,” he says.']],
          ['It’ll be the haze.', ['“It’ll be the haze,” he says, and he looks at the sky, which hasn’t got any in it.', '“Ward Rock’s been on that sky every night of my life,” he says. “And then Tuesday it wasn’t.”']]] }],
    beats: [{ at: 0.2, say: 'The moon’s so bright that the boat has a shadow.' }, { at: 0.55, say: 'You look back once, past the Point. The sky over there is only dark.' }],
    after: [
      { t: ['Mr Quill signs for the parcel, and writes down that he’s signed for it. Inside there’s an old book in a flour bag, and a note. He reads the note twice.', '“Commander Thripp’s journal,” he says. “1851. She’s never let it out of the house.” He turns the note round, so you can see it. It says, “You’ll know why. A.T.”'] },
      { t: ['He takes you up to the lamp room and puts a finger on his own logbook. He’s written the same thing every night at eight o’clock. Ward Rock, seen. Ward Rock, seen. Then comes Tuesday the 22nd. Ward Rock, not seen.', '“Iain Lorne has kept that light for nineteen years,” he says. “He’s had pneumonia in it. He’s never once been late.”'],
        say: [['Has anybody gone to look?', ['“It’s Christmas Eve. I’ve called him on the radio every hour since Tuesday. I’ve told them at Port Merrin, and they said that they’d put out a notice.”', 'He shuts the book. “A notice,” he says.']],
          ['Perhaps the lamp’s broken.', ['“Then he’d have a lantern up there. If he’d no lantern, he’d have a candle. You don’t know him.”', 'He shuts the book. “He’d stand on the gallery and strike matches,” he says.']]] },
      { t: ['“I can’t leave this light to go and see about that one,” he says. “So I’ve written it all down.” He gives you a letter for the harbour office.', 'Then he gives you the journal as well. “I’ve only read as far as the island. You’ll be out there in the dark, and I’ll be indoors. You should have it.”'] }],
    leaf: ['2 January 1851. Began the survey of the eastern part. The people here are civil, and very willing to tell me where the rocks are. When I asked about the middle, they talked of other things.'] },

  { id: 'letter', name: 'Mr Quill’s letter', from: 'far', to: 'enough', sky: 0, leave: 21, mix: { cloud: 2, sea: 1, wind: 2 }, tide: [-1, 0.8], out: ['ward'],
    tease: 'Take Mr Quill’s letter to the harbour office at Port Merrin.',
    before: [{ t: ['It’s nine o’clock. Mr Quill comes down to the water with you, which he doesn’t usually.', '“I’ll watch you in,” he says. “I’ll watch you all the way, if you don’t mind it. It’s the only thing I’ve got to give anybody.”'] }],
    beats: [{ at: 0.12, say: 'The beam from Seal Rock goes over your head. Four flashes. He’s watching.' }, { at: 0.35, omen: 'birds' }, { at: 0.8, say: 'There’s a lamp still lit in the harbour office.' }],
    after: [
      { t: ['The harbour office is one man, one stove and a paper hat. He reads the letter standing up.', '“It’ll have to be a notice,” he says. “The relief boat’s booked for the 20th of January. Nobody’s going out past the Point before that. Not for a lamp.”'],
        say: [['There’s a man out there.', ['“There’s a man out there with two months of tins and a stove. I’m not being hard. I’ve four men with families, and you’re asking me to send them off the edge of the chart in the dark.”', 'He takes off the paper hat.']],
          ['What if it isn’t the lamp?', ['He thinks about that for longer than you’d expect.', '“Then it’s already happened,” he says, “whatever it was.” He takes off the paper hat.']]] },
      { t: ['There’s a woman outside, with a kitbag at her feet. She’s been there a while. There’s frost on the bag.', '“I’m Ruth Lorne,” she says. “He’s my dad. They’ve told me the 20th as well.” She looks along your boat from one end to the other, which doesn’t take long. “Would it get there?”'],
        say: [['I don’t know. I’ve never been.', ['“No. Well,” she says. “You didn’t just say yes. So I’ll believe you about the rest of it.”']],
          ['It would get to Farrow.', ['“Farrow’s most of the way. I was born on Farrow.” She picks up the bag, as if that settled it.']]] },
      { t: ['It blows for a week. You both watch the harbour wall from the same window, and she tells you about the rock. There are 132 stairs. He calls her on the radio every Sunday and tells her what the weather’s been doing, as though he’d had a hand in it.', 'On New Year’s Eve, the wind drops.'] }],
    leaf: ['9 January. Rounded the Point, and lost the last of the lights that I knew. I had not understood how much of a man’s courage is made of small lamps belonging to other people.'] },

  { id: 'point', name: 'Past the Point', from: 'enough', to: 'farrow', sky: 1, leave: 18, mix: { cloud: 1, sea: 2, wind: 2 }, tide: [1, 0.9], out: ['ward', 'hounds'], crew: ['ruth'],
    tease: 'New Year’s Eve. Take Ruth Lorne to Farrow, further east than you’ve ever been.',
    before: [{ t: ['Ned’s brought two flasks and a spare rope. He’s tied your lines in a knot you’ve never seen before, so that they take longer to undo.', '“Keep to the north when you’re past the Point,” he says. “The middle’s called the Deep. The Farrow men go round it, and they’re not fanciful men.”', 'Ruth’s already aboard. She’s sitting where she can see ahead.'] }],
    beats: [{ at: 0.1, say: '“When I was small, I thought he made it turn,” Ruth says. “I thought he walked round and round with it, all night.”' }, { at: 0.3, say: 'Merrin Point’s behind you now. There isn’t a light ahead that you know.' }, { at: 0.42, say: '“The Ward should be there,” she says. “One flash, and then thirty seconds.” You both count to thirty.' }, { at: 0.55, omen: 'under' }, { at: 0.85, say: '“That’s Farrow,” she says. “There’s a lamp in every window. You’ll see.”' }],
    meet: ['ruth'],
    after: [
      { t: ['Una Mair catches your rope, sees who’s with you, and drops it. She and Ruth hold on to each other for a while.', '“Every lamp in the village has been lit since it happened,” Una says. “My gran said that he might want something to row at.”'] },
      { t: ['“I was up that night,” Una says. “I saw the Ward go out. It was past midnight. It gave its one flash, and I counted to thirty, and I’m still counting.”', 'She looks at Ruth, and then tells the rest of it to you. “There was another light, before that. It was low down, over the Deep. Five flashes, and then dark. And then five.”'],
        say: [['What’s out there?', ['“The Deep’s out there,” she says. “That’s all. There’s nothing for a light to stand on.”']],
          ['Did anybody go to look?', ['“My brother got as far as the Deep, and then he turned round. He says it was the wind.”', 'She pulls her coat straight. “He gave me his oilskin,” she says. “He said he wouldn’t be needing it for a bit.”']]] },
      { t: ['The wind’s back before midnight. Somebody plays the new year in on an accordion, quite quietly, with the shutters closed.', 'It’s eight days before a boat can move.'] }],
    leaf: ['14 January. The depth here is not what I was told. I let out a hundred fathoms of line and had no bottom. The men were very quiet while we wound it in. It came up perfectly clean.'] },

  { id: 'bell', name: 'The spare key', from: 'farrow', to: 'kirk', sky: 2, leave: 17.75, mix: { cloud: 1, sea: 1, wind: 1 }, tide: [-1, 0.7], out: ['ward', 'hounds'], wait: ['ruth'],
    tease: '8 January. On Kirk Holm there’s an old nun who heard something, the night the light went out.',
    before: [
      { t: ['The wind’s gone at last, and Una has news. “The mail boat got over from Kirk Holm this morning. Sister Maud heard oars that night. And she has a key to the Ward. The keepers always leave one at the chapel.”'] },
      { t: ['Ruth’s looking at the water. “One of us ought to stay here,” she says at last. “If he comes in, there ought to be somebody on the dock.” She isn’t asking you to argue.'],
        say: [['I’ll bring him back.', ['“Don’t say that,” she says. “Say that you’ll look.”', 'You say that you’ll look.']], ['I’ll look for him.', ['She nods. “That’s the right one,” she says. “Thank you for not saying the other one.”']]] }],
    beats: [{ at: 0.1, say: 'There’s no moon. You can’t tell where the sea stops and the sky begins.' }, { at: 0.3, omen: 'still' }, { at: 0.8, say: 'That’s a bell. One stroke, and then nothing, as if somebody’s only making sure.' }],
    after: [
      { t: ['“You’ve come about the oars,” says Sister Maud. She already has the key in her hand, on a loop of black wool.', '“I was ringing one in the morning. When it stopped, I could hear somebody rowing. It was a long, steady stroke, like a man going to work. I held up the lamp and called to him, and he called back.”'],
        say: [['What did he say?', ['“He said, ‘Do you see it too?’ And I looked, and I did see it. Five flashes, a long way off.”', 'She turns the key over. “I’ve been sorry ever since that I didn’t say no.”']],
          ['Which way was he going?', ['“South and east. Away from everything.”', 'She turns the key over. “I told him that a light isn’t for chasing. I don’t know that he heard me.”']]] },
      { t: ['She makes tea in the part of the chapel that still has a roof.', '“People think that a light’s for seeing by,” she says. “It isn’t. You can’t see a thing by it. It’s so that whoever’s out there will know that somebody’s awake.”', 'She puts the key in your hand, and shuts your fingers on it with both of hers. “Well, he isn’t there to do it,” she says. “So it’ll have to be you.”'] }],
    leaf: ['17 January. There is a house of religious women on the holm. They ring a bell at every hour. I asked the eldest who it was for, since there was no one to hear it. She said that she had never been told there was no one.'] },

  { id: 'ward', name: 'Ward Rock', from: 'kirk', to: 'ward', sky: 2, leave: 20, mix: { cloud: 3, haze: 3, sea: 1, wind: 0 }, tide: [1, 0.7], out: ['ward', 'hounds'],
    tease: 'Take the key across the Deep to Ward Rock.',
    before: [{ t: ['There’s fog on the water when you come down from the chapel. It’s lying quite flat, as if somebody had put it there.', '“You can’t go round the Deep from here,” says Sister Maud. “You’ll have to go over it. I’ll ring until I know you’re across.”', '“When you can’t hear me any more,” she says, “that’s the middle.”'] }],
    beats: [{ at: 0.1, say: 'There’s the bell, behind you.', bell: 0.8 }, { at: 0.24, say: 'There’s the bell again, very small. You wait for the next one, and there isn’t a next one.', bell: 0.25 }, { at: 0.38, say: 'You’re over the middle now. Look at the depth, or don’t.' }, { at: 0.44, omen: 'ship' }, { at: 0.8, say: 'There’s the tower. It’s taller than you’d thought, and there’s no lamp in it.' }],
    after: [
      { t: ['There are two lamps burning on the dock, because they’ve a switch that knows when it’s dark. Nothing else is lit, and nobody comes down to take your rope.', 'The door’s locked, and the key turns easily, because he’s kept it oiled.', 'You call up the stairs. Your voice goes all the way to the top, and then it comes back down.'] },
      { t: ['The table’s laid for one. There’s a cloth folded over the bread. The chair’s been pushed back, but it hasn’t been knocked over. His coat’s gone from the hook, and the rowing boat’s gone from the slip.', 'You climb the 132 stairs. In the lamp room, the glass is clean and the wick’s been trimmed. The logbook’s open at Monday the 21st.'] },
      { t: ['“1600. Lit. Wind south-east, light. Clear.”', '“1940. A light to the south-west, low down. Five flashes. Nothing there on the chart.”', '“2015. Still there. If it’s a boat, she’s in trouble. If it isn’t, somebody should say so. Nobody can see it from here but me.”', '“2030. There’s oil in the lamp till midnight. Going to look.”', 'That’s the last line. He’s ruled it off underneath, as he has every night for nineteen years.'] },
      { t: ['There’s one full can of oil, and a tin of matches.', 'It’s been dark out here for eighteen nights.'], act: 'lamp', go: 'Light the lamp' },
      { up: 1, t: ['It takes you three matches, because of your hands.', 'Then the glass begins to turn, and the beam goes out over the water, further than you can follow it. One flash. You count to thirty. One flash.', 'You find a clean line in his logbook, and you write, “8 January. {clock}. Lit.”'] }],
    leaf: ['19 January. We have seen it three nights together. Five flashes, and a dark. I have drawn an island under it, for it must have something to stand on. The mate asked me how I could be certain. I said that a light does not keep itself.'] },

  { id: 'oil', name: 'Six nights', from: 'ward', to: 'farrow', sky: 3, leave: 18.5, mix: { cloud: 3, wet: 2, kind: 'snow', wind: 3, sea: 3 }, tide: [1, 0.9], out: ['hounds'],
    tease: '14 January. You’ve kept the light for six nights, and the oil’s nearly gone.',
    before: [
      { t: ['The fog turns into wind, and you can’t leave, so you keep the light. You learn which of the stairs creaks. You write down the wind, and the hour, and “lit”. By the third night you can’t sleep while it’s dark. By the fifth, you don’t want to.'] },
      { t: ['On the 14th there’s one filling left. You pour it all in, and wind the clockwork as far as it’ll go, and lock the door. They’ll have oil on Farrow. It’s two and a half miles.', 'It feels like leaving somebody asleep in a house.'] }],
    beats: [{ at: 0.12, say: 'The Ward’s behind you. One flash, and then thirty seconds. You did that.' }, { at: 0.34, omen: 'dark' }, { at: 0.88, say: 'There’s somebody on the dock, with a lamp in each hand.' }],
    meet: ['ruth'],
    after: [
      { t: ['“We saw it lit,” says Una. “The whole village came out in its nightshirts. Gran said, ‘That’s Iain.’ And Ruth said, ‘No, it isn’t. He’s never been four seconds slow in his life.’”', '“It went out tonight,” says Ruth. “Just now. And then it came back.” You tell her that there was nobody there to put it out, and nobody to light it.'],
        say: [['Did everybody see that?', ['“It was the lamps in the windows, too,” she says. “All of them, indoors, with nobody near them.” She holds hers up, to show you that it’s burning.', '“Gran wasn’t frightened,” she says. “She said that something went past, and they bowed.”']],
          ['It might have been the snow.', ['“It might,” she says. “It was the lamps indoors as well.” She holds hers up, to show you that it’s burning.', '“Gran says that something went past, and they bowed,” she says. “I’d sooner it was the snow.”']]] },
      { t: ['You give her the logbook, open at the last page. She reads it there on the dock, with the snow coming down on it.', 'She puts her thumb under one line. “If it’s a boat, she’s in trouble,” she says. “That’s why he went. He’d never have gone for anything else.”'] },
      { t: ['“Ruth,” says Una, from the end of the dock. “What’s that?”', 'It’s to the south, very low, where there’s nothing except the rocks they call the Hounds. It’s a small yellow light. It isn’t flashing five, or anything else. It goes on and off as it likes, as it would if somebody were doing it with a hat.'] },
      { t: ['It snows for three days, and the sea’s too big for any boat. Una’s brother gets across to the Ward in a gap between two squalls, with six cans of oil. He says he’d like to. He says he owes it an evening.', 'Every night, the little light’s still there.'] }],
    leaf: ['22 January. Tonight every light on this coast went out, and then came again. I have put down the hour. I have not put down what I said, but the mate tells me that he was saying the same.'] },

  { id: 'hounds', name: 'The Hounds', from: 'farrow', to: 'ward', sky: 4, leave: 18, mix: { cloud: 2, wind: 2, sea: 3 }, tide: [-1, 0.8], out: ['hounds'], wait: ['ruth'], crew: ['ruth'], seek: { id: 'iain', at: [15.36, 1.9], label: 'The light on the Hounds' },
    tease: '18 January. Somebody’s on the Hounds, with a lantern and a hat.',
    before: [{ t: ['The sea’s still big, but the snow’s stopped and there’s a moon. Ruth’s ready before you’ve got your boots on.', '“You can’t land on the Hounds in this,” says Una. “There’s a hut there, for shipwrecks, with a stove and some tins. If he’s in it, he’ll be looking at you, and you’ll be looking at him, with forty yards of white water in between.”', 'She takes the whistle from round her own neck and gives it to Ruth. “So he’ll have to come out to you.”'] }],
    beats: [{ at: 0.08, say: '“Twenty-eight days,” Ruth says. “He’d make it last. He cuts his matches in half.”' }, { near: 2.3, say: '“They that go down to the sea in ships,” she says, not really to you. “He has that over the kitchen door.”' }, { near: 1.2, say: 'There it is, {where}. On. Off. On. It isn’t a signal. It’s just somebody saying that he’s there.' }, { near: 0.42, say: 'Ruth’s blowing the whistle. Somebody’s got a boat into the water.' },
      { tow: 0.5, say: '“It never got any bigger,” Iain says. “I rowed at it all night, and it stayed the same size.”' }, { tow: 1.4, say: '“There’s a book in that hut,” he says. “One name in it, before mine. ‘E. Thripp, 1851. Kept here nine days. Not alone.’”' }, { tow: 2.3, say: 'Nobody asks him what it means. He’s looking at the Ward, and it’s lit.' }],
    after: [
      { t: ['He won’t be helped with the stairs. You and Ruth stand at the bottom, and count them with him.', 'When you get to the top, he’s got one hand flat on the brass, to see if it’s warm. In the other he’s got the logbook. He’s reading the pages that aren’t his.', '“Lit,” he reads. “Lit. Lit. Lit.” He looks up. “Who’s this?”'],
        say: [['That was me.', ['“You’re four seconds slow,” he says. And then he has to sit down.']], ['Somebody had to.', ['“No,” he says. “Nobody had to. That’s why I’m asking.” And then he has to sit down.']]] },
      { t: ['Later on, when he’s eaten, he says, “I’ll tell you what frightened me. It wasn’t the light. It was when I got to the Hounds, and the light went out. It was as black as the inside of a stone, and I wasn’t by myself.”', 'Ruth’s stopped cutting the bread.', '“I don’t mean that it was wicked,” he says. “I mean that it was very big. And it knew that I was there.”'] }],
    leaf: ['3 February. Lost the boat on the Hounds, and came ashore with nothing but this book. Nine days in the hut. I had thought that we were hunting the light. I was by myself for all of that time, and I was not left alone for one minute of it.'] },

  { id: 'home', name: 'Home by the lights', from: 'ward', to: 'enough', sky: 4, leave: 21, mix: { cloud: 1, wind: 1, sea: 1 }, tide: [1, 0.7], out: ['hounds'], wait: ['ruth'],
    tease: 'There’s nothing left to do out here. Go home.',
    before: [{ t: ['“The relief boat’s the day after tomorrow,” says Ruth. “I’ll stay till then. Somebody has to cut his hair.”', 'Iain undoes your rope himself. “It’s a long way in the dark,” he says. “So look behind you now and again. I’ll be up there. You won’t be able to see me, but you’ll know that I’m awake.”'] }],
    beats: [{ at: 0.07, say: 'One flash. You count to thirty. One flash.' }, { at: 0.3, say: 'You give the Deep plenty of room. It isn’t only that you’re afraid of it.' }, { at: 0.55, say: 'That’s Merrin Point, white and then red. You’d forgotten how many lights there are.' }, { at: 0.82, say: 'The Point’s between you and the Ward now. You look back anyway, and there’s the loom of it on the sky.' }],
    after: [
      { t: ['Ned takes the rope. He doesn’t say anything about the time. He’s looking over the top of your head, at the sky past the Point.', '“There,” he says. “Did you see that?”', 'You both wait.', '“There,” he says.'] },
      { dawn: 32.3, t: ['In the morning there’s a new notice in the window of the harbour office. It says that Ward Rock light is in good order. Somebody’s drawn a very small paper hat in the corner.', 'Miss Thripp writes to say that you can keep the journal for as long as you like. You look at the last page. Under the Commander’s name he’s copied out two lines.', '“They that go down to the sea in ships, doing business in the great waters: these have seen the works of the Lord, and his wonders in the deep.”'] }],
    leaf: ['12 February. Home. They ask me whether I will take my island off the chart. I have told them to write beside it that its existence is doubtful. So is my own, on most days, and here I am.'] },

  /* ----- The Candle Boat ----- */
  { id: 'string', name: 'Eleven yards of string', from: 'enough', to: 'kirk', sky: 0, date: '22 January', leave: 18, mix: { cloud: 1, wind: 1, sea: 1 }, tide: [1, 0.8], out: [],
    tease: '22 January. There’s a postcard from Kirk Holm, asking for string.',
    before: [
      { t: ['Ned’s got a postcard for you. It’s come round by Farrow, and it’s taken nine days.', '“Come before the 2nd,” it says. “Bring string. Eleven yards, the soft kind. M.” She hasn’t put “please”, but she’s underlined “soft”.', '“My wife had some,” says Ned. It’s in his pocket already.'],
        say: [['What happens on the 2nd?', ['“Candlemas,” he says. “They used to come round with a boat. I’d have been about six. A nun in oilskins gave my mother a candle, and she put it in a drawer, for when it was needed.”', '“It’s still in the drawer,” he says.']],
          ['You’ve read my postcard.', ['“It’s a postcard,” he says. “If she’d wanted it kept quiet, she’d have prayed it.”', 'He looks past you, at the water. “It’ll be for candles,” he says. “They used to come round with a boat.”']]] }],
    beats: [{ at: 0.15, say: 'The moon’s full. There’s a ring round it, and frost on the string.' }, { at: 0.5, say: 'That’s Merrin Point behind you. It used to feel like leaving.' }, { at: 0.85, say: 'There’s the bell. She rings it for whoever’s out there, and tonight it’s you.', bell: 0.5 }],
    after: [
      { t: ['Sister Maud’s got her sleeves rolled up, and the whole chapel smells of honey. There’s a pan of wax on the stove that you could bath a child in.', 'She measures your string along her arm. “That’s wick,” she says. “I was going to have to start on my apron.”'] },
      { t: ['“Ten candles,” she says. “Nine are for the harbours, one to a house. They burn it when there’s somebody out. The boat went round with them every 2nd of February, from before there was a chart.”', '“Then it stopped. That was 1962. There were eleven of us. Now there’s me, and I can’t row.”'],
        say: [['Who’s the tenth one for?', ['“Outside,” she says, and she goes on dipping. “It goes on the water. You’ll want to ask who’s out there to get it. So did I. I was told to mind the wax.”']],
          ['I’ve got an engine.', ['“I know you have. I’ve been listening to it for an hour.” She goes on dipping. “The tenth one’s for outside,” she says. “It goes on the water. You’ll want to ask me about that. Wait until it’s dry.”']]] },
      { t: ['It takes eleven days, because every coat has to harden before the next. You hold the strings. She tells you which of the sisters sang flat.', 'When you can’t sleep, there’s the chapel book to read. It’s two hundred years of very small handwriting.', 'By the end of it she’s coughing. She says that it’s the steam.'] }],
    leaf: ['2 February 1788. Nine candles sent out to the houses, and one for the outside. Mother says that we are not to call it an offering. We are not paying anybody. It is manners.'] },

  { id: 'candlemas', name: 'Candlemas', from: 'kirk', to: 'farrow', sky: 1, date: '2 February', leave: 18, mix: { cloud: 2, wind: 2, sea: 2 }, tide: [1, 0.9], out: [],
    tease: '2 February. The candle boat goes out, for the first time since 1962.',
    before: [
      { t: ['She’s packed them in straw, in a box that used to hold kippers. “The mail boat can take the five in the Sound,” she says. “I want the others handed over by somebody with a face.”', '“Farrow first. Old Mrs Mair has waited the longest.” She puts the chapel book in on top. “I know what’s in it,” she says.'] },
      { t: ['“And this one?” It’s the same as the rest, but she’s tied it upright to a square of cork.', '“Last of all,” she says. “I’ll tell you when.” She coughs until she has to hold the rail.', '“It’s only the steam,” she says. There isn’t any steam.'] }],
    beats: [{ at: 0.18, say: 'The box is between your feet. The whole boat smells of honey.' }, { at: 0.42, omen: 'elmo' }, { at: 0.7, say: 'There’s a lamp in every window on Farrow. One of them’s lower than the rest, and yellower.' }],
    after: [
      { t: ['Una takes you up to the house. Her gran’s in the window in a shawl, beside a stub of candle no taller than a thimble.', '“I’ve been nursing that since 1961,” says old Mrs Mair. “A minute at a time. I’d have been out by Easter.” She lights the new one from it, and only then does she blow it out.'] },
      { t: ['“Has she told you about the one for outside?” she says. “No. She’ll have said to ask her later.”', '“The last year of the boat, there was a new one in charge of it. Sister Agnes. She’d been to college. She sent out the nine, and she kept the tenth back, because it was a superstition, and candles cost money.”'],
        say: [['What happened?', ['“Nothing happened,” she says. “The fog came down that night, and it stayed down for forty days. Nobody was drowned. Nobody was hurt. You couldn’t see your own hand, and every one of us could feel something standing there, being patient.”']],
          ['It’s only a candle.', ['“That’s what she said,” says Mrs Mair. “And the fog came down that night, and stayed for forty days. Nobody was hurt by it. It stood outside the window, like somebody who’s too polite to knock.”']]] },
      { t: ['“It isn’t wicked, what’s out there,” she says. “I want that understood. But you don’t leave it off the list.”', 'Una’s brother takes the one for Ward Rock across himself, the next calm day. He says he’s got used to the stairs.'] }],
    leaf: ['2 February 1802. Nine sent out. Put the outside one on the water after dark, over the deep part, and sang. Nothing sang back, which is usual.'] },

  { id: 'forty', name: 'Forty days', from: 'farrow', to: 'far', sky: 2, date: '6 February', leave: 17.75, mix: { cloud: 2, haze: 1, wind: 1, sea: 1 }, tide: [-1, 0.8], out: [],
    tease: '6 February. Take a candle to the one man in the Sound who’s already got a light.',
    before: [{ t: ['Una’s gran has knitted you some socks. They’re both for the same foot.', '“It’s Mr Quill’s turn,” says Una. “He’ll tell you that he doesn’t need one. Gran says you’re not to listen to him. She says to look at his hands.”'] }],
    beats: [{ at: 0.07, say: 'You look back at the window. You can still see it, and then you can’t.' }, { at: 0.3, omen: 'still' }, { at: 0.55, say: 'Merrin Point. You’ve started saying good evening to it.' }, { at: 0.86, say: 'Four flashes. He’ll have written you down by now.' }],
    after: [
      { t: ['Mr Quill looks at the candle. Then he looks up at Seal Rock light, which can be seen for twelve miles.', '“I’m not certain that I follow,” he says.'],
        say: [['It’s for when there’s somebody out.', ['“There’s always somebody out,” he says. “That up there is for them.” He turns the candle over, to see if it says anything underneath.', '“I don’t know that I’ve ever been given one that was for me,” he says.']],
          ['I was told to look at your hands.', ['He puts them in his pockets. “It’s the stairs,” he says. “At three in the morning. One comes down out of all that light, and for a moment it’s darker than if there’d never been any. One holds on to the rail.”', 'He takes the candle.']]] },
      { t: ['He’s looked out the old logbooks for you.', '“2 February 1962,” he reads. “Candle boat passed, 2140. 3 February, fog. Fog. Fog. Fog.” He turns a good many pages.', '“14 March, 0300. Fog. A bell, quite close, to seaward.” He looks up. “There’s no bell to seaward,” he says. “I’ve been all the way round with a torch.”'] },
      { t: ['“And then there’s this. 15 March. Clear. A candle seen on the water, alight, going east.”', '“I’d always supposed that it was a slip of the pen,” says Mr Quill.'] }],
    leaf: ['4 February 1851. The Farrow boat has brought us an officer of the Navy, very nearly dead of cold. He has a candle inside his coat, and will not say how he came by it. Sister Clare knew it at once. She had made it. She has not told him so.'] },

  { id: 'owing', name: 'What the Commander kept', from: 'far', to: 'aunts', sky: 3, date: '10 February', leave: 19, mix: { cloud: 3, wet: 1, wind: 2, sea: 2 }, tide: [-1, 0.9], out: [],
    tease: '10 February, Ash Wednesday. The last of the nine goes to the Thripp sisters.',
    before: [{ t: ['Mr Quill comes down to the water with ash on his forehead. “Father Colm came out with the mail,” he says. “He did me, and then he did the seals.”', '“Miss Thripp’s been on the radio. She asked if you still had the one on the cork. I said that you did. And then she was quiet for so long that I thought I’d lost the station.”'] }],
    beats: [{ at: 0.12, say: 'Behind you there’s a candle in the window, underneath the light. You wouldn’t see it if you didn’t know.' }, { at: 0.36, omen: 'knock' }, { at: 0.7, say: 'Three flashes, and three islands. You count them anyway.' }],
    after: [
      { t: ['Miss Augusta Thripp takes the candle, and hands it to a sister, who hands it to another sister. Then she gives you something in a handkerchief.', 'It’s a candle. It’s gone as brown as a kipper, and it’s been burned about halfway. There’s a square of cork still tied to it.'],
        say: [['Where did you get this?', ['“It was in his coat,” she says. “The Commander’s. He came home in February of 1851 with a book, and a cough, and that. He’d never say why, and he didn’t like to be asked.”']],
          ['That’s one of theirs.', ['“It is,” she says. “Sister Maud’s people made it. It was in the Commander’s coat when he came home, in February of 1851. He never could be got to throw it away.”']]] },
      { t: ['“You’ll have read his journal,” she says. “There’s a page that isn’t in it. He cut that out, and kept it with the candle.” She doesn’t need to look at it.', '“‘On the ninth night it came in to me,’” she says. “‘I had no fire left, and I had begun to talk aloud. It came in to the rocks, over the black water, alight. Nobody had sent it to me. I knew whose it was. I put it out, and I put it in my coat.’”'] },
      { t: ['She folds up the handkerchief, very small.', '“He said that it was the only light he ever knew of that went looking for anybody,” she says. “And that he’d stolen it. So you see that it isn’t ours. It’s been owing for some time.”'] }],
    leaf: ['2 February 1916. Nine sent out. There are three of the houses where nobody is coming home now. We asked Mother whether those should be left off. She looked at us, and we sent them.'] },

  { id: 'quiet', name: 'No bell', from: 'aunts', to: 'kirk', sky: 3, date: '13 February', leave: 17.75, mix: { cloud: 3, wind: 3, sea: 3 }, tide: [1, 0.9], out: [], away: ['kirk'],
    tease: '13 February. Nobody’s heard the bell on Kirk Holm since Tuesday.',
    before: [{ t: ['It’s Miss Thripp who tells you. “One can hear it from here when the wind’s in the east,” she says. “It’s been in the east since Tuesday.”', 'You wait for her to say the rest of it.', '“I don’t care to say what I’m thinking,” she says. “So I’ve packed you some soup.”'] }],
    beats: [{ at: 0.08, say: 'There are two candles in the straw now. You’ve put your coat over them.' }, { at: 0.35, say: 'You’re pushing the boat harder than you should, and it’s letting you.' }, { at: 0.55, omen: 'under' }, { at: 0.68, say: 'You keep thinking that you can hear it. It’s only the rigging.' }, { at: 0.8, say: 'There’s the holm. There’s a lamp on the dock. There’s no bell.' }],
    meet: ['ruth'],
    after: [
      { t: ['It’s Ruth Lorne who takes your rope. “I came over with the mail on Wednesday,” she says. “I found her on the floor, with hold of the bell rope. She’d not got the strength to pull it.”', '“It’s her chest. The doctor says that it could go either way. She told him that it always could.”'] },
      { t: ['Sister Maud’s in a bed by the stove, and there isn’t much of her. She looks at your hands first, to see what’s in them.', 'You give her the brown candle. She holds it for a long time. She smells it. She finds the knot with her thumb.', '“Twice round, and tucked under,” she says. “That’s how I was shown. So that’s how they did it.”'],
        say: [['When should I take them?', ['“When it’s still,” she says. “You’ll know the place. It’s where you stop being able to hear me.” Then she remembers.', '“Well,” she says. “Somebody had better go and ring, then.”']],
          ['You ought to be resting.', ['“I’m lying down,” she says. “I may be dying. I’ve never been so rested.” She turns her head towards the window.', '“It’s past the hour,” she says. “Somebody had better go and ring.”']]], },
      { ring: 1, t: ['The rope’s worn as smooth as the inside of a hand. You pull it and nothing happens. You pull it again, and it’s a good deal louder from underneath.', 'You think about whoever’s out there. Then you do the rest of them.', 'When you come back in, she’s asleep. Ruth says that she counted every stroke, and then she said, “Late.”'] }],
    leaf: ['2 February 1962. Nine sent out. I have kept the tenth, since I am told that we are to be modern. I read by it. It gives a very good light.', '14 March. Forty days of fog. Tonight I heard our own bell, a long way out on the water. All eleven of us were in the room. I have taken the candle down to the shore.'] },

  { id: 'outside', name: 'The one for outside', from: 'kirk', to: 'ward', sky: 4, date: '16 February', leave: 20, mix: { cloud: 1, wind: 1, sea: 1 }, tide: [1, 0.7], out: [], wait: ['ruth'], away: ['kirk'],
    tease: '16 February. It’s still.',
    before: [
      { t: ['The wind’s gone right down. Sister Maud’s had half an egg, and she says that it’s tonight.', 'Ruth carries the box to the water. There’s nothing in it now except straw, and one white candle, and one brown one.', '“I’m to ring,” says Ruth. “She’s told me how. She’s told me how eleven times.”'] },
      { t: ['You’d asked Sister Maud what you ought to say, when you put them in.', '“Nothing,” she’d said. “It isn’t a prayer, and it isn’t a payment. It’s so that it’s known that we know.”'],
        say: [['That we know what?', ['“That it isn’t empty,” she’d said, and she’d shut her eyes. “You’ve been out there. Don’t tell me that you thought it was empty.”']],
          ['What if they go out?', ['“Then they’ll have gone out,” she’d said, and she’d shut her eyes. “You aren’t being asked to keep them alight. You’re only being asked to put them there.”']]] }],
    beats: [{ at: 0.08, say: 'There’s the bell, behind you. She’s pulling too hard.', bell: 0.8 }, { at: 0.2, say: 'There it is again, very small. You wait for the next one, and there isn’t a next one.', bell: 0.22 }, { at: 0.27, say: 'This is the place. You stop thinking about the depth.' },
      { at: 0.3, candles: 1, say: 'You light the brown one first, because it’s waited longest. Then the white one. You put them over the side on their corks, and they stay up.' },
      { at: 0.36, omen: 'dark', lines: [[3, 'Every light’s gone out. All of them, at once.'], [9, 'No. Look behind you.'], [15, 'There are two left.'], [23, 'They’re back, every one of them, all along the coast.']] },
      { at: 0.55, say: 'They’re a long way behind you now, and close together. You can’t tell which is which.' }, { at: 0.86, say: 'One flash, and thirty seconds, and one flash. He knows that you’re coming.' }],
    after: [
      { t: ['Iain’s got a candle of his own in the kitchen window. It’s been lit since you left the holm.', '“I had the glass on you,” he says. “I saw you put them in. And then I lost every light there is. The Point, and the Farrow windows, and the lamp over my own head. All I had was those two.”'],
        say: [['Then it did happen.', ['“Twenty seconds,” he says. “I wasn’t frightened. No, I was. But it was like church, when you’re very small, and somebody very old comes in, and everybody stands up.”']],
          ['Were you frightened?', ['“Yes,” he says. He thinks about it. “I’d sooner have been there than not, though. It was like church, when you’re very small, and somebody very old comes in, and everybody stands up.”']]] },
      { t: ['“I’ll say this once,” says Iain. “I watched them for an hour. They didn’t go out. They went down. They didn’t tip over, and they weren’t swamped. They went straight down, the two of them, still lit, and I could see them for a long time.”', 'He puts the kettle on.', '“It’s very deep there,” he says.'] },
      { dawn: 32, t: ['The radio wakes you both at eight. It’s Ruth.', '“She’s sitting up,” she says. “She’s had the other half of the egg. She wants to know what you’ve done with her box.”'] },
      { t: ['When you take it back, the chapel book’s open on the table, and the ink’s still wet on this year’s line. At the bottom of the page, somebody in 1788 has copied out a psalm.', '“If I say, Surely the darkness shall cover me; even the night shall be light about me. Yea, the darkness hideth not from thee; but the night shineth as the day: the darkness and the light are both alike to thee.”'] }],
    leaf: ['2 February, this year. Nine sent out, by engine. Two for the outside. One was ours, and the other had been owing.'] },

  /* ----- The Wings of the Morning ----- */
  { id: 'single', name: 'A single', from: 'enough', to: 'farrow', sky: 1, date: '1 March', leave: 20, mix: { cloud: 2, wind: 2, sea: 2 }, tide: [1, 0.8], out: [], crew: ['daniel'],
    tease: '1 March. There’s a young man on the dock with a suitcase, and he wants to go a long way.',
    before: [
      { t: ['There’s a boat overdue. Ned tells you while he’s doing your rope. “The Wings of the Morning, out of Dunlin Bay. Five aboard. She went out on Thursday, and it’s Monday.”', '“They’ve had everybody looking,” he says. “I don’t say it’s bad. I say it’s Monday.”'] },
      { t: ['There’s a young man sitting on a suitcase at the end of the dock. He stands up when he sees you, and the suitcase falls over.', '“What’s the furthest you go?” he says.'],
        say: [['Where do you want to go?', ['“I don’t mind,” he says. “I’d just like it to be far.” He’s got the fare counted out in his glove already. He’s counted it out for every harbour on the list.']],
          ['Farrow, tonight.', ['“Is that far?” It’s off the edge of most people’s charts, you tell him.', '“That’s the one, then,” he says. He’s got the fare counted out in his glove.']]] },
      { t: ['He says his name’s Daniel. He doesn’t say the rest of it. He gets in and sits facing backwards.', '“That’s funny,” says Ned to you, quietly. “Father Colm’s in hospital with his hip. They were sending a new man over from the mainland, to go to Dunlin Bay and say something to the families. He should have been on this boat an hour ago.”', 'You both look at the suitcase.'] }],
    beats: [{ at: 0.1, say: 'There are lamps lit all along the front at Dunlin Bay. Daniel’s looking at the floor of the boat.' }, { at: 0.24, say: '“It was flat calm when I got in,” he says. It was. It isn’t now.' }, { at: 0.4, say: 'He’s asleep. The bow’s going right under, and he’s asleep with his head on a coil of rope.' }, { at: 0.56, omen: 'birds' }, { at: 0.8, say: '“Are we there?” he says. You tell him nearly. “No, I meant,” he says, and he doesn’t finish it.' }],
    meet: ['daniel'],
    after: [
      { t: ['Una takes your rope, and has a good look at what you’ve brought. “The harbour office has been on the radio,” she says. “They’ve lost a curate. They want to know if anybody’s seen one.”', '“What does he look like?” says Daniel.', '“They didn’t say,” says Una. “Wet, I should think.”'] },
      { t: ['He waits until she’s gone up the hill. Then he takes something out of his pocket, and shows it to you in the palm of his hand. It’s a white collar.', '“I’ve been a priest for five weeks,” he says. “I’ve done two christenings. They rang me up on Saturday and said that there were five families in a hall, and would I go and say something.”'],
        say: [['What would you say?', ['“That’s it,” he says. “That’s just it. I sat up all night with a notebook, and in the morning I went down to the harbour and asked for the other boat.”']],
          ['It’s the other way.', ['“I know which way it is,” he says. “I’ve been facing it all night.”', 'He puts the collar back in his pocket. “I had a notebook,” he says. “I wrote it all out. Then I read it.”']]] },
      { t: ['The wind gets up in the night, and doesn’t go down for a week. It isn’t like the other storms you’ve had out here. It goes round and round the island, like a dog that’s lost somebody.'] }],
    leaf: ['Dear friends, at such a time as this we naturally ask ourselves why. There are, I think, three things to be said. (All of this has been crossed out.)'] },

  { id: 'lots', name: 'As far as it goes', from: 'farrow', to: 'ward', sky: 2, date: '8 March', leave: 20, mix: { cloud: 2, wind: 3, sea: 3 }, tide: [-1, 0.8], out: [], crew: ['daniel'],
    tease: '8 March. Farrow isn’t far enough. He’d like to go on to Ward Rock.',
    before: [
      { t: ['The Wings of the Morning’s eleven days out. They’ve stopped looking. Nobody’s said so. It’s only that the boats have come in, and they haven’t gone out again.', 'Daniel’s been carrying peat for old Mrs Mair, who hasn’t asked him anything. He says that it’s been very hard to bear.'] },
      { t: ['“Is there anything past this?” he says.', 'You tell him that there’s Ward Rock.', '“And past that?”'],
        say: [['Nothing.', ['“Good,” he says. He says it as if it were a hotel.']],
          ['Three hundred miles of water.', ['“And then what?”', 'Norway, you suppose. He thinks about it. You can see him wondering what the priests are like there.']]] }],
    beats: [{ at: 0.1, say: 'He’s facing forwards tonight. You’re not sure that it’s an improvement.' }, { at: 0.24, squall: 1 }, { at: 0.6, say: '“It’s me, you know,” he says. “I’m not being fanciful. It follows me about. You could put me over the side.”' }, { at: 0.72, say: 'You tell him to pump. He pumps. He’s quite good at it.' }, { at: 0.86, say: 'One flash, and thirty seconds. “Oh,” says Daniel. “There’s somebody here, too.”' }],
    meet: ['daniel'],
    after: [
      { t: ['Iain Lorne comes down all 132 stairs, to see who’d be fool enough. He shakes hands. He looks at the suitcase for some time.', '“You’ll have come for the quiet,” he says.'] },
      { t: ['There’s soup. Daniel tells him all of it, much faster than he told you. Iain goes on cutting bread.', '“I rowed away from here once,” he says. “I’d a good reason. I’d all the best reasons. I got to the last rock there is, and I sat on it, and I’ll tell you for nothing that I’d never had so much company in my life.”'],
        say: [['He means the Hounds.', ['“He knows what I mean,” says Iain. “He’s read it. They make them read it.”', 'Daniel’s stopped eating. “If I take the wings of the morning,” he says, “and dwell in the uttermost parts of the sea.” Then he hears what he’s said.', '“That’s the boat,” he says. “That’s what they called the boat.”']],
          ['Say nothing.', ['It’s Daniel who says it, after a while. He says it to the soup. “If I take the wings of the morning, and dwell in the uttermost parts of the sea.” Then he hears what he’s said.', '“That’s the boat,” he says. “That’s what they called the boat.”']]] },
      { t: ['“Even there,” says Iain. “That’s how it goes on, isn’t it? Even there.” He puts the lid on the soup.', '“Well, you’re here now,” he says. “You can do midnight till four. It wants winding every two hours, and you don’t have to say a word to it.”'] }],
    leaf: ['Dear friends, I did not know your men. (Crossed out.) Dear friends, I wish I had known your men. (Crossed out, but not so hard.)'] },

  { id: 'deep', name: 'Something alongside', from: 'ward', to: 'kirk', sky: 3, date: '15 March', leave: 20, mix: { cloud: 1, wind: 1, sea: 2 }, tide: [1, 0.7], out: [], crew: ['daniel'],
    tease: '15 March. Daniel’s kept the light for a week. He’d like to ask somebody something.',
    before: [{ t: ['He’s got thinner, and there’s oil in the creases of his hands. He’s written seven nights in Iain’s logbook. They all say “lit”.', '“I’d like to talk to the old nun,” he says. “Only talk to her. I’m not saying that I’m going back.”', '“Nobody’s said that you were,” says Iain. He’s put the suitcase in the boat already.'] }],
    beats: [{ at: 0.12, say: '“It’s easier, a light,” Daniel says. “You don’t have to say anything to anybody. You just have to be there, and be awake.” He goes quiet after that.' }, { at: 0.3, omen: 'still' }, { at: 0.44, omen: 'under', lines: [[4, 'The depth’s dropping. There’s something coming up underneath you, and it isn’t in a hurry.'], [12, 'It breathes out, right beside the boat. It’s warm, and it stinks of fish.'], [20, 'There’s an eye. Daniel’s leaning over the side, and he’s looking at it, and it’s looking at him.']] }, { at: 0.72, say: 'He’s soaked, and he hasn’t said a word for a mile. “It knew who I was,” he says.' }, { at: 0.88, say: 'There’s the bell on Kirk Holm. Somebody’s well again, and pulling hard.' }],
    meet: ['daniel'],
    after: [
      { t: ['Sister Maud’s in her chair by the stove, with a rug on her knees that she plainly despises. She listens to all of it. She sniffs his coat.', '“Whale,” she says. “It’s a great nuisance, being looked at. I’ve never got used to it either.”'] },
      { t: ['“What was it that they asked you to do?” she says.', '“To go and say something.”', '“And what have you got?” He gives her the notebook. She reads every page of it, with her finger under the words. It takes her a long time, and nobody helps.'],
        say: [['Is it any good?', ['“It’s very well put,” she says. “I’d sooner be hit with a shovel.”']], ['He’s worked hard on it.', ['“I can see that he has,” she says. “You could put a roof on it.”']]] },
      { t: ['“When Job had lost everything, three friends came to see him,” she says. “And they sat down with him on the ground, seven days and seven nights, and none of them spoke a word to him. For they saw that his grief was very great.”', '“It’s the only sensible thing they did. Then they opened their mouths, and it’s taken thirty-five chapters and God in person to get it straight again.”', 'She gives him back the notebook. “You’ve done your seven nights,” she says. “You did them in the wrong house, that’s all.”'] }],
    leaf: ['Dear friends, I ran away. (This one hasn’t been crossed out. There’s nothing after it.)'] },

  { id: 'late', name: 'Dunlin Bay', from: 'kirk', to: 'nearly', sky: 4, date: '18 March', leave: 20.5, mix: { cloud: 2, wind: 1, sea: 1 }, tide: [-1, 0.8], out: [], crew: ['daniel'],
    tease: '18 March. It’s time to go to Dunlin Bay.',
    before: [{ t: ['He’s shaved, and there’s a cut on his chin. He’s sitting in the boat, facing forwards, an hour before you said.', '“Don’t say anything kind,” he says. “I’ll only get out again.”', 'Sister Maud’s come down to the dock on two sticks. She doesn’t say anything kind. She tells him that his bootlace is undone.'] }],
    beats: [{ at: 0.12, say: '“Which way’s the wind?” he says. It’s behind you. “It would be,” he says.' }, { at: 0.36, say: 'There’s something on the water, white and round. You bring it in with the boathook. It’s a lifebelt.' }, { at: 0.41, say: 'It says WINGS OF THE MORNING. Neither of you says so. Daniel holds it on his knees, as if it were somebody’s hat.' }, { at: 0.62, say: 'He’s putting his collar on, without a mirror. “Is it straight?” he says. It’s near enough.' }, { at: 0.84, say: 'There’s one big window lit at Dunlin Bay, low down, by the water. You can hear him breathing.' }],
    meet: ['daniel'],
    after: [
      { t: ['Ted Pascoe’s on the dock in his hotel jacket. He opens his mouth to welcome you to Dunlin Bay, and then he sees the collar, and what’s in Daniel’s hands. He takes his cap off instead.', '“They’re in the hall,” he says. “They’ve been in there three weeks. They go home to feed the hens.”'] },
      { t: ['There’s a stove, and an urn, and about thirty people. Five chairs have been left empty down one side, and nobody’s sitting in those.', 'Everybody looks at Daniel. You can see the notebook in his pocket. You can see him think about it.', 'He puts the lifebelt down by the stove, very gently. Then he takes off his coat, and picks up a tray, and starts to collect the cups.'],
        say: [['Pick up a tea towel.', ['He washes, and you dry. It’s a lot of cups. By the end of it there are four other people in the kitchen, and one of them’s telling him about a boy who could never keep his boots on.']],
          ['Sit down.', ['You find a chair by the door. After a while there’s a child asleep on your arm, and you don’t know whose. In the kitchen, somebody’s telling Daniel about a boy who could never keep his boots on.']]] },
      { t: ['It’s after midnight when an old woman in a green shawl stops in front of him. Her name’s Nan Tulloch. The boy with the boots is hers. He’s her grandson, Peter, and he’s sixteen.', '“Are you the priest?” she says.', '“Yes,” says Daniel.', '“You’re late.”', '“Yes,” he says.', 'She looks at him for a good while. Then she moves her knitting off the next chair.'] }],
    leaf: ['Peter (16). Boots. Sings when he thinks nobody’s there. Robbie. Takes sugar. Owes everybody money. Jim and Alec, brothers, not speaking, always sail together. Mr Laird. Never once late for his supper.'] },

  { id: 'four', name: 'The telegram', from: 'enough', to: 'nearly', sky: 0, date: '22 March', leave: 20.5, mix: { cloud: 1, wind: 1, sea: 1 }, tide: [1, 0.7], out: [], crew: ['daniel'], seek: { id: 'four', at: [9.9, 3.1], label: 'A light on the water' },
    tease: '22 March. You’ve been to Port Merrin for a board with five names on it.',
    before: [
      { t: ['The carver at Port Merrin’s done them in oak. Robert Shand. James Gow. Alexander Gow. William Laird. Peter Tulloch. There’s a space at the bottom, because he says that you always leave a space.', 'Daniel’s been four nights in the hall. He’s learned to knit, badly. He hasn’t made a speech.'] },
      { t: ['You’re casting off when a man comes running down from the harbour office, without his paper hat. He’s holding a telegram. He can’t get his breath.', '“It came on the 9th,” he says. “It was in the tray. It was under the other tray.”', '“PICKED UP BOAT FROM WINGS OF MORNING,” it says. “NO RADIO. BOUND NORTH FOR ICE. WILL LAND MEN MERRIN POINT ON RETURN ABOUT 22ND.” It doesn’t say how many.'],
        say: [['How many men?', ['“It doesn’t say,” he says. “I’ve read it and read it.” He sits down on a bollard.', 'Daniel’s put his coat over the board, so that nobody can see the names.']],
          ['The 22nd’s today.', ['“I know what today is,” he says. He sits down on a bollard. “It doesn’t say how many,” he says.', 'Daniel’s put his coat over the board, so that nobody can see the names.']]] }],
    beats: [{ at: 0.05, say: 'The moon’s full. If there’s anything on the water tonight, you’ll see it.' }, { near: 2.6, say: 'Daniel keeps standing up to look, and you keep telling him to sit down.' }, { near: 1.5, say: 'There’s a light {where}, low down. It’s a lantern. “Can you count them?” he says. You can’t yet.' }, { near: 0.5, say: 'It’s a ship’s boat, with oars out. Somebody in it’s singing, and somebody else is telling him to shut up.' },
      { tow: 0.35, say: 'Daniel’s counted them again. It’s still four.' }, { tow: 0.9, say: '“He went back for the lifebelt,” says Robbie Shand, across the water. “We’d a hold of him. And then we’d a hold of his boots.”' }, { tow: 1.5, say: 'Nobody’s singing now. You can see the big window at Dunlin Bay.' }],
    meet: ['daniel'],
    after: [
      { t: ['It’s Ted who sees them first. He doesn’t shout. He runs up to the hall in his good shoes, and there’s a moment when nothing happens at all, and then the door comes open and the whole village falls out of it.', 'You’ve never heard a noise like it. The Gow brothers are being kissed by the same aunt. Somebody’s ringing the hotel dinner gong.'] },
      { t: ['Nan Tulloch’s come as far as the top of the steps, with her knitting in her hand. She’s looking at each of the men in turn, quite politely. Then she looks behind them, at the boat.', 'Nobody’s told her. They’re all being held by somebody.', 'Daniel goes up the steps, and stands next to her.'],
        say: [['Go up with him.', ['You stand on her other side. She doesn’t cry. She says, “He’ll have had nothing on his feet.”', '“No,” says Daniel.']],
          ['Leave them be.', ['You can see them from the boat. You can’t hear what she says. You can see that Daniel doesn’t say anything, and that he goes on not saying it for a long time.']]] },
      { t: ['He comes down to you much later. The gong’s stopped. He gets into the boat and sits with his back to the village.', '“I was all right when it was all of them,” he says. “I knew where to sit.” He’s crying, and he’s so angry that he can’t find his handkerchief. “Four,” he says. “Why would you send back four?”', 'He isn’t asking you.'] }],
    leaf: ['Thank you for four. (Underneath, in different ink.) I don’t mean it yet. (And underneath that.) I do for Robbie.'] },

  { id: 'fire', name: 'The uttermost parts', from: 'nearly', to: 'kirk', sky: 1, date: '27 March', leave: 20.5, mix: { cloud: 1, wind: 1, sea: 1 }, tide: [1, 0.8], out: ['kirk'], crew: ['daniel', 'nan'],
    tease: '27 March, the night before Easter. Nan Tulloch wants to see where it was.',
    before: [
      { t: ['Daniel’s slept in your boat for five nights. He says that he’s left. He goes up to Nan Tulloch’s every morning to do her hens, and then he comes back and says it again.', 'Tonight she’s come down with him. She’s got her good shawl on, and a parcel.', '“Robbie’s marked the place for me,” she says. “It’s out past the Point, on the way to the nuns. I’d like to see it. I’m not going to do anything silly. I want to know what he was looking at.”'] },
      { t: ['“You’ll come,” she says to Daniel. It isn’t a question. “You needn’t say anything. You’re good at that.”'],
        say: [['There’s room.', ['She sits down in front, and puts the parcel on her knees. It’s a pair of boots.']], ['It’ll be cold out there.', ['“I should think so,” she says. She sits down in front, and puts the parcel on her knees. It’s a pair of boots.']]] }],
    beats: [{ at: 0.1, say: '“He’d have liked this,” Nan says. “Going out at night. He’d have been a dreadful nuisance.”' }, { at: 0.3, say: 'That’s Merrin Point, going by on the left. She’s never been past it before. She’s seventy-eight.' }, { at: 0.42, say: 'This is the place. There’s nothing to see. It’s only water, and it goes all the way down.' }, { at: 0.45, say: 'She unties the boots, and puts them over the side, one and then the other. She’s stuffed them with wool, for the cold.' }, { at: 0.5, say: '“Is he by himself?” she says. Daniel takes a long time. “Even there,” he says. “It’s all I’ve got. Even there.”' }, { at: 0.56, omen: 'fire' }, { at: 0.88, say: 'The light on Kirk Holm’s out. There’s nothing wrong with it. They’ve put it out on purpose.' }],
    meet: ['daniel', 'nan'],
    after: [
      { t: ['You feel your way up to the chapel by the wall. There are people in there, a good many of them. You can hear them breathing. Una’s here, and Mr Quill, and the Gow brothers. Nobody’s got a lamp.', '“It’s the one night we don’t keep a light,” says Sister Maud’s voice. “I’d like you to notice what it’s like.”', 'You notice. It’s the same dark that you’ve been in all winter. It’s very big, and it’s right up against your face.'] },
      { t: ['There’s a scrape. She’s got a flint, because a match would be cheating. It takes her nine goes.', 'Then there’s a flame, about as big as a fingernail. She lights the tall candle from it, and holds it out to Daniel. “You’ve to sing it,” she says. “Father Colm’s got one leg.”', '“I can’t sing,” says Daniel.', '“No,” she says. “I don’t suppose that you can.”'] },
      { t: ['He’s terrible. He gets a third of it wrong. Nobody minds. They’re lighting their candles, one from another, all down the chapel, and you can see their faces.', '“This is the night,” he sings, “of which it’s written: And the night shall be lit up like the day.”', 'Nan Tulloch’s got hold of your sleeve. She isn’t crying. She’s listening, very hard, as if it were a boat coming in.'],
        say: [['Do you believe that?', ['“I don’t know,” she says. “Ask me in the morning.” She holds her candle to yours until it catches.']], ['Say nothing.', ['“Well,” she says, after a time, “he’s here, anyway.” You don’t know which of them she means. She holds her candle to yours until it catches.']]] },
      { dawn: 32.5, t: ['In the morning, Daniel’s sitting on his suitcase at the end of the dock. He stands up when he sees you, and it falls over.', '“What’s the nearest you go?” he says.', 'You tell him that there’s a village with thirty houses, and a hall, and a woman who’s got nobody to knit for.', '“That’s the one,” he says. He’s got the fare counted out in his glove. And shouldn’t somebody be sorry for them, you think, for four men and one old woman, and also a great many hens?'] }],
    leaf: ['(There’s nothing on this page. He’s folded down the corner, so as to be able to find it again.)'] }
];
/* which trips belong to which story, and what you're reading in it */
const BOOKS = [{ name: 'The Long Watch', first: 0, n: 8, pages: 'the Commander’s journal' }, { name: 'The Candle Boat', first: 8, n: 6, pages: 'the chapel book' }, { name: 'The Wings of the Morning', first: 14, n: 6, pages: 'the curate’s notebook' }];
const leg = id => LEGS.find(q => q.id === id), at = id => LEGS.findIndex(q => q.id === id), LAST = LEGS.length;

/* ---------- how far you've got ---------- { leg: how many trips you've finished, pages: [the ids of trips you've earned a page on], unread: the trip you'd finished but not heard the end of } */
const KEY = 'enough.story'; let book = { leg: 0, pages: [], unread: '' }, now = '';
try { const b = JSON.parse(localStorage.getItem(KEY)); if (b && Number.isInteger(b.leg)) book = { leg: Math.max(0, Math.min(LAST, b.leg)), pages: Array.isArray(b.pages) ? LEGS.map(q => q.id).filter(id => b.pages.includes(id)) : [], unread: leg(b.unread) ? b.unread : '' }; } catch (e) {}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(book)); } catch (e) {} };
const bookOf = id => BOOKS.find(b => at(id) >= b.first && at(id) < b.first + b.n), legsOf = b => LEGS.slice(b.first, b.first + b.n), pagesOf = b => legsOf(b).filter(q => book.pages.includes(q.id)).length;
/* the trip to offer: the next one, or the last if you've finished them all */
const next = () => LEGS[Math.min(book.leg, LAST - 1)].id, reached = () => LEGS.slice(0, Math.min(book.leg + 1, LAST));
/* tied up at the end of a trip. Gives whether this earned a new page */
function settle(G) { const q = leg(G.story), i = at(G.story), own = !G.helped && G.run > 1, fresh = own && !book.pages.includes(q.id); if (fresh) book.pages = LEGS.map(k => k.id).filter(id => id === q.id || book.pages.includes(id)); if (i >= book.leg) { book.leg = i + 1; book.unread = q.id; } save(); return { own, fresh }; }
function read() { if (book.unread) { book.unread = ''; save(); } }

/* everything the game needs for a trip, starting from the buoys outside the harbour you leave */
const OUT = { ward: 'Ward Rock light is out.', hounds: 'The light on the Hounds is out.', kirk: 'Kirk Holm light is out.' };
function deal(id) {
  const q = leg(id), [x, y] = way(q.from).gate, notices = q.out.map(k => ({ kind: 'out', id: k, text: OUT[k] }));
  return { ...P.fixed({ to: q.to, night: 'own', sky: q.sky, look: { cover: 0.5, aurora: q.id === 'point' ? 0.5 : 0, frost: 0.4, sea: 1 }, hours: q.leave, notices, tide: { flow: q.tide[0], k: q.tide[1], top: q.leave } }, q.mix, { x, y }), by: 0, story: id };
}
/* the pages to show: what's said before a trip, or after it, with the page of the journal if you've just earned it */
const fill = (t, G) => t.map(s => s.replace('{clock}', clock(G.hours).replace(':', '')));
const before = id => leg(id).before.map(p => ({ ...p, stage: 'before' }));
function after(id, G, won) {
  const q = leg(id), out = q.after.map(p => ({ ...p, t: fill(p.t, G), stage: 'after' })); if (won) out.push({ stage: 'after', leaf: 1, t: q.leaf });
  const b = bookOf(id), n = pagesOf(b); if (at(id) === b.first + b.n - 1) out.push({ stage: 'after', end: 1, t: [`That’s the end of ${b.name}.`, n === b.n ? `You’ve read every page of ${b.pages}. They’re all in your logbook.` : `You’ve read ${n === 0 ? 'none' : n} of the ${b.n} pages of ${b.pages}. There’s one for each trip you make without the autopilot, and you can make any of them again.`, b.first + b.n >= LAST ? 'All three stories will still be here if you want to go back to them.' : b.first ? 'And there’s a third story, when you want one. It starts in March, with a man on a suitcase.' : 'You can go back to Ward Rock whenever you’re exploring. There’ll be somebody on the dock. And there’s another story, when you want one.'] }); return out;
}

/* ---------- on the way ----------
   once a frame. o: {now, busy, left: miles still to go, where}. Gives the next line, how long to leave it up and whether there's a bell with it, or the omen to start */
function watch(G, o) {
  const q = leg(G.story), b = q.beats[G.beat || 0]; if (!b || o.busy || G.omen || G.squall || o.now < (G.beatEnd || 0) || G.speed < 1) return null;
  const c = G.call, d = c ? dist(G.x, G.y, c.x, c.y) : 0; if (c && c.state === 'tow' && G.towAt === undefined) G.towAt = G.run;
  if (b.near) { if (c && c.state === 'tow') { G.beat = (G.beat || 0) + 1; return null; } if (!c || d > b.near) return null; }
  else if (b.tow) { if (G.towAt === undefined || G.run - G.towAt < b.tow) return null; } else if (G.run < b.at * G.miles) return null;
  if (b.omen && b.omen !== 'dark' && window.World.room(G.x, G.y) < (b.omen === 'ship' ? 480 : 200) && o.left > 1) return null;
  G.beat = (G.beat || 0) + 1; if (b.omen) return o.left < 0.5 ? null : { omen: b.omen, lines: b.lines }; if (b.candles) G.candles = [G.x, G.y]; if (b.squall) return { squall: 1 };
  const secs = Math.max(7, 3 + b.say.length / 13); G.beatEnd = o.now + secs + 1.5; return { say: b.say.replace('{where}', c ? o.where(bearing(G.x, G.y, c.x, c.y)) : ''), secs, bell: b.bell || 0 };
}

/* ---------- who's with you ---------- they sit in front of the wheelhouse, and stand by whoever's on the dock */
const SEATS = [[0.52, 2.38, 0.35], [-0.52, 2.38, -0.4]], STAND = [[-0.05, 6.3], [-0.4, 7.6]];
const aboard = G => { const q = leg(G.story); return [...q.crew || [], ...(q.seek && G.call && G.call.state === 'tow' ? [q.seek.id] : [])]; };
const ashore = G => { const q = leg(G.story); return (G.stage === 'after' ? q.meet : q.wait) || []; };
function scene(G, o, onDeck, onLand, lights) {
  const { t, calm, mat, mul4, living, mo, z } = o;
  /* the candles, on the water where you put them. kept: they stay lit whatever else goes out. They look brighter and further apart than they'd be, or you'd lose them */
  if (G.candles && G.phase === 'sail') { const [x, y] = G.candles, d = dist(G.x, G.y, x, y); if (d < 3) for (const i of [0, 1]) lights.push({ p: [x * M + i * (3 + d * 48) * (G.y - y) / (d || 1), y * M - i * (3 + d * 48) * (G.x - x) / (d || 1), 0.5 + (calm ? 0 : 0.12 * Math.sin(t * 0.9 + i * 2))], c: [1, .62, .24], k: (1.1 + (calm ? 0 : 0.14 * Math.sin(t * 7.7 + i * 3))) * (1 - d / 3.2), r: 3, soft: 90, kept: 1 }); }
  if (G.phase === 'sail') aboard(G).forEach((k, i) => { const [x, y, a] = SEATS[i]; onDeck('seat', 0, mat(x + Math.sin(a) * 0.06, y - Math.cos(a) * 0.06, z(x, y), a)); living('sit_' + k, mat(x, y, z(x, y), a), { t: t + i * 3.7, seed: 41 + i * 9, still: calm, pit: mo.pit, rol: mo.rol }, onDeck); });
  else if (G.phase === 'home') { const D = dock(G.to); ashore(G).forEach((k, i) => { const [x, y] = STAND[i], f = o.frame(D), at = o.apply(f, [x, y, 0]), look = Math.atan2(-(G.x * M - at[0]), G.y * M - at[1]); living(k, mat(at[0], at[1], at[2], look), { t, seed: 23 + i * 7, look: 0, still: calm }, onLand); }); }
}
const soon = G => { const q = leg(G.story), all = [...new Set([...(q.crew || []), ...(q.seek ? [q.seek.id] : [])])]; return [...all.map(k => 'sit_' + k), ...(all.length ? ['seat'] : []), ...(q.wait || []), ...(q.meet || [])]; };

/* Iain Lorne's on the dock at Ward Rock once he's been brought home: on the last trip, and ever after */
const finished = () => now ? at(now) >= 7 : book.leg >= 8, away = id => !!now && !!leg(now).away && leg(now).away.includes(id);
/* the next story you've got to, going round, or this one if there's no other */
const other = b => { const open = BOOKS.filter(q => !q.first || book.leg >= q.first), i = open.indexOf(b); return open[(i + 1) % open.length]; };
window.Story = { other, BOOKS, bookOf, legsOf, pagesOf, away, LEGS, TOTAL: LAST, leg, at, next, reached, settle, read, deal, before, after, watch, scene, soon, finished, get book() { return book; }, get now() { return now; }, set now(v) { now = v; } };
})();
