# Exercise animation pilot: report

15 December 2026. **All 10 clips need coach review.** None is signed off.

## Summary

- An original flat 2D figure, driven only by joint-angle keyframes, animates 10 exercises. Every frame passes its
  spec's rules (115 rules in all, listed in [CHECKS.md](CHECKS.md)). I also looked at the review stills of every clip
  in both themes, and paused Lottie and MP4 on the same frame to compare them.
- 5 of the 10 have measured kinematic data behind their numbers. 5 rely on written guidance (one of those, the row,
  has spine data only).
- The 215-exercise library needs **70 base movements** (6 entries are classes or mixed rounds, not one movement).
  The 10 piloted bases already cover **72 exercises (33%)**. The top 20 bases cover 130 (60%), the top 40 cover 179 (83%).
- Size per clip: keyframes 0.5 to 3.4 KB, MP4 16 to 56 KB, Lottie 17 to 97 KB (1 to 8 KB gzipped).
- Recommendation: ship the keyframes and draw the figure live in the app, rather than shipping MP4 or Lottie (see
  "MP4 against Lottie").

## The look

Rounded capsule limbs and a plain round head, with no face, outline or texture. The body is neutral: dark slate on
light, near-white on dark. The near arm is a step lighter than the body so it reads where it crosses the trunk. Far
limbs are pale. Working muscles are soft ellipses in the Performance colour (`#8E2DE2` light, `#BF5AF2` dark), and
secondary muscles at 45%. The barbell is an end-on ring, so the body shows through it. Kit is mid grey. The figure and
kit sit on a transparent background (Lottie). MP4 has no transparency, so it is rendered on each theme's card colour.

It was drawn from first principles for 4Core. It does not trace or copy any library's art. Things to decide at
review: a face or none, a ring or a solid plate, how strong the muscle tint is.

## Results per exercise

| Exercise | Rules | Evidence | Measured numbers used | Iterations to pass |
| --- | --- | --- | --- | --- |
| Back squat | 12/12 | Measured | Trunk lean at the sticking point (Hales 2009); joint pattern (Schoenfeld 2010) | 3 |
| Romanian deadlift | 14/14 | Measured | Hip 80 ± 16°, knee 34 ± 13° (Lee 2018) | 3 |
| Bench press | 12/12 | Measured (bar path) | Slower lowering, path closer to the shoulders (Madsen and McLaughlin 1984) | 2 |
| Overhead press | 11/11 | Written guidance only | None found | 2 |
| Barbell row | 12/12 | Written guidance (spine data only) | Lumbar motion and load, not limb angles (Fenwick 2009) | 2 |
| Pull-up | 11/11 | Measured (elbow) | Elbow range 93 ± 15° (Youdas 2010) | 3 |
| Lunge | 12/12 | Measured | Knee 117 ± 6°, hip 93 ± 7°, ankle 25 ± 4° (Comfort 2015) | 4 |
| Dumbbell curl | 10/10 | Written guidance only | EMG study only (Marcolin 2018) | 1 |
| Cable triceps pushdown | 11/11 | Written guidance only | EMG studies only | 1 |
| Plank | 10/10 | Written guidance only | EMG study only (Schoenfeld 2014) | 2 |

"Iterations" counts the edit and check rounds until every rule passed. The checks found real problems: lockouts not
straight, a toe through the floor, the RDL bar passing through the thighs, the pull-up head touching the bar, and a
lunge shallower than the measured data. I also got one rule wrong (hip flexion at parallel in the squat): the frames
were right and the range was too low, so I fixed the rule.

Caveats a coach should look at:

- **Side view only.** Knees caving in, elbow flare and grip width are not visible. They need a front view.
- **The spine is one rigid piece.** The clips cannot show a rounded or overarched back, good or bad.
- **Wide grips are foreshortened.** In the squat, bench and pull-up the arms point partly out to the side. They are
  drawn shorter, so the side-view elbow angle reads larger than the true one (pull-up: 139° in the clip against 93°
  measured in 3D).
- **Lunge.** The clip is a stationary split-stance lunge. Its knee (109°) is at the low end of Comfort's forward lunge
  (117 ± 6°), which included a step.
- **Sources.** I read the full text of Comfort 2015 and Lee 2018. For the other studies I worked from the abstract and
  PubMed record. I could not open the NSCA book, so its exercise entries should be checked against a copy. ACE has a
  matching page only for the row.

## Time per exercise

Agent time for the whole pilot was about 75 minutes:

| Work | Time |
| --- | --- |
| Research and sources, all 10 | about 10 min |
| Rig, renderer, Lottie writer, checks framework (once) | about 25 min |
| Keyframing one exercise from its spec, with check rounds | 3 to 8 min each, about 50 min for 10 |
| Writing the 10 specs | about 10 min |
| Rendering all 20 MP4s and the 2 grids | 6 min of compute (most of it writing PNG frames) |
| Video script and its test | about 10 min |

Now that the rig exists, a new exercise on an existing base takes about 5 minutes of agent time, plus coach review. A
new base takes 10 to 20 minutes if it is simple, longer if it needs new kit or stepping. Coach review is extra: allow
about 15 minutes per clip for someone to watch it against the spec and sign it off or send notes.

## MP4 against Lottie

Both are drawn from the same scene, so the poses match exactly (checked by pausing both on frame 60 in light and dark).

| Clip | Keyframes | MP4 light / dark | Lottie (each theme) | Lottie gzipped |
| --- | --- | --- | --- | --- |
| Back squat | 2.5 KB | 53 / 55 KB | 92 KB | 6.3 KB |
| Romanian deadlift | 1.7 KB | 56 / 57 KB | 59 KB | 4.2 KB |
| Bench press | 3.2 KB | 34 / 34 KB | 53 KB | 3.5 KB |
| Overhead press | 3.4 KB | 43 / 41 KB | 70 KB | 5.7 KB |
| Barbell row | 2.1 KB | 31 / 31 KB | 41 KB | 2.5 KB |
| Pull-up | 2.4 KB | 43 / 42 KB | 97 KB | 8.1 KB |
| Lunge | 1.6 KB | 47 / 49 KB | 75 KB | 5.2 KB |
| Dumbbell curl | 1.7 KB | 19 / 19 KB | 47 KB | 2.4 KB |
| Cable triceps pushdown | 1.5 KB | 20 / 20 KB | 35 KB | 2.3 KB |
| Plank | 0.5 KB | 16 / 17 KB | 17 KB | 1.2 KB |
| **All 10** | **21 KB** | **362 / 364 KB** | **586 KB** | **41 KB** |

MP4 is 540 x 540, H.264, CRF 24, 30 fps. Lottie is 540 x 540 at 30 fps, with one layer per body segment and keys only
where straight-line motion would be off by more than 0.2° or 0.15 px.

Look:

- **Lottie** is sharp at any size, transparent, and its colours can be switched for the theme (one file instead of
  two). It needs `lottie-react-native`, a native module, so it means a new build. It is the largest on disk unzipped,
  though app bundles are compressed.
- **MP4** plays everywhere with no new library. But it is fixed at one size, softens a little on the thin cable and
  the ring edges, needs a file per theme with the background baked in, and cannot be recoloured.
- **Live from keyframes** is better than either. The figure is a few dozen rounded rectangles: drawing it with
  `react-native-svg` and Reanimated from the keyframes would cost about 2 KB per exercise. It follows the theme, can
  highlight different muscles per screen, and for Reduce Motion it can show one still pose with no extra assets. The
  rig maths would move into `packages/core` with tests, as the project rules require.

## Library coverage

`bun tools/coverage.ts` maps every exercise to the base movement it would be animated from (`out/coverage.json`).
An exercise uses a base in one of three ways: the **same** keyframes with other kit or grip, the same joint keys
**re-anchored** (incline, seated, machine), or the base keys with a small **tweak** (front squat, sumo, Pendlay).

- 215 exercises. 6 are not one movement (a class, a team sport, a mixed round). They need an icon, not a clip.
- 209 map to **70 base movements**: 70 bases, 49 same, 35 re-anchored, 55 tweaked.
- **31 bases have only one exercise.** Most are stretches, holds and isolation moves.
- **31 exercises (11 bases) need a front view:** lateral raises, flys, rotation, side plank, shrug, hip abduction and others.

Exercises per base movement (piloted bases marked \*):

| Base | Exercises | Base | Exercises | Base | Exercises |
| --- | --- | --- | --- | --- | --- |
| Lying press\* | 11 | Bridge | 5 | Leg curl | 2 |
| Curl\* | 10 | Rotation | 5 | Nordic curl | 2 |
| Bent row\* | 9 | Loaded walk | 5 | Hip abduction | 2 |
| Squat\* | 9 | Rowing erg | 5 | Ski erg | 2 |
| Split stance\* | 9 | Inverted row | 4 | Sled push | 2 |
| Run | 8 | Lateral raise | 4 | Clean | 2 |
| Push-up | 7 | Rear delt fly | 4 | Handstand | 2 |
| Hinge\* | 7 | Calf raise | 4 | Swim | 2 |
| Vertical press\* | 7 | Jump | 4 | Single-leg hinge | 2 |
| Hanging pull\* | 6 | Seated row | 3 | Dip | 2 |
| Cycle | 6 | Pushdown\* | 3 | 31 bases | 1 each |
| Chest fly | 5 | Overhead extension | 3 | | |
| | | Supine core, hanging raise, burpee, thruster, walk | 3 each | | |

Prone hold\* (the plank) has 1.

## What it would take to do the whole library

1. **Coach sign-off on these 10**, and on the style, before anything scales. The rules in each spec are what a coach
   would correct, and the checks re-run in seconds.
2. **137 more exercises on the 10 piloted bases and new ones.** Same-kit variants are close to free. Re-anchored and
   tweaked ones take a few minutes each.
3. **60 new base movements.** About 35 are simple (holds, stretches, isolation, machines): 10 to 20 minutes each. About
   25 are complex or whole-body (Olympic lifts, burpees, jumps, swimming, boxing, run and walk cycles, sled). For
   those, capture a coach on video with `video_to_keyframes.py`, then tidy and check them.
4. **Rig additions:**
   - A front view (a second projection of the same keyframes), for the 31 front-view exercises.
   - Stepping and gait, for walking lunges, carries, sleds, running and walking.
   - A spine with two or three segments, so a rounded back can be shown as a fault.
   - Kit: kettlebell, bands, box, landmine, about 15 machines, cardio machines, medicine ball, sled.
5. **Capture practice.** The video script works end to end. Re-capturing the rendered squat through MediaPipe gave
   legs and trunk within 3 to 6° on average (18° at worst, where the bar's ring hides the knee). A clean synthetic
   test recovers angles within 0.65°. Wide-grip arms are hard to read side-on, so for barbell lifts take the legs and
   trunk from video and solve the arms to the bar.
6. **App work**, once a format is chosen: a figure component, keyframes per library exercise, Reduce Motion stills,
   and the coach's sign-off recorded per clip.

Rough total: 15 to 25 hours of agent time for all 70 bases and 209 exercises. Add filming for about 25 complex moves,
and about 50 hours of coach review at 15 minutes per clip.

## Sources

Each spec lists its own sources, with links. In brief:

- Haff G, Triplett NT (eds). *Essentials of Strength Training and Conditioning*, 4th ed. NSCA, Human Kinetics, 2016.
- Schoenfeld 2010, *J Strength Cond Res* 24(12):3497 ([PubMed](https://pubmed.ncbi.nlm.nih.gov/20182386/))
- Hales, Johnson and Johnson 2009, *J Strength Cond Res* 23(9):2574 ([PubMed](https://pubmed.ncbi.nlm.nih.gov/19910816/))
- Lee et al. 2018, *J Exerc Sci Fit* 16(3):87 ([PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC6323186/))
- Madsen and McLaughlin 1984, *Med Sci Sports Exerc* 16(4):376 ([PubMed](https://pubmed.ncbi.nlm.nih.gov/6493018/))
- Fenwick, Brown and McGill 2009, *J Strength Cond Res* 23(2):350 ([PubMed](https://pubmed.ncbi.nlm.nih.gov/19197209/))
- Youdas et al. 2010, *J Strength Cond Res* 24(12):3404 ([PubMed](https://pubmed.ncbi.nlm.nih.gov/21068680/))
- Comfort et al. 2015, *J Athl Train* 50(10):1011 ([PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC4641539/))
- Marcolin et al. 2018, *PeerJ* 6:e5165 ([PeerJ](https://peerj.com/articles/5165))
- Schoenfeld et al. 2014, *Sports Biomech* 13(3):296 ([PubMed](https://pubmed.ncbi.nlm.nih.gov/25325773/))
- ACE Exercise Library, bent-over row ([acefitness.org](https://www.acefitness.org/resources/everyone/exercise-library/12/bent-over-row/))
