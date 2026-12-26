# Diamond push-up (bodyweight)

## Sources
- [ACE Study Identifies Best Triceps Exercises, ACE (University of Wisconsin-La Crosse EMG study)](https://www.acefitness.org/certifiednewsarticle/3008/ace-study-identifies-best-triceps-exercises): triangle (diamond) push-up had the highest triceps EMG of eight exercises; thumbs and forefingers together form a triangle; rigid torso, head in line with spine, feet together, no sagging or piking; lower until chest or chin touches the floor; press to full elbow extension.
- [Selective Activation of Shoulder, Trunk, and Arm Muscles: push-up variants, Marcolin et al. 2015, J Athl Train (PMC full text)](https://pmc.ncbi.nlm.nih.gov/articles/PMC4732391): narrow-base push-up with thumbs and forefingers touching below the centre of the sternum; rigid posture, trunk and legs aligned, looking ahead; narrow base gave greater triceps and pectoralis activation than wide.
- [Push-Up, NASM Exercise Library](https://www.nasm.org/resource-center/exercise-library/push-up): straight line from head to heels, neutral spine, feet together or hip-width; chest nearly to the floor; faults: sagging hips, limited range; primary pectoralis major and triceps.
- Supplementary, from search summary only: Cogley et al. 2005 (J Strength Cond Res) found greater triceps and pectoralis EMG with a narrow base than a wide one.

## Where sources disagree
- Depth: ACE says chest or chin to the floor; NASM (standard push-up) says chest nearly to the floor, or elbows to 90 if mobility limits. Chosen: chest just above the hands, elbow 35 to 80.
- Hand position: under the sternum (Marcolin) versus "under the chest" generally. Chosen: diamond under the lower sternum.
- Elbow path: not specified by these sources for the diamond; coaching standard is elbows back along the ribs, not flared. Coach to check.

## Start position
- High plank on straight arms (elbow 165 to 180), hands together under the lower sternum, index fingers and thumbs touching to form a diamond.
- Body in one straight line head to heels: hip 165 to 180, knee 165 to 180. Trunk about +70 to +85 (head higher than feet).
- Shoulder 55 to 85 (arm roughly vertical, slightly behind the shoulder because the hands are under the sternum).
- Feet together or hip-width on the toes. Neutral spine, head in line, eyes to the floor just ahead of the hands.

## End position
- Chest lowered to just above the hands; elbows bent (35 to 80) and pointing back along the body, not out to the sides.
- Body still one straight line: hip 165 to 180, knee 165 to 180, trunk about +78 to +92.
- Shoulder about 15 to 50 (upper arms close to the ribs, pointing back).
- Neutral neck, no chin poking forward.

## Middle position (if needed)
Not needed.

## Camera
Three-quarter front-side, azimuth 60, elevation 20. The side component shows the straight body line and depth; the elevated front component shows the diamond hand position and the elbows tracking back, which a pure side view hides.

## Common faults
- Hips sagging or piked (hip under 165).
- Elbows flared out wide.
- Hands under the face or neck instead of the sternum, or hands not touching.
- Half reps (elbow over 100 at the bottom).
- Head dropping or chin jutting to reach the floor.

## Primary muscles
triceps, pectorals, anterior deltoid

## Confidence
Medium: hand placement and alignment are well sourced; elbow and shoulder angles at the bottom are not measured in any source.

```pose-rules
{
  "camera": {"view": "three-quarter", "azimuth": 60, "elevation": 20, "why": "Side component shows the body line and depth; the elevated front component shows the diamond hands and elbows tracking back."},
  "figure_camera": {"view": "front three-quarter", "azimuth": 55, "elevation": 14, "why": "The hands together, the face clear of them and the elbows drawn back all show, and the triceps lead (26 December 2026 notes and review)."},
  "symmetric": true,
  "middle": false,
  "muscles": ["triceps", "pectorals", "anterior deltoid"],
  "start": {"knee": [165, 180], "hip": [165, 180], "trunk": [70, 85], "elbow": [165, 180], "shoulder": [55, 85], "spine": "neutral"},
  "end": {"knee": [165, 180], "hip": [165, 180], "trunk": [78, 92], "elbow": [50, 100], "shoulder": [15, 50], "spine": "neutral"},
  "confidence": "medium",
  "coach_to_check": ["bottom elbow 35 to 80 (derived from chest-to-hands depth, not measured)", "bottom shoulder 15 to 50", "elbow path back along the ribs"],
  "coach_review": {"date": "21 December 2026", "file": "4Core_Exercise_Form_Review.pdf", "page": 49, "verdict": "KEEP / REFINE", "note": "internal production review, not a clinical or professional sign-off"}
}
```

## Coach review, 21 December 2026 (page 49, KEEP / REFINE)

From `4Core_Exercise_Form_Review.pdf`, an internal production review: not a clinical or professional sign-off. Where this section differs from the sections above, this section applies. Ranges marked advisory are warnings, never failures.

- Elbow about 50 to 100 and upper arm 15 to 50 if the wrists are comfortable; hands narrower, under the chest (a thumb and index diamond is optional).
- Forearms stable, elbows track back or diagonally, the chest comes towards the hands; no finger contact required, no extreme elbow tuck.

## Independent review

Reviewed by a separate agent that had not seen this spec: it was given only the source links and the rendered start and end stills (both bodies, light).

Verdict: MINOR
Reviewed: 2026-12-18, against ACE Study Identifies Best Triceps Exercises (triangle push-up); Push-Up (NASM)
Issues:
- Both, start and end: hands sit close together but no thumb and index finger triangle is visible; show the hands touching in a diamond under the chest (ACE)
- Both, end: chest lowers close to the floor and the body stays straight, but check the elbows stay tight rather than flaring (ACE, NASM)
Notes: Plank line, depth and tinted chest and arms are right.

## Earlier clip spec (before the December 2026 re-research, not re-checked)

Status: **needs coach review**. Clip id: `diamond-push-up`. Bodies: male and female.
Evidence: two measured studies of hand position (Cogley 2005 and Youdas 2010, according to PubMed, abstracts only), ACE’s push-up page for the shared technique, and one news article posted by ACE for the hand shape. No technique page for this exercise could be read. Treat the hand position as the part most in need of a coach.

### Positions

- **Start:** hands together under the upper chest, turned in so the thumbs and first fingers make a diamond. Arms straight but not locked. One line from head to heels, on the toes, legs straight.
- **Descent:** the body lowers as one piece. Elbows bend back and stay near the body.
- **Bottom:** chest just off the hands’ floor (5 cm in the clip).
- **Press:** push the floor away until the arms are straight but not locked.

### Bar or hand path

The hands and toes do not move. The shoulders travel down and slightly forward, then back.

### Tempo

1.6 s down, 0.2 s at the bottom, 1.1 s up, 0.4 s at the top. Loop 3.3 s. Every move eases in and out. Lowering is never faster than lifting. None of the sources gives a tempo; this is the push-up clip’s.

### Breathing cue points

- In on the way down (frame 0 to 1.6 s).
- Out on the press (from 1.8 s).

None of the sources gives a breathing cue for this exercise. This is the general rule in the NSCA text, as in the push-up spec: breathe out through the hardest part and in on the way back.

### Common faults the clip avoids

- Hips sagging.
- Hips piking up.
- Head dropping or craning.
- Half reps.
- Elbows flared straight out.

### On these characters

- **How close the hands are.** Both studies compared a narrow base with shoulder width and a wide base, and found more triceps activity with the narrow base. Their abstracts do not say how narrow. The article ACE posted describes the diamond of thumbs and first fingers under the upper chest, and that is what the clip draws. The hands are turned in 42° and sit 3.4 cm (him) and 3.6 cm (her) apart, close enough to read as together at app size without the fingers passing through each other.
- **The hand rule changed.** The first draft asked for the wrists within 0.6 of the distance between the shoulder joints. Hands 17 to 19 cm long, turned in until the fingertips meet, cannot do that on either body: he measures 0.8 and she 0.9. The rule now measures the gap between the hands (0 to 5 cm) and asks only that the wrists are inside the shoulders. That is a rule changed after a clip had failed, and it is yours to accept or reverse.
- **Depth.** As the push-up: 5 cm short of the floor. The depth rule takes the nearer of the chest and the head, as for the two box push-ups.
- **Even elbows.** One hand sits about 1 cm further towards the feet than the other, so both elbows reach the same angle at the top. On the push-up the same correction is made sideways; with the hands together, sideways changes the reach too little.
- **Elbows.** ACE’s push-up page allows a flare and gives the tucked version as easier on the shoulders. The article describes the classic push-up with the elbows tight to the body. The clip keeps them well inside 60° from the trunk.

### Checks and what the clips measure

<!-- checks:start -->
Written by `tools/spec_checks.py`. male: 23 of 23 pass, female: 23 of 23 pass.

| Rule | Male | Female | Must be |
| --- | --- | --- | --- |
| One line from shoulders to ankles, from the side (° at the hip, 180 is straight) | 180 to 180 | 179 to 180 | 170 to 180, every frame |
| Arms straight at the top: elbow | 4.7 to 5.3 | 4.9 to 5.2 | 0 to 12 at top |
| Elbows bend to a right angle or more at the bottom | 118 to 120 | 121 to 123 | 90 to 130 at bottom |
| Chest or head just off the surface under the hands at the bottom (cm, the nearer of the two) | 5.0 | 5.0 | 2 to 8 at bottom |
| Head and chest clear of that surface (cm) | 5.0 to 23 | 5.0 to 24 | 2 to 999, every frame |
| Elbows not flared at the bottom (° between upper arm and trunk) | 29 to 30 | 36 to 36 | 0 to 60 at bottom |
| Hands under the chest at the top (cm towards the feet from the shoulder joints) | 9.4 to 11 | 8.5 to 10 | 2 to 20 at top |
| Hands together: gap between them (cm) | 3.4 to 3.4 | 3.6 to 3.6 | 0 to 5, every frame |
| Wrists inside the shoulders (hand width / shoulder width) | 0.8 to 0.8 | 0.9 to 0.9 | 0.3 to 1.0, every frame |
| Hands stay put: wrist and knuckle drift (cm) | 0.0 | 0.0 | at most 0.3 |
| Palms flat on their surface (cm, lowest point of the hands) | -0.2 to -0.2 | -0.2 to 0.2 | -0.6 to 0.5, every frame |
| Toes stay put: ball drift (cm) | 0.0 | 0.0 | at most 0.2 |
| Toes on their surface (cm, lowest point of the feet) | 0.0 to 0.0 | -0.1 to -0.1 | -0.6 to 0.5, every frame |
| Legs straight: knee | 1.8 to 1.8 | 1.9 to 1.9 | 0 to 8, every frame |
| Head in line with the body (° between head and trunk) | 11 to 11 | 9.4 to 9.5 | 0 to 20, every frame |
| Only hands and toes touch: trunk and legs clear of the floor (cm) | 5.0 to 15 | 5.0 to 14 | 2 to 999, every frame |
| Lowering is slower than lifting | 1.6 s down, 1.1 s up | 1.6 s down, 1.1 s up | down at least as long as up |
| No joint jumps (over 8 mm in a frame and more than twice its neighbours) | none | none | none |
| Nothing goes through the floor (cm) | -0.2 | -0.2 | lowest point at or above -0.6 |
| Smooth: no bone turns faster than 400°/s | 96°/s (upperarm_twist_02_r, frame 76) | 108°/s (upperarm_r, frame 75) | at most 400°/s |
| Loop closes (last frame meets the first, cm) | 0.0 | 0.0 | at most 0.2 |
| Hands and arms never pass into the trunk, head or legs (cm inside) | 0 | 0 | at most 1.0 |
| Equipment never passes into the body, nor the body into it (cm inside) | 0 | 0 | at most 1.0 |
<!-- checks:end -->

### Sources

- Cogley RM, Archambault TA, Fibeger JF, Koverman MM, Youdas JW, Hollman JH. Comparison of muscle activation using various hand positions during the push-up exercise. *J Strength Cond Res* 2005;19(3):628-633. [PubMed](https://pubmed.ncbi.nlm.nih.gov/16095413/), [doi:10.1519/15094.1](https://doi.org/10.1519/15094.1). Abstract read.
- Youdas JW, Budach BD, Ellerbusch JV, Stucky CM, Wait KR, Hollman JH. Comparison of muscle-activation patterns during the conventional push-up and Perfect·Pushup exercises. *J Strength Cond Res* 2010;24(12):3352-3362. [PubMed](https://pubmed.ncbi.nlm.nih.gov/20664364/), [doi:10.1519/JSC.0b013e3181cc23b0](https://doi.org/10.1519/JSC.0b013e3181cc23b0). Abstract read.
- ACE Exercise Library: push-up, for what the variation shares with it. [acefitness.org](https://www.acefitness.org/resources/everyone/exercise-library/41/push-up/). Read 17 December 2026.
- Digap E. What muscles do pushups work? Tips how to do them correctly. HealthNews, 15 February 2023, as posted in the ACE press room. [acefitness.org](https://www.acefitness.org/about-ace/press-room/in-the-news/8284/what-muscles-do-pushups-work-tips-how-to-do-them-correctly-healthnews/). Read 17 December 2026. A news article, not a technique page.
- ExRx refused the request, so its page was not read.
