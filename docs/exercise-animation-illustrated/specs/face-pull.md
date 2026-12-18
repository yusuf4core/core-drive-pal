# Cable face pull

Status: **needs coach review**. Clip id: `face-pull`. Bodies: male and female.
Evidence: two written how-to guides (ATHLEAN-X and PureGym, read on 18 December 2026). They disagree on the pulley height and the grip. NSCA’s face pull guide refused the request (HTTP 403) and NASM’s exercise page had no instructions. No source gives a joint angle.

## Positions

- **Start (reach):** standing tall, square to a cable stack with the rope on a pulley a little above the head. Feet hip width. Arms reaching up and forward to the rope, nearly straight, palms facing in.
- **End (squeeze):** the rope pulled towards the nose, its ends drawn apart, so the hands finish beside the face at about the height of the nose, above the elbows: the shoulders are turned out. The elbows are out to the sides and a little below the shoulders. The rope’s middle stays in front of the face.
- **Return:** the arms reach back out to the start under control.

## Bar or hand path

The hands travel from the pulley’s line towards the face, coming apart in the last part of the pull as they pass the chin. The hands lead and the elbows follow: the hands reach the end before the elbows go behind them (ATHLEAN-X). The trunk does not move.

## Tempo

1.2 s pulling, 0.8 s held at the face, 2.0 s returning, 0.3 s at the start. Loop 4.3 s. Every move eases in and out. ATHLEAN-X says to squeeze and hold, then return under control. PureGym says to pause briefly at the end and return under control. Neither gives numbers.

## Breathing cue points

**No source gives a breathing cue.** The usual pattern would be out on the pull (0 to 1.2 s) and in on the return (2.0 to 4.0 s). These cue points are mine and are for the coach to set.

## Common faults the clip avoids

- Leaning or swinging back to move the weight (ATHLEAN-X, PureGym): the trunk stays upright.
- Yanking the weight (PureGym): the pull is smooth and the return slower.
- Pulling to the chest, chin or overhead instead of the face (ATHLEAN-X).
- The elbows beating the hands, or lifting to shoulder height (ATHLEAN-X): the hands finish above the elbows, the elbows below the shoulders.
- A low pulley, which turns it into an upright row (ATHLEAN-X).

## On these characters

- **Pulley height.** ATHLEAN-X sets it a little above the top of the head and calls chest height a mistake. PureGym sets it at chest height. The clip follows ATHLEAN-X: 10 cm above the top of the head (1.90 m for him, 1.78 m for her). **This is for the coach.**
- **Grip.** ATHLEAN-X says underhand with the thumbs pointing back, and calls an overhand grip bad for the shoulders. PureGym says palms facing each other. The clip uses palms facing in, which turns thumbs-back as the hands come beside the face. **This is for the coach.**
- **Where the hands finish.** ATHLEAN-X says towards the nose; PureGym says to the face, ends apart, elbows up and out. The clip puts the hands 3 cm below the nose and 5 cm behind it, 14 to 15 cm either side of the middle. Hands at the height of the nose put his elbows a centimetre above his shoulders, against ATHLEAN-X’s rule, so the hands are a little lower.
- **The rope.** The rope’s middle crosses in front of the face at the end, as it does in real life. From the clip’s camera it passes across the eyes, so the camera is turned well to the side.
- **The grip on the rope.** The hand stays in line with the forearm and the rope bends where it leaves the fist. A hand kept square to the rope flipped over mid-pull, where the rope runs along the forearm.
- **Distance.** ATHLEAN-X and PureGym say to step back, without a number. The pulley is 1.20 m (him) and 1.12 m (her) in front of the feet.
- **Weight.** The clip shows no weight stack moving.

## Checks and what the clips measure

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

## Sources

- ATHLEAN-X (Jeff Cavaliere). How to do face pulls. [learn.athleanx.com/articles/shoulders-for-men/stop-doing-face-pulls-like-this](https://learn.athleanx.com/articles/shoulders-for-men/stop-doing-face-pulls-like-this). Read 18 December 2026.
- PureGym. Face pulls. [puregym.com/exercises/arms-and-shoulders/rear-delt-exercises/face-pulls](https://www.puregym.com/exercises/arms-and-shoulders/rear-delt-exercises/face-pulls/). Read 18 December 2026.
- NSCA’s face pull (machine) guide refused the request (HTTP 403) and was not read. NASM’s face pull page had no exercise instructions.
