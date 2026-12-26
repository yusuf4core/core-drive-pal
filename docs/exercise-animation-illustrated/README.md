# Exercise images: flat-figure stills

**18 December 2026: the direction changed.** Exercises are shown as flat-figure stills rendered from the 3D rig: a
start and an end pose (plus a middle one where the movement needs it), for the male and the female character, in
light and dark. Animated clips, Rodin and AI-generated stills are stopped; their files stay. The Meshy bodies, the
53-bone rig, the pose solver and the frame checks are reused. Everything from “Exercise animations” below is the
earlier pipeline, kept for reference.

## The style

Made by `tools/flat_stills.py` (in Blender, on a built clip) and packed by `tools/flat_pack.py`; the values live in
`tools/flat_style.py`. The test sheet is `out/stills/sheets/style-test.png` (back squat, Romanian deadlift, pull-up).

| | Light mode | Dark mode |
| --- | --- | --- |
| Body (skin and hair) | `#3A3A3E` | `#D8D8DC` |
| Top | `#57575F` | `#BCBCC4` |
| Shorts | `#26262A` | `#9C9CA4` |
| Trainers | `#5E5E66` | `#ABABB3` |
| Figure outline | `#141417` | `#86868E` |
| Equipment (bars, handles) | `#A9A9B0` | `#64646B` |
| Equipment (plates, frames, pads) | `#8C8C94` | `#55555C` |
| Equipment outline | `#66666E` | `#9A9AA2` |

- Flat colour only: no lighting, texture or face detail (eyes and brows take the body colour).
- Outline: thin silhouette lines only (2 px at 1024), the outer outline and where a limb passes in front
  of the body. No interior detail lines. The figure and the equipment each have their own outline colour.
- Working muscles: the spec's primary muscles only, `#5802AE` at 60% over the body or clothes,
  mixed in sRGB (mixed in linear light it read as a pale lilac on the dark-mode figure). Painted from the body's
  muscle groups and carried onto the clothes from the nearest skin.
- Transparent background. Master PNG 1024 x 1024 (indexed colour, about 20 KB), WebP 512 x 512 (about 16 KB).
- One orthographic camera frames all of an exercise's poses for one body, so start and end line up for a crossfade.
  The camera angle is in each spec.

One adjustment after the test sheet: the top was too close to the body colour, so it is a step lighter, and the
highlight is mixed in sRGB (above).

## Python environment

The tools that run outside Blender (checks, stills, packing, reports, the app export) have their own pinned
environment, so a system or Homebrew Python update cannot break them. On 19 December 2026 one did: Homebrew moved to
Python 3.15 without numpy or Pillow, and the still renders crashed (the integrity stamps caught it).

- `pyproject.toml` and `uv.lock` pin Python 3.13.13 (uv's own build, never the system one), numpy 2.3.4 (the same as
  Blender bundles) and Pillow 11.3.0. `.python-version` says the same.
- `tools/environment.json` records those versions and Blender: `/Applications/Blender.app/Contents/MacOS/Blender`,
  5.3.1 (its bundled Python 3.13.13, numpy 2.3.4). Set `BLENDER` to use another copy.
- `render_stills.py` and `render_library.py` check the environment first (`tools/toolenv.py`) and stop with exit 2
  if the Python, a package or Blender differs from the record.

Once, on a new machine (needs Homebrew):

```bash
brew install uv
```

Then run every tool through `./py`, from this folder. On first use uv downloads Python 3.13.13 and the locked
packages into `.venv/` (git-ignored):

```bash
./py tools/toolenv.py
```

```bash
./py tools/render_library.py --set "" --male characters/meshy/male.r6.blend --female characters/meshy/female.r6.blend --only bench-press --steps build,check
```

```bash
./py tools/render_stills.py bench-press
```

```bash
./py tools/pose_checks.py bench-press
```

```bash
./py -m unittest discover -s tools/tests
```

To change a version: edit `pyproject.toml` and `tools/environment.json` together, run `uv lock`, then re-render
and check that the stills still match. After a Blender update, run `./py tools/toolenv.py`: it names what differs.

## Checks for the stills

`./py tools/pose_checks.py` checks each still (frames chosen by `tools/pose_frames.py`) against the clip's existing
frame checks and its spec's `pose-rules` block: standing start or lockout (knee and hip at least 170, trunk within 5
of vertical, neutral spine, load over the midfoot), the spec's angles for every position, neutral spine against the
body's own neutral, and left and right alike for symmetrical exercises. Results: `POSE_CHECKS.md`. Contact sheets:
`./py tools/contact_sheet.py`.

# Exercise animations: illustrated pipeline

**Status:** the pipeline is ready; the characters are not. The MakeHuman (MPFB) characters used so far are too far
from the reference sheets, so they will be replaced by **commissioned rigged models built from the two sheets in
`reference/`**. This README is the format those models must be delivered in.

**December 2026:** while the commission is open, two characters generated with Meshy from the same sheets are on
trial. They run through the same rig, solvers and checks, with twelve exercises animated so far. See
“Generated characters (Meshy) and the exercise library” at the end, `LIBRARY.md` for every exercise’s status, and
`specs/` for the form each clip is held to.

What stays: the 3D pilot’s rig and solvers (`../exercise-animation-3d-pilot/tools/pilot3d.py`), its form specs and
per-frame checks, and the illustrated render pipeline here (flat colour, one shade tone, ink lines, light and dark
versions, animated WebP). Nothing in the app uses this yet. Every clip will need coach review.

## For 3D artists: character spec

### What to deliver

- **Two Blender files, one per character:** `male.blend` and `female.blend`, matching `reference/male-sheet.webp`
  and `reference/female-sheet.webp` (look, build, proportions, clothing, colours). They go in `characters/`.
- **Blender version:** author in Blender 4.2 or newer. The pipeline runs Blender 5.3.1 headless, and files from
  older versions open in it. Do not use add-on-only data that needs an add-on to load: plain armature, meshes,
  vertex groups and materials only.
- **Acceptance:** `tools/check_character.py` must report `OK` (see Commands), and all six clips (pull-up, back squat,
  Romanian deadlift, both bodies) must pass `tools/checks.py`.

### File layout

One armature and separate meshes, each parented to the armature with an Armature modifier. Object names are
`<body>.<part>`, where `<body>` is `male` or `female`:

| Object | Required | What |
| --- | --- | --- |
| `<body>.rig` | Yes | The armature (any name works, but there must be exactly one). |
| `<body>.body` | Yes | Skin: the whole body, head, hands and face. Carries the muscle groups (below). Skin under clothes may be deleted. |
| `<body>.hair` | Yes | Hair as one solid shape (no alpha cards: cards draw as spiky ink lines). |
| `<body>.top` | Yes | Male: fitted short-sleeve crew-neck top. Female: fitted long-sleeve quarter-zip top that covers the midriff in every pose, arms overhead included. |
| `<body>.shorts` | Yes | Training shorts. Male: 7-inch inseam. Female: ending mid-thigh. |
| `<body>.shoes` | Yes | Trainers. The pipeline reads the sole and heel from this mesh to plant the feet. |
| `<body>.socks` | No | Crew socks, if not part of the shoes or body. |
| `<body>.eyes`, `<body>.brows` | No | If the face is not part of the body mesh. Brows draw no ink outline. |

Any other mesh is treated as a plain prop (drawn, but never tinted). Nothing may poke through anything else in the
deep squat, the RDL hinge or the pull-up hang: the pipeline tests these poses.

### Scale, axes, origin and rest pose

| | |
| --- | --- |
| Units | Metres, 1 Blender unit = 1 m, real adult heights (the placeholders are 1.82 m and 1.60 m). All transforms applied: every object at location 0, rotation 0, scale 1. |
| Up | +Z |
| Forward | The character faces **-Y** (toes point to -Y). |
| Left and right | The character’s left side is +X. Bones ending `_l` are on the left, `_r` on the right. |
| Origin | The world origin, on the floor between the feet. Soles rest flat on Z = 0. The body is symmetric about X = 0. |
| Rest pose | **A-pose**: arms straight, 35 to 55 degrees below horizontal (the placeholders are about 49), palms facing the thighs, fingers straight; legs straight, feet hip-width apart and pointing forward. |

### Rig and bone names

The pipeline uses the **Unreal Engine mannequin** bone names and hierarchy (`pelvis`, `spine_01`, `thigh_l`,
`index_01_l` and so on), a standard humanoid convention that most rigging tools can export or be renamed to. Use
these names exactly. Rigify `DEF-` names are not accepted as they are: rename to the names below before delivery.

- Blender’s bone convention: each bone points from its head (the joint) to its tail along its local Y axis, and a
  child’s head sits on its parent’s tail along the limbs.
- The solvers aim bones by their head and tail positions, so bone roll is free, except the **thumbs**: they curl on
  their local X axis, and a positive rotation about X must close the thumb towards the palm.
- Every mesh is weighted only to these bones (vertex groups named as the bones, weights normalised). Up to 4
  influences per vertex.
- Extra bones (a ponytail chain, for example) are allowed. They are not animated: they follow their parent rigidly.
  The female ponytail must stay clear of a bar resting across the upper back with the head upright (the
  “bar clears the body” checks include the hair).

All 53 deform bones (`check_character.py` holds this table and checks it):

| Bone | Parent | Controls | Used by the pipeline for |
| --- | --- | --- | --- |
| `Root` | (none) | Root at the origin, on the floor between the feet | Not posed: everything hangs from it |
| `pelvis` | `Root` | Hips | Placed every frame from the hip solve; trunk lean |
| `spine_01` | `pelvis` | Lower back | Trunk lean share |
| `spine_02` | `spine_01` | Mid back | Trunk lean share |
| `spine_03` | `spine_02` | Upper back and chest | Trunk lean share; bar on the back check |
| `neck_01` | `spine_03` | Neck | Head position; squat bar placement |
| `head` | `neck_01` | Head | Head angle; the chin point for the pull-up check |
| `clavicle_l` | `spine_03` | Left collarbone | Pull-up: shrugged at the hang, pulled down at the top; counts as trunk in the bar checks |
| `upperarm_l` | `clavicle_l` | Left upper arm | Arm IK (shoulder joint); grip width and pull-up checks |
| `lowerarm_l` | `upperarm_l` | Left forearm | Arm IK (elbow); elbow angle checks |
| `hand_l` | `lowerarm_l` | Left hand (wrist joint) | Hand placed on the bar; wrist bends on the pull-up |
| `thumb_01_l` | `hand_l` | Left thumb base | Curled round the bar on its local X axis |
| `thumb_02_l` | `thumb_01_l` | Left thumb middle | Curled round the bar on its local X axis |
| `thumb_03_l` | `thumb_02_l` | Left thumb tip | Curled round the bar on its local X axis |
| `index_01_l` | `hand_l` | Left index finger base | Wrapped round the bar; its head is a knuckle point for the hands-stay-put check |
| `index_02_l` | `index_01_l` | Left index finger middle | Wrapped round the bar |
| `index_03_l` | `index_02_l` | Left index finger tip | Wrapped round the bar |
| `middle_01_l` | `hand_l` | Left middle finger base | Wrapped round the bar; knuckle point |
| `middle_02_l` | `middle_01_l` | Left middle finger middle | Wrapped round the bar |
| `middle_03_l` | `middle_02_l` | Left middle finger tip | Wrapped round the bar |
| `ring_01_l` | `hand_l` | Left ring finger base | Wrapped round the bar; knuckle point |
| `ring_02_l` | `ring_01_l` | Left ring finger middle | Wrapped round the bar |
| `ring_03_l` | `ring_02_l` | Left ring finger tip | Wrapped round the bar |
| `pinky_01_l` | `hand_l` | Left little finger base | Wrapped round the bar; knuckle point |
| `pinky_02_l` | `pinky_01_l` | Left little finger middle | Wrapped round the bar |
| `pinky_03_l` | `pinky_02_l` | Left little finger tip | Wrapped round the bar |
| `thigh_l` | `pelvis` | Left thigh (hip joint) | Leg IK (hip); hip angle, knee-over-toes and grip-outside-legs checks |
| `calf_l` | `thigh_l` | Left shin (knee joint) | Leg IK (knee); knee angle checks |
| `foot_l` | `calf_l` | Left foot (ankle joint) | Foot planted flat; ankle angle and feet-stay-put checks |
| `ball_l` | `foot_l` | Left toes (ball of the foot); its tail is the toe tip | Feet-stay-put check; toe direction |
| `clavicle_r` | `spine_03` | Right collarbone | Pull-up: shrugged at the hang, pulled down at the top; counts as trunk in the bar checks |
| `upperarm_r` | `clavicle_r` | Right upper arm | Arm IK (shoulder joint); grip width and pull-up checks |
| `lowerarm_r` | `upperarm_r` | Right forearm | Arm IK (elbow); elbow angle checks |
| `hand_r` | `lowerarm_r` | Right hand (wrist joint) | Hand placed on the bar; wrist bends on the pull-up |
| `thumb_01_r` | `hand_r` | Right thumb base | Curled round the bar on its local X axis |
| `thumb_02_r` | `thumb_01_r` | Right thumb middle | Curled round the bar on its local X axis |
| `thumb_03_r` | `thumb_02_r` | Right thumb tip | Curled round the bar on its local X axis |
| `index_01_r` | `hand_r` | Right index finger base | Wrapped round the bar; its head is a knuckle point for the hands-stay-put check |
| `index_02_r` | `index_01_r` | Right index finger middle | Wrapped round the bar |
| `index_03_r` | `index_02_r` | Right index finger tip | Wrapped round the bar |
| `middle_01_r` | `hand_r` | Right middle finger base | Wrapped round the bar; knuckle point |
| `middle_02_r` | `middle_01_r` | Right middle finger middle | Wrapped round the bar |
| `middle_03_r` | `middle_02_r` | Right middle finger tip | Wrapped round the bar |
| `ring_01_r` | `hand_r` | Right ring finger base | Wrapped round the bar; knuckle point |
| `ring_02_r` | `ring_01_r` | Right ring finger middle | Wrapped round the bar |
| `ring_03_r` | `ring_02_r` | Right ring finger tip | Wrapped round the bar |
| `pinky_01_r` | `hand_r` | Right little finger base | Wrapped round the bar; knuckle point |
| `pinky_02_r` | `pinky_01_r` | Right little finger middle | Wrapped round the bar |
| `pinky_03_r` | `pinky_02_r` | Right little finger tip | Wrapped round the bar |
| `thigh_r` | `pelvis` | Right thigh (hip joint) | Leg IK (hip); hip angle, knee-over-toes and grip-outside-legs checks |
| `calf_r` | `thigh_r` | Right shin (knee joint) | Leg IK (knee); knee angle checks |
| `foot_r` | `calf_r` | Right foot (ankle joint) | Foot planted flat; ankle angle and feet-stay-put checks |
| `ball_r` | `foot_r` | Right toes (ball of the foot); its tail is the toe tip | Feet-stay-put check; toe direction |

### Muscle groups

The app’s muscle map has 17 regions (`MUSCLE_REGIONS` in `packages/core/src/muscle-regions.ts`; the IDs are the
react-native-body-highlighter slugs the app draws). Make **one vertex group per region on `<body>.body`, named
`muscle.<id>`** (for example `muscle.quadriceps`), weights 0 to 1 with soft edges. Groups may overlap. All 17 are
required, so any exercise can be tinted later, not only the three piloted.

| ID | Label in the app | Region on the body |
| --- | --- | --- |
| `chest` | Chest | Pectorals: the front of the chest, collarbone to the bottom of the pecs |
| `front-deltoids` | Front shoulders | Front and side of the shoulder cap |
| `back-deltoids` | Rear shoulders | Back of the shoulder cap |
| `trapezius` | Traps | Top of the shoulders and neck, down the upper back between the shoulder blades |
| `upper-back` | Upper back and lats | Lats (the sides of the back, armpit to waist) and the muscles round the shoulder blades |
| `lower-back` | Lower back | The two columns either side of the spine, waist to mid-back |
| `biceps` | Biceps | Front of the upper arm |
| `triceps` | Triceps | Back of the upper arm |
| `forearm` | Forearms | Elbow to wrist, all round |
| `abs` | Abs | Front of the belly, ribs to pelvis |
| `obliques` | Obliques | Sides of the waist |
| `gluteal` | Glutes | Buttocks |
| `quadriceps` | Quads | Front of the thigh, hip to knee |
| `hamstring` | Hamstrings | Back of the thigh, glutes to knee |
| `adductor` | Inner thighs | Inner thigh, groin to knee |
| `abductors` | Outer hips | Outer hip, below the waist and above the thigh |
| `calves` | Calves | Back of the lower leg, knee to Achilles |

How the pipeline uses them: `tools/muscle_weights.ts` reads each exercise’s regions and weights from packages/core
(primary 1, secondary 0.5) into `tools/muscle-weights.json`. For a clip, each skin vertex gets a mask: the highest
of (region weight x group weight) over the exercise’s regions. Clothing takes the mask of the nearest skin vertex,
lightly blurred. The base colour and its shade tone are then mixed towards Performance (`#BF5AF2`) by the mask
times 0.24 on skin and 0.08 on clothing (`TINT` in `tools/illustrated.py`), before the cel step, so both tones keep
the tint and it reads as a soft glow through the fabric. Only the working muscles are tinted, and secondary ones at
half strength.

### Materials and line work

- **One material per flat colour**, with the colour in the Principled BSDF’s Base Color (or the viewport colour). The
  pipeline replaces each with its toon version: that colour, plus one shade tone where the light falls off. To
  choose the shade tone, add a custom property `shade` to the material with a hex colour (for example `#3A3B40`);
  otherwise it is worked out. Image textures are ignored.
- Suggested materials: `skin`, `hair`, `top`, `shorts`, `sock`, `shoe`, `sole`, `accent` (the trainers’ violet,
  `#5802AE`), `eye_white`, `iris`, `brows`. No logos anywhere.
- **Ink lines are drawn from geometry**, with Freestyle:
  - Outlines: silhouettes, open edges and contours, automatically.
  - Wherever two materials meet, automatically.
  - Sharp creases (over about 60 degrees), automatically.
  - **Every other line on the sheets must be marked**: select the edges and use Edge > Mark Freestyle Edge for
    seams, hems, the zip, fabric folds, laces, the face, and the muscle definition lines on the male’s arms and legs.
  - Optional: Freestyle face marks (Face > Mark Freestyle Face) where softer, view-dependent muscle lines may
    appear.
  - A material whose name starts `noline` draws no outline.
- Keep the mesh clean where no line is wanted: the crease rule draws any edge sharper than about 60 degrees.

## Light and dark versions

Each frame is rendered twice on a transparent background (`tools/render_clip.py`): once with the fills (flat colour
and shade, no lines), once with only the ink lines (every surface made transparent). `tools/composite.py` lays the
lines over the fills twice: dark ink `#1C1A1F` for light mode, light ink `#EEEBF2` for dark mode (`INK` in
`composite.py`). The fills are the same in both. So one render gives both versions, and the ink colours can change
without rendering again.

## Pipeline

1. `tools/build_clip.py` opens the character (`characters/<body>.blend`, or the placeholder), runs the 3D pilot’s
   solver from the form specs (feet planted, hands wrapped round the bar, the RDL bar on the legs), applies the look
   from `tools/illustrated.py` (EEVEE toon materials, the muscle tint, Freestyle line sets), measures every frame on
   the deformed meshes and saves `build/<exercise>.<body>.blend` and `out/measures/`.
2. `tools/checks.py` runs the 3D pilot’s rules on the measures (`CHECKS.md`).
3. `tools/render_all.sh` renders, composites and encodes every clip: `tools/render_clip.py`, `tools/composite.py`,
   then `tools/make_webp.py` (animated WebP with alpha, trying sizes and frame rates until each is under 200 KB, and
   a poster PNG).
4. `tools/make_grids.sh` puts the clips next to the reference sheets on the app’s light (`#F5F5F5`) and dark
   (`#151515`) backgrounds.

Measured on the placeholders: about 1.5 s a frame to render on an M5 (fills 0.5 s, lines 1 s), so the six clips take
about 20 minutes. Rendering runs overnight, never while another session uses the simulator.

## Commands

Run from this folder on a Mac, after the 3D pilot’s setup (`../exercise-animation-3d-pilot/tools/setup.sh`) and
`brew install webp`.

Check a delivered character:

```bash
/Applications/Blender.app/Contents/MacOS/Blender -b characters/male.blend -P tools/check_character.py -- male
```

Build a clip and run the checks:

```bash
/Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup -P tools/build_clip.py -- male back-squat
```

```bash
./py tools/checks.py
```

Render everything (overnight):

```bash
sh tools/render_all.sh
```

```bash
bash tools/make_grids.sh
```

Refresh the muscle weights after a change to the exercise library:

```bash
bun tools/muscle_weights.ts
```

The MPFB placeholder characters (for testing the pipeline only) are built with
`tools/make_bodies.py`; see `LICENCES.md`.

## Muscle-map figures (December 2026)

New bodies drawn as the in-app muscle map. They live in a set of their own (`out/bodies/figure`, `CLIP_SET=figure`), so
the existing exercises are not touched. Sources and licences: `STYLE_STUDY.md`.

Read the regions, colours and muscles from the app (`--check` only compares, and runs in `bun test`):

```bash
bun tools/muscle_map_export.ts
```

Build both bodies: mesh, joints, hands, then the muscle map painted on:

```bash
zsh tools/build_figures.sh
```

Build an exercise and run the frame checks:

```bash
./py tools/render_library.py --set figure --male characters/figure/male.blend --female characters/figure/female.blend --only back-squat --steps build,check
```

The joint and hand checks, on every frame (`FIGURE_CHECKS.md`):

```bash
./py tools/figure_checks.py back-squat
```

The pose and contact checks, then the stills:

```bash
CLIP_SET=figure ./py tools/pose_checks.py back-squat
```

```bash
CLIP_SET=figure ./py tools/contact_checks.py back-squat
```

```bash
CLIP_SET=figure ./py tools/render_stills.py back-squat
```

Do the primary muscles lead in every still, and do the colours mean the same in light and dark:

```bash
CLIP_SET=figure ./py tools/balance_checks.py back-squat
```

```bash
python3 tools/tests/test_figure_colours.py
```

The exercises are grouped by equipment in `tools/figure_batches.py`. Copy a finished batch, with its sheets and check
results, to `coach-review/figures`:

```bash
CLIP_SET=figure ./py tools/figure_pack.py 4-floor-bodyweight
```

- `tools/figure_joints.py`: evened-out weights at the groin and armpits, corrective shapes for elbows, knees and hips,
  and a corrective smooth at the shoulders and hips. The armature preserves volume.
- `tools/figure_grip.py`: fingers and thumb closed round a bar from each hand’s own sizes.
- `figure_camera` in a spec is these figures’ own view. The old stills keep `camera`.

## Generated characters (Meshy) and the exercise library

A second route to the characters, tried in December 2026: generate each body with Meshy from its reference sheet, then
convert it in code to the layout above. The models, textures and renders are git-ignored (`characters/meshy/`,
`build/`, `out/`). Licence terms are in `LICENCES.md`. Every clip still needs coach review.

### From a Meshy model to a character

| Step | Tool | What it does |
| --- | --- | --- |
| Reference panels | `tools/meshy_reference.py` | Crops rest, T-pose, arms-up and hand panels, with silhouette masks, from the 4K sheets into `reference/panels/` (git-ignored, like the 4K sheets themselves). |
| Convert | `tools/meshy_to_character.py` | Fits the 53-bone rig, splits the fused mesh into body, hair, top, shorts, socks and shoes, estimates the muscle groups. |
| Texture and hair | `tools/meshy_textured.py texture`, `hair`, `prep` | Keeps Meshy’s painted texture, makes the hair one solid shape, evens the arm lengths, swaps in the placeholder’s hands and shoulder weights. |
| Reshape | `tools/meshy_fit.py overlay`, `reshape` (`tools/meshy_reshape.py`) | Overlays the model on the sheet pose by pose and scales body parts through the rig to match, then sets the height (1.80 m and 1.68 m). |
| Rig additions | `tools/meshy_rig.py` (`tools/meshy_correctives.py`) | Adds 16 bones (twist bones for upper arm, forearm and thigh, a shoulder blade bone, an elevation reference) and corrective shape keys for the armpits and lats. The 53 pipeline bones keep their names, parents and places. |
| Solve | `tools/meshy_solver.py` | Changes to the pilot’s solver for these bodies, applied without editing it: shoulder rhythm (the collarbone follows the arm), twist spread along the limbs, feet placed by each foot’s own shape. |
| Look | `tools/meshy_textured.py build`, `render` | The painted texture, unlit, with the muscle tint over working skin and an outline round the silhouette. Light and dark frames at 1024 px. |

The bodies are not mirror images of themselves (leg lengths, ankle heights and shoulder heights differ by a few
millimetres from side to side), so the solvers measure each side on its own.

### Exercises

`tools/library.py` holds the exercises beyond the pilot’s three: timing, pose solvers, simple equipment in the style
of the bar and rack (flat bench, dumbbells, mat, pulldown machine, hip thrust bench and bar pad, seat with a back, boxes), cameras and
per-frame measures. `tools/library_checks.py` holds their rules, and `tools/checks.py` runs them with the pilot’s.
Thirty-six exercises so far: the proving set of twelve, then bodyweight squat, barbell curl, close-grip bench
press, conventional deadlift, hammer curl, dumbbell bench press, front raise, goblet squat, lateral raise, chin-up,
seated dumbbell press, glute bridge, lying triceps extension, the incline, decline and diamond push-ups, reverse curl, barbell shrug, dead bug, the hanging knee and leg raises, single-leg glute bridge, dumbbell bent-over row and dumbbell Romanian deadlift.

Every clip is also held to “no joint jumps” (`no_jumps` in `tools/library_checks.py`): no joint may move more than
8 mm in a frame and more than twice as far as in the frames either side. It found the back squat’s knees stepping
3 cm sideways as the legs left and reached straight, which the bone-speed rule and the picture check had both missed
(fixed in `tools/meshy_solver.py`, 12).

Every clip is also held to “nothing passes through the body” (`tools/pass_through.py`, read by `no_pass_through` in
`tools/library_checks.py`), two rows per clip: hands and arms inside the trunk, head or legs, and equipment inside the
body or the body inside equipment, each at most 1.0 cm in any frame. A point counts as inside a surface when the
surface winds round it, which holds for the open, layered shells these characters are made of. It does not look at
arm against arm, a bent elbow against its own upper arm, hands against what they hold (each grip has its own rule) or
leg against leg. `tools/pass_through_control.py` proves it fires: a dumbbell pushed into the trunk and an arm swung
into the thigh.

Framing is set by `tools/framing.py` when a clip is built: the camera keeps its direction and its aim and lens change
until the body and whatever it moves fill 90% of the square picture over the whole clip. Fixed equipment (bench, rig,
machine) is not part of the fit, so the picture shows as much of it as lies round the body and no more.

Each exercise has a form spec in `specs/<exercise>.md`: positions, bar or hand path, tempo, breathing cue points,
common faults, sources, and the table of rules with what both bodies measure. The table is written by
`tools/spec_checks.py`, so a spec always shows the rules its clip is held to.

`LIBRARY.md` lists every exercise in the app’s library with its status, in the order of work: Starter plan first,
then by how many of the plan engine’s plans use it (`tools/library_usage.ts`). `tools/library_table.ts` writes it.

The rig step also evens the legs and resets the hip weights, on any body (`tools/meshy_rig.py`):

- `tools/meshy_legs.py` puts each leg joint at the mean of the left one and the mirrored right one. A generated body’s
  legs differ by a few millimetres, and near a straight knee 2.5 mm of leg is about 10° of knee: in the squats one
  knee reached straight four frames before the other.
- `tools/meshy_hips.py` sets the split between pelvis and thigh round the hips from where each point is (a short
  blend on the outside and front of the leg, lower on the inside, longer at the back). The generators’ own weights
  dragged the hem of short shorts up into the crease in deep hip flexion and left the top of the thigh swollen.

The clips are built on `characters/meshy/<body>.r5.blend` (round 4 with those two changes).

### Another body

Every finished clip can be made again on another pair of bodies with one command. The clips, measures, checks,
frames, sheets and WebPs of that set go under `out/bodies/<name>/`, so the Meshy clips are not touched
(`tools/clip_set.py`):

```bash
./py tools/render_library.py --set rodin30 --male characters/rodin/male.r30.r5.blend --female characters/rodin/female.r30.r5.blend
```

`--only a,b` limits it to some exercises, `--steps build,check` to some steps, and `--set ""` rebuilds the Meshy
clips where they stand. A character file is whatever the converter made: the texture is looked for beside it
(`<body>.basecolor.png`).

### A model with no rig (Rodin)

`tools/meshy_to_character.py` also takes a T-pose model with no skeleton, as Hyper3D Rodin gives. It finds the joints
from landmarks on the mesh (crotch, the narrowest rings of the legs and arms, armpits, fingertips), makes the arms’
joints the same on both sides, weights the mesh by bone heat, and takes the lighting that is baked into the skin
texture out again (`delight`: a smooth per-vertex gain the material multiplies the texture by). An optional last
argument reduces the mesh to that many triangles first. The steps after it are the same, with `plain` on the reshape
(the factors in `tools/meshy_reshape.py` are what Meshy’s bodies needed).

### Looking at the result

- `tools/range_of_motion.py`: one character through twelve positions (arms out, overhead and behind, spine twist,
  side bend, wrists and grip, deep squat, hip hinge, lunge, push-up, seated pull, lying on a bench), front and back.
- `tools/contact_sheet.py`: any frames as one sheet, on the light or dark background.
- `tools/frame_flicker.py`: looks for pops between rendered frames (shape and colour) that the bone checks cannot see.

### Commands for this route

Build one clip (the character file is the round 4 one):

```bash
/Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup -P tools/meshy_textured.py -- build male bench-press characters/meshy/male.r5.blend
```

Run every check, then write the tables into the specs:

```bash
./py tools/checks.py
```

```bash
./py tools/spec_checks.py
```

Render every frame of a clip, light and dark (about 2 s a frame on an M5):

```bash
/Applications/Blender.app/Contents/MacOS/Blender -b build/textured/bench-press.male.blend -P tools/meshy_textured.py -- render "$PWD/out/frames/bench-press.male" 0-122
```

Encode the WebPs and posters for the clips in `out/frames` (or only the ones named):

```bash
./py tools/make_webp.py bench-press.male
```

Range-of-motion frames for one character:

```bash
/Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup -P tools/range_of_motion.py -- male characters/meshy/male.r5.blend "$PWD/out/range-of-motion/male"
```

Refresh the library table:

```bash
bun tools/library_table.ts
```
