# Table inverted row (bodyweight)

## Sources
- [ACE-sponsored research: What is the best back exercise?, ACE](https://www.acefitness.org/education-and-resources/professional/certified/april-2018/6959/ace-sponsored-research-what-is-the-best-back-exercise): inverted row described as hanging under a waist-height bar with a wider than shoulder-width grip, body straight, heels on the floor, arms fully extended, chest pulled to the bar with shoulder blades pulled back; strong for middle trapezius, latissimus dorsi and infraspinatus.
- [Table row, Physitrack home exercise](https://us.physitrack.com/home-exercise-video/table-row): lie on the back under a table, hold the edges, keep the body rigid and straight, pull up towards the table, do not hike the shoulders to the ears, lower under control.
- [Inverted row, Wikipedia](https://en.wikipedia.org/wiki/Inverted_row): bar at about chest height when standing, overhand grip, heels on the ground, body straight throughout, chin tucked, pull until the chest touches the bar; cites Fenwick et al. 2009 (inverted row gave the highest latissimus, upper back and hip extensor activation of the rows tested). Supporting source.
- Fenwick, Brown and McGill 2009 (PubMed 19197209) and the Snarr and Esco inverted row papers were found but could not be read (cookie wall, unreadable PDF), so they are not cited for any number.

## Where sources disagree
- Grip width: ACE study used wider than shoulder width; home-exercise sources note a very wide grip limits how high you can pull. Chosen: hands on the table edge just wider than shoulder width, overhand.
- Legs: most sources use straight legs with heels down; easier versions bend the knees with feet flat. Chosen: straight legs, heels on the floor, as the standard inverted row. A table is lower than a rack bar, so the body is nearly flat.

## Start position
Lying on the back under a sturdy table, chest under the table edge. Hands grip the edge just wider than shoulder width, overhand. Arms straight, pointing up to the edge (upper arms roughly perpendicular to the trunk). Body lifted just off the floor in one straight line from heels to head: knees and hips straight, glutes tight, neutral spine, chin slightly tucked, eyes up at the underside of the table. Trunk close to flat, about 75 to 88 degrees back from vertical (head slightly higher than heels).

## End position
Chest pulled up to (or within a few centimetres of) the table edge. Elbows bent about 60 to 100 degrees, driven down towards the floor at about 45 degrees from the trunk, shoulder blades squeezed together and down. Body still rigid and straight from heels to head, so the whole line pivots around the heels and the trunk rises to about 60 to 80 degrees back from vertical. Head neutral, not reaching the chin to the table.

## Middle position (if needed)
Not needed.

## Camera
Side view, azimuth 90, elevation 10. The rigid body line, the pivot on the heels and the arm bend read only from the side; a little elevation keeps the far arm and the tabletop edge visible. The table itself should be drawn simply so it does not hide the chest.

## Common faults
- Hips sagging towards the floor (body not straight) or bridging the hips higher than the line.
- Chin jutting up to the table instead of the chest coming to it.
- Shoulders shrugged towards the ears.
- Elbows flared straight out to the sides at 90 degrees.
- Partial pull with the chest far from the table.
- Gripping a table that could tip (setup must look sturdy).

## Primary muscles
Lats, upper back (rhomboids, middle trapezius), rear deltoid, biceps.

## Confidence
Medium. The body line and end point are well agreed; trunk ranges are derived from typical table height (about 72 to 76 cm) and arm length, not measured. Coach to check those.

```pose-rules
{
  "camera": {"view": "side", "azimuth": 90, "elevation": 10, "why": "The rigid heel-to-head line, the pivot on the heels and the elbow bend read from the side; slight elevation shows the far arm and the table edge."},
  "symmetric": true,
  "middle": false,
  "muscles": ["lats", "upper back", "rear deltoid", "biceps"],
  "start": {"knee": [170, 180], "hip": [165, 180], "trunk": [-88, -72], "spine": "neutral", "elbow": [160, 180], "shoulder": [55, 100], "advisory": ["shoulder", "trunk"]},
  "end": {"knee": [170, 180], "hip": [165, 180], "trunk": [-80, -58], "spine": "neutral", "elbow": [40, 105], "shoulder": [0, 55], "advisory": ["elbow", "shoulder", "trunk"]},
  "confidence": "medium",
  "coach_to_check": ["start trunk -88 to -72", "end trunk -80 to -58", "end shoulder 20 to 55", "start shoulder 70 to 100"],
  "coach_review": {"date": "21 December 2026", "file": "4Core_Exercise_Form_Review.pdf", "page": 17, "verdict": "VARIANT / SAFETY", "note": "internal production review, not a clinical or professional sign-off"}
}
```

## Coach review, 21 December 2026 (page 17, VARIANT / SAFETY)

From `4Core_Exercise_Form_Review.pdf`, an internal production review: not a clinical or professional sign-off. Where this section differs from the sections above, this section applies. Ranges marked advisory are warnings, never failures.

- Not for launch (Yusuf, 21 December 2026): an ordinary table could tip or fail.
- If ever kept: a rated bar or suspension trainer, never an ordinary table unless designed and tested for the load.
- Height and foot placement allow a full arm reach and the chest towards the grip without the head in the way.
- Advisory: start shoulder 55 to 100, end elbow 40 to 105, end shoulder 0 to 55; trunk depends on the support height.
- Body rigid, heels down, grip secure, head neutral.

## Independent review

Reviewed by a separate agent that had not seen this spec: it was given only the source links and the rendered start and end stills (both bodies, light).

Verdict: MINOR
Reviewed: 2026-12-18, against Inverted row (Wikipedia); Table row (Physitrack)
Issues:
- Both, start: body lies along the floor with hips down, so it reads as lying flat rather than hanging from the table edge with straight arms; lift the hips slightly off the floor, heels only (Wikipedia, Physitrack)
- Both, end: head tilts back past the table edge; keep the chin tucked and neck in line with the spine (Wikipedia)
Notes: Body stays straight, chest reaches the table edge, back muscles tinted. Right exercise.

## Earlier clip spec (before the December 2026 re-research, not re-checked)

Status: **needs coach review**. Clip id: `table-row`. Bodies: male and female.
Evidence: two written guides with usable content (Coach and StrengthLog, read on 18 December 2026). Coach names a table as a home option; StrengthLog describes the same row from a bar in a rack. BarBend has no table section, and Nerd Fitness returned 404.

### Positions

- **Start (bottom):** lying under a sturdy table, hands on its edge, overhand, slightly wider than the shoulders (StrengthLog). Arms straight, heels on the floor (StrengthLog, Coach), body in “a straight line from your head to your heels” (Coach).
- **Top:** pulled up until the chest touches the edge (Coach, StrengthLog). The clip stops 1 cm short.
- **Down:** lowered slowly to straight arms (Coach), with control (StrengthLog).

### Bar or hand path

The hands stay on the table edge. The body swings about the heels.

### Tempo

1.2 s up, 0.5 s held, 2.0 s down, 0.4 s at the bottom. Loop 4.1 s. Coach and StrengthLog say only “slowly” and “with control” on the way down. BarBend’s general bodyweight-row tempo is 2 seconds each way with 2-second holds.

### Breathing cue points

In on the way up, out on the way down (StrengthLog).

### Common faults the clip avoids

- Chin jab (Coach): the head stays in line with the trunk.
- Hip sag and hip thrust (Coach): the body stays straight from head to heels.

### On these characters

- **Safety.** Coach stresses that the table must be sturdy and heavy enough not to tip. Drawn as a solid four-legged table; the app should repeat that warning.
- **Which way round.** The legs go under the table and the head is out past the edge, so the head cannot hit the tabletop as the chest comes up.
- **Body angle.** Set by the table height (76 cm): about 4 to 21 degrees from the floor for him and 7 to 23 for her.
- **Uneven arms.** The male model’s right arm reaches a little shorter than his left, so the body hangs turned half a degree to even the elbows. Not visible.
- **Knees.** Straight (Coach: a bent knee “will halve the resistance”, which is the easier version).

### Checks and what the clips measure

<!-- checks:start -->
Written by `tools/spec_checks.py`. male: 17 of 17 pass, female: 17 of 17 pass.

| Rule | Male | Female | Must be |
| --- | --- | --- | --- |
| Straight from head to heels: no hip sag or thrust (° bend at the hips) | 0.3 to 0.3 | 0.3 to 0.4 | 0 to 10, every frame |
| Arms straight at the bottom: elbow | 3.9 to 3.9 | 12 to 12 | 0 to 12 at bottom |
| Chest pulled up to the table at the top (cm gap) | 0.9 | 1.0 | 0 to 3 at top |
| Back clear of the floor (cm) | 3.9 to 30 | 7.9 to 31 | 1 to 999, every frame |
| Heels on the floor (cm, lowest point of the feet) | -0.4 to 0.4 | -0.2 to 0.3 | -0.6 to 0.6, every frame |
| Hands slightly wider than the shoulders (grip width / shoulder width) | 1.2 to 1.2 | 1.2 to 1.2 | 1.05 to 1.5, every frame |
| Hands closed on the table edge (cm gap, palm and fingers) | -0.7 to -0.7 | -0.3 to -0.3 | -0.8 to 1.0, every frame |
| Both hands move together: elbows (° apart) | 0.0 to 0.3 | 0.0 to 0.2 | 0 to 5, every frame |
| Head in line with the trunk, no chin jab (° between them) | 0.6 to 0.6 | 1.7 to 1.8 | 0 to 20, every frame |
| Legs straight: knee | 1.8 to 1.8 | 1.9 to 3.0 | 0 to 10, every frame |
| Lowering is slower than lifting | 2.0 s down, 1.2 s up | 2.0 s down, 1.2 s up | down at least as long as up |
| No joint jumps (over 8 mm in a frame and more than twice its neighbours) | none | none | none |
| Nothing goes through the floor (cm) | -0.4 | -0.2 | lowest point at or above -0.6 |
| Smooth: no bone turns faster than 400°/s | 135°/s (upperarm_twist_01_r, frame 22) | 134°/s (upperarm_twist_01_r, frame 21) | at most 400°/s |
| Loop closes (last frame meets the first, cm) | 0.0 | 0.0 | at most 0.2 |
| Hands and arms never pass into the trunk, head or legs (cm inside) | 0 | 0 | at most 1.0 |
| Equipment never passes into the body, nor the body into it (cm inside) | 0 | 0 | at most 1.0 |
<!-- checks:end -->

### Sources

- Coach. How to do the inverted row. [coachweb.com/back-exercises/6907/how-to-do-the-inverted-row](https://www.coachweb.com/back-exercises/6907/how-to-do-the-inverted-row). Read 18 December 2026.
- StrengthLog. Inverted row. [strengthlog.com/inverted-row](https://www.strengthlog.com/inverted-row/). Read 18 December 2026.
- BarBend. Inverted rows at home (tempo only). [barbend.com/inverted-rows-home-bodyweight](https://barbend.com/inverted-rows-home-bodyweight). Read 18 December 2026.
