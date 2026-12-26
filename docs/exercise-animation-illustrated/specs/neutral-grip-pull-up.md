# Neutral-grip pull-up

## Sources
- [Pull-ups, ACE Exercise Library](https://www.acefitness.org/resources/everyone/exercise-library/191/pull-ups/): full grip, legs gently crossed (not bent), head in line with the trunk, shoulders back and down, drive elbows down towards the sides, body vertical with no swinging, chin to bar level, lower to arms fully extended.
- [Pull-Up, NASM Exercise Library](https://www.nasm.org/resource-center/exercise-library/pull-up): start from a full hang, depress then retract the shoulder blades, pull until the chin clears the bar, controlled descent; faults: kipping, partial range, losing core control; primary lats and rhomboids.
- [Pull-Ups With a Neutral Grip, StrengthLog](https://www.strengthlog.com/pull-ups-with-a-neutral-grip/): palms facing each other about shoulder-width, start with arms fully extended, finish chin over the handles, chest up, look up at the bar; primary lats, secondary biceps and rear delts.
- [Prinold and Bull 2016, Scapula kinematics of pull-up techniques (PMC4916995)](https://pmc.ncbi.nlm.nih.gov/articles/PMC4916995): shoulder-width front grip used as the low-impingement technique; wide and reverse grips show riskier patterns. No absolute joint angles at the hang or top.

## Where sources disagree
- Legs: ACE crosses straight legs; many gym guides bend the knees. Chosen: legs straight or lightly crossed, hips extended, knees allowed to bend a little.
- Top: chin level with the bar (ACE), chin clears the bar (NASM, StrengthLog), or chest to the bar. Chosen: chin just above the handles.
- Head: StrengthLog looks up at the bar; ACE keeps the head in line with the trunk. Chosen: head neutral, eyes forward and slightly up.

## Start position
- Dead hang from parallel handles about shoulder-width, palms facing each other, thumbs wrapped.
- Elbows straight, arms overhead (shoulder about 160 to 180). Shoulders slightly set (not shrugged into the ears).
- Body vertical, legs straight or lightly crossed, feet off the floor. Spine neutral, head neutral.

## End position
- Chin just above the handles. Elbows fully bent and pulled down in front of and beside the ribs (elbow inside angle about 35 to 80).
- Upper arms close to the trunk (shoulder about 10 to 50).
- Chest up, slight lean back allowed, no swing. Spine neutral, head neutral.

## Middle position (if needed)
Not needed.

## Camera
Third-pass review, 22 December 2026: now rear three-quarter, azimuth 150, elevation 4. The lats show, with the hands on the handles and the elbows. The text below is the earlier choice.

Three-quarter side view (azimuth 60, elevation 0). Side-on shows the chin rising above the handles and a vertical body; the 30 degree turn stops the two arms hiding each other.

## Common faults
- Kipping, swinging or kicking the legs.
- Half reps: bent elbows at the bottom or chin below the handles at the top.
- Shoulders shrugged up to the ears at the top, head jutting forward to reach the bar.
- Excessive arch or lean back.

## Primary muscles
lats, biceps, upper back

## Confidence
Medium. Positions are clearly sourced. The top elbow and shoulder angles are not reported in the sources I could open (coach to check).

```pose-rules
{
  "camera": {"view": "rear three-quarter", "azimuth": 150, "elevation": 4, "why": "The lats show, with the hands on the handles and the elbows."},
  "figure_camera": {"view": "rear", "azimuth": 172, "elevation": 2, "whole": ["pullup", "handle", "beam"], "why": "Both handles and the beam they hang from are whole in the picture."},
  "symmetric": true,
  "middle": false,
  "muscles": ["lats", "biceps", "upper back"],
  "start": {"elbow": [165, 180], "shoulder": [160, 180], "trunk": [-10, 5], "hip": [160, 180], "knee": [120, 180], "spine": "neutral", "advisory": ["knee"]},
  "end": {"elbow": [25, 85], "shoulder": [10, 60], "trunk": [-20, 5], "hip": [150, 180], "knee": [120, 180], "spine": "neutral", "advisory": ["elbow", "knee", "shoulder"]},
  "confidence": "medium",
  "coach_to_check": ["end elbow 35 to 80", "end shoulder 10 to 50", "knee lower bound 120 (bent legs allowed)"],
  "coach_review": {"date": "21 December 2026", "file": "4Core_Exercise_Form_Review.pdf", "page": 8, "verdict": "SPEC CHANGE", "note": "internal production review, not a clinical or professional sign-off"}
}
```

## Coach review, 21 December 2026 (page 8, SPEC CHANGE)

From `4Core_Exercise_Form_Review.pdf`, an internal production review: not a clinical or professional sign-off. Where this section differs from the sections above, this section applies. Ranges marked advisory are warnings, never failures.

- Top elbow 25 to 85 and shoulder 10 to 60 are advisory.
- Knee 120 or more is an optional straight-leg art choice, not universal.
- Bottom: elbows near straight, shoulder blades free to rise; pull the elbows down; no neck craning, swinging or big back arch.
- Reframe the apparatus so the parallel grips and free-hanging feet are visible.

View asked for, after launch (Yusuf, 21 December 2026): reframe the apparatus so the parallel grips and hanging feet show.

## Independent review

Reviewed by a separate agent that had not seen this spec: it was given only the source links, the coach's correction note from the 22 December 2026 review and the rendered stills (both bodies, light).

Verdict: PASS
Reviewed: 22 December 2026, against Pull-ups (ACE Exercise Library) and Pull-Ups With a Neutral Grip (StrengthLog)
Issues: none
Notes: Full hang, palms facing each other about shoulder width apart, body close to vertical, lats and biceps tinted. From behind the chin itself is hidden: the head height puts it at about handle level, which meets ACE. The woman's far hand is hidden by her head at the end.

## Earlier clip spec (before the December 2026 re-research, not re-checked)

Status: **needs coach review**. Clip id: `neutral-grip-pull-up`. Library id: `neutral-pullup`. Bodies: male and female.
Evidence: one short written description (StrengthLog, a commercial app’s exercise page) and one measured study of
muscle activity across grips (Dickie 2017, abstract, found through PubMed). Two other pages found (Fitbod, Mirafit)
refuse automated reading. Builds on `specs/chin-up.md` and the pull-up spec: the same hang, rise, legs and tempo.

### Positions

- **Start:** hanging from two parallel handles, palms facing each other, about shoulder-width apart. Arms fully
  extended. Legs together, a little bent, feet off the floor.
- **Pull:** chest up, elbows close to the body, until the chin is over the handles.
- **Top:** a short pause, chin above the handles.
- **Lower:** with control until the arms are fully extended again.

### Bar or hand path

The hands do not move. The body rises between the handles and a little behind them, so the face clears.

### Tempo

1.2 s up, 0.3 s at the top, 1.8 s down, 0.5 s hanging. Loop 3.8 s. Every move eases in and out. Lowering is never
faster than lifting. StrengthLog says only “with control”: these are the chin-up clip’s numbers.

### Breathing cue points

- Out on the way up.
- In on the way down.

This is the general rule from the NSCA text, as in the pull-up and chin-up specs. StrengthLog says the opposite
(breathe in pulling up, out lowering). For the coach to decide.

### Common faults the clip avoids

- Kipping or swinging.
- Stopping short of a full hang at the bottom.
- Chin not reaching the handles.

### On these characters

- **How high.** StrengthLog allows chin over the bar or bar to the upper chest. The clip does the first.
- **Handle spacing.** “About shoulder-width”: the handles sit over the shoulder joints.
- **The station** is a plain one in the kit’s style: a beam in front of the lifter and above the hands, with two handles
  hung from arms that run back from it. No real station was copied.
- **Elbow range, drift behind the handles and legs** are the chin-up’s. Dickie 2017 found muscle activity over a full
  repetition much the same across overhand, underhand, neutral and rope grips, except the middle trapezius, which
  worked harder overhand than neutral. It gives no positions.

### Checks and what the clips measure

<!-- checks:start -->
Written by `tools/spec_checks.py`. male: 19 of 19 pass, female: 19 of 19 pass.

| Rule | Male | Female | Must be |
| --- | --- | --- | --- |
| Full hang at the bottom: elbow | 2.2 to 2.3 | 2.3 to 9.4 | 0 to 15 at hang |
| Chin clears the handles at the top (cm above the top of the handles) | 3.0 | 3.0 | 0.5 to 12 at top |
| Neutral grip: palms face each other (° from facing straight in) | 0.0 to 0.0 | 0.0 to 0.0 | 0 to 25, every frame |
| Handles about shoulder width apart (handle width / shoulder width) | 1.0 to 1.0 | 1.0 to 1.0 | 0.85 to 1.25, every frame |
| Elbows close to the body at the top, not flared (cm outside the shoulder joints) | 3.8 to 3.9 | 3.3 to 3.3 | -8 to 8 at top |
| No kipping: hip angle change | 4.8 | 5.2 to 5.2 | at most 10 |
| No swinging: trunk angle change | 8.2 | 7.8 | at most 15 |
| Head and body stay clear of the beam (cm) | 34 to 52 | 37 to 50 | 0.5 to 999, every frame |
| Head passes between the handles and their arms without touching (cm) | 12 to 99 | 6.6 to 99 | 0.5 to 999, every frame |
| Feet off the floor (cm) | 7.0 to 68 | 10 to 67 | 5 to 999, every frame |
| Hands stay put on the handles: knuckle drift (cm) | 0.2 | 0.0 | at most 1.5 |
| Hands closed on the handles (cm gap, palm and fingers) | -0.7 to -0.6 | -0.3 to -0.3 | -0.8 to 1.0, every frame |
| Lowering is slower than lifting | 1.8 s down, 1.2 s up | 1.8 s down, 1.2 s up | down at least as long as up |
| No joint jumps (over 8 mm in a frame and more than twice its neighbours) | none | none | none |
| Nothing goes through the floor (cm) | 7.0 | 10 | lowest point at or above -0.6 |
| Smooth: no bone turns faster than 400°/s | 280°/s (upperarm_twist_01_l, frame 25) | 284°/s (upperarm_twist_01_r, frame 19) | at most 400°/s |
| Loop closes (last frame meets the first, cm) | 0.0 | 0.0 | at most 0.2 |
| Hands and arms never pass into the trunk, head or legs (cm inside) | 0 | 0 | at most 1.0 |
| Equipment never passes into the body, nor the body into it (cm inside) | 0 | 0 | at most 1.0 |
<!-- checks:end -->

### Sources

- StrengthLog. [Pull-ups with a neutral grip](https://www.strengthlog.com/pull-ups-with-a-neutral-grip/). Read 17 December 2026. A commercial page. Neutral grip about shoulder-width, chest up, pull until the chin is over the bar or the bar touches the upper chest, lower with control to fully extended arms.
- Dickie JA, Faulkner JA, Barnes MJ, Lark SD. Electromyographic analysis of muscle activation during pull-up variations. *J Electromyogr Kinesiol* 2017;32:30-36. Found through PubMed, abstract read. [DOI](https://doi.org/10.1016/j.jelekin.2016.11.004)
- Haff G, Triplett NT (eds). *Essentials of Strength Training and Conditioning*, 4th ed. NSCA, Human Kinetics, 2016. Breathing rule. Taken from the 2D spec, not re-read for this one. [WorldCat](https://search.worldcat.org/title/Essentials-of-strength-training-and-conditioning/oclc/897825644)
