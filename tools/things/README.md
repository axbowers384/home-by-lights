# How models/ is made

These build the cargo, the sheep and geese, and the loose things on the docks, from scanned models. The game doesn't need any of this to run.

1. Put the scans in a folder, and name it in `SCANS`: `m/<name>/<name>.gltf` for Poly Haven's models (1k glTF) and `tex/<name>-c.jpg`, `-n.jpg` and `-r.jpg` for its materials. The names used are in `build.py` and `sack.py`. Name a copy of Microsoft's Rocketbox library in `ROCKET` for the sheep and the goose.
2. In a working folder with `raw/` and `tex/` in it, run `python drawn.py` for the few pictures that are drawn and not photographed: the mackerel, the biscuit tin, the barometer, the bottle's label, brown paper and ticking.
3. `python build.py <kind>` for each kind (Python with Blender's `bpy`). Sacks and the sheet in the laundry basket are real folds: Blender lets the cloth fall. Each writes `raw/<kind>.json` and `.bin`. Add a file name to get a picture too.
4. `python paint.py` makes the painted steel, then `python ships.py <kind>` does the passing ships and `python boats.py <kind>` the buoys, small boats, posts and lamps, in the same way. `python trees.py <kind>` grows the wind-bent trees, spruces, gorse and hedge from rules, with nothing scanned.
5. `node pack.mjs raw <meshoptimizer/index.js> <the game>/models` puts the shapes in `pack.bin`, and `python pics.py <the game>/models` makes the pictures.

`models/people.*`, `models/faces/` and `models/folk/` are made elsewhere: see `tools/people/`.
