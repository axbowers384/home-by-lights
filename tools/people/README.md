# How the people were made

Needs Python with `bpy` (Blender 5.3), `numpy` and `scipy`, in this folder:

- `assets/human-base-meshes-bundle-v1.4.1/` from Blender Studio (CC0)
- `assets/rubber_boots/` from Poly Haven (CC0), as glTF
- an empty `shots/` folder, for the check pictures

Then `python3 head.py`, `python3 boot.py`, `./all.sh` (15 bodies, about 7 minutes) and `python3 pack_people.py`, which writes `models/people.bin` and `models/people.json`.
