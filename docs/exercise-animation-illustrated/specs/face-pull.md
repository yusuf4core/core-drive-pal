# Cable face pull (cable)

## Sources
- [Face Pull, NASM Exercise Library](https://www.nasm.org/resource-center/exercise-library/face-pull): stand facing the cable, feet hip width, knees slightly bent, rope at about eye height, step back for tension, brace, shoulders back and down, retract the shoulder blades and drive the elbows back as the rope comes to the face; faults include shrugging, pulling with the arms, short range; primary rear deltoid and rhomboids.
- [Cuban-style face pull, Human Kinetics (book excerpt)](https://us.humankinetics.com/blogs/excerpt/cuban-style-face-pull): cable at face level, feet shoulder width, pronated grip, arms straight forward at shoulder height to start, pull with elbows high until the elbows line up with the shoulders, then rotate out to an L and squeeze the shoulder blades.
- [Cable face pulls (exercise video transcript), University of Nebraska Medical Center](https://www.unmc.edu/cfhl/_documents/cable_face_pulls_transcript.txt): pulley just above head height, rope with palms facing in, split stance, elbows high throughout, pull towards the forehead with the rope ends towards the ears, squeeze the shoulder blades.
- [Face pull (exercise), Wikipedia](https://en.wikipedia.org/wiki/Face_pull_(exercise)): elbows flared out; rear and lateral deltoids horizontally abduct, infraspinatus and teres minor externally rotate, middle and lower trapezius and rhomboids retract. Used only as a supporting source.
- NSCA Kinetic Select "Face Pull (Machine)" was found but refused automated access (HTTP 403).

## Where sources disagree
- Pulley height: eye height (NASM), face level (Human Kinetics), just above head (UNMC). Chosen: rope anchored at about forehead height so the pull is level or slightly downward.
- Stance: hip width (NASM), shoulder width (Human Kinetics), split stance (UNMC). Chosen: parallel stance about hip width with soft knees (symmetric figure).
- Grip: pronated handles (Human Kinetics) or rope with palms in (UNMC). Chosen: rope, thumbs pointing back at the finish, palms facing in or slightly down.
- Trunk: UNMC allows a slight lean back; others keep it upright. Chosen: upright, at most a slight lean back.

## Start position
Standing facing the stack, feet about hip width, knees soft, trunk upright and braced, neutral spine, head neutral, eyes forward. Arms reach straight forward towards the anchor at about shoulder to face height (shoulder angle about 80 to 100), elbows straight or nearly straight, shoulder blades set but not yet retracted.

## End position
Rope pulled to the face (hands level with the forehead or ears, either side of the head). Upper arms out to the sides at or slightly above shoulder height (shoulder angle about 80 to 105), elbows bent about 70 to 100 degrees, hands at or above elbow height (externally rotated, "double biceps" or L shape). Shoulder blades squeezed together and down, chest up, trunk still upright, no shrug, head neutral.

## Middle position (if needed)
Not needed.

## Camera
Front three-quarter view, azimuth 45, elevation 15. A pure side view hides the elbow flare and the hands opening either side of the face, and a back view hides the rope finishing at the face. From the front quarter, slightly above, the high flared elbows, the rotated forearms and the rope line to the anchor are all visible.

## Common faults
- Elbows dropping below the hands or below shoulder height (turns into a row).
- Shrugging the shoulders to the ears.
- Leaning back to heave the weight, or arching the lower back.
- Rope pulled to the chest or neck instead of the face.
- Forearms not rotating out at the finish (hands below elbows).
- Arms doing the work with no shoulder blade retraction.

## Primary muscles
Rear deltoid, upper back (rhomboids, middle trapezius). External rotators sit inside "rear deltoid / upper back" for highlighting.

## Confidence
Medium. Positions are consistent across sources; joint angles are taken from the described positions (arms straight forward, elbows level with shoulders in an L), not from measured kinematics.

```pose-rules
{
  "camera": {"view": "rear three-quarter", "azimuth": 145, "elevation": 6, "why": "Third-pass review, 22 December 2026 (page 4): change the member-facing view now. From behind and to the side the elbows out and back, the hands beside the temples and the split rope running forward to the eye-height pulley all show, with nothing crossing the face; the rear delts and upper back are the working muscles."},
  "symmetric": true,
  "middle": false,
  "muscles": ["rear deltoid", "upper back", "trapezius"],
  "start": {"standing": true, "knee": [160, 180], "hip": [170, 180], "trunk": [-8, 5], "spine": "neutral", "shoulder": [80, 100], "elbow": [160, 180]},
  "end": {"standing": true, "knee": [160, 180], "hip": [170, 180], "trunk": [-10, 5], "spine": "neutral", "shoulder": [70, 105], "elbow": [70, 110]},
  "confidence": "medium",
  "coach_to_check": ["end elbow 70 to 100", "end shoulder 80 to 105", "trunk lean back allowance to -10", "knee lower bound 160 (soft knees)"],
  "frame_warnings": ["Ends pulled apart: hands beside the face"],
  "coach_review": {"date": "21 December 2026", "file": "4Core_Exercise_Form_Review.pdf", "page": 9, "verdict": "REDRAW", "note": "internal production review, not a clinical or professional sign-off"}
}
```

## Coach review, 21 December 2026 (page 9, REDRAW)

From `4Core_Exercise_Form_Review.pdf`, an internal production review: not a clinical or professional sign-off. Where this section differs from the sections above, this section applies. Ranges marked advisory are warnings, never failures.

- Rope anchor about face height; a longer split rope or separate ends.
- Hands beside the temples or ears, elbows out near shoulder level, forearms angled up and back, not across the skull.
- Elbow about 70 to 110, upper arm about 70 to 105, with the shoulder rotation shown.
- The hand spread in cm is relaxed (a warning); soft knees 160 to 180 and trunk -10 to +5 are fine. The cable clears the face.

## Independent review

Reviewed by a separate agent that had not seen this spec: it was given only the source links, the coach's correction note from the 21 December 2026 review and the rendered stills (both bodies, light).

Verdict: FAIL
Reviewed: 21 December 2026, against NASM Face Pull; Human Kinetics Cuban-style Face Pull
Issues:
- Both, end: the pull is lopsided; the near hand stays in front of the face above the rope join while the far hand is at the ear. Bring both hands beside the temples or ears, elbows out and back level with the shoulders (NASM: drive the elbows back; Human Kinetics: elbows line up with the shoulders, arms in an L; coach note)
- Both, end: the near upper arm points forward, not out to the side, so no shoulder rotation or shoulder blade squeeze shows (Human Kinetics; coach note)
- Both, end: the rope runs across the face and neck to the far hand; the cable must clear the face (coach note)
- Both, end: no working muscle is tinted; show rear deltoid and upper back (NASM: primary posterior deltoid, rhomboids)
- Both, start and end: the anchor sits at shoulder height, a little low; raise it to about face or eye height (NASM: rope at about eye height; coach note)
Notes: Start (arms straight forward at shoulder height, soft knees, upright trunk) is acceptable. The end position would teach an uneven, arm-led pull, so it must be redrawn.

## Earlier clip spec (before the December 2026 re-research, not re-checked)

Status: **needs coach review**. Clip id: `face-pull`. Bodies: male and female.
Evidence: two written how-to guides (ATHLEAN-X and PureGym, read on 18 December 2026). They disagree on the pulley height and the grip. NSCA’s face pull guide refused the request (HTTP 403) and NASM’s exercise page had no instructions. No source gives a joint angle.

### Positions

- **Start (reach):** standing tall, square to a cable stack with the rope on a pulley a little above the head. Feet hip width. Arms reaching up and forward to the rope, nearly straight, palms facing in.
- **End (squeeze):** the rope pulled towards the nose, its ends drawn apart, so the hands finish beside the face at about the height of the nose, above the elbows: the shoulders are turned out. The elbows are out to the sides and a little below the shoulders. The rope’s middle stays in front of the face.
- **Return:** the arms reach back out to the start under control.

### Bar or hand path

The hands travel from the pulley’s line towards the face, coming apart in the last part of the pull as they pass the chin. The hands lead and the elbows follow: the hands reach the end before the elbows go behind them (ATHLEAN-X). The trunk does not move.

### Tempo

1.2 s pulling, 0.8 s held at the face, 2.0 s returning, 0.3 s at the start. Loop 4.3 s. Every move eases in and out. ATHLEAN-X says to squeeze and hold, then return under control. PureGym says to pause briefly at the end and return under control. Neither gives numbers.

### Breathing cue points

**No source gives a breathing cue.** The usual pattern would be out on the pull (0 to 1.2 s) and in on the return (2.0 to 4.0 s). These cue points are mine and are for the coach to set.

### Common faults the clip avoids

- Leaning or swinging back to move the weight (ATHLEAN-X, PureGym): the trunk stays upright.
- Yanking the weight (PureGym): the pull is smooth and the return slower.
- Pulling to the chest, chin or overhead instead of the face (ATHLEAN-X).
- The elbows beating the hands, or lifting to shoulder height (ATHLEAN-X): the hands finish above the elbows, the elbows below the shoulders.
- A low pulley, which turns it into an upright row (ATHLEAN-X).

### On these characters

- **Pulley height.** ATHLEAN-X sets it a little above the top of the head and calls chest height a mistake. PureGym sets it at chest height. The clip follows ATHLEAN-X: 10 cm above the top of the head (1.90 m for him, 1.78 m for her). **This is for the coach.**
- **Grip.** ATHLEAN-X says underhand with the thumbs pointing back, and calls an overhand grip bad for the shoulders. PureGym says palms facing each other. The clip uses palms facing in, which turns thumbs-back as the hands come beside the face. **This is for the coach.**
- **Where the hands finish.** ATHLEAN-X says towards the nose; PureGym says to the face, ends apart, elbows up and out. The clip puts the hands 3 cm below the nose and 5 cm behind it, 14 to 15 cm either side of the middle. Hands at the height of the nose put his elbows a centimetre above his shoulders, against ATHLEAN-X’s rule, so the hands are a little lower.
- **The rope.** The rope’s middle crosses in front of the face at the end, as it does in real life. From the clip’s camera it passes across the eyes, so the camera is turned well to the side.
- **The grip on the rope.** The hand stays in line with the forearm and the rope bends where it leaves the fist. A hand kept square to the rope flipped over mid-pull, where the rope runs along the forearm.
- **Distance.** ATHLEAN-X and PureGym say to step back, without a number. The pulley is 1.20 m (him) and 1.12 m (her) in front of the feet.
- **Weight.** The clip shows no weight stack moving.

### Checks and what the clips measure

<!-- checks:start -->
Written by `tools/spec_checks.py`. male: 20 of 20 pass, female: 20 of 20 pass.

| Rule | Male | Female | Must be |
| --- | --- | --- | --- |
| Standing tall, no leaning back: trunk | 0.0 to 0.0 | 0.3 to 0.4 | -3 to 3, every frame |
| Arms nearly straight at the start: elbow | 11 to 13 | 12 to 13 | 0 to 25 at reach |
| Hands finish at the height of the nose (cm above it) | -5.9 | -7.0 | -8 to 8 at squeeze |
| Shoulders turned out: hands above the elbows at the end (cm) | 15 | 19 | 5 to 999 at squeeze |
| Elbows out and a little below the shoulders at the end (cm above the shoulder joints) | -2.5 | -8.8 | -15 to 0 at squeeze |
| Ends pulled apart: hands beside the face (cm apart) | 33 | 35 | 22 to 60 at squeeze |
| Hands and forearms clear of the head (cm) | 4.4 to 22 | 4.5 to 22 | 0.5 to 999, every frame |
| Hands closed on the rope (cm gap, palm and fingers) | -0.4 to -0.4 | 0.2 to 0.2 | -0.8 to 1.0, every frame |
| Rope and cable clear of the head and body (cm) | 6.6 to 15 | 4.9 to 14 | 0.5 to 999, every frame |
| Feet planted: ankle drift (cm) | 0.0 | 0.0 | at most 0.2 |
| Heels and balls of the feet stay down: ball drift (cm) | 0.0 | 0.0 | at most 0.2 |
| Knees soft, not locked or bent: knee | 1.8 to 1.8 | 1.9 to 1.9 | 0 to 8, every frame |
| Head in line with the spine (° between head and trunk) | 0.6 to 0.6 | 1.6 to 1.7 | 0 to 20, every frame |
| Lowering is slower than lifting | 2.0 s down, 1.2 s up | 2.0 s down, 1.2 s up | down at least as long as up |
| No joint jumps (over 8 mm in a frame and more than twice its neighbours) | none | none | none |
| Nothing goes through the floor (cm) | 0.0 | -0.0 | lowest point at or above -0.6 |
| Smooth: no bone turns faster than 400°/s | 263°/s (lowerarm_r, frame 23) | 281°/s (lowerarm_l, frame 23) | at most 400°/s |
| Loop closes (last frame meets the first, cm) | 0.0 | 0.0 | at most 0.2 |
| Hands and arms never pass into the trunk, head or legs (cm inside) | 0 | 0 | at most 1.0 |
| Equipment never passes into the body, nor the body into it (cm inside) | 0 | 0 | at most 1.0 |
<!-- checks:end -->

### Sources

- ATHLEAN-X (Jeff Cavaliere). How to do face pulls. [learn.athleanx.com/articles/shoulders-for-men/stop-doing-face-pulls-like-this](https://learn.athleanx.com/articles/shoulders-for-men/stop-doing-face-pulls-like-this). Read 18 December 2026.
- PureGym. Face pulls. [puregym.com/exercises/arms-and-shoulders/rear-delt-exercises/face-pulls](https://www.puregym.com/exercises/arms-and-shoulders/rear-delt-exercises/face-pulls/). Read 18 December 2026.
- NSCA’s face pull (machine) guide refused the request (HTTP 403) and was not read. NASM’s face pull page had no exercise instructions.
