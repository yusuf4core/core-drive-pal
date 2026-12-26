# Dumbbell hammer curl (dumbbell)

## Sources
- [Hammer Curl, ACE Exercise Library](https://www.acefitness.org/resources/everyone/exercise-library/10/hammer-curl/): split stance, core braced, shoulder blades down and back, head in line; closed neutral grip with palms facing the body; start with dumbbells alongside the thighs and elbows fully extended; curl until the dumbbells reach the front of the shoulders; elbows close to the body and not drifting forward; wrists straight; no back arching or shrugging; lower until elbows are fully extended.
- [Bicep Curl, ACE Exercise Library](https://www.acefitness.org/resources/everyone/exercise-library/70/bicep-curl/): wrists, elbows and shoulders in a straight line at the start, elbows kept by the sides, chest still, only the arms move.
- [Kleiber, Kunz and Disselhorst-Klug, Muscular coordination of biceps brachii and brachioradialis in elbow flexion with respect to hand position, Frontiers in Physiology 2015](https://www.frontiersin.org/articles/10.3389/fphys.2015.00215/full): in the neutral (hammer) and supinated positions biceps brachii and brachioradialis work at a similar level across 0 to 120 degrees of elbow flexion; biceps activity does not change with hand position.
- [Biceps curl, Wikipedia](https://en.wikipedia.org/wiki/Biceps_curl): brachioradialis works best with palms facing in, brachialis is unaffected by forearm rotation, elbows kept at the sides, no swinging. Supporting source.
- The search budget ran out before an NASM hammer curl page could be found (guessed NASM URLs returned 404), so NASM is not cited here.

## Where sources disagree
- Stance: ACE uses a split stance for stability; most coaching uses a parallel hip-width stance. Chosen: parallel stance about hip width (symmetric figure, house rule standing start).
- Arms: both at once or alternating (ACE allows both). Chosen: both arms together.
- Top height: ACE says to the front of the shoulders; the EMG study covered up to 120 degrees of flexion. Chosen: forearm close to vertical, elbow inside angle about 30 to 60, elbows staying by the sides.

## Start position
Standing tall, feet about hip width, knees and hips straight, trunk vertical, neutral spine, shoulder blades down and back, head neutral, eyes forward. Arms hanging by the sides (shoulder 0 to 15), elbows straight, one dumbbell in each hand with a neutral grip (palms facing the thighs, thumbs forward), dumbbells alongside the thighs, wrists straight. Load over the midfoot.

## End position
Elbows flexed until the dumbbells reach the front of the shoulders (elbow inside angle about 30 to 60), thumbs up, palms still facing in, wrists straight. Upper arms still close to the sides, drifting forward no more than about 20 degrees. Trunk still vertical, no lean back, shoulders not shrugged.

## Middle position (if needed)
Not needed.

## Camera
Front-side oblique, azimuth 60, elevation 5. A pure side view shows the elbow bend but hides the neutral grip (the one thing that makes this a hammer curl, not a biceps curl); a front view hides the elbow angle. At about 60 degrees both the elbow bend and the thumbs-up dumbbells read clearly.

## Common faults
- Swinging or leaning the trunk back to start the weight.
- Elbows drifting forward or flaring out.
- Wrists bending or the grip turning palms-up.
- Shrugging the shoulders.
- Not lowering to full elbow extension at the bottom.
- Arching the lower back.

## Primary muscles
Biceps, forearms (brachioradialis). Brachialis sits under biceps for highlighting.

## Confidence
High for the start and end shapes; the exact top elbow range is coach to check.

```pose-rules
{
  "camera": {"view": "front-side oblique", "azimuth": 60, "elevation": 5, "why": "Shows both the elbow bend and the thumbs-up neutral grip that a pure side or front view would hide."},
  "symmetric": true,
  "middle": false,
  "muscles": ["biceps", "forearms"],
  "start": {"standing": true, "knee": [170, 180], "hip": [170, 180], "trunk": [-5, 5], "spine": "neutral", "elbow": [165, 180], "shoulder": [0, 15], "load_fwd_cm": [-5, 10], "advisory": ["load_fwd_cm"]},
  "end": {"standing": true, "knee": [170, 180], "hip": [170, 180], "trunk": [-5, 5], "spine": "neutral", "elbow": [25, 70], "shoulder": [0, 25]},
  "confidence": "high",
  "coach_to_check": ["end elbow 30 to 60", "end shoulder up to 20", "start load_fwd_cm -5 to 10 (dumbbells beside the thighs)"],
  "coach_review": {"date": "21 December 2026", "file": "4Core_Exercise_Form_Review.pdf", "page": 70, "verdict": "KEEP / REFINE", "note": "internal production review, not a clinical or professional sign-off"}
}
```

## Coach review, 21 December 2026 (page 70, KEEP / REFINE)

From `4Core_Exercise_Form_Review.pdf`, an internal production review: not a clinical or professional sign-off. Where this section differs from the sections above, this section applies. Ranges marked advisory are warnings, never failures.

- Elbow about 25 to 70 and upper arm 0 to 25; the start load position is descriptive, not a cm cutoff.
- Palms facing in at both ends, wrists straight, upper arms steady; no body sway.

## Independent review

Reviewed by a separate agent that had not seen this spec: it was given only the source links and the rendered start and end stills (both bodies, light).

Verdict: PASS
Reviewed: 2026-12-18, against ACE Exercise Library: Hammer Curl; ACE Exercise Library: Bicep Curl
Issues: none
Notes: Neutral grip (palms facing the body), upright torso, elbows at the sides, dumbbells to the front of the shoulders. Biceps and forearm tinted, which fits brachioradialis and brachialis work.

## Earlier clip spec (before the December 2026 re-research, not re-checked)

Status: **needs coach review**. Clip id: `hammer-curl`. Bodies: male and female.
Evidence: written guidance (ACE) and measured muscle activity across grips (Coratella 2023, abstract).
Builds on `specs/dumbbell-curl.md`: the same stance, tempo and arm path, with the palms facing each other.

### Positions

- **Start:** standing tall, a dumbbell in each hand at arm’s length beside the thighs, palms facing the body, elbows straight. Shoulder blades down and back, head in line with the spine.
- **Curl:** the elbows bend and the dumbbells rise towards the front of the shoulders. The palms keep facing each other, the wrists stay straight, the elbows do not travel forward and the shoulders do not shrug.
- **Top:** dumbbells near the front of the shoulders.
- **Lower:** slowly back to straight elbows, the same grip all the way.

### Bar or hand path

Each dumbbell follows an arc about the elbow, its handle pointing fore and aft. The elbows drift forward by no more than 5 cm.

### Tempo

1.0 s up, 0.3 s at the top, 2.0 s down, 0.3 s at the bottom. Loop 3.6 s. Every move eases in and out. Lowering is never faster than lifting. ACE says “slowly” both ways and gives no numbers: these are the dumbbell curl clip’s.

### Breathing cue points

- Out on the curl (frame 0 to 1.0 s).
- In on the way down (1.3 to 3.3 s).

From ACE: breathe out as the elbows bend, in as they straighten.

### Common faults the clip avoids

- Arching the lower back or swinging the trunk.
- Elbows travelling forward.
- Wrists bending.
- Shrugging.

### On these characters

- **Feet.** ACE describes a split stance. The clip stands with the feet level, as in the dumbbell curl. For the coach to decide.
- **Both arms together.** ACE allows one arm at a time or both.
- **Hands wide of the shoulders.** With the handles fore and aft, a dumbbell’s head has to pass the outside of the thigh. On these bodies that puts the wrists 7 cm (him) and 10 cm (her) outside the shoulder joints, so the arms hang a little away from the body. The elbows are 4 cm (him) and 5 cm (her) outside the shoulder joints; the rule allows 9.
- **Elbows.** The arms start 9° (him) and 2° (her) short of straight, not fully straight as ACE says, so the hands stay closed on the handles without the elbow locking. The dumbbell curl does the same.
- **Arm proportions.** The forearms are long for the upper arms, so at the top the dumbbells are in front of the shoulders, not touching them.
- Coratella 2023 measured ten bodybuilders: the biceps worked less with the neutral grip than with the palms up (the abstract gives 12% less on the way up). It supports what the exercise is for, not the positions.

### Checks and what the clips measure

<!-- checks:start -->
Written by `tools/spec_checks.py`. male: 20 of 20 pass, female: 20 of 20 pass.

| Rule | Male | Female | Must be |
| --- | --- | --- | --- |
| No swinging: trunk | -0.0 to -0.0 | 0.2 to 0.2 | -3 to 3, every frame |
| Upper arms by the sides (° forward of vertical) | -1.1 to 9.0 | -1.1 to 9.0 | -5 to 15, every frame |
| Elbows move little (cm) | 4.1 | 2.7 | at most 5.0 |
| Arms nearly straight at the bottom: elbow | 8.7 to 8.7 | 2.3 | 0 to 15 at bottom |
| Elbows fully bent at the top | 135 to 135 | 131 to 132 | peak 120 to 150 |
| Wrists neutral, from the side (° of bend between hand and forearm) | 0.1 to 3.5 | 0.0 to 6.7 | 0 to 10, every frame |
| Elbows close to the body (cm outside the shoulder joint) | 3.6 to 3.8 | 5.0 to 5.2 | -3 to 9, every frame |
| Hands closed on the handles (cm gap, palm and fingers) | -0.7 to -0.7 | -0.1 to -0.1 | -0.8 to 1.0, every frame |
| Dumbbells clear the body (cm) | 1.6 to 21 | 1.9 to 20 | 0.5 to 999, every frame |
| Feet planted: ankle drift (cm) | 0.0 | 0.0 | at most 0.2 |
| Heels and balls of the feet stay down: ball drift (cm) | 0.0 | 0.0 | at most 0.2 |
| Knees soft, not locked or bent: knee | 1.8 to 1.8 | 1.9 to 1.9 | 0 to 8, every frame |
| Lowering is slower than lifting | 2.0 s down, 1.0 s up | 2.0 s down, 1.0 s up | down at least as long as up |
| Palms face each other (° from facing straight inwards) | 0.0 to 0.0 | 0.0 to 0.0 | 0 to 20, every frame |
| No joint jumps (over 8 mm in a frame and more than twice its neighbours) | none | none | none |
| Nothing goes through the floor (cm) | 0.0 | -0.0 | lowest point at or above -0.6 |
| Smooth: no bone turns faster than 400°/s | 276°/s (thumb_02_r, frame 17) | 277°/s (thumb_03_l, frame 17) | at most 400°/s |
| Loop closes (last frame meets the first, cm) | 0.0 | 0.0 | at most 0.2 |
| Hands and arms never pass into the trunk, head or legs (cm inside) | 0 | 0 | at most 1.0 |
| Equipment never passes into the body, nor the body into it (cm inside) | 0 | 0 | at most 1.0 |
<!-- checks:end -->

### Sources

- ACE Exercise Library: hammer curl. [acefitness.org](https://www.acefitness.org/resources/everyone/exercise-library/10/hammer-curl/). Read 17 December 2026.
- Coratella G, Tornatore G, Longo S, et al. Biceps brachii and brachioradialis excitation in biceps curl exercise: different handgrips, different synergy. *Sports (Basel)* 2023;11(3):64. [PubMed](https://pubmed.ncbi.nlm.nih.gov/36976950/), [doi:10.3390/sports11030064](https://doi.org/10.3390/sports11030064). Abstract read.
