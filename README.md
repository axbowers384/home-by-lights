# Home by the Lights

A sailing game for the browser, by night and by day. You're in a small boat with a compass, a paper chart and a list of lights. Time a lighthouse's flash, find its rhythm in the list, draw its bearing on the chart, and cross two lines to find out where you are. Then sail home, or switch on the autopilot and watch the sea.

![The view from the wheelhouse: two passengers and a goose on the foredeck, and a harbour town ahead](preview.jpg)

There are six ways to play:

- **Story:** *The Long Watch*, eight trips in order, with one thing to do next each time. Each trip opens with what's happened so far. The autopilot can finish it. Finding your own way earns a page of a journal on each trip. When it's finished there's a second story, *The Candle Boat*, in six trips, and then a third, *The Wings of the Morning*, in six.
- **Deliveries:** five nights of carrying goods and passengers between seven harbours for money, with people whose stories go on from night to night. **Choose jobs for me** picks a load. It saves in the browser each time you reach a harbour. You can also buy creels (lobster pots), drop them anywhere, and haul them later.
- **Single trip:** one trip to a harbour you choose, at the time of day you choose (dawn, day, evening, dusk or night), in the weather you choose. Pick a ready-made night, or **Mix your own**: five steps each of cloud, haze, wind, sea, and rain, sleet or snow, with the moon you like. **Randomize** picks a mix for you. It can stay the same, get worse, clear up or keep changing on the way.
- **Lighthouse:** keep the light on Ward Rock for a night. (It's a different winter from the stories.) You're up on the gallery with a hand lamp. Look out for ships, write down what each one is and which way she's going, and shine the lamp at any that are coming at the rocks. There are five nights, about six minutes each.
- **Explore:** no destination and no deadline. Start from any harbour, in any weather, and go where you like. There are twelve things to find, some by following clues across the chart, and a logbook that remembers them in the browser. There's somebody to talk to on every dock. You always have a letter aboard for somebody, so there's always somewhere to go, and if you find your own way there they'll read it out to you. **Landings** lists every harbour, and the autopilot takes you to the one you pick.
- **Challenges:** thirteen set trips, the same every time, with stars to win, and **Today's trip**, which is picked by the date and is the same for everybody that day. You get one star for arriving, even on the autopilot. The rest are for things like being on time and finding your own way.

**The outer sound:** the chart runs on east of Merrin Point to Farrow, Kirk Holm and Ward Rock, for single trips and exploring. In `world.js`, `INNER` is the old eastern edge. Deliveries stays west of it, so its saves don't depend on the new water.

On any of these except Challenges, you may see a red flare, or a light where the chart shows nothing. Somebody's in trouble. Go to them and tow them in, or carry on and another boat will reach them.

"Show me how to play" is a guided first trip.

On the title screen, drag or use the left and right arrow keys to look round. The sea, the wind and a distant harbour bell start at your first click or key press, because browsers keep a page silent until then. **Mute sound** (or M) turns them off, and the radio waits until you open it.

**Record**, on the title screen, keeps the miles you've sailed and twenty-six marks for things worth having done.

**Settings** has volumes, brightness, how fast the view turns, and switches for the swaying, for people in trouble and for things nobody can explain. **Save a copy** there puts everything the game remembers into a file, and **Use a saved copy** puts it back, on this computer or another.

There are three views, on buttons at the top left (or press V):

- **Wheelhouse:** you're at the wheel. Press **Look at chart** (or C) and the chart and the list of lights are on the table. This needs a window at least 861 pixels wide and 560 high.
- **Boat only:** the open boat, with nothing in the way.
- **Chart:** the chart and the list stay on screen.

Wheelhouse and Boat only have a **small map** in the corner, with the shape of the land, the way you're pointing and the way you're looking. It puts you where you think you are, not where you really are, and until you've marked a position it doesn't put you anywhere. Click it to open the chart. N hides it.

Every harbour has a channel marked by small lights, red on the left and green on the right as you go in. Close to a harbour, a marker shows the way in, and **Steer for the way in** follows it for you. If you head for land, the boat warns you and then stops short of it.

## Running it

There's nothing to install or build. It's plain HTML, CSS and JavaScript, with no libraries. To run it on your own machine:

```
python3 -m http.server
```

Then open http://localhost:8000.

## Putting it on GitHub Pages

1. Create an empty public repository called `home-by-lights`.
2. Push this folder to it:
   ```
   git remote add origin https://github.com/axbowers384/home-by-lights.git
   git push -u origin main
   ```
   Or use "uploading an existing file" on GitHub and drag everything in. That leaves the history behind.
3. In Settings → Pages, choose "Deploy from a branch", then `main` and `/ (root)`.

It will appear at https://axbowers384.github.io/home-by-lights/ after a minute or two.

If you host it anywhere else, change the two addresses near the top of `index.html` (`og:url` and `og:image`), so that shared links show the right picture.

## What's in each file

| File | What it does |
| --- | --- |
| `index.html`, `style.css` | The page, its text and its layout |
| `game.js` | The boat, bearings, steering, the autopilot, the lesson, arrivals |
| `squall.js` | Squalls: the warning, where the storm is as it comes over you, the weather it brings, and what it costs to be caught. `squall()` in `fine.js` draws the cloud and the rain under it |
| `pilot.js` | The pilot book: a page for each place you pass, shown on quiet stretches |
| `record.js` | Your record: miles, and the marks you've won |
| `settings.js` | Settings, and saving a copy of your progress |
| `world.js` | The islands, depths, lighthouses, harbours, the way in to each one, and tide |
| `chart.js` | The printed chart and the pencil marks on it |
| `mini.js` | The small map in the corner of Wheelhouse and Boat only |
| `passages.js` | Single trips: destinations, the weather mixer and how weather changes on the way, faulty lights |
| `quests.js` | Challenges: the thirteen trips, today's trip, their stars and the record of what you've won |
| `story.js` | The stories: their twenty trips, everything said in them, and how far you've got |
| `round.js` | Deliveries: the jobs, the pay and the story that runs through them |
| `creels.js` | Creels in Deliveries: where you can drop one, what's in it, and what it sells for |
| `route.js` | Finds a safe way by water for the autopilot and Plot course |
| `radio.js`, `songs.js`, `chant.js` | The radio, the notes it plays, and what's sung on the Chapel station |
| `sound.js`, `sounds/` | Sea, wind, rain, hull, engine, foghorn, harbour bells, birds and seals. The recordings in `sounds/` load after the first click and take over from sounds made in `sound.js`, which stay if they can't be had. `GAIN` sets how loud each one is |
| `fine.js`, `water.js`, `models.js` | The full-detail picture |
| `materials.js`, `materials/`, `light/` | Photographs of wood, stone, slate, metal, rock and snow for the full-detail picture, and the wheelhouse's light, worked out ahead of time. If they can't be loaded, the game draws its own patterns |
| `models/` | Real models for the full-detail picture: the cargo, the sheep and geese, barrels, crates, lanterns, a lifebuoy, binoculars and so on, and the buoys, moored boats, passing ships, posts, lamps, trees and bushes. `tools/things/` made this folder, in Blender. The light picture, and anything not loaded yet, uses the plainer ones drawn in `props.js` |
| `tools/` | Scripts that made the two folders above. The game doesn't need them |
| `props.js` | Models of everything that moves: cargo, people, animals, ships and the wheelhouse |
| `shade.js` | Shadows in full detail: from the sun or moon, near and far, and from every lamp, lantern and the searchlight. It says what gets in the way of each light; `fine.js` draws it |
| `folk.js`, `models/folk/` | The people, in full detail: photographed faces and clothes, and recorded movement. `WHO` says who plays whom, and what they wear. `tools/people/rocketbox/` made the files, in Blender |
| `people.js` | Plainer people, for when `folk.js` can't load its files. It takes the bodies, faces, coats and boots in `models/people.*`, and gives each person their own face, build, hair and clothes. The skin of their faces is in `models/faces/`. `tools/people/` made those files, in Blender |
| `beasts.js` | Close-up models of the wild animals that come nearest to the boat |
| `figures.js` | Close-up models of the animals, and plainer people for when `people.js` can't load its files |
| `life.js` | Where those things are: the other boats and their lights, your deck, the landings |
| `crew.js` | Loading and unloading: the dockhands who carry the cargo, and passengers walking on and off |
| `finds.js` | Exploring: what there is to find, the clues to it, the tide going up and down, and the logbook |
| `keep.js` | Lighthouse: keeping the light on Ward Rock for a night |
| `post.js` | Exploring: the letters you carry from dock to dock |
| `calls.js` | People in trouble at sea: flares, lanterns, and towing them in |
| `wild.js` | Animals, and other people out on the water: what they look like, when you meet them, and the notes on them in the logbook |
| `omens.js` | Things that happen on a crossing that nobody can explain, and the notes on them in the logbook |
| `talk.js` | Exploring: the people on the docks, and everything they say |
| `voice.js`, `voices/` | The dock people speaking those lines aloud. If you change what somebody says, run `node tools/voices/list.js` and then `tools/voices/make.py` to record the new line; until then it's only written |
| `vault.js` | The clouds in full detail: heaps of vapour with real depth that the sun or moon shines through, worked out a patch of sky at a time |
| `air.js` | How the boat rides the waves, and rain, snow, spray and wet windows |
| `sea.js` | The light picture, for slower machines |
| `sky.js` | The stars, planets and moon for the five nights |

#### Time of day

It's midwinter at 58° north: the sun comes up at about nine, never gets higher than about ten degrees, and sets at about a quarter to four. `sunDir`, `sunLight`, `sunColour` and `sunUp` in `sea.js` work that out from the hour, and both pictures use them. When the sun's up it takes the moon's place in the shaders: `uMoon` points at it, `uLit` is how strong it is, `uKC` its colour and `uSunny` how far it's day. The lights stay lit all day, but paler. `WHENS` in `passages.js` says when each choice sets out, and `ERRANDS` what the trip's for. Challenges and story trips have a time of their own (`leave`), and `STARTS` in `round.js` says when each night's Deliveries begin. Exploring goes right round the clock.

## Changing a name

Place names are in `world.js` (`LIGHTS` and `PLACES`), on the chart in `chart.js` (`NAMES`), on the small map in `mini.js` (`NAMES`), and in the text of `passages.js`, `round.js`, `radio.js`, `game.js` and `index.html`. Change only the text. The short ids such as `enough` and `biscuit` are left over from earlier names, and the code and saved games depend on them.

## Credits and licences

- **Star positions:** from Olaf Frohn's d3-celestial data (BSD 3-Clause). The licence is in `sky.js`.
- **Piano music and carols:** Satie, Debussy, Fauré, Brahms, Mendelssohn Op. 30 No. 6, Joplin and the carols, from scores in the Mutopia Project (mutopiaproject.org) that their engravers gave to the public domain. Mendelssohn's Op. 19 No. 6 was engraved by Ryan Prince, CC BY 4.0, and converted to notes here.
- **Fiddle tunes:** from *Ryan's Mammoth Collection* (Boston, 1883), with a piano part added.
- **Photographed surfaces:** from Poly Haven (polyhaven.com), CC0. The file names in `materials/` are the names they have there.
- **Real models:** also from Poly Haven, CC0, made lighter for the game, and some put together from several (`tools/things/build.py`, `ships.py` and `boats.py` have the names they have there). The buoys are cut from one real buoy, repainted; the ships and rowing boats were built for the game and painted with Poly Haven's photographs of rust, old paint and wood. The sheep and the geese are from the Microsoft Rocketbox avatar library, copyright (c) 2020 Microsoft, MIT licence (`models/folk/LICENSE.txt`), smoothed and posed for the game.
- **People:** from the Microsoft Rocketbox avatar library, copyright (c) 2020 Microsoft, MIT licence (`models/folk/LICENSE.txt`), with their recorded movements. Made smaller for the game, their clothes dyed, and given hats. The plainer people that stand in for them are built on the Human Base Meshes by Blender Studio (studio.blender.org), CC0, changed a good deal: posed, dressed and given faces of their own. Their skin is from the photographed skins that came with MakeHuman 1.1.1, each marked public domain (CC0), fitted to these heads in `models/faces/`. The wool is Poly Haven's; its creases are from a cloth simulation made for the game.
- **Voices:** made by a computer with Kokoro (Kokoro-82M by hexgrad, Apache 2.0). They're its ready-made voices, with the pitch changed a little.
- **Sounds:** recordings from Freesound (freesound.org), all CC0, cut into loops and single calls for the game: sea 243665, water along the hull 360631, wind 481139 and 117611, rain 56311 and 161705, engine 791977, gulls 538015 and 538016, geese 407490, seals 176282, creaking 438354, footsteps 881591. The numbers are Freesound's. The harbour bells, foghorns and everything stranger are made by the game.
- **Fonts:** Old Standard TT, Sofia Sans Semi Condensed and Kalam (SIL Open Font License), loaded from Google Fonts.

The islands, people and lights are invented. Don't navigate by them.
