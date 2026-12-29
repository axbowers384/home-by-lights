# How the people were made

Needs Python with `bpy` (Blender 5.3), `numpy` and `scipy`, in this folder:

- `assets/human-base-meshes-bundle-v1.4.1/` from Blender Studio (CC0)
- `assets/rubber_boots/` from Poly Haven (CC0), as glTF
- an empty `shots/` folder, for the check pictures

Then `python3 head.py`, `python3 boot.py`, `./all.sh` (15 bodies, about 7 minutes) and `python3 pack_people.py`, which writes `models/people.bin` and `models/people.json`.

## Faces

`faces/` lays photographed skins over the game's head. It needs MakeHuman 1.1.1's data unpacked in `faces/x/` (the Ubuntu package `makehuman-data`) and its skins, the `*_diffuse*.png` files marked public domain, copied beside the scripts as `<age>_<light|dark>skinned_<sex>_diffuse.png`. `bake.py` works out which spot on the photograph belongs where, and `paint.py <names>` makes the pictures. Only the pictures are used: MakeHuman's own shapes have another licence and aren't in the game. The order and average colours are in `FACES` in `materials.js` and `people.js`.

## Creases

`python3 crease.py 1 170 32 70`, then `crease_tile.py 1` and `crease_pack.py`, push a square of cloth together, make it repeat, and write `materials/wool.webp` and `wool-n.webp`.
