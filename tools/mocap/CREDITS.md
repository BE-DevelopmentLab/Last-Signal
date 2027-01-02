# Where the recorded motion comes from

The people in the game move by recordings of real people, from the **Carnegie Mellon University Graphics Lab Motion Capture Database**, [mocap.cs.cmu.edu](http://mocap.cs.cmu.edu). Its questions and answers say: "The motion capture data may be copied, modified, or redistributed without permission." The database asks to be credited like this:

> The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217.

The copy used is the one Google DeepMind fitted to one skeleton for [dm_control](https://github.com/google-deepmind/dm_control) (Apache License 2.0). `cut.py` cuts it and fits it to our own people.

| Recordings (subject_trial) | Used for |
|---|---|
| 069_01, 035_10, 007_01, 016_15, 008_04, 007_12 | walking, slow to brisk |
| 016_35, 009_06, 127_08 | jogging, running, sprinting |
| 069_54 | walking backwards |
| 040_10, 040_11, 041_10 | standing and waiting |
| 077_02 | looking around |
| 026_07 | hands while talking |
| 139_17, 139_16, 140_01 | getting up off the ground, and backwards getting down (Unreal game, `stances.py`) |
