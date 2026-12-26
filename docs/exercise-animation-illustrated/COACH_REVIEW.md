# Coach review: exercise stills

For a qualified strength and conditioning coach. Each exercise is shown as two flat figures, a man (top row) and a woman (bottom row), at the start and end of the movement (and the middle where there is one). The app crossfades between them; the purple shapes mark the working muscles.

Every pose is checked against a written spec built from at least three cited sources, and an independent reviewer compared the pictures with those sources. What is left needs a coach's judgement:

1. **Decisions** (3 exercises): two limits that cannot both hold on these bodies, or a choice between versions of the exercise. Each says what was tried and proposes an answer; please confirm or correct it.
2. **Spec points to confirm** (69 exercises): ranges the spec derived rather than took from a source. The figures pass them; please say if any range is wrong.

Please answer per exercise: agree, or the range you would use and why.

## New figures: the pilot, 25 December 2026

Yusuf looked at all 71 exercises and none looked right: the bodies, the way they hold equipment and the skin at the joints. The figures are being redrawn as the in-app muscle map. Six exercises come first: back squat, bench press, Romanian deadlift, push-up, lateral raise and lat pulldown. The other exercises wait until these are approved. Every range and contact rule from both reviews is unchanged, and so are the not-for-launch and no-picture lists. Nothing here is signed off.

Pictures: `coach-review/figure-pilot/<exercise>-<male|female>-<start|end>-<light|dark>.webp`, with one `<exercise>-sheet.png` each. Style and sources: `STYLE_STUDY.md`.

| What | Before | Now |
| --- | --- | --- |
| Body | Generated mesh, one tint over the working area | Clean CC0 mesh, every muscle a flat region with an even line, read from the app’s own muscle map |
| Joints | Skin stretched and pinched in deep bends | Volume-preserving armature, evened weights, corrective shapes at elbows, knees and hips, corrective smoothing at shoulders and hips |
| Hands | Fingers short of the bar | Four fingers and the thumb closed round it, wrists within 20 degrees of the forearm |
| Views | Side view for most | Views that show the working muscles and both hands (`figure_camera` in the specs) |

**Checks.** All 12 clips (six exercises, man and woman) pass the existing frame, pose and contact checks, with no limit changed. They also pass new joint and hand checks on every frame (`FIGURE_CHECKS.md`): volume kept, skin not stretched or passing through itself, palm and each finger on the handle, wrists straight, hands a sensible width apart. The new limits are ours, set for this pilot, not from a published source.

**Independent review.** Someone who had not drawn them looked at the pictures alone, in light and dark, without the specs or the checks. This was a separate Claude reviewer, not a qualified coach, and it judged from general coaching knowledge. The first look failed the woman’s lat pulldown and gave nine minors. Cameras, soles, small scraps and the thigh pad were then changed. The verdicts on the pictures as they are now:

| Exercise | Man | Woman | What is left |
| --- | --- | --- | --- |
| Back squat | Pass | Pass | The secondary colour covers more than the primary at small size. Two small pale chips on the man, at the hip crease and groin. Her far palm meets the outline of her cheek |
| Bench press | Minor | Pass | On the man, a thin spike of chest colour on the upper arm and faint rings at the hip crease |
| Romanian deadlift | Pass | Pass | His near hand looks as if it touches the plate |
| Push-up | Minor | Minor | Bent toes do not read, so the shoes look like clubs. Jagged chest edge on the man. Her lower back looks slightly hollow |
| Lateral raise | Minor | Minor | Far fingertips are broken up. Elbows look almost straight. A sliver of upper back shows at the armpit: it is a real secondary muscle, but reads as a mistake |
| Lat pulldown | Pass | Pass | The head hides the middle of the bar at the bottom. Her lats join across the spine |

The man’s back squat is drawn from 38 degrees and the woman’s from 34, because each passed at that angle and not at the other’s.

### Second round, 25 December 2026

Yusuf approved the style in principle and asked for changes to the same six. Not approved yet. The table above is the first round’s and is kept as it was.

| Asked for | Done |
| --- | --- |
| Simple heads | One smooth head, no eyes, nose creases or mouth. Hair is a flat shape painted on it with a short hairline; hers has a small bun. No cap |
| Clearly different man and woman | Him: wider shoulders, more taper, narrower hips. Her: narrower shoulders and neck, a waist, slightly wider hips, a rounded chest. Yusuf then found her hips too wide and her chest pointed, so the hips were narrowed and the chest is now one rounded form. Both use the same regions, each from the app’s own male or female drawing |
| Same meaning in light and dark | Primary is always the map’s “trained” purple, secondary always a softer, lighter lilac. `tools/tests/test_figure_colours.py` checks it for every exercise and runs in `bun test` |
| Primary leads | New check, `tools/balance_checks.py`: in every still, primary must put down at least 1.25 times the colour (area times colourfulness) of all secondary muscles together. 48 of 48 pass. The lowest are the push-up (1.3) and the lat pulldown (1.7); the back squat is 1.8 or more |
| Push-up | Heels lower and toes bent, so the shoes read as shoes. Her trunk is braced and her shoulder blades draw together at the bottom, as his already did |
| Lateral raise | Elbows bent about 20 degrees (man) and 17 (woman), measured. Seen more from the front, so no loose fingertips show, but the hands are now hidden behind the weights at the top |
| Bench press | Each muscle’s colour stays on its own limb, so the spike is gone. One line fewer at the hip fold |
| Romanian deadlift | Seen from further behind: the near hand is clear of the plate |
| Lat pulldown | Seen from further round: the bar shows at the bottom, with both hands |

In the back squat the abs still cover a similar area to the quads and glutes when standing, because the app’s map draws them large. They are now much paler, so they come second. By plain area they would not.

**Checks.** The new builds first broke several placements: knees, grips, head height and elbows. The poses were refitted to the bodies. No limit was changed. All 12 clips pass the frame (258 of 258), pose, contact, and joint and hand checks. The 71 older exercises are untouched: the same six rebuilt on the old bodies gave exactly the same joints.

**Independent review, 25 December 2026, final pictures.** By a separate Claude reviewer from the pictures alone. Not a coach, and not a sign-off.

| Exercise | Man | Woman | What it found |
| --- | --- | --- | --- |
| Back squat | Pass | Minor | Her: only the far fingertips show at the bottom. His glute is a thin rim beside the hamstring |
| Bench press | Pass | Minor | Her: a double line at the near hip looks like a seam. The bar looks high on the chest for both |
| Romanian deadlift | Pass | Pass | Small marks only |
| Push-up | Minor | Minor | His upper chest edge is scalloped and the chest band is thin at the bottom. Her near elbow sits behind the wrist |
| Lateral raise | Minor | Minor | At the top both hands are hidden, so the weights look stuck to the wrists. Worse than before. The elbow bend is barely visible |
| Lat pulldown | Minor | Minor | The bar stops at chin or neck height and the cable runs along the face. Her lats fill the lower back, his do not |

In the round before, her push-up was a Fail for a pointed chest. That is fixed. It found her hips and chest natural, and the two bodies clearly different at small size, least so in the push-up. It still sees a mild cap look in the hairline. It would fix the lateral raise hands first.

The lats differ because the app’s male and female drawings differ there.

### Third round, 26 December 2026

Yusuf approved the six in principle, asked for four fixes, then for the rest of the library in the same style. Nothing merges until he approves the full set.

| Asked for | Done |
| --- | --- |
| Lateral raise: hands visible, elbow bend readable | Seen a little from the side and from above, weights turned 12 degrees. Both hands show on the handles. The elbows sit a little above the hands, so the bend shows |
| Lat pulldown: bar to the upper chest | The bar finishes 14 to 16 cm under the chin, with a small lean back and the chest up. The seat sits just behind the cable, so it hangs upright and clear of the face |
| No cap look | The hairline curves up over the forehead and fades into the skin |
| His chest edge on the push-up | One clean edge. The stray dash is gone |
| Her hip rings on the bench press | Gone. They were the edges of two inner-thigh shapes drawn over each other |
| Why her lats cover more than his | The app’s own two drawings disagree. See below |

Her chest also came to a corner in the new pulldown. The cause was a smoothing step that left two points under the skin. Both chests were rebuilt as plain rounded forms.

**The lats: a fault in the app’s map, not only in the figures.** The muscle map uses `react-native-body-highlighter`. On its male back, the lats lie down the sides, with the lower trapezius and lower back between them. That is anatomically right. On its female back, the lats run in to the spine and the trapezius and lower back are cut short. So the same exercise colours far more of her back than of his.

- **The fix:** six corrected shapes for the female back (trapezius, lats and lower back, left and right), in `tools/map-proposal.json`. Picture: `coach-review/muscle-map/lats-proposal.png` (man before, woman before, woman now).
- **Approved by Yusuf on 26 December 2026** and put into the app on the PR 74 branch, as a patch to the package. The figures and the app draw the same shapes once it merges.
- **Licence:** the map is MIT. Changes are allowed, with no share-alike. It asks for one thing: its copyright and permission notice stays with every copy. The app’s notice keeps it, and now says which six shapes 4Core changed.

**Checks.** 12 of 12 clips pass the frame, pose, contact, and joint and hand checks on every frame. 48 of 48 pictures pass the primary-leads check. No limit was changed.

**Independent review, 26 December 2026, final pictures.** By a separate Claude reviewer from the pictures alone. Not a coach, and not a sign-off.

| Exercise | Man | Woman | What it found |
| --- | --- | --- | --- |
| Back squat | Pass | Minor | Her far hand is mostly hidden by her face at the bottom |
| Bench press | Pass | Pass | A small dark gap by his neck |
| Romanian deadlift | Pass | Pass | A small notch and pale spot at his hip |
| Push-up | Pass | Minor | Her near elbow sits behind the wrist. A loose lilac chip past her forearm |
| Lateral raise | Minor | Minor | The near hand looks lower than the far one, from the angle. Few fingers show |
| Lat pulldown | Minor | Minor | The far elbow looks cut off behind the back. His far hand barely showed, so his view was turned 5 degrees after this review |

It called the style ready to roll out.

### The rest of the library, 26 December 2026

The other 70 exercises, redrawn in the approved style in five batches grouped by equipment. With the six pilots that is 76. Pictures and check results: `coach-review/figures/<batch>/`, with a `README.md`, `all-light.png` and `all-dark.png` in each. Nothing here is signed off by a coach, and nothing merges until Yusuf approves the full set.

| Batch | Exercises | Form, pose, contact, joint and hand checks | Primary leads |
| --- | --- | --- | --- |
| Pilot | 6 | 12 of 12 clips | 48 of 48 pictures |
| 1. Barbell and bench | 17 | 34 of 34 | 136 of 136 |
| 2. Standing dumbbells | 14 | 28 of 28 | 112 of 112 |
| 3. Cables and machines | 14 | 28 of 28 | 112 of 112 |
| 4. Floor and bodyweight | 13 | 24 of 26 | 104 of 104 |
| 5. Squats, bars and bands | 12 | 24 of 24 | 96 of 96 |

No limit was changed. One exercise fails and is marked **blocked: rule query**:

- **Pike push-up (both bodies).** The same question as before the redraw. See “Decisions” below.

**The conventional deadlift now passes every check on both bodies, with no limit loosened**, and the reviewer passed both. The new bodies’ natural thigh length was what it needed.

**The old library is unchanged.** All 76 exercises were rebuilt on the old bodies, man and woman (152 clips): every joint is exactly where it was.

**The three lying-face-down raises** are not in the app on this branch, so their muscles are copied from the PR 74 branch until it merges.

**Barbell curl and shrug, decided by Yusuf on 26 December 2026.** The curl has no secondary muscle now: the forearms come off for this exercise only, and stay on the hammer and reverse curls. It is no longer blocked, and all 8 pictures pass. The shrug has the traps as primary and the upper back as secondary, with the forearms still secondary as before. All 8 pass.

**Independent review, 26 December 2026.** By a separate Claude reviewer, from the pictures alone. Not a coach, and not a sign-off. Counted by body: 82 Pass, 58 Minor, 0 Fail. The nine exercises that failed a first look were changed and looked at again. Then four drawings were fixed (weighted pull-up, diamond push-up, prone back extension, band row), and the reviewer judged those, the band pull-apart’s new view, the barbell curl and the shrug again. The table shows its latest verdicts.

| Batch | Exercise | Man | Woman | What is left |
| --- | --- | --- | --- | --- |
| 1 | `deadlift` | Pass | Pass |  |
| 1 | `trap-bar-deadlift` | Minor | Minor | Small points on the grip and equipment |
| 1 | `barbell-row` | Minor | Minor |  |
| 1 | `hip-thrust` | Minor | Minor |  |
| 1 | `overhead-press` | Minor | Minor | Seen from behind: from the front the abs, a secondary muscle, out-colour the shoulders |
| 1 | `close-grip-bench` | Pass | Pass |  |
| 1 | `lying-triceps-extension` | Pass | Pass |  |
| 1 | `barbell-shrug` | Minor | Minor | The forearms are coloured too. Her far hand is behind her hip |
| 1 | `barbell-curl` | Pass | Pass |  |
| 1 | `reverse-curl` | Pass | Pass |  |
| 1 | `dumbbell-bench-press` | Pass | Pass |  |
| 1 | `incline-dumbbell-press` | Pass | Pass |  |
| 1 | `seated-dumbbell-press` | Minor | Minor |  |
| 1 | `db-chest-fly` | Minor | Minor |  |
| 1 | `db-pullover` | Minor | Minor |  |
| 1 | `chest-supported-row` | Pass | Minor |  |
| 1 | `incline-db-curl` | Minor | Minor |  |
| 2 | `dumbbell-rdl` | Pass | Pass |  |
| 2 | `single-leg-rdl` | Minor | Minor | The standing leg is the far one |
| 2 | `goblet-squat` | Minor | Minor | Fingers look flat and the weight sits low |
| 2 | `reverse-lunge` | Pass | Pass |  |
| 2 | `split-squat` | Minor | Minor |  |
| 2 | `thruster-db` | Pass | Minor | Her weights overlap |
| 2 | `single-leg-db-calf-raise` | Minor | Minor |  |
| 2 | `dumbbell-row` | Minor | Minor |  |
| 2 | `single-arm-db-row` | Pass | Pass |  |
| 2 | `rear-delt-fly` | Minor | Minor |  |
| 2 | `front-raise` | Pass | Pass |  |
| 2 | `dumbbell-curl` | Pass | Pass |  |
| 2 | `hammer-curl` | Pass | Pass |  |
| 2 | `db-overhead-tricep` | Pass | Minor |  |
| 3 | `cable-seated-row` | Minor | Minor | The pulley looks high. It is set there to keep the shoulder range in the spec |
| 3 | `face-pull` | Minor | Minor |  |
| 3 | `cable-chest-fly` | Minor | Minor |  |
| 3 | `cable-crunch` | Minor | Pass | His near arm hides most of the abs |
| 3 | `overhead-cable-ext` | Minor | Minor |  |
| 3 | `rope-tricep-pushdown` | Pass | Pass |  |
| 3 | `pallof-press` | Minor | Minor | The cable comes out of the back of the hand, with no clip |
| 3 | `pec-deck-fly` | Pass | Minor | Her headrest sits high and her lower back is off the pad |
| 3 | `leg-extension` | Pass | Pass |  |
| 3 | `leg-curl` | Pass | Pass |  |
| 3 | `lying-leg-curl` | Pass | Pass |  |
| 3 | `hip-abduction` | Minor | Pass | His far shoulder looks cut off, with no far hand in view |
| 3 | `hack-squat` | Minor | Minor | Both shoes merge into one grey shape on the plate |
| 3 | `calf-raise` | Pass | Pass | The arrow is faint in dark |
| 4 | `incline-push-up` | Pass | Pass |  |
| 4 | `decline-push-up` | Minor | Minor | Seen nearly head-on, so the body line is hard to judge. The box is tall |
| 4 | `diamond-push-up` | Pass | Pass |  |
| 4 | `pike-push-up` | Pass | Pass | Blocked: rule query, as before |
| 4 | `plank` | Pass | Pass |  |
| 4 | `dead-bug` | Pass | Pass |  |
| 4 | `glute-bridge` | Minor | Pass | His head does not read as a head from this side |
| 4 | `single-leg-bridge` | Minor | Pass | His head, as in the glute bridge |
| 4 | `hamstring-walkout` | Pass | Pass |  |
| 4 | `sliding-leg-curl` | Pass | Pass |  |
| 4 | `prone-back-extension` | Pass | Pass |  |
| 4 | `reverse-snow-angel` | Minor | Minor | The near wrist bends sharply at the end |
| 4 | `prone-ytw-raise` | Pass | Pass |  |
| 5 | `bodyweight-squat` | Pass | Pass |  |
| 5 | `bw-reverse-lunge` | Pass | Pass |  |
| 5 | `chair-split-squat` | Pass | Pass |  |
| 5 | `bw-single-leg-rdl` | Pass | Pass |  |
| 5 | `bench-dip` | Pass | Pass |  |
| 5 | `neutral-grip-pull-up` | Pass | Minor | Her beam is almost cropped out |
| 5 | `chin-up` | Pass | Pass |  |
| 5 | `weighted-pull-up` | Pass | Minor | Her strap goes behind her hip, and her belt stands off her lower back at the top |
| 5 | `hanging-knee-raise` | Pass | Pass |  |
| 5 | `hanging-leg-raise` | Pass | Pass |  |
| 5 | `band-row` | Pass | Pass |  |
| 5 | `band-pull-apart` | Minor | Minor | The band reads level now. The rear shoulder is only a sliver at the end |

### Developer notes, 26 December 2026

The notes (`4Core_Exercise_Developer_Notes_26_December_2026.md`) cover all 76: 50 PASS, 21 MINOR, 5 REDRAW. Their ranges are advisory. Five PASS exercises changed too, because of the new tint rule or the reverse curl’s tint. The other 45 PASS exercises are as they were. Nothing here is signed off by a coach.

“Pass” under Checks means the frame, pose, contact, joint and hand, view and balance checks, for the man and the woman, in light and dark. The review is by a separate Claude reviewer, from the pictures alone. It is not a coach.

| Exercise | Notes said | What changed | Checks | Independent review |
| --- | --- | --- | --- | --- |
| `pike-push-up` | REDRAW | Hands a little wider, elbows out, chin tucked. Head 6.0 cm off the floor, forearms nearer upright than flat. Front delts primary, triceps secondary. One near side-on view for both bodies, no mat, so the hands and toes show | Pass | MINOR: with no floor drawn, the gap under the head is not obvious (measured 6.0 cm) |
| `weighted-pull-up` | REDRAW | Belt round the hips, chain to the front, plate hanging centrally between parted legs. Chin over the bar with less head tilt | Pass | PASS |
| `hip-thrust` | REDRAW | Pad edge 16 cm (her) and 18 cm (him) below the shoulder joints, chin tucked through the whole lift, bar in the hip crease, smaller plates | Pass | MINOR: chin tuck does not read at the top, her lower back looks hollow |
| `decline-push-up` | REDRAW | Box 50 cm (was 61). Straight body line. Stops 7.8 to 7.9 cm off the floor. The app name says “(advanced)” | Pass | MINOR: the face is still lower than the chest at the bottom |
| `prone-ytw-raise` | REDRAW | W measured: upper arms 45 degrees from the trunk on both bodies, elbows down towards the ribs | Pass | MINOR: the head support looks like a clamp in the published view |
| `barbell-shrug` | MINOR | Whole stance, seen from behind, both grips. Upper traps primary | Pass | PASS |
| `band-pull-apart` | MINOR | Rear view a little above shoulder height, rear delts lead at start and end | Pass | MINOR: the body hides the band at the end. The internal front view shows it |
| `diamond-push-up` | MINOR | Head clear of the hands and floor, elbows back, both hands in view | Pass | PASS |
| `band-row` | MINOR | Band round the middle of both soles, no line through the shoe. App cue added | Pass | PASS |
| `barbell-row` | MINOR | New view and a side view for the bar and thighs | Pass | MINOR: her far hand is hidden, proven in an internal view |
| `bench-press` | MINOR | Contact and wrists proven in side and rear views. App cue on safety bars or a spotter added | Pass | PASS |
| `chest-supported-row` | MINOR | Wider pad under the chest, side view added | Pass | PASS |
| `trap-bar-deadlift` | MINOR | New rear three-quarter view, grips in view | Pass | MINOR: the plate blocks the internal side view, head slightly raised |
| `db-overhead-tricep` | MINOR | Renamed “Two-dumbbell overhead triceps extension” | Pass | PASS |
| `reverse-lunge` | MINOR | Middle picture added, showing the step back | Pass | PASS |
| `single-leg-db-calf-raise` | MINOR | Whole figure with the support pole and step. Only the working calf is tinted. Arrow by the working foot | Pass | MINOR: the support hand is hard to read at the start |
| `split-squat` | MINOR | Rear foot on the pad (89 to 100% of the contact). Bench in full. Renamed “Weighted rear-foot-elevated split squat” | Pass | PASS |
| `chair-split-squat` | MINOR | The same foot and bench fix. Renamed “Bodyweight rear-foot-elevated split squat” | Pass | PASS |
| `cable-chest-fly` | MINOR | Both towers and pulleys in view, seen from the front, stray mark gone | Pass | PASS |
| `calf-raise` | MINOR | Whole body, shoulder pads and the whole platform | Pass | PASS |
| `face-pull` | MINOR | Hands finish wider and further back, at temple height. Rope clear of the face. Rear delts primary, middle traps and rhomboids secondary | Pass | MINOR: from above, his hands are still in front of the face. Hers are beside the temples |
| `hamstring-walkout` | MINOR | Seen from the other side, so one heel is clearly ahead in the middle picture | Pass | PASS |
| `plank` | MINOR | Hips raised to a straight line. App cue to hold until the time is up. No hold timer built | Pass | PASS |
| `sliding-leg-curl` | MINOR | Heels centred on the discs, toes up 6 degrees | Pass | PASS |
| `chin-up` | MINOR | Chin over the bar, less head tilt, legs nearer plumb | Pass | PASS |
| `neutral-grip-pull-up` | MINOR | Whole frame in view, longer handles so the head is clear, both hands in view, level head | Pass | PASS |
| `reverse-curl` | PASS | Forearms primary (tint only) | Pass | PASS |
| `single-leg-bridge` | PASS | Free leg not tinted, side view, arms clear of the hip | Pass | PASS |
| `single-leg-rdl` | PASS | Free leg not tinted, new view | Pass | MINOR: the start dumbbell seems to float, calf tint differs from the bodyweight one |
| `bw-single-leg-rdl` | PASS | Free leg not tinted | Pass | PASS |
| `single-arm-db-row` | PASS | Support arm not tinted, whole palm on the pad | Pass | PASS |

**New checks.** `tools/view_checks.py` writes `VIEW_CHECKS.md`. No older check was changed or loosened.

- Hands and grips: at least 30% of each hand shows in the picture, or at least 60% shows in an internal view.
- Supported feet: the foot’s contact patch is over the bench, step, box or slider.
- Tint: a free limb is never tinted.
- Shape checks for the Y-T-W’s W, the hip thrust’s bench edge and head, and the pike’s head and forearms.

The limits in these checks are ours, not from a published source. The bench-edge range (12 to 24 cm below the shoulder joints) most needs a coach’s eye.

Internal views, not for the app: `coach-review/figures/internal-views/<exercise>.png`.

**What limits held back.**

- Pike push-up: the older spec allows the head at most 6 cm off the floor at the bottom, so it cannot stop higher. The earlier “blocked: rule query” is about the old stills. The new figure passes every check.
- Decline push-up: the nearer of chest and head may be at most 8 cm off the floor. A box lower than 50 cm fails the shoulder limit at the start.
- Hip thrust: the head may bend at most 20 degrees from the trunk, so the face still points mostly up at the top.
- Band pull-apart: from behind, the body hides the band at the end. From the front, the rear delts do not show.
- Shrug and face pull: the app’s map has one trapezius region. The upper and middle split shows only in these pictures.

### Rule changes, 27 December 2026

Yusuf allowed rules to change where a limit stopped a figure looking right. These changes are for the muscle-map figures only: the older clips keep the old rules. Head and neck clearance, supported feet and grips, and no overextended spine did not change. None of this is signed off by a coach.

| Exercise | Old rule | New rule | Why |
| --- | --- | --- | --- |
| `hip-thrust` | Head in line with the spine: 0 to 20 degrees from the trunk, every frame | Chin tucked, not jammed to the chest: 15 to 50 degrees, every frame | At 20 degrees the tuck did not show at the top. A tuck keeps the ribs down and the lower back level |
| `pike-push-up` | Head 1 to 6 cm above the floor at the bottom, and 4 to 8 cm clear of it | Both 6 to 10 cm | A gap of 6 cm could not be seen. The head now stops further from the floor |
| `decline-push-up` | Chest or head 2 to 8 cm off the floor at the bottom | 4 to 14 cm | A level face needs more room under it |
| `decline-push-up` | Body slopes down to the hands (3 to 30 degrees) in every frame | The same slope, at the bottom only | With a 21 to 30 cm step the straight-arm start is close to level |
| `decline-push-up` | Head in line with the body: 0 to 20 degrees | Level or lifted a little, not craned: 0 to 30 degrees | Keeps the face from hanging below the chest |
| `decline-push-up` | none | New: face no lower than the chest at the bottom (0 to 12 cm above it) | The reviewer’s point, now measured |
| `face-pull` | End: elbow 70 to 110 degrees, upper arm 70 to 105 from the trunk | End: elbow 50 to 110, upper arm 65 to 105 | His longer forearms put the hands in front of the face at 70 |

Changed without a rule change: the band pull-apart’s arms start and finish a little lower, so the band shows below the shoulder blades. The decline step is 30 cm (her) and 21 cm (him), was 50 cm. The dumbbell single-leg RDL no longer lists the calves, to match the bodyweight version. In the app that is one line in `exercises.ts` and in the `exercise_muscles` migration, to be made at the hand-over.

**Second independent look at the ten** (a separate Claude reviewer, from the pictures alone): 6 PASS, 4 MINOR, 0 REDRAW. After it, the barbell row was turned so that the hinge shows. The other three minors stand:

- `decline-push-up`: his face is level with the chest, not above it, and his step (21 cm) is lower than hers (30 cm). Steps of 24 and 25 cm were tried: his face dropped below the chest.
- `band-pull-apart`: at the start the body hides the far hand. No single angle shows the far hand at the start and the band at the end. The internal front view shows both hands.
- `single-leg-rdl`: the reviewer could not see that the hips stay level. Measured: no height difference between the hip joints in any frame, for both bodies.

**Questions for the coach**

1. Hip thrust: is a chin tuck of 15 to 50 degrees through the whole lift right, or should the head stay nearer the line of the spine?
2. Pike push-up: is stopping with the head 6 to 10 cm off the floor deep enough to teach?
3. Decline push-up: is a 21 to 30 cm step right for this level, and is a head lifted up to 30 degrees from the trunk acceptable?
4. Decline push-up: should the body slope down at the start too, or is level fine?
5. Face pull: may the elbow close to about 55 degrees, so that the hands finish beside the temples?
6. Single-leg RDL: should the calves be listed as helpers for both versions, or neither?

### Meshy credits, pilot

| Date | What | Why | Credits |
| --- | --- | --- | --- |
| 25 December 2026 | nothing bought | The faults were in the joints, weights and grips. The CC0 body bends better than a generated one and has separate fingers | 0 |

Nothing was bought for the second or third round, or for the five batches. The balance is still 935.

### Why the conventional deadlift has no picture

Both stills’ joint angles pass for the man and the woman. Three set-up checks on the movement fail for both: at the floor the shoulders are 17 cm in front of the bar (wanted 0 to 8), the bar is 2.2 cm (man) and 3.1 cm (woman) from the middle of the foot (wanted within 2), and the hips rise before the shoulders, with the trunk turning 19 and 15 degrees (wanted at most 15). Both clips also have one joint jump, at the hands. The likely cause is the old bodies’ short thighs. The new figures have natural proportions, and that fixed it: on them the deadlift passes every check (26 December 2026). The old bodies’ version still has no picture.

## Third-pass review, 22 December 2026

From `4Core_Exercise_Correction_Review_22_December_2026.pdf` (29 pages), an internal production review: not a clinical or professional sign-off. Its verdicts are copied, never changed.

**Done now means** every check passes, the contact checks included, a separate independent review gives PASS or MINOR, and the review above has not left it marked VERIFY / FIX or REDRAW. The barbell row and overhead press also wait until the reviewer has seen them.

### Contact checks (page 29)

New world-space checks on every frame of the clip: feet that should be still stay still, soles, benches and pads are touched, sliders stay under the heels, the pelvis clears the mat, bars, ropes and cables clear the head, and no mesh passes into another. Results: `CONTACT_CHECKS.md`.

In the first full run with every rule described correctly (22 December, part-way through the redraws), these failed:

| Exercise | What was wrong | Now |
| --- | --- | --- |
| `back-squat` | shaft 1.0 to 1.2 cm from the back of the head | pass |
| `cable-crunch` | rope and its clip 0.5 to 1.9 cm from the head | pass |
| `chair-split-squat` | rear foot 1 mm off the chair (woman) | pass |
| `forward-lunge` | front foot moves 18 cm (used then for the bodyweight reverse lunge) | no longer used |
| `hack-squat` | feet 9 to 10 cm off the plate | pass |
| `hip-abduction` | knee up to 1.7 cm off the pad (man) | pass |
| `leg-curl` | shin 1.5 cm off the roller (man) | pass |
| `overhead-cable-ext` | cable 1.0 to 1.4 cm from the head | pass |
| `overhead-press` | shaft 1.6 cm from the face (woman) | pass |
| `sliding-leg-curl` | heel up to 5.8 cm from the middle of the disc | pass |
| `split-squat` | rear foot 1 mm off the bench (woman) | pass |

Now: 160 of 160 exercise and body pairs in the list pass.

### New ranges (page 29)

| Exercise | Page | Now | Warnings only | No longer checked |
| --- | --- | --- | --- | --- |
| `glute-bridge` | 5 | start knee 45 to 100; end knee 65 to 100 | start knee; end knee; start shoulder; end shoulder; Shins upright at the top |  |
| `single-leg-bridge` | 9 | start knee 45 to 100; end knee 65 to 100 | start knee; end knee; Working shin upright at the top |  |
| `bench-dip` | 13 | start hip 75 to 120; end hip 60 to 105; start shoulder 0 to 35; end elbow 90 to 130; end shoulder 30 to 60 | start hip; end hip; start shoulder; end elbow; end shoulder; Elbows about 90 degrees at the bottom |  |
| `lat-pulldown` | 10 | end elbow 40 to 100 | end elbow | Bar finishes under the chin |
| `hack-squat` | 14 | start hip 150 to 180; start knee 165 to 180; end knee 60 to 110 | start hip; start knee; end knee; Knees near a right angle at the bottom | Knees no more than a little past the toes |
| `barbell-row` | 26 | end elbow 50 to 110; end shoulder 0 to 50; start trunk 60 to 80; end trunk 60 to 80 | end elbow; end shoulder; start trunk; end trunk; start load_fwd_cm; end load_fwd_cm; Bar near the midfoot; Elbows bend past a right angle at the top | Bar touches the torso at the top |
| `overhead-press` | 27 | start elbow 20 to 80 | start elbow; Hands just outside the shoulders |  |

### What you marked, and what changed

| Exercise | Verdict | Page | What was done | Status |
| --- | --- | --- | --- | --- |
| Barbell bench press | VERIFY / FIX | 3 | Smaller, thinner plates and a raised three-quarter camera: the bar on the lower chest and both wrists over the elbows show. | done |
| Cable face pull | REDRAW | 4 | Two-strand rope, longer; anchor at eye height; hands beside the temples, elbows out and back; seen from behind at three quarters. | done |
| Bodyweight glute bridge | ACCEPT / SPEC | 5 | Start knee 45 to 100 and top knee 65 to 100 are warnings, as page 29; feet fixed and flat in every frame (checked in world space). | done |
| Dumbbell bench press | VERIFY / FIX | 6 | Seen from the feet, raised: both wrists over the elbows and both handles level. | done |
| Door frame row | EXCLUDED | 7 |  | not for launch |
| Table inverted row | EXCLUDED | 8 |  | not for launch |
| Single-leg glute bridge | ACCEPT / SPEC | 9 | Same ranges as the glute bridge, on the stance leg; stance foot fixed (checked in world space). | done |
| Lat pulldown | VERIFY / FIX | 10 | Partly: new side view from slightly below, no contact on the way, chin lifted and shoulders lower for the woman. The man's is clear; the independent review still finds the woman's only partly clear. See the question in section 1. | coach to check |
| Rear-foot-elevated split squat (bench) | ACCEPT / SPEC | 11 | Rear foot rests on the bench in every frame; renamed Rear-foot-elevated split squat (bench) in the app. | done |
| Trap bar deadlift | VERIFY / FIX | 12 | Neck in line with the trunk at the start; the raised handles were drawn too short to see and now run through both hands; whole plates in frame. | done |
| Bench tricep dip | ACCEPT / SPEC | 13 | Page 13 ranges of the previous report as warnings; the dip was not deepened. | done |
| Hack squat | VERIFY / FIX | 14 | Stray lines removed, whole machine in frame, feet flat on the plate, knees in line with the feet. | done |
| Pike push-up | REDRAW | 15 | Partly: the head now stops above the mat, ahead of the hands, and the forearms are more upright (38 and 44 degrees from the floor, up from 30 and 39), but not as upright as asked. See the question in section 1. | blocked |
| Bodyweight reverse lunge | REDRAW | 16 | New bodyweight reverse lunge: the front foot does not move (checked in world space), the rear ball of the foot is down at the end. | done |
| Hamstring walkout | REDRAW | 17 | One heel at a time steps out while the other stays put; the pelvis stays clear of the mat in every frame. | done |
| Barbell skullcrusher | VERIFY / FIX | 18 | Smaller plates and a three-quarter camera: shaft, grip and the gap to the head show. A straight bar, so renamed Barbell skullcrusher in the app. | done |
| Alternating dumbbell curl | VERIFY / FIX | 19 | Third frame shows the other arm; the tint is on the front of the upper arm; the woman's joint jump is gone. | done |
| Seated hip abduction machine | REDRAW | 20 | One lever assembly turns with each leg; pads on the outer knees in both positions; hands on the handles, clear of the pads. | done |
| Sliding leg curl | REDRAW | 21 | The discs follow the heels in every frame (checked, at most 3 cm from the heel). | done |
| Hanging straight-leg raise | VERIFY / FIX | 22 | Front abdominals tinted clearly, clear gap under the feet, and the cue now says to curl the pelvis up. | done |
| Prone Y-T-W raise | REDRAW | 23 | The W has the elbows down towards the sides. | done |
| Reverse snow angel | REDRAW | 24 | The arms sweep up towards the ears. | done |
| Prone back extension | ACCEPT / SPEC | 25 |  | done |
| Barbell row | VERIFY / FIX | 26 | Smaller plates and a three-quarter camera; the bar clears the thighs in every frame, stays close and comes to the abdomen with no forced touch. | reviewer to see |
| Overhead press | VERIFY / FIX | 27 | Smaller plates, front three-quarter camera, whole bar in frame, front delts tinted; grip just outside the shoulders, no 1.5 times cap. | reviewer to see |
| Weighted pull-up | MISSING REDRAW | 28 | New: a dip belt with a plate hanging clear of the legs. | done |
| Barbell hip thrust | MISSING REDRAW | 28 | New: padded bar in the hip crease, shoulder blades on a stable bench, both hands on the bar, chin tucked. | done |
| Dumbbell pullover | MISSING REDRAW | 28 | New: both hands under the top plate, the dumbbell clear of the head, a controlled overhead range. | done |
| Pec deck machine fly | MISSING REDRAW | 28 | New: hands on the handles meeting at chest height, back on the pad, arms moving in a horizontal arc, seen at three quarters. | done |

### Meshy credits

| Date | What | Why | Credits |
| --- | --- | --- | --- |
| 22 December 2026 | nothing bought | see below | 0 |

0 of the 850 allowed were spent; the balance is still 935. The faults the review marked were in poses, cameras and equipment sizes, which a new mesh would not fix. The equipment is built from simple solid shapes because the contact checks need exact surfaces: a generated bench or sled has uneven ones, and new body meshes would have meant re-rigging and re-checking every exercise.

## Coach review, 21 December 2026

From `4Core_Exercise_Form_Review.pdf` (72 pages, all 69 exercises). Its footer says it is an internal production review, not a clinical or professional sign-off, and nothing here claims otherwise. Its verdicts are copied as given: 29 KEEP / REFINE, 19 REDRAW, 17 SPEC CHANGE, 4 VARIANT / SAFETY.

Each spec has a section with the page's corrections, and its `pose-rules` block carries the new ranges. Ranges the review calls advisory, descriptive or geometry only are warnings now: measured and reported, never a failure. Pictures of the changed exercises, before and after, are in `coach-review/`.

### Ranges and checks, old and new

| Exercise (spec) | Page | Verdict | Range | Old | New |
| --- | --- | --- | --- | --- | --- |
| `bench-press` | 4 | REDRAW | start shoulder | 75 to 100 | 75 to 100 (warning only) |
|  |  |  | start trunk | -95 to -80 | -95 to -80 (warning only) |
|  |  |  | end trunk | -95 to -80 | -95 to -80 (warning only) |
|  |  |  | check: Grip a little wider than the shoulders | grip 1.2 to 1.6 joint widths | 1.65 to 2.2 joint widths (1.5 to 2 shoulder breadths, a breadth taken as 1.1 joint widths) |
|  |  |  | check: Touch point from the shoulder joints | pass/fail | warning only |
| `back-squat` | 5 | SPEC CHANGE | end ankle | 25 to 45 | 25 to 45 (warning only) |
|  |  |  | end hip | 40 to 80 | 40 to 80 (warning only) |
|  |  |  | end load_fwd_cm | -8 to 8 | -8 to 8 (warning only) |
|  |  |  | end trunk | 25 to 50 | 25 to 50 (warning only) |
|  |  |  | check: Knees track over the toes | 0 to 12 deg, every frame | 0 to 12 deg, only while the knees are bent 30 deg or more; warning only (side view cannot judge tracking) |
| `romanian-deadlift` | 6 | SPEC CHANGE | check: Knee angle changes little | at most 12 deg | at most 20 deg, warning only |
| `cable-crunch` | 7 | SPEC CHANGE | start elbow | 30 to 80 | 45 to 100 |
|  |  |  | end elbow | 30 to 80 | 45 to 100 |
|  |  |  | end hip | 95 to 140 | 95 to 140 (warning only) |
| `neutral-grip-pull-up` | 8 | SPEC CHANGE | start knee | 120 to 180 | 120 to 180 (warning only) |
|  |  |  | end elbow | 35 to 80 | 25 to 85 (warning only) |
|  |  |  | end knee | 120 to 180 | 120 to 180 (warning only) |
|  |  |  | end shoulder | 10 to 50 | 10 to 60 (warning only) |
| `face-pull` | 9 | REDRAW | end elbow | 70 to 100 | 70 to 110 |
|  |  |  | end shoulder | 80 to 105 | 70 to 105 |
|  |  |  | check: Elbows out and a little below the shoulders at the end | -15 to 0 cm | -15 to 5 cm (elbows near shoulder level) |
|  |  |  | check: Ends pulled apart: hands beside the face | pass/fail | warning only |
| `glute-bridge` | 10 | REDRAW | start hip | 120 to 150 | 120 to 150 (warning only) |
|  |  |  | start knee | 75 to 100 | 65 to 100 |
|  |  |  | end knee | 85 to 110 | 65 to 100 |
|  |  |  | end trunk | -125 to -105 | -125 to -105 (warning only) |
|  |  |  | check: Shins upright at the top | 0 to 10 deg | 0 to 15 deg |
| `decline-push-up` | 11 | SPEC CHANGE | start shoulder | 80 to 110 | 75 to 110 |
|  |  |  | start trunk | 82 to 100 | 95 to 110 (warning only) |
|  |  |  | end elbow | 65 to 100 | 60 to 105 |
|  |  |  | end trunk | 92 to 112 | 105 to 120 (warning only) |
| `dumbbell-bench-press` | 12 | REDRAW | end elbow | 60 to 100 | 65 to 105 |
|  |  |  | end shoulder | 40 to 80 | 40 to 75 |
|  |  |  | check: Hands wider at the bottom, towards the armpits | 1.4 to 1.8 joint widths | a warning: "hand spacing follows anatomy, not 1.8 times the joint centres" |
| `push-up` | 13 | SPEC CHANGE | start shoulder | 55 to 85 | 55 to 85 (warning only) |
|  |  |  | start trunk | 65 to 82 | 65 to 82 (warning only) |
|  |  |  | end elbow | 70 to 100 | 60 to 105 |
|  |  |  | end shoulder | 5 to 40 | 5 to 40 (warning only) |
|  |  |  | end trunk | 78 to 90 | 78 to 90 (warning only) |
|  |  |  | check: Chest or head just off the surface under the hands at the bottom | 2 to 8 cm | 2 to 10 cm |
| `incline-push-up` | 14 | SPEC CHANGE | start shoulder | 60 to 95 | 55 to 100 (warning only) |
|  |  |  | start trunk | 40 to 70 | 40 to 70 (warning only) |
|  |  |  | end elbow | 70 to 100 | 60 to 105 (warning only) |
|  |  |  | end shoulder | 25 to 60 | 25 to 60 (warning only) |
|  |  |  | end trunk | 55 to 80 | 55 to 80 (warning only) |
|  |  |  | check: Chest or head just off the surface under the hands at the bottom | 2 to 8 cm | 2 to 10 cm |
| `door-frame-row` | 15 | VARIANT / SAFETY | start shoulder | 70 to 100 | 55 to 100 |
|  |  |  | start trunk | -45 to -15 | -45 to -10 |
|  |  |  | end elbow | 60 to 100 | 50 to 100 |
|  |  |  | end shoulder | 10 to 50 | 0 to 50 |
|  |  |  | end trunk | -40 to -10 | -45 to -10 |
|  |  |  | left and right alike | True | False (one arm: {'arm': 'l'}) |
| `bw-single-leg-rdl` | 16 | SPEC CHANGE | end ankle | 0 to 15 | -10 to 15 |
|  |  |  | end hip | 75 to 125 | 70 to 125 |
|  |  |  | end hip_other | not set | 160 to 180 (warning only) |
| `table-row` | 17 | VARIANT / SAFETY | start shoulder | 70 to 100 | 55 to 100 (warning only) |
|  |  |  | start trunk | -88 to -72 | -88 to -72 (warning only) |
|  |  |  | end elbow | 60 to 100 | 40 to 105 (warning only) |
|  |  |  | end shoulder | 20 to 55 | 0 to 55 (warning only) |
|  |  |  | end trunk | -80 to -58 | -80 to -58 (warning only) |
| `single-leg-rdl` | 18 | SPEC CHANGE | start load_fwd_cm | -5 to 10 | -5 to 10 (warning only) |
|  |  |  | end hip | 80 to 115 | 70 to 120 |
|  |  |  | end hip_other | not set | 160 to 180 |
|  |  |  | end knee | 145 to 170 | 145 to 175 |
|  |  |  | end load_fwd_cm | -5 to 15 | -5 to 15 (warning only) |
|  |  |  | end shoulder | 70 to 105 | 60 to 105 |
| `single-leg-bridge` | 19 | REDRAW | start hip | 115 to 145 | 115 to 145 (warning only) |
|  |  |  | end knee | 80 to 110 | 65 to 100 |
|  |  |  | end trunk | -135 to -110 | -135 to -110 (warning only) |
|  |  |  | check: Working shin upright at the top | 0 to 10 deg | 0 to 15 deg |
| `split-squat` | 20 | SPEC CHANGE | end hip | 75 to 110 | 70 to 115 |
|  |  |  | end knee | 70 to 100 | 60 to 105 |
|  |  |  | check: Back knee just off the floor at the bottom | 1 to 12 cm | 1 to 18 cm, warning only |
| `seated-dumbbell-press` | 21 | SPEC CHANGE | start hip | 80 to 115 | 80 to 115 (warning only) |
|  |  |  | start knee | 75 to 110 | 75 to 110 (warning only) |
|  |  |  | start shoulder | 70 to 100 | 65 to 100 |
|  |  |  | start trunk | -15 to 2 | -15 to 2 (warning only) |
|  |  |  | end hip | 80 to 115 | 80 to 115 (warning only) |
|  |  |  | end knee | 75 to 110 | 75 to 110 (warning only) |
|  |  |  | end trunk | -15 to 2 | -15 to 2 (warning only) |
|  |  |  | check: Dumbbells start at shoulder level | 0 to 15 cm | 0 to 30 cm |
|  |  |  | check: Hands shoulder width or a little wider | 1.0 to 1.6 x shoulder width | removed (no absolute grip width at the bottom) |
| `lat-pulldown` | 22 | REDRAW | start shoulder | 155 to 180 | 150 to 180 |
|  |  |  | end elbow | 50 to 90 | 40 to 100 |
|  |  |  | end shoulder | 10 to 50 | 10 to 60 |
| `cable-chest-fly` | 23 | SPEC CHANGE | start elbow | 145 to 172 | 140 to 175 |
|  |  |  | start standing rule | knee and hip at least 170 | spec's own ranges |
|  |  |  | end elbow | 145 to 172 | 140 to 175 |
|  |  |  | end standing rule | knee and hip at least 170 | spec's own ranges |
|  |  |  | check: Staggered stance | pass/fail | warning only |
| `deadlift` | 24 | SPEC CHANGE | start ankle | 5 to 25 | 5 to 30 |
|  |  |  | start hip | 45 to 85 | 40 to 90 |
|  |  |  | start knee | 95 to 135 | 90 to 140 |
|  |  |  | start trunk | 50 to 75 | 45 to 80 |
| `chair-split-squat` | 25 | VARIANT / SAFETY | end hip | 75 to 110 | 70 to 115 |
|  |  |  | end knee | 60 to 100 | 60 to 105 |
|  |  |  | end trunk | 0 to 25 | 0 to 30 |
|  |  |  | check: Back knee just off the floor at the bottom | 1 to 12 cm | removed (Yusuf, 21 December 2026) |
| `trap-bar-deadlift` | 26 | REDRAW | (no range change) |  |  |
| `bench-dip` | 27 | VARIANT / SAFETY | start knee | 80 to 110 | 80 to 120 |
|  |  |  | end elbow | 80 to 100 | 80 to 125 |
|  |  |  | end knee | 85 to 120 | 80 to 120 |
|  |  |  | end shoulder | 55 to 90 | 30 to 60 |
|  |  |  | check: Legs out in front, knees nearly straight | knee bend 5 to 45 deg | replaced: knees bent, feet flat (knee 80 to 120 inside, every frame) |
|  |  |  | check: Elbows about 90 degrees at the bottom | flexion 80 to 100 (inside 80 to 100) | flexion 55 to 100 (inside 80 to 125) ("~90 or less depth as comfortable") |
|  |  |  | check: Upper arms about parallel at the bottom | -5 to 25 deg below level | dropped: it asks for about 90 of shoulder extension, against the 45 to 60 limit |
| `close-grip-bench` | 28 | SPEC CHANGE | start knee | 60 to 110 | 60 to 110 (warning only) |
|  |  |  | start trunk | -95 to -82 | -95 to -82 (warning only) |
|  |  |  | end elbow | 55 to 90 | 50 to 105 |
|  |  |  | end knee | 60 to 110 | 60 to 110 (warning only) |
|  |  |  | end trunk | -95 to -82 | -95 to -82 (warning only) |
|  |  |  | check: Touch point from the shoulder joints | pass/fail | warning only |
| `pull-up` | 29 | REDRAW | end elbow | 40 to 90 | 25 to 90 (warning only) |
|  |  |  | end shoulder | 15 to 60 | 10 to 65 (warning only) |
|  |  |  | start left and right alike | pass/fail | warning only |
| `barbell-shrug` | 30 | SPEC CHANGE | start load_fwd_cm | -3 to 10 | -3 to 10 (warning only) |
|  |  |  | start shoulder | 0 to 15 | 0 to 25 (warning only) |
|  |  |  | end load_fwd_cm | -3 to 10 | -3 to 10 (warning only) |
|  |  |  | end shoulder | 0 to 15 | 0 to 25 (warning only) |
| `front-raise` | 31 | SPEC CHANGE | start shoulder | 0 to 20 | 0 to 30 |
| `hanging-leg-raise` | 32 | SPEC CHANGE | end hip | 60 to 100 | 60 to 100 (warning only) |
|  |  |  | end trunk | -35 to 5 | -35 to 5 (warning only) |
| `hack-squat` | 33 | REDRAW | start trunk | -50 to -25 | -50 to -25 (warning only) |
|  |  |  | end hip | 55 to 100 | 55 to 100 (warning only) |
|  |  |  | end trunk | -50 to -25 | -50 to -25 (warning only) |
|  |  |  | check: Knees track over the feet, not caving in | -2 to 99 cm, every frame | -2 to 99 cm, only while the knees are bent 30 deg or more |
| `lateral-raise` | 34 | KEEP / REFINE | start elbow | 155 to 180 | 150 to 180 |
|  |  |  | end elbow | 155 to 180 | 150 to 180 |
| `dumbbell-curl` | 35 | REDRAW | end elbow | 25 to 60 | 25 to 70 (warning only) |
|  |  |  | end elbow_other | not set | 150 to 180 |
|  |  |  | end shoulder | 0 to 30 | 0 to 30 (warning only) |
|  |  |  | end shoulder_other | not set | 0 to 30 |
| `dumbbell-rdl` | 36 | KEEP / REFINE | start load_fwd_cm | -5 to 10 | -5 to 10 (warning only) |
|  |  |  | end hip | 60 to 110 | 60 to 115 |
|  |  |  | end load_fwd_cm | -5 to 10 | -5 to 10 (warning only) |
| `hip-thrust` | 37 | REDRAW | start knee | 60 to 85 | 60 to 95 |
| `calf-raise` | 38 | KEEP / REFINE | (no range change) |  |  |
| `incline-dumbbell-press` | 39 | KEEP / REFINE | start shoulder | 110 to 140 | 110 to 145 |
|  |  |  | end elbow | 65 to 105 | 60 to 105 |
| `overhead-cable-ext` | 40 | KEEP / REFINE | start elbow | 60 to 100 | 50 to 100 |
| `hip-abduction` | 41 | REDRAW | start hip | 80 to 110 | 75 to 115 |
|  |  |  | start knee | 75 to 110 | 75 to 115 |
|  |  |  | end hip | 80 to 110 | 75 to 115 |
|  |  |  | end knee | 75 to 110 | 75 to 115 |
| `dead-bug` | 42 | KEEP / REFINE | end hip_other | not set | 80 to 100 |
|  |  |  | end knee_other | not set | 80 to 100 |
| `single-arm-db-row` | 43 | KEEP / REFINE | start hip | 75 to 110 | 75 to 115 |
|  |  |  | end elbow | 60 to 100 | 60 to 105 |
|  |  |  | end hip | 75 to 110 | 75 to 115 |
| `pike-push-up` | 44 | REDRAW | start hip | 60 to 110 | 60 to 110 (warning only) |
|  |  |  | start shoulder | 150 to 180 | 110 to 180 (warning only) |
|  |  |  | end elbow | 70 to 100 | 70 to 105 |
|  |  |  | end hip | 55 to 110 | 55 to 110 (warning only) |
|  |  |  | end shoulder | 110 to 160 | 110 to 180 (warning only) |
| `goblet-squat` | 45 | KEEP / REFINE | start load_fwd_cm | 0 to 20 | 0 to 20 (warning only) |
|  |  |  | end ankle | 20 to 45 | 15 to 45 |
|  |  |  | end load_fwd_cm | 0 to 25 | 0 to 25 (warning only) |
| `forward-lunge` | 46 | REDRAW | end ankle | 0 to 25 | 0 to 30 (warning only) |
|  |  |  | end hip | 70 to 115 | 70 to 115 (warning only) |
|  |  |  | end knee | 60 to 105 | 60 to 105 (warning only) |
|  |  |  | end knee_other | not set | 70 to 110 (warning only) |
|  |  |  | end trunk | 0 to 25 | 0 to 25 (warning only) |
| `single-leg-db-calf-raise` | 47 | KEEP / REFINE | (no range change) |  |  |
| `db-overhead-tricep` | 48 | KEEP / REFINE | start load_fwd_cm | -8 to 8 | -8 to 8 (warning only) |
|  |  |  | end elbow | 55 to 95 | 55 to 100 |
|  |  |  | end load_fwd_cm | -25 to 0 | -25 to 0 (warning only) |
| `diamond-push-up` | 49 | KEEP / REFINE | end elbow | 35 to 80 | 50 to 100 |
| `dumbbell-row` | 50 | KEEP / REFINE | start hip | 80 to 135 | 75 to 135 |
|  |  |  | start knee | 140 to 170 | 140 to 175 |
|  |  |  | start load_fwd_cm | -5 to 12 | -5 to 12 (warning only) |
|  |  |  | end hip | 80 to 135 | 75 to 135 |
|  |  |  | end knee | 140 to 170 | 140 to 175 |
|  |  |  | end shoulder | 0 to 35 | 0 to 40 |
| `rear-delt-fly` | 51 | KEEP / REFINE | start hip | 80 to 125 | 75 to 125 |
|  |  |  | start knee | 150 to 175 | 145 to 175 |
|  |  |  | start trunk | 60 to 90 | 45 to 90 |
|  |  |  | end hip | 80 to 125 | 75 to 125 |
|  |  |  | end knee | 150 to 175 | 145 to 175 |
|  |  |  | end trunk | 60 to 90 | 45 to 90 |
| `hamstring-walkout` | 52 | REDRAW | start trunk | -125 to -105 | -125 to -105 (warning only) |
|  |  |  | end trunk | -112 to -92 | -112 to -92 (warning only) |
|  |  |  | middle left and right alike | pass/fail | warning only |
| `thruster-db` | 53 | KEEP / REFINE | start elbow | 20 to 60 | 20 to 70 |
|  |  |  | middle ankle | 20 to 45 | 15 to 45 |
|  |  |  | middle hip | 40 to 85 | 40 to 90 |
|  |  |  | middle knee | 50 to 95 | 45 to 95 |
| `chest-supported-row` | 54 | KEEP / REFINE | end elbow | 60 to 110 | 60 to 115 |
| `db-pullover` | 55 | REDRAW | end shoulder | 155 to 180 | 135 to 180 |
| `reverse-lunge` | 56 | KEEP / REFINE | end ankle | 0 to 25 | 0 to 30 |
|  |  |  | end knee_other | not set | 70 to 110 (warning only) |
|  |  |  | end trunk | 0 to 20 | 0 to 25 |
| `sliding-leg-curl` | 57 | REDRAW | start trunk | -100 to -85 | -100 to -85 (warning only) |
|  |  |  | end knee | 60 to 100 | 60 to 105 |
|  |  |  | end trunk | -130 to -105 | -130 to -105 (warning only) |
| `lying-leg-curl` | 58 | KEEP / REFINE | (no range change) |  |  |
| `pec-deck-fly` | 59 | REDRAW | (no range change) |  |  |
| `leg-extension` | 60 | KEEP / REFINE | start hip | 90 to 120 | 90 to 120 (warning only) |
|  |  |  | start trunk | -20 to 0 | -20 to 0 (warning only) |
|  |  |  | end hip | 90 to 120 | 90 to 120 (warning only) |
|  |  |  | end knee | 165 to 180 | 160 to 180 |
|  |  |  | end trunk | -20 to 0 | -20 to 0 (warning only) |
| `leg-curl` | 61 | KEEP / REFINE | start hip | 80 to 110 | 80 to 110 (warning only) |
|  |  |  | start trunk | -20 to 0 | -20 to 0 (warning only) |
|  |  |  | end hip | 80 to 110 | 80 to 110 (warning only) |
|  |  |  | end knee | 50 to 95 | 50 to 100 |
|  |  |  | end trunk | -20 to 0 | -20 to 0 (warning only) |
| `db-chest-fly` | 62 | KEEP / REFINE | start elbow | 150 to 175 | 145 to 175 |
|  |  |  | end elbow | 140 to 165 | 145 to 175 |
| `hanging-knee-raise` | 63 | KEEP / REFINE | end hip | 40 to 90 | 40 to 100 (warning only) |
|  |  |  | end trunk | -30 to 5 | -30 to 5 (warning only) |
| `incline-db-curl` | 64 | KEEP / REFINE | start hip | 110 to 140 | 110 to 140 (warning only) |
|  |  |  | start knee | 75 to 110 | 75 to 110 (warning only) |
|  |  |  | end elbow | 25 to 70 | 25 to 75 |
|  |  |  | end hip | 110 to 140 | 110 to 140 (warning only) |
|  |  |  | end knee | 75 to 110 | 75 to 110 (warning only) |
| `pallof-press` | 65 | KEEP / REFINE | start elbow | 35 to 85 | 35 to 90 |
| `cable-seated-row` | 66 | KEEP / REFINE | start hip | 70 to 110 | 70 to 115 |
|  |  |  | end elbow | 50 to 100 | 50 to 105 |
|  |  |  | end hip | 85 to 115 | 70 to 115 |
| `lying-triceps-extension` | 67 | REDRAW | start knee | 70 to 110 | 70 to 110 (warning only) |
|  |  |  | end elbow | 35 to 75 | 35 to 90 |
|  |  |  | end knee | 70 to 110 | 70 to 110 (warning only) |
| `plank` | 68 | KEEP / REFINE | start shoulder | 70 to 100 | 70 to 100 (warning only) |
|  |  |  | start trunk | 72 to 88 | 72 to 88 (warning only) |
|  |  |  | end shoulder | 70 to 100 | 70 to 100 (warning only) |
|  |  |  | end trunk | 72 to 88 | 72 to 88 (warning only) |
| `chin-up` | 69 | KEEP / REFINE | end elbow | 25 to 75 | 25 to 85 |
|  |  |  | end shoulder | 5 to 55 | 5 to 60 |
| `hammer-curl` | 70 | KEEP / REFINE | start load_fwd_cm | -5 to 10 | -5 to 10 (warning only) |
|  |  |  | end elbow | 30 to 60 | 25 to 70 |
|  |  |  | end shoulder | 0 to 20 | 0 to 25 |
| `reverse-curl` | 71 | KEEP / REFINE | start load_fwd_cm | 0 to 15 | 0 to 15 (warning only) |
|  |  |  | end elbow | 30 to 65 | 30 to 75 |
|  |  |  | end load_fwd_cm | 10 to 30 | 10 to 30 (warning only) |
| `rope-tricep-pushdown` | 72 | KEEP / REFINE | start elbow | 70 to 100 | 65 to 110 |
|  |  |  | start hip | 160 to 180 | 155 to 180 |
|  |  |  | start trunk | 0 to 12 | 0 to 15 |
|  |  |  | end elbow | 165 to 180 | 160 to 180 |
|  |  |  | end hip | 160 to 180 | 155 to 180 |
|  |  |  | end shoulder | 0 to 20 | 0 to 25 |
|  |  |  | end trunk | 0 to 12 | 0 to 15 |

### Views asked for

Yusuf, 21 December 2026: the hanging leg raise's camera changes for launch, so the frame's upright no longer hides the body. No other new views for launch: the rest are after launch.

- Changed for launch: `hanging-leg-raise` (page 32): three-quarter camera from the front (azimuth 50, elevation 8): the upright no longer hides the body.

After launch (17):

| Exercise | Page | View asked for |
| --- | --- | --- |
| `bench-press` | 4 | front and side views to check the wrist stack |
| `back-squat` | 5 | front or three-quarter view for knee tracking |
| `neutral-grip-pull-up` | 8 | reframe the apparatus so the parallel grips and hanging feet show |
| `dumbbell-bench-press` | 12 | front and side views for the forearm stack |
| `bw-single-leg-rdl` | 16 | front view for a level pelvis and knee tracking |
| `pull-up` | 29 | front view to recheck symmetry |
| `hack-squat` | 33 | front view for knee tracking |
| `lateral-raise` | 34 | a view that shows the forward scapular-plane angle and wrist orientation (the front view hides them) |
| `hip-abduction` | 41 | a front or overhead view to show the thighs opening |
| `dead-bug` | 42 | a camera (or labels) that makes the opposite arm and leg pairing clear |
| `goblet-squat` | 45 | front view for the knee-to-toe line at depth |
| `rear-delt-fly` | 51 | front or overhead view to verify symmetry |
| `pec-deck-fly` | 59 | front or overhead view for horizontal abduction and adduction |
| `db-chest-fly` | 62 | front or overhead and side views for the angle to the torso and the horizontal |
| `hanging-knee-raise` | 63 | a view that shows the pelvis and the grip |
| `pallof-press` | 65 | overhead view for facing and rotation |
| `rope-tricep-pushdown` | 72 | three-quarter view to show the rope separating |

### Refinements skipped (KEEP / REFINE)

The ranges and cues of all 29 KEEP / REFINE exercises are applied. These parts were not, because each needs more than a range or a cue:

| Exercise | Page | Skipped, and why |
| --- | --- | --- |
| `lateral-raise` | 34 | lift slightly forward of the frontal plane: a new arm path; the front camera cannot show it either |
| `calf-raise` | 38 | measure the ankle as the foot against the tibia: a new measure in pose_metrics |
| `single-leg-db-calf-raise` | 47 | the foot-to-tibia measure (new), and showing the whole figure and hand grip (a framing change) |
| `dead-bug` | 42 | labels or a camera that shows the opposite arm and leg pairing (a new view or labels) |
| `reverse-lunge` | 56 | a step-back marker or transition still |
| `cable-seated-row` | 66 | footplates drawn distinct from the base: new machine geometry |
| `plank` | 68 | one hold image or a labelled timed hold: a layout change in the app |
| `reverse-curl` | 71 | smaller plates or a camera that shows the overhand grip |
| `hanging-knee-raise` | 63 | a visible posterior pelvic tilt near the top: a new pose |
| `incline-dumbbell-press` | 39 | true flare measured apart from the sagittal angle: a new measure |
| `db-chest-fly` | 62 | the angle to the torso measured from above or the front: a new measure and view |
| `pallof-press` | 65 | both sides demonstrated: a mirrored clip |
| `rope-tricep-pushdown` | 72 | the rope ends parting at the bottom: a new rope model |

## 1. Decisions

### Pike push-up (`pike-push-up`)

**Question.** Blocked: rule query: the third-pass review (22 December 2026, page 15) asks for the head ahead of the hands, clear of the floor, with more upright forearms. Every check passes and the independent review gives MINOR, but it finds the forearms only partly met: about 38 (man) and 44 (woman) degrees from the floor, up from 30 and 39. Standing them up further moves the body forward and takes the head 13 to 14 cm ahead of the hands, past the check's 12 cm (tried on both bodies). Question for the coach: may the head go further than 12 cm ahead of the hands, or is this forearm angle acceptable?

**Points the spec marks coach to check:** all angle ranges: sources give only cues (inverted V, head nearly to floor, elbows 45 degrees from body); trunk and shoulder values at the bottom; hip range 55 to 110.

**Spec.**

- Start position: - Inverted V: hands on the floor slightly wider than shoulder-width, fingers forward; feet hip-width, on the balls of the feet; legs straight (knee 165 to 180). - Hips high: hip 60 to 110. Trunk inclined head-down (house trunk about +115 to +155). - Arms straight (elbow 165 to 180) and in line with the trunk, head between the arms: shoulder 150 to 180. - Spine long and neutral, head in line, eyes towards the feet or the floor between the hands.
- End position: - Elbows bent to about 70 to 100, tucked about 45 degrees from the body; head just above the floor, slightly in front of the hands. - Hips stay high over the hands, legs still straight (knee 165 to 180), hip 55 to 110. - Trunk steeper than at the start (house trunk about +125 to +165), shoulder about 110 to 160. - Neutral spine, head neutral, no touching down on the head.

| Position | Joint | Spec | Man | Woman |
| --- | --- | --- | --- | --- |
| start | Knee | 165 to 180 | 178 | 178 |
| start | Hip | 60 to 110 | 55 | 55 |
| start | Trunk from vertical | 115 to 155 |  |  |
| start | Elbow | 165 to 180 | 175 | 175 |
| start | Upper arm to trunk | 110 to 180 | 170 | 169 |
| end | Knee | 165 to 180 | 178 | 178 |
| end | Hip | 55 to 110 | 92 | 91 |
| end | Trunk from vertical | 125 to 165 |  |  |
| end | Elbow | 70 to 105 | 78 | 80 |
| end | Upper arm to trunk | 110 to 180 | 91 | 87 |

Angles in degrees: knee, hip and elbow are inside angles (180 is straight); left / right where they differ. Measured on the stills shown.

**Sources.**

- [Pike Push-Up, NASM Exercise Library](https://www.nasm.org/resource-center/exercise-library/pike-push-up): start in a downward-dog inverted V, hands slightly wider than shoulder-width; lower the head towards the floor by bending the elbows until it nearly touches; elbows about 45 degrees from the body; head neutral; faults: hips sagging (turns it into a chest push-up), elbows flaring, losing the pike angle; primary anterior deltoid, then triceps.
- [How to do a pike push-up, Hinge Health (reviewed by a physical therapist)](https://www.hingehealth.com/resources/articles/pike-push-up): hips raised, arms and legs extended, head between the arms; bend the arms to lower the head towards the floor between the hands; primary anterior and medial deltoids, then triceps, upper chest, serratus anterior; lower hips make it easier.
- [How To Do A Pike Push-Up, Coach (coachweb.com), cues from strength coaches](https://www.coachweb.com/fitness/shoulder-exercises/pike-push-up): legs straight, hips lifted into an inverted V (higher hips are harder), elbows tucked at about 45 degrees, head lowered until just above the floor, pause, press; fault: rounding the back, flaring elbows.
- A second NASM entry seen in search (not opened, not used for numbers) cues the forehead towards a line between the fingertips, stopping about 2.5 cm from the floor.

**Where the sources disagree.**

- Head target: between the hands (Hinge Health) or slightly in front of them, forehead to a line through the fingertips (NASM). Chosen: head lands just in front of the hands, making a tripod, so the press is overhead rather than a chest press.
- Hip height: all say inverted V; higher is harder. Chosen: hip 60 to 110 (clear pike, not a plank).
- Elbows: all say tucked about 45 degrees, not flared.

![Pike push-up: man top, woman bottom](coach-review/pike-push-up.png)

### Lat pulldown (`lat-pulldown`)

**Question.** The third-pass review (22 December 2026, page 10) asks for the bar clearly in front of the woman's face and chest. Every check passes and the bar is at least 2 cm in front of her face in every frame, but after three redraws two separate independent reviews still call it partly met: her bar stops about 3 cm under the chin, and its far half is hidden behind the neck and shoulder. She is already at 1.9 times shoulder width and a 40 degree elbow, the limits you accepted. Question: is this finish acceptable for her, or may her elbow close past 40 degrees or the grip go wider?

**Points the spec marks coach to check:** end elbow 50 to 90; end shoulder 10 to 50; hip upper limit 125 when leaning back.

**Spec.**

- Start position: - Seated, thighs under the pad, feet flat, knees about 90 (80 to 110), hips about 80 to 115. - Trunk upright to 30 degrees back, neutral spine, chest up. - Arms straight overhead (elbow 160 to 180), shoulders fully flexed (155 to 180), hands about 1.5 times shoulder width, overhand. - Head in line with the spine, gaze forward and slightly up.
- End position: - Bar at the upper chest, under the chin. - Elbows down and slightly forward of or beside the trunk (shoulder about 10 to 50), elbow inside angle about 50 to 90, forearms about vertical. Coach to check. - Shoulder blades down and back, chest up; trunk lean the same as the start.

| Position | Joint | Spec | Man | Woman |
| --- | --- | --- | --- | --- |
| start | Knee | 80 to 110 | 92 | 92 |
| start | Hip | 80 to 125 | 96 | 96 |
| start | Trunk from vertical | -30 to 0 | -4 | -4 |
| start | Elbow | 160 to 180 | 168 | 168 |
| start | Upper arm to trunk | 150 to 180 | 153 | 156 |
| end | Knee | 80 to 110 | 92 | 92 |
| end | Hip | 80 to 125 | 104 | 104 |
| end | Trunk from vertical | -30 to 0 | -13 | -12 |
| end | Elbow | 40 to 100 | 48 | 40 |
| end | Upper arm to trunk | 10 to 60 | 24 | 42 |

Angles in degrees: knee, hip and elbow are inside angles (180 is straight); left / right where they differ. Measured on the stills shown.

**Sources.**

- [Seated Lat Pulldown, ACE Exercise Library](https://www.acefitness.org/resources/everyone/exercise-library/158/lat-pulldown/): thigh pad firm on the thighs; lean back slightly, no more than 30 degrees; head in line with the spine; shoulder blades down and back, no low-back arch; pull the bar to the upper or mid chest driving the elbows down to the sides; stop when the bar nears the chest or the elbows stop going down; faults: arching, leaning further back during the pull, pulling past the point where the elbows move backwards.
- [Resistance Training Progressions for the Older Adult: Pulls and Rows, NSCA Personal Training Quarterly 9.4 (PDF)](https://www.nsca.com/contentassets/1cf6f81b246549cfa07473dbd8516ff1/ptq-9.4.3-resistance-training-progressions-for-the-older-adult-pulls-and-rows.pdf): seated or kneeling pulldown starts with the elbows fully extended and shoulders fully flexed, then elbows pulled down to the ribs; cue "elbows to the ribs, not hands to the chin"; lift the chest, do not crunch the trunk; works lats, rhomboids, trapezius, rear deltoid and biceps.
- [Electromyographic Analysis of Back Muscle Activation During Lat Pulldown: Grip Variations and Forearm Orientation (2025), PMC12452428](https://pmc.ncbi.nlm.nih.gov/articles/PMC12452428/): wide grip 1.5 times shoulder (biacromial) width, narrow 1 times; upright and 30 degree trunk inclination tested; lats the most active muscle in every variant; only the rear deltoid differed (higher with the 30 degree lean).
- [Variations in muscle activation levels during traditional latissimus dorsi weight training exercises (Lehman et al. 2004), PMC449729](https://pmc.ncbi.nlm.nih.gov/articles/PMC449729): wide grip pulldown at 150 percent of shoulder width; highest lat to biceps ratio of the exercises tested.
- [Correct Cues for Scapular Motion, ACE Certified News 2012](https://www.acefitness.org/certifiednewsarticle/2384/correct-cues-for-scapular-motion/): do not relax into a shrug at the top; pull the elbows towards the ribs and back with the sternum up to the bar.

**Where the sources disagree.**

- Trunk lean: ACE allows up to 30 degrees back; the 2025 study used upright and 30 degrees; NSCA describes shoulders, hips and knees lined up (upright). Chosen: upright to 30 degrees back, the same at start and end (no extra lean during the pull).
- Grip width: wide (1.5 times shoulder width) is the common default and gives the best lat to biceps ratio (Lehman). Chosen: overhand, about 1.5 times shoulder width.
- End point: bar to upper chest (ACE) versus elbows to ribs (NSCA). These agree in practice: elbows down beside the trunk, bar at upper chest height. Behind-the-neck pulling is not used.

![Lat pulldown: man top, woman bottom](coach-review/lat-pulldown.png)

### Conventional deadlift (`deadlift`)

**Question.** Still failing after the coach review of 21 December 2026 (its range changes applied, no redraw asked). Earlier: rule query after 5 attempts (arms corrected): the woman passes; the man's start reaches knee 94 with hip 43, or hip 44 with knee 88 to 91 (want knee 95 to 135, hip 45 to 85). The two limits pull against each other by 1 to 2 degrees on his proportions. Proposal: hip 42 to 85 or knee 88 to 135.

**Points the spec marks coach to check:** start knee range 95 to 135; start hip range 45 to 85; start ankle (shin) range; start load_fwd_cm (bar over mid-foot, shins near the bar).

**Spec.**

- Start position: Feet about hip width, toes forward or slightly out, bar over the middle of the foot, about 2 to 3 cm from the shins. Shins touch or nearly touch the bar and tilt slightly forward. Hips above the knees, shoulders slightly in front of the bar, arms straight and vertical outside the knees, double overhand grip. Back flat (neutral spine), chest up, lats tight. Neck neutral, eyes on the floor a couple of metres ahead.
- End position: Standing tall, knees and hips fully straight, bar resting against the thighs, arms straight. Trunk vertical, shoulders back but no lean back, neutral spine, head neutral. Bar over the mid-foot.

| Position | Joint | Spec | Man | Woman |
| --- | --- | --- | --- | --- |
| start | Knee | 90 to 140 | 94 | 96 |
| start | Hip | 40 to 90 | 44 | 45 |
| start | Trunk from vertical | 45 to 80 | 71 | 71 |
| start | Elbow | 170 to 180 | 176 | 175 |
| start | Shin from vertical | 5 to 30 | 19 | 19 |
| start | Load over midfoot (cm) | -3 to 6 | 2 | 3 |
| end | Knee | 170 to 180 | 178 | 178 |
| end | Hip | 170 to 180 | 172 | 170 |
| end | Trunk from vertical | -5 to 5 | 3 | 4 |
| end | Elbow | 170 to 180 | 176 | 175 |
| end | Load over midfoot (cm) | -5 to 5 | 8 | 4 |

Angles in degrees: knee, hip and elbow are inside angles (180 is straight); left / right where they differ. Measured on the stills shown.

**Sources.**

- [The ACE Do It Better Series: The Deadlift, ACE Certified, December 2024](https://www.acefitness.org/continuing-education/certified/december-2024/8762/the-ace-do-it-better-series-the-deadlift/): feet hip to shoulder width, bar skims the shins over the middle of the foot, hinge and sit back with the spine extended and chest lifted, lats engaged, neck neutral; drive the legs and lift the chest keeping the bar close, finish tall with shoulders back; faults: lifting with the back, rounding, bar drifting away. Prime movers glutes and quadriceps, hamstrings and adductors synergists.
- [Escamilla et al. 2001, Biomechanical analysis of the deadlift during the 1999 Special Olympics World Games, ISBS proceedings](https://ojs.ub.uni-konstanz.de/cpa/article/view/3819/3538): conventional stance about 37 cm (93% shoulder width), hands outside the legs; trunk at liftoff 11 plus or minus 7 degrees above horizontal, which the authors say is 10 to 15 degrees more bent than reported for national powerlifters (so skilled lifters about 21 to 26 degrees above horizontal); knee angle at bar knee-pass about 159 degrees; shank 83 degrees from horizontal at knee pass; lift completion is knees and hips fully extended, shoulders back.
- [Schellenberg et al. 2013, Kinetic and kinematic differences between deadlifts and goodmornings, BMC Sports Sci Med Rehabil, PMC3878967](https://pmc.ncbi.nlm.nih.gov/articles/PMC3878967): peak knee flexion about 103 to 108 degrees and hip flexion about 102 degrees (0 = standing) at the bottom of the deadlift, with only small lumbar flexion.
- [Hanen et al. 2025, Biomechanical analysis of conventional and sumo deadlift, Front Bioeng Biotechnol, PMC12148905](https://pmc.ncbi.nlm.nih.gov/articles/PMC12148905): conventional stance at natural width, hands outside the knees, hips lower than shoulders at the start, overhand grip; ankle dorsiflexion range about 13 degrees and knee extension about 33 degrees in the first phase.

**Where the sources disagree.**

- Grip: ACE uses a mixed (over-under) grip; Hanen and most coaching use double overhand for lighter loads. Chosen: double overhand, hands just outside the knees.
- Trunk angle at the start: Escamilla's less skilled lifters were about 79 degrees from vertical; skilled lifters about 64 to 69. Schellenberg's knee flexion (about 105) suggests a lower bar or deeper start. Chosen: trunk 50 to 75 degrees from vertical, hips above the knees and below the shoulders.
- Lockout lean back: ACE says shoulders back and tall; none endorse hyperextension. Chosen: house rule trunk within 5 of vertical.

![Conventional deadlift: man top, woman bottom](coach-review/deadlift.png)

## 2. Spec points to confirm

### Lateral raise (`lateral-raise`)

**Points the spec marks coach to check:** elbow bend range 155 to 180 (sources say slight or straight, no number).

**Spec.**

- Start position: - Standing tall: knee and hip at least 170, trunk within 5 of vertical, neutral spine, head in line with the spine, eyes forward. - Feet hip-width, parallel. Dumbbells hang beside the outer thighs, palms facing the body (neutral grip), elbows slightly bent, shoulder blades set down and back. - Shoulder 0 to 20 (arms by the sides, dumbbells just clear of the thighs). Load sits beside the thighs, roughly over the midfoot from the side.
- End position: - Arms raised out to the sides in the frontal plane (up to about 30 degrees forward, the scapular plane, is acceptable) until the upper arms are parallel to the floor: shoulder 80 to 100. - Elbows keep the same slight bend (155 to 180), elbows level with or slightly above the hands, wrists straight, palms facing down. - Trunk still upright (within 5 of vertical), knees and hips straight, shoulders not shrugged towards the ears.

| Position | Joint | Spec | Man | Woman |
| --- | --- | --- | --- | --- |
| start | Knee | 170 to 180 | 178 | 178 |
| start | Hip | 170 to 180 | 179 | 180 |
| start | Trunk from vertical | -5 to 5 | -0 | 0 |
| start | Elbow | 150 to 180 | 172 | 172 |
| start | Upper arm to trunk | 0 to 20 | 9 | 11 |
| end | Knee | 170 to 180 | 178 | 178 |
| end | Hip | 170 to 180 | 180 | 180 |
| end | Trunk from vertical | -5 to 5 | 0 | 0 |
| end | Elbow | 150 to 180 | 172 | 172 |
| end | Upper arm to trunk | 80 to 100 | 91 | 91 |

Angles in degrees: knee, hip and elbow are inside angles (180 is straight); left / right where they differ. Measured on the stills shown.

**Sources.**

- [Lateral Raise, ACE Exercise Library](https://www.acefitness.org/resources/everyone/exercise-library/26/lateral-raise/): split or hip-width stance, neutral grip, dumbbells by the thighs with elbows straight or slightly bent, shoulder blades down and back, head in line with spine; raise until arms are level with the shoulders and roughly parallel to the floor, elbows and upper arms leading, torso upright, no low-back arch.
- [Comparison of lateral raise variations, Coratella et al. 2020, IJERPH (PMC full text)](https://pmc.ncbi.nlm.nih.gov/articles/PMC7503819): humerus abducted to 90 degrees in every lateral raise variation, elbow almost fully extended (a 90 degree elbow variant cut medial deltoid activity because of the shorter lever and raised upper trapezius); neutral rotation gave the highest medial deltoid activity in the lifting phase; internal rotation (thumbs down) shifted work to posterior deltoid and upper trapezius.
- [Work the shoulders with a lateral raise, Human Kinetics excerpt from Strength Band Training (Page and Ellenbecker)](https://us.humankinetics.com/blogs/excerpt/work-the-shoulders-with-a-lateral-raise): arms lifted out to the sides to shoulder level, elbows extended, wrists straight, abdominals braced, shoulder blades down, no shrug; middle deltoid is the primary muscle.
- [Dumbbell lateral raise transcript, University of Nebraska Medical Center](https://www.unmc.edu/cfhl/_documents/dumbbell_lateral_raise_transcript.txt): feet under hips, palms facing body, elbows soft, shoulders pulled down and back for the whole set, slow lowering.

**Where the sources disagree.**

- Elbow: Human Kinetics and Coratella use an (almost) straight elbow; ACE and UNMC use a slight, fixed bend. Chosen: slight fixed bend, elbow 155 to 180. A 90 degree bend is a different variant with less deltoid work.
- Top height: all sources stop at shoulder height (arm about 90 degrees). Some popular guides stop just below; none go above. Chosen: 80 to 100.
- Rotation: ACE adds a slight thumb-up turn at 60 to 70 degrees; Coratella found neutral best for medial deltoid. Chosen: neutral grip (palms down at the top), never thumbs down.
- Stance: ACE allows split stance; others hip-width. Chosen: hip-width, parallel feet.

![Lateral raise: man top, woman bottom](coach-review/lateral-raise.png)

### Alternating dumbbell curl (`dumbbell-curl`)

**Points the spec marks coach to check:** end elbow [25, 60]: derived from a 132 degree mean range starting at about 20 degrees flexion; end shoulder up to 30: allowed small forward elbow drift.

**Spec.**

- Start position: Standing tall, feet hip width, knees and hips straight (at least 170), trunk vertical, neutral spine, head level, eyes forward. A dumbbell in each hand, arms hanging by the sides, palms facing forward (supinated), wrists straight. Shoulder blades set down and back. In the alternating version the starting frame has both arms down.
- End position: Working arm: elbow fully flexed, dumbbell at shoulder height in front of the shoulder, palm facing the shoulder, wrist straight, upper arm still by the side (shoulder 0 to 30). Non-working arm still hanging straight by the side, palm forward. Trunk still vertical: no lean back, no hip drive. Shoulders not shrugged.

| Position | Joint | Spec | Man | Woman |
| --- | --- | --- | --- | --- |
| start | Knee | 170 to 180 | 178 | 178 |
| start | Hip | 170 to 180 | 179 | 179 |
| start | Trunk from vertical | -5 to 5 | -0 | -0 |
| start | Elbow | 160 to 180 | 172 | 166 |
| start | Upper arm to trunk | 0 to 15 | 10 | 14 |
| end | Knee | 170 to 180 | 178 | 178 |
| end | Hip | 170 to 180 | 179 | 179 |
| end | Trunk from vertical | -5 to 5 | -0 | -0 |
| end | Elbow | 25 to 70 | 172 / 46 | 166 / 50 |
| end | Upper arm to trunk | 0 to 30 | 10 / 13 | 14 / 16 |

Angles in degrees: knee, hip and elbow are inside angles (180 is straight); left / right where they differ. Measured on the stills shown.

**Sources.**

- [Bicep curl, ACE Exercise Library](https://www.acefitness.org/resources/everyone/exercise-library/70/bicep-curl/): palms up, wrists, elbows and shoulders in a line, elbows held beside the torso, chest still so only the arms move.
- [Seated biceps curl (dumbbell), ACE Exercise Library](https://www.acefitness.org/exerciselibrary/44/seated-dumbbell-bicep-curl): arms hang by the sides palms forward, shoulder blades down and back, no arching, no shrugging, elbows must not move forward in the standard version; a variation lets the elbows drift forward at the top.
- [Barbell bicep curl, NASM Exercise Library](https://www.nasm.org/resource-center/exercise-library/barbell-bicep-curl): feet hip width, core braced, shoulders back and down, elbows pinned at the sides, curl to the shoulders, faults are swinging, elbows drifting and partial range; primary muscle biceps brachii.
- [Oliveira et al. 2009, Effect of the shoulder position on the biceps brachii EMG in different dumbbell curls, J Sports Sci Med (PMC)](https://pmc.ncbi.nlm.nih.gov/articles/PMC3737788/): standing dumbbell curl with the arms alongside the body; start about 20 degrees of elbow flexion, mean range about 132 degrees, so the top is about 150 degrees of flexion (inside angle about 30).

ExRx (exrx.net) refused automated access (HTTP 403), so it is not cited.

**Where the sources disagree.**

- Elbow travel at the top: ACE's standard version and NASM keep the elbows pinned; ACE's variation lets them come forward a little. Standard chosen: elbows stay at the sides, a small forward drift (upper arm up to about 20 to 30 degrees from the trunk) is tolerated at the very top.
- Bottom: NASM stops just short of full extension; ACE and the study start from the arm hanging (about 160 to 180 inside angle). Range covers both.
- Stance: NASM hip width; others do not specify. Hip width chosen.

![Alternating dumbbell curl: man top, woman bottom](coach-review/dumbbell-curl.png)

### Barbell bench press (`bench-press`)

**Points the spec marks coach to check:** shoulder angle ranges (derived from a 45 to 70 degree elbow tuck and vertical arms at lockout); trunk range allowing a small natural arch; knee and hip angles with feet on the floor are not ruled; any comfortable position with feet flat and buttocks on the bench.

**Spec.**

- Start position: Lying face up on a flat bench, head, upper back and buttocks on the pad, feet flat on the floor slightly wider than the hips. Shoulder blades pulled back and down. Overhand grip, hands about 1.5 to 2 times shoulder width (forearms vertical at the bottom), thumbs round the bar, wrists straight. Bar held at arm's length directly above the shoulders. Arms vertical, elbows straight. Neutral head, eyes up at the ceiling.
- End position: Bar touching the lower chest (just above the sternum tip). Forearms vertical from the side and front, elbows about 90 degrees, upper arms 45 to 70 degrees out from the torso (an arrow shape from above, not a T). Shoulder blades still pinned, buttocks and head on the bench, feet planted. Bar path is a slight curve: down and slightly towards the feet, back up and slightly towards the face.

| Position | Joint | Spec | Man | Woman |
| --- | --- | --- | --- | --- |
| start | Trunk from vertical | -95 to -80 | -94 | -96 |
| start | Elbow | 165 to 180 | 175 | 175 |
| start | Upper arm to trunk | 75 to 100 | 88 | 87 |
| end | Trunk from vertical | -95 to -80 | -94 | -96 |
| end | Elbow | 70 to 105 | 73 | 72 |
| end | Upper arm to trunk | 40 to 75 | 56 | 60 |

Angles in degrees: knee, hip and elbow are inside angles (180 is straight); left / right where they differ. Measured on the stills shown.

**Sources.**

- [Chest Press, ACE Exercise Library](https://acefitness.org/resources/everyone/exercise-library/5/chest-press): barbell on a flat bench, grip slightly wider than shoulder width, feet pressed into the floor and hips on the bench, lower until the elbows are just below the bench, press straight up.
- [Barbell Bench Press, NASM Exercise Library](https://www.nasm.org/resource-center/exercise-library/barbell-bench-press): back on the pad, feet planted slightly wider than shoulders, grip a little wider than shoulders, shoulder blades pulled back, neutral spine, avoid elbows too wide or too tucked; primary muscles pectoralis major and triceps, anterior deltoid secondary.
- [Bench press elbow pain: how trainers should assess and adjust, NASM](https://www.nasm.org/resource-center/blog/recovery/bench-press-elbow-pain-how-trainers-should-assess-and-adjust): forearms roughly vertical at the bottom, wrists straight, elbows tucked about 45 to 70 degrees from the torso, bar touches the lower chest and travels back towards the shoulders; elbows flared to 90 degrees listed as an error.
- [Lockie et al. 2017, Close-grip vs traditional bench press, Sports (Basel), PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC5968970): traditional grip 165 to 200% of biacromial width (mean 175%), elbows about 90 degrees when the bar reaches the chest, bar touches just above the xiphoid process, head, shoulders and buttocks stay on the bench, feet flat, lockout with full elbow extension; grips of 200% or more and 90 degree shoulder abduction described as at risk.

**Where the sources disagree.**

- Lockout: Lockie (competition standard) and ACE press to full extension; NASM says do not lock the elbows. Chosen: elbows straight or nearly straight (165 to 180).
- Touch point: NASM and Lockie use the lower chest, just above the xiphoid; ACE only says "toward your chest". Chosen: lower chest, around the nipple line to just above the sternum tip.
- Elbow flare: NASM gives 45 to 70 degrees from the torso; ACE says let the elbows bend out to the sides. Chosen: 45 to 70 degrees, never 90.
- Back arch: no core source gives a number. A small natural arch with buttocks on the bench is shown; no powerlifting arch.

![Barbell bench press: man top, woman bottom](coach-review/bench-press.png)

### Back squat (`back-squat`)

**Points the spec marks coach to check:** end trunk 25 to 50 (derived from trunk parallel to shin, high bar); end hip 40 to 80 (derived, not measured); end ankle 25 to 45; end load_fwd_cm tolerance of 8.

**Spec.**

- Start position: - Standing tall with the bar racked on the upper back: knees and hips fully extended (170 to 180), trunk vertical, neutral spine, chest up, shoulder blades squeezed. - Bar directly over the midfoot. - Feet about shoulder width, toes slightly out, weight over the whole foot (heel, big toe, little toe). - Hands wider than shoulders, wrists straight, elbows pointing down and slightly back. - Head in line with the spine, gaze straight ahead.
- End position: - Bottom of a parallel squat: tops of the thighs parallel to the floor or hip crease just below the top of the knee. - Knee inside angle about 45 to 75 (Cotter: about 56 at parallel, about 40 for a deep squat). - Trunk leaning forward about 25 to 50 degrees, roughly parallel to the shin (Myer). Coach to check. - Shin forward about 25 to 45 degrees, heels flat, knees tracking over the 2nd and 3rd toes. - Hip inside angle about 40 to 80. Coach to check (derived from thigh horizontal plus trunk lean, not measured in a source). - Bar stays over the midfoot; spine neutral (no tuck of the pelvis, no rounding).

| Position | Joint | Spec | Man | Woman |
| --- | --- | --- | --- | --- |
| start | Knee | 170 to 180 | 178 | 178 |
| start | Hip | 170 to 180 | 175 | 176 |
| start | Trunk from vertical | -5 to 5 | 4 | 4 |
| start | Load over midfoot (cm) | -5 to 5 | 0 | 0 |
| end | Knee | 45 to 75 | 57 | 57 |
| end | Hip | 40 to 80 | 55 | 54 |
| end | Trunk from vertical | 25 to 50 | 33 | 33 |
| end | Shin from vertical | 25 to 45 | 31 | 31 |
| end | Load over midfoot (cm) | -8 to 8 | 0 | 0 |

Angles in degrees: knee, hip and elbow are inside angles (180 is straight); left / right where they differ. Measured on the stills shown.

**Sources.**

- [Back Squat, ACE Exercise Library](https://www.acefitness.org/resources/everyone/exercise-library/11/back-squat/): bar behind the neck across the top of the back, grip wider than shoulders, feet slightly wider than shoulder width, chest up and back straight, squat until the hips are below the knees, drive up through the feet.
- [Biomechanics of the Squat, NASM](https://www.nasm.org/resource-center/blog/training/biomechanics-of-the-squat): feet about shoulder width, toes straight or slightly out, tripod foot, depth is the lowest point with a neutral spine; faults are knee valgus, heels lifting, excessive forward lean and butt wink. High bar on the shoulders, low bar on the middle trapezius, grip wider than shoulders.
- [The NASM Guide to Squats and Deadlifts, NASM (PDF)](https://trainer.nasm.org/hubfs/NASM_Free%20Guide_Squats%20and%20Deadlifts.pdf): ankles and hips flex at about the same rate, neutral spine, knees track over the 2nd and 3rd toes, parallel or below (hip lower than knee) for more glute and hamstring work.
- [The back squat: a proposed assessment of functional deficits and technical factors (Myer et al. 2014), PMC4262933](https://pmc.ncbi.nlm.nih.gov/articles/PMC4262933): depth criterion is tops of the thighs at least parallel to the floor; trunk parallel to the tibias with a slightly lordotic lumbar spine; feet flat.
- [Knee joint kinetics in relation to commonly prescribed squat loads and depths (Cotter et al. 2013), PMC4064719](https://pmc.ncbi.nlm.nih.gov/articles/PMC4064719): measured knee flexion at parallel (inguinal crease just below the top of the patella) about 121 to 126 degrees (inside angle about 54 to 59), below parallel about 140 degrees (inside about 40), above parallel about 94 to 105 degrees.
- [Squat Technique, Human Kinetics blog](https://us.humankinetics.com/blogs/strength-conditioning-fitness/squat-technique): bar on top of the trapezius across the rear deltoids, hands slightly wider than shoulders, feet between hip and shoulder width with toes slightly out, heels flat, knees in line with feet, neutral spine, head in line with the spine with gaze straight ahead.
- ExRx (exrx.net) was tried and refused automated access (HTTP 403), so it is not cited.

**Where the sources disagree.**

- Stance: hip to shoulder width (Human Kinetics), shoulder width (NASM), slightly wider than shoulder width (ACE). Chosen: about shoulder width, toes turned out 10 to 30 degrees.
- Depth: ACE says hips below knees, Myer says thighs at least parallel, NASM says as deep as a neutral spine allows. Chosen: thighs parallel or slightly below (the common coaching standard), which matches the Cotter "parallel" definition.
- Bar position: high bar (on the upper trapezius) or low bar (across the rear deltoids). Chosen: high bar, the more common general fitness version. High bar gives a more upright trunk; low bar leans further.
- Trunk angle at the bottom: no source gives a degree figure. Myer's rule (trunk parallel to the shin) is used to derive the trunk range from the shin range.

![Back squat: man top, woman bottom](coach-review/back-squat.png)

### Dumbbell Romanian deadlift (`dumbbell-rdl`)

**Points the spec marks coach to check:** end trunk 50 to 85; end hip 60 to 110; start knee lower bound 160 (soft knees); load_fwd_cm ranges.

**Spec.**

- Start position: - Standing tall, feet hip-width, toes forward. Knees soft (about 0 to 15 degrees of flexion), hips fully extended, trunk vertical. - Dumbbells hang at arm's length touching the front of the thighs, over the midfoot. Shoulders set back and down, chest lifted. - Spine neutral. Head neutral, eyes forward or slightly down.
- End position: - Hips pushed back, trunk tipped forward about 50 to 80 degrees from vertical with a flat back. - Knee bend barely changes from the start (inside angle about 145 to 170). Shins stay near vertical: the knees do not travel forward. - Dumbbells slide down the thighs to knee height or mid-shin, staying close to the legs and roughly over the midfoot. - Arms hang straight down. Spine neutral, chin tucked, eyes to the floor a little ahead of the feet.

| Position | Joint | Spec | Man | Woman |
| --- | --- | --- | --- | --- |
| start | Knee | 160 to 180 | 170 | 170 |
| start | Hip | 170 to 180 | 171 | 171 |
| start | Trunk from vertical | -5 to 5 | 2 | 2 |
| start | Load over midfoot (cm) | -5 to 10 | -1 | -0 |
| end | Knee | 145 to 172 | 160 | 160 |
| end | Hip | 60 to 115 | 87 | 85 |
| end | Trunk from vertical | 50 to 85 | 76 | 78 |
| end | Shin from vertical | -5 to 15 | 3 | 3 |
| end | Load over midfoot (cm) | -5 to 10 | 9 | 9 |

Angles in degrees: knee, hip and elbow are inside angles (180 is straight); left / right where they differ. Measured on the stills shown.

**Sources.**

- [ACE Technique Series: Romanian Deadlift, American Council on Exercise](https://www.acefitness.org/education-and-resources/professional/prosource/january-2016/5767/ace-technique-series-romanian-deadlift): hip-width feet, slight constant knee bend, load slides down the thighs, depth to knee or mid-shin, chin tucked and eyes to the floor, faults (rounding, squatting, load drifting, looking in a mirror), dumbbells allowed.
- [Dumbbell Romanian Deadlift, NASM Exercise Library](https://www.nasm.org/resource-center/exercise-library/dumbbell-romanian-deadlift): hip-width stance, neutral grip with dumbbells at the sides or front of thighs, slight knee bend throughout, lower to about mid-shin, stop just short of full hip extension at the top, primary hamstrings and glutes.
- [Lee et al. 2018, An electromyographic and kinetic comparison of conventional and Romanian deadlifts, J Exerc Sci Fit (PMC6323186)](https://pmc.ncbi.nlm.nih.gov/articles/PMC6323186): RDL cued at about 15 degrees knee flexion but lifters actually used 34 +/- 13 degrees; hip flexion 80 +/- 16 degrees, ankle near 90 (shin close to vertical); stance 100% of pelvic width; bar kept in contact with the legs.

**Where the sources disagree.**

- Top position: NASM stops just short of full hip extension to keep tension; ACE returns to standing with a slight knee bend. Both keep the knees soft. Chosen: stand tall at the hips (hip 170 to 180) with knees soft but nearly straight (160 to 180). The house rule of knee at least 170 is loosened to 160 because every source keeps a slight bend.
- Depth: ACE says knee height to mid-shin, NASM mid-shin, Lee et al. went towards the floor. Chosen: dumbbells at knee to mid-shin with a neutral spine.
- Grip: NASM uses neutral (palms facing in, dumbbells at the sides); ACE barbell-derived version is pronated in front of the thighs. Chosen: dumbbells in front of the thighs, palms facing the body, which keeps the load over the midfoot.
- Knee bend through the lift (corrected 19 December 2026): the clip check wanted 10 to 35 degrees of knee flexion in every frame, but no source gives a 10 degree floor. ACE and NASM say only "slight knee bend"; Lee et al. 2018 (PMC6323186) cue about 15 degrees and measured up to 34 at depth; this spec's start is about 0 to 15. The check is now 0 to 35, and the standing rule (at most 10 at the top) is unchanged.

![Dumbbell Romanian deadlift: man top, woman bottom](coach-review/dumbbell-rdl.png)

### Romanian deadlift (`romanian-deadlift`)

**Points the spec marks coach to check:** end trunk 55 to 85; end hip 70 to 115; end ankle 0 to 12; start knee lower bound 165 (soft knees).

**Spec.**

- Start position: Standing tall, feet hip width, toes forward. Bar held at arm's length against the front of the thighs, double overhand grip about shoulder width, arms straight and vertical. Knees soft (about 0 to 15 degrees of flexion), hips fully extended, trunk vertical, neutral spine, shoulder blades set down and back, chin slightly tucked, eyes forward and slightly down. Bar over the midfoot.
- End position: Hips pushed back with the knee angle almost unchanged (inside angle about 145 to 170), shins near vertical. Trunk inclined about 55 to 85 degrees from vertical with a flat, neutral spine from pelvis to head; chin tucked, gaze to the floor a little ahead of the feet. Arms straight and vertical, bar touching or within a few centimetres of the legs, between just below the knee and mid-shin, still over the midfoot. Weight across the whole foot, slightly towards the heels.

| Position | Joint | Spec | Man | Woman |
| --- | --- | --- | --- | --- |
| start | Knee | 165 to 180 | 176 | 176 |
| start | Hip | 170 to 180 | 172 | 174 |
| start | Trunk from vertical | -5 to 5 | -0 | -0 |
| start | Load over midfoot (cm) | -5 to 5 | 6 | 4 |
| end | Knee | 145 to 170 | 158 | 158 |
| end | Hip | 70 to 115 | 84 | 86 |
| end | Trunk from vertical | 55 to 85 | 74 | 74 |
| end | Shin from vertical | 0 to 12 | 0 | 2 |
| end | Load over midfoot (cm) | -5 to 8 | 1 | 2 |

Angles in degrees: knee, hip and elbow are inside angles (180 is straight); left / right where they differ. Measured on the stills shown.

**Sources.**

- [ACE Exercise Library: Romanian Deadlift, ACE](https://www.acefitness.org/resources/everyone/exercise-library/317/romanian-deadlift/): bar on the front of the thighs, slight knee bend, back straight, push hips back, lower until tension in the back of the legs, bar very close to the body.
- [ACE Technique Series: Romanian Deadlift, ACE ProSource](https://www.acefitness.org/continuing-education/prosource/january-2016/5767/ace-technique-series-romanian-deadlift/): feet hip width, pronated grip about shoulder width, slight constant knee bend, bar slides down the thighs, depth to knee height or mid-shin if flexibility allows, chin tucked, gaze to the floor, faults (rounding, squatting the knees forward, bar drifting away).
- [Romanian Deadlift (Barbell), NASM Exercise Library](https://www.nasm.org/resource-center/exercise-library/romanian-deadlift-barbell): feet about hip width, grip slightly wider than shoulders, knees slightly bent and fixed, neutral spine, lower to about mid-shin, stop before the spine changes; primary muscles hamstrings and glutes.
- [Lee et al., An electromyographic and kinetic comparison of conventional and Romanian deadlifts, J Exerc Sci Fit 2018, PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC6323186): RDL defined with about 15 degrees of knee flexion, bar in close contact with the legs, stance 100% pelvic width, double overhand grip; measured knee flexion about 34 degrees and hip flexion about 80 degrees when subjects were asked to touch the floor; RDL had lower rectus femoris activity than the conventional deadlift, biceps femoris similar.
- NSCA Kinetic Select RDL page and the NSCA Coach RDL article were found but refused automated access (HTTP 403 and unreadable PDF), so they are not cited for any number.

**Where the sources disagree.**

- Grip: ACE says about shoulder width, NASM slightly wider than shoulder width. Chosen: just outside the thighs, about shoulder width, double overhand.
- Depth: ACE says knee height, or mid-shin with flexibility; NASM mid-shin; Lee et al. asked for the floor and got more knee bend (about 34 degrees flexion versus the 15 degree target). Chosen: bar just below the knee to mid-shin, depth limited by a neutral spine.
- Top position: NASM says stop just short of full lockout; ACE and the house rule stand tall. Chosen: tall stance with knees soft but nearly straight (knee 165 to 180).
- Knee bend through the lift (corrected 19 December 2026): the clip check wanted 10 to 35 degrees of knee flexion in every frame, but no source gives a 10 degree floor. ACE and NASM say only "slight knee bend"; Lee et al. 2018 (PMC6323186) cue about 15 degrees and measured up to 34 at depth; this spec's start is about 0 to 15. The check is now 0 to 35, and the standing rule (at most 10 at the top) is unchanged.

![Romanian deadlift: man top, woman bottom](coach-review/romanian-deadlift.png)

### Barbell hip thrust (`hip-thrust`)

**Points the spec marks coach to check:** start trunk [-70, -45]: derived from a 30 to 40 cm bench and torso length, not measured in a source; start knee [60, 85] and hip [85, 120]: derived from Brazil et al. ranges of motion.

**Spec.**

- Start position: Bottom of the rep, bar about to leave the floor. Upper back (just below the shoulder blades) across the long edge of a bench about 30 to 40 cm high. Bar padded and sitting in the hip crease. Feet flat, hip to shoulder width, toes forward or slightly out. Hips low, buttocks a few cm above the floor. Torso slopes down from the bench to the hips (about 45 to 70 degrees back from vertical, coach to check: derived from bench height and torso length, not measured in a source). Knee more bent than at the top (about 60 to 85 degrees inside angle, from Brazil et al. 108 degree knee flexion at peak moment and about 20 degrees of knee extension through the lift). Hip about 85 to 120 degrees. Spine neutral, neck in line. Hands holding the bar either side of the hips.
- End position: Lockout. Hips fully extended (hip about 175 to 180 degrees), torso parallel to the floor, so trunk about -90 (lying-on-back direction). Knees at about 90 degrees with shins vertical (ankle about 0). Ribs down: the extension comes from the hips, not the lower back. Knees over the toes, not caved in. Head in line, chin slightly tucked. Bar directly over the hips.

| Position | Joint | Spec | Man | Woman |
| --- | --- | --- | --- | --- |
| start | Knee | 60 to 95 | 62 | 68 |
| start | Hip | 85 to 120 | 88 | 88 |
| start | Trunk from vertical | -70 to -45 | -48 | -48 |
| end | Knee | 80 to 100 | 87 | 89 |
| end | Hip | 170 to 180 | 178 | 178 |
| end | Trunk from vertical | -100 to -80 | -92 | -90 |
| end | Shin from vertical | -10 to 10 | -1 | -1 |

Angles in degrees: knee, hip and elbow are inside angles (180 is straight); left / right where they differ. Measured on the stills shown.

**Sources.**

- [Barbell Hip Thrust, Contreras, Cronin and Schoenfeld, NSCA Strength and Conditioning Journal 33(5) 2011, hosted copy](https://www.lookgreatnaked.com/articles/barbell_hip_thrust.pdf): the NSCA Exercise Technique column. Upper back across a padded bench slightly below the low-bar squat position, bar padded and placed at the hip crease, feet about shoulder width at a distance that gives a 90 degree knee with a vertical shin at the top, spine and pelvis neutral (slight arch fine, no excessive lumbar hyperextension), knees track over toes, head and neck stay in line with the spine, hips rise until the torso is parallel with the ground (optionally a little higher into hyperextension), 1-count hold, bar lightly returns to the floor. Muscles: gluteus maximus, hamstrings, adductor magnus, erector spinae, quadriceps.
- [A comprehensive biomechanical analysis of the barbell hip thrust, Brazil et al., PLoS ONE 2021 (PMC full text)](https://pmc.ncbi.nlm.nih.gov/articles/PMC8006986/): 19 trained men at 70% 1RM. Hip extensor range 75 plus or minus 19 degrees, knee extension only 21 plus or minus 7 degrees, knee flexion about 108 degrees at peak hip moment (near the bottom), pelvic-trunk near neutral. Hip extensor demand far exceeds knee and pelvic-trunk demand; ankle negligible.
- [Understanding the barbell hip thrust, ACE (American Council on Exercise)](https://www.acefitness.org/continuing-education/certified/november-2019/7403/understanding-the-barbell-hip-thrust/): shoulders on a bench, knees bent, feet flat, bar across the top of the hips on a pad, move to full hip extension. Targets the gluteal complex.
- [Barbell glute hip thrust, Human Kinetics excerpt (Contreras)](https://us.humankinetics.com/blogs/excerpt/barbell-glute-hip-thrust): mid back on a 30 to 40 cm bench, feet about hip width, knees about 90 degrees, hips driven up until parallel to the floor, chin tucked, lower until the backside is 2.5 to 5 cm above the floor; do not cut the last 10 to 15% of range for load.

**Where the sources disagree.**

- Foot width: shoulder width (NSCA column) versus hip width (Human Kinetics excerpt). Both are normal; the image should show roughly hip to shoulder width.
- Head: NSCA says the head tracks in line with the spine; the later Contreras excerpt says tuck the chin. Chosen: neutral neck, slight chin tuck, eyes forward towards the knees at the top (not looking at the ceiling).
- Top position: torso parallel to the floor with hips at neutral (NSCA, HK) versus a little extra hip hyperextension (NSCA allows about 10 degrees). Chosen: hips at neutral, which is the standard.

![Barbell hip thrust: man top, woman bottom](coach-review/hip-thrust.png)

### Standing calf raise (`calf-raise`)

**Points the spec marks coach to check:** shin angle stays near vertical, so heel height is the real check: about 20 to 30 deg dorsiflexion (heel below toes) at the start and 25 to 35 deg plantarflexion at the end, from the PMC goniometer data; shin angle ranges are geometry, not sourced numbers.

**Spec.**

- Start position: - Standing on the machine's step with the balls of the feet on the edge, feet hip-width and parallel, shoulder pads on top of the shoulders, hands on the handles. - Body tall: knee and hip at least 170, trunk within 5 of vertical, neutral spine, head neutral, eyes forward. - Heels lowered below the step into a full stretch: foot about 20 to 30 degrees of dorsiflexion past neutral. Because the knee stays straight and the body stays upright, the shin stays near vertical (shin angle about -5 to 10); the movement is the foot pivoting, so the checker should read heel height, not shin angle.
- End position: - Same straight body: knee and hip at least 170, trunk within 5 of vertical. - Up on the balls of the feet in full plantarflexion, about 25 to 35 degrees past neutral; heels well above the step. Ankles do not roll out; weight through the big and second toes. - The whole body rises in one piece (the shoulder pad and load move straight up).

| Position | Joint | Spec | Man | Woman |
| --- | --- | --- | --- | --- |
| start | Knee | 170 to 180 | 176 | 176 |
| start | Hip | 170 to 180 | 178 | 178 |
| start | Trunk from vertical | -5 to 5 | -0 | -0 |
| start | Shin from vertical | -5 to 10 | 2 | 2 |
| end | Knee | 170 to 180 | 176 | 176 |
| end | Hip | 170 to 180 | 178 | 178 |
| end | Trunk from vertical | -5 to 5 | -0 | -0 |
| end | Shin from vertical | -10 to 5 | 2 | 2 |

Angles in degrees: knee, hip and elbow are inside angles (180 is straight); left / right where they differ. Measured on the stills shown.

**Sources.**

- [Calf Raise, ACE Exercise Library (weight machine)](https://acefitness.org/resources/everyone/exercise-library/294/calf-raise): ball of the foot on the platform, legs kept straight throughout, press through the toes as far as possible, return slowly; target calves.
- [Standing calf raise, ACE Exercise Library (bodyweight version; ACE serves it at this URL despite the slug)](https://www.acefitness.org/resources/everyone/exercise-library/73/glute-bridge): feet hip-width and facing forward, knees extended, feet not rotating, brief hold at the top, slow lowering; names the gastrocnemius.
- [Leg Press Calf Raise, NASM Exercise Library](https://www.nasm.org/resource-center/exercise-library/leg-press-calf-raise): forefeet on the platform with heels hanging off, feet about hip-width, knees not bending, full plantarflexion at the top, full dorsiflexion lowering for stretch, avoid partial reps; gastrocnemius primary, soleus assists.
- [Past-failure partials vs initial partials for calf hypertrophy, Larsen et al. 2025 (PMC full text)](https://pmc.ncbi.nlm.nih.gov/articles/PMC12375417/): standing straight-leg calf raise in a Smith machine on a step, knee extended; goniometer-measured full range about 31 degrees dorsiflexion to about 34 degrees plantarflexion (0 = foot at 90 degrees to the tibia); pause in the stretched position.

**Where the sources disagree.**

- Bottom: NASM's steps stop just short of full heel drop, its FAQ and the PMC study use full dorsiflexion with a pause. Chosen: full stretch, heels clearly below the platform (about 20 to 30 degrees dorsiflexion).
- Knees: all say straight; none allow a bend. Chosen: knee 170 to 180 (soft, not hyperextended).
- Foot angle: ACE offers toes in or out as variations; standard is feet parallel, hip-width.

![Standing calf raise: man top, woman bottom](coach-review/calf-raise.png)

### Incline dumbbell press (`incline-dumbbell-press`)

**Points the spec marks coach to check:** shoulder [110, 140] at the top: derived from vertical arms on a 30 to 45 degree bench; shoulder [40, 80] at the bottom: derived from 45 degree elbow flare; end elbow [65, 105]: from forearms vertical, not measured in a study.

**Spec.**

- Start position: Lying back on a 30 to 45 degree incline bench: head, upper back and buttocks on the pad, feet flat on the floor a little wider than the hips. Shoulder blades pulled down and back, natural low back curve (not a big arch), head on the pad. Dumbbells pressed up with straight arms (elbow 160 to 180), above the upper chest or eyes, arms vertical, pronated grip (palms toward the feet), wrists straight, dumbbells close together but not clashing.
- End position: Bottom of the press: dumbbells lowered to the sides of the upper chest, about level with it, forearms close to vertical with the elbows under the wrists, elbows about 45 degrees out from the torso and a little below bench level. Elbow about 70 to 100. Body contact unchanged.

| Position | Joint | Spec | Man | Woman |
| --- | --- | --- | --- | --- |
| start | Trunk from vertical | -62 to -42 | -43 | -44 |
| start | Elbow | 160 to 180 | 178 | 177 |
| start | Upper arm to trunk | 110 to 145 | 139 | 139 |
| end | Trunk from vertical | -62 to -42 | -43 | -44 |
| end | Elbow | 60 to 105 | 66 | 66 |
| end | Upper arm to trunk | 40 to 80 | 55 | 55 |

Angles in degrees: knee, hip and elbow are inside angles (180 is straight); left / right where they differ. Measured on the stills shown.

**Sources.**

- [Incline chest press, ACE Exercise Library](https://www.acefitness.org/resources/everyone/exercise-library/25/incline-chest-press/): bench 45 to 60 degrees, closed pronated grip, shoulder blades down and back, press to full elbow extension with the dumbbells over the eyes or slightly higher, lower to the upper chest slightly wide toward the armpits, elbows under the wrists, head, shoulders, buttocks and feet stay in contact.
- [Two-arm incline dumbbell chest press, NASM Exercise Library](https://www.nasm.org/resource-center/exercise-library/two-arm-incline-dumbbell-chest-press): bench 45 degrees (steeper shifts work to the front deltoid), feet flat slightly wider than shoulder width, elbows about 45 degrees from the torso, lower to chest level, press up and slightly forward without locking the elbows; faults are bench too steep, elbows flared or tucked, bouncing, arching, locking out.
- [Rodriguez-Ridao et al. 2020, Effect of five bench inclinations on the EMG of the pectoralis major, anterior deltoid and triceps, IJERPH (PMC)](https://pmc.ncbi.nlm.nih.gov/articles/PMC7579505): upper pectoralis peaks at 30 degrees incline; anterior deltoid dominates at 45 and 60 degrees; shoulders abducted about 45 degrees in the lowering; elbows extended at the top without hyperextension.

ExRx refused automated access (HTTP 403), so it is not cited.

**Where the sources disagree.**

- Bench angle: ACE 45 to 60, NASM 45 (and warns against steeper), the EMG study finds 30 best for the upper chest. Chosen: 30 to 45 degrees, drawn at about 35 to 40. This gives trunk -45 to -60 from vertical.
- Top lockout: ACE full extension, NASM just short of lockout. Range 160 to 180 covers both.
- Elbow flare: ACE allows elbows close or flared; NASM and the study use about 45 degrees from the torso. Chosen: about 45 degrees.

![Incline dumbbell press: man top, woman bottom](coach-review/incline-dumbbell-press.png)

### Kneeling cable crunch (`cable-crunch`)

**Points the spec marks coach to check:** all angle ranges (no sourced numbers); how much hip drift back is acceptable; shoulder angle not ruled: hands beside the head with elbows down and forward.

**Spec.**

- Start position: Kneeling on both knees (pad under them), knees about hip width, shins flat on the floor behind. Thighs near vertical, hips over or slightly behind the knees. Rope held with the hands beside the head, elbows bent and pointing down in front of the body. Trunk upright to slightly forward, spine neutral with a little tension on the cable. Head in line with the trunk.
- End position: Spine rounded (flexed): rib cage pulled down towards the pelvis, elbows travel down towards the mid-thighs. Hands stay fixed beside the head, arm angles unchanged. Hips move little: the trunk tilts forward mainly by spinal flexion. Head follows the curve, chin slightly tucked, eyes towards the floor.

| Position | Joint | Spec | Man | Woman |
| --- | --- | --- | --- | --- |
| start | Knee | 75 to 110 | 95 | 94 |
| start | Hip | 145 to 180 | 172 | 172 |
| start | Trunk from vertical | 0 to 30 | 8 | 8 |
| start | Elbow | 45 to 100 | 78 | 82 |
| end | Knee | 75 to 110 | 95 | 94 |
| end | Hip | 95 to 140 | 122 | 122 |
| end | Trunk from vertical | 45 to 85 | 58 | 58 |
| end | Elbow | 45 to 100 | 77 | 86 |

Angles in degrees: knee, hip and elbow are inside angles (180 is straight); left / right where they differ. Measured on the stills shown.

**Sources.**

- [Cable Crunch, StrengthLog](https://www.strengthlog.com/cable-crunch/): rope on the high pulley, kneel a few feet away facing the stack, hold the rope ends either side of the head throughout, bend the upper body forward by contracting the abs; primary abs, secondary obliques.
- [Standing Crunch (cable), ACE Exercise Library](https://www.acefitness.org/resources/everyone/exercise-library/331/standing-crunch): high pulley, rope ends beside the ears, elbows tucked in front of the body, draw the navel in and roll the rib cage down against the pull of the cable, return slowly. Used for the spinal flexion cue and hand position (standing variant of the same movement).
- [Cable Crunch, BarBend](https://barbend.com/cable-crunch/): kneel hip to shoulder width, rope held as at the top of a hammer curl, exhale and curl the spine as far as possible towards the floor, keep the hips stable; faults: too heavy (arms, traps, back take over) and momentum; primary rectus abdominis.

Note: no ACE, NASM, NSCA or peer-reviewed page for the kneeling version was found, and ExRx refused automated access. This file rests on two coaching sources and an ACE standing variant.

**Where the sources disagree.**

- Facing the stack or away: BarBend allows either; StrengthLog and most coaching cues face the stack. Chosen: facing the stack, rope over the head.
- Rope position: beside the head (StrengthLog, ACE) or across the upper back like a hammer curl (BarBend). Chosen: hands beside the head or ears, elbows pointing down and forward.
- Hip movement: BarBend says keep the hips stable; some coaches let the hips drift back a little. Chosen: hips stay roughly over the knees, movement comes from rounding the spine.

![Kneeling cable crunch: man top, woman bottom](coach-review/cable-crunch.png)

### Overhead cable tricep extension (`overhead-cable-ext`)

**Points the spec marks coach to check:** trunk lean 0 to 20 (cable version, single source); start elbow lower limit 60; hip 155 to 180 with the slight hinge; shoulder 150 to 180.

**Spec.**

- Start position: - Standing facing away from the cable, staggered stance, knees soft, slight forward lean of the trunk with a neutral spine and braced core. - Rope held behind the head, upper arms beside the ears and close to vertical (shoulder about 150 to 180 in the house convention), elbows pointing forward and up, about shoulder width apart. - Elbow inside angle about 60 to 100 (about 90 is the sourced figure). - Head in line with the spine, gaze forward.
- End position: - Elbows extended to about 165 to 180, not forcefully locked. - Upper arms unchanged: still beside the ears. - Trunk, legs and head unchanged.

| Position | Joint | Spec | Man | Woman |
| --- | --- | --- | --- | --- |
| start | Knee | 160 to 180 | 178 | 178 |
| start | Hip | 155 to 180 | 178 | 177 |
| start | Trunk from vertical | 0 to 20 | 3 | 3 |
| start | Elbow | 50 to 100 | 65 | 65 |
| start | Upper arm to trunk | 150 to 180 | 162 | 165 |
| end | Knee | 160 to 180 | 178 | 178 |
| end | Hip | 155 to 180 | 178 | 177 |
| end | Trunk from vertical | 0 to 20 | 3 | 3 |
| end | Elbow | 165 to 180 | 172 | 172 |
| end | Upper arm to trunk | 150 to 180 | 162 | 165 |

Angles in degrees: knee, hip and elbow are inside angles (180 is straight); left / right where they differ. Measured on the stills shown.

**Sources.**

- [Triceps Extension, ACE Exercise Library](https://www.acefitness.org/exercise-library-details/2/74/): dumbbell overhead version. Split stance, core braced, shoulders down and back, head in line with the spine; upper arms vertical and still, elbows pointing forward and about shoulder width apart; lower until the elbows reach about 90 degrees or the upper arms start to drift; extend without locking.
- [Strengthen the triceps (excerpt from Fitness: Steps to Success), Human Kinetics](https://us.humankinetics.com/blogs/excerpt/strengthen-the-triceps): overhead extension with elbows close to the ears pointing up; lower until the upper arms are perpendicular to the floor (forearms about horizontal); common error is arching the back and tipping the hips forward; stagger the feet if the back arches.
- [Overhead Cable Triceps Extension (lower position), StrengthLog](https://www.strengthlog.com/overhead-cable-triceps-extension/): rope on the low pulley, face away from the machine, feet shoulder width or staggered, slight forward hinge at the hips, back straight, upper arms beside the ears; elbows keep the same distance apart; extend fully without locking; only the elbow moves.
- [Maeo et al. 2023, Eur J Sport Sci 23(7):1240-1250 (abstract via Europe PMC, PMID 35819335)](https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=EXT_ID:35819335%20AND%20SRC:MED&resultType=core&format=json): overhead cable elbow extension trained from 90 degrees of elbow flexion to full extension gave more triceps growth than a neutral-arm pushdown, as the long head is stretched with the arm overhead.

**Where the sources disagree.**

- Trunk: ACE and Human Kinetics keep the trunk upright; StrengthLog (cable from a low or high pulley, facing away) uses a slight forward hinge so the cable clears the head. Chosen: slight forward lean of 0 to 20 degrees, staggered stance.
- Stance: feet together, shoulder width or staggered. Chosen: staggered split stance (ACE, and the Human Kinetics fix for back arching).
- Depth: ACE and the Maeo protocol stop at about 90 degrees elbow flexion; StrengthLog and many coaches let the rope go further behind the head. Chosen: about 90 degrees, allowing a little deeper. Coach to check the lower limit.
- Start: for the cable version facing away from the pulley the set starts with the elbows bent (rope behind the head) and the work is the press up. The ACE dumbbell version starts extended. Here start = bent (stretched), end = extended.

![Overhead cable tricep extension: man top, woman bottom](coach-review/overhead-cable-ext.png)

### Neutral-grip pull-up (`neutral-grip-pull-up`)

**Points the spec marks coach to check:** end elbow 35 to 80; end shoulder 10 to 50; knee lower bound 120 (bent legs allowed).

**Spec.**

- Start position: - Dead hang from parallel handles about shoulder-width, palms facing each other, thumbs wrapped. - Elbows straight, arms overhead (shoulder about 160 to 180). Shoulders slightly set (not shrugged into the ears). - Body vertical, legs straight or lightly crossed, feet off the floor. Spine neutral, head neutral.
- End position: - Chin just above the handles. Elbows fully bent and pulled down in front of and beside the ribs (elbow inside angle about 35 to 80). - Upper arms close to the trunk (shoulder about 10 to 50). - Chest up, slight lean back allowed, no swing. Spine neutral, head neutral.

| Position | Joint | Spec | Man | Woman |
| --- | --- | --- | --- | --- |
| start | Knee | 120 to 180 | 171 | 171 |
| start | Hip | 160 to 180 | 169 | 168 |
| start | Trunk from vertical | -10 to 5 | -1 | 0 |
| start | Elbow | 165 to 180 | 178 | 178 |
| start | Upper arm to trunk | 160 to 180 | 170 | 170 |
| end | Knee | 120 to 180 | 167 | 167 |
| end | Hip | 150 to 180 | 164 | 162 |
| end | Trunk from vertical | -20 to 5 | -9 | -7 |
| end | Elbow | 25 to 85 | 33 | 38 |
| end | Upper arm to trunk | 10 to 60 | 49 | 42 |

Angles in degrees: knee, hip and elbow are inside angles (180 is straight); left / right where they differ. Measured on the stills shown.

**Sources.**

- [Pull-ups, ACE Exercise Library](https://www.acefitness.org/resources/everyone/exercise-library/191/pull-ups/): full grip, legs gently crossed (not bent), head in line with the trunk, shoulders back and down, drive elbows down towards the sides, body vertical with no swinging, chin to bar level, lower to arms fully extended.
- [Pull-Up, NASM Exercise Library](https://www.nasm.org/resource-center/exercise-library/pull-up): start from a full hang, depress then retract the shoulder blades, pull until the chin clears the bar, controlled descent; faults: kipping, partial range, losing core control; primary lats and rhomboids.
- [Pull-Ups With a Neutral Grip, StrengthLog](https://www.strengthlog.com/pull-ups-with-a-neutral-grip/): palms facing each other about shoulder-width, start with arms fully extended, finish chin over the handles, chest up, look up at the bar; primary lats, secondary biceps and rear delts.
- [Prinold and Bull 2016, Scapula kinematics of pull-up techniques (PMC4916995)](https://pmc.ncbi.nlm.nih.gov/articles/PMC4916995): shoulder-width front grip used as the low-impingement technique; wide and reverse grips show riskier patterns. No absolute joint angles at the hang or top.

**Where the sources disagree.**

- Legs: ACE crosses straight legs; many gym guides bend the knees. Chosen: legs straight or lightly crossed, hips extended, knees allowed to bend a little.
- Top: chin level with the bar (ACE), chin clears the bar (NASM, StrengthLog), or chest to the bar. Chosen: chin just above the handles.
- Head: StrengthLog looks up at the bar; ACE keeps the head in line with the trunk. Chosen: head neutral, eyes forward and slightly up.

![Neutral-grip pull-up: man top, woman bottom](coach-review/neutral-grip-pull-up.png)

### Cable face pull (`face-pull`)

**Points the spec marks coach to check:** end elbow 70 to 100; end shoulder 80 to 105; trunk lean back allowance to -10; knee lower bound 160 (soft knees).

**Spec.**

- Start position: Standing facing the stack, feet about hip width, knees soft, trunk upright and braced, neutral spine, head neutral, eyes forward. Arms reach straight forward towards the anchor at about shoulder to face height (shoulder angle about 80 to 100), elbows straight or nearly straight, shoulder blades set but not yet retracted.
- End position: Rope pulled to the face (hands level with the forehead or ears, either side of the head). Upper arms out to the sides at or slightly above shoulder height (shoulder angle about 80 to 105), elbows bent about 70 to 100 degrees, hands at or above elbow height (externally rotated, "double biceps" or L shape). Shoulder blades squeezed together and down, chest up, trunk still upright, no shrug, head neutral.

| Position | Joint | Spec | Man | Woman |
| --- | --- | --- | --- | --- |
| start | Knee | 160 to 180 | 178 | 178 |
| start | Hip | 170 to 180 | 180 | 180 |
| start | Trunk from vertical | -8 to 5 | 0 | 0 |
| start | Elbow | 160 to 180 | 169 | 168 |
| start | Upper arm to trunk | 80 to 100 | 92 | 92 |
| end | Knee | 160 to 180 | 178 | 178 |
| end | Hip | 170 to 180 | 180 | 180 |
| end | Trunk from vertical | -10 to 5 | 0 | 0 |
| end | Elbow | 70 to 110 | 72 | 72 |
| end | Upper arm to trunk | 70 to 105 | 83 | 78 |

Angles in degrees: knee, hip and elbow are inside angles (180 is straight); left / right where they differ. Measured on the stills shown.

**Sources.**

- [Face Pull, NASM Exercise Library](https://www.nasm.org/resource-center/exercise-library/face-pull): stand facing the cable, feet hip width, knees slightly bent, rope at about eye height, step back for tension, brace, shoulders back and down, retract the shoulder blades and drive the elbows back as the rope comes to the face; faults include shrugging, pulling with the arms, short range; primary rear deltoid and rhomboids.
- [Cuban-style face pull, Human Kinetics (book excerpt)](https://us.humankinetics.com/blogs/excerpt/cuban-style-face-pull): cable at face level, feet shoulder width, pronated grip, arms straight forward at shoulder height to start, pull with elbows high until the elbows line up with the shoulders, then rotate out to an L and squeeze the shoulder blades.
- [Cable face pulls (exercise video transcript), University of Nebraska Medical Center](https://www.unmc.edu/cfhl/_documents/cable_face_pulls_transcript.txt): pulley just above head height, rope with palms facing in, split stance, elbows high throughout, pull towards the forehead with the rope ends towards the ears, squeeze the shoulder blades.
- [Face pull (exercise), Wikipedia](https://en.wikipedia.org/wiki/Face_pull_(exercise)): elbows flared out; rear and lateral deltoids horizontally abduct, infraspinatus and teres minor externally rotate, middle and lower trapezius and rhomboids retract. Used only as a supporting source.
- NSCA Kinetic Select "Face Pull (Machine)" was found but refused automated access (HTTP 403).

**Where the sources disagree.**

- Pulley height: eye height (NASM), face level (Human Kinetics), just above head (UNMC). Chosen: rope anchored at about forehead height so the pull is level or slightly downward.
- Stance: hip width (NASM), shoulder width (Human Kinetics), split stance (UNMC). Chosen: parallel stance about hip width with soft knees (symmetric figure).
- Grip: pronated handles (Human Kinetics) or rope with palms in (UNMC). Chosen: rope, thumbs pointing back at the finish, palms facing in or slightly down.
- Trunk: UNMC allows a slight lean back; others keep it upright. Chosen: upright, at most a slight lean back.

![Cable face pull: man top, woman bottom](coach-review/face-pull.png)

### Seated hip abduction machine (`hip-abduction`)

**Points the spec marks coach to check:** hip and knee about 90 come from the machine seat, not a measured source; end abduction about 30 to 45 degrees per leg (not a checker key, describe in the pose); trunk [-20, 5]: backrest recline varies by machine.

**Spec.**

- Start position: Seated tall, back and pelvis against the backrest, hands on the side handles. Thighs roughly horizontal on the seat, knees bent about 90 degrees, feet on the foot rests, pads against the outside of the knees or lower thighs. Legs together (or at the narrowest machine setting). Spine neutral, head in line, eyes forward.
- End position: Same trunk, hip flexion and knee bend. Knees pushed apart as far as is controlled, about 30 to 45 degrees per leg (coach to check: not measured in a source), thighs moving out in the horizontal plane. Pelvis stays on the seat, back stays on the pad. Feet stay on the foot rests and rotate out with the arms of the machine.

| Position | Joint | Spec | Man | Woman |
| --- | --- | --- | --- | --- |
| start | Knee | 75 to 115 | 92 | 92 |
| start | Hip | 75 to 115 | 92 | 92 |
| start | Trunk from vertical | -20 to 5 | 0 | 0 |
| end | Knee | 75 to 115 | 92 | 92 |
| end | Hip | 75 to 115 | 92 | 92 |
| end | Trunk from vertical | -20 to 5 | 0 | 0 |

Angles in degrees: knee, hip and elbow are inside angles (180 is straight); left / right where they differ. Measured on the stills shown.

**Sources.**

- [Hip Muscle Activity during Isometric Contraction of Hip Abduction, J Phys Ther Sci 2014 (PMC full text)](https://pmc.ncbi.nlm.nih.gov/articles/PMC3944285/): abduction tested at 0 to 80 degrees of hip flexion. Upper and lower gluteus maximus activity rose as hip flexion increased (peak at 80 degrees), tensor fasciae latae fell, gluteus medius stayed about the same. Supports the seated, hip-flexed position working the glutes as well as gluteus medius.
- [Hip Abduction Machine, StrengthLog](https://www.strengthlog.com/hip-abduction-machine/): adjust the machine, sit, hold the handles, push the pads out as far as possible, return with control. Primary: hip abductors; secondary: glutes.
- [Machine seated hip abduction, Weight Training Guide](https://weighttraining.guide/exercises/machine-seated-hip-abduction): sit with legs inside the pads, lie back against the pad and hold the handles, push the knees out to full abduction, hold for two, control the return without letting the stack drop. Sit upright or lean slightly forward to bias gluteus maximus, sit back to bias gluteus medius. Synergists: gluteus medius, minimus, maximus, piriformis.

Note: ExRx, ACE and NASM pages for this machine could not be loaded or found (ExRx returned 403). No source gives measured joint angles for the machine itself, so the angles below are mostly set by the machine geometry.

**Where the sources disagree.**

- Trunk: back against the pad (Weight Training Guide default, StrengthLog) versus a slight forward lean to bias gluteus maximus (Weight Training Guide tip, consistent with the PMC study's higher glute max activity at more hip flexion). Chosen: back against the pad, sitting tall, which is the default machine setup.

![Seated hip abduction machine: man top, woman bottom](coach-review/hip-abduction.png)

### Bodyweight glute bridge (`glute-bridge`)

**Points the spec marks coach to check:** end trunk -105 to -125 is derived from segment geometry (shoulders on the floor, straight shoulder-hip-knee line), not a sourced number; start hip 120 to 150 is geometry from knee about 90 with feet flat.

**Spec.**

- Start position: - Lying on the back, trunk flat (about -90), head on the floor, neutral neck, eyes to the ceiling. - Knees bent, inside angle about 75 to 100; feet flat, hip-width, toes forward, heels under or just in front of the knees. - Hip inside angle about 120 to 150 (thigh up at about 30 to 60 degrees from the floor). - Arms on the floor by the sides, shoulder 0 to 30.
- End position: - Hips driven up until shoulders, hips and knees form one straight line: hip 165 to 180, no arch past straight. - Upper back and shoulders stay on the floor; the trunk line slopes down to the shoulders. With knee about 90 and normal segment lengths the trunk sits about 15 to 30 degrees from the floor (in the house convention about -105 to -125, head lower than hips). - Knee about 85 to 110; shins near vertical; feet flat, heels down. - Pelvis neutral to slightly tucked, ribs down, head on the floor.

| Position | Joint | Spec | Man | Woman |
| --- | --- | --- | --- | --- |
| start | Knee | 45 to 100 | 54 | 56 |
| start | Hip | 120 to 150 | 97 | 105 |
| start | Trunk from vertical | -95 to -85 | -88 | -89 |
| start | Upper arm to trunk | 0 to 30 | 11 | 23 |
| end | Knee | 65 to 100 | 72 | 74 |
| end | Hip | 165 to 180 | 178 | 178 |
| end | Trunk from vertical | -125 to -105 |  |  |
| end | Upper arm to trunk | 0 to 40 | 32 | 41 |

Angles in degrees: knee, hip and elbow are inside angles (180 is straight); left / right where they differ. Measured on the stills shown.

**Sources.**

- [Floor Bridge, NASM Exercise Library](https://www.nasm.org/resource-center/exercise-library/floor-bridge): knees bent, feet flat, hip-width and under the knees, arms by the sides palms down; lift until knees, hips and shoulders form a straight line; neutral spine, no over-arching, hips level, squeeze glutes at the top.
- [Why the glute bridge belongs in almost every client program, NASM blog](https://www.nasm.org/resource-center/blog/training/why-the-glute-bridge-belongs-in-almost-every-client-program): feet hip-width, toes forward, heels about 15 to 20 cm from the glutes, arms by the sides; lift to a straight line from knees to shoulders; feet too far away makes it hamstring-dominant; low back pain comes from over-extending.
- [Knee angle and bridge EMG, one-leg bridge study (PMC full text)](https://pmc.ncbi.nlm.nih.gov/articles/PMC5080170): hips lifted until trunk and thigh form a straight line (0 degrees hip flexion), neutral lumbar spine; knee flexion of 90 degrees is the reference; smaller knee angles (60 to 90 flexion) raise hamstring activity.
- Supplementary: an earlier NASM library snippet seen in search gives knees bent to 90 degrees at the start; the single-leg bridge study [PMC5534144](https://pmc.ncbi.nlm.nih.gov/articles/PMC5534144) calls 90 degrees the traditional position (search summary only, not used for numbers).

**Where the sources disagree.**

- Knee angle: NASM blog gives a heel distance (15 to 20 cm from the glutes), others give 90 degrees. Both give roughly 80 to 100 inside angle at the top. Chosen: about 90 at the start, about 90 to 110 at the top (the knee opens a little as the hips rise with the feet fixed).
- Arms: palms down (NASM library) or palms up (NASM blog). Chosen: arms long by the sides, palms down.

![Bodyweight glute bridge: man top, woman bottom](coach-review/glute-bridge.png)

### Dead bug (`dead-bug`)

**Points the spec marks coach to check:** end hip [150, 180]: inferred from a leg hovering a few inches above the floor.

**Spec.**

- Start position: Lying on the back, trunk flat on the floor (-90). Hips flexed to 90 with the knees stacked over the hips, knees bent to 90, shins parallel to the floor (tabletop). Both arms straight up toward the ceiling, hands over the shoulders (shoulder 90, elbow straight). Low back flat to the floor, ribs down, head resting on the floor in line with the trunk, chin slightly tucked, looking at the ceiling.
- End position: One side extended: one leg straight (knee 160 to 180, hip 150 to 180) hovering a few centimetres above the floor; the opposite arm straight overhead past the head (shoulder 150 to 180), hand just above the floor. The other arm and leg stay in the start position (shoulder 90, hip 90, knee 90). Low back still flat on the floor, no rib flare, head still down.

| Position | Joint | Spec | Man | Woman |
| --- | --- | --- | --- | --- |
| start | Knee | 80 to 100 | 90 | 90 |
| start | Hip | 80 to 100 | 88 | 89 |
| start | Trunk from vertical | -95 to -85 | -88 | -89 |
| start | Elbow | 165 to 180 | 172 | 172 |
| start | Upper arm to trunk | 80 to 100 | 90 | 89 |
| end | Knee | 160 to 180 | 170 / 90 | 170 / 90 |
| end | Hip | 150 to 180 | 169 / 88 | 170 / 89 |
| end | Trunk from vertical | -95 to -85 | -88 | -89 |
| end | Elbow | 165 to 180 | 172 | 172 |
| end | Upper arm to trunk | 150 to 180 | 90 / 175 | 89 / 174 |

Angles in degrees: knee, hip and elbow are inside angles (180 is straight); left / right where they differ. Measured on the stills shown.

**Sources.**

- [Dead bug, NASM Exercise Library](https://www.nasm.org/resource-center/exercise-library/dead-bug): on the back, arms toward the ceiling perpendicular to the torso, hips and knees at 90 degrees, low back pressed to the floor; extend one arm overhead and the opposite leg, stop just short of the floor; faults are low back arching, jerky or fast reps, over-reaching, breath holding; primary rectus abdominis and transverse abdominis.
- [Supine dead bug, ACE Exercise Library](https://www.acefitness.org/resources/everyone/exercise-library/147/supine-dead-bug/): knees bent to 90 degrees directly over the hips, elbows over the shoulders, hands to the ceiling; lower one heel and the opposite hand toward the floor until they lightly touch, without arching or lifting the hips; shoulder blades down and back.
- [The many benefits of the dead bug, Harvard Health Publishing](https://www.harvardhealth.org/exercise-and-fitness/the-many-benefits-of-the-dead-bug): knees and hips at 90, hands above the shoulders; extend one leg until parallel to and a few inches above the floor while the opposite arm goes back past the head; do not let the back arch; works rectus abdominis, obliques and transversus abdominis.
- [Good form: the perfect deadbug, Nike Training](https://www.nike.com/a/perfect-deadbug-form) (extra source): tabletop legs with knees over hips, arms straight over the shoulders, pelvis tucked so the low back presses into the floor, arm and opposite leg hover above the floor.

**Where the sources disagree.**

- Leg action: NASM, Harvard and Nike extend the knee so the leg is long and hovers above the floor; ACE lowers the heel toward the floor and does not insist the knee straightens. Chosen: leg extends long (knee straight), hovering just above the floor.
- How far: NASM stops just short of the floor, ACE lightly touches, Harvard a few inches above. Chosen: just above the floor (a hover).
- All agree on contralateral limbs: right leg with left arm.

![Dead bug: man top, woman bottom](coach-review/dead-bug.png)

### Decline push-up (`decline-push-up`)

**Points the spec marks coach to check:** trunk ranges (geometry for a bench about 40 cm high: body slightly head-down); shoulder ranges (derived from a 45 degree elbow tuck); hip allowed slightly past 180 is a tolerance for a straight line, not an arch.

**Spec.**

- Start position: Top of the push-up. Toes on a bench about knee height, body in one straight line from head to heels, slightly head-down. Hands on the floor slightly wider than shoulder width, directly under or a little forward of the shoulders, fingers forward. Arms straight and vertical. Core and glutes braced, neutral spine, head in line with the body, eyes to the floor just ahead of the hands.
- End position: Chest nearly touching the floor, body still one straight line. Elbows bent about 90 degrees or a little less, upper arms about 45 degrees out from the torso, forearms near vertical. Head in line, not reaching for the floor.

| Position | Joint | Spec | Man | Woman |
| --- | --- | --- | --- | --- |
| start | Knee | 165 to 180 | 178 | 178 |
| start | Hip | 165 to 185 | 179 | 179 |
| start | Trunk from vertical | 95 to 110 |  |  |
| start | Elbow | 160 to 180 | 175 | 175 |
| start | Upper arm to trunk | 75 to 110 | 78 | 79 |
| end | Knee | 165 to 180 | 178 | 178 |
| end | Hip | 165 to 185 | 179 | 179 |
| end | Trunk from vertical | 105 to 120 |  |  |
| end | Elbow | 60 to 105 | 61 | 65 |
| end | Upper arm to trunk | 30 to 65 | 54 | 53 |

Angles in degrees: knee, hip and elbow are inside angles (180 is straight); left / right where they differ. Measured on the stills shown.

**Sources.**

- [Decline Push-Up, NASM Exercise Library](https://www.nasm.org/resource-center/exercise-library/decline-push-up): feet on a bench or step (start at 6 to 12 in, about 15 to 30 cm), hands slightly wider than shoulder width, straight line head to heels, neutral spine, lower until the chest nearly touches the floor, elbows about 45 degrees from the body; faults: hips sagging, elbows too wide, excessive forward lean, momentum. Primary pectoralis major (upper chest) and anterior deltoid, triceps secondary.
- [Push-Up, ACE Exercise Library](https://www.acefitness.org/resources/everyone/exercise-library/41/push-up/): shoulders directly over the hands, body fully extended with no bend at hips or knees, head aligned with the spine, lower with a rigid torso until the chest or chin touches the floor, no low-back sag or hip pike, press to full elbow extension.
- [Decline Push-Up, StrengthLog](https://www.strengthlog.com/decline-push-up/): small elevation (bench, chair, plates), hands slightly wider than shoulders, body straight head to feet, abs lightly braced, push up to straight arms; primary chest and front deltoids, secondary triceps and abs.

**Where the sources disagree.**

- Lockout: ACE and StrengthLog go to straight arms; NASM says do not lock out. Chosen: elbows straight or nearly straight (160 to 180).
- Elbow flare: ACE lets the elbows flare; NASM says about 45 degrees. Chosen: about 45 degrees (arrow shape), the more common current cue.
- Bench height: NASM 15 to 30 cm to start; StrengthLog a small elevation; a standard bench (about 40 to 45 cm) is the common gym version. Chosen: knee-height bench about 40 cm. Very high feet turn it into a pike or handstand press.

![Decline push-up: man top, woman bottom](coach-review/decline-push-up.png)

### Single-arm dumbbell row (`single-arm-db-row`)

**Points the spec marks coach to check:** knee and hip are the bench-side (kneeling) leg, about 90 from knee under hip; end elbow 60 to 100; end shoulder 0 to 40 (elbow above the back); trunk upper limit 95.

**Spec.**

- Start position: - Free-side knee on the bench under the hip, free hand on the bench under the shoulder, working-side foot on the floor slightly out to the side. - Trunk close to horizontal (70 to 95 from vertical), flat neutral back, no rotation, shoulders level. - Working arm hanging straight down from the shoulder (elbow 160 to 180), neutral grip, shoulder about 75 to 100 (arm about perpendicular to the trunk). - Head in line with the spine, eyes to the floor.
- End position: - Elbow pulled up and back close to the ribs, above the line of the back; dumbbell beside the lower ribs or waist. - Elbow inside angle about 60 to 100, forearm about vertical. Coach to check. - Upper arm back along the side of the trunk: shoulder about 0 to 40 in the house convention. Coach to check. - Trunk, hips and shoulders unchanged: no twist, back still flat.

| Position | Joint | Spec | Man | Woman |
| --- | --- | --- | --- | --- |
| start | Knee | 75 to 110 | 160 / 95 | 160 / 94 |
| start | Hip | 75 to 115 | 88 / 107 | 88 / 107 |
| start | Trunk from vertical | 70 to 95 | 73 | 73 |
| start | Elbow | 160 to 180 | 174 / 170 | 174 / 170 |
| start | Upper arm to trunk | 75 to 100 | 76 / 71 | 76 / 70 |
| end | Knee | 75 to 110 | 160 / 95 | 160 / 94 |
| end | Hip | 75 to 115 | 88 / 107 | 88 / 107 |
| end | Trunk from vertical | 70 to 95 | 73 | 73 |
| end | Elbow | 60 to 105 | 90 / 170 | 92 / 170 |
| end | Upper arm to trunk | 0 to 40 | 18 / 71 | 18 / 70 |

Angles in degrees: knee, hip and elbow are inside angles (180 is straight); left / right where they differ. Measured on the stills shown.

**Sources.**

- [Single-arm Row, ACE Exercise Library](https://www.acefitness.org/resources/everyone/exercise-library/126/single-arm-row/): free-side knee and hand on the bench, hand under the shoulder, knee under the hip; back flat, core braced, head in line with the spine; shoulder blades down and back; arm hangs to the floor without the trunk rotating or the shoulder dropping; pull by bending the elbow and driving the upper arm back, arm close to the side, until it cannot go higher without rotating.
- [Resistance Training Progressions for the Older Adult: Pulls and Rows, NSCA Personal Training Quarterly 9.4 (PDF)](https://www.nsca.com/contentassets/1cf6f81b246549cfa07473dbd8516ff1/ptq-9.4.3-resistance-training-progressions-for-the-older-adult-pulls-and-rows.pdf): deep hinged one-arm row (gorilla row, dumbbell version on a bench); neutral spine, chin tucked looking at the floor, minimal thoracic rotation; cue "elbow rubs the ribs", pull the elbow as high as possible close to the ribs; works lats, rhomboids, trapezius, rear deltoid and biceps.
- [Proper Form for a One-Arm Dumbbell Row, NFPT](https://nfpt.com/proper-form-for-a-one-arm-dumbbell-row/): trunk slightly above parallel to the floor, arm straight down at the start; neutral spine, gaze to the floor a little in front; lead with the elbow, upper arm close to the body, forearm vertical; finish with the dumbbell at the side of the ribs and the elbow higher than the torso; faults: rounding, momentum, short range, neck flexion or extension, twisting, curling the wrist.

**Where the sources disagree.**

- Support: ACE puts the knee and hand of the free side on the bench; NFPT also allows both feet on the floor with one hand on the bench. Chosen: ACE knee-and-hand on the bench, the classic picture.
- Trunk angle: ACE gives none (flat back on a bench support, which puts the trunk near horizontal); NFPT says slightly above parallel. Chosen: 70 to 95 degrees from vertical.
- Top position: ACE says as high as possible without rotation; NFPT says dumbbell at the side of the chest or ribs; NSCA says elbow as high as possible close to the ribs. All agree: elbow above the back, dumbbell beside the lower ribs or waist.

![Single-arm dumbbell row: man top, woman bottom](coach-review/single-arm-db-row.png)

### Dumbbell bench press (`dumbbell-bench-press`)

**Points the spec marks coach to check:** end elbow 60 to 100; end shoulder 40 to 80; trunk -95 to -80 allows a small natural arch.

**Spec.**

- Start position: - Lying flat on a bench, head, upper back and buttocks on the bench, feet flat on the floor. Shoulder blades pulled down and back. Neutral spine with no exaggerated arch. - Dumbbells pressed up over the shoulders, elbows straight but not snapped, palms facing the feet, dumbbells close but not touching. - Head resting on the bench.
- End position: - Dumbbells lowered to the sides of mid-chest, forearms roughly vertical under the dumbbells. - Elbows bent to about 60 to 100 degrees and slightly below the bench line; upper arms about 40 to 75 degrees out from the trunk (seen from above, an arrow shape, not a T). - Same five points of contact, head on the bench, wrists straight.

| Position | Joint | Spec | Man | Woman |
| --- | --- | --- | --- | --- |
| start | Trunk from vertical | -95 to -80 | -94 | -95 |
| start | Elbow | 160 to 180 | 175 | 175 |
| start | Upper arm to trunk | 75 to 100 | 88 | 88 |
| end | Trunk from vertical | -95 to -80 | -94 | -95 |
| end | Elbow | 65 to 105 | 84 | 75 |
| end | Upper arm to trunk | 40 to 75 | 62 | 63 |

Angles in degrees: knee, hip and elbow are inside angles (180 is straight); left / right where they differ. Measured on the stills shown.

**Sources.**

- [Chest Press, ACE Exercise Library](https://www.acefitness.org/resources/everyone/exercise-library/19/chest-press/): flat bench, five points of contact (head, shoulders, buttocks, feet), shoulder blades down and back, dumbbells pressed to straight elbows level with or just below the eyes, lowered to mid-chest slightly wider towards the armpits, neutral wrists, no low back arch.
- [How to perform a dumbbell bench press, Human Kinetics (Tapp and Wludyga, Exercises for Resistance Training)](https://us.humankinetics.com/blogs/excerpt/how-to-perform-a-dumbbell-bench-press): feet flat, dumbbells over the shoulders, pronated grip, lower until the dumbbells line up with the chest, hands slightly closer at the top; muscles pectoralis major, anterior deltoid, triceps.
- [Noteboom et al. 2024, Effects of bench press technique variations on musculoskeletal shoulder loads, Frontiers in Physiology](https://www.frontiersin.org/journals/physiology/articles/10.3389/fphys.2024.1393235/full): tested shoulder abduction of 45, 70 and 90 degrees; 45 raised superior shear, larger angles raised total joint load; small angles and narrow grips may suit people with pain above the joint. No single recommendation.

**Where the sources disagree.**

- Elbow flare: ACE allows elbows close (triceps) or flared (chest); popular coaching uses about 45 degrees; Noteboom shows 45 and 70 both have trade-offs and 90 raises load. Chosen: upper arm about 40 to 75 degrees from the trunk at the bottom, never flared to 90.
- Grip: pronated (ACE, Human Kinetics) or neutral (Human Kinetics option). Chosen: pronated.
- Top: ACE presses to eye level, Human Kinetics over the shoulders. Chosen: arms vertical over the shoulders.

![Dumbbell bench press: man top, woman bottom](coach-review/dumbbell-bench-press.png)

### Push-up (`push-up`)

**Points the spec marks coach to check:** trunk ranges; shoulder ranges.

**Spec.**

- Start position: - High plank on hands and toes. Body straight from head to heels: knees and hips 165 to 180. - Trunk about +65 to +82 from vertical (head higher than feet). - Arms vertical under the shoulders, elbows straight. Head neutral, eyes to the floor just ahead of the hands.
- End position: - Body still one straight line, chest just above the floor (trunk about +78 to +90). - Elbows bent about 70 to 100, tucked about 45 degrees from the body, forearms near vertical. - Upper arm close to the trunk line in side view.

| Position | Joint | Spec | Man | Woman |
| --- | --- | --- | --- | --- |
| start | Knee | 165 to 180 | 178 | 178 |
| start | Hip | 165 to 180 | 179 | 179 |
| start | Trunk from vertical | 65 to 82 | 72 | 72 |
| start | Elbow | 160 to 180 | 175 | 175 |
| start | Upper arm to trunk | 55 to 85 | 65 | 64 |
| end | Knee | 165 to 180 | 178 | 178 |
| end | Hip | 165 to 180 | 179 | 179 |
| end | Trunk from vertical | 78 to 90 | 84 | 85 |
| end | Elbow | 60 to 105 | 67 | 64 |
| end | Upper arm to trunk | 5 to 40 | 37 | 34 |

Angles in degrees: knee, hip and elbow are inside angles (180 is straight); left / right where they differ. Measured on the stills shown.

**Sources.**

- [Push-Up, NASM Exercise Library](https://www.nasm.org/resource-center/exercise-library/push-up): hands slightly wider than shoulder width, under or just outside the shoulders, feet together or hip width, straight line head to heels with a neutral spine, elbows about 45 degrees from the body, lower until the chest nearly touches the floor or the elbows reach about 90 degrees; faults: sagging hips, flared elbows, partial range, jerky reps. Primary: pectoralis major and triceps; secondary anterior deltoid, serratus anterior.
- [Perfecting the Push-up for All Levels, ACE (P. McCall)](https://www.acefitness.org/resources/pros/expert-articles/7265/perfecting-the-push-up-for-all-levels/): high plank, legs hip width, hands a little wider than shoulder width with fingers forward, elbows rotated to point back towards the feet, trunk and hips stable so the body moves as one lever, glutes and thighs squeezed. Prime movers: pectorals, deltoids, triceps.
- [Selective Activation of Shoulder, Trunk, and Arm Muscles: push-up variants, Marcolin et al., J Athl Train 2015 (PMC)](https://pmc.ncbi.nlm.nih.gov/articles/PMC4732391): standard push-up with hands under the shoulders at acromion width, rigid posture with trunk and legs aligned, looking ahead; narrow hands raise triceps and pectoral activity.
- [Kinematic Analysis of Four Plyometric Push-Up Variations, Moore et al., Int J Exerc Sci 2012 (PMC)](https://pmc.ncbi.nlm.nih.gov/articles/PMC4738879): self-selected hand separation was about 0.52 to 0.55 m; start from fully extended elbows with a straight torso.

**Where the sources disagree.**

- Hand width: under the shoulders at shoulder width (Marcolin) versus slightly wider (NASM, ACE). Chosen: slightly wider than shoulder width, hands under or just outside the shoulders.
- Lockout: NASM says do not fully lock the elbows; ACE and Moore start from fully extended elbows. Chosen: straight but not forced, 160 to 180.
- Depth: chest nearly touching the floor (NASM, common standard) versus elbows at 90 (NASM alternative). Chosen: chest a fist or less from the floor, elbows about 70 to 100.

![Push-up: man top, woman bottom](coach-review/push-up.png)

### Incline push-up (`incline-push-up`)

**Points the spec marks coach to check:** trunk ranges (depend on bench height); start shoulder 60 to 95; end shoulder 25 to 60.

**Spec.**

- Start position: Hands on the edge of a sturdy bench or box (about knee to hip height), slightly wider than shoulder width, wrists under or just in front of the shoulders. Arms straight. Feet back together or hip width, on the balls of the feet. One straight line from head to heels: knees and hips straight, glutes tight, neutral spine, chin slightly tucked, eyes on the bench edge. Trunk inclined about 40 to 70 degrees from vertical depending on bench height (head higher than feet). Upper arms roughly perpendicular to the body.
- End position: Chest lowered to the bench edge (sternum just above it). Elbows bent to about 70 to 100 degrees, pointing back at about 45 degrees from the trunk, forearms near vertical. Body still a straight plank from head to heels, trunk now steeper (about 55 to 80 degrees from vertical). Shoulder blades drawn back, neck in line.

| Position | Joint | Spec | Man | Woman |
| --- | --- | --- | --- | --- |
| start | Knee | 170 to 180 | 178 | 178 |
| start | Hip | 165 to 180 | 179 | 179 |
| start | Trunk from vertical | 40 to 70 | 57 | 56 |
| start | Elbow | 160 to 180 | 175 | 175 |
| start | Upper arm to trunk | 55 to 100 | 61 | 59 |
| end | Knee | 170 to 180 | 178 | 178 |
| end | Hip | 165 to 180 | 179 | 179 |
| end | Trunk from vertical | 55 to 80 | 72 | 70 |
| end | Elbow | 60 to 105 | 61 | 64 |
| end | Upper arm to trunk | 25 to 60 | 50 | 50 |

Angles in degrees: knee, hip and elbow are inside angles (180 is straight); left / right where they differ. Measured on the stills shown.

**Sources.**

- [Incline Push-Up, NASM Exercise Library](https://www.nasm.org/resource-center/exercise-library/incline-push-up): hands slightly wider than shoulder width on a bench, feet back, straight line head to heels, neutral spine, elbows about 45 degrees from the body, lower until the chest nearly touches the bench, faults include sagging hips and flared elbows; primary pectorals and triceps.
- [Incline push-ups, University of Calgary SHRed Injuries programme](https://ucalgary.ca/shred-injuries/all-sports/ice-hockey/scap-push-ups): hands on a bench edge, elbows about 45 degrees from the torso and not flared to 90, body straight head to ankles, lower until the chest is level with the bench edge, chin tucked so the neck stays in line.
- [Perfecting the Push-up for All Levels, ACE](https://www.acefitness.org/resources/pros/expert-articles/7265/perfecting-the-push-up-for-all-levels/): hands a little wider than shoulder width, elbows rotated to point back towards the feet, feet about hip width, glutes and thighs squeezed to keep trunk and hips still; pectorals, deltoids and triceps move the body.
- [San Juan et al., Push-up plus in traditional and modified positions, PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC4327800): push-up range from about 100 degrees of elbow flexion (inside angle about 80) to full extension, depth standardised by sternum contact on a block, about 180 degrees kept between upper and lower body.

**Where the sources disagree.**

- Hand width: NASM and ACE say slightly wider than shoulder width; some coaching pages say shoulder width. Chosen: slightly wider than shoulder width.
- Elbow flare: one University of Calgary page in the same programme lists 90 degrees; the main pages and NASM say about 45. Chosen: about 45 degrees.
- Top lockout: NASM says do not lock the elbows; most cues allow full extension. Chosen: elbows straight or nearly straight (160 to 180).

![Incline push-up: man top, woman bottom](coach-review/incline-push-up.png)

### Prone back extension (`prone-back-extension`)

**Points the spec marks coach to check:** end trunk 60 to 82: derived from a lift of a few centimetres; not in the first coach review.

**Spec.**

- Start position: Face down, legs long on the toes, forehead over a folded towel, fingertips at the temples, elbows out to the sides.
- End position: Chest and head lifted a few centimetres (trunk about 60 to 82 from vertical), neck in line, looking at the floor; pelvis and legs stay on the floor; elbows stay out.

| Position | Joint | Spec | Man | Woman |
| --- | --- | --- | --- | --- |
| start | Knee | 160 to 180 | 178 | 178 |
| start | Hip | 160 to 180 | 175 | 177 |
| start | Trunk from vertical | 82 to 98 | 92 | 86 |
| start | Elbow | 15 to 80 | 39 | 42 |
| start | Upper arm to trunk | 60 to 135 | 112 | 95 |
| end | Knee | 160 to 180 | 178 | 178 |
| end | Hip | 145 to 180 | 167 | 160 |
| end | Trunk from vertical | 60 to 82 | 75 | 69 |
| end | Elbow | 15 to 80 | 39 | 42 |
| end | Upper arm to trunk | 60 to 135 | 113 | 96 |

Angles in degrees: knee, hip and elbow are inside angles (180 is straight); left / right where they differ. Measured on the stills shown.

**Sources.**

- [Supermans, ACE Exercise Library](https://www.acefitness.org/education-and-resources/lifestyle/exercise-library/9/supermans): face down, lift slowly and lower with control; no jerking; stop with any low-back pain.
- [Prone upper back extension, Physitrack](https://us.physitrack.com/home-exercise-video/prone-upper-back-extension): face down, lift the head and chest a little off the floor, looking at the floor, then lower with control.
- [Active prone back extensions, arms in W, Physitrack](https://us.physitrack.com/home-exercise-video/active-prone-back-extensions): trunk extension with the arms bent and the shoulder blades squeezed together; hands come off the floor with the chest.
- [Prone back extension, arms by your side, Physitrack](https://ca.physitrack.com/home-exercise-video/prone-back-extension---arms-by-your-side) (extra source): a few centimetres of lift, hips and legs stay on the floor.

**Where the sources disagree.**

- Arms: by the sides, in a W or fingertips at the temples. Chosen: fingertips at the temples, elbows out (the app's cues).
- Height: all keep it small. Chosen: the chest a few centimetres up (trunk about 15 degrees off the floor).

![Prone back extension: man top, woman bottom](coach-review/prone-back-extension.png)

### Reverse snow angel (`reverse-snow-angel`)

**Points the spec marks coach to check:** hover height and the shoulder ranges read from the descriptions; not in the first coach review.

**Spec.**

- Start position: Face down, legs long, forehead over a folded towel. Arms by the sides, palms down, hovering just off the floor (shoulder 0 to 35).
- End position: Arms overhead, still hovering (shoulder 145 to 180), elbows straight or a little bent.

| Position | Joint | Spec | Man | Woman |
| --- | --- | --- | --- | --- |
| start | Knee | 160 to 180 | 178 | 178 |
| start | Hip | 160 to 180 | 175 | 177 |
| start | Trunk from vertical | 82 to 98 | 92 | 85 |
| start | Elbow | 150 to 180 | 172 | 172 |
| start | Upper arm to trunk | 0 to 35 | 14 | 13 |
| middle | Trunk from vertical | 82 to 98 | 92 | 86 |
| middle | Elbow | 150 to 180 | 172 | 172 |
| middle | Upper arm to trunk | 75 to 110 | 93 | 92 |
| end | Knee | 160 to 180 | 178 | 178 |
| end | Hip | 160 to 180 | 174 | 177 |
| end | Trunk from vertical | 82 to 98 | 92 | 86 |
| end | Elbow | 150 to 180 | 172 | 172 |
| end | Upper arm to trunk | 145 to 180 | 173 | 167 |

Angles in degrees: knee, hip and elbow are inside angles (180 is straight); left / right where they differ. Measured on the stills shown.

**Sources.**

- [Reverse snow angels, BodBot](https://www.bodbot.com/Exercises/1098/Reverse-snow-angels): face down, arms just off the floor; sweep them in a wide arc from the sides to overhead and back without touching down; upper back and rear shoulders.
- [Reverse snow angel, The Prehab Guys](https://library.theprehabguys.com/vimeo-video/reverse-snow-angel/): face down, forehead on a towel; arms hover and sweep from the hips to overhead, shoulder blades back and down, no shrug.
- [I did a reverse snow angel every day for a week, Tom's Guide](https://www.tomsguide.com/features/i-did-a-reverse-snow-angel-every-day-for-a-week-heres-what-happened): sweep the arms from overhead to the hips and back, hovering; beginners may keep the chest on the floor or bend the elbows slightly; lower and middle trapezius and rhomboids.

**Where the sources disagree.**

- Start: BodBot and Tom's Guide start overhead, The Prehab Guys at the hips. Chosen: at the sides (the still order does not change the movement).
- Chest: some lift it slightly. Chosen: chest on the floor (the beginner version).

![Reverse snow angel: man top, woman bottom](coach-review/reverse-snow-angel.png)

### Prone Y-T-W raise (`prone-ytw-raise`)

**Points the spec marks coach to check:** all angles read from the letter shapes, not measured; not in the first coach review.

**Spec.**

- Start position: Y: face down on a mat, legs long, forehead over a folded towel. Arms straight overhead, about 30 to 45 degrees out from the line of the body, lifted just off the floor (shoulder about 135 to 150). Chest and hips stay down.
- End position: W: elbows bent to about 90, upper arms out and down towards the ribs, hands level with the head, all lifted just off the floor; shoulder blades squeezed back and down.

| Position | Joint | Spec | Man | Woman |
| --- | --- | --- | --- | --- |
| start | Knee | 160 to 180 | 178 | 178 |
| start | Hip | 160 to 180 | 174 | 177 |
| start | Trunk from vertical | 82 to 98 | 92 | 86 |
| start | Elbow | 155 to 180 | 172 | 172 |
| start | Upper arm to trunk | 125 to 165 | 139 | 139 |
| middle | Trunk from vertical | 82 to 98 | 92 | 86 |
| middle | Elbow | 155 to 180 | 172 | 172 |
| middle | Upper arm to trunk | 75 to 110 | 90 | 90 |
| end | Knee | 160 to 180 | 178 | 178 |
| end | Hip | 160 to 180 | 175 | 177 |
| end | Trunk from vertical | 82 to 98 | 92 | 86 |
| end | Elbow | 65 to 115 | 77 | 77 |
| end | Upper arm to trunk | 25 to 80 | 62 | 69 |

Angles in degrees: knee, hip and elbow are inside angles (180 is straight); left / right where they differ. Measured on the stills shown.

**Sources.**

- [Prone scapular stabilization series (I, Y, T, W, O formation), ACE Exercise Library](https://www.acefitness.org/resources/everyone/exercise-library/249/prone-scapular-shoulder-stabilization-series/): face down, arms placed in each letter shape; the lift comes from the shoulder blades, not the low back, with only mild arching; slow, controlled, a few repetitions of each shape.
- [Prone Y's, Fitbod](https://fitbod.me/exercises/prone-y-s): face down, arms overhead in a Y, thumbs up; squeeze the shoulder blades to lift the arms just off the floor, pause, lower; head and chest stay still.
- [Shoulder W raise in prone, Physitrack](https://us.physitrack.com/home-exercise-video/shoulder-w-raise-in-prone): face down, elbows bent to about 90 in a W; squeeze the shoulder blades back and down to lift the arms; small and smooth.
- [How to do the Y raise, Livestrong](https://livestrong.com/article/13767627-y-raise-exercise) (extra source): lower and middle trapezius and rotator cuff; neck relaxed, not cranked up.

**Where the sources disagree.**

- How many shapes: ACE adds I and O; the others give Y, T and W. Chosen: Y, T, W (the app's name).
- Head: ACE and Livestrong keep the head down in line; some videos lift it. Chosen: forehead over a folded towel, looking at the floor.

![Prone Y-T-W raise: man top, woman bottom](coach-review/prone-ytw-raise.png)

### Goblet squat (`goblet-squat`)

**Points the spec marks coach to check:** trunk [10, 40] and ankle [20, 45]: from the review's qualitative 'more upright' and trunk roughly parallel to tibia; load_fwd_cm: the dumbbell is held on the chest, so it sits a little in front of the midfoot rather than over it.

**Spec.**

- Start position: Standing tall, feet shoulder width, toes forward or slightly out. Knees and hips straight (at least 170), trunk vertical, neutral spine, head level. Dumbbell held vertically against the sternum with both hands cupping the top end, elbows tucked down by the ribs. The load sits a little in front of the chest, in front of the midfoot.
- End position: Bottom of the squat: thighs at or just below parallel, hips sat down between the knees, knees out over the toes, heels down. Trunk upright, leaning forward only about as much as the shins (about 15 to 40 from vertical), neutral spine, chest up, head level with eyes forward. Elbows between or just inside the knees. Dumbbell still on the chest.

| Position | Joint | Spec | Man | Woman |
| --- | --- | --- | --- | --- |
| start | Knee | 170 to 180 | 175 | 175 |
| start | Hip | 170 to 180 | 173 | 175 |
| start | Trunk from vertical | -5 to 5 | 3 | 3 |
| start | Load over midfoot (cm) | 0 to 20 |  |  |
| end | Knee | 45 to 90 | 55 | 54 |
| end | Hip | 45 to 90 | 58 | 60 |
| end | Trunk from vertical | 10 to 40 | 25 | 24 |
| end | Shin from vertical | 15 to 45 | 28 | 31 |
| end | Load over midfoot (cm) | 0 to 25 |  |  |

Angles in degrees: knee, hip and elbow are inside angles (180 is straight); left / right where they differ. Measured on the stills shown.

**Sources.**

- [Goblet squat, ACE Exercise Library](https://www.acefitness.org/resources/everyone/exercise-library/362/goblet-squat): feet about shoulder width, dumbbell held upright in front of the chest, elbows close to the ribs, back straight, lower until the hips drop below the knees, press through both feet.
- [The goblet squat: a trainer's coaching and programming guide, NASM](https://www.nasm.org/resource-center/blog/training/how-to-perform-goblet-squats): feet hip to shoulder width, toes straight to slightly out, dumbbell vertical against the chest, elbows tucked, chest tall and torso upright (front load counterbalances), knees track over toes, as deep as a neutral spine allows, sit between the knees; faults are forward lean, knees caving, feet turning out, shallow depth, lost brace; quads and glutes primary.
- [How to do a goblet squat, Human Kinetics (excerpt from Kevin Carr, Prescribing Movement as Medicine)](https://us.humankinetics.com/blogs/excerpt/how-to-do-a-goblet-squat): feet shoulder width or slightly wider, toes straight, weight held tight to the chest, tall chest, lower until the thighs are parallel, elbows come inside the knees at the bottom.
- [Straub and Powers 2024, A biomechanical review of the squat exercise, Int J Sports Phys Ther (PMC)](https://pmc.ncbi.nlm.nih.gov/articles/PMC10987311/): front-loaded squats (front, goblet) are done with a more upright trunk than back squats; parallel depth is about 90 to 110 degrees of knee flexion, deep 110 to 135; trunk and tibia angles similar gives a balanced hip and knee demand.

**Where the sources disagree.**

- Depth: ACE hips below knees, Human Kinetics thighs parallel, NASM as deep as a neutral spine allows. Chosen: thighs at or just below parallel (knee flexion about 100 to 130, inside angle about 50 to 80).
- Toes: Human Kinetics and NASM straight ahead (NASM allows slightly out). Chosen: straight to slightly turned out, up to about 15 degrees.
- Stance: hip to slightly wider than shoulder width; chosen shoulder width.

![Goblet squat: man top, woman bottom](coach-review/goblet-squat.png)

### Bodyweight reverse lunge (`bw-reverse-lunge`)

**Points the spec marks coach to check:** end knee, hip and ankle values are for the FRONT (working) leg; rear knee should be about 70 to 110 with the knee just above the floor; front ankle (shin) range; trunk lean upper limit of 25.

**Spec.**

- Start position: Standing tall, feet hip width, weight even, arms by the sides or hands on hips. Knees and hips straight, trunk vertical, neutral spine, eyes forward.
- End position: One foot stepped back about a long stride, on the ball of the foot; feet stay hip width apart (not on a tightrope). Front foot flat, front shin near vertical to slightly forward, front knee over the mid-foot and in line with the toes. Front knee about 90 degrees (60 to 105 inside angle), rear knee bent about 90 degrees and just above the floor, rear thigh near vertical. Most weight on the front leg. Trunk upright or slightly forward, neutral spine, head in line.

| Position | Joint | Spec | Man | Woman |
| --- | --- | --- | --- | --- |
| start | Knee | 170 to 180 | 177 | 177 |
| start | Hip | 170 to 180 | 178 | 178 |
| start | Trunk from vertical | -5 to 5 | 1 | 1 |
| end | Knee | 60 to 105 | 76 / 92 | 82 / 93 |
| end | Hip | 70 to 115 | 81 / 178 | 87 / 175 |
| end | Trunk from vertical | 0 to 25 | 3 | 3 |
| end | Shin from vertical | 0 to 30 | 8 / 88 | 8 / 85 |

Angles in degrees: knee, hip and elbow are inside angles (180 is straight); left / right where they differ. Measured on the stills shown.

**Sources.**

- [Reverse Lunge, ACE Exercise Library](https://www.acefitness.org/resources/everyone/exercise-library/319/reverse-lunge/): step back, feet about hip width apart, push back into the front hip, lower the rear knee towards the floor with the chest lifted, press through the front foot to return.
- [Reverse Lunge with Rotation, ACE Exercise Library](https://www.acefitness.org/resources/everyone/exercise-library/360/reverse-lunge-with-rotation/): back straight, lower until the rear knee is almost on the ground, torso tall at the bottom.
- [Squat Alternatives, NASM blog](https://www.nasm.org/resource-center/blog/squat-alternatives): stand tall, feet hip width, step one foot back keeping the weight in the front leg, push through the front mid-foot to stand; quads, glutes and groin worked.
- [Comfort et al. 2015, Joint kinetics and kinematics during common lower limb rehabilitation exercises, J Athl Train, PMC4641539](https://pmc.ncbi.nlm.nih.gov/articles/PMC4641539): reverse lunge to full depth, front leg peak knee flexion 114.9 plus or minus 7.9 degrees and hip flexion 99.3 plus or minus 6.7 degrees (0 = standing); forward lunge similar angles but higher hip moments.

**Where the sources disagree.**

- Depth: ACE says rear knee almost to the floor; Comfort measured maximal depth (front knee about 115 degrees of flexion, inside angle about 65). Common coaching is "both knees about 90 degrees". Chosen: front knee inside angle 60 to 105, rear knee just above the floor.
- Trunk: ACE and NASM keep the chest up and tall; a small forward lean is normal and loads the glutes more. Chosen: trunk 0 to 25 degrees forward.
- The Comfort table and text disagree on knee values (table about 62 to 67 degrees); the text values agree with coaching depth, so they are used.

![Bodyweight reverse lunge: man top, woman bottom](coach-review/bw-reverse-lunge.png)

### Bodyweight single-leg RDL (`bw-single-leg-rdl`)

**Points the spec marks coach to check:** knee and hip are the standing leg; free hip about 160 to 180 (free leg in line with trunk); end standing hip 75 to 125; end ankle 0 to 15; hips square (not in opened sources).

**Spec.**

- Start position: - Standing tall on one leg (or both feet before the free foot lifts): knee and hip 170 to 180 on the standing leg, soft knee allowed down to about 165, trunk vertical, neutral spine. - Arms by the sides or out for balance. - Head in line with the spine, gaze forward.
- End position: - Hinge at the standing hip: trunk 60 to 95 from vertical (target near horizontal), back flat. - Standing knee slightly bent (inside 145 to 175), shin close to vertical (0 to 15). - Standing hip inside angle about 75 to 125. Coach to check. - Free leg straight, in line with the trunk (free hip about 160 to 180), toes pointing down, pelvis level. - Head in line with the spine, eyes to the floor a little ahead. - Arms hang under the shoulders or reach out for balance.

| Position | Joint | Spec | Man | Woman |
| --- | --- | --- | --- | --- |
| start | Knee | 165 to 180 | 172 / 164 | 172 / 163 |
| start | Hip | 170 to 180 | 177 / 173 | 179 / 174 |
| start | Trunk from vertical | -5 to 5 | -0 | -0 |
| end | Knee | 145 to 175 | 160 / 175 | 160 / 175 |
| end | Hip | 70 to 125 | 82 / 177 | 80 / 177 |
| end | Trunk from vertical | 60 to 95 | 78 | 70 |
| end | Shin from vertical | -10 to 15 | 0 / 78 | -10 / 72 |

Angles in degrees: knee, hip and elbow are inside angles (180 is straight); left / right where they differ. Measured on the stills shown.

**Sources.**

- [Single-leg Romanian Deadlift, ACE Exercise Library](https://www.acefitness.org/resources/everyone/exercise-library/329/single-leg-romanian-deadlift/): no equipment; stand tall, knees slightly bent; push the hips back and lift one foot, keeping that leg straight behind the body; lean forward as far as is comfortable; arms out for balance; return by squeezing the glute of the standing leg.
- [Single Leg Romanian Dead Lift (cable), ACE Exercise Library](https://www.acefitness.org/resources/everyone/exercise-library/350/single-leg-romanian-dead-lift/): slight bend in the standing knee, hinge at the hip with a straight back, core tight.
- [Exercise Progressions for Resuming Strength Training Following Posterior-Chain Muscle Injury, NSCA Coach 11.4 (PDF)](https://www.nsca.com/globalassets/education/articles/coaches/11.4/nsca-coach-_-issue-11.4.3-exercise-progressions-for-resuming-strength-training-following-posterior-chain-muscle-injury.pdf): RDL lowers the torso to about 30 degrees with the floor (clean grip) or about 10 degrees with the floor (snatch grip), that is 60 to 80 degrees from vertical; can be done with bodyweight.
- [Trunk and hip muscle activation in flywheel and dumbbell single-leg Romanian deadlifts, Frontiers in Physiology 2023](https://www.frontiersin.org/articles/10.3389/fphys.2023.1264604/full): single-leg RDL with the standing knee held at about 15 degrees of flexion and the trunk lowered to about parallel with the ground; very high gluteus maximus and biceps femoris activity.
- [An electromyographic and kinetic comparison of conventional and Romanian deadlifts (Lee et al. 2018), PMC6323186](https://pmc.ncbi.nlm.nih.gov/articles/PMC6323186/): the RDL keeps about 15 degrees of knee flexion; measured knee flexion about 34 degrees and hip flexion about 80 degrees (inside about 146 and 100).
- [Comparison of Muscle Activity in Three Single-Joint Hip Extension Exercises, PMC8057707](https://pmc.ncbi.nlm.nih.gov/articles/PMC8057707/): RDL bottom defined as upper body about parallel to the floor, hip angle about 90 degrees, knees slightly bent, back straight.

**Where the sources disagree.**

- Depth: ACE says lean as far as comfortable; the 2023 study and PMC8057707 go to a horizontal trunk; NSCA uses 60 to 80 degrees from vertical. Chosen: 60 to 95 from vertical, with near horizontal as the target picture.
- Standing knee: all say slightly bent; the studies give about 15 degrees of flexion (inside about 165). Lee measured more bend at the bottom of a two-leg RDL (inside about 146). Chosen: 145 to 175.
- Hips square: not covered by the opened sources (a common coaching cue). Kept as a coaching rule: pelvis level, free-leg toes pointing down. Coach to check.

![Bodyweight single-leg RDL: man top, woman bottom](coach-review/bw-single-leg-rdl.png)

### Single-leg dumbbell calf raise (`single-leg-db-calf-raise`)

**Points the spec marks coach to check:** foot angle start about 15 to 20 degrees dorsiflexion, end about 25 to 35 plantarflexion (not a checker key); shin angle -5 to 10 in both stills.

**Spec.**

- Start position: - Ball of the working foot on the edge of a step, heel hanging off and lowered below the step: foot about 15 to 20 degrees dorsiflexed. - Working knee straight, hip extended, trunk upright. Free leg bent at the knee with the foot tucked behind the working ankle. - Dumbbell hanging at arm's length at the side. Other hand on a wall or rack. - The shin stays close to vertical: the stretch comes from the foot angle, not from leaning. - Spine neutral, head neutral, eyes forward.
- End position: - Up on the ball of the foot as high as possible: heel well above the step, foot about 25 to 35 degrees plantarflexed (coach to check). - Knee still straight, body tall, no lean forward or hip bend. Dumbbell still hanging at the side.

| Position | Joint | Spec | Man | Woman |
| --- | --- | --- | --- | --- |
| start | Knee | 165 to 180 | 176 / 100 | 176 / 100 |
| start | Hip | 170 to 180 | 178 / 170 | 178 / 170 |
| start | Trunk from vertical | -5 to 5 | -0 | -0 |
| start | Shin from vertical | -5 to 10 | 1 / 69 | 1 / 70 |
| end | Knee | 165 to 180 | 176 / 100 | 176 / 100 |
| end | Hip | 170 to 180 | 178 / 170 | 178 / 170 |
| end | Trunk from vertical | -5 to 5 | -0 | -0 |
| end | Shin from vertical | -5 to 10 | 1 / 69 | 1 / 70 |

Angles in degrees: knee, hip and elbow are inside angles (180 is straight); left / right where they differ. Measured on the stills shown.

**Sources.**

- [Get Stronger Calves With These 5 Exercises, ACE](https://www.acefitness.org/resources/pros/expert-articles/5771/get-stronger-calves-with-these-5-exercises/): single-leg stepped heel raise, ball of the foot secure on the step, heel lowered below the step edge, knee straight throughout, rise as high as possible.
- [Standing Calf Raises (Wall), ACE Exercise Library](https://acefitness.org/resources/everyone/exercise-library/73/standing-calf-raises-wall): hand support on a wall, knees straight, feet not rotated, single-leg version by bending the other knee to lift that foot.
- [Reliability of a heel-rise test compared with goniometry for ankle plantarflexion, PMC5808010](https://pmc.ncbi.nlm.nih.gov/articles/PMC5808010): single-leg heel rise with the stance knee extended, fingertips on the wall, standing tall; active plantarflexion range about 63 to 67 degrees non-weight-bearing; heel rise height about 9 cm.
- [2023 study, Triceps surae hypertrophy is greater after standing versus seated calf-raise training, Frontiers in Physiology](https://www.frontiersin.org/articles/10.3389/fphys.2023.1272106/full): standing calf raise with the knee straight (0 degrees), ankle from 20 degrees dorsiflexion to 30 degrees plantarflexion; standing loads the gastrocnemius more.

**Where the sources disagree.**

- Support and dumbbell hand: some guides hold the dumbbell on the working side, others on the opposite side; all use a hand on a wall or rack. Chosen: dumbbell in the hand on the working side, other hand lightly on a support.
- Knee: "straight" (ACE) vs "straight but not locked" (gym guides). Chosen: straight, soft lock allowed (165 to 180).

![Single-leg dumbbell calf raise: man top, woman bottom](coach-review/single-leg-db-calf-raise.png)

### Dumbbell overhead tricep extension (`db-overhead-tricep`)

**Points the spec marks coach to check:** end elbow lower bound 55: ACE says about 90, deeper accepted from overhead-training practice; end load_fwd_cm [-25, 0]: dumbbell behind the head, not measured in a source.

**Spec.**

- Start position: Standing tall, feet hip width, knees and hips straight, trunk vertical, ribs down (no back arch). Dumbbell held vertically in both hands by the top plate (cupped under the upper bell), arms straight overhead, upper arms by the ears, elbows pointing forward and about shoulder width. Dumbbell directly above the head and over the midfoot. Head neutral, eyes forward.
- End position: Upper arms stay vertical by the head; only the elbows bend. Dumbbell lowered behind the head until the elbows are at about 60 to 90 degrees. Elbows still point forwards, not flared. Trunk still vertical with no extra lumbar arch. The dumbbell sits behind the head, slightly behind the midfoot line.

| Position | Joint | Spec | Man | Woman |
| --- | --- | --- | --- | --- |
| start | Knee | 170 to 180 | 178 | 178 |
| start | Hip | 170 to 180 | 178 | 178 |
| start | Trunk from vertical | -5 to 5 | 2 | 2 |
| start | Elbow | 160 to 180 | 172 | 172 |
| start | Upper arm to trunk | 160 to 180 | 171 | 169 |
| start | Load over midfoot (cm) | -8 to 8 |  |  |
| end | Knee | 170 to 180 | 178 | 178 |
| end | Hip | 170 to 180 | 178 | 178 |
| end | Trunk from vertical | -5 to 5 | 2 | 2 |
| end | Elbow | 55 to 100 | 62 | 62 |
| end | Upper arm to trunk | 150 to 180 | 171 | 169 |
| end | Load over midfoot (cm) | -25 to 0 |  |  |

Angles in degrees: knee, hip and elbow are inside angles (180 is straight); left / right where they differ. Measured on the stills shown.

**Sources.**

- [Triceps Extension (standing dumbbell overhead), ACE Exercise Library](https://www.acefitness.org/education-and-resources/lifestyle/exercise-library/74/triceps-extension/): split stance, one dumbbell held in both hands, core braced, shoulder blades down and back, head and neck in line. Press until the arms are vertical, elbows pointing forward and not locked, dumbbell directly over the head. Lower behind the head until the elbows reach about 90 degrees or the upper arms start to move back. Upper arms stay vertical, elbows shoulder width; head, torso, upper arms and feet do not move.
- [Triceps brachii hypertrophy after elbow extension training in the overhead vs neutral arm position, Maeo et al., Eur J Sport Sci 2023 (Europe PMC record)](https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=DOI:10.1080/17461391.2022.2100279&resultType=core&format=json): overhead elbow extension (shoulder flexed, long head lengthened) gave about 1.4 to 1.5 times more triceps growth than the neutral-arm version. Confirms the overhead shoulder position matters and the triceps is the prime mover.
- [How To Do The Overhead Dumbbell Triceps Extension, Coach magazine](https://www.coachweb.com/arm-workouts/6053/how-to-do-an-overhead-dumbbell-tricep-extension): press to full extension overhead, elbows pointed forward and kept in the same place through the set, lower behind the head, full controlled range. Faults: elbows flaring from poor shoulder mobility, partial reps, too much weight. Beginners may sit on a bench with a backrest.

Note: ExRx could not be loaded (403) and NASM had no page found.

**Where the sources disagree.**

- Depth: ACE stops at about 90 degrees of elbow bend; Coach and the overhead-training research favour a fuller range for the stretched long head. Chosen: about 60 to 90 degrees inside angle, so a deeper but controlled bottom is accepted.
- Stance: ACE uses a split stance; many guides use feet hip width or a seated version. Chosen: standing, feet hip width (the app lists it as a standing dumbbell lift). A split stance would also be good form.
- Lockout: ACE says not fully locked; others say full extension. Chosen: elbow 160 to 180.

![Dumbbell overhead tricep extension: man top, woman bottom](coach-review/db-overhead-tricep.png)

### Diamond push-up (`diamond-push-up`)

**Points the spec marks coach to check:** bottom elbow 35 to 80 (derived from chest-to-hands depth, not measured); bottom shoulder 15 to 50; elbow path back along the ribs.

**Spec.**

- Start position: - High plank on straight arms (elbow 165 to 180), hands together under the lower sternum, index fingers and thumbs touching to form a diamond. - Body in one straight line head to heels: hip 165 to 180, knee 165 to 180. Trunk about +70 to +85 (head higher than feet). - Shoulder 55 to 85 (arm roughly vertical, slightly behind the shoulder because the hands are under the sternum). - Feet together or hip-width on the toes. Neutral spine, head in line, eyes to the floor just ahead of the hands.
- End position: - Chest lowered to just above the hands; elbows bent (35 to 80) and pointing back along the body, not out to the sides. - Body still one straight line: hip 165 to 180, knee 165 to 180, trunk about +78 to +92. - Shoulder about 15 to 50 (upper arms close to the ribs, pointing back). - Neutral neck, no chin poking forward.

| Position | Joint | Spec | Man | Woman |
| --- | --- | --- | --- | --- |
| start | Knee | 165 to 180 | 178 | 178 |
| start | Hip | 165 to 180 | 179 | 179 |
| start | Trunk from vertical | 70 to 85 | 72 | 72 |
| start | Elbow | 165 to 180 | 175 | 175 |
| start | Upper arm to trunk | 55 to 85 | 60 | 60 |
| end | Knee | 165 to 180 | 178 | 178 |
| end | Hip | 165 to 180 | 179 | 179 |
| end | Trunk from vertical | 78 to 92 | 86 | 86 |
| end | Elbow | 50 to 100 | 57 | 56 |
| end | Upper arm to trunk | 15 to 50 | 30 | 36 |

Angles in degrees: knee, hip and elbow are inside angles (180 is straight); left / right where they differ. Measured on the stills shown.

**Sources.**

- [ACE Study Identifies Best Triceps Exercises, ACE (University of Wisconsin-La Crosse EMG study)](https://www.acefitness.org/certifiednewsarticle/3008/ace-study-identifies-best-triceps-exercises): triangle (diamond) push-up had the highest triceps EMG of eight exercises; thumbs and forefingers together form a triangle; rigid torso, head in line with spine, feet together, no sagging or piking; lower until chest or chin touches the floor; press to full elbow extension.
- [Selective Activation of Shoulder, Trunk, and Arm Muscles: push-up variants, Marcolin et al. 2015, J Athl Train (PMC full text)](https://pmc.ncbi.nlm.nih.gov/articles/PMC4732391): narrow-base push-up with thumbs and forefingers touching below the centre of the sternum; rigid posture, trunk and legs aligned, looking ahead; narrow base gave greater triceps and pectoralis activation than wide.
- [Push-Up, NASM Exercise Library](https://www.nasm.org/resource-center/exercise-library/push-up): straight line from head to heels, neutral spine, feet together or hip-width; chest nearly to the floor; faults: sagging hips, limited range; primary pectoralis major and triceps.
- Supplementary, from search summary only: Cogley et al. 2005 (J Strength Cond Res) found greater triceps and pectoralis EMG with a narrow base than a wide one.

**Where the sources disagree.**

- Depth: ACE says chest or chin to the floor; NASM (standard push-up) says chest nearly to the floor, or elbows to 90 if mobility limits. Chosen: chest just above the hands, elbow 35 to 80.
- Hand position: under the sternum (Marcolin) versus "under the chest" generally. Chosen: diamond under the lower sternum.
- Elbow path: not specified by these sources for the diamond; coaching standard is elbows back along the ribs, not flared. Coach to check.

![Diamond push-up: man top, woman bottom](coach-review/diamond-push-up.png)

### Single-leg dumbbell RDL (`single-leg-rdl`)

**Points the spec marks coach to check:** end hip [80, 115] is for the stance leg, inferred from trunk about horizontal with a near-vertical thigh; free leg hip about 160 to 180 (straight line with the trunk) is a coaching cue, not measured; end load_fwd_cm [-5, 15].

**Spec.**

- Start position: Standing tall on one leg (the stance leg), the other foot just off the floor or lightly touching beside it. Stance knee soft but nearly straight (165 to 180), hip straight (170 to 180), trunk vertical, neutral spine, head level. Dumbbell in the hand opposite the stance leg, arm hanging straight, the dumbbell beside the thigh over the stance midfoot. Hips square to the front.
- End position: Hinged on the stance hip: trunk tipped forward to about horizontal (60 to 90 from vertical), back flat, head in line with the spine (eyes to the floor a little ahead). Stance knee softly bent (145 to 170), shin close to vertical. The free leg straight and lifted behind in line with the trunk, toes pointing down, hips level (not opened up). Working arm hangs straight down from the shoulder, dumbbell below the shoulder in front of the stance shin, roughly over the midfoot.

| Position | Joint | Spec | Man | Woman |
| --- | --- | --- | --- | --- |
| start | Knee | 165 to 180 | 172 / 164 | 172 / 163 |
| start | Hip | 170 to 180 | 177 / 173 | 179 / 174 |
| start | Trunk from vertical | -5 to 5 | -0 | -0 |
| start | Load over midfoot (cm) | -5 to 10 |  |  |
| end | Knee | 145 to 175 | 160 / 175 | 160 / 175 |
| end | Hip | 70 to 120 | 82 / 177 | 80 / 177 |
| end | Trunk from vertical | 60 to 95 | 78 | 70 |
| end | Upper arm to trunk | 60 to 105 | 77 / 71 | 69 / 62 |
| end | Load over midfoot (cm) | -5 to 15 |  |  |

Angles in degrees: knee, hip and elbow are inside angles (180 is straight); left / right where they differ. Measured on the stills shown.

**Sources.**

- [Single-arm, single-leg Romanian dead lift, ACE Exercise Library](https://www.acefitness.org/education-and-resources/lifestyle/exercise-library/127/single-arm-single-leg-romanian-dead-lift): balance on one leg with the dumbbell in the opposite hand, standing knee slightly bent, back straight, lean forward from the hip, the dumbbell lowers straight in front of the standing leg, the free leg straightens behind with the toes pointing down; pause balanced at the top.
- [Mo et al. 2023, Effects of loading positions on trunk and hip muscle activation during flywheel and dumbbell single-leg Romanian deadlift, Frontiers in Physiology](https://www.frontiersin.org/articles/10.3389/fphys.2023.1264604/full): stance knee held at about 15 degrees of flexion throughout, trunk lowered to about parallel with the floor; dumbbell held in the opposite hand (contralateral) or same hand; gluteus maximus and biceps femoris most active, gluteus maximus higher with the contralateral hold.
- [Dumbbell Romanian deadlift, NASM Exercise Library](https://www.nasm.org/resource-center/exercise-library/dumbbell-romanian-deadlift): hinge by pushing the hips back with a neutral spine and slight knee bend, lower to about mid-shin or just above, spine position before depth; faults are rounding, too much knee bend (becomes a squat), momentum; hamstrings and glutes primary.
- [Lee et al. 2018, An electromyographic and kinetic comparison of conventional and Romanian deadlifts, J Exerc Sci Fit (PMC)](https://pmc.ncbi.nlm.nih.gov/articles/PMC6323186/): two-legged RDL performed with about 15 degrees of target knee flexion; at the bottom hip flexion about 80 and knee flexion about 34 degrees (mean), used here to bound the hinge.

**Where the sources disagree.**

- Dumbbell hand: ACE uses the opposite hand; Mo et al. test both. Chosen: opposite hand (contralateral), the common coaching standard and the higher glute demand.
- Depth: Mo et al. trunk parallel to the floor; NASM mid-shin (two-legged). Chosen: trunk 60 to 90 from vertical, stopping when the back would round.
- Knee bend: 15 degrees in Mo et al.; 34 at the bottom of the two-legged study. Chosen: soft knee, about 10 to 35 flexion (inside 145 to 170).

![Single-leg dumbbell RDL: man top, woman bottom](coach-review/single-leg-rdl.png)

### Dumbbell bent-over row (`dumbbell-row`)

**Points the spec marks coach to check:** trunk range 45 to 85 (sources split between about 45 and parallel); knee range; hip range (follows from trunk and knee); shoulder angles: start roughly equals trunk lean with arms hanging; end upper arm in line with or just behind the trunk, measured unsigned; load_fwd_cm.

**Spec.**

- Start position: Feet hip to shoulder width, knees softly bent, hinged at the hips with a flat back, trunk about 60 to 75 degrees forward. A dumbbell in each hand, palms facing, arms hanging straight down under the shoulders. Shoulder blades set, neck neutral, eyes to the floor a little ahead of the feet. Dumbbells over the mid-foot to just in front of it.
- End position: Same hinge and leg position (no standing up). Elbows driven back and up close to the sides, bent about 70 to 100 degrees, dumbbells at the lower ribs or upper abdomen, upper arms in line with or just behind the trunk. Shoulder blades squeezed together. Back still flat.

| Position | Joint | Spec | Man | Woman |
| --- | --- | --- | --- | --- |
| start | Knee | 140 to 175 | 150 | 150 |
| start | Hip | 75 to 135 | 82 | 82 |
| start | Trunk from vertical | 45 to 85 | 62 | 62 |
| start | Elbow | 160 to 180 | 174 | 174 |
| start | Upper arm to trunk | 40 to 90 | 59 | 59 |
| start | Load over midfoot (cm) | -5 to 12 |  |  |
| end | Knee | 140 to 175 | 150 | 150 |
| end | Hip | 75 to 135 | 82 | 82 |
| end | Trunk from vertical | 45 to 85 | 62 | 62 |
| end | Elbow | 65 to 105 | 66 | 66 |
| end | Upper arm to trunk | 0 to 40 | 34 | 34 |

Angles in degrees: knee, hip and elbow are inside angles (180 is straight); left / right where they differ. Measured on the stills shown.

**Sources.**

- [4 Upper-body Movements for Beginners, ACE](https://www.acefitness.org/resources/everyone/blog/5241/4-upper-body-movements-for-beginners/): dumbbell bent-over row: feet slightly wider than shoulder width, slight knee bend, a dumbbell in each hand with palms facing, hinge at the hips with a straight line from head to hips, pull the dumbbells to the abdomen; advanced version bends until the torso is parallel to the floor.
- [Bent-Over Row, ACE Exercise Library](https://www.acefitness.org/resources/everyone/exercise-library/12/bent-over-row/): barbell version: slight knee bend, bend forward at the hips, back flat, lower until the elbows are completely straight, pull towards the belly button.
- [ACE-Sponsored Research: What Is the Best Back Exercise?, ACE Certified, April 2018](https://www.acefitness.org/continuing-education/certified/april-2018/6959/ace-sponsored-research-what-is-the-best-back-exercise/): bent-over row with slight knee bend, flat back, hinged at the hips; best for erector spinae and among the best for middle and lower trapezius and infraspinatus; lats lower than pull-ups.
- [Dumbbell Row, StrengthLog](https://www.strengthlog.com/dumbbell-row/): back flat and parallel to the ground, neck neutral looking at the floor, drive the elbow up close to the body, pull towards the hip for back emphasis; primary lats, traps, rear delts.

**Where the sources disagree.**

- Trunk angle: ACE advanced and StrengthLog say parallel to the floor (trunk about 90); ACE beginner gives no angle; other coaching uses about 45 degrees. A Baechle and Earle textbook excerpt (seen in a search snippet only, not opened) puts the shoulders 10 to 30 degrees above the hips. Chosen: trunk 45 to 85 degrees from vertical, ideal about 60 to 75.
- Grip: ACE dumbbell version uses palms facing (neutral); the barbell version is overhand. Chosen: neutral grip, palms facing.
- Pull target: abdomen (ACE), belly button (ACE barbell), towards the hip (StrengthLog). Chosen: dumbbells to the lower ribs or upper abdomen, elbows close to the sides.

![Dumbbell bent-over row: man top, woman bottom](coach-review/dumbbell-row.png)

### Dumbbell rear delt fly (`rear-delt-fly`)

**Points the spec marks coach to check:** trunk lower limit 60 (some coach a 45 degree hinge); hip 80 to 125; knee 150 to 175; start shoulder 55 to 100 depends on trunk angle.

**Spec.**

- Start position: - Standing, feet hip width, knees soft (inside 150 to 175), hinged at the hips to a flat back 60 to 90 from vertical. - Arms hang straight down under the shoulders, dumbbells together, palms facing, elbows slightly bent (150 to 170). - Shoulder angle (upper arm to trunk line) about 55 to 100, depending on the trunk angle. - Head in line with the spine, gaze to the floor.
- End position: - Arms raised out to the sides in a wide arc until the upper arms are level with the shoulders and perpendicular to the trunk, dumbbells in line with the shoulders (not behind the head), shoulder blades squeezed. - Elbow bend unchanged (150 to 170). - Shoulder angle about 75 to 100 (arm perpendicular to the trunk, now out to the side). - Trunk and legs unchanged, no lifting of the chest. Note for the checker: in the house shoulder convention the start and end shoulder angles are similar (arm perpendicular to the trunk both times). The real change is horizontal abduction: from arms hanging together under the chest to arms out to the sides at shoulder height.

| Position | Joint | Spec | Man | Woman |
| --- | --- | --- | --- | --- |
| start | Knee | 145 to 175 | 155 | 155 |
| start | Hip | 75 to 125 | 84 | 84 |
| start | Trunk from vertical | 45 to 90 | 66 | 66 |
| start | Elbow | 150 to 170 | 166 | 166 |
| start | Upper arm to trunk | 55 to 100 | 60 | 59 |
| end | Knee | 145 to 175 | 155 | 155 |
| end | Hip | 75 to 125 | 84 | 84 |
| end | Trunk from vertical | 45 to 90 | 66 | 66 |
| end | Elbow | 150 to 170 | 166 | 166 |
| end | Upper arm to trunk | 75 to 100 | 85 | 85 |

Angles in degrees: knee, hip and elbow are inside angles (180 is straight); left / right where they differ. Measured on the stills shown.

**Sources.**

- [Dynamite Delts: ACE Research Identifies Top Shoulder Exercises, ACE ProSource 2015](https://www.acefitness.org/continuing-education/prosource/research-special-issue-2015/5320/dynamite-delts-ace-research-identifies-top-shoulder-exercises/): seated rear lateral raise was the top rear deltoid exercise (about 73 percent MVC); bent over with a flat back, raise the dumbbells out to the sides until the elbows reach shoulder height with the arms perpendicular to the torso, keep a fixed elbow bend of about 10 to 30 degrees, lower slowly.
- [Incline Reverse Fly, ACE Exercise Library](https://www.acefitness.org/resources/everyone/exercise-library/34/incline-reverse-fly/): arms hang with elbows slightly bent and palms facing; raise up and out until the arms are near shoulder height with the dumbbells in line with or slightly in front of the ears; squeeze the shoulder blades; faults: arching the back and raising the weights behind the head (shifts work to the lats).
- [Effect of hand position on EMG activity of the posterior shoulder musculature during a horizontal abduction exercise (Schoenfeld et al. 2013, J Strength Cond Res 27(10):2644-9), abstract via Europe PMC](https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=%22hand%20position%22%20%22posterior%20shoulder%22%20horizontal%20abduction%20Schoenfeld&resultType=core&format=json): a neutral grip produced more posterior deltoid and infraspinatus activity than a pronated grip during horizontal abduction.
- [Kneeling Reverse Fly, ACE Exercise Library](https://www.acefitness.org/resources/everyone/exercise-library/128/kneeling-reverse-fly/): shoulder blades down and back held throughout, no low-back arch (cable version, used for cues only).

**Where the sources disagree.**

- Trunk angle: ACE coaching wants the trunk near parallel to the floor so the arms move in true horizontal abduction; the ACE research version is seated with the chest on the thighs; many gyms use a 45 degree hinge. Chosen: 60 to 90 from vertical, target near horizontal. Coach to check the lower limit.
- Elbow: slight fixed bend (ACE 10 to 30 degrees, inside 150 to 170) versus straight. Chosen: fixed slight bend.
- Grip: neutral (palms facing) is supported by the Schoenfeld study and ACE. Chosen: neutral.

![Dumbbell rear delt fly: man top, woman bottom](coach-review/rear-delt-fly.png)

### Hamstring walkout (`hamstring-walkout`)

**Points the spec marks coach to check:** trunk ranges; end hip 150 to 180; start knee 80 to 110.

**Spec.**

- Start position: - Supine, shoulders and head on the floor, arms by the sides palms down, feet hip width with heels close to the buttocks, toes up. - Bridge held: shoulders, hips and knees in a line (hip 165 to 180), knee 80 to 110, neutral spine (no rib flare or lumbar arch). - Trunk about -105 to -125 (hips above the shoulders).
- End position: - Heels walked out until the knees are almost straight (145 to 175), heels on the floor, toes up. - Hips still lifted, buttocks off the floor; trunk about -92 to -112; neutral spine.

| Position | Joint | Spec | Man | Woman |
| --- | --- | --- | --- | --- |
| start | Knee | 80 to 110 | 101 | 102 |
| start | Hip | 165 to 180 | 179 | 178 |
| start | Trunk from vertical | -125 to -105 |  |  |
| end | Knee | 145 to 175 | 158 | 157 |
| end | Hip | 150 to 180 | 169 | 170 |
| end | Trunk from vertical | -112 to -92 |  |  |

Angles in degrees: knee, hip and elbow are inside angles (180 is straight); left / right where they differ. Measured on the stills shown.

**Sources.**

- [Hamstring walkout, Physitrack (physiotherapy exercise library)](https://au.physitrack.com/home-exercise-video/hamstring-walkout): lie on the back, knees bent, feet flat and hip width; lift into a bridge with shoulders, hips and knees in a straight line; weight in the heels, walk the feet away one at a time until the knees are almost straight, hips as high as possible, upper body relaxed; walk back.
- [Hamstring Walkouts guide, Fitness Volt (P. Dale)](https://fitnessvolt.com/hamstring-walkouts-guide/): arms by the sides without pressing down, toes pulled up and heels pressed down, small steps out until the legs are almost straight, never let the buttocks touch the floor, do not over-arch the lower back. Primary: hamstrings and glutes.
- [Building a Better Gluteal Bridge, Lehecka et al., Int J Sports Phys Ther 2017 (PMC)](https://pmc.ncbi.nlm.nih.gov/articles/PMC5534144): bridge with the hip extended to neutral; at 90 degrees knee flexion biceps femoris activity was about 75% MVIC, falling to about 23% at 135 degrees, while glute activity stayed similar.
- [Effects of knee flexion angles on joint and muscle force during bridging, Takeshita et al., J Healthc Eng 2022 (PMC)](https://pmc.ncbi.nlm.nih.gov/articles/PMC9168199): bridges at 60, 90 and 120 degrees knee flexion (goniometer), pelvis raised to maximal hip extension; biceps femoris force rises sharply as the knee straightens. This is why walking the heels out loads the hamstrings.

**Where the sources disagree.**

- How high the hips stay at the far point: Physitrack says as high as possible; Fitness Volt only says the buttocks must not touch the floor. With nearly straight knees the hips must drop somewhat. Chosen: hips clearly off the floor, body roughly straight from shoulders to knees, hip 150 to 180 at the far point (coach to check).
- Start knee angle: not given by the walkout sources; standard bridge in both studies is 90 degrees. Chosen: 80 to 110.

![Hamstring walkout: man top, woman bottom](coach-review/hamstring-walkout.png)

### Single-leg glute bridge (`single-leg-bridge`)

**Points the spec marks coach to check:** start hip 115 to 145; end trunk -135 to -110 (head lower than hips); start knee 65 to 100.

**Spec.**

- Start position: Lying on the back, head and shoulders on the floor, neutral spine with abdominals braced, head resting neutral. Working foot flat on the floor about hip width from the midline, heel about 25 to 35 cm from the buttock so the knee is bent about 65 to 100 degrees, knee pointing up in line with the foot. Free leg straight, lifted so its thigh is level with the working thigh. Hips on or just above the floor (hip angle about 115 to 145). Arms by the sides.
- End position: Hips driven up through the working heel until shoulders, hip and working knee form a straight line (hip angle about 165 to 180, not past it). Working knee about 80 to 110 degrees, shin near vertical. Pelvis level, both hip bones the same height. Free leg still straight and in line with the working thigh. Upper back and shoulders stay on the floor; ribs down, no low-back arch; head relaxed on the floor.

| Position | Joint | Spec | Man | Woman |
| --- | --- | --- | --- | --- |
| start | Knee | 45 to 100 | 180 / 54 | 180 / 56 |
| start | Hip | 115 to 145 | 98 | 105 |
| start | Trunk from vertical | -95 to -85 | -88 | -89 |
| end | Knee | 65 to 100 | 180 / 72 | 180 / 74 |
| end | Hip | 165 to 180 | 178 | 178 |
| end | Trunk from vertical | -135 to -110 |  |  |

Angles in degrees: knee, hip and elbow are inside angles (180 is straight); left / right where they differ. Measured on the stills shown.

**Sources.**

- [Gluteal and hamstring activation in modified single-leg bridge positions (study of knee angle in the single-leg bridge), PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC5534144): traditional single-leg bridge with the bridging knee at 90 degrees of flexion, foot flat, non-bridging knee fully extended with the hip in neutral, arms folded, hips raised to neutral extension (0 degrees); EMG about 51% MVIC gluteus maximus, 58% gluteus medius, 75% biceps femoris.
- [Glute Bridge Single Leg Progression, ACE Exercise Library](https://www.acefitness.org/education-and-resources/lifestyle/exercise-library/145/glute-bridge-single-leg-progression): lie on the back, working foot flat near the midline, brace to keep the low back from arching, drive through the heel with the glute, do not lift the hips too high; ACE's version holds the free knee to the chest.
- [How to do a single-leg bridge, Hinge Health (clinical exercise guide)](https://www.hingehealth.com/gb/en/resources/articles/leg-bridge/): knees bent, feet on the floor, lift one knee to tabletop, press through the planted foot, keep the hips square, draw the abdominals in to stop the back arching; gluteus maximus primary with hamstrings.
- PMC5080170 (bridge knee angle and gluteus maximus activity) appeared in search but was not opened, so it is not cited.

**Where the sources disagree.**

- Free leg: straight and extended in line with the thigh (the PMC study), knee hugged to the chest (ACE), or tabletop with knee bent (Hinge Health). Chosen: the most common gym version, free leg straight with its thigh level with the working thigh, so the hip is in neutral at the top.
- Arms: folded on the chest (study) or on the floor at the sides (ACE). Chosen: arms on the floor by the sides, palms down or up.
- Height: The PMC study uses neutral hip extension; ACE warns against lifting too high. Both agree: stop at a straight line from shoulder to knee, no arching.

![Single-leg glute bridge: man top, woman bottom](coach-review/single-leg-bridge.png)

### Dumbbell thruster (`thruster-db`)

**Points the spec marks coach to check:** squat bottom angle ranges (sources give depth only as hip crease below knee); rack elbow 20 to 60 and shoulder 10 to 70.

**Spec.**

- Start position: - Standing tall: knee and hip at least 170, trunk within 5 of vertical, neutral spine, head neutral, eyes forward. - Feet about shoulder-width, toes slightly out. - Dumbbells resting on the front of the shoulders, palms facing each other: elbow 20 to 60, shoulder 10 to 70 (elbows in front of and below the shoulders). - Load over the midfoot from the side: load_fwd_cm -5 to 10.
- End position: - Standing tall, fully extended: knee and hip at least 170, trunk within 5 of vertical, neutral spine (no lean back). - Arms locked overhead: elbow 165 to 180, shoulder 160 to 180, biceps by the ears, dumbbells over the shoulders, hips and midfoot (load_fwd_cm -8 to 8), palms facing in or forward.

| Position | Joint | Spec | Man | Woman |
| --- | --- | --- | --- | --- |
| start | Knee | 170 to 180 | 175 | 175 |
| start | Hip | 170 to 180 | 173 | 175 |
| start | Trunk from vertical | -5 to 5 | 3 | 3 |
| start | Elbow | 20 to 70 | 31 | 30 |
| start | Upper arm to trunk | 10 to 70 | 40 | 25 |
| start | Load over midfoot (cm) | -5 to 10 |  |  |
| middle | Knee | 45 to 95 | 55 | 54 |
| middle | Hip | 40 to 90 | 58 | 60 |
| middle | Trunk from vertical | 15 to 45 | 25 | 24 |
| middle | Shin from vertical | 15 to 45 | 28 | 31 |
| end | Knee | 170 to 180 | 175 | 175 |
| end | Hip | 170 to 180 | 173 | 174 |
| end | Trunk from vertical | -5 to 5 | 3 | 3 |
| end | Elbow | 165 to 180 | 173 | 173 |
| end | Upper arm to trunk | 160 to 180 | 167 | 165 |
| end | Load over midfoot (cm) | -8 to 8 |  |  |

Angles in degrees: knee, hip and elbow are inside angles (180 is straight); left / right where they differ. Measured on the stills shown.

**Sources.**

- [Squat to Overhead Press, ACE Exercise Library (dumbbells)](https://acefitness.org/resources/everyone/exercise-library/357/squat-to-overhead-press): dumbbells in front of each shoulder, palms facing each other, elbows close to the body; push the hips back and squat until the hips are below the knees, back straight, weights kept on the shoulders; drive up and press overhead in one motion; return the weights to the shoulders.
- [Front Squat to Overhead Press, ACE Exercise Library (barbell)](https://www.acefitness.org/resources/everyone/exercise-library/315/front-squat-to-overhead-press/): load on the front of the shoulders, back straight in the squat, press through the feet to stand and quickly extend the arms overhead.
- [The Thruster, CrossFit Essentials](https://www.crossfit.com/essentials/the-thruster): feet about shoulder-width, toes slightly out; hip crease below the top of the knee; lumbar curve kept; knees track over the feet; heels down until hips and knees are fully extended; legs drive the load off the shoulders, then the arms press in a straight line; lockout with arms and knees straight, load over the hips and ankles; faults: pressing early, heels lifting early, knees caving, losing the lumbar curve.
- [Back squat quality criteria, Iljinaite et al. 2024, Int J Sports Phys Ther (PMC full text)](https://pmc.ncbi.nlm.nih.gov/articles/PMC11534159/): neutral lumbar spine, trunk not leaning excessively, tibia roughly parallel to the trunk, hip-knee-ankle in line from the front, feet flat; depth target thighs at least parallel.

**Where the sources disagree.**

- Depth: ACE and CrossFit both say hips below the knees; some popular guides say "as deep as comfortable". Chosen: hip crease below the knee (knee 50 to 95).
- Press timing: ACE says stand and press at the same time; CrossFit says the legs finish extending first, then the arms press. Chosen: legs drive, arms finish the press after hip extension (no press from the squat).
- Rack: ACE has elbows close to the body, CrossFit (barbell) high elbows. For dumbbells chosen: dumbbells on the front of the shoulders, palms in, elbows forward and down.

![Dumbbell thruster: man top, woman bottom](coach-review/thruster-db.png)

### Rear-foot-elevated split squat (bench) (`split-squat`)

**Points the spec marks coach to check:** trunk [0, 30]: Arakawa's lean axis is not stated; read as from horizontal; start knee and hip from 165, not 170: the front leg stands nearly straight with the rear foot on the bench; rear knee about 80 to 110 at the bottom, just above the floor: not measured.

**Spec.**

- Start position: Standing on the front leg, rear foot laces-down on a knee-height bench about one long stride behind. Front knee and hip nearly straight (at least 165), trunk vertical or a few degrees forward, neutral spine, head level. Dumbbells hanging at the sides, arms straight, roughly over the front foot. Front foot flat, toes forward.
- End position: Front thigh about parallel to the floor, front knee about 90 (inside 70 to 100) and over the midfoot to toes, front shin leaning forward 15 to 40, heel down. Rear knee bent and just above the floor, under or slightly behind the hip. Trunk leaning slightly forward (0 to 30), neutral spine, chest up, head level. Dumbbells still hanging straight at the sides.

| Position | Joint | Spec | Man | Woman |
| --- | --- | --- | --- | --- |
| start | Knee | 165 to 180 | 172 / 113 | 172 / 116 |
| start | Hip | 165 to 180 | 171 / 169 | 171 / 167 |
| start | Trunk from vertical | -5 to 10 | 1 | 1 |
| end | Knee | 60 to 105 | 72 / 52 | 78 / 57 |
| end | Hip | 70 to 115 | 83 / 171 | 89 / 170 |
| end | Trunk from vertical | 0 to 30 | 14 | 14 |
| end | Shin from vertical | 15 to 40 | 25 / -134 | 25 / -128 |

Angles in degrees: knee, hip and elbow are inside angles (180 is straight); left / right where they differ. Measured on the stills shown.

**Sources.**

- [Bulgarian split squat, NASM Exercise Library](https://www.nasm.org/resource-center/exercise-library/bulgarian-split-squat): rear foot on a bench, toes down, dumbbells at the sides, upright posture, lower by bending the front knee and hip until the front thigh is about parallel, chest up, weight over the front leg; faults are excess forward lean, front knee caving, shallow depth; primary quadriceps and glutes.
- [Bulgarian split squat, ACE Exercise Library](https://acefitness.org/education-and-resources/lifestyle/exercise-library/366/bulgarian-split-squat): rear foot on a bench or box about knee height, back straight, lower the rear knee toward the floor, drive through the front foot; ACE's version holds one dumbbell at the chest.
- [Mackey and Riemann 2021, Biomechanical differences between the Bulgarian split-squat and back squat, Int J Exerc Sci (PMC)](https://pmc.ncbi.nlm.nih.gov/articles/PMC8136570): rear box at the height of the base of the kneecap, lead foot placed so the kneecap is over the toes at parallel, target about 90 degrees knee flexion, measured mean 96 degrees knee flexion at the bottom.
- [Arakawa et al. 2025, Rear leg-derived moment contributes to resistance against hip extension in Bulgarian split squats, Int J Exerc Sci (PMC)](https://pmc.ncbi.nlm.nih.gov/articles/PMC12408075): 40 cm box, stance 100 to 130 percent of leg length; with natural lean at the bottom the front hip joint angle is about 89 to 96 degrees (180 = anatomical) and the front shank leans forward about 29 to 33 degrees; the trunk forward lean value is about 77 (reduced lean about 87), which reads as measured from the horizontal, so about 13 degrees from vertical.

**Where the sources disagree.**

- Load: NASM dumbbells at the sides, ACE a single dumbbell at the chest. Chosen: a dumbbell in each hand at the sides (the app lists "dumbbell" and this is the more common form).
- Trunk: NASM "upright"; research shows a natural forward lean of about 10 to 15 degrees and that more lean shifts work to the hip. Chosen: slight forward lean, 0 to 30 from vertical.
- Bench height: knee height (ACE, Mackey) versus 40 cm (Arakawa). Chosen: about knee height.

![Rear-foot-elevated split squat (bench): man top, woman bottom](coach-review/split-squat.png)

### Seated dumbbell press (`seated-dumbbell-press`)

**Points the spec marks coach to check:** trunk lean back range (depends on backrest angle); hip and knee seated ranges; end shoulder lower limit 155.

**Spec.**

- Start position: Seated on a bench with an upright backrest, head, upper back and buttocks against the pad, feet flat on the floor about hip width, knees about 90 degrees. Dumbbells at shoulder height just outside the shoulders, palms forward, forearms vertical, elbows about 90 degrees and slightly in front of the body, wrists straight. Shoulder blades down and back, core braced, small natural lumbar curve, head neutral, eyes forward.
- End position: Dumbbells pressed overhead until the arms are straight or nearly straight, finishing over the shoulders (slightly inward, not touching hard). Wrists stacked over the elbows. Body still against the bench, no extra low-back arch, head neutral.

| Position | Joint | Spec | Man | Woman |
| --- | --- | --- | --- | --- |
| start | Knee | 75 to 110 | 92 | 92 |
| start | Hip | 80 to 115 | 92 | 92 |
| start | Trunk from vertical | -15 to 2 | 0 | 0 |
| start | Elbow | 70 to 105 | 82 | 87 |
| start | Upper arm to trunk | 65 to 100 | 72 | 73 |
| end | Knee | 75 to 110 | 92 | 92 |
| end | Hip | 80 to 115 | 92 | 92 |
| end | Trunk from vertical | -15 to 2 | 0 | 0 |
| end | Elbow | 160 to 180 | 175 | 175 |
| end | Upper arm to trunk | 155 to 180 | 171 | 170 |

Angles in degrees: knee, hip and elbow are inside angles (180 is straight); left / right where they differ. Measured on the stills shown.

**Sources.**

- [Seated Overhead Press, ACE Exercise Library](https://www.acefitness.org/resources/everyone/exercise-library/45/seated-overhead-press/): dumbbells; head, shoulders and buttocks on the bench, feet flat, core braced, shoulder blades down and back; dumbbells at shoulder level, palms forward, shoulder width or slightly wider, wrists neutral; press overhead until the elbows are fully extended, elbows pointed a little in front for comfort; do not arch the low back.
- [Seated Dumbbell Shoulder Press, StrengthLog](https://www.strengthlog.com/seated-dumbbell-shoulder-press/): bench with a raised backrest, back pressed against it, dumbbells start at the shoulders, press to full arm extension without locking, no excessive low-back arch; primary front deltoids, secondary triceps and lateral deltoids.
- [Dicus et al. 2018, Stability of resistance training implement alters EMG activity during the overhead press, Int J Exerc Sci, PMC6033506](https://pmc.ncbi.nlm.nih.gov/articles/PMC6033506): start position shoulder abducted 90 degrees, forearm vertical, elbow 90 degrees, neutral spine; dumbbell anterior deltoid activity about 63% MVIC.

**Where the sources disagree.**

- Lockout: ACE says fully extended; StrengthLog says do not lock. Chosen: elbows 160 to 180.
- Elbow position at the start: Dicus uses 90 degrees of pure abduction (elbows out to the side); ACE points the elbows slightly forward for comfort. Chosen: elbows out and slightly forward (about 30 degrees in front of the frontal plane), upper arms about level with the shoulders.
- Backrest angle: not given by any source. Common coaching uses an upright or near-upright backrest (about 75 to 90 degrees). Chosen: near upright, trunk 0 to 15 degrees leaning back.

![Seated dumbbell press: man top, woman bottom](coach-review/seated-dumbbell-press.png)

### Chest-supported DB row (`chest-supported-row`)

**Points the spec marks coach to check:** end elbow 60 to 110; end shoulder 0 to 45; start shoulder 35 to 70 (arm vertical against a 45 to 60 degree trunk).

**Spec.**

- Start position: - Lying chest down on a bench inclined 30 to 45 degrees, chest and belly on the pad, chin just over the top of the pad. Feet on the floor behind, legs nearly straight or slightly bent. - Arms hanging straight down from the shoulders, elbows straight, neutral grip (palms facing in). Shoulder blades allowed to slide forward. - Spine neutral, head in line with the trunk.
- End position: - Elbows pulled back past the trunk, dumbbells at the lower ribs. Elbows bent about 60 to 110 degrees. - Upper arms close to the sides (about 0 to 45 degrees from the trunk line), shoulder blades squeezed together and down. - Chest still on the pad, neck neutral.

| Position | Joint | Spec | Man | Woman |
| --- | --- | --- | --- | --- |
| start | Trunk from vertical | 42 to 63 | 45 | 45 |
| start | Elbow | 160 to 180 | 174 | 174 |
| start | Upper arm to trunk | 35 to 70 | 39 | 41 |
| end | Trunk from vertical | 42 to 63 | 45 | 45 |
| end | Elbow | 60 to 115 | 101 | 100 |
| end | Upper arm to trunk | 0 to 45 | 36 | 37 |

Angles in degrees: knee, hip and elbow are inside angles (180 is straight); left / right where they differ. Measured on the stills shown.

**Sources.**

- [Chest-Supported Row, Garage Gym Reviews (Ravi Davda, CPT; verified by Erin Chancer, NASM CNC)](https://www.garagegymreviews.com/chest-supported-row): bench at 30 to 45 degrees, chest firmly on the pad, feet flat, neutral grip, arms fully extended at the start, retract the shoulder blades then row towards the hips; faults: chest lifting off, dropping the weights, bench set too high or low; lats, rhomboids, trapezius, rear delts, biceps.
- [Dumbbell Incline Bench Row, Catalyst Athletics](https://catalystathletics.com/exercise/824/Dumbbell-Incline-Bench-Row/): chest down on an incline bench, arms hanging at full length, row the elbows back as far as possible while squeezing the shoulder blades back and down.
- [Rowing, Stronger by Science](https://www.strongerbyscience.com/rowing/): elbows tucked (0 to 30 degrees from the trunk) bias shoulder extension and the lats; flared (60 to 90) bias horizontal extension and rear delts; 45 splits both; start from protracted shoulder blades and finish fully retracted for the upper back.

**Where the sources disagree.**

- Bench angle: 30 degrees (Peloton coach quoted in search) vs 45 degrees (others). Chosen: 30 to 45 degrees, so the trunk is 45 to 60 degrees forward of vertical.
- Elbow path: tucked towards the hips (Garage Gym Reviews) vs flared for the upper back. Chosen: neutral grip, elbows about 30 to 45 degrees from the trunk, pulled towards the lower ribs.

![Chest-supported DB row: man top, woman bottom](coach-review/chest-supported-row.png)

### Cable chest fly (`cable-chest-fly`)

**Points the spec marks coach to check:** elbow 145 to 172; start shoulder 65 to 100; end shoulder 40 to 90; trunk 0 to 20.

**Spec.**

- Start position: - Staggered stance between the pulleys, a step forward, knees soft (160 to 180), hips nearly straight, trunk 0 to 20 forward, neutral spine, head neutral. - Arms out to the sides, about shoulder height or a little below, slightly behind the chest line, elbows softly bent (about 150 to 170), palms facing forward.
- End position: - Hands together in front of the lower chest, arms in a hugging arc, the same elbow bend as the start. - Trunk, hips and legs unchanged.

| Position | Joint | Spec | Man | Woman |
| --- | --- | --- | --- | --- |
| start | Knee | 160 to 180 | 170 | 170 |
| start | Hip | 155 to 180 | 170 / 172 | 170 |
| start | Trunk from vertical | 0 to 20 | 3 | 3 |
| start | Elbow | 140 to 175 | 165 | 165 |
| start | Upper arm to trunk | 65 to 100 | 79 | 79 |
| end | Knee | 160 to 180 | 170 | 170 |
| end | Hip | 155 to 180 | 170 / 172 | 170 |
| end | Trunk from vertical | 0 to 20 | 3 | 3 |
| end | Elbow | 140 to 175 | 163 | 164 |
| end | Upper arm to trunk | 40 to 90 | 84 | 84 |

Angles in degrees: knee, hip and elbow are inside angles (180 is straight); left / right where they differ. Measured on the stills shown.

**Sources.**

- [Standing Chest Fly, ACE Exercise Library](https://www.acefitness.org/resources/everyone/exercise-library/160/standing-chest-fly/): pulleys slightly above shoulder height, step forward with the arms outstretched to the sides, elbows slightly bent, bring the hands together in front of the body, pause, return slowly. Target: chest.
- [Standing Decline Cable Flyes, ACE Exercise Library](https://www.acefitness.org/education-and-resources/lifestyle/exercise-library/161/standing-decline-cable-flyes): staggered stance, torso vertical, abdominals braced, no low-back arch, slight fixed elbow bend, neutral wrists, hands meet below chest level; do not lean forward as it raises shoulder stress.
- [Standing Cable Chest Fly, StrengthLog](https://www.strengthlog.com/standing-cable-chest-fly/): handles at the top of the cable cross, step forward so the pulleys are slightly behind, staggered or parallel stance, slight forward lean, keep the same slight elbow bend, hands meet in front of the chest; faults: turning it into a press, momentum. Primary chest, secondary front delts.
- [Try this move: cable fly, Human Kinetics excerpt from M.A.X. Muscle Plan 2.0 (B. Schoenfeld)](https://us.humankinetics.com/blogs/excerpt/try-this-move-cable-fly): high pulley, staggered stance, slight bend forward at the waist, torso rigid, elbows slightly bent and fixed, arms start out to the sides roughly parallel to the floor, pull down and across in a semicircle until the hands meet at waist level.

**Where the sources disagree.**

- Trunk: ACE wants the torso vertical; StrengthLog and Schoenfeld use a slight forward lean. Chosen: upright to a slight lean, 0 to 20 degrees.
- Pulley height and finish: slightly above shoulder with hands meeting in front of the chest (ACE standing fly) versus high pulley with hands meeting at waist (Schoenfeld). Chosen: pulleys above shoulder height, hands meeting in front of the lower chest.
- Symmetry (corrected 19 December 2026, approved by Yusuf): every source here sets a staggered stance (ACE Standing Decline Cable Flyes, StrengthLog Standing Cable Chest Fly, Human Kinetics / Schoenfeld cable fly), so the legs are not a mirror pair. Left and right are checked for the arms only.

![Cable chest fly: man top, woman bottom](coach-review/cable-chest-fly.png)

### Dumbbell pullover (`db-pullover`)

**Points the spec marks coach to check:** elbow 150 to 178 (slight fixed bend); end shoulder 155 to 180; hip 145 to 180 with feet on the floor.

**Spec.**

- Start position: Lying lengthwise on a flat bench, head, upper back and glutes on the bench, feet flat on the floor about hip width, knees bent about 80 to 110 degrees. Neutral spine with ribs down. One dumbbell held over the chest (above the lower part of the sternum) with both hands cupping the top plate, arms vertical (shoulder about 80 to 100), elbows slightly bent and locked in that bend. Head resting on the bench, eyes up.
- End position: Dumbbell lowered in an arc behind the head until the upper arms are about level with the ears and in line with the trunk (shoulder about 155 to 180), elbows still with the same slight bend. The weight sits behind and slightly below the top of the head, not far below bench level. Ribs stay down: the lower back does not arch off the bench, hips stay on the bench.

| Position | Joint | Spec | Man | Woman |
| --- | --- | --- | --- | --- |
| start | Knee | 80 to 110 | 90 | 90 |
| start | Hip | 145 to 180 | 175 | 176 |
| start | Trunk from vertical | -95 to -85 | -91 | -89 |
| start | Elbow | 150 to 178 | 168 | 168 |
| start | Upper arm to trunk | 80 to 100 | 81 | 82 |
| end | Knee | 80 to 110 | 90 | 90 |
| end | Hip | 145 to 180 | 176 | 176 |
| end | Trunk from vertical | -95 to -85 | -92 | -89 |
| end | Elbow | 150 to 178 | 168 | 168 |
| end | Upper arm to trunk | 135 to 180 | 162 | 168 |

Angles in degrees: knee, hip and elbow are inside angles (180 is straight); left / right where they differ. Measured on the stills shown.

**Sources.**

- [Lying Pullovers, ACE Exercise Library](https://www.acefitness.org/resources/everyone/exercise-library/37/lying-pullovers): lie face up on a bench, feet on the floor, arms straight above the chest, move the arms up and back over the head under control, then pull back to above the chest.
- [Pullover with barbell or dumbbell does not change muscle activation, Revista Brasileira de Medicina do Esporte (SciELO)](https://www.scielo.br/j/rbme/a/hgLVvr5bbPXfTmnJFrjmDFy/): supine on a flat bench, feet on the floor, glutes, upper back and head on the bench; start with arms extended vertically above the shoulders, lower the load behind the head by shoulder flexion, return over the chest; 2 s down, 2 s up; pectoralis major more active than latissimus dorsi, long head of triceps highly active; dumbbell and barbell equal.
- [Pullover versus pulldown across shoulder angles, PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC9362894): supine on a flat bench, elbows extended; shoulder flexion measured from the arm by the side (0) to overhead (180); pectoralis major activity peaks between about 90 and 135 degrees of shoulder flexion, and the pullover produces relatively high force at 135 and 180 degrees.
- ExRx and the NSCA pages could not be read (HTTP 403), so they are not cited.

**Where the sources disagree.**

- Implement and grip: ACE uses two dumbbells, palms facing; the classic gym version and the SciELO study use one dumbbell held in both hands. Chosen: one dumbbell held vertically with both palms cupping the inner plate (the app names one dumbbell).
- Elbows: ACE and the PMC study keep them straight; most coaching uses a slight fixed bend to spare the elbow. Chosen: slight fixed bend, elbow inside angle about 150 to 175, unchanged through the rep.
- Bench orientation: lengthwise (both studies, ACE) versus across the bench with only the upper back supported (older bodybuilding style). Chosen: lengthwise, as in all three sources.

![Dumbbell pullover: man top, woman bottom](coach-review/db-pullover.png)

### Reverse lunge (`reverse-lunge`)

**Points the spec marks coach to check:** end trunk [0, 20] and front ankle [0, 25]: not measured in a source; rear knee about 80 to 110 (no checker key, describe in the pose).

**Spec.**

- Start position: Standing tall, feet hip width, knees and hips straight, trunk vertical. A dumbbell in each hand, arms hanging by the sides, palms in, dumbbells beside the thighs over the midfoot. Shoulders down, head neutral, eyes forward.
- End position: One foot has stepped straight back (about two foot lengths), landing on the ball of the foot, still hip width from the front foot. Front (working) leg: whole foot flat, knee about 90 degrees over the middle of the foot, shin near vertical, thigh about level with the floor. Rear leg: knee just above the floor directly under or slightly behind the hip, rear knee about 80 to 110 degrees, rear thigh near vertical. Trunk upright or a slight forward lean, spine neutral, chest up. Dumbbells hang straight down by the sides. Numbers below are for the front leg.

| Position | Joint | Spec | Man | Woman |
| --- | --- | --- | --- | --- |
| start | Knee | 170 to 180 | 177 | 177 |
| start | Hip | 170 to 180 | 178 | 178 |
| start | Trunk from vertical | -5 to 5 | 1 | 1 |
| start | Load over midfoot (cm) | -5 to 5 |  |  |
| end | Knee | 70 to 105 | 76 / 92 | 82 / 93 |
| end | Hip | 75 to 115 | 81 / 178 | 87 / 175 |
| end | Trunk from vertical | 0 to 25 | 3 | 3 |
| end | Shin from vertical | 0 to 30 | 8 / 88 | 8 / 85 |

Angles in degrees: knee, hip and elbow are inside angles (180 is straight); left / right where they differ. Measured on the stills shown.

**Sources.**

- [Reverse Lunge, ACE Exercise Library](https://www.acefitness.org/education-and-resources/lifestyle/exercise-library/319/reverse-lunge): feet hip width, step back slowly, push back into the front hip and lower the back knee towards the floor, chest lifted, front knee stays over the front foot, press through the front foot to return.
- [5 Lunge Variations for Leaner Legs, ACE](https://www.acefitness.org/resources/everyone/blog/6971/5-lunge-variations-for-leaner-legs/): step back and lower the back knee towards the floor until both knees are at about 90 degrees; core engaged, torso tall.
- [Kinetic comparison of single-leg squat, forward lunge and reverse lunge, J Athl Train 2015 (PMC full text)](https://pmc.ncbi.nlm.nih.gov/articles/PMC4641539/): reverse lunge as deep as possible, front leg peak hip flexion 99 plus or minus 7 degrees and peak knee flexion about 115 degrees; reverse lunge has lower knee demand than the forward lunge.
- [Reverse Lunge with Rotation, ACE Exercise Library](https://www.acefitness.org/education-and-resources/lifestyle/exercise-library/360/reverse-lunge-with-rotation): dumbbell version of the step back, back straight, rear knee almost to the ground.

Note: ExRx could not be loaded (403).

**Where the sources disagree.**

- Depth: ACE says both knees at about 90 degrees with the back knee near the floor; the J Athl Train study lunged as deep as possible (front knee inside angle about 65). Chosen: front knee about 90 degrees, accept 70 to 105.
- Trunk: ACE barbell version says "push back into your hip" (small forward lean) and "chest lifted"; the blog says torso tall. Chosen: upright to about 20 degrees forward lean.
- Stance: feet together (ACE blog) versus hip width (ACE library). Chosen: hip width, and the step back keeps that width (no tightrope).

![Reverse lunge: man top, woman bottom](coach-review/reverse-lunge.png)

### Sliding leg curl (`sliding-leg-curl`)

**Points the spec marks coach to check:** end knee 60 to 100 (sources say heels to the glutes, no number); trunk values are derived from geometry; start direction: legs straight first, curl as the end.

**Spec.**

- Start position: - On the back, shoulders and head on the floor, arms on the floor by the sides or out at 45 degrees, palms down. - Heels on sliders, toes up, feet hip-width. - Hips lifted so shoulders, hips and heels form a straight line: hip 160 to 180, knee 160 to 180. The body is nearly flat, sloping slightly from hips to shoulders (trunk about -100 to -85). - Neutral spine, ribs down, head on the floor.
- End position: - Heels pulled in towards the glutes, knee 60 to 100, feet flat or heels down on the sliders. - Hips higher, still extended: shoulders, hips and knees in a straight line, hip 160 to 180, trunk about -130 to -105 (head lower than hips). - No arch, ribs down, shoulders and head on the floor.

| Position | Joint | Spec | Man | Woman |
| --- | --- | --- | --- | --- |
| start | Knee | 160 to 180 | 164 | 162 |
| start | Hip | 160 to 180 | 170 | 171 |
| start | Trunk from vertical | -100 to -85 |  |  |
| end | Knee | 60 to 105 | 95 | 96 |
| end | Hip | 160 to 180 | 176 | 175 |
| end | Trunk from vertical | -130 to -105 |  |  |

Angles in degrees: knee, hip and elbow are inside angles (180 is straight); left / right where they differ. Measured on the stills shown.

**Sources.**

- [Stability Ball Hamstring Curl, ACE Exercise Library](https://www.acefitness.org/exercise-library-details/7/59/): the same movement on a ball. Lie on the back, arms out on the floor palms down, abs braced; lift the hips until hips and legs are straight and in line with the torso (not higher, to avoid arching); curl the heels towards the hips, the hips rise further and the torso stays in line with the thighs; lower slowly. Muscles: glutes (hip extension), hamstrings (knee flexion), trunk stabilisers.
- [Eccentric slideboard leg curl, Tony Gentilcore (strength coach)](https://tonygentilcore.com/?p=3767): start supine in a bridge, toes up, knees bent, feet on the slider; slowly extend the legs until straight; advanced trainees keep the hips extended throughout, beginners drop the hips before curling back; hamstrings flex the knee, glute max holds hip extension isometrically.
- [Move of the Month: Slider Hamstring Curls, Craftsbury Outdoor Center](https://www.craftsbury.com/blog/move-of-the-month-slider-hamstring-curls): hold a hip bridge throughout; pressure through the heels, not the forefoot; knees fully straight at one end, fully flexed at the other; neutral spine, ribs stacked over the hips.
- Not opened (paywalled): Taberner, O'Keefe and Cohen, "The Sliding Leg Curl", Strength and Conditioning Journal (NSCA) 2016.

**Where the sources disagree.**

- Hips during the extension: Gentilcore lets beginners drop the hips; ACE and Craftsbury keep the bridge throughout. Chosen: hips stay up the whole time (the standard and harder version).
- Which end is the "start": ACE starts with legs straight and curls in; Gentilcore starts curled and slides out. Chosen: start with legs straight and hips bridged, end curled in (the concentric curl).
- Hip height: ACE warns against pushing the hips too high. Chosen: hip at most straight (no arch).

![Sliding leg curl: man top, woman bottom](coach-review/sliding-leg-curl.png)

### Lying leg curl (`lying-leg-curl`)

**Points the spec marks coach to check:** trunk [80, 110]: prone is +90; an angled pad puts the shoulders a little below the hips, not sourced as a number; hip [145, 180]: from Maeo's 30 degree hip flexion machine.

**Spec.**

- Start position: Lying face down on the machine, hips and chest on the pad, knees just off the end of the bench with the knee joint level with the machine's pivot. Roller on the lower calves just above the ankles. Knees nearly straight (160 to 180). Hands holding the handles, head resting down or chin on the pad in line with the spine, neutral spine, hips pressed into the pad.
- End position: Knees bent to at least 90 (inside 35 to 90), heels drawn toward the buttocks, roller pressing on the lower calves, shins at or past vertical. Hips still pressed into the pad (no hip lift), low back not arched, head still down, feet flexed (toes toward shins).

| Position | Joint | Spec | Man | Woman |
| --- | --- | --- | --- | --- |
| start | Knee | 160 to 180 | 178 | 178 |
| start | Hip | 145 to 180 | 176 | 177 |
| start | Trunk from vertical | 80 to 110 | 93 | 86 |
| end | Knee | 35 to 90 | 75 | 75 |
| end | Hip | 145 to 180 | 177 | 176 |
| end | Trunk from vertical | 80 to 110 | 93 | 86 |

Angles in degrees: knee, hip and elbow are inside angles (180 is straight); left / right where they differ. Measured on the stills shown.

**Sources.**

- [Lying leg curl, NASM Exercise Library](https://www.nasm.org/resource-center/exercise-library/lying-leg-curl): lie face down, pad just above the ankles, hips stay on the pad, core braced, hold the handles; curl the heels toward the glutes; return under control stopping just short of full extension; faults are heavy jerky reps, partial range, rushing, hips shifting or rotating; primary hamstrings, secondary calves.
- [Lying hamstrings curl, ACE Exercise Library](https://www.acefitness.org/resources/everyone/exercise-library/153/lying-hamstrings-curl/): knee joint lined up with the machine axis, pad on the lower third of the calves (not the heel), brace, do not arch the back; curl until the knees are bent past 90 degrees, the lower legs are vertical, or the pads nearly touch the buttocks; pause, lower slowly.
- [Maeo et al. 2021, Greater hamstrings hypertrophy after training at long versus short muscle lengths, Med Sci Sports Exerc (PMC)](https://pmc.ncbi.nlm.nih.gov/articles/PMC7969179/): prone leg curl machine with the hip at about 30 degrees of flexion (angled pad), knee range 0 to 90 degrees of flexion.

**Where the sources disagree.**

- End range: ACE past 90 degrees flexion or pads nearly touching the buttocks; Maeo et al. 90 degrees. Chosen: at least 90 degrees flexion (inside angle 90 or less), up to near full flexion.
- Start: NASM stops just short of full extension; Maeo starts from 0 (straight). Chosen: nearly straight, inside 160 to 180.
- Hip: most machines have an angled pad giving some hip flexion (about 30 degrees in Maeo); flat benches give none. Chosen: hip 145 to 180.

![Lying leg curl: man top, woman bottom](coach-review/lying-leg-curl.png)

### Rear-foot-elevated split squat (`chair-split-squat`)

**Points the spec marks coach to check:** knee, hip and ankle are the front leg; end front knee 60 to 100 (derived); rear knee about 60 to 100 just above the floor; start front hip 165 to 180 with the rear foot raised.

**Spec.**

- Start position: - Tall split stance: front foot flat about one long stride ahead of the chair, top of the rear foot (laces down) on the chair seat. - Front knee and hip extended (165 to 180), trunk vertical, neutral spine, pelvis square, hands on hips or by the sides. - Head in line with the spine, gaze forward.
- End position: - Front thigh about parallel to the floor; front knee inside angle about 60 to 100. - Front hip inside angle about 75 to 110 (sourced bottom value about 89 to 96). - Trunk 0 to 25 degrees forward, spine neutral. - Front shin 15 to 40 degrees forward, front heel down, knee over the 2nd and 3rd toes. - Rear knee bent and pointing to the floor, just above it (rear knee inside about 60 to 100), rear hip extended.

| Position | Joint | Spec | Man | Woman |
| --- | --- | --- | --- | --- |
| start | Knee | 165 to 180 | 172 / 113 | 172 / 116 |
| start | Hip | 165 to 180 | 171 / 169 | 171 / 167 |
| start | Trunk from vertical | -5 to 5 | 1 | 1 |
| end | Knee | 60 to 105 | 72 / 52 | 78 / 57 |
| end | Hip | 70 to 115 | 83 / 171 | 89 / 170 |
| end | Trunk from vertical | 0 to 30 | 14 | 14 |
| end | Shin from vertical | 15 to 40 | 25 / -134 | 25 / -128 |

Angles in degrees: knee, hip and elbow are inside angles (180 is straight); left / right where they differ. Measured on the stills shown.

**Sources.**

- [Bulgarian Split Squat, NASM Exercise Library](https://www.nasm.org/resource-center/exercise-library/bulgarian-split-squat): rear foot on a bench behind, toes down; torso upright, weight centred over the front leg; descend until the front thigh is about parallel to the floor; faults: front knee caving in, leaning too far forward, not going deep enough; primary quadriceps and glutes.
- [Bulgarian Split Squat, ACE Exercise Library](https://www.acefitness.org/resources/everyone/exercise-library/366/bulgarian-split-squat/): bench or box about knee height, top of the rear foot on it; back straight; lower the rear knee towards the floor, stopping before it touches.
- [Rear leg-derived moment in the Bulgarian split squat (2025), PMC12408075](https://pmc.ncbi.nlm.nih.gov/articles/PMC12408075): bodyweight BSS, rear support 40 cm, stance 100 to 130 percent of leg length, depth front thigh parallel; with natural trunk lean the front hip inside angle at the bottom was about 89 to 96, trunk about 77 degrees from horizontal (about 13 from vertical), front shank about 29 to 33 degrees forward.
- [Targeted muscle activation in Bulgarian split squat variations: trunk position (2025), PMC12382192](https://pmc.ncbi.nlm.nih.gov/articles/PMC12382192/): bench at shin height, step length 75 percent of ASIS distance, rear knee lowered to the floor (rear knee flexion about 100 to 110); upright trunk as the standard, 40 degree forward trunk as a deliberate glute and hamstring variation.

**Where the sources disagree.**

- Trunk: NASM and ACE say upright or back straight; the PMC12408075 natural lean was about 13 degrees from vertical (range of about 3 to 23 across conditions); PMC12382192 tested 40 degrees as a variation. Chosen: 0 to 25 degrees, an upright-to-slight lean.
- Depth: NASM says front thigh parallel; ACE says rear knee close to the floor without touching; PMC12382192 touched the floor. Chosen: front thigh about parallel, rear knee just above the floor.
- Front knee travel: the PMC12408075 shank was about 30 degrees forward with knees allowed past the toes in some coaching; others keep the shin closer to vertical. Chosen: shin 15 to 40 degrees forward, heel down.
- Support height: knee-height bench (ACE), 40 cm (PMC12408075), shin height (PMC12382192). A chair is acceptable.

![Rear-foot-elevated split squat: man top, woman bottom](coach-review/chair-split-squat.png)

### Pec deck machine fly (`pec-deck-fly`)

**Points the spec marks coach to check:** elbow 140 to 175 (handle machine); shoulder 70 to 100; hip and knee seated ranges; horizontal abduction at the start: hands no further back than the shoulder line.

**Spec.**

- Start position: - Seated upright, back and head on the pad, feet flat, knees about 90 degrees. - Arms out to the sides at about shoulder height, hands level with or just in front of the shoulders (not pulled further back), palms facing forward or in, elbows softly bent. - Shoulder blades back and down, chest up. Spine neutral, head on the pad.
- End position: - Hands (or pads) together in front of the mid-chest, arms still at shoulder height, same soft elbow bend. - Back and head still on the pad, shoulders not rolled forward.

| Position | Joint | Spec | Man | Woman |
| --- | --- | --- | --- | --- |
| start | Knee | 70 to 115 | 92 | 92 |
| start | Hip | 80 to 115 | 92 | 92 |
| start | Trunk from vertical | -15 to 5 | 0 | 0 |
| start | Elbow | 140 to 175 | 167 | 167 |
| start | Upper arm to trunk | 70 to 100 | 84 | 84 |
| end | Knee | 70 to 115 | 92 | 92 |
| end | Hip | 80 to 115 | 92 | 92 |
| end | Trunk from vertical | -15 to 5 | 0 | 0 |
| end | Elbow | 140 to 175 | 165 | 165 |
| end | Upper arm to trunk | 70 to 100 | 85 | 85 |

Angles in degrees: knee, hip and elbow are inside angles (180 is straight); left / right where they differ. Measured on the stills shown.

**Sources.**

- [Machine Fly, PureGym](https://puregym.com/exercises/chest/chest-fly/machine-fly): seat set so the handles are at chest height and in line with the shoulders, never further back; sit upright, head and back on the pad, shoulder blades back, soft elbow bend, bring the handles together in front of the chest; pectorals primary.
- [Pec Deck, Healthline (medically reviewed by Daniel Bubnis, NASM-CPT)](https://www.healthline.com/health/pec-deck): back pressed into the pad, feet flat, arms bent about 90 degrees with elbows at chest level (pad version), bring handles or pads together in front of the chest; faults: too much weight, rocking.
- [Machine fly, Wikipedia](https://en.wikipedia.org/wiki/Machine_fly): seated lever fly holds handles at shoulder height with a fixed elbow angle; the pec deck pad version puts the forearms on pads at chest height; sternal pectoralis major primary, anterior deltoid assists.
- [Be a Chest Day Champion, ACE](https://www.acefitness.org/resources/pros/expert-articles/8972/be-a-chest-day-champion-an-evidence-based-approach-to-training-the-chest/): ACE-sponsored EMG study ranked the pec deck among the three most effective pectoralis exercises.

**Where the sources disagree.**

- Elbow angle: handle machines keep a soft bend (PureGym, Wikipedia seated lever fly), pad machines bend the elbows to about 90 (Healthline, Wikipedia pec dec). Chosen: handle version with a soft, fixed bend (elbow 140 to 175), the common modern machine.
- Handle height: chest height (PureGym, Healthline) vs shoulder height (Wikipedia). Chosen: hands at about mid-chest to shoulder height, upper arms close to horizontal.

![Pec deck machine fly: man top, woman bottom](coach-review/pec-deck-fly.png)

### Seated leg extension (`leg-extension`)

**Points the spec marks coach to check:** start knee 75 to 100; hip 90 to 120; trunk -20 to 0; end knee 165 to 180.

**Spec.**

- Start position: - Seated upright with the back against the pad (trunk 0 to 20 degrees reclined, that is -20 to 0), hips about 90 to 120, hands on the side handles. - Knee joint in line with the machine pivot, shin pad on the lower shin just above the ankle. - Knees bent about 75 to 100, feet relaxed or toes up, neutral spine, head neutral.
- End position: - Knees straight (165 to 180), the pad lifted in an arc, thighs and hips still on the seat, back still on the pad.

| Position | Joint | Spec | Man | Woman |
| --- | --- | --- | --- | --- |
| start | Knee | 75 to 100 | 90 | 90 |
| start | Hip | 90 to 120 | 95 | 95 |
| start | Trunk from vertical | -20 to 0 | -5 | -5 |
| end | Knee | 160 to 180 | 175 | 175 |
| end | Hip | 90 to 120 | 95 | 95 |
| end | Trunk from vertical | -20 to 0 | -5 | -5 |

Angles in degrees: knee, hip and elbow are inside angles (180 is straight); left / right where they differ. Measured on the stills shown.

**Sources.**

- [Leg Extensions: Muscles Worked and Proper Form, StrengthLog](https://www.strengthlog.com/leg-extension/): adjust the machine to fit, back pressed firmly into the pad, line the machine pivot up with the knee joint, extend the knees under control until completely straight without overextending, lower slowly; faults: too much weight and momentum, arching the lower back, short range, hyperextending. Primary: quadriceps, especially rectus femoris.
- [Leg Press, NASM Exercise Library](https://www.nasm.org/resource-center/exercise-library/leg-press): used only for the machine-setup convention of working from about 90 degrees of knee flexion and not snapping the knees into lockout; primary quadriceps.
- [Exercise Technique module 3.0 to 3.3 (TSAC), NSCA](https://www.nsca.com/contentassets/24f7e187e9aa4a588439c9612231c7fd/tsac-module-3.0--3.3.pdf): knee extension is a quadriceps action; machine training isolates single muscle groups.

Limitation: the web search budget for this run ran out before an ACE, NASM or peer-reviewed leg extension page could be found (ExRx refuses automated fetches). Only one source describes this exact exercise in detail, so all numbers are marked for a coach to check.

**Where the sources disagree.**

- Lockout: StrengthLog says extend until completely straight but not past it; NASM (leg press) prefers stopping short of lockout. Chosen: knees straight, 165 to 180, not hyperextended.

![Seated leg extension: man top, woman bottom](coach-review/leg-extension.png)

### Seated leg curl (`leg-curl`)

**Points the spec marks coach to check:** trunk recline -20 to 0 (machine dependent); end knee lower bound 50; start knee lower bound 155.

**Spec.**

- Start position: Seated with the back and hips pressed into the backrest, trunk upright or slightly reclined (0 to 20 degrees back), hips flexed about 80 to 110 degrees. Thigh pad locked down on the lower thighs just above the knees. Knee joint lined up with the machine pivot. Lower-leg pad behind the lower shins just above the heels. Legs out in front, knees nearly straight. Hands on the handles. Head neutral against or in line with the backrest, eyes forward.
- End position: Heels curled down and back under the seat: knees bent to about 50 to 95 degrees inside angle (at least 90 degrees of flexion). Hips and thighs unchanged, still pinned by the thigh pad, back still on the backrest. Ankles relaxed or lightly flexed, feet together.

| Position | Joint | Spec | Man | Woman |
| --- | --- | --- | --- | --- |
| start | Knee | 155 to 180 | 165 | 165 |
| start | Hip | 80 to 110 | 95 | 95 |
| start | Trunk from vertical | -20 to 0 | -5 | -5 |
| end | Knee | 50 to 100 | 85 | 85 |
| end | Hip | 80 to 110 | 95 | 95 |
| end | Trunk from vertical | -20 to 0 | -5 | -5 |

Angles in degrees: knee, hip and elbow are inside angles (180 is straight); left / right where they differ. Measured on the stills shown.

**Sources.**

- [Seated Leg Curl, NASM Exercise Library](https://www.nasm.org/resource-center/exercise-library/seated-leg-curl): back pressed against the backrest, pad just above the ankles, curl the heels towards the glutes, return with control just short of full extension, keep hips from shifting; primary hamstrings, secondary calves.
- [Maeo et al., Greater hamstrings muscle hypertrophy but similar damage protection after training at long versus short muscle lengths, PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC7969179): seated leg curl machine with a backrest, hip fixed at about 90 degrees of flexion, full range defined as 0 to 90 degrees of knee flexion; seated training grew the hamstrings more than prone (+14% versus +9%), mainly the two-joint heads.
- [Lying Hamstrings Curl, ACE Exercise Library](https://www.acefitness.org/resources/everyone/exercise-library/153/lying-hamstrings-curl/): machine curl standard: knee joint aligned with the machine pivot, pad on the lower third of the shin above the heel, brace, curl until the knees pass 90 degrees, no arching or low-back movement. Used for the shared machine-curl rules (pivot, pad, depth).
- [Leg curl, Wikipedia](https://en.wikipedia.org/wiki/Leg_curl): seated curl trains all hamstring heads and at longer muscle length than the lying curl. Supporting source.

**Where the sources disagree.**

- Start knee angle: NASM's text says bend the knees to about 90 degrees to set up, but also to return to just short of full extension; Maeo et al. use 0 degrees of flexion (straight). Chosen: start with legs nearly straight (inside angle about 155 to 180), which is the start of each rep in all sources.
- End knee angle: Maeo et al. stop at 90 degrees of flexion; ACE (lying curl) goes past 90 towards the buttocks. Chosen: at least 90 degrees of flexion, inside angle about 50 to 95, as the machine allows.
- Backrest: Maeo et al. sat at about 90 degrees of hip flexion; commercial machines usually recline a little. Chosen: trunk upright to about 20 degrees reclined.

![Seated leg curl: man top, woman bottom](coach-review/leg-curl.png)

### Dumbbell chest fly (`db-chest-fly`)

**Points the spec marks coach to check:** shoulder angle is about 90 in both frames: the checker needs another test (arms vertical versus out to the sides, dumbbells level with the chest) to tell start from end; start elbow [150, 175]: 'slight bend', not measured.

**Spec.**

- Start position: Lying face up on a flat bench, head, upper back and buttocks on the bench, feet flat on the floor, knees about 90 degrees. Shoulder blades pulled down and back, small natural lumbar curve, no big arch. Arms straight up above the chest (upper arms vertical) with a slight elbow bend, dumbbells shoulder width apart, palms facing each other.
- End position: Arms opened out to the sides in a wide arc. Dumbbells level with the chest, elbows about level with the bench top (not lower), elbows still slightly bent (about 140 to 165 degrees) and fixed, palms facing up. Upper arms out to the side at roughly 60 to 80 degrees from the torso (not in line with the shoulders, not tight to the ribs). Head, shoulders, buttocks and feet still in contact.

| Position | Joint | Spec | Man | Woman |
| --- | --- | --- | --- | --- |
| start | Knee | 70 to 110 | 90 | 90 |
| start | Trunk from vertical | -95 to -85 | -91 | -89 |
| start | Elbow | 145 to 175 | 162 | 162 |
| start | Upper arm to trunk | 75 to 100 | 79 | 80 |
| end | Knee | 70 to 110 | 90 | 90 |
| end | Trunk from vertical | -95 to -85 | -91 | -89 |
| end | Elbow | 145 to 175 | 162 | 162 |
| end | Upper arm to trunk | 60 to 100 | 83 | 83 |

Angles in degrees: knee, hip and elbow are inside angles (180 is straight); left / right where they differ. Measured on the stills shown.

**Sources.**

- [Lying Chest Fly, ACE Exercise Library](https://www.acefitness.org/exercise-library-details/8/21/): lie on a flat bench, dumbbells pressed above the chest shoulder width, elbows slightly bent, palms facing in, wrists neutral, shoulder blades down and back, neutral spine, head on the bench, feet planted. Lower in a wide arc until the dumbbells are level with the shoulders or chest, keeping the elbow bend fixed; head, shoulders, buttocks and feet stay in contact.
- [A Comparison of Muscle Activation between Barbell Bench Press and Dumbbell Flyes in Resistance-Trained Males, Solstad et al., J Sports Sci Med 2020 (PMC full text)](https://pmc.ncbi.nlm.nih.gov/articles/PMC7675616/): head, shoulders and hips on the bench, knees about 90 degrees; elbow held at 150 to 160 degrees in the lowest position and kept nearly constant; lowered to bench-press depth. Pectoralis major and anterior deltoid were the main movers (lower than bench press); biceps worked more in the fly.
- [Dumbbell Flyes coaching card, University of Sussex Sport](https://www.sussex.ac.uk/sport/documents/dumbbell-flyes.pdf): feet firmly on the floor, arms above the chest palms facing, slight bend at the elbow, open from the shoulder, bring the arms down until they are parallel to the floor. Faults: arching the back, head lifting, feet leaving the floor, pressing instead of opening, uneven arms. Primary: pectoralis major, anterior deltoid, biceps.

Note: ExRx could not be loaded (403).

**Where the sources disagree.**

- Grip: ACE starts pronated then rotates to palms in; Sussex starts palms facing. Chosen: palms facing each other throughout (most common).
- Depth: level with the shoulders or chest (ACE), upper arms parallel to the floor (Sussex), bench-press depth (Solstad). All amount to the elbows about level with the bench top. Chosen: dumbbells level with the chest, upper arms about level with the torso.

![Dumbbell chest fly: man top, woman bottom](coach-review/db-chest-fly.png)

### Hanging knee raise (`hanging-knee-raise`)

**Points the spec marks coach to check:** end trunk -30 to 5 (backward tilt under the bar, not sourced); lumbar flexion at the top: slight posterior tilt per Healthline, amount not sourced.

**Spec.**

- Start position: - Dead hang from a bar, overhand grip about shoulder-width, arms straight (elbow 170 to 180), shoulder 165 to 180 (arms overhead), shoulder blades set down, not shrugged. - Body straight under the bar: hip 165 to 180, knee 165 to 180, trunk -10 to 10, legs together, feet off the floor. - Neutral spine and head, eyes forward.
- End position: - Knees drawn up to at least hip height, towards the chest: hip 40 to 90, knee 45 to 100. - Pelvis tucked, lower back slightly rounded (controlled flexion, not an arch). - Arms still straight (elbow 165 to 180), shoulder 150 to 180; the torso tilts back a little to balance under the bar: trunk -30 to 5. - Head neutral.

| Position | Joint | Spec | Man | Woman |
| --- | --- | --- | --- | --- |
| start | Knee | 165 to 180 | 174 | 174 |
| start | Hip | 165 to 180 | 177 | 177 |
| start | Trunk from vertical | -10 to 10 | -2 | -2 |
| start | Elbow | 170 to 180 | 178 | 178 |
| start | Upper arm to trunk | 165 to 180 | 170 | 169 |
| end | Knee | 45 to 100 | 80 | 80 |
| end | Hip | 40 to 100 | 82 | 82 |
| end | Trunk from vertical | -30 to 5 | 2 | 1 |
| end | Elbow | 165 to 180 | 178 | 178 |
| end | Upper arm to trunk | 150 to 180 | 168 | 168 |

Angles in degrees: knee, hip and elbow are inside angles (180 is straight); left / right where they differ. Measured on the stills shown.

**Sources.**

- [Hanging Knee Raises, Healthline (medically reviewed by a NASM-CPT)](https://www.healthline.com/health/fitness/hanging-knee-raises): overhand grip, dead hang; tilt the top of the pelvis towards the bottom ribs and lightly squeeze the glutes so the lower back does not arch; raise the knees towards the chest; no swinging, controlled lowering; rectus abdominis and external obliques are the focus, plus internal obliques and hip flexors.
- [Hanging Knee Raises, PureGym](https://puregym.com/exercises/abs/hanging-knee-raises): overhand grip shoulder-width, dead hang with shoulder blades down, pelvis tucked; knees bent to 90 degrees, thighs at least parallel to the floor, then towards the chest; lats braced, arms straight, to stop the swing; abs, hip flexors, grip.
- [Hanging Knee Raise, StrengthLog](https://www.strengthlog.com/hanging-knee-raise/): hang with straight legs, lift the knees as high as you can with bent legs, no swinging, lower with control; abs and hip flexors primary, obliques secondary.
- [How To Do A Hanging Knee Raise, Coach (coachweb.com)](https://coachweb.com/abs-exercises/6696/how-to-do-a-hanging-knee-raise): overhand grip, body straight; raise the knees until the thighs are parallel with the ground, slowly.

**Where the sources disagree.**

- Height: thighs parallel (Coach, PureGym minimum) versus knees towards the chest (Healthline, StrengthLog). Chosen: thighs at least parallel, knees towards the chest preferred: hip 40 to 90.
- Pelvis: Healthline and PureGym want a posterior tilt; StrengthLog does not mention it. Chosen: pelvis tucks at the top (lower back rounds slightly as the knees pass the hips).

![Hanging knee raise: man top, woman bottom](coach-review/hanging-knee-raise.png)

### Incline dumbbell curl (`incline-db-curl`)

**Points the spec marks coach to check:** shoulder [25, 55]: geometry of vertical arms with a 30 to 45 degree reclined trunk; arm is behind the trunk line (extension); end elbow [25, 70]: from Oliveira's mean range of motion; hip [110, 140] and knee [75, 110]: seated geometry, not sourced.

**Spec.**

- Start position: Seated on an incline bench set at 45 to 60 degrees, back, shoulders and head on the pad, feet flat on the floor, knees about 90. Arms hanging straight down from the shoulders under gravity, so the upper arms sit behind the line of the torso. Elbows straight but not hyperextended (160 to 180), palms facing forward, wrists straight. Shoulders down and back, not rolled forward. Neutral spine, head on the pad.
- End position: Elbows fully bent (inside 25 to 70), dumbbells near the front of the shoulders, palms facing the shoulders. Upper arms still hanging vertically (or drifting forward only a little): the elbows stay pointing at the floor. Back, shoulders and head still on the pad.

| Position | Joint | Spec | Man | Woman |
| --- | --- | --- | --- | --- |
| start | Knee | 75 to 110 | 92 | 92 |
| start | Hip | 110 to 140 | 124 | 125 |
| start | Trunk from vertical | -48 to -27 | -33 | -34 |
| start | Elbow | 160 to 180 | 166 | 169 |
| start | Upper arm to trunk | 25 to 55 | 36 | 37 |
| end | Knee | 75 to 110 | 92 | 92 |
| end | Hip | 110 to 140 | 124 | 125 |
| end | Trunk from vertical | -48 to -27 | -33 | -33 |
| end | Elbow | 25 to 75 | 50 | 53 |
| end | Upper arm to trunk | 15 to 55 | 41 | 44 |

Angles in degrees: knee, hip and elbow are inside angles (180 is straight); left / right where they differ. Measured on the stills shown.

**Sources.**

- [Oliveira et al. 2009, Effect of the shoulder position on the biceps brachii EMG in different dumbbell curls, J Sports Sci Med (PMC)](https://pmc.ncbi.nlm.nih.gov/articles/PMC3737788/): incline curl seated with the trunk reclined and the arm hanging freely (shoulder about 50 degrees into extension); elbow starts at about 20 degrees of flexion, mean range about 134 degrees, so the top is about 150 degrees flexion; biceps active through the full range, like the standing curl.
- [Kassiano et al. 2025, Distinct muscle growth and strength adaptations after preacher and incline biceps curls, Int J Sports Med (ECU repository record)](https://ro.ecu.edu.au/ecuworks2022-2026/5817): randomised trial, the incline curl grew the upper (proximal) elbow flexors more than the preacher curl, consistent with the shoulder-extended, long-head-stretched position.
- [Incline dumbbell curl, Healthline (medically reviewed by Gregory Minnis, DPT)](https://www.healthline.com/health/incline-dumbbell-curl): bench at about 45 degrees, up to 60; back flat on the pad, abs tight; palms up; upper arms kept still so only the forearms move; faults are moving the upper arms, leaning into the curl, dropping the weight.
- [Incline dumbbell curl, StrengthLog](https://www.strengthlog.com/incline-dumbbell-curl/) (extra source): arms hang straight down beside and behind the torso; the incline lengthens the biceps at the bottom and makes cheating harder; biceps primary.

NSCA, ACE and NASM pages for this exact exercise were not found; ExRx refused automated access (HTTP 403).

**Where the sources disagree.**

- Bench angle: Healthline 45 (up to 60); other coaching pages range 30 to 65. Chosen: 45 to 60 degrees, so the trunk leans back 30 to 45 from vertical.
- Supination: some versions start neutral and rotate; the common standard is palms forward throughout. Chosen: palms forward (supinated) throughout.

![Incline dumbbell curl: man top, woman bottom](coach-review/incline-db-curl.png)

### Cable Pallof press (`pallof-press`)

**Points the spec marks coach to check:** elbow and shoulder ranges (derived from hands at the chest and arms straight out at chest height); knee lower limit 155 for a soft knee; symmetric is true for the limbs, but the cable acts from one side: the trunk must not rotate.

**Spec.**

- Start position: Standing side-on to a cable stack set at chest height, a step or two away so the cable is under tension. Feet hip to shoulder width, knees slightly bent, hips and shoulders square to the front (not turned towards the stack). Both hands clasped on the handle at the centre of the chest, elbows bent and close to the ribs. Trunk vertical, neutral spine, core braced, head neutral, eyes forward.
- End position: Arms pressed straight out in front of the chest at chest height, elbows straight or nearly straight, hands on the midline of the body. Trunk, hips and shoulders still square to the front, no rotation or lean towards the stack. Legs unchanged.

| Position | Joint | Spec | Man | Woman |
| --- | --- | --- | --- | --- |
| start | Knee | 155 to 180 | 171 | 171 |
| start | Hip | 160 to 180 | 175 | 175 |
| start | Trunk from vertical | -5 to 5 | -0 | 0 |
| start | Elbow | 35 to 90 | 59 / 57 | 63 / 60 |
| start | Upper arm to trunk | 5 to 45 | 18 / 21 | 20 |
| end | Knee | 155 to 180 | 171 | 171 |
| end | Hip | 160 to 180 | 175 | 175 |
| end | Trunk from vertical | -5 to 5 | -0 | 0 |
| end | Elbow | 160 to 180 | 174 | 174 |
| end | Upper arm to trunk | 75 to 100 | 80 / 84 | 80 / 83 |

Angles in degrees: knee, hip and elbow are inside angles (180 is straight); left / right where they differ. Measured on the stills shown.

**Sources.**

- [Standing Anti-rotation Press, ACE Exercise Library](https://www.acefitness.org/education-and-resources/lifestyle/exercise-library/332/standing-anti-rotation-press): feet about hip width, knees slightly bent, hips level, pulley at about chest height directly to one side; handle in both hands at the chest with the elbows close to the sides; press straight out in front of the chest, hold 2 to 3 seconds, return; back straight and tall.
- [Core Development Through the Use of Sled Training, NSCA Personal Training Quarterly 4.2 (King)](https://www.nsca.com/contentassets/79bfa916ec694b10a4ae3bcc79f19476/ptq-4.2.9-core-development-through-the-use-of-sled-training.pdf): Pallof press is an anti-rotation movement; feet under the hips, knees slightly flexed, core braced, straps in the centre of the chest with the arms fully extended; serape effect links obliques, serratus and rhomboids.
- [Stephens et al. 2021, Anti-rotational and rotational abdominal exercises and the concurrent muscle activation, Int J Exerc Sci Conf Proc (Gonzaga)](https://digitalcommons.wku.edu/ijesab/vol8/iss9/12): EMG of rectus abdominis, internal and external obliques and erector spinae during anti-rotation Pallof press holds; obliques significantly involved; pilot study of four.
- [Exercise of the month: Pallof press, University of Hertfordshire (Performance Herts)](https://performanceherts.co.uk/news-exercise-of-the-month-1297): cable or band parallel to the arms, handle in the centre of the chest, torso facing forward, press out and return; faults: too heavy so the torso rotates and the low back rounds, shoulders raised.

**Where the sources disagree.**

- Cable height: ACE and Herts use chest height; some coaching uses shoulder height. Chosen: chest height, so the cable runs level with the hands.
- Stance: ACE hip width; NSCA feet under the hips; some coaches use wider. Chosen: hip to shoulder width, knees soft.
- Hold or press reps: ACE holds 2 to 3 seconds at extension; Herts presses and returns. Either way the end still is the arms extended.

![Cable Pallof press: man top, woman bottom](coach-review/pallof-press.png)

### Trap bar deadlift (`trap-bar-deadlift`)

**Points the spec marks coach to check:** start knee 75 to 115; start hip 55 to 95; start trunk 30 to 55; start ankle 10 to 25; all start angles derived, not measured for the trap bar.

**Spec.**

- Start position: - Standing inside the bar, feet hip width, toes forward or slightly out, handles in line with the middle of the feet (load_fwd_cm about 0). - Neutral grip on the handles, arms straight, shoulders over or slightly in front of the handles. - Hips slightly above the knees and below the shoulders: knee inside about 75 to 115, hip about 55 to 95, trunk 30 to 55 degrees from vertical, shin 10 to 25 forward. Coach to check. - Neutral spine, chest up, head in line with the spine, gaze to the floor a little ahead.
- End position: - Standing tall at lockout: knee and hip 170 to 180, trunk vertical (within 5), shoulders back, no leaning back. - Arms straight, handles beside the thighs over the midfoot. - Head in line with the spine.

| Position | Joint | Spec | Man | Woman |
| --- | --- | --- | --- | --- |
| start | Knee | 75 to 115 | 78 | 81 |
| start | Hip | 55 to 95 | 56 | 59 |
| start | Trunk from vertical | 30 to 55 | 43 | 42 |
| start | Elbow | 170 to 180 | 177 | 177 |
| start | Shin from vertical | 10 to 25 | 19 | 20 |
| start | Load over midfoot (cm) | -5 to 5 |  |  |
| end | Knee | 170 to 180 | 178 | 177 |
| end | Hip | 170 to 180 | 172 | 171 |
| end | Trunk from vertical | -5 to 5 | 4 | 4 |
| end | Elbow | 170 to 180 | 177 | 177 |
| end | Load over midfoot (cm) | -5 to 5 |  |  |

Angles in degrees: knee, hip and elbow are inside angles (180 is straight); left / right where they differ. Measured on the stills shown.

**Sources.**

- [A biomechanical analysis of straight and hexagonal barbell deadlifts using submaximal loads (Swinton et al. 2011, J Strength Cond Res 25(7):2000-9), abstract via Europe PMC](https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=EXT_ID:21659894%20AND%20SRC:MED&resultType=core&format=json): the hexagonal bar gave lower peak moments at the lumbar spine, hip and ankle and a higher peak moment at the knee than a straight bar, and more force, velocity and power. This means a more upright trunk and more knee bend at the start.
- [Exercise Progressions for Resuming Strength Training Following Posterior-Chain Muscle Injury, NSCA Coach 11.4 (PDF)](https://www.nsca.com/globalassets/education/articles/coaches/11.4/nsca-coach-_-issue-11.4.3-exercise-progressions-for-resuming-strength-training-following-posterior-chain-muscle-injury.pdf): straight-bar deadlift start from the floor has a hip angle of about 50 degrees (about 80 with the bar below the knee, 110 above the knee), shoulders in front of the bar, finish standing.
- [An electromyographic and kinetic comparison of conventional and Romanian deadlifts (Lee et al. 2018), PMC6323186](https://pmc.ncbi.nlm.nih.gov/articles/PMC6323186/): conventional deadlift knee flexion about 85 degrees (inside about 95) and hip flexion about 91 degrees; medium stance about pelvis width.
- [The NASM Guide to Squats and Deadlifts, NASM (PDF)](https://trainer.nasm.org/hubfs/NASM_Free%20Guide_Squats%20and%20Deadlifts.pdf): hips slightly higher than the knees, shoulders over or slightly in front of the bar, neutral head, bar path straight and vertical close to the body, knees over the 2nd and 3rd toes, neutral spine; the lifter stands inside the bar in the beginner variation.
- [Deadlift, ACE Exercise Library](https://www.acefitness.org/resources/everyone/exercise-library/6/deadlift/): feet about shoulder width, back flat, chest lifted, push the hips forward to stand tall with shoulders back and legs straight.
- [Trap bar vs. conventional deadlift, StrengthLog](https://www.strengthlog.com/trap-bar-deadlift/): neutral handles; the bar sits in line with the feet, allowing a more upright torso; more quadriceps work than the conventional deadlift; do not lean back at the top; arms straight.

**Where the sources disagree.**

- Trunk and hip at the start: no opened source gives measured trap bar angles. The straight-bar start (NSCA hip about 50) is more bent over; Swinton's joint moments show the trap bar start is more upright with more knee bend. Chosen ranges below are derived and marked coach to check.
- Handles: high handles (shorter range, easier) or low handles (same height as a straight bar). Chosen: low handles, the standard test version.
- Stance: hip width (most coaching) or about shoulder width (ACE for the straight bar). Chosen: hip width, hands at the sides of the feet.

![Trap bar deadlift: man top, woman bottom](coach-review/trap-bar-deadlift.png)

### Seated cable row (`cable-seated-row`)

**Points the spec marks coach to check:** start trunk up to 20 forward; end elbow 50 to 100; end shoulder 0 to 45; hip ranges.

**Spec.**

- Start position: - Seated on the bench, feet on the platform, knees slightly bent (about 140 to 175). - Trunk upright or a little forward, spine neutral, chest up. Arms straight forward, neutral grip on a V handle. - Shoulders allowed to come slightly forward but not rounded. Head neutral.
- End position: - Trunk vertical (no lean back past about 10 degrees), chest up. - Elbows pulled back close to the ribs and behind the trunk, elbow inside angle about 50 to 100. Handle touching the upper abdomen. - Shoulder blades squeezed together and down. Head neutral. Knees unchanged.

| Position | Joint | Spec | Man | Woman |
| --- | --- | --- | --- | --- |
| start | Knee | 140 to 175 | 155 | 155 |
| start | Hip | 70 to 115 | 86 | 86 |
| start | Trunk from vertical | -5 to 20 | 4 | 5 |
| start | Elbow | 160 to 180 | 168 | 168 |
| start | Upper arm to trunk | 70 to 100 | 72 | 72 |
| end | Knee | 140 to 175 | 155 | 155 |
| end | Hip | 70 to 115 | 88 | 89 |
| end | Trunk from vertical | -10 to 5 | 2 | 2 |
| end | Elbow | 50 to 105 | 72 | 76 |
| end | Upper arm to trunk | 0 to 45 | 18 | 23 |

Angles in degrees: knee, hip and elbow are inside angles (180 is straight); left / right where they differ. Measured on the stills shown.

**Sources.**

- [Seated Row, ACE Exercise Library](https://www.acefitness.org/exerciselibrary/48/seated-row): narrow handle, feet on the platform with knees bent, back straight and chest lifted, pull the elbows back close to the ribs until the handle touches the stomach, pause, avoid any lean back.
- [Seated Machine Row Close Grip, NASM Exercise Library](https://www.nasm.org/resource-center/exercise-library/seated-machine-row-close-grip): neutral close grip, shoulders back and down, drive the elbows back, retract the shoulder blades, stop the return just short of full extension; faults: pulling with the arms, rounding, leaning forward too far, momentum; primary lats and rhomboids, secondary middle trapezius, rear delt, biceps.
- [Seated Cable Row, NFPT](https://nfpt.com/seated-cable-row/): allows a start with the trunk forward about 45 degrees, finishing upright, chest out, shoulder blades squeezed; faults: rounding the back when reaching forward.
- [Pulling Exercises for Strength Training and Rehabilitation, J Funct Morphol Kinesiol 2017](https://mdpi.com/2411-5142/2/3/33): seated cable row shoulder sagittal range about 79 to 82 degrees; thoracic and lumbar curvature changes small (about 5 to 8 degrees), so the spine stays near neutral.

**Where the sources disagree.**

- Trunk at the start: NFPT allows reaching forward to about 45 degrees; ACE and NASM keep the back upright and list leaning as a fault. Chosen: upright or slight forward lean (up to about 20 degrees) at full reach, upright at the finish.
- End: handle to the stomach (ACE) vs towards the torso (NASM). Chosen: handle to the upper abdomen.

![Seated cable row: man top, woman bottom](coach-review/cable-seated-row.png)

### Barbell skullcrusher (`lying-triceps-extension`)

**Points the spec marks coach to check:** end elbow 35 to 75; shoulder ranges; knee 70 to 110.

**Spec.**

- Start position: - Lying flat on a bench (trunk -95 to -85), head, upper back and buttocks on the bench, feet flat on the floor (knee about 70 to 110). - Arms straight (elbow 165 to 180), bar above the shoulders / upper face, upper arms about vertical (shoulder 80 to 105), elbows shoulder width, wrists neutral. - Neutral spine; no big lumbar arch.
- End position: - Elbows bent so the bar is just above the forehead (elbow about 35 to 75). - Upper arms still near vertical (shoulder 80 to 115), elbows pointing at the ceiling, not flared. - Body unchanged on the bench.

| Position | Joint | Spec | Man | Woman |
| --- | --- | --- | --- | --- |
| start | Knee | 70 to 110 | 90 | 90 |
| start | Trunk from vertical | -95 to -85 | -91 | -89 |
| start | Elbow | 165 to 180 | 173 / 175 | 175 |
| start | Upper arm to trunk | 80 to 105 | 89 | 91 |
| end | Knee | 70 to 110 | 90 | 90 |
| end | Trunk from vertical | -95 to -85 | -91 | -89 |
| end | Elbow | 35 to 90 | 62 | 64 |
| end | Upper arm to trunk | 80 to 115 | 99 | 101 |

Angles in degrees: knee, hip and elbow are inside angles (180 is straight); left / right where they differ. Measured on the stills shown.

**Sources.**

- [Lying Barbell Triceps Extensions, ACE Exercise Library](https://acefitness.org/resources/everyone/exercise-library/36/lying-barbell-triceps-extensions): flat bench, feet flat on the floor, closed pronated grip, bar pressed up with elbows straight above the face, wrists neutral; lower towards the forehead or slightly behind the head keeping the upper arms vertical and elbows shoulder width; stop if the upper arms drift back.
- [Lying Triceps Extension, StrengthLog](https://www.strengthlog.com/lying-triceps-extension/): EZ bar, close grip, head near the end of the bench, start with straight arms above you, lower the bar behind the head, keep the distance between the elbows constant. Primary: triceps.
- [9 of the Best Arm Sculpting Exercises, NASM](https://www.nasm.org/resource-center/blog/training/9-of-the-best-arm-sculpting-exercises-to-tone-and-strengthen): bench triceps extension isolates the triceps from a stable body position through a full elbow range (used only for muscle and isolation, it gives no detailed steps).

Limitation: the web search budget ran out before a peer-reviewed or NSCA skullcrusher source could be found, so elbow and shoulder numbers are geometric estimates (coach to check).

**Where the sources disagree.**

- Upper arm and finish: ACE keeps the upper arms vertical and lowers to the forehead; StrengthLog lowers behind the head, which lets the upper arm angle back. Chosen: the "skullcrusher" standard, upper arms near vertical (allowed up to about 20 degrees back towards the head), bar to just above the forehead.
- Grip: pronated straight bar (ACE) versus EZ bar close grip (StrengthLog). Chosen: EZ bar on the inner angled grips, about shoulder width or slightly narrower.

![Barbell skullcrusher: man top, woman bottom](coach-review/lying-triceps-extension.png)

### Bench tricep dip (`bench-dip`)

**Points the spec marks coach to check:** start hip 95 to 130; end hip 75 to 105; knee ranges (bent-knee version); start shoulder 0 to 30.

**Spec.**

- Start position: Hands on the front edge of a bench beside the hips, shoulder width, fingers pointing forward over the edge. Buttocks slid just off the bench, close to it. Arms straight (elbows 160 to 180), upper arms hanging just behind the trunk. Trunk upright (0 to 15 degrees forward), neutral spine, chest up, shoulder blades back and down, head neutral, eyes forward. Knees bent about 80 to 110 degrees, feet flat and together on the floor.
- End position: Hips lowered straight down close to the bench edge. Elbows bent to about 80 to 100 degrees, pointing straight back, not flared. Upper arms close to parallel with the floor, shoulder extended about 55 to 90 degrees behind the trunk. Trunk still near upright (about 0 to 20 degrees forward), chest up, shoulders not rolling forward or shrugging, neck neutral. Feet unmoved.

| Position | Joint | Spec | Man | Woman |
| --- | --- | --- | --- | --- |
| start | Knee | 80 to 120 | 120 | 120 |
| start | Hip | 75 to 120 | 86 | 84 |
| start | Trunk from vertical | 0 to 15 | 3 | 2 |
| start | Elbow | 160 to 180 | 172 | 172 |
| start | Upper arm to trunk | 0 to 35 | 27 / 25 | 30 / 32 |
| end | Knee | 80 to 120 | 110 | 111 |
| end | Hip | 60 to 105 | 74 | 71 |
| end | Trunk from vertical | 0 to 20 | 4 | 4 |
| end | Elbow | 90 to 130 | 124 | 124 |
| end | Upper arm to trunk | 30 to 60 | 52 / 51 | 58 / 60 |

Angles in degrees: knee, hip and elbow are inside angles (180 is straight); left / right where they differ. Measured on the stills shown.

**Sources.**

- [Tone Up Your Triceps with These Three Exercises, ACE](https://www.acefitness.org/resources/everyone/blog/4930/tone-up-your-triceps-with-these-three-exercises/): sit on a sturdy bench, hands either side of the hips with fingers over the edge, feet together on the floor with knees bent, move the buttocks off the bench, bend the elbows until the upper arms are parallel to the floor, shoulder blades slightly back and down, ribs in line with hips, neutral spine; progression is legs straight.
- [Bench Dips, NASM Exercise Library](https://www.nasm.org/resource-center/exercise-library/bench-dips): hands on the bench edge behind the body, legs forward with heels down (knees bent is the easier option, feet on a second bench the harder), torso upright, elbows to about 90 degrees and pointing straight back, no shrug, no excess forward lean; primary triceps.
- [McKenzie et al., Bench, Bar, and Ring Dips: Do Kinematics and Muscle Activity Differ?, IJERPH 2022, PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC9603242/): bench dip with feet on the ground, self-selected depth; peak shoulder extension 88 +/- 9 degrees (about 101% of each person's maximum range), anterior thoracic lean 13 +/- 6 degrees; triceps the most active muscle, pectoralis major and anterior deltoid low; bottom shoulder extension flagged as a vulnerable position.
- [Follow-up Q and A: Dangerous Dips, ACE](https://www.acefitness.org/certifiednewsarticle/1657/follow-up-q-and-a-dangerous-dips/): dips can take the shoulder beyond normal extension and stress the front of the joint; rounding the shoulders forward adds risk.

**Where the sources disagree.**

- Legs: ACE's base version has knees bent with feet flat; NASM's base version has legs straight, heels down. Chosen: knees bent about 90 degrees, feet flat and together (the entry version; straight legs is the progression).
- Depth: ACE says upper arms parallel to the floor, NASM elbows at about 90 degrees; the study's self-selected depth reached each lifter's full shoulder extension range. Chosen: elbows about 80 to 100 degrees, upper arms close to parallel with the floor, no deeper.
- Hand direction: fingers over the front edge (ACE) is the common standard; some coaches turn the hands out. Chosen: fingers forward over the edge.

![Bench tricep dip: man top, woman bottom](coach-review/bench-dip.png)

### Forearm plank (`plank`)

**Points the spec marks coach to check:** trunk [72, 88]: derived from shoulder height on the forearms and body length, not measured; shoulder [70, 100]: upper arm vertical with a slightly inclined trunk, derived.

**Spec.**

- Start position: This is a static hold: start and end are the same pose. Face down, weight on the forearms and toes. Elbows directly under the shoulders, upper arms vertical (elbow about 90 degrees), forearms parallel, palms down. Body one straight line from head to heels: knees straight, hips level with the line (not piked, not sagging). Body slopes slightly up from heels to shoulders (shoulders about 30 cm off the floor), so the trunk is about 10 to 15 degrees short of flat. Spine neutral, head in line, eyes on the floor just ahead of the hands. Shoulders pushed away from the floor, not shrugged.
- End position: Same as the start (held).

| Position | Joint | Spec | Man | Woman |
| --- | --- | --- | --- | --- |
| start | Knee | 170 to 180 | 178 | 178 |
| start | Hip | 165 to 180 | 179 | 179 |
| start | Trunk from vertical | 72 to 88 | 82 | 83 |
| start | Elbow | 75 to 100 | 93 | 92 |
| start | Upper arm to trunk | 70 to 100 | 82 | 84 |
| end | Knee | 170 to 180 | 178 | 178 |
| end | Hip | 165 to 180 | 178 | 178 |
| end | Trunk from vertical | 72 to 88 | 82 | 84 |
| end | Elbow | 75 to 100 | 93 | 92 |
| end | Upper arm to trunk | 70 to 100 | 82 | 84 |

Angles in degrees: knee, hip and elbow are inside angles (180 is straight); left / right where they differ. Measured on the stills shown.

**Sources.**

- [Front Plank, ACE Exercise Library](https://www.acefitness.org/resources/everyone/exercise-library/32/front-plank/): lie face down, elbows close to the sides directly under the shoulders, palms down, legs straight, toes pulled towards the shins. Brace and lift the whole body, shoulders stacked over the elbows, straight line through the body. Faults: sagging or arching the low back, hips hiking up, bending the knees, shrugging.
- [Straight talk on planking, Harvard Health Publishing](https://www.harvardhealth.org/blog/straight-talk-on-planking-2019111318304): rest on the forearms, legs extended, feet together, straight line from head and neck to feet, gaze down, head and neck in line, hips neither rising nor sagging. Works abdominals, back, hips and buttocks.
- [Plank coaching card, University of Sussex Sport](https://www.sussex.ac.uk/sport/documents/plank.pdf): forearms on the floor, back flat in a straight line between shoulders, hips and ankles, head in line with the spine. Primary: obliques, rectus abdominis; secondary: erector spinae, latissimus dorsi, hip flexors.

Note: ExRx could not be loaded (403); no NASM page could be loaded.

**Where the sources disagree.**

- Feet: together (Harvard) versus hip width (common coaching). Chosen: feet together to hip width, both fine.
- Hands: palms down (ACE) versus forearms parallel or hands lightly together. Chosen: forearms parallel, palms down, elbows under the shoulders (ACE).

![Forearm plank: man top, woman bottom](coach-review/plank.png)

### Close-grip barbell bench press (`close-grip-bench`)

**Points the spec marks coach to check:** bottom elbow 55 to 90 and shoulder 20 to 60 (no source measures them); knee 60 to 110 with feet flat; trunk range allows a slight arch only.

**Spec.**

- Start position: - Lying on a flat bench, head, upper back and glutes on the bench, slight arch; trunk about -95 to -82. - Feet flat on the floor, about hip to shoulder width, knees bent about 60 to 110. - Bar held at arm's length over the shoulders, wrists stacked over the elbows: elbow 165 to 180, shoulder 75 to 100 (arms vertical). - Shoulder blades pulled together and down; head neutral on the bench, eyes up.
- End position: - Bar touching the lower sternum, forearms close to vertical from the side and the front. - Elbows tucked close to the torso (roughly 30 to 45 degrees out from the ribs), slightly in front of the bar: elbow 55 to 90, shoulder 20 to 60. - Same trunk, glutes and head on the bench, feet flat, wrists straight.

| Position | Joint | Spec | Man | Woman |
| --- | --- | --- | --- | --- |
| start | Knee | 60 to 110 | 90 | 90 |
| start | Trunk from vertical | -95 to -82 | -91 | -89 |
| start | Elbow | 165 to 180 | 172 | 172 |
| start | Upper arm to trunk | 75 to 100 | 89 | 90 |
| end | Knee | 60 to 110 | 90 | 90 |
| end | Trunk from vertical | -95 to -82 | -91 | -90 |
| end | Elbow | 50 to 105 | 52 | 52 |
| end | Upper arm to trunk | 20 to 60 | 31 | 43 |

Angles in degrees: knee, hip and elbow are inside angles (180 is straight); left / right where they differ. Measured on the stills shown.

**Sources.**

- [Close Grip Bench Press, NASM Exercise Library](https://www.nasm.org/resource-center/exercise-library/close-grip-bench-press): hands slightly narrower than shoulder-width (about 25 to 38 cm apart), not so narrow that wrists and shoulders are stressed; feet flat; back on the bench, neutral spine; lower to just above or lightly onto the chest; extend without slamming into lockout; faults: bar drifting away from the body, shoulders behind the bar; triceps primary with pectoralis major, anterior deltoid secondary.
- [Grip width and bench press EMG, Saeterbakken et al. 2021, IJERPH](https://www.mdpi.com/1660-4601/18/12/6444): narrow grip defined as about armpit width; bar lowered to lightly touch the chest, no bounce; triceps activation higher with narrow and medium grips than wide; pectoralis major similar across widths.
- [Close-Grip Bench Press, StrengthLog](https://www.strengthlog.com/close-grip-bench-press/): hands directly above the shoulders or slightly narrower; shoulder blades together and down with a slight arch; lower to the lower chest where the ribs end; triceps primary, chest and front delts secondary.
- [How to Bench, Stronger by Science](https://www.strongerbyscience.com/how-to-bench/): closer grip raises triceps and shoulder-flexion demand; touch between the nipple line and the bottom of the sternum; elbows slightly in front of the bar at the bottom is fine but they return under the bar; bar path up and slightly back; slight arch; feet back and out.
- [ACE study identifies best triceps exercises, ACE](https://www.acefitness.org/certifiednewsarticle/3008/ace-study-identifies-best-triceps-exercises): close-grip bench was one of the eight triceps exercises tested, lower triceps EMG than diamond push-ups and dips.

**Where the sources disagree.**

- Grip: NASM says slightly narrower than shoulder-width; StrengthLog says at or slightly inside the shoulders; Saeterbakken uses armpit width. Chosen: hands about shoulder-width (forearms vertical from the front at the bottom), never touching.
- Arch: NASM says back flat on the bench; StrengthLog and Stronger by Science allow a slight arch. Chosen: slight natural arch, glutes and shoulders on the bench.
- Touch point: lower chest or bottom of the sternum (StrengthLog, Stronger by Science) versus "chest" (NASM). Chosen: lower sternum.
- Lockout: NASM avoids hard locking. Chosen: elbows straight but not hyperextended (165 to 180).

![Close-grip barbell bench press: man top, woman bottom](coach-review/close-grip-bench.png)

### Weighted pull-up (`weighted-pull-up`)

**Points the spec marks coach to check:** end elbow [40, 90] and shoulder [15, 60]: not given as numbers in the studies opened; end trunk [-25, 5]: a slight lean back is normal, not measured; hip ranges assume straight legs; crossed bent knees are also acceptable.

**Spec.**

- Start position: Dead hang from an overhead bar, palms forward, hands slightly wider than the shoulders. Elbows straight (165 to 180), arms overhead (shoulder 160 to 180), shoulder blades just set down (not fully shrugged to the ears). Body vertical, legs straight and together or knees bent with ankles crossed, feet off the floor. Belt round the hips with the plate hanging between the thighs. Neutral spine, head neutral, looking forward.
- End position: Chin above the bar, elbows bent and pulled down and slightly back toward the ribs (elbow about 40 to 90), upper arms near the sides (shoulder 15 to 60), chest up toward the bar, shoulder blades down and back. Body still close to vertical with at most a slight lean back, no kip. Plate still hanging under the hips. Neck neutral, not craned to get the chin over.

| Position | Joint | Spec | Man | Woman |
| --- | --- | --- | --- | --- |
| start | Hip | 160 to 180 | 175 | 174 |
| start | Trunk from vertical | -10 to 10 | -1 | 0 |
| start | Elbow | 165 to 180 | 178 | 178 |
| start | Upper arm to trunk | 160 to 180 | 163 | 164 |
| end | Hip | 150 to 180 | 173 | 171 |
| end | Trunk from vertical | -25 to 5 | -9 | -7 |
| end | Elbow | 25 to 90 | 30 | 29 |
| end | Upper arm to trunk | 10 to 65 | 54 | 50 |

Angles in degrees: knee, hip and elbow are inside angles (180 is straight); left / right where they differ. Measured on the stills shown.

**Sources.**

- [Pull-up, NASM Exercise Library](https://www.nasm.org/resource-center/exercise-library/pull-up): grip slightly wider than the shoulders, start from a free hang with straight arms, set the shoulder blades down, drive the elbows down, pull until the chin clears the bar or the chest nears it, core stable, controlled lowering; faults are kipping, pulling with the arms only, partial range, uncontrolled descent; primary lats and rhomboids, secondary biceps, middle trapezius, rear deltoid.
- [Prinold and Bull 2016, Scapula kinematics of pull-up techniques, J Sci Med Sport (PMC)](https://pmc.ncbi.nlm.nih.gov/articles/PMC4916995): standard ("front") pull-up uses palms forward about shoulder width; the wide grip reaches about 90 degrees of abduction with external rotation and reduced scapular motion, linked to higher shoulder impingement risk.
- [Garavaglia et al. 2023, Biomechanical characterisation of the pull-up exercise, Sport Sciences for Health](https://www.springermedizin.de/biomechanical-characterisation-of-the-pull-up-exercise/25821538): pronated grip about 15 cm wider than shoulder width, start in a hang, a rep counts only when the chin passes above the bar; left and right elbows should move symmetrically.
- [Weighted pull-up, BarBend (Eric Bugera, CSCS)](https://barbend.com/weighted-pull-up) (extra source): overhand grip, load on a weight belt with plates, a dumbbell or a vest; brace glutes and core, do not jump into the hang or let the load sway; pull until the chin is about level with the bar; lats prime movers, biceps and forearms assist.

**Where the sources disagree.**

- Grip width: shoulder width (Prinold), slightly wider (NASM), 15 cm wider than shoulders (Garavaglia). Chosen: slightly wider than shoulder width, palms forward. Very wide grips are avoided (impingement risk).
- Top: chin over the bar (Garavaglia, NASM) or chest near the bar (NASM); BarBend chin about level. Chosen: chin clearly above the bar.

![Weighted pull-up: man top, woman bottom](coach-review/weighted-pull-up.png)

### Chin-up (`chin-up`)

**Points the spec marks coach to check:** all angle ranges (no measured kinematics sourced); end shoulder range (upper arm alongside the trunk, elbows forward); end trunk lean back limit of 20.

**Spec.**

- Start position: Dead hang from an overhead bar, palms facing the body, hands shoulder width. Arms straight overhead, shoulder blades set (not fully shrugged to the ears). Body long and slightly hollow, legs straight and together, feet off the floor. Trunk vertical, neutral spine, head neutral, eyes forward or slightly up.
- End position: Chin just over the bar, chest up towards the bar. Elbows fully bent and pointing down and slightly forward, close to the sides. Shoulder blades down and back. Body still slightly hollow, no swing or kick, trunk near vertical or a little leaned back. Neck neutral, not craned over the bar.

| Position | Joint | Spec | Man | Woman |
| --- | --- | --- | --- | --- |
| start | Knee | 160 to 180 | 171 | 171 |
| start | Hip | 160 to 180 | 169 | 168 |
| start | Trunk from vertical | -10 to 10 | -1 | 0 |
| start | Elbow | 165 to 180 | 178 | 178 |
| start | Upper arm to trunk | 160 to 180 | 173 | 173 |
| end | Knee | 150 to 180 | 167 | 167 |
| end | Hip | 150 to 180 | 164 | 162 |
| end | Trunk from vertical | -20 to 5 | -9 | -7 |
| end | Elbow | 25 to 85 | 30 | 34 |
| end | Upper arm to trunk | 5 to 60 | 47 | 41 |

Angles in degrees: knee, hip and elbow are inside angles (180 is straight); left / right where they differ. Measured on the stills shown.

**Sources.**

- [Chin-Ups vs. Pull-Ups: A Trainer's Guide to Programming Both, NASM](https://www.nasm.org/resource-center/blog/training/chin-ups-vs-pull-ups-the-difference-the-benefits-muscles-worked): supinated grip at shoulder width or slightly narrower, full dead hang at the bottom, set the shoulder blades down and back first, braced slightly hollow body, pull until the chin clears the bar; faults: kipping, partial range, craning the neck; lats and biceps with posterior deltoid and teres major.
- [ACE-Sponsored Research: What Is the Best Back Exercise?, ACE Certified, April 2018](https://www.acefitness.org/continuing-education/certified/april-2018/6959/ace-sponsored-research-what-is-the-best-back-exercise/): chin-up with palms towards the body, shoulders pulled back and down, elbows near the sides, chin level with the bar, lowered until the elbows fully straighten; pull-up and chin-up gave the highest latissimus dorsi activation of eight back exercises.
- [Chin-Up, StrengthLog](https://www.strengthlog.com/chin-up/): supinated grip about shoulder width, lower until the arms are fully extended, pull until the chin is over the bar or the bar touches the upper chest, chest up; primary lats, secondary biceps, rear deltoids, forearm flexors.

Note: the search budget ran out before a peer-reviewed kinematic study of the chin-up could be found and opened, so there are no measured joint angles here.

**Where the sources disagree.**

- Top: chin level with the bar (ACE), chin clearing the bar (NASM), or bar to upper chest (StrengthLog). Chosen: chin just over the bar.
- Grip width: shoulder width (ACE, StrengthLog) or slightly narrower (NASM). Chosen: shoulder width.
- Legs: not specified. Common practice is legs straight under the body or knees bent and crossed if the bar is low. Chosen: legs straight and together, slightly in front of the body (hollow), which reads clearest.

![Chin-up: man top, woman bottom](coach-review/chin-up.png)

### Barbell shrug (`barbell-shrug`)

**Points the spec marks coach to check:** knee lower limit 165 (ACE soft knees versus house rule 170); load_fwd_cm -3 to 10 (bar against the front of the thighs).

**Spec.**

- Start position: - Standing tall, feet hip width, knees soft (165 to 180), hips extended (170 to 180), trunk vertical, neutral spine. - Bar held at arm's length against the front of the thighs, arms straight (elbow 170 to 180) and hanging by the sides (shoulder 0 to 15). - Shoulders relaxed down, bar roughly over the midfoot. - Head in line with the spine, gaze forward.
- End position: - Shoulders lifted straight up towards the ears as high as possible. - Arms still straight, bar risen only by the shoulder lift (a few centimetres), still close to the thighs. - Knees, hips, trunk and head unchanged.

| Position | Joint | Spec | Man | Woman |
| --- | --- | --- | --- | --- |
| start | Knee | 165 to 180 | 178 | 178 |
| start | Hip | 170 to 180 | 176 | 176 |
| start | Trunk from vertical | -5 to 5 | 2 | 2 |
| start | Elbow | 170 to 180 | 178 | 175 |
| start | Upper arm to trunk | 0 to 25 | 19 | 16 |
| start | Load over midfoot (cm) | -3 to 10 | 11 | 9 |
| end | Knee | 165 to 180 | 178 | 178 |
| end | Hip | 170 to 180 | 176 | 176 |
| end | Trunk from vertical | -5 to 5 | 2 | 2 |
| end | Elbow | 170 to 180 | 178 | 175 |
| end | Upper arm to trunk | 0 to 25 | 19 | 16 |
| end | Load over midfoot (cm) | -3 to 10 | 11 | 10 |

Angles in degrees: knee, hip and elbow are inside angles (180 is straight); left / right where they differ. Measured on the stills shown.

**Sources.**

- [Shrug, ACE Exercise Library](https://www.acefitness.org/resources/everyone/exercise-library/72/shrug/): barbell; knees slightly bent, hips straight, back tall; overhand grip about shoulder width; raise the shoulders straight up towards the ears as high as possible, lower slowly; do not roll the shoulders; strengthens the trapezius and upper back.
- [Barbell Shrug, StrengthLog](https://www.strengthlog.com/barbell-shrug/): barbell held with straight arms in front of the body; lift the shoulders straight up as high as possible and lower; primary upper trapezius, secondary forearm flexors.
- [Modifying a shrug exercise can facilitate the upward rotator muscles of the scapula (Pizzari et al. 2014, Clin Biomech 29(2):201-5), abstract via Europe PMC](https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=DOI:10.1016/j.clinbiomech.2013.11.011&resultType=core&format=json): the standard shrug is done with the arms at the sides (0 degrees of shoulder abduction); upper trapezius is the main muscle measured.
- [Correct Cues for Scapular Motion, ACE Certified News 2012](https://www.acefitness.org/certifiednewsarticle/2384/correct-cues-for-scapular-motion/): elevation is the shoulder blade moving up the rib cage (a shrug); a dropped head increases upper trapezius involvement and elevation, so keep the head neutral.

**Where the sources disagree.**

- Knees: ACE says slightly bent; the house rule for standing lifts is at least 170. Chosen: 165 to 180 (soft but nearly straight).
- Grip width: ACE says about shoulder width; many coaches go slightly wider so the hands clear the thighs. Chosen: shoulder width or just outside, overhand.
- Rolling: all sources agree on straight up and down, no rolling.

![Barbell shrug: man top, woman bottom](coach-review/barbell-shrug.png)

### Dumbbell front raise (`front-raise`)

**Points the spec marks coach to check:** end shoulder upper bound 110.

**Spec.**

- Start position: - Standing tall, feet hip-width, knees soft, trunk vertical, core braced. - Dumbbells against the fronts of the thighs, palms facing the body, elbows straight or slightly bent. - Shoulders down and back. Spine neutral, head neutral, eyes forward.
- End position: - Both arms raised straight in front to shoulder height, parallel to the floor (shoulder about 80 to 110), elbows still slightly bent. - Trunk still vertical: no lean back, no low back arch. Shoulders not shrugged. Wrists straight.

| Position | Joint | Spec | Man | Woman |
| --- | --- | --- | --- | --- |
| start | Knee | 170 to 180 | 178 | 178 |
| start | Hip | 170 to 180 | 179 | 180 |
| start | Trunk from vertical | -5 to 5 | -0 | 0 |
| start | Elbow | 155 to 180 | 172 | 172 |
| start | Upper arm to trunk | 0 to 30 | 25 | 24 |
| end | Knee | 170 to 180 | 178 | 178 |
| end | Hip | 170 to 180 | 180 | 180 |
| end | Trunk from vertical | -5 to 5 | 0 | 0 |
| end | Elbow | 155 to 180 | 172 | 172 |
| end | Upper arm to trunk | 80 to 110 | 92 | 92 |

Angles in degrees: knee, hip and elbow are inside angles (180 is straight); left / right where they differ. Measured on the stills shown.

**Sources.**

- [Front Raise, ACE Exercise Library](https://www.acefitness.org/resources/everyone/exercise-library/54/front-raise): feet hip-width or split stance, pronated grip with dumbbells against the fronts of the thighs, elbows straight or slightly bent, torso upright with no low back arch, raise until the arms are level with the shoulders and parallel to the floor, slight external rotation from 60 to 70 degrees, neutral wrists, head in line with the spine.
- [Dumbbell front shoulder raise, Human Kinetics (Tumminello, Your Workout PERFECTED)](https://us.humankinetics.com/blogs/excerpt/dumbbell-front-shoulder-raise): stand tall, feet hip-width, elbows slightly bent, raise until the elbows are just above forehead height, no swinging.
- [Coratella et al. 2020, deltoid and pectoral EMG in lateral raise variations and the frontal raise, IJERPH (PMC7503819)](https://pmc.ncbi.nlm.nih.gov/articles/PMC7503819): frontal raise to 90 degrees of shoulder flexion with the elbow almost fully extended; anterior deltoid and clavicular pectoralis most active.

**Where the sources disagree.**

- Height: shoulder level, arms parallel to the floor (ACE, Coratella 90 degrees) vs elbows above forehead height (Tumminello). Chosen: shoulder height, shoulder angle 80 to 110.
- Grip: pronated (ACE) vs neutral thumbs up (Coratella). Chosen: pronated.

![Dumbbell front raise: man top, woman bottom](coach-review/front-raise.png)

### Dumbbell hammer curl (`hammer-curl`)

**Points the spec marks coach to check:** end elbow 30 to 60; end shoulder up to 20; start load_fwd_cm -5 to 10 (dumbbells beside the thighs).

**Spec.**

- Start position: Standing tall, feet about hip width, knees and hips straight, trunk vertical, neutral spine, shoulder blades down and back, head neutral, eyes forward. Arms hanging by the sides (shoulder 0 to 15), elbows straight, one dumbbell in each hand with a neutral grip (palms facing the thighs, thumbs forward), dumbbells alongside the thighs, wrists straight. Load over the midfoot.
- End position: Elbows flexed until the dumbbells reach the front of the shoulders (elbow inside angle about 30 to 60), thumbs up, palms still facing in, wrists straight. Upper arms still close to the sides, drifting forward no more than about 20 degrees. Trunk still vertical, no lean back, shoulders not shrugged.

| Position | Joint | Spec | Man | Woman |
| --- | --- | --- | --- | --- |
| start | Knee | 170 to 180 | 178 | 178 |
| start | Hip | 170 to 180 | 179 | 179 |
| start | Trunk from vertical | -5 to 5 | -0 | -0 |
| start | Elbow | 165 to 180 | 172 | 166 |
| start | Upper arm to trunk | 0 to 15 | 9 | 12 |
| start | Load over midfoot (cm) | -5 to 10 |  |  |
| end | Knee | 170 to 180 | 178 | 178 |
| end | Hip | 170 to 180 | 179 | 179 |
| end | Trunk from vertical | -5 to 5 | -0 | -0 |
| end | Elbow | 25 to 70 | 45 | 48 |
| end | Upper arm to trunk | 0 to 25 | 13 | 15 |

Angles in degrees: knee, hip and elbow are inside angles (180 is straight); left / right where they differ. Measured on the stills shown.

**Sources.**

- [Hammer Curl, ACE Exercise Library](https://www.acefitness.org/resources/everyone/exercise-library/10/hammer-curl/): split stance, core braced, shoulder blades down and back, head in line; closed neutral grip with palms facing the body; start with dumbbells alongside the thighs and elbows fully extended; curl until the dumbbells reach the front of the shoulders; elbows close to the body and not drifting forward; wrists straight; no back arching or shrugging; lower until elbows are fully extended.
- [Bicep Curl, ACE Exercise Library](https://www.acefitness.org/resources/everyone/exercise-library/70/bicep-curl/): wrists, elbows and shoulders in a straight line at the start, elbows kept by the sides, chest still, only the arms move.
- [Kleiber, Kunz and Disselhorst-Klug, Muscular coordination of biceps brachii and brachioradialis in elbow flexion with respect to hand position, Frontiers in Physiology 2015](https://www.frontiersin.org/articles/10.3389/fphys.2015.00215/full): in the neutral (hammer) and supinated positions biceps brachii and brachioradialis work at a similar level across 0 to 120 degrees of elbow flexion; biceps activity does not change with hand position.
- [Biceps curl, Wikipedia](https://en.wikipedia.org/wiki/Biceps_curl): brachioradialis works best with palms facing in, brachialis is unaffected by forearm rotation, elbows kept at the sides, no swinging. Supporting source.
- The search budget ran out before an NASM hammer curl page could be found (guessed NASM URLs returned 404), so NASM is not cited here.

**Where the sources disagree.**

- Stance: ACE uses a split stance for stability; most coaching uses a parallel hip-width stance. Chosen: parallel stance about hip width (symmetric figure, house rule standing start).
- Arms: both at once or alternating (ACE allows both). Chosen: both arms together.
- Top height: ACE says to the front of the shoulders; the EMG study covered up to 120 degrees of flexion. Chosen: forearm close to vertical, elbow inside angle about 30 to 60, elbows staying by the sides.

![Dumbbell hammer curl: man top, woman bottom](coach-review/hammer-curl.png)

### Barbell reverse curl (`reverse-curl`)

**Points the spec marks coach to check:** end elbow [30, 65]: 'forearms nearly vertical', derived from Oliveira et al. supinated curl range; load_fwd_cm start [0, 15] and end [10, 30]: bar in front of the thighs then the shoulders, not measured.

**Spec.**

- Start position: Standing tall, feet hip width, knees and hips straight, trunk vertical. Barbell held with an overhand (pronated) grip, hands about shoulder width, arms hanging straight, bar resting against the front of the thighs. Wrists straight. Shoulders down and back, head neutral, eyes forward.
- End position: Elbows bent until the forearms are nearly vertical, bar in front of the upper chest or shoulders, knuckles up, wrists straight (not cocked back or curled). Upper arms still by the sides (or a few degrees forward). Trunk vertical: no leaning back, no hip drive.

| Position | Joint | Spec | Man | Woman |
| --- | --- | --- | --- | --- |
| start | Knee | 170 to 180 | 178 | 178 |
| start | Hip | 170 to 180 | 179 | 179 |
| start | Trunk from vertical | -5 to 5 | -0 | -0 |
| start | Elbow | 160 to 180 | 168 | 168 |
| start | Upper arm to trunk | 0 to 15 | 13 | 10 |
| start | Load over midfoot (cm) | 0 to 15 | 14 | 11 |
| end | Knee | 170 to 180 | 178 | 178 |
| end | Hip | 170 to 180 | 179 | 179 |
| end | Trunk from vertical | -5 to 5 | -0 | -0 |
| end | Elbow | 30 to 75 | 47 | 47 |
| end | Upper arm to trunk | 0 to 25 | 13 | 10 |
| end | Load over midfoot (cm) | 10 to 30 | 27 | 25 |

Angles in degrees: knee, hip and elbow are inside angles (180 is straight); left / right where they differ. Measured on the stills shown.

**Sources.**

- [Barbell reverse curl, Weight Training Guide](https://weighttraining.guide/exercises/barbell-reverse-curl/): stand with a shoulder-width overhand grip, elbows at the sides, curl until the forearms are nearly vertical, lower under control, keep the body still, no swinging. Target: brachioradialis; synergists: biceps and brachialis; wrist extensors stabilise.
- [Reverse Barbell Curl, StrengthLog](https://www.strengthlog.com/reverse-barbell-curl/): overhand grip about shoulder width, upper arms at the sides or slightly forward, do not let them travel back, keep tension at the bottom. Primary: biceps; secondary: forearm flexors.
- [Effect of the shoulder position on the biceps brachii EMG in different dumbbell curls, Oliveira et al., J Sports Sci Med 2009 (PMC full text)](https://pmc.ncbi.nlm.nih.gov/articles/PMC3737788/): standing curl with the arms alongside the body; elbow range about 132 degrees, starting from near full extension (about 20 degrees of flexion). Activity rises towards the top of the concentric phase. Used for the standing posture and elbow range (this study used a supinated grip).
- [Biceps curl, Wikipedia](https://en.wikipedia.org/wiki/Biceps_curl): reverse curl uses a pronated, shoulder-width grip, elbows tucked and stationary, bar driven to the shoulders; works the forearm muscles more than the biceps. Extra source only.

Note: ExRx and ACE pages could not be loaded (ExRx 403; no ACE reverse curl page found).

**Where the sources disagree.**

- Primary muscle: brachioradialis (Weight Training Guide, Wikipedia) versus biceps (StrengthLog). The overhand grip puts the biceps at a mechanical disadvantage and the brachioradialis and brachialis do much of the work. Chosen: forearms first, biceps second.
- Upper arm: strictly at the sides (Weight Training Guide) versus at the sides or slightly forward (StrengthLog). Chosen: at the sides, a little forward drift at the top is acceptable, never backwards.

![Barbell reverse curl: man top, woman bottom](coach-review/reverse-curl.png)

### Hanging straight-leg raise (`hanging-leg-raise`)

**Points the spec marks coach to check:** end trunk -35 to 5 (backward tilt under the bar, not sourced); hip lower bound 60 (above horizontal allowed, short of toes-to-bar).

**Spec.**

- Start position: - Dead hang, overhand grip about shoulder-width, arms straight (elbow 170 to 180), shoulder 165 to 180, shoulders set down. - Body straight: hip 165 to 180, knee 165 to 180, trunk -10 to 10, legs together, toes pointed. - Neutral spine and head.
- End position: - Straight legs (knee 160 to 180) raised to at least horizontal: hip 60 to 100. - Pelvis tucked, lower back slightly rounded; torso tilts back to keep balance under the bar: trunk -35 to 5. - Arms straight (elbow 165 to 180), shoulder 145 to 180, no shrug, head neutral.

| Position | Joint | Spec | Man | Woman |
| --- | --- | --- | --- | --- |
| start | Knee | 165 to 180 | 174 | 174 |
| start | Hip | 165 to 180 | 177 | 177 |
| start | Trunk from vertical | -10 to 10 | -2 | -2 |
| start | Elbow | 170 to 180 | 178 | 178 |
| start | Upper arm to trunk | 165 to 180 | 170 | 169 |
| end | Knee | 160 to 180 | 174 | 174 |
| end | Hip | 60 to 100 | 89 | 90 |
| end | Trunk from vertical | -35 to 5 | 3 | 2 |
| end | Elbow | 165 to 180 | 178 | 178 |
| end | Upper arm to trunk | 145 to 180 | 169 | 169 |

Angles in degrees: knee, hip and elbow are inside angles (180 is straight); left / right where they differ. Measured on the stills shown.

**Sources.**

- [Hanging Leg Raise, StrengthLog](https://www.strengthlog.com/hanging-leg-raise/): hang with legs fully extended, lift the legs in front as high as you can without swinging, lower with control; abs and hip flexors primary, obliques secondary; bending the knees is the easier knee raise.
- [Hanging Knee Raises, Healthline (medically reviewed by a NASM-CPT)](https://www.healthline.com/health/fitness/hanging-knee-raises): the straight-leg version raises straight legs until parallel to the floor; toes-to-bar is the harder version; posterior pelvic tilt and light glute squeeze so the lower back does not arch; no swinging.
- [Hanging Knee Raises, PureGym](https://puregym.com/exercises/abs/hanging-knee-raises): shoulder-width overhand grip, dead hang with shoulders down, pelvis tucked; lats braced with straight arms to stop the swing; straight legs lengthen the lever and make it harder.
- Supplementary, from search summary only: an EMG study (Escamilla et al. 2006) found hanging knee-ups among the highest for rectus abdominis and obliques, with high rectus femoris (hip flexor) activity.

**Where the sources disagree.**

- Height: legs parallel to the floor (Healthline) versus as high as possible up to toes-to-bar (StrengthLog). Chosen: legs at least parallel: hip 60 to 100. Toes-to-bar is a different, harder variation.
- Pelvis: tucked (Healthline, PureGym) versus not mentioned (StrengthLog). Chosen: posterior tilt at the top.

![Hanging straight-leg raise: man top, woman bottom](coach-review/hanging-leg-raise.png)

### Hack squat (`hack-squat`)

**Points the spec marks coach to check:** trunk [-50, -25]: the back lies on the sled, whose angle (often about 45 degrees from the floor) is not sourced; end hip [55, 100]: not sourced, derived from knee about 90 with the trunk on the pad; start knee and hip from 165: sources prefer not locking out, unlike the house rule of 170.

**Spec.**

- Start position: Standing on the platform with the back, hips and shoulders against the sled pads, shoulders under the shoulder pads, hands on the handles. Feet about shoulder width in the middle of the platform, toes slightly out. Knees and hips nearly straight (165 to 180), soft knees. Trunk reclined along the sled's back pad, neutral spine, head back on or in line with the pad.
- End position: Knees bent to about 90 or slightly deeper, thighs about parallel to the foot platform, knees pushed out in line with the toes, heels flat. Back, hips and shoulders still on the pads (no tail tucking off the pad), neutral spine, head in line.

| Position | Joint | Spec | Man | Woman |
| --- | --- | --- | --- | --- |
| start | Knee | 165 to 180 | 174 | 174 |
| start | Hip | 150 to 180 | 160 | 162 |
| start | Trunk from vertical | -50 to -25 | -45 | -48 |
| end | Knee | 60 to 110 | 74 | 77 |
| end | Hip | 55 to 100 | 90 | 93 |
| end | Trunk from vertical | -50 to -25 | -45 | -48 |

Angles in degrees: knee, hip and elbow are inside angles (180 is straight); left / right where they differ. Measured on the stills shown.

**Sources.**

- [Hack squat, Healthline (medically reviewed by Daniel Bubnis, MS, NASM-CPT)](https://www.healthline.com/health/fitness-exercise/hack-squat): shoulders and back against the pads, feet shoulder width and not too high on the plate, lower until the knees reach 90 degrees, push through the back of the feet to stand; quads main target, with glutes and hamstrings.
- [Hack squat exercise, Topend Sports](https://www.topendsports.com/fitness/technique/squats-hack.htm): back and shoulders pressed to the pad throughout, feet shoulder width with toes slightly out, lower until the thighs are about parallel to the platform, knees in line with the toes, do not lock the knees at the top; faults are back rounding or arching, knees out of line, locking out.
- [Hack squat, Breaking Muscle (Lee Boyce, strength coach)](https://breakingmuscle.com/hack-squat/): feet about hip width in the middle of the platform, heels flat through the whole range, chest proud, hips in contact with the pad, lower until the thigh is about 90 degrees to the hip if pain-free, knees track with the feet, stop just short of full lockout; faults are shallow reps, heels lifting, slouching.

NASM, ACE and ExRx pages for the machine hack squat were not available (NASM 404, ExRx 403), and the one hack squat study found (Clark et al. 2019, trunk muscle activation in back and hack squats) could not be opened. This file rests on coaching sources only.

**Where the sources disagree.**

- Foot width: hip width (Breaking Muscle) versus shoulder width (Healthline, Topend). Chosen: about shoulder width, toes slightly out, feet mid-platform.
- Depth: knees 90 (Healthline), thighs parallel to the platform (Topend). These are close on most machines. Chosen: knee about 90 or a little deeper (inside 60 to 100).
- Top: Healthline returns to standing; Topend and Breaking Muscle stop short of lockout. Chosen: knees nearly straight but soft (165 to 180).

![Hack squat: man top, woman bottom](coach-review/hack-squat.png)

### Rope tricep pushdown (`rope-tricep-pushdown`)

**Points the spec marks coach to check:** start elbow [70, 100]: derived from forearm near horizontal with the hands at lower chest level, no source gives degrees; shoulder [0, 25] at start and [0, 20] at end: derived from elbows pinned at the sides; trunk [0, 12]: ACE says vertical, BarBend and Delavier allow a slight lean; hip [160, 180] with the slight lean; end elbow upper limit 180: ACE and Delavier say do not force a lockout.

**Spec.**

- Start position: Standing facing the cable column with a high pulley and a rope. Feet hip width, knees soft (160 to 180), hips straight to a very slight hinge, trunk upright to a few degrees forward, neutral spine, abdominals braced. Shoulder blades down and back, chest lifted, head neutral facing forward. Upper arms pinned beside the ribs, elbows under the shoulders (shoulder about 0 to 25). Elbows bent about 70 to 100, forearms near horizontal pointing at the pulley, hands near the lower chest, wrists straight.
- End position: Elbows extended to 165 to 180 (not locked hard), hands beside the thighs, rope ends level or slightly apart. Upper arms unchanged and still at the sides (shoulder about 0 to 20). Wrists straight. Trunk, hips, knees, head and feet unchanged.

| Position | Joint | Spec | Man | Woman |
| --- | --- | --- | --- | --- |
| start | Knee | 160 to 180 | 178 | 178 |
| start | Hip | 155 to 180 | 175 | 175 |
| start | Trunk from vertical | 0 to 15 | 6 | 6 |
| start | Elbow | 65 to 110 | 85 | 85 |
| start | Upper arm to trunk | 0 to 25 | 14 | 14 |
| end | Knee | 160 to 180 | 178 | 178 |
| end | Hip | 155 to 180 | 175 | 175 |
| end | Trunk from vertical | 0 to 15 | 6 | 6 |
| end | Elbow | 160 to 180 | 172 | 172 |
| end | Upper arm to trunk | 0 to 25 | 14 | 14 |

Angles in degrees: knee, hip and elbow are inside angles (180 is straight); left / right where they differ. Measured on the stills shown.

**Sources.**

- [Triceps Pushdowns, ACE Exercise Library](https://www.acefitness.org/resources/everyone/exercise-library/185/triceps-pushdowns/): feet hip width or staggered, abdominals braced with a natural arch in the low back, torso vertical, shoulder blades down and back; cable attachment above head height; elbows firmly at the sides, in line with the middle of the trunk, wrists neutral; extend fully but do not lock out, return slowly and stop when the elbows start to drift forward, around upper chest level. Faults: elbows drifting forward (recruits the lats), locking out, bent wrists, losing torso position. No angles in degrees.
- [Rope triceps pressdown, Human Kinetics](https://us.humankinetics.com/blogs/excerpt/rope-triceps-pressdown-exercise): face a high pulley with a rope, knees slightly bent, feet about shoulder width; overhand grip near the stoppers, rope at chest level, elbows tight against the sides, shoulder blades back and down, chest lifted; keep the elbows still, straighten the arms fully, spread the rope at the bottom, pause, return slowly. Triceps, lateral head emphasis. No angles given.
- [Rope tricep pushdown, Catalyst Athletics](https://catalystathletics.com/exercise/885/Rope-Tricep-Pushdown/): high attachment, elbows flexed with palms facing, trunk braced tightly, elbows close to the sides, extend the elbows maximally, return under control; spread the rope and partly pronate, or keep a neutral grip. Triceps primary.
- [Cable push-down, Human Kinetics (Delavier)](https://us.humankinetics.com/blogs/excerpt/cable-push-down): only the elbow moves; feet together or staggered; torso still, no swaying or arching; elbows close to the sides; start with hands on the rope, elbows at the sides and arms bent; press until the hands reach the thighs; pause one second; stop short of full lockout if the elbows hurt.
- [Triceps pushdown, BarBend](https://barbend.com/triceps-pushdown/): bend the legs and lean forward slightly for stability, staggered stance allowed; upper arms tucked and pinned; drive the handle down toward the thighs until the arm straightens; faults: pushing the attachment away from the body, momentum and swaying.
- [Maeo et al., Eur J Sport Sci 2023;23(7):1240-1250 (via Europe PMC, PMID 35819335)](https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=EXT_ID:35819335%20AND%20SRC:MED&resultType=core&format=json): extra source. Cable elbow extension trained with the arm overhead gave more triceps growth than with the arm in the neutral position (the pushdown arm position), so the pushdown works but trains the long head less.

**Where the sources disagree.**

- Trunk: ACE wants the torso vertical; BarBend leans forward slightly; Delavier says only keep the torso still. Chosen: upright to a very small forward lean (0 to 12), glutes and abdominals braced.
- Stance: hip width (ACE), shoulder width (Human Kinetics rope), staggered (BarBend, Delavier, ACE allows). Chosen: feet hip width, knees soft.
- Start height: hands at chest level (Human Kinetics rope), elbows at the middle of the trunk (ACE), handle near eye level (BarBend). Chosen: forearms close to horizontal, hands near the lower chest, elbow about 70 to 100, elbows at the sides.
- Finish: hands to the thighs (Delavier, BarBend), maximal extension (Catalyst, Human Kinetics), not locked out (ACE, Delavier). Chosen: elbows 165 to 180, hands beside the thighs, not forced.
- Grip at the bottom: spread and pronate the rope (Catalyst, Human Kinetics) or keep neutral (Catalyst option). Chosen: neutral grip, rope ends held level in front; spreading the rope is not drawn.

![Rope tricep pushdown: man top, woman bottom](coach-review/rope-tricep-pushdown.png)

### Seated resistance band row (`band-row`)

**Points the spec marks coach to check:** all angle ranges: carried over from the cable seated row, not measured for a floor band row; band at the arch of the shoe.

**Spec.**

- Start position: Sitting tall on the floor, legs out in front with the knees a little bent, heels down, toes up. The band runs behind the arches of both feet. One end in each fist, palms facing, arms long, shoulders down.
- End position: Fists at the lower ribs, elbows bent and drawn back close to the sides, shoulder blades together, trunk still upright. The band is taut from the feet to both fists.

| Position | Joint | Spec | Man | Woman |
| --- | --- | --- | --- | --- |
| start | Knee | 145 to 175 | 162 | 162 |
| start | Hip | 70 to 115 | 74 | 73 |
| start | Trunk from vertical | -5 to 15 | 5 | 5 |
| start | Elbow | 160 to 180 | 168 | 168 |
| start | Upper arm to trunk | 45 to 100 | 66 | 65 |
| end | Knee | 145 to 175 | 162 | 162 |
| end | Hip | 70 to 115 | 78 | 78 |
| end | Trunk from vertical | -10 to 5 | -0 | -0 |
| end | Elbow | 50 to 110 | 55 | 60 |
| end | Upper arm to trunk | 0 to 45 | 32 | 44 |

Angles in degrees: knee, hip and elbow are inside angles (180 is straight); left / right where they differ. Measured on the stills shown.

**Sources.**

- [Seated Resistance Band Row, Sweat](https://sweat.com/exercises/seated-resistance-band-row): sitting on the floor, legs in front, the band looped round the feet, row with the back upright.
- [Resistance Band Row, Healthline](https://www.healthline.com/health/resistance-band-row-exercise): seated band row and its variations.
- [Resistance Tube Seated Row, Body-Solid](https://bodysolid.com/exercises/article/140/Resistance_Tube_-_Seated_Row): arms long to start, palms facing each other.
- [Seated Row, Illinois Extension](https://eat-move-save.extension.illinois.edu/move/exercise/seated-row): band round the feet, sitting tall, pull towards the body, shoulder blades together.

These were read as search summaries on 22 December 2026, not page by page. The angle ranges are derived from the cable seated row's researched spec (`cable-seated-row`) and are for the coach to check.

![Seated resistance band row: man top, woman bottom](coach-review/band-row.png)

### Band pull-apart (`band-pull-apart`)

**Points the spec marks coach to check:** fists 6 degrees below shoulder level; all angle ranges are derived, not measured.

**Spec.**

- Start position: Standing tall, feet hip width. Arms out in front at shoulder height, elbows almost straight, fists about shoulder width apart, palms down, the band just taut.
- End position: Arms open to the sides, still near shoulder height, elbows with the same slight bend, the band across the chest. Shoulder blades together, shoulders down, ribs down.

| Position | Joint | Spec | Man | Woman |
| --- | --- | --- | --- | --- |
| start | Knee | 165 to 180 | 178 | 178 |
| start | Hip | 170 to 180 | 180 | 180 |
| start | Trunk from vertical | -5 to 5 | 0 | 0 |
| start | Elbow | 155 to 180 | 169 | 168 |
| start | Upper arm to trunk | 75 to 100 | 82 | 82 |
| end | Knee | 165 to 180 | 178 | 178 |
| end | Hip | 170 to 180 | 180 | 180 |
| end | Trunk from vertical | -5 to 5 | 0 | 0 |
| end | Elbow | 155 to 180 | 169 | 168 |
| end | Upper arm to trunk | 75 to 100 | 82 | 82 |

Angles in degrees: knee, hip and elbow are inside angles (180 is straight); left / right where they differ. Measured on the stills shown.

**Sources.**

- [Band Pull-Apart, Muscle and Strength](https://www.muscleandstrength.com/exercises/band-pull-apart): band at shoulder height, arms straight but not locked, hands about shoulder width apart, palms down; pull until the band reaches the chest.
- [Fukunaga et al. 2022, Band Pull-Apart Exercise: Effects of Movement Direction and Hand Position on Shoulder Muscle Activity, Int J Sports Phys Ther (PMC8975561)](https://pmc.ncbi.nlm.nih.gov/articles/PMC8975561): 10 men; the posterior deltoid and upper trapezius were most active palm down, the infraspinatus and lower trapezius palm up.
- [Best rear delt exercises, BarBend](https://barbend.com/best-rear-delt-exercises/).

These were read as search summaries on 22 December 2026, not page by page.

**Where the sources disagree.**

- Palm down (Muscle and Strength; most posterior deltoid) or palm up (more lower trapezius). Chosen: palm down.

![Band pull-apart: man top, woman bottom](coach-review/band-pull-apart.png)

