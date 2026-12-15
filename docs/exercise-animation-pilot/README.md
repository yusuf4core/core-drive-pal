# Exercise animation pilot

A pilot for animated exercise demos in 4Core: an original 2D figure driven by joint-angle keyframes, 10 exercises
keyed from researched form specs, every frame checked automatically, exported as looping MP4 and Lottie.
**Every clip needs coach review.** Nothing here is used by the app yet.

Read [REPORT.md](REPORT.md) first. The 10 clips side by side: `out/review-grid-light.mp4` and `out/review-grid-dark.mp4`.

## What is here

| Path | What it is |
| --- | --- |
| `specs/<id>.md` | Form spec per exercise: positions, joint angle ranges, bar or hand path, tempo, faults, checks, sources. |
| `keyframes/<id>.json` | The joint-angle keyframes each clip is drawn from (generated, 0.5 to 3.4 KB each). |
| `keyframes/captures/` | Keyframes made from video by `video_to_keyframes.py` (a worked example). |
| `CHECKS.md` | Every rule, measured over every frame of every clip (generated). |
| `out/mp4/<id>-<theme>.mp4` | 540 x 540 looping H.264, light and dark backgrounds. |
| `out/lottie/<id>-<theme>.json` | 540 x 540 Lottie, transparent, light and dark colours. |
| `out/review/<id>-<theme>.png` | Stills from the middle of each phase, for review. |
| `out/coverage.json` | Every library exercise mapped to a base movement. |
| `preview.html` | Lottie next to MP4 for every clip, light and dark. |
| `tools/` | The rig, exercise definitions, checks, renderers, video script and tests. |

## Commands

Run from this folder. Needs Bun, and ffmpeg for MP4 (`brew install ffmpeg`).

```bash
bun install
```

Rebuild keyframes, checks, MP4, Lottie, review stills and grids (about 6 minutes, most of it writing PNG frames):

```bash
bun tools/build.ts
```

Everything but the videos (seconds):

```bash
bun tools/build.ts --no-video
```

Tests: every clip passes its rules, committed keyframes are current, and the video script recovers a known squat.
They also run with the repo's `bun test`.

```bash
bun test tools/pilot.test.ts
```

Library coverage:

```bash
bun tools/coverage.ts
```

Preview Lottie against MP4:

```bash
python3 -m http.server 8791
```

Then open http://localhost:8791/preview.html.

## Real movement from video

`tools/video_to_keyframes.py` runs MediaPipe Pose offline on a side-on phone video, measures the same joint angles the
rig uses, fills gaps, smooths them (zero-phase, 4 Hz by default), trims to one rep, blends the end into the start so it
loops, and writes keyframes in the same format. Film with the phone on a tripod at hip height, 3 to 4 m away, square-on
to the side.

```bash
python3 -m venv .venv && .venv/bin/pip install -r tools/requirements.txt
```

```bash
.venv/bin/python tools/video_to_keyframes.py detect squat.mov landmarks.json
```

```bash
python3 tools/video_to_keyframes.py angles landmarks.json keyframes/captures/squat.json --id back-squat --start 1.2 --end 5.4 --loop
```

```bash
bun tools/build.ts --keyframes keyframes/captures/squat.json --as back-squat
```

The last step draws the capture with that exercise's kit and runs the same checks on it.

## How the figure works

- `tools/rig.ts`: segment lengths for a 180 cm figure, forward kinematics from joint angles, two-link IK, and the angle
  conventions (written at the top of the file; the video script uses the same ones).
- `tools/exercises.ts`: each exercise as key positions plus constraints solved every frame (foot planted, bar over the
  midfoot, hands on the bar). The solved angles are baked to keyframes; nothing downstream reads anything else.
- `tools/scene.ts`: the look. Rounded capsules, a neutral body, the near arm a step lighter so it reads across the
  trunk, far limbs pale, working muscles in the Performance colour (secondary muscles at 45%). The barbell is an
  end-on ring so the body shows through it.
- `tools/render.ts`: one scene, two outputs: SVG frames for MP4, and a Lottie with one layer per body segment.
