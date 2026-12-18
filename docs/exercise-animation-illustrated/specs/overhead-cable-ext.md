# Overhead cable tricep extension

Status: **needs coach review**. Clip id: `overhead-cable-ext`. Bodies: male and female.
Evidence: three written how-to guides (ATHLEAN-X, REP Fitness and Sweat, read on 18 December 2026). Muscle & Strength’s guide refused the request (HTTP 403) and was not read. ATHLEAN-X gives the only numbers, for tempo. No source gives a joint angle.

## Positions

- **Start (top):** standing tall with the back to a low pulley and the rope attachment, a step in front of the stack so the cable is already under tension. Feet hip width. Arms straight overhead, not locked, palms facing each other on the rope’s ends. The upper arms by the head, elbows pointing forward.
- **Bottom:** the elbows bend and the hands lower behind the head, until the rope is behind the head. The upper arms do not move.
- **Return:** the elbows straighten to push the rope back up overhead, stopping short of a locked elbow, with a brief pause.

## Bar or hand path

The hands travel an arc about the elbows, from over the head to behind it. The elbows, shoulders and trunk do not move. The cable runs from the knot of the rope, just past the hands, down behind the back to the pulley.

## Tempo

2.0 s lowering, 0.4 s held at the bottom, 1.0 s pushing up, 0.4 s held at the top. Loop 3.8 s. Every move eases in and out. ATHLEAN-X gives about two seconds down and one up, with a pause at the top. REP Fitness says to extend slowly and lower under control, with a brief pause at the top.

## Breathing cue points

- In as the hands lower (0 to 2.0 s). Sweat says this.
- Out as the arms straighten (2.4 to 3.4 s). Sweat says this.

ATHLEAN-X and REP Fitness give no breathing cue.

## Common faults the clip avoids

- Leaning forward (ATHLEAN-X): the trunk stays upright.
- The elbows drifting out or forward (ATHLEAN-X, REP Fitness): they stay by the head.
- Arching the back or using momentum (ATHLEAN-X, REP Fitness).
- Cutting the range short (ATHLEAN-X, REP Fitness): the hands go behind the head and the arms straighten.
- Locking out hard (REP Fitness).

## On these characters

- **Which version.** Sweat shows a different setup: a high pulley, a bent-over stance and the rope pressed forward from in front of the face. ATHLEAN-X and REP Fitness both use a low pulley and an upright stance, and ATHLEAN-X calls a forward lean the main fault. The clip shows the low-pulley version. **The coach should confirm it is the one the app means.**
- **Lockout.** ATHLEAN-X says arms straight in one place and not locked out in another. REP Fitness says not locked. The clip stops 8 degrees short of straight.
- **How far down.** Sources say behind the head, to the back of the neck or upper spine (ATHLEAN-X); none gives an angle. The clip bends the elbows as far as leaves the arms clear of the head and hair, at most 140 degrees.
- **Elbow width.** “Close to the head” and “by the ears” (REP Fitness, ATHLEAN-X). The clip sets them as close as leaves the forearms 1.5 cm clear of the head at the bottom.
- **How far from the stack.** “A step forward” (REP Fitness, ATHLEAN-X). The clip puts the pulley as close behind the heels as lets the cable and rope run clear of the head and back through the whole rep: 0.80 m behind his heels at 0.20 m up. Her hair reaches further back, and the cable cleared it only with the pulley raised to 0.47 m (about knee height) and 1.17 m behind her heels. A real rope would brush the hair; the clip’s check does not allow it.
- **The grip.** Palms facing each other, held near each rope end, the stoppers above the fists. The hand stays in line with the forearm and the rope bends where it leaves the fist.
- **Weight.** The clip shows no weight stack moving.

## Checks and what the clips measure

<!-- checks:start -->
Written by `tools/spec_checks.py`. male: 21 of 21 pass, female: 21 of 21 pass.

| Rule | Male | Female | Must be |
| --- | --- | --- | --- |
| Standing tall, no forward pitch: trunk | 3.1 to 3.1 | 3.5 to 3.5 | -3 to 6, every frame |
| Upper arms up by the head (° forward of vertical) | 18 to 18 | 18 to 18 | 0 to 30, every frame |
| Elbows tucked, not flared (cm outside the shoulder joint) | -5.9 to -4.9 | -1.3 to -0.6 | -12 to 0, every frame |
| Elbows stay put (cm) | 0.0 | 0.0 | at most 4.0 |
| Arms straight overhead at the top, not locked: elbow | 8.0 to 8.0 | 8.0 to 8.0 | 4 to 15 at top |
| Hands go behind the head: elbow | 140 to 140 | 140 to 140 | peak 110 to 145 |
| Hands behind the head at the bottom (cm behind the head joint) | 20 | 14 | 0 to 999 at bottom |
| Arms clear of the head (cm) | 1.4 to 2.7 | 1.6 to 1.8 | 0.5 to 999, every frame |
| Hands closed on the rope (cm gap, palm and fingers) | -0.4 to -0.4 | 0.2 to 0.2 | -0.8 to 1.0, every frame |
| Rope and cable clear of the head and body (cm) | 1.0 to 12 | 1.3 to 13 | 0.5 to 999, every frame |
| Feet planted: ankle drift (cm) | 0.0 | 0.0 | at most 0.2 |
| Heels and balls of the feet stay down: ball drift (cm) | 0.0 | 0.0 | at most 0.2 |
| Knees soft, not locked or bent: knee | 1.8 to 1.8 | 1.9 to 1.9 | 0 to 8, every frame |
| Head in line with the spine (° between head and trunk) | 0.6 to 0.6 | 1.5 to 1.5 | 0 to 20, every frame |
| Lowering is slower than lifting | 2.0 s down, 1.0 s up | 2.0 s down, 1.0 s up | down at least as long as up |
| No joint jumps (over 8 mm in a frame and more than twice its neighbours) | none | none | none |
| Nothing goes through the floor (cm) | 0.0 | -0.0 | lowest point at or above -0.6 |
| Smooth: no bone turns faster than 400°/s | 254°/s (lowerarm_r, frame 87) | 255°/s (lowerarm_l, frame 87) | at most 400°/s |
| Loop closes (last frame meets the first, cm) | 0.0 | 0.0 | at most 0.2 |
| Hands and arms never pass into the trunk, head or legs (cm inside) | 0 | 0 | at most 1.0 |
| Equipment never passes into the body, nor the body into it (cm inside) | 0 | 0 | at most 1.0 |
<!-- checks:end -->

## Sources

- ATHLEAN-X. Cable tricep extensions. [learn.athleanx.com/articles/cable-tricep-extensions](https://learn.athleanx.com/articles/cable-tricep-extensions). Read 18 December 2026.
- REP Fitness. Cable tricep overhead extensions: mastering form, benefits and variations. [repfitness.com/blogs/training/cable-tricep-overhead-extensions-mastering-form-benefits-and-variations](https://repfitness.com/blogs/training/cable-tricep-overhead-extensions-mastering-form-benefits-and-variations). Read 18 December 2026.
- Sweat. Cable overhead tricep extension. [sweat.com/exercises/cable-overhead-tricep-extension](https://sweat.com/exercises/cable-overhead-tricep-extension). Read 18 December 2026.
- Muscle & Strength’s standing low pulley overhead tricep extension guide refused the request (HTTP 403) and was not read.
