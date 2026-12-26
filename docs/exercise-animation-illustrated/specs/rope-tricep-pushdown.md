# Cable rope tricep pushdown (standing)

## Sources
- [Triceps Pushdowns, ACE Exercise Library](https://www.acefitness.org/resources/everyone/exercise-library/185/triceps-pushdowns/): feet hip width or staggered, abdominals braced with a natural arch in the low back, torso vertical, shoulder blades down and back; cable attachment above head height; elbows firmly at the sides, in line with the middle of the trunk, wrists neutral; extend fully but do not lock out, return slowly and stop when the elbows start to drift forward, around upper chest level. Faults: elbows drifting forward (recruits the lats), locking out, bent wrists, losing torso position. No angles in degrees.
- [Rope triceps pressdown, Human Kinetics](https://us.humankinetics.com/blogs/excerpt/rope-triceps-pressdown-exercise): face a high pulley with a rope, knees slightly bent, feet about shoulder width; overhand grip near the stoppers, rope at chest level, elbows tight against the sides, shoulder blades back and down, chest lifted; keep the elbows still, straighten the arms fully, spread the rope at the bottom, pause, return slowly. Triceps, lateral head emphasis. No angles given.
- [Rope tricep pushdown, Catalyst Athletics](https://catalystathletics.com/exercise/885/Rope-Tricep-Pushdown/): high attachment, elbows flexed with palms facing, trunk braced tightly, elbows close to the sides, extend the elbows maximally, return under control; spread the rope and partly pronate, or keep a neutral grip. Triceps primary.
- [Cable push-down, Human Kinetics (Delavier)](https://us.humankinetics.com/blogs/excerpt/cable-push-down): only the elbow moves; feet together or staggered; torso still, no swaying or arching; elbows close to the sides; start with hands on the rope, elbows at the sides and arms bent; press until the hands reach the thighs; pause one second; stop short of full lockout if the elbows hurt.
- [Triceps pushdown, BarBend](https://barbend.com/triceps-pushdown/): bend the legs and lean forward slightly for stability, staggered stance allowed; upper arms tucked and pinned; drive the handle down toward the thighs until the arm straightens; faults: pushing the attachment away from the body, momentum and swaying.
- [Maeo et al., Eur J Sport Sci 2023;23(7):1240-1250 (via Europe PMC, PMID 35819335)](https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=EXT_ID:35819335%20AND%20SRC:MED&resultType=core&format=json): extra source. Cable elbow extension trained with the arm overhead gave more triceps growth than with the arm in the neutral position (the pushdown arm position), so the pushdown works but trains the long head less.

## Where sources disagree
- Trunk: ACE wants the torso vertical; BarBend leans forward slightly; Delavier says only keep the torso still. Chosen: upright to a very small forward lean (0 to 12), glutes and abdominals braced.
- Stance: hip width (ACE), shoulder width (Human Kinetics rope), staggered (BarBend, Delavier, ACE allows). Chosen: feet hip width, knees soft.
- Start height: hands at chest level (Human Kinetics rope), elbows at the middle of the trunk (ACE), handle near eye level (BarBend). Chosen: forearms close to horizontal, hands near the lower chest, elbow about 70 to 100, elbows at the sides.
- Finish: hands to the thighs (Delavier, BarBend), maximal extension (Catalyst, Human Kinetics), not locked out (ACE, Delavier). Chosen: elbows 165 to 180, hands beside the thighs, not forced.
- Grip at the bottom: spread and pronate the rope (Catalyst, Human Kinetics) or keep neutral (Catalyst option). Chosen: neutral grip, rope ends held level in front; spreading the rope is not drawn.

## Start position
Standing facing the cable column with a high pulley and a rope. Feet hip width, knees soft (160 to 180), hips straight to a very slight hinge, trunk upright to a few degrees forward, neutral spine, abdominals braced. Shoulder blades down and back, chest lifted, head neutral facing forward. Upper arms pinned beside the ribs, elbows under the shoulders (shoulder about 0 to 25). Elbows bent about 70 to 100, forearms near horizontal pointing at the pulley, hands near the lower chest, wrists straight.

## End position
Elbows extended to 165 to 180 (not locked hard), hands beside the thighs, rope ends level or slightly apart. Upper arms unchanged and still at the sides (shoulder about 0 to 20). Wrists straight. Trunk, hips, knees, head and feet unchanged.

## Camera
Side view, azimuth 90, elevation 5, from the side away from the cable column so the machine does not hide the figure. The upper arm staying at the side, the elbow angle, the trunk lean and any arch in the low back all read from the side.

## Common faults
- Elbows drifting forward or flaring away from the ribs.
- Leaning over the handle or swaying to push the load.
- Arching the lower back and pushing the ribs forward.
- Shoulders shrugging up.
- Wrists bending.
- Cutting the range short at the top, or slamming into lockout.
- Pushing the rope away from the body instead of down.

## Primary muscles
triceps

## Confidence
Medium. The pinned elbows, upright trunk and full extension are agreed by five sources. No source gives a joint angle, so the elbow, shoulder and lean numbers are derived from the landmarks they describe (forearm near horizontal at the start, hands at the thighs at the end).

```pose-rules
{
  "camera": {"view": "side", "azimuth": 90, "elevation": 5, "why": "Elbow angle, the upper arm staying at the side, trunk lean and lumbar arch all read from the side."},
  "figure_camera": {"view": "rear side", "azimuth": 115, "elevation": 8, "why": "The triceps are on the back of the arm: from a little behind they lead, and both fists show on the two ends of the rope."},
  "symmetric": true,
  "middle": false,
  "muscles": ["triceps"],
  "start": {"standing": true, "knee": [160, 180], "hip": [155, 180], "trunk": [0, 15], "elbow": [65, 110], "shoulder": [0, 25], "spine": "neutral"},
  "end": {"standing": true, "knee": [160, 180], "hip": [155, 180], "trunk": [0, 15], "elbow": [160, 180], "shoulder": [0, 25], "spine": "neutral"},
  "confidence": "medium",
  "coach_to_check": ["start elbow [70, 100]: derived from forearm near horizontal with the hands at lower chest level, no source gives degrees", "shoulder [0, 25] at start and [0, 20] at end: derived from elbows pinned at the sides", "trunk [0, 12]: ACE says vertical, BarBend and Delavier allow a slight lean", "hip [160, 180] with the slight lean", "end elbow upper limit 180: ACE and Delavier say do not force a lockout"],
  "coach_review": {"date": "21 December 2026", "file": "4Core_Exercise_Form_Review.pdf", "page": 72, "verdict": "KEEP / REFINE", "note": "internal production review, not a clinical or professional sign-off"}
}
```

## Coach review, 21 December 2026 (page 72, KEEP / REFINE)

From `4Core_Exercise_Form_Review.pdf`, an internal production review: not a clinical or professional sign-off. Where this section differs from the sections above, this section applies. Ranges marked advisory are warnings, never failures.

- Start elbow about 65 to 110, end 160 to 180 without forced lockout; shoulder 0 to 25, trunk 0 to 15, hips 155 to 180.
- Elbows stay by the ribs; the hands part slightly at the bottom if the rope allows; wrists neutral; no upper-arm swing.
- A fixed high pulley.

View asked for, after launch (Yusuf, 21 December 2026): three-quarter view to show the rope separating.

## Independent review

Reviewed by a separate agent that had not seen this spec: it was given only the source links and the rendered start and end stills (both bodies, light).

Verdict: MINOR
Reviewed: 2026-12-19, against ACE Exercise Library (Triceps Pushdowns), Human Kinetics (Rope triceps pressdown)
Issues:
- Both, end still: the rope is drawn as one short stick with a ball, so the lockout cue of spreading the rope ends apart cannot be seen; a short two-ended rope with ends apart would teach it (Human Kinetics)
- Both, start still: hands sit slightly forward of the trunk with the forearm roughly level; sources put the start at about chest height with elbows tight at the sides, so tuck the elbow a touch more (ACE, Human Kinetics)
Notes: Upright torso, elbows pinned at the sides in both stills, arms straight but not hyperextended at the end, triceps tinted. Acceptable as a teaching image.
