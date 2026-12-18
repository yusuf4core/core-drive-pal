# Door frame row

Status: **needs coach review**. Clip id: `door-frame-row`. Bodies: male and female.
Evidence: two short written guides (BodBot and LoadMuscle, read on 18 December 2026). Both are thin. FitWill refused the request (HTTP 403) and BetterMe returned 404. GYMKY (a door handle row), BarBend (a bedsheet row) and House Gymnastics (a different move) were read but describe other exercises, so they are not used.

## Positions

- **Start:** one hand on the side of the door frame (BodBot) at about shoulder height (LoadMuscle), the feet shoulder-width or a little wider in front of the frame (BodBot). Leaning back until the arm is straight (LoadMuscle), the body straight (LoadMuscle).
- **Top:** the body pulled into the frame (BodBot) by bending the elbow and squeezing the shoulder blade back (LoadMuscle). A pause at the top (LoadMuscle).
- **Lower:** slowly back to a straight arm (LoadMuscle; BodBot: go slowly).

## Bar or hand path

The hand stays where it holds the frame. The body moves as one straight piece, turning about the ankles: from 28 degrees back to about 15 degrees back. The feet stay flat. The other arm hangs by the side.

## Tempo

1.2 s pulling in, 1.0 s held, 2.0 s lowering, 0.4 s with the arm straight. Loop 4.6 s. The sources give a pause and a slow lowering but no numbers: **the seconds are mine.**

## Breathing cue points

**No source gives a breathing cue.** Out on the pull (0 to 1.2 s) and in on the way back (2.2 to 4.2 s) are mine, for the coach to set.

## Common faults the clip avoids

- Using momentum (BodBot, LoadMuscle): the lowering takes longer than the pull.
- Not keeping the core on (LoadMuscle): the body stays straight from head to heels, within 10 degrees at the hips.
- The shoulder rising to the ear (LoadMuscle).

## On these characters

- **One hand or two.** BodBot describes one hand, one side at a time; LoadMuscle does not say. Other pages found in the search (not read in full) show both hands on the two sides of the frame. The clip uses one hand, the left, as BodBot does. **A coach may prefer the two-hand version; that is a different clip.**
- **How far back.** No source gives an angle. The clip starts 28 degrees back from upright, with the feet close to the frame. Walking the feet further from the frame makes it easier.
- **How far in.** The pull ends with the elbow bent 120 degrees, the body about 15 degrees back. **Both figures are mine.**
- **Where the hand is.** On the frame just outside the left shoulder and the left foot, so the frame clears the leg and the forearm clears the trunk. The hand is closed round the frame’s edge, drawn as a rounded edge 3.2 cm across.
- **The frame.** Drawn as a doorway outline: two posts 0.85 m apart and a header at 2.05 m, no wall, in the flat style of the bar and rack.

## Checks and what the clips measure

<!-- checks:start -->
Written by `tools/spec_checks.py`. male: 19 of 19 pass, female: 19 of 19 pass.

| Rule | Male | Female | Must be |
| --- | --- | --- | --- |
| Leaning back with the arm straight at the start (° the body leans back) | 28 | 28 | 20 to 40 at bottom |
| Arm straight at the start: elbow | 6.0 | 6.0 | 0 to 12 at bottom |
| Body straight from head to heels (° bend at the hips) | 0.3 to 0.4 | 0.3 to 0.3 | 0 to 10, every frame |
| Never past upright (° the body leans back) | 15 to 28 | 15 to 28 | 0 to 45, every frame |
| Elbow bends well past a right angle at the top | 120 | 120 | peak 100 to 140 |
| Pulled in towards the frame at the top (cm from the trunk to the frame) | 13 | 10 | 0 to 30 at top |
| Elbow close to the side (cm outside the shoulder joint) | 3.4 to 5.5 | 3.6 to 5.0 | -8 to 10, every frame |
| Hand stays on the frame (cm gap) | -0.4 to -0.4 | -0.6 to -0.6 | -0.8 to 1.0, every frame |
| Hips square, no twisting (° the hip line tilts) | 0.0 to 0.0 | 0.0 to 0.0 | 0 to 5, every frame |
| Feet planted: ankle drift (cm) | 0.0 | 0.0 | at most 0.2 |
| Heels and balls of the feet stay down: ball drift (cm) | 0.0 | 0.0 | at most 0.2 |
| Head in line with the trunk (° between them) | 0.5 to 0.6 | 1.7 to 1.8 | 0 to 20, every frame |
| Lowering is slower than lifting | 2.0 s down, 1.2 s up | 2.0 s down, 1.2 s up | down at least as long as up |
| No joint jumps (over 8 mm in a frame and more than twice its neighbours) | none | none | none |
| Nothing goes through the floor (cm) | 0.0 | -0.0 | lowest point at or above -0.6 |
| Smooth: no bone turns faster than 400°/s | 95°/s (upperarm_twist_01_l, frame 17) | 101°/s (upperarm_twist_01_l, frame 17) | at most 400°/s |
| Loop closes (last frame meets the first, cm) | 0.0 | 0.0 | at most 0.2 |
| Hands and arms never pass into the trunk, head or legs (cm inside) | 0 | 0.4 (hand in leg, frame 0) | at most 1.0 |
| Equipment never passes into the body, nor the body into it (cm inside) | 0 | 0.3 (door_post_l in foot, frame 1) | at most 1.0 |
<!-- checks:end -->

## Sources

- BodBot. Door frame rows. [bodbot.com/Exercises/889/Door_Frame-Rows](https://bodbot.com/Exercises/889/Door_Frame-Rows). Read 18 December 2026.
- LoadMuscle. Bodyweight row in doorway. [loadmuscle.com/exercises/bodyweight-row-in-doorway](https://loadmuscle.com/exercises/bodyweight-row-in-doorway). Read 18 December 2026.
- Not read: FitWill’s bodyweight row in doorway (HTTP 403), BetterMe’s bodyweight rows article (HTTP 404).
