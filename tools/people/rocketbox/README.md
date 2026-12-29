# How the photographed people were made

They come from Microsoft's Rocketbox library (github.com/microsoft/microsoft-rocketbox, MIT licence). Needs Python with `bpy` (Blender 5.3), `numpy`, `scipy` and `pillow`, and a copy of the library. Change the paths at the top of `export.py` and `bake.py` to suit, and make an `out/` folder here.

1. `python3 export.py <avatar>` for each name in `names.txt`: corners, bones and weights.
2. `python3 clips.py m` and `python3 clips.py f`, then `python3 packclips.py`: the recorded movements, into `models/folk/moves.bin`.
3. `python3 bake.py <avatar> <short name>` for each line of `names.txt`, twice over, because the hats are fitted using everybody's heads: the files in `models/folk/`.

`folk.js` says how the files are laid out, and who plays whom.
