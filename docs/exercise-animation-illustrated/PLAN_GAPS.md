# Plan gaps, 21 December 2026

Every plan the engine builds (5 goals, 2 to 6 days, 3 kinds of kit, 3 levels, adult and under 18), with every
exercise that is not done taken out of plans and swaps: coach to check, blocked and not for launch, plus the towel
door row. Which movement patterns each week still trains: vertical pull, horizontal pull, hinge, squat, push.
"Missing before" is the engine as it is; "missing now" is with those exercises out. Written by
`bun tools/plan_gaps.ts <PR 74 checkout> out/stills-statuses.json PLAN_GAPS.md` after `./py tools/plan_gaps_statuses.py`.

**Nothing merges with a gap.** 17 of the 24 groups have one. Taking the not-done exercises out opens no new gap:
every gap below was already in the engine.

- Bodyweight, every split: no vertical or horizontal pull, before and now. Nothing in the library fills them
  without something to pull on, and the door, door frame and table rows are not for launch. The floor back work
  (prone Y-T-W raise, reverse snow angel, prone back extension) trains the upper back but is not a pull. Options:
  band rows and band pulldowns for members with a band (no stills yet), or accept floor back work for bodyweight
  plans and say so. Yusuf's call.
- Dumbbells, every split: no vertical pull, before and now. Nothing in the library fills it with dumbbells alone.
  Options: a band pulldown (no stills yet), or accept rows as the only pull. Yusuf's call.
- Gym, one day a week (full body): no vertical pull, before and now. Done exercises fill it: the lat pulldown,
  neutral-grip pull-up or chin-up. A plan-engine change: the one full-body day should take a pulldown.

| Kit | Strength days | Plans | Missing before | Missing now (plans) | Upper-back work with no row | What could fill it (done unless marked) |
| --- | --- | --- | --- | --- | --- | --- |
| bodyweight | Full body, Full body, Full body | 33 | vertical pull (33); horizontal pull (33) | vertical pull (33 of 33); horizontal pull (33 of 33) | prone-ytw-raise, reverse-snow-angel | vertical pull: nothing in the library for this kit; horizontal pull: nothing in the library for this kit |
| bodyweight | Full body, Full body | 75 | vertical pull (75); horizontal pull (75) | vertical pull (75 of 75); horizontal pull (75 of 75) | prone-ytw-raise | vertical pull: nothing in the library for this kit; horizontal pull: nothing in the library for this kit |
| bodyweight | Full body | 12 | vertical pull (12); horizontal pull (12) | vertical pull (12 of 12); horizontal pull (12 of 12) | prone-ytw-raise | vertical pull: nothing in the library for this kit; horizontal pull: nothing in the library for this kit |
| bodyweight | Lower, Upper, Full body | 6 | vertical pull (6); horizontal pull (6) | vertical pull (6 of 6); horizontal pull (6 of 6) | prone-ytw-raise | vertical pull: nothing in the library for this kit; horizontal pull: nothing in the library for this kit |
| bodyweight | Lower, Upper | 6 | vertical pull (6); horizontal pull (6) | vertical pull (6 of 6); horizontal pull (6 of 6) | prone-ytw-raise | vertical pull: nothing in the library for this kit; horizontal pull: nothing in the library for this kit |
| bodyweight | Push, Pull, Legs, Push, Pull, Legs | 6 | vertical pull (6); horizontal pull (6) | vertical pull (6 of 6); horizontal pull (6 of 6) | prone-ytw-raise, reverse-snow-angel | vertical pull: nothing in the library for this kit; horizontal pull: nothing in the library for this kit |
| bodyweight | Upper, Lower, Push, Pull, Legs | 6 | vertical pull (6); horizontal pull (6) | vertical pull (6 of 6); horizontal pull (6 of 6) | prone-ytw-raise, reverse-snow-angel | vertical pull: nothing in the library for this kit; horizontal pull: nothing in the library for this kit |
| bodyweight | Upper, Lower, Upper, Lower | 6 | vertical pull (6); horizontal pull (6) | vertical pull (6 of 6); horizontal pull (6 of 6) | prone-ytw-raise, reverse-snow-angel | vertical pull: nothing in the library for this kit; horizontal pull: nothing in the library for this kit |
| dumbbells | Full body, Full body, Full body | 33 | vertical pull (33) | vertical pull (33 of 33) |  | vertical pull: nothing in the library for this kit |
| dumbbells | Full body, Full body | 75 | vertical pull (75) | vertical pull (75 of 75) |  | vertical pull: nothing in the library for this kit |
| dumbbells | Full body | 12 | vertical pull (12) | vertical pull (12 of 12) |  | vertical pull: nothing in the library for this kit |
| dumbbells | Lower, Upper, Full body | 6 | vertical pull (6) | vertical pull (6 of 6) |  | vertical pull: nothing in the library for this kit |
| dumbbells | Lower, Upper | 6 | vertical pull (6) | vertical pull (6 of 6) |  | vertical pull: nothing in the library for this kit |
| dumbbells | Push, Pull, Legs, Push, Pull, Legs | 6 | vertical pull (6) | vertical pull (6 of 6) |  | vertical pull: nothing in the library for this kit |
| dumbbells | Upper, Lower, Push, Pull, Legs | 6 | vertical pull (6) | vertical pull (6 of 6) |  | vertical pull: nothing in the library for this kit |
| dumbbells | Upper, Lower, Upper, Lower | 6 | vertical pull (6) | vertical pull (6 of 6) |  | vertical pull: nothing in the library for this kit |
| gym | Full body, Full body, Full body | 33 | none | none |  |  |
| gym | Full body, Full body | 75 | none | none |  |  |
| gym | Full body | 12 | vertical pull (12) | vertical pull (12 of 12) |  | vertical pull: lat-pulldown, neutral-pullup, chin-up, assisted-pullup (no stills yet), straight-arm-pulldown (no stills yet), band-pulldown (no stills yet) |
| gym | Lower, Upper, Full body | 6 | none | none |  |  |
| gym | Lower, Upper | 6 | none | none |  |  |
| gym | Push, Pull, Legs, Push, Pull, Legs | 6 | none | none |  |  |
| gym | Upper, Lower, Push, Pull, Legs | 6 | none | none |  |  |
| gym | Upper, Lower, Upper, Lower | 6 | none | none |  |  |

Patterns: vertical pull is a pulldown or pull-up, horizontal pull a row, squat includes lunges. Y-T-W raises, snow angels, face pulls and shrugs are upper-back work, not a row.

Taken out of plans and swaps for this run (16): barbell-row, bench-dip, cable-crunch, conv-deadlift, curtsy-lunge, db-pullover, door-frame-row, face-pull, glute-bridge, hip-thrust, ohp, pec-deck-fly, single-leg-bridge, sissy-squat, table-row, weighted-pull-up.
Groups with a gap: 17 of 24.
