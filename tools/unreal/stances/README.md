# Changing between standing, kneeling and lying (Unreal game)

Brad, Jan 2, 2027, after playing 1.31: "the transitions from standing, kneeling, prone could be more natural and smooth."

`stances.json` holds three recordings of a person getting up from lying on their front, made by `tools/mocap/stances.py` (source and credit: `tools/mocap/CREDITS.md`). `clips.<name>.at[moment][joint]` is `[left, up, ahead]` in leg lengths (hip joint to ankle), 30 moments a second, joints named in `joints`. Forward is getting up; backward is getting down. They are a guide for where the body goes and when, not finished animations: the person held no rifle.

## What they do, in order

| | upB (quick) | upA (calm) |
|---|---|---|
| chest comes up on the elbows and hands | 0 to 0.7 s | 0 to 1.0 s |
| hips go up and back, knees come under | 0.7 to 1.2 s | 1.0 to 1.6 s |
| one foot is planted ahead (this is the kneel) | 1.2 to 1.9 s | 1.7 to 3.0 s |
| weight over the planted foot, legs push up | 1.9 to 2.5 s | 3.0 to 4.0 s |
| chest straightens last | after 2.5 s | after 4.0 s |

The parts start one after another and overlap. Mixing straight from one pose to the next moves everything at once, which looks stiff.

## How it should be built

1. **The ends stay.** The kneeling and lying poses, and the rules' heights and times, are not moved. Only the way between changes.
2. **Lying to kneeling to standing is one path** with one number on it, 0 to 2. C sets where it should end; pressed halfway, the body turns back from where it is, at the speed it has. No pose ever jumps.
3. **Hips follow the recorded path**; legs are worked out from hips and feet. A planted foot, knee or hand stays on its spot until it lifts.
4. **The right hand keeps the rifle** by its grip, muzzle ahead and clear of the ground. The left hand leaves it, takes weight on the ground while the hips move, and goes back last. With a pistol or empty hands the same.
5. **Standing to kneeling:** one step ahead with the left foot, hips down between the feet, right knee down last and softly. Up: weight ahead first, then both legs push.
6. **Going down is not getting up at the same speed backward:** quicker at the start, slowed by the left hand, and a small settling at the end.
7. **The view** follows the same path, eased, only because C was pressed. It must not bob with the steps of the change.
8. **Small differences** between people in speed and in which clip, from who they are, never from the game's chance.
9. **One function for others:** from the bones as they are now into the lying pose, for the falls of the weapons thread.
