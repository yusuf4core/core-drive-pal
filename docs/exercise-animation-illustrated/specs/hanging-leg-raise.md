# Hanging straight-leg raise

Status: **needs coach review**. Clip id: `hanging-leg-raise`. Bodies: male and female.
Evidence: written guidance (an ACE article by a CSCS, read on 17 December 2026, which gives it as the progression from the knee raise) and one measured study (McGill 2015, according to PubMed, abstract only). Neither gives a joint angle.

## Positions

- **Start (hang):** hanging from the bar by the hands, overhand, arms long, legs straight down.
- **Top:** straight legs lifted to level, feet at about hip height. The pelvis tucks under a little.
- **Lower:** slowly back to the hang, with no swing.

## Bar or hand path

The hands do not move on the bar. The feet travel an arc about the hips. The hips go back 10 to 12 cm as the legs come forward and the shoulders end 7 to 8 cm behind the bar, so the body’s weight stays under the hands.

## Tempo

1.4 s up, 0.4 s held, 3.0 s down, 0.4 s at the hang. Loop 5.2 s. Every move eases in and out.

**ACE says to take about five seconds to lower. The clip takes three.** This is for the coach to set.

## Breathing cue points

- Out as the legs lift (0 to 1.4 s).
- In on the way down (1.8 to 4.8 s).

**No source gives a breathing cue.** These are mine.

## Common faults the clip avoids

- Swinging (ACE).
- Knees bending (ACE: only as high as the legs go with the knees straight).
- Pulling with the arms (mine).

## On these characters

- **How high.** ACE says as high as possible with the knees straight. The clip stops at level (thighs 88° forward of straight down). Toes to bar is a separate library exercise.
- **Knees** keep 6° of bend throughout.
- **Grip, balance, feet and the bar** are as the hanging knee raise (`specs/hanging-knee-raise.md`), with the same caveat: the balance check reads the solver’s own estimate.
- **Spine load.** According to PubMed, McGill 2015 estimated about 3,000 N of spine compression in the hanging straight leg raise, and rectus abdominis activity above 130% of a maximal voluntary contraction. ACE says exercises with the legs unsupported are not recommended for people with diagnosed lower-back pain. Whether the app says so is for you and the coach.
- **The first build** leaned the trunk back and put his shoulders 18 cm behind the bar; the rule (at most 12 cm) failed. The solver was changed as for the knee raise. The rule did not change.

## Checks and what the clips measure

<!-- checks:start -->
Written by `tools/spec_checks.py`. male: 22 of 22 pass, female: 22 of 22 pass.

| Rule | Male | Female | Must be |
| --- | --- | --- | --- |
| Arms stay long: elbow | 2.2 to 2.3 | 2.3 to 9.5 | 0 to 15, every frame |
| Arms do not pull: elbow change | 0.0 to 0.0 | 0.0 to 0.2 | at most 4 |
| Legs hang at the bottom: thigh (° forward of straight down) | 5.0 to 5.0 | 5.0 to 5.0 | -5 to 12 at hang |
| Legs level at the top: thigh (° forward of straight down) | 88 to 88 | 88 to 88 | 80 to 100 at top |
| Feet at hip height at the top (cm above the hips) | -7.0 to -7.0 | -6.3 | -8 to 15 at top |
| Knees stay straight | 6.0 to 6.1 | 6.0 to 6.0 | 0 to 15, every frame |
| No swinging: trunk angle change | 5.2 | 5.1 | at most 15 |
| Shoulders stay under the bar (cm behind it) | 1.8 to 8.4 | 1.5 to 7.5 | -2 to 12, every frame |
| Balanced under the bar: centre of mass, front to back (cm, a seven-part estimate) | -0.1 to 0.1 | -0.1 to 0.0 | -1 to 1, every frame |
| Overhand grip: palms face forward (° from straight ahead) | 2.9 to 2.9 | 2.9 to 2.9 | 0 to 25, every frame |
| Hands a little wider than the shoulders (grip width / shoulder width) | 1.3 to 1.3 | 1.3 to 1.3 | 1.1 to 1.5, every frame |
| Head and body stay clear of the bar (cm) | 32 to 32 | 28 to 29 | 0.5 to 999, every frame |
| Feet off the floor (cm) | 6.7 to 83 | 10 to 79 | 5 to 999, every frame |
| Hands stay put on the bar: knuckle drift (cm) | 0.0 | 0.0 | at most 1.5 |
| Hands closed on the bar (cm gap, palm and fingers) | -0.7 to -0.7 | -0.3 to -0.3 | -0.8 to 1.0, every frame |
| Lowering is slower than lifting | 3.0 s down, 1.4 s up | 3.0 s down, 1.4 s up | down at least as long as up |
| No joint jumps (over 8 mm in a frame and more than twice its neighbours) | none | none | none |
| Nothing goes through the floor (cm) | 6.7 | 10 | lowest point at or above -0.6 |
| Smooth: no bone turns faster than 400°/s | 112°/s (calf_l, frame 21) | 112°/s (thigh_r, frame 21) | at most 400°/s |
| Loop closes (last frame meets the first, cm) | 0.0 | 0.0 | at most 0.2 |
| Hands and arms never pass into the trunk, head or legs (cm inside) | 0 | 0 | at most 1.0 |
| Equipment never passes into the body, nor the body into it (cm inside) | 0 | 0 | at most 1.0 |
<!-- checks:end -->

## Sources

- Rohmann R (CSCS). 6 Exercises for a Stronger Core. American Council on Exercise, 28 May 2015. [acefitness.org](https://www.acefitness.org/resources/pros/expert-articles/5452/6-exercises-for-a-stronger-core/). Read 17 December 2026.
- McGill S, Andersen J, Cannon J. Muscle activity and spine load during anterior chain whole body linkage exercises: the body saw, hanging leg raise and walkout from a push-up. *J Sports Sci* 2015;33(4):419-426. [PubMed](https://pubmed.ncbi.nlm.nih.gov/25111163/), [doi:10.1080/02640414.2014.946437](https://doi.org/10.1080/02640414.2014.946437). Abstract read.
