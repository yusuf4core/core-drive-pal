# 3D exercise animation pilot: report

**Status: every clip needs coach review.** All 102 automatic rules pass on every frame (`CHECKS.md`), but the
rules only test what the written specs say. A coach has not watched these.

## What was made

Three exercises on two bodies, from the 2D pilot’s form specs and timing:

| Exercise | Views | Frames (30 fps, loops) | Rules |
| --- | --- | --- | --- |
| Pull-up (real overhead bar, overhand grip) | Three-quarter front | 114 (3.8 s) | 14 |
| Back squat (high bar) | Three-quarter front, side | 123 (4.1 s) | 18 |
| Romanian deadlift | Three-quarter front, side | 144 (4.8 s) | 19 |

Bodies: MPFB (MakeHuman for Blender) with CC0 assets: one male, 1.82 m, one female, 1.60 m, both muscular and lean,
in a plain T-shirt and shorts or a sports top and leggings, plain trainers, no logos (every clothes texture is
replaced with one flat colour). Licences, each read from the asset’s own file: `LICENCES.md`.

What holds the motion to the specs:

- **Feet on the floor:** soles placed on the floor by the shoe mesh, every frame. Ankle and ball of the foot move
  0.0 cm over the clip.
- **Hands on the bar:** the hand is placed on the bar, then each finger joint curls until it meets the bar, so the
  grip closes round it. The closest skin sits 0 to 0.6 cm inside the bar surface (skin touching, a few millimetres of
  squash). On the pull-up the hand stays fixed on the bar and the wrist bends, as it does when hanging.
- **Squat:** knees track over the toes (15° toe-out), the trunk lean is solved each frame so the bar stays over the
  midfoot, the bar sits on the upper traps 0.4 to 1.5 cm from the shirt.
- **RDL:** straight arms swung back until the bar is 0.5 cm off the real, deformed, clothed legs, frame by frame,
  so it slides down the thighs to below the knee (measured -0.4 to 1.4 cm from the legs).
- **Pull-up:** dead hang (elbow 6.5°) to chin 3 cm over the bar; shoulders move behind the bar while the face passes
  it, so the head clears it (by 0.7 cm at the closest, male).
- **Tint:** the working muscles (squat: quads, glutes, adductors; RDL: hamstrings, glutes, erectors; pull-up: lats,
  biceps, upper back) are tinted Performance purple from the rig’s bone weights, stronger on skin than on dark cloth.

The camera is a three-quarter front view (36° round from the front, slightly above), so grip width, knee tracking
and back position all show; the squat and RDL also have a side view, with the near plate ghosted so it doesn’t hide
the lifter.

## Files, sizes and render times

Rendered with Cycles on this Mac’s GPU (Apple M5, Metal), 720 x 720, 16 samples with denoising, transparent
background. Every view was rendered once and composited onto the app’s light (`#F5F5F5`) and dark (`#151515`)
backgrounds. The MP4s are H.264, 30 fps, and loop: the last frame meets the first.

| Exercise | Body | View | Frames | s per frame | Render (min) | MP4 light | MP4 dark |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Back squat | Male | Three-quarter | 123 | 5.6 | 11.6 | 133 KB | 125 KB |
| Back squat | Male | Side | 123 | 5.9 | 12.1 | 96 KB | 82 KB |
| Romanian deadlift | Male | Three-quarter | 144 | 6.2 | 14.9 | 145 KB | 137 KB |
| Romanian deadlift | Male | Side | 144 | 6.8 | 16.4 | 118 KB | 92 KB |
| Pull-up | Male | Three-quarter | 114 | 5.0 | 9.4 | 94 KB | 90 KB |
| Back squat | Female | Three-quarter | 123 | 7.0 | 14.4 | 111 KB | 110 KB |
| Back squat | Female | Side | 123 | 8.2 | 16.8 | 89 KB | 74 KB |
| Romanian deadlift | Female | Three-quarter | 144 | 5.7 | 13.6 | 126 KB | 124 KB |
| Romanian deadlift | Female | Side | 144 | 6.3 | 15.0 | 113 KB | 87 KB |
| Pull-up | Female | Three-quarter | 114 | 7.9 | 15.1 | 76 KB | 76 KB |
| **All 10 views** | | | **1,296** | **6.4 average** | **139 (2.3 h)** | **1.1 MB** | **1.0 MB** |

The spread in seconds per frame (5.0 to 8.2) is mostly the machine doing other work at the same time, not the
clip. Posing, solving and measuring a clip in Blender takes about 26 s; compositing and encoding all 20 MP4s about
18 s.

Review grids (labelled, every clip “Needs coach review”): `out/grid-three-quarter-light.mp4` (332 KB),
`-dark.mp4` (353 KB), `out/grid-side-light.mp4` (181 KB), `-dark.mp4` (170 KB).

GLB:

| File | Size | What is in it |
| --- | --- | --- |
| `out/glb/<exercise>.<body>.glb` | 1.96 to 1.98 MB (male), 2.35 to 2.36 MB (female) | Body, clothes, hair, kit, animation. 1024 px skin, 512 px other textures, Draco meshes. Working-muscle mask as `COLOR_0`, so an app can tint it in its own colour (and switch it for dark mode). |
| `out/glb/motion/<exercise>.<body>.glb` | 84 to 88 KB | The skeleton and its animation only. |

The first GLB export, with MPFB’s shape keys and full 4096 px textures, was 12.7 MB per clip. The split matters for
an app: each body is about 2 MB once, then each exercise is under 90 KB.

## What 70 base movements in both bodies would take

The 2D pilot mapped our 215 exercises to 70 base movements (`../exercise-animation-pilot/out/coverage.json`).

Assuming each base gets a three-quarter view and about half also need a side view (1.5 views), at this pilot’s
average of 130 frames:

| | For 70 bases, 2 bodies | Notes |
| --- | --- | --- |
| Frames | about 27,300 | 70 x 2 x 1.5 x 130 |
| Render time | about 49 hours on this Mac | 6.4 s a frame. Unattended, about 2 nights and a day. A cloud GPU (or dropping to 540 px) would roughly halve it. |
| Build, measure, check | under 2 hours | 26 s a clip, all automatic |
| MP4s | about 44 MB | 420 files (2 themes) at about 105 KB. One transparent HEVC per view instead would halve that. |
| GLB in an app | about 16 MB | The two bodies once (about 4.3 MB), then 140 motion files at about 86 KB (12 MB) |
| Equipment to model | about 12 kinds | Bench, dumbbells, kettlebell, cable stack, landmine, box, bands, rings, rower, bike, sled, medicine ball. Simple shapes, an hour or two each. |
| Solver work | the real cost | Each movement needs its contacts held (hands on a dumbbell, a bench under the back, a cable handle that moves) and its spec rules measured. These three took most of this pilot. Movements share solvers in families (squat, hinge, press, pull, lunge, carry, floor), so perhaps 2 to 4 days a family, and about 1 to 2 hours a base once its family works. |
| Coach review | 140 clips | Watching both bodies side by side, about 5 minutes a base: 6 hours, plus fixes. |

Roughly: 4 to 6 weeks of one person’s time, most of it on solvers for families not yet built (presses on a bench,
lunges, floor work, carries, machines), and the rendering run overnight. Cardio bases (run, row, bike) are cheaper
as loops with no contacts to hold, except the machine itself.

## Comparison: MoveKit and GymVisual

Only free samples and public listing pages were used. Nothing paid was downloaded.

### The same three exercises

| | MoveKit | GymVisual |
| --- | --- | --- |
| Free sample | [Free sample ZIP](https://movekit.com/free-sample): Pull Ups and Dumbbell Chest Fly, H.264 MP4, no watermark. No free squat or RDL. | 5 free items in [Free](https://gymvisual.com/14-free), none of these three. |
| Pull-up | [Pull Ups](https://movekit.com/exercises/pull-ups) (in the free sample) | Male: [Pull-up (wide grip)](https://gymvisual.com/videos/5078-pull-up-wide-grip.html). Female: no plain overhand pull-up video found, only variants: [reverse grip](https://gymvisual.com/videos/9087-reverse-grip-pull-up-female.html), [weighted](https://gymvisual.com/videos/23319-weighted-pull-up-female.html). |
| Back squat | [Barbell Squat](https://movekit.com/exercises/barbell-squat), £3.99 | Male: [Barbell Full Squat](https://gymvisual.com/videos/1384-barbell-full-squat.html). Female: [Barbell Full squat (with rack)](https://gymvisual.com/videos/6122-barbell-full-squat-with-rack.html). |
| Romanian deadlift | [Barbell Romanian Deadlift](https://movekit.com/exercises/barbell-romanian-deadlift), £3.99 | Female: [Barbell Romanian Deadlift (female)](https://gymvisual.com/videos/6323-barbell-romanian-deadlift-female.html). Male: no plain barbell RDL video found, only [RDL to row](https://gymvisual.com/videos/17979-barbell-romanian-deadlift-to-row-male.html) and [sumo RDL](https://gymvisual.com/videos/11249-barbell-sumo-romanian-deadlift.html). |
| Male and female | **No.** One grey anatomical figure for every exercise. | **Yes, as separate listings**, but not for every exercise: female versions are fewer (MoveKit’s comparison counts 4,051 female against 5,883 male videos), and of the three here only the squat has both. |
| Look | One grey anatomical figure. | Figure with the target muscles marked in red, 1920 x 1080, about 6 s. |
| Price | £3.99 each, or packs: 175 exercises £159, 384 £209, 474 £259, all 697 £309 | US$10 a video, US$6 each from 5. GIFs US$0.90. |
| Licence | Commercial use in apps (Standard licence). API included. | Perpetual, non-exclusive, royalty-free commercial licence. Not for resale, stock sites or AI training. |

GymVisual refuses automated page reads, so its column comes from search-engine listings of its own pages and from
MoveKit’s [comparison page](https://movekit.com/movekit-vs-gymvisual) (MoveKit’s claims, not checked against
GymVisual itself).

### How much of our 215 exercises each covers

**MoveKit: about 177 of 215 (82%).** Matched by name against the 673 exercise names on its
[library](https://movekit.com/library) pages (one page of about 24 could not be read), then judged by hand
(`out/library-match.tsv`, `tools/library_match.py`):

- 122 the same exercise
- 55 a close variant that could stand in (another grip, kit or machine; a treadmill run for a run)
- 38 no match, of which 11 are sessions or sports rather than one movement (team sport, fitness class, benchmarks,
  conditioning round) and would not be animated anyway. The rest are mostly band and bodyweight variants (band
  pull-apart, band chest press, diamond and plyo push-ups), stretches and a few lifts (push press, leg extension).

All of it in one body only.

**GymVisual: probably more, but mostly male.** Its catalogue (about 9,900 videos by MoveKit’s count) can’t be read
automatically, so this is an estimate from spot checks. Of six exercises MoveKit lacks (band pull-apart, push press,
leg extension, kettlebell overhead carry, diamond push-up, Meadows row), GymVisual has four as videos and the other
two as close variants, all male; none had a female video (leg extension has a female GIF only). Likely: male
same-or-close for 90% or more of our list; female for well under that, perhaps half to two-thirds, with gaps in
plain basics like the pull-up and RDL above.

### Against this pilot

| | This pilot | MoveKit | GymVisual |
| --- | --- | --- | --- |
| Male and female, every exercise | Yes | No | Partly |
| Our colours, light and dark, our camera angles | Yes | No | No |
| Checked against our specs, every frame | Yes | No | No |
| 3D for the app (GLB, any angle) | Yes | No (video) | No (video) |
| Cost | Our time and machine time (below) | £309 for everything, one body | About US$6 to 10 a clip per body |
| Ready now | 3 exercises | 697 | about 9,900 |

## Known limits

- **Coach review**: every clip. Things a coach should look at first: squat depth and trunk angle at the bottom, how
  far back the hips go in the RDL, and whether the pull-up’s shoulder path (back behind the bar as the face passes)
  looks natural.
- The muscle tint is drawn from bone weights, not anatomy, so its edges are soft and approximate (the glute tint
  reaches the lower back a little).
- The tint is baked in Performance light purple (`#8E2DE2`) in both MP4 themes. The GLB keeps it as a mask, so an app
  can use the dark-theme purple (`#BF5AF2`).
- No cloth simulation: clothes follow the skin, so they don’t hang or fold. The bar presses the shirt by up to 1 cm.
- Faces are MakeHuman defaults: plain, a little doll-like at close range. Fine at this camera distance.
- The pull-up bar is 1.30 m wide and placed so the feet stay at least 9 cm off the floor; a gym rig would be higher.
- Each frame is solved on its own from the 2D timing, so there is no momentum or secondary motion (the body doesn’t
  sway, hair doesn’t move).
