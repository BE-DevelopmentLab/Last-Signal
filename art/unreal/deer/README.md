# The deer for Unreal

Our own deer (`art/models/deer.glb`), joined with its antlers, with movements made by `art/blender/deer_moves.py`. 30 pictures a second, all in place (no root motion), feet on the ground at 0. It faces -Y in Blender; 1.46 m long, 1.54 m high with antlers.

| File | What | Loops | Speed that fits the feet |
|---|---|---|---|
| `SK_Deer.fbx` | mesh and skeleton, one material | | |
| `A_Deer_Graze` | 8 s, head down | yes | 0 |
| `A_Deer_HeadUp` | 0.6 s, from grazing to looking | no | 0 |
| `A_Deer_Look` | 5 s, alert, looks to both sides | yes | 0 |
| `A_Deer_Walk` | 0.9 s | yes | 1.1 m/s |
| `A_Deer_Run` | 0.43 s, bounding, tail up | yes | 9.7 m/s |
| `A_Deer_Fall` | 3 s, hit, falls on its side and stays | no, hold the last picture | 0 |

`T_Deer_ORM`: occlusion in red, roughness in green, metal in blue. `T_Deer_Normal` is for OpenGL: flip its green channel in Unreal. After import check that it is 1.46 m long, not 100 times that or a hundredth.
