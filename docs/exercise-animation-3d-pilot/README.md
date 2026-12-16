# Exercise animation pilot, 3D

A pilot for 3D exercise demos in 4Core: two CC0 MakeHuman bodies (male and female, athletic, plain training
clothes) posed in Blender from the same form specs as the [2D pilot](../exercise-animation-pilot), with every frame
checked on the real meshes. Pull-up, back squat and Romanian deadlift, both bodies, as looping MP4 (light and dark)
and GLB. **Every clip needs coach review.** Nothing here is used by the app yet.

Read [REPORT.md](REPORT.md) first. All six clips side by side: `out/grid-three-quarter-light.mp4` and
`out/grid-three-quarter-dark.mp4`; the side views: `out/grid-side-light.mp4` and `out/grid-side-dark.mp4`.

## What is here

| Path | What it is |
| --- | --- |
| `CHECKS.md` | Every rule, measured over every frame of every clip (generated). |
| `LICENCES.md` | Every asset and tool, with its licence as read from the asset’s own file. |
| `out/mp4/<exercise>.<body>.<camera>-<theme>.mp4` | 720 x 720 looping H.264 on the app’s light (`#F5F5F5`) and dark (`#151515`) backgrounds. |
| `out/grid-*.mp4` | The review grids. |
| `out/glb/<exercise>.<body>.glb` | Skinned, animated GLB: body, clothes, hair and kit, working muscles as `COLOR_0`. |
| `out/glb/motion/<exercise>.<body>.glb` | The skeleton and its animation only, for an app that ships each body once. |
| `out/measures/*.json` | Joints, angles and clearances measured at every frame (input to the checks). |
| `out/render-times.txt` | Seconds per frame and per clip, from the last render. |
| `out/library-match.tsv` | Our 215 exercises against MoveKit’s published exercise names. |
| `sources/` | MoveKit’s exercise names as listed on its site, and our exercise list. |
| `tools/` | Setup, body builder, poser and solvers, checks, renderer, exporters, video and grid scripts. |

The form specs, sources and 2D rules carry over unchanged from `../exercise-animation-pilot/specs` and
`../exercise-animation-pilot/tools/checks.ts`. The timing of each clip comes from that pilot’s keyframes.

`build/` (the `.blend` files) and `out/frames/` (transparent PNGs) are git-ignored: rebuild them with the commands
below.

## Commands

Run from this folder on a Mac. One-off setup (Blender, ffmpeg, MPFB and the CC0 asset packs, checksummed):

```bash
sh tools/setup.sh
```

Build the two bodies (seconds):

```bash
/Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup -P tools/make_bodies.py
```

Pose, measure and save one clip (seconds; the RDL takes about 40 s, as it settles the bar on the real legs):

```bash
/Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup -P tools/build_clip.py -- male back-squat
```

Check every clip and rewrite `CHECKS.md` (exits 1 if any rule fails):

```bash
python3 tools/checks.py
```

Render every clip and camera (about 2 hours on an M5 MacBook, see `out/render-times.txt`):

```bash
sh tools/render_all.sh
```

MP4s and grids:

```bash
sh tools/make_videos.sh          # add "grids" to remake only the grids
```

GLB for one clip, then the motion-only version:

```bash
/Applications/Blender.app/Contents/MacOS/Blender -b build/back-squat.male.blend -P tools/export_glb.py -- $PWD/out/glb/back-squat.male.glb
```

```bash
/Applications/Blender.app/Contents/MacOS/Blender -b build/back-squat.male.blend -P tools/export_glb.py -- $PWD/out/glb/motion/back-squat.male.glb --motion-only
```

Library match against MoveKit (after `bun tools/our_exercises.ts` if the library changed):

```bash
python3 tools/library_match.py
```

## How a clip is made

1. `make_bodies.py` builds each body with MPFB’s `game_engine` rig and dresses it.
2. `pilot3d.py` solves every frame from the 2D keyframes’ timing: two-bone IK for legs and arms, knees steered over
   the toes, feet placed flat on the floor by the shoe soles, hands closed round the bar (each finger joint curls
   until it meets the bar), trunk lean solved so the bar stays over the midfoot (squat) or the arms swung until the
   bar meets the real, clothed legs (RDL).
3. It measures every frame on the deformed meshes and writes `out/measures`. `checks.py` applies the rules.
4. Studio: Cycles, transparent film with a shadow-catcher floor, three soft area lights (only the key casts
   shadows), cameras at a three-quarter front angle and from the side. The working muscles are tinted Performance
   purple (`#8E2DE2`) from the bone weights: stronger on skin than on dark cloth.
