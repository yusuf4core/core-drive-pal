# Dumbbell overhead tricep extension

## Sources
- [Triceps Extension (standing dumbbell overhead), ACE Exercise Library](https://www.acefitness.org/education-and-resources/lifestyle/exercise-library/74/triceps-extension/): split stance, one dumbbell held in both hands, core braced, shoulder blades down and back, head and neck in line. Press until the arms are vertical, elbows pointing forward and not locked, dumbbell directly over the head. Lower behind the head until the elbows reach about 90 degrees or the upper arms start to move back. Upper arms stay vertical, elbows shoulder width; head, torso, upper arms and feet do not move.
- [Triceps brachii hypertrophy after elbow extension training in the overhead vs neutral arm position, Maeo et al., Eur J Sport Sci 2023 (Europe PMC record)](https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=DOI:10.1080/17461391.2022.2100279&resultType=core&format=json): overhead elbow extension (shoulder flexed, long head lengthened) gave about 1.4 to 1.5 times more triceps growth than the neutral-arm version. Confirms the overhead shoulder position matters and the triceps is the prime mover.
- [How To Do The Overhead Dumbbell Triceps Extension, Coach magazine](https://www.coachweb.com/arm-workouts/6053/how-to-do-an-overhead-dumbbell-tricep-extension): press to full extension overhead, elbows pointed forward and kept in the same place through the set, lower behind the head, full controlled range. Faults: elbows flaring from poor shoulder mobility, partial reps, too much weight. Beginners may sit on a bench with a backrest.

Note: ExRx could not be loaded (403) and NASM had no page found.

## Where sources disagree
- Depth: ACE stops at about 90 degrees of elbow bend; Coach and the overhead-training research favour a fuller range for the stretched long head. Chosen: about 60 to 90 degrees inside angle, so a deeper but controlled bottom is accepted.
- Stance: ACE uses a split stance; many guides use feet hip width or a seated version. Chosen: standing, feet hip width (the app lists it as a standing dumbbell lift). A split stance would also be good form.
- Lockout: ACE says not fully locked; others say full extension. Chosen: elbow 160 to 180.

## Start position
Standing tall, feet hip width, knees and hips straight, trunk vertical, ribs down (no back arch). Dumbbell held vertically in both hands by the top plate (cupped under the upper bell), arms straight overhead, upper arms by the ears, elbows pointing forward and about shoulder width. Dumbbell directly above the head and over the midfoot. Head neutral, eyes forward.

## End position
Upper arms stay vertical by the head; only the elbows bend. Dumbbell lowered behind the head until the elbows are at about 60 to 90 degrees. Elbows still point forwards, not flared. Trunk still vertical with no extra lumbar arch. The dumbbell sits behind the head, slightly behind the midfoot line.

## Middle position (if needed)
Not needed.

## Camera
Side view, azimuth 90, elevation 5. Shows the vertical upper arm, the elbow angle and any back arch. A three-quarter view would show elbow flare but hides the elbow angle; side is the key one.

## Common faults
- Upper arms drifting forward as the weight lowers (turns it into a pullover).
- Elbows flaring wide.
- Arching the lower back or leaning back to get the weight up.
- Head pushed forward or down.
- Very shallow range.

## Primary muscles
Triceps.

## Confidence
High for posture and arm position (ACE plus two others). Medium for the end elbow range and the dumbbell's horizontal position.

```pose-rules
{
  "camera": {"view": "side", "azimuth": 90, "elevation": 5, "why": "Shows the vertical upper arm, the elbow angle and any lumbar arch."},
  "figure_camera": {"view": "rear three-quarter", "azimuth": 125, "elevation": 10, "why": "From the side the two arms and dumbbells lay over each other. From behind both hands, the elbows by the head and the triceps show."},
  "symmetric": true,
  "middle": false,
  "muscles": ["triceps"],
  "start": {"standing": true, "knee": [170, 180], "hip": [170, 180], "trunk": [-5, 5], "spine": "neutral", "elbow": [160, 180], "shoulder": [160, 180], "load_fwd_cm": [-8, 8], "advisory": ["load_fwd_cm"]},
  "end": {"knee": [170, 180], "hip": [170, 180], "trunk": [-5, 5], "spine": "neutral", "elbow": [55, 100], "shoulder": [150, 180], "load_fwd_cm": [-25, 0], "advisory": ["load_fwd_cm"]},
  "confidence": "high",
  "coach_to_check": ["end elbow lower bound 55: ACE says about 90, deeper accepted from overhead-training practice", "end load_fwd_cm [-25, 0]: dumbbell behind the head, not measured in a source"],
  "coach_review": {"date": "21 December 2026", "file": "4Core_Exercise_Form_Review.pdf", "page": 48, "verdict": "KEEP / REFINE", "note": "internal production review, not a clinical or professional sign-off"}
}
```

## Coach review, 21 December 2026 (page 48, KEEP / REFINE)

From `4Core_Exercise_Form_Review.pdf`, an internal production review: not a clinical or professional sign-off. Where this section differs from the sections above, this section applies. Ranges marked advisory are warnings, never failures.

- Elbow about 55 to 100 when bent, stable overhead upper arms (150 to 180), neutral wrists and ribs, no forced depth.
- Both hands cup one dumbbell securely, clear of the back of the skull.
- Load over the midfoot in cm is not a strict rule: judge overall balance.

## Independent review

Reviewed by a separate agent that had not seen this spec: it was given only the source links and the rendered start and end stills (both bodies, light).

Verdict: PASS
Reviewed: 2026-12-18, against Triceps Extension standing dumbbell overhead (ACE); Overhead dumbbell triceps extension (Coach)
Issues: none
Notes: Upper arm stays vertical, forearms lower behind the head to about 90 degrees, torso still, triceps tinted. ACE uses one dumbbell held in both hands, the stills show one in each hand (Coach), both acceptable.

## Earlier clip spec (before the December 2026 re-research, not re-checked)

Status: **needs coach review**. Clip id: `db-overhead-tricep`. Bodies: male and female.
Evidence: three written guides (StrengthLog, Coach and WebMD, read on 18 December 2026). PureGym returned 404 and then 502, the first Coach link returned 404, and the ACE page given was a different exercise.

### Positions

- **Start (top):** standing tall, a dumbbell in each hand (Coach), pressed to straight arms overhead (StrengthLog, Coach), not locked (WebMD). Palms face each other.
- **Bottom:** only the elbows bend, lowering the dumbbells behind the head (StrengthLog, Coach) without touching it (WebMD). WebMD gives about 90 degrees as a minimum; the clip goes to 135, as far as the arms stay clear of the head.
- **Up:** pressed back to straight arms.

### Bar or hand path

The upper arms stay vertical and still (StrengthLog, WebMD), the elbows pointing forward (Coach) and about shoulder width apart (WebMD). The hands arc behind the head and back.

### Tempo

2.0 s down, 0.4 s at the bottom, 1.0 s up, 0.4 s at the top. Loop 3.8 s. The sources give no numbers: WebMD says return slowly; Coach says a slower tempo makes each rep harder.

### Breathing cue points

In on the way down (WebMD). No source gives the out-breath; the clip assumes out on the way up.

### Common faults the clip avoids

- Moving the upper arms (WebMD, StrengthLog): the elbows stay within 4 cm.
- Shoulders rising, torso or head moving (WebMD): the trunk stays still.
- Partial reps (Coach): the full range, from straight arms to well past a right angle.

### On these characters

- **Two dumbbells.** Coach’s main version. StrengthLog and Coach also describe one dumbbell held in both hands; that would be a separate clip.
- **Standing.** StrengthLog’s version. Coach suggests sitting on the end of a bench for beginners.
- **Elbows.** About 10 degrees forward of vertical, at shoulder width or a little wider, as far as keeps the arms and dumbbells off the head and hair.

### Checks and what the clips measure

<!-- checks:start -->
Written by `tools/spec_checks.py`. male: 23 of 23 pass, female: 23 of 23 pass.

| Rule | Male | Female | Must be |
| --- | --- | --- | --- |
| Standing tall, torso still: trunk | 2.1 to 2.1 | 2.5 to 2.5 | -3 to 6, every frame |
| Torso does not rock | 0.0 | 0.0 | at most 3 |
| Upper arms up by the head (° forward of vertical) | 10.0 to 10 | 10.0 to 10 | 0 to 20, every frame |
| Elbows about shoulder width (cm outside the shoulder joint) | 2.4 to 3.3 | 3.3 to 3.9 | -4 to 8, every frame |
| Elbows stay put (cm) | 0.0 | 0.0 | at most 4.0 |
| Arms straight overhead at the top, not locked: elbow | 8.0 to 8.0 | 8.0 to 8.0 | 4 to 15 at top |
| Dumbbells lowered behind the head: elbow | 135 to 135 | 135 to 135 | peak 90 to 145 |
| Hands behind the head at the bottom (cm behind the head joint) | 22 | 16 | 0 to 999 at bottom |
| Arms clear of the head (cm) | 7.1 to 7.2 | 3.4 to 3.4 | 0.5 to 999, every frame |
| Hands closed on the dumbbells (cm gap) | 0.7 to 0.7 | 0.1 to 0.1 | 0 to 1.0, every frame |
| Dumbbells clear of the head and body (cm) | 5.2 to 36 | 4.7 to 27 | 0.5 to 999, every frame |
| Dumbbells clear of each other (cm) | 21 to 34 | 9.2 to 27 | 0.5 to 999, every frame |
| Feet planted: ankle drift (cm) | 0.0 | 0.0 | at most 0.2 |
| Heels and balls of the feet stay down: ball drift (cm) | 0.0 | 0.0 | at most 0.2 |
| Knees soft, not locked or bent: knee | 1.8 to 1.8 | 1.9 to 1.9 | 0 to 8, every frame |
| Head in line with the spine (° between head and trunk) | 0.6 to 0.6 | 1.5 to 1.5 | 0 to 20, every frame |
| Lowering is slower than lifting | 2.0 s down, 1.0 s up | 2.0 s down, 1.0 s up | down at least as long as up |
| No joint jumps (over 8 mm in a frame and more than twice its neighbours) | none | none | none |
| Nothing goes through the floor (cm) | 0.0 | -0.0 | lowest point at or above -0.6 |
| Smooth: no bone turns faster than 400°/s | 244°/s (lowerarm_r, frame 87) | 245°/s (lowerarm_l, frame 87) | at most 400°/s |
| Loop closes (last frame meets the first, cm) | 0.0 | 0.0 | at most 0.2 |
| Hands and arms never pass into the trunk, head or legs (cm inside) | 0 | 0 | at most 1.0 |
| Equipment never passes into the body, nor the body into it (cm inside) | 0 | 0 | at most 1.0 |
<!-- checks:end -->

### Sources

- StrengthLog. Dumbbell standing triceps extension. [strengthlog.com/dumbbell-standing-triceps-extension](https://www.strengthlog.com/dumbbell-standing-triceps-extension/). Read 18 December 2026.
- Coach. How to do the overhead dumbbell triceps extension. [coachweb.com/tricep-exercises/6053/how-to-do-an-overhead-dumbbell-tricep-extension](https://www.coachweb.com/tricep-exercises/6053/how-to-do-an-overhead-dumbbell-tricep-extension). Read 18 December 2026.
- WebMD. Properly executing a triceps extension. [webmd.com/fitness-exercise/cm/how-to-do-triceps-extension](https://www.webmd.com/fitness-exercise/cm/how-to-do-triceps-extension). Read 18 December 2026.
