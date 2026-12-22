# Plan engine

How 4Core turns onboarding answers into a training week and daily targets. Everything here is pure maths in
`packages/core/src/plan-engine/` with tests. The app only asks the questions and shows the result.

Status: design. The rules below are what the code must do; the example table at the end is what the snapshot tests
check.

## 1. Inputs

Every answer changes the plan, the targets or both. The property test in `plan-engine.test.ts` changes one answer at a
time and fails if neither changes.

| Answer | Asked today | Values | Changes |
| --- | --- | --- | --- |
| Goal | Yes | Build muscle, Get fitter for sport, More energy, Recover better, **Lose fat** (new, 18+ only), **Train for an event** (new) | Split, volume, cardio, energy, protein |
| Event | **New** | The list in section 4 | Session types, phases, carbs |
| Event date | **New** (Goal plans had it for three events) | 2 to 52 weeks away | Phase of each week, taper |
| Current level for the event | **New** | Weekly distance band, recent race time or “Not sure”, longest ride, longest swim, longest hike, season start | Starting distances, run paces |
| Experience | Yes | New to it, Some experience, Experienced | Sets per muscle, split, deload timing, RIR |
| Days per week | Yes | 2 to 6 | Split, number of sessions, weekly kcal |
| Session length | **New** (fixed at 75 min today) | 30, 45, 60, 75, 90 min (under 18: up to 60, and the engine caps every session at 60, long runs, rides, bricks and hikes too) | Where the week sits in its set band (30 min the bottom, 90 the top), session caps, training kcal |
| Usual time | Yes | Morning, After school or work, Evening | Session time, the order of strength and cardio on a shared day, the caffeine cut-off |
| Equipment | Yes | Full gym, Home dumbbells, Bodyweight only | Exercises, conditioning kit |
| Sex | Yes | Female, Male | BMR, safe minimum kcal, water fallback |
| Age | Yes (birthday) | 16+ | BMR, youth limits, caffeine cap, deficits |
| Height | Yes, optional | cm | BMR |
| Weight | Yes, optional | kg | BMR, protein, carbs, water, training kcal |
| Day-to-day activity | Yes | Mostly sitting, On my feet a bit, On my feet a lot, Physical job | NEAT factor |
| Body response | Yes, optional | Hard to gain, In between, Easy to gain, Not sure | Build: hard gainers +5%, easy gainers half the surplus. Lose fat: hard gainers 15% deficit, easy gainers 20%. In between and Not sure: no change |
| Best lifts | Yes, optional | Weight and reps for five lifts or their alternatives | Starting loads, strength level |
| Running level | **New** (shown when the plan has runs) | None, up to 10 km a week, 10 to 25, 25 to 40, 40+ | Run durations and distances, long run |
| Injuries or limitations | **New** (Plan settings had shoulder, knee, lower back) | None, Shoulder, Elbow or wrist, Lower back, Hip, Knee, Ankle or foot | Exercise choices, impact of cardio |
| Preferred cardio | **New** | Run, Cycle, Row, Swim, Walk, Mixed | Modality of non-event cardio |

New onboarding screens, all one question each and all skippable except the event screen when the goal is an event:

1. **Train for an event** is a fifth goal card. Choosing it opens **Which event?** (searchable list, section 4), then
   **When is it?** (date picker, 2 to 52 weeks ahead; team season asks for the season start), then **Where are you
   now?**:
   - Running events: weekly distance band and “Your recent 5K or 10K time” with a “Not sure” button.
   - Triathlon and duathlon: the same running question, plus “Can you swim 400 m without stopping?” (triathlon) and
     “Your longest ride in the last month” (under 1 h, 1 to 2 h, over 2 h).
   - Sportive: longest ride, and the event distance (up to 100 km, 100 to 160 km, over 160 km).
   - Open-water swim: longest continuous swim (under 400 m, 400 to 1500 m, over 1500 m) and event distance.
   - Hiking trek: longest hike (under 3 h, 3 to 6 h, a full day) and whether it has multiple days at altitude.
   - Powerlifting: uses best lifts. Combat, hybrid fitness race, functional fitness, obstacle race, team sport: running level only.
2. **How long can you train?** Session length, after days per week.
3. **Anything to work around?** Injuries or limitations, multi-select with “Nothing”.
4. **Favourite cardio?** Preferred cardio. Hidden for events whose cardio is fixed (running, triathlon, swim, sportive).
5. **How much do you run now?** Running level, shown only when the plan has runs and no event level was asked.

## 2. Rules, with sources

Where evidence is mixed the rule says so and picks the safer, simpler option.

### Strength volume and frequency

- **Weekly hard sets per muscle** (a hard set is within 0 to 4 reps of failure) for the main groups (chest, back,
  shoulders, quads, hamstrings, glutes):

  | Goal | New to it | Some experience | Experienced |
  | --- | --- | --- | --- |
  | Build muscle | 8 to 10 | 10 to 14 | 12 to 18 |
  | Get fitter for sport, Event (strength block) | 6 to 8 | 6 to 10 | 8 to 12 |
  | More energy | 6 to 8 | 6 to 10 | 8 to 10 |
  | Recover better | 4 to 6 | 4 to 8 | 6 to 8 |
  | Lose fat | 8 to 10 | 8 to 12 | 10 to 12 |
  | Endurance event (base / build / peak / taper) | 6 to 8 / 4 to 6 / 3 to 5 / 2 to 4 | same | same |

  Session length picks the place in the band: 30 min sessions sit at the bottom, 90 min at the top.

  Arms, calves and core get about half. Under 18s are capped at 12.
  Sources: Schoenfeld, Ogborn and Krieger 2017 (dose-response, more sets more growth up to about 10+ a week);
  Pelland et al. 2026 meta-regression (diminishing returns past about 10 to 20 sets); ACSM position stand on
  progression models (Ratamess et al. 2009). Evidence is mixed above 20 sets: we never prescribe it.
- **Frequency:** each main group at least twice a week whenever days allow (Schoenfeld, Ogborn and Krieger 2016;
  Grgic et al. 2018 found frequency matters little once volume is equal, so twice a week is chosen for spreading
  sets, not for a frequency effect).
- **Sets per session:** each session is trimmed to fit its length (and any cardio sharing the day), accessories
  first. Same-muscle hard sessions are 48 h apart (ACSM 2009).

### Splits by goal and days

Session names are plain words (section 6). A day can hold two parts, such as “Full body + Easy run”.

| Days | Build muscle | Get fitter for sport | More energy | Recover better | Lose fat |
| --- | --- | --- | --- | --- | --- |
| 2 | Full body, Full body | Full body, Intervals | Full body, Full body | Full body, Mobility | Full body, Full body |
| 3 | Full body x3 | Full body, Intervals, Full body + Easy run | Full body, Easy cardio, Full body | Full body, Mobility, Full body | Full body, Easy cardio, Full body |
| 4 | Upper, Lower, Upper, Lower | Full body, Intervals, Full body, Easy run | Full body, Easy cardio, Full body, Easy cardio | Full body, Easy cardio, Full body, Mobility | Full body, Easy cardio, Full body, Full body |
| 5 | Upper, Lower, Push, Pull, Legs | Lower, Upper, Intervals, Easy run, Conditioning | Full body, Easy cardio, Full body, Mobility, Full body | Full body, Mobility, Full body, Easy cardio, Mobility | Full body, Easy cardio, Full body, Easy cardio, Full body |
| 6 | Push, Pull, Legs x2 | Lower, Upper, Intervals, Easy run, Full body, Long run | Full body, Easy cardio, Full body, Easy cardio, Full body, Mobility | Full body, Easy cardio, Mobility, Full body, Easy cardio, Mobility | Full body, Easy cardio, Full body, Easy cardio, Full body, Mobility |

Sessions go on Mon and Thu (2 days); Mon, Wed, Sat (3); Mon, Tue, Thu, Sat (4); Mon, Tue, Wed, Fri, Sat (5); Mon to Sat
(6). Training days always equal days per week (tested), and every week keeps a rest day.

“Get fitter for sport” is hybrid: strength plus 2 to 3 runs or conditioning sessions (2 at 3 to 4 days, 3 at 5 to 6).
“More energy” adds a daily step target of 8,000 (7,000 if Mostly sitting, to start). “Recover better” keeps RIR at 3,
sessions to 45 min where possible and adds a 9,000 steps target. “Lose fat” keeps strength training (8 to 12 sets per main
muscle) and adds easy cardio and 10,000 steps (8,000 if Mostly sitting). It is not offered to under 18s, who see “Get
fitter for sport” and “More energy” instead.

### Concurrent training

- Interference is small for hypertrophy and maximal strength, larger for power, and larger with running than cycling,
  and grows with endurance frequency and duration (Wilson et al. 2012; Schumann et al. 2022). Evidence is mixed for
  trained people; the rules below are cautious.
- Hard runs (Intervals, Tempo, Hill, Marathon pace, Conditioning, Speed and agility) are never the day before a Lower,
  Legs, Squat or Deadlift day. A test checks every goal, day count, event and phase.
- On a shared day the goal’s main part goes first: strength first for strength goals, cardio first for endurance
  events (Murlasits et al. 2018). Morning members get the cardio part as a separate note: “On a shared day, do the
  second part later if you can. 6 hours apart works best.”
- Build muscle members who choose cardio get Cycle or Row as the default conditioning.

### Endurance

- **Easy and hard:** about 80% of weekly endurance time easy (can talk in full sentences, RPE 3 to 4), 20% hard
  (Seiler 2010; Stöggl and Sperlich 2014). Pyramidal and polarised give similar results for recreational athletes
  (Rosenblat et al. 2019): we use “mostly easy, 1 to 2 hard sessions a week”, never more than 2.
- **Long run** is at most 30% of weekly running time, and at most 3 h 15 min for the marathon, 2 h for the half
  (common coaching practice; Daniels’ Running Formula).
- **Weekly distance rises at most 10% a week**, with a step-back week every fourth week. Evidence is mixed: Buist et
  al. 2008 found no difference between 10% and faster increases in novices; Nielsen et al. 2014 found more injuries
  above 30%. 10% is the cautious choice.
- **Starting volume** comes from running level: None 3 x 20 min run-walk; up to 10 km 3 x 25 min; 10 to 25 km
  4 x 35 min; 25 to 40 km 5 x 40 min; 40+ 5 x 50 min. Session length caps every session except the long run.
- **Paces** from a recent race time use Riegel’s formula (`T2 = T1 x (D2/D1)^1.06`); without one, effort only.

### Periodisation for events

- Phases worked back from the event date with `splitPhases` (already in `goal-phases.ts`): Base, Build, Peak,
  Taper. Under 6 weeks there is no base.
- **Taper:** 7 to 14 days for endurance events (2 weeks for marathon, 70.3, full triathlon and ultra; 1 week for
  the rest), volume down 40 to 60%, intensity kept (Bosquet et al. 2007; Mujika and Padilla 2003). Powerlifting and
  combat: 1 week, volume down, a final heavy single or sharp pads only.
- **Counting sets (Pelland et al. 2026):** a hard set counts 1 for the muscle an exercise mainly trains (its first
  main muscle) and 0.5 for every other muscle it works: front shoulders in a press, biceps in a row, glutes in a
  squat. Conditioning rounds, benchmarks, burpees and carries are timed conditioning and count 0. Why this plan,
  the engine and the Advanced mode card all use this one count (`setShares` in `training-plan.ts`).
- **Staying in the band:** the top of the band is a hard limit and no main muscle goes over it, in any of the 1,800
  tested plans (a test requires 0). After scaling, sets come off, isolation work first, until every main muscle is
  at or under the top. A cut never pushes a muscle that is in band under the bottom unless nothing else is left; then
  the engine takes the cut that does least harm. Then it tops up muscles under the bottom, one set at a time, only
  where the session still fits its minutes and nothing goes over the top.
- **Where the bottom of the band is out of reach** (791 of 1,800 tested plans have a main muscle under it, down from
  1,216, nearly all for these reasons). The engine keeps the plan to the time and kit, and never pads past the top to
  make up. When no set fits on the exercises already there, it adds a new exercise for the short muscle (isolation
  first, 2 sets), or moves a set from a muscle at the top of its band to one under it:

  | Cause | Plans | Muscles most often short | Most sets short |
  | --- | --- | --- | --- |
  | 30 min sessions: not enough time for the sets | 402 | chest, quads, hamstrings | 10 |
  | Under 18: 60 min cap and a band as narrow as 12 to 12 | 179 | quads, chest, back | 9 |
  | Two strength days or fewer (cardio takes the others) | 109 | quads, chest, back | 10 |
  | Bodyweight only (was 450 before the at-home options) | 79 | back, shoulders, hamstrings | 6 |
  | Sessions already full at the chosen length | 17 | back, chest, shoulders | 4 |
  | Topping up one muscle would push another over the top | 5 | chest, shoulders, back | 3 |

- **At-home options for bodyweight plans:** table inverted rows, towel door rows, door frame rows, bodyweight single-leg
  RDLs, sliding leg curls, Nordic curl negatives, hamstring walkouts, split squats, reverse lunges, rear-foot-elevated
  split squats and assisted sissy squats, each with a short safety note (`HOME_SAFETY` in `exercises.ts`). Only
  bodyweight plans pick them: with dumbbells or a gym there is a better choice. Pull-up bars, dips, hanging raises,
  the ab wheel and partner Nordics stay out.
- **Telling the member:** when a main muscle is under its band, Why this plan says so (`band-shortfall.ts`), for
  example “Chest gets 8 sets a week. Research suggests 10 or more for your goal.”, with the simplest fix: 15 more
  minutes a session, one more day, or both. Each fix is checked by building the plan again with it, and only fixes
  that work are offered, as one-tap buttons (`applyPlanFix` saves the change and makes the plan again). Under 18 it
  never offers more than 60 minutes. Bodyweight plans also suggest a resistance band as the cheapest upgrade.
- **Adults with a gym or dumbbells, 45 min or more and 3 or more days:** 64 plans miss a floor (was 66). A test holds
  that number and it should only go down. Every one is limited by session length or the goal's week:

  **Two strength days, both full at the chosen length (the goal puts cardio on the other days) (47):**

  - perform beginner 3d gym 45min: chest 4, back 4.5, quads 4.5, hamstrings 5, glutes 5.5 (band 6 to 8)
  - perform beginner 3d gym 60min: quads 5 (band 6 to 8)
  - perform beginner 3d dumbbells 45min: chest 4, back 4.5, quads 4.5, hamstrings 5 (band 6 to 8)
  - perform beginner 4d gym 45min: chest 5, back 5.5 (band 6 to 8)
  - perform beginner 4d dumbbells 45min: back 4.5 (band 6 to 8)
  - perform beginner 5d gym 45min: chest 4, shoulders 5 (band 6 to 8)
  - perform intermediate 3d gym 45min: chest 5, back 5.5, quads 4, hamstrings 4.5, glutes 5 (band 6 to 10)
  - perform intermediate 3d dumbbells 45min: chest 5, back 5.5, quads 4.5, hamstrings 5 (band 6 to 10)
  - perform intermediate 3d dumbbells 60min: quads 5.5 (band 6 to 10)
  - perform intermediate 4d gym 45min: quads 5.5, hamstrings 5.5 (band 6 to 10)
  - perform intermediate 5d gym 45min: chest 5, back 5.5, shoulders 5.5 (band 6 to 10)
  - perform advanced 3d gym 45min: chest 4, back 6.5, shoulders 7, quads 4, hamstrings 4.5, glutes 5 (band 8 to 12)
  - perform advanced 3d gym 60min: chest 6, quads 6.5 (band 8 to 12)
  - perform advanced 3d dumbbells 45min: chest 3, back 4.5, shoulders 5.5, quads 5.5, hamstrings 5.5, glutes 7.5 (band 8 to 12)
  - perform advanced 3d dumbbells 60min: chest 6, back 7, quads 7.5, hamstrings 7.5 (band 8 to 12)
  - perform advanced 4d gym 45min: chest 4, shoulders 7, quads 6, hamstrings 6.5, glutes 6.5 (band 8 to 12)
  - perform advanced 4d dumbbells 45min: chest 3, back 4.5, shoulders 7, hamstrings 7.5 (band 8 to 12)
  - perform advanced 5d gym 45min: chest 5, back 6, shoulders 5.5, quads 6.5 (band 8 to 12)
  - perform advanced 5d gym 60min: chest 6, shoulders 7 (band 8 to 12)
  - perform advanced 5d dumbbells 45min: chest 5.5, back 5.5, shoulders 6.5, quads 6, hamstrings 6, glutes 6.5 (band 8 to 12)
  - maintain beginner 3d gym 45min: chest 5, back 5.5 (band 6 to 8)
  - maintain beginner 3d dumbbells 45min: back 4.5 (band 6 to 8)
  - maintain beginner 4d gym 45min: chest 5, back 5.5 (band 6 to 8)
  - maintain beginner 4d dumbbells 45min: back 4.5 (band 6 to 8)
  - maintain intermediate 3d gym 45min: quads 5.5, hamstrings 5.5 (band 6 to 10)
  - maintain intermediate 4d gym 45min: quads 5.5, hamstrings 5.5 (band 6 to 10)
  - maintain advanced 3d gym 45min: chest 4, back 7.5, shoulders 7, quads 7, hamstrings 7.5, glutes 7.5 (band 8 to 10)
  - maintain advanced 3d dumbbells 45min: chest 4, back 6.5, shoulders 7.5, quads 7 (band 8 to 10)
  - maintain advanced 3d dumbbells 60min: hamstrings 7.5 (band 8 to 10)
  - maintain advanced 4d gym 45min: chest 4, back 7.5, shoulders 7, quads 7, hamstrings 7.5, glutes 7.5 (band 8 to 10)
  - maintain advanced 4d dumbbells 45min: chest 4, back 6.5, shoulders 7.5, quads 7 (band 8 to 10)
  - maintain advanced 4d dumbbells 60min: hamstrings 7.5 (band 8 to 10)
  - lean advanced 3d dumbbells 45min: back 4.5 (band 6 to 8)
  - lean advanced 4d dumbbells 45min: back 4.5 (band 6 to 8)
  - lean advanced 5d dumbbells 45min: back 4.5 (band 6 to 8)
  - lean advanced 6d dumbbells 45min: back 4.5 (band 6 to 8)
  - lose beginner 3d gym 45min: chest 4, shoulders 7, quads 4.5, hamstrings 6.5, glutes 6.5 (band 8 to 10)
  - lose beginner 3d gym 60min: quads 7.5 (band 8 to 10)
  - lose beginner 3d dumbbells 45min: chest 4, back 6.5, shoulders 7.5, quads 7 (band 8 to 10)
  - lose beginner 3d dumbbells 60min: quads 7 (band 8 to 10)
  - lose intermediate 3d gym 45min: chest 4, shoulders 7, quads 6, hamstrings 6.5, glutes 6.5 (band 8 to 12)
  - lose intermediate 3d gym 60min: chest 7 (band 8 to 12)
  - lose intermediate 3d dumbbells 45min: chest 3, back 4.5, shoulders 7, hamstrings 7.5 (band 8 to 12)
  - lose advanced 3d gym 45min: chest 4, back 9, shoulders 8, quads 5.5, hamstrings 5.5, glutes 6 (band 10 to 12)
  - lose advanced 3d gym 60min: chest 7, back 9.5, shoulders 9.5, hamstrings 9.5, glutes 9.5 (band 10 to 12)
  - lose advanced 3d dumbbells 45min: chest 2, back 4.5, shoulders 6.5, quads 8.5, hamstrings 8.5 (band 10 to 12)
  - lose advanced 3d dumbbells 60min: chest 9, back 8.5, quads 9 (band 10 to 12)

  **Three or more strength days, all full at 45 min (13):**

  - build intermediate 3d gym 45min: chest 8, shoulders 9, hamstrings 9 (band 10 to 14)
  - build intermediate 3d dumbbells 45min: back 9.5, quads 9 (band 10 to 14)
  - build advanced 3d gym 45min: chest 8, back 11, shoulders 10, quads 11.5, hamstrings 11, glutes 10.5 (band 12 to 18)
  - build advanced 3d dumbbells 45min: chest 10.5, back 9 (band 12 to 18)
  - build advanced 4d gym 45min: chest 10 (band 12 to 18)
  - perform advanced 6d gym 45min: back 7.5 (band 8 to 12)
  - perform advanced 6d dumbbells 45min: back 7.5 (band 8 to 12)
  - lose advanced 4d gym 45min: chest 9, back 8.5, shoulders 9.5, hamstrings 9 (band 10 to 12)
  - lose advanced 4d dumbbells 45min: chest 9.5, quads 9 (band 10 to 12)
  - lose advanced 5d gym 45min: chest 9, back 8.5, shoulders 9.5, hamstrings 9 (band 10 to 12)
  - lose advanced 5d dumbbells 45min: chest 9.5, quads 9 (band 10 to 12)
  - lose advanced 6d gym 45min: chest 9, back 8.5, shoulders 9.5, hamstrings 9 (band 10 to 12)
  - lose advanced 6d dumbbells 45min: chest 9.5, quads 9 (band 10 to 12)

  **Glutes already at the top: every dumbbell quad lift adds glute sets, and there is no quad-only dumbbell lift (4):**

  - maintain advanced 3d dumbbells 90min: quads 7 (band 8 to 10)
  - maintain advanced 4d dumbbells 90min: quads 7 (band 8 to 10)
  - lose beginner 3d dumbbells 90min: quads 7 (band 8 to 10)
  - lose advanced 3d dumbbells 90min: quads 9 (band 10 to 12)

- **Session length:** sessions are never padded past the band. When they average 10 or more minutes under the
  chosen length, the plan says so: “Your plan needs about 40 min a session, not the 60 you chose.” and why. It shows
  on the plan step in onboarding, on Train and in Why this plan.
- **Deloads:** every 4th week (3 up, 1 down) for Some experience and Experienced, every 6th for New to it. Sets x 0.6,
  RIR +1, cardio time x 0.7 (Bell et al. 2023 Delphi consensus; evidence on timing is mostly expert opinion). Event
  plans use their step-back weeks instead.
- **Powerlifting under 18:** no heavy singles and no 1RM. Peak and taper stay at sets of 3 at RPE 8 (2 in reserve).
- **Missed weeks** already re-plan in `goal-phases.ts`; the new engine keeps that.

### Progression, failure and rest

- **Double progression:** add reps up to the top of the range, then add load (+2.5 kg upper, +5 kg lower, smallest
  dumbbell jump at home) (ACSM 2009).
- **Reps in reserve:** compounds 1 to 3, isolation 0 to 2, last set of an isolation exercise may go to failure.
  New to it: 2 to 3 on everything, no failure on heavy compounds. Experienced: the last set of an isolation exercise
  may go to failure (RPE 10). Under 18: RIR at least 2 on compounds, no 1RM
  testing. Training to failure gives similar growth to stopping close (Refalo et al. 2023; Robinson et al. 2024), with
  more fatigue (Helms et al. 2016 for the RIR scale).
- **Rest days:** at least one full rest day a week, never more than 3 hard days in a row.

### Nutrition

- **Energy:** BMR by Mifflin-St Jeor (Mifflin et al. 1990; ADA 2005 review found it the most accurate) x NEAT factor
  (Mostly sitting 1.2, On my feet a bit 1.35, On my feet a lot 1.5, Physical job 1.65), plus the planned day’s
  training: `(MET - 1) x kg x hours`, METs from the 2024 Compendium of Physical Activities (Herrmann et al. 2024).
  Rest-day and training-day targets differ.
- **Goal change:** Build muscle +8% (at most +350 kcal, half on rest days; Iraki et al. 2019 suggest a small surplus
  for trained lifters). Lose fat -17.5% (15 to 20% by body response, at most 500 kcal; Helms et al. 2014 suggest losing
  0.5 to 1% of body weight a week). Recover better: maintenance, no deficit, because a deficit impairs recovery.
  More energy, Get fitter for sport and every event: maintenance. Weigh-in adjustments apply after, as now.
- **Safe limits:** never below 1,200 kcal (women) or 1,500 kcal (men); never a deficit under 18; never a deficit on
  an event plan; no weight-cutting, making weight or water-loading advice for any event, combat and powerlifting
  included. Energy availability below 30 kcal per kg of fat-free mass is a red flag (IOC REDs consensus, Mountjoy et
  al. 2023): a deficit is capped so estimated energy availability stays at 30 or above. Fat-free mass comes from body
  fat estimated by BMI, age and sex (Deurenberg, Weststrate and Seidell 1991).
- **Protein:** g per kg: Build muscle 2.0, Lose fat 2.2 (in a deficit), Recover better, Get fitter for sport and
  combat 1.8, More energy 1.6, endurance events 1.6, strength events 2.0 (ISSN, Jäger et al. 2017: 1.4 to 2.0, higher
  in a deficit).
- **Carbohydrate by training load** (Thomas, Erdman and Burke 2016, ACSM / Academy / Dietitians of Canada): rest or
  light day 3 to 5 g/kg; about 1 h moderate 5 to 7; 1 to 3 h endurance 6 to 10; over 4 h 8 to 12. The target is the
  bottom of the band for the day’s planned minutes. Strength goals start at 4 to 5 g/kg on training days (ISSN,
  Kerksick et al. 2018) and 3 g/kg on rest days.
- **Fat** is 20 to 35% of energy on every day (tested for every week the engine makes). If protein + carbs + 20% fat is
  more than the energy target, energy rises to fit (an endurance day must be fuelled). Fat is capped at 35%: carbs
  fill the rest. In the Lose fat deficit, fat is 25% and carbs take the rest, never under 2 g/kg.
- **Hydration:** 35 ml per kg (EFSA 2010 reference of about 2.0 L women, 2.5 L men from drinks and food when no weight
  is given), plus 500 ml per hour of training (ACSM fluid replacement, Sawka et al. 2007: drink to limit loss to 2%).
- **Caffeine:** 400 mg a day for adults, 3 mg per kg for under 18s (EFSA 2015). None after 14:00 for Evening members,
  shown as a tip.

## 3. Goals give different weeks

See the split table. The key differences, for a member training 4 days:

- **Build muscle:** Upper, Lower, Upper, Lower. 10 to 14 sets per main muscle, RIR 1 to 2, no cardio, +8% kcal,
  2.0 g/kg protein.
- **Get fitter for sport:** Full body, Intervals, Full body, Easy run (5 and 6 days start with Lower, so no hard run
  comes the day before it). 6 to 10 sets, a run of 20 to 40 min, 80/20
  effort, maintenance kcal, 1.8 g/kg protein, carbs 5 to 7 g/kg on run days.
- **More energy:** Full body, Easy cardio, Full body, Easy cardio, 8,000 steps. 6 to 10 sets, maintenance, 1.6 g/kg.
- **Recover better:** Full body, Easy cardio, Full body, Mobility, 9,000 steps. 4 to 8 sets at RIR 3, maintenance
  kcal, 1.8 g/kg.
- **Lose fat:** Full body, Easy cardio, Full body, Full body, 10,000 steps. 8 to 12 sets, 15 to 20% under maintenance
  (at most 500 kcal), 2.2 g/kg, never under the calorie floors or energy availability of 30. Adults only.

## 4. Events

Each event has its own sessions, phases and level question. “S” is a strength session (Full body or the event’s
strength day), sized by the endurance volume table above.

| Event | Sessions it uses | Base | Build | Peak | Taper |
| --- | --- | --- | --- | --- | --- |
| 5K | Full body, Easy run, Easy run with strides, Intervals, Tempo run, Long run | Easy runs, strides, 2 S | + Intervals | Intervals at 5K pace | 1 week, 50% |
| 10K | Full body, Easy run, Easy run with strides, Intervals, Tempo run, Long run | Easy runs, 2 S | + Tempo | Intervals at 10K pace | 1 week, 50% |
| Half marathon | Full body, Easy run, Easy run with strides, Intervals, Tempo run, Long run | Long run to 75 min | Tempo to 30 min | Long run to 2 h | 10 days |
| Marathon | Full body, Easy run, Easy run with strides, Intervals, Tempo run, Long run, Marathon pace run | Long run to 1 h 45 | Marathon pace in long run | Long run to 3 h 15 | 2 weeks |
| Ultra | Full body, Easy run, Intervals, Long run, Hill run, Back-to-back long run | Time on feet | Hills | Back-to-backs | 2 weeks |
| Triathlon, sprint | Full body, Easy run, Long run, Easy ride, Tempo ride, Long ride, Swim technique, Swim endurance, Brick | Technique, easy | + Brick | Race-pace brick | 1 week |
| Triathlon, Olympic | Full body, Easy run, Long run, Easy ride, Tempo ride, Long ride, Swim technique, Swim endurance, Brick | | | | 10 days |
| Triathlon, 70.3 | Full body, Easy run, Long run, Easy ride, Tempo ride, Long ride, Swim technique, Swim endurance, Brick | | | | 2 weeks |
| Triathlon, full distance | Full body, Easy run, Long run, Easy ride, Tempo ride, Long ride, Swim technique, Swim endurance, Brick | | | | 2 weeks |
| Duathlon | Full body, Easy run, Intervals, Long run, Easy ride, Long ride, Brick | | | | 1 week |
| Hybrid fitness race | Strength, Easy run, Run intervals, Run and stations, Station practice, Race simulation | (from Goal plans) | | | 1 week |
| Functional fitness competition | Squat and press, Power and pull, Gymnastics, Easy run, Conditioning, Mixed conditioning, Benchmark day | (from Goal plans) | | | 1 week |
| Cycling sportive | Full body, Easy ride, Tempo ride, Hill repeats, Long ride | Long ride 2 h | Hills | Long ride to 80% of event time | 1 week |
| Open-water swim | Full body, Swim technique, Swim endurance, Swim intervals, Open-water practice, Easy cardio | | | Open-water practice | 1 week |
| Obstacle race | Full body, Grip and carry, Easy run, Intervals, Long run, Hill run | | | | 1 week |
| Boxing or combat sport bout | Strength, Power, Easy run, Conditioning rounds, Sparring (own session) | (from Goal plans) | | | 1 week |
| Powerlifting meet | Squat day, Bench day, Deadlift day, Accessory day | Volume (5s) | Intensity (3s) | Heavy singles (under 18: 3s at RPE 8, no 1RM) | 1 week, openers only (under 18: 3s) |
| Team sport season | Full body, Easy run, Conditioning, Speed and agility, Team training | Pre-season | Pre-season build | In-season maintenance (2 S max) | none |
| Hiking trek | Full body, Legs and core, Easy cardio, Hike, Hike with a pack, Stairs or incline walk | Hikes to 3 h | Weighted pack | Back-to-back hikes | 1 week |

“Sessions it uses” is generated from the engine, through every phase, 2 to 6 days, under and over 18 and with ankle
or foot trouble, and a test checks it stays exact. “Own session” is one the member logs (Log a session). S in the
phase columns is a strength session. The app never names a brand for the hybrid fitness race or functional fitness
(a test checks).

Every event keeps at least one rest day, and Sparring and Team training are the member’s own sessions (logged from
Log a session), never coached. No technique coaching, no weight cut.

## 5. Example members

Generated from the engine for the week of 14 December 2026 (`packages/core/tests/plan-members.mjs`, snapshot-tested in
`plan-engine.test.mjs`). Event members are in week 1, the base phase. Grams are protein / carbs / fat, with fat’s share
of energy.

| Member | Answers | Week | kcal training / rest | P / C / F training | P / C / F rest | Water |
| --- | --- | --- | --- | --- | --- | --- |
| Aisha, 24 F, 165 cm 60 kg | Build muscle, New to it, 4 x 60 min, Full gym, On my feet a bit | Mon Upper, Tue Lower, Wed rest, Thu Upper, Fri rest, Sat Lower, Sun rest | 2,140 / 1,900 | 120 / 240 / 78 (33%) | 120 / 189 / 74 (35%) | 2.4 L |
| Tom, 31 M, 180 cm 82 kg | Build muscle, Experienced, 6 x 75 min, Full gym, Mostly sitting | Mon Push, Tue Pull, Wed Legs, Thu Push, Fri Pull, Sat Legs, Sun rest | 2,570 / 2,250 | 164 / 328 / 67 (23%) | 164 / 246 / 68 (27%) | 3.2 L |
| Leah, 17 F, 163 cm 55 kg | Get fitter for sport, Some experience, 4 x 60 min (asked 75, capped under 18), Home dumbbells, On my feet a bit | Mon Full body, Tue Intervals, Wed rest, Thu Full body, Fri rest, Sat Easy run, Sun rest | 2,000 / 1,790 | 99 / 275 / 56 (25%) | 99 / 192 / 70 (35%) | 2.3 L |
| Marcus, 28 M, 185 cm 90 kg | Get fitter for sport, Experienced, 5 x 60 min, Full gym, Physical job, runs 10 to 25 km | Mon Lower, Tue Upper, Wed Intervals, Thu rest, Fri Easy run, Sat Conditioning, Sun rest | 3,560 / 3,180 | 162 / 450 / 124 (31%) | 162 / 355 / 124 (35%) | 3.5 L |
| Priya, 45 F, 160 cm 70 kg | More energy, New to it, 3 x 45 min, Bodyweight, Mostly sitting, likes walk | Mon Full body, Tue rest, Wed Easy cardio, Thu rest, Fri rest, Sat Full body, Sun rest | 1,880 / 1,610 | 112 / 257 / 45 (22%) | 112 / 210 / 36 (20%) | 2.8 L |
| Chloe, 33 F, 168 cm 82 kg | Lose fat, New to it, 3 x 45 min, Full gym, Mostly sitting, likes walk | Mon Full body, Tue rest, Wed Easy cardio, Thu rest, Fri rest, Sat Full body, Sun rest | 1,780 / 1,720 | 180 / 164 / 45 (23%) | 180 / 164 / 38 (20%) | 3.3 L |
| Raj, 41 M, 176 cm 98 kg | Lose fat, Some experience, 4 x 60 min, Full gym, On my feet a bit, lower-back injury, likes cycle | Mon Full body, Tue Easy cardio, Wed rest, Thu Full body, Fri rest, Sat Full body, Sun rest | 2,400 / 2,100 | 216 / 233 / 67 (25%) | 216 / 196 / 50 (21%) | 3.9 L |
| Dev, 52 M, 175 cm 88 kg | Recover better, Some experience, 4 x 45 min, Full gym, On my feet a lot, knee injury, likes cycle | Mon Full body, Tue Easy cardio, Wed rest, Thu Full body, Fri rest, Sat Mobility, Sun rest | 2,790 / 2,580 | 158 / 332 / 92 (30%) | 158 / 264 / 99 (35%) | 3.4 L |
| Sophie, 34 F, 168 cm 64 kg | 5K on 2027-02-20, New to it, 3 x 45 min, Full gym, On my feet a bit, recent 5K in 27:30, runs 10 to 25 km (base phase) | Mon Easy run, Tue rest, Wed Easy run with strides, Thu rest, Fri rest, Sat Long run, Sun rest | 2,150 / 1,840 | 102 / 320 / 52 (22%) | 102 / 197 / 72 (35%) | 2.6 L |
| James, 39 M, 178 cm 76 kg | Marathon on 2027-04-18, Some experience, 5 x 75 min, Full gym, Mostly sitting, recent 10K in 48:00, runs 25 to 40 km (base phase) | Mon Easy run, Tue Easy run with strides, Wed Easy run + Full body, Thu rest, Fri Easy run, Sat Long run, Sun rest | 2,600 / 2,020 | 122 / 395 / 59 (20%) | 122 / 228 / 69 (31%) | 3.1 L |
| Nina, 36 F, 170 cm 62 kg | Triathlon, 70.3 on 2027-05-01, Some experience, 6 x 75 min, Full gym, On my feet a bit, runs 10 to 25 km (base phase) | Mon Swim technique, Tue Easy run, Wed Swim endurance + Full body, Thu Easy ride, Fri Long ride, Sat Long run, Sun rest | 2,230 / 1,820 | 99 / 320 / 61 (25%) | 99 / 197 / 71 (35%) | 2.7 L |
| Kwame, 29 M, 183 cm 86 kg | Hybrid fitness race on 2027-03-06, Some experience, 5 x 60 min, Full gym, On my feet a lot, runs 10 to 25 km (base phase) | Mon Strength, Tue Run intervals, Wed rest, Thu Easy run, Fri Strength, Sat Run and stations, Sun rest | 3,060 / 2,800 | 155 / 430 / 80 (24%) | 155 / 300 / 109 (35%) | 3.3 L |
| Sam, 22 M, 176 cm 72 kg | Boxing or combat sport bout on 2027-02-06, Some experience, 5 x 60 min, Full gym, On my feet a bit (base phase) | Mon Strength, Tue Power, Wed rest, Thu Conditioning rounds, Fri rest, Sat Easy run, Sun Easy run | 2,570 / 2,320 | 130 / 360 / 68 (24%) | 130 / 247 / 90 (35%) | 2.8 L |
| Ella, 27 F, 166 cm 68 kg | Powerlifting meet on 2027-03-20, Experienced, 4 x 90 min, Full gym, On my feet a bit (base phase) | Mon Squat day, Tue Bench day, Wed rest, Thu Deadlift day, Fri rest, Sat Accessory day, Sun rest | 2,100 / 1,920 | 136 / 272 / 52 (22%) | 136 / 204 / 62 (29%) | 2.7 L |
| Ravi, 61 M, 172 cm 80 kg | Hiking trek on 2027-04-03, New to it, 3 x 60 min, Home dumbbells, On my feet a bit (base phase) | Mon Legs and core, Tue rest, Wed Stairs or incline walk, Thu rest, Fri rest, Sat Hike, Sun rest | 2,800 / 2,130 | 128 / 427 / 65 (21%) | 128 / 240 / 73 (31%) | 3.5 L |
| Grace, 48 F, 167 cm 66 kg | Cycling sportive on 2027-03-06, New to it, 4 x 75 min, Full gym, Mostly sitting (base phase) | Mon Easy ride, Tue Full body, Wed rest, Thu Tempo ride, Fri rest, Sat Long ride, Sun rest | 2,260 / 1,570 | 106 / 347 / 50 (20%) | 106 / 198 / 39 (22%) | 2.9 L |

## 6. Session names

Plain words only, no split jargon on screen. This list is `SESSION_NAMES` in `plan-engine.ts`: a test sweeps the
engine's answers and fails on any session name not here, and another checks this list matches the code.

- Strength: Full body, Upper, Lower, Push, Pull, Legs, Legs and core, Strength, Power, Squat day, Bench day,
  Deadlift day, Accessory day, Squat and press, Power and pull, Gymnastics, Grip and carry.
- Running: Easy run, Easy run with strides, Intervals, Run intervals, Tempo run, Long run, Hill run, Marathon pace
  run, Back-to-back long run.
- Cycling: Easy ride, Tempo ride, Hill repeats, Long ride.
- Swimming: Swim technique, Swim endurance, Swim intervals, Open-water practice.
- Mixed: Brick, Conditioning, Conditioning rounds, Mixed conditioning, Run and stations, Station practice, Race
  simulation, Benchmark day, Speed and agility, Team training.
- Other: Easy cardio, Mobility, Hike, Hike with a pack, Stairs or incline walk.

Added on purpose: Power (combat camps), Easy run with strides (5K and 10K), Hike with a pack, Team training, Strength
and the hybrid race and functional fitness names (Run and stations, Race simulation, Benchmark day, Gymnastics, Squat
and press, Power and pull, Mixed conditioning), which come from the Goal plans engine. Mapped to listed names: Fight
camp rounds is Conditioning rounds, Road work is Easy run, Running intervals is Run intervals, Engine is
Conditioning. The hiking trek's strength day is Legs and core, as its row in the event table says.

Every cardio session has a target: time or distance, and effort in plain words (“easy, you can talk”, “hard, a few
words at a time”) with RPE in Advanced mode. Runs, rides, walks and hikes open the GPS recorder; swims, intervals,
conditioning and mobility open a timer.

## Lift swaps

“Know your best lifts?” has swap buttons for people who train with other kit. Each alternative’s weight becomes the
lift’s by a stated rule of thumb. These are rough guides, not measured conversions: machines, sleds and grips vary a
lot. So a level worked out from one is always labelled “Estimate from your …”, in onboarding and on the muscle map,
and a logged set of the lift itself replaces it. Where the first-weight estimates (`lift-estimates.ts`) already link
two lifts, the swap uses the same ratio (a test checks).

| Lift | Alternative | Rule |
| --- | --- | --- |
| Bench press | Flat dumbbell press | Each dumbbell is about 37% of the bench press |
| Bench press | Machine chest press | Bench press is about 85% of the stack |
| Squat | Hack squat | Squat is about 80% of the hack squat |
| Squat | Leg press | Squat is about 40% of a 45-degree leg press |
| Deadlift | Trap bar deadlift | Deadlift is about 90% of the trap bar deadlift |
| Deadlift | Romanian deadlift | A Romanian deadlift is about 70% of the deadlift |
| Overhead press | Dumbbell shoulder press | Each dumbbell is about 38% of the overhead press |
| Pull-up | Lat pulldown | A pulldown of about 90% of bodyweight counts as one bodyweight pull-up |
| Pull-up | Assisted pull-up | Bodyweight less the help is the load pulled, never more than bodyweight |

What was typed and which alternative it was are kept (`known_lifts.exercise_id`), so the estimate can be redone if a
rule changes.

## Log activity

From the + button, for anything done away from the logger. Pick it from a searchable list (generic words only, a
test checks), then how long, how hard (Easy, Moderate or Hard; in Advanced mode an RPE, where 4 and under is easy, 5
and 6 moderate, 7 and up hard), and optionally how far and a note.

- **Energy:** `(MET - 1) x kg x hours`, the same net formula as the plan’s training energy, rounded to 5 kcal. METs
  come from the 2024 Adult Compendium (Herrmann et al. 2024), one code per effort (table below). With no weight saved, 65 kg
  (women) or 80 kg (men).
- **Energy core:** from scoring version 4, an extra activity’s energy is added to that day’s calorie target, as
  carbohydrate, at most 1,000 kcal a day. For Lose fat only half the estimate is added back, so the deficit holds.
  This is not burn back: calories from a watch, GPS or an imported workout are only added when the member turns burn
  back on in Settings (off by default, never under 18), and daily active calories and steps are never added. An activity that counts as the planned session adds nothing more: the
  training-day target already has it. The phone and game-sync use the same rule.
- **Performance and XP:** it is saved as a finished workout, so it goes through the workout rules: 50 XP, at most 2
  workouts a day, inside the daily XP cap.
- **Planned sessions:** it counts as the matching session in the plan at 80% of the planned time, as GPS sessions do.
  Short of that it is an extra session with the share it reached: that share of XP and of Performance, which it
  never closes. With nothing to stand in for, a session under 20 minutes earns its share (10 minutes is half).
- **Limits:** 5 minutes to 5 hours a log; a distance only for activities that have one, and never faster than is
  believable for the time (below); notes up to 280 characters.

| Activity | Easy | Moderate | Hard | Distance |
| --- | --- | --- | --- | --- |
| Swim | 5.8 (18240) | 5.8 (18292) | 8 (18290) | up to 6 km/h |
| Cycle | 4.3 (01015) | 8 (01030) | 10 (01040) | up to 60 km/h |
| Row | 5 (02071) | 7.5 (02072) | 11 (02073) | up to 20 km/h |
| Walk | 3 (17170) | 4.8 (17200) | 5.5 (17220) | up to 8 km/h |
| Hike | 6 (17080) | 7 (17010) | 7.8 (17012) | up to 8 km/h |
| Yoga | 2.3 (02150) | 4 (02160) | 8 (02153) | no |
| Pilates | 1.8 (02103) | 2.8 (02105) | 2.8 (02105) | no |
| Climbing | 5.8 (15537) | 7.3 (15535) | 8.8 (15534) | no |
| Football | 7 (15610) | 7 (15610) | 9.5 (15605) | no |
| Rugby | 6.3 (15562) | 8.3 (15560) | 8.3 (15560) | no |
| Basketball | 5 (15070) | 7.5 (15055) | 8 (15040) | no |
| Tennis | 4.5 (15685) | 6.8 (15675) | 8 (15676) | no |
| Padel | 4.5 (15685) | 6 (15680) | 6.8 (15675) | no |
| Squash | 7.3 (15652) | 7.3 (15652) | 12 (15650) | no |
| Boxing | 7 (15113) | 7.8 (15120) | 10.8 (15118) | no |
| Martial arts | 5.3 (15425) | 7.3 (15457) | 10.3 (15430) | no |
| Dance | 3.8 (03070) | 4.8 (02005) | 8 (02006) | no |
| HIIT class | 5 (02035) | 7 (02210) | 7.5 (02040) | no |
| Spin class | 6 (01220) | 9 (01270) | 10.8 (01236) | no |
| Ski | 4.3 (19150) | 6.3 (19160) | 8 (19170) | no |
| Snowboard | 4.3 (19150) | 6.3 (19160) | 8 (19170) | no |
| Surf | 3 (18220) | 3 (18220) | 5 (18222) | no |
| Other | 3.5 | 5 | 7 | no |

METs are 2024 Compendium values with their codes (pacompendium.com, read 13 December 2026). Where the Compendium has
no lower value, two efforts share one (Easy and Moderate swim are both 5.8). Padel has no entry, so tennis doubles
stands in. Other is a generic guess. The form shows the MET and weight used, such as “5.8 MET at 80 kg”.

## Advanced mode

Profile > Training > Advanced mode. Off by default, and kept on the phone (like celebration sounds), so it needs no
migration.

| | Off (plain words) | On |
| --- | --- | --- |
| How hard to go | “Stop with 2 reps left”, “All you’ve got, with good form” | “2 RIR · RPE 8” |
| Load | Nothing extra | About 80% of 1RM, and the weight when an e1RM is known |
| Progress | Nothing extra | e1RM for the lift, and the change on the 4 weeks before |
| Volume | Nothing extra | Weekly sets per muscle for the plan, top 6 |
| Deload | “Lighter week: fewer sets, same weights.” | “Deload week: about 30% fewer sets, same weights, RPE 7 at most.” |
| Failure (0 RIR sets) | “Last set: as many good reps as you can. Stop when your form slips.” | “Last set to failure. Stop when form breaks.” |

Every advanced number has an (i) with a short explanation (`ADVANCED_TERMS` in `advanced-training.ts`).
%1RM is Epley from the reps plus RIR, to the nearest 5%. The e1RM uses working sets of 10 reps or fewer. Weekly sets
per muscle use the engine's count: 1 for the main muscle, 0.5 for each muscle worked indirectly, conditioning 0. The plan editor still shows RIR, because RIR is what it edits.

## Existing members

The engine runs on saved answers. On the first launch after release, a member whose plan was never edited gets the new
plan from next Monday; one who edited their plan is asked first (“A new plan is ready. Keep yours or switch?”).
History, XP, levels and badges never change (scoring is forward-only, `scoring.ts`).

## References

- ACSM. Ratamess et al. 2009. Progression models in resistance training for healthy adults. MSSE 41(3).
- Bell L. et al. 2023. Integrating deloading into strength and physique sports training programmes. Sports Med Open.
- Bosquet L. et al. 2007. Effects of tapering on performance: a meta-analysis. MSSE 39(8).
- Buist I. et al. 2008. No effect of a graded training program on running injuries in novices. AJSM 36(1).
- Deurenberg P., Weststrate J., Seidell J. 1991. Body mass index as a measure of body fatness. Br J Nutr 65(2).
- EFSA 2010 dietary reference values for water; EFSA 2015 scientific opinion on the safety of caffeine.
- Grgic J. et al. 2018. Effect of resistance training frequency on gains in muscular strength. Sports Med 48.
- Helms E. et al. 2016. Application of the repetitions in reserve-based RPE scale. Strength Cond J 38(4).
- Herrmann S. et al. 2024. 2024 Adult Compendium of Physical Activities. J Sport Health Sci 13(1).
- Helms E., Aragon A., Fitschen P. 2014. Evidence-based recommendations for natural bodybuilding contest preparation.
  JISSN 11.
- Iraki J. et al. 2019. Nutrition recommendations for bodybuilders in the off-season. Sports 7(7).
- Jäger R. et al. 2017. ISSN position stand: protein and exercise. JISSN 14.
- Kerksick C. et al. 2018. ISSN exercise and sports nutrition review update. JISSN 15.
- Mifflin M. et al. 1990. A new predictive equation for resting energy expenditure. AJCN 51(2).
- Mountjoy M. et al. 2023. IOC consensus statement on REDs. BJSM 57(17).
- Mujika I. and Padilla S. 2003. Scientific bases for precompetition tapering strategies. MSSE 35(7).
- Murlasits Z. et al. 2018. The physiological effects of concurrent training sequence. J Sports Sci 36(11).
- Nielsen R. et al. 2014. Excessive progression in weekly running distance and risk of running-related injuries.
  JOSPT 44(10).
- Pelland J., Remmert J., Robinson Z., Hinson S., Zourdos M. 2026. The resistance training dose response:
  meta-regressions exploring the effects of weekly volume and frequency on muscle hypertrophy and strength gains.
  Sports Med 56(2):481-505. doi:10.1007/s40279-025-02344-w.
- Refalo M. et al. 2023. Influence of resistance training proximity-to-failure on hypertrophy. Sports Med 53.
- Robinson Z. et al. 2024. Exploring the dose-response relationship between estimated proximity to failure and
  strength and hypertrophy. Sports Med 54.
- Rosenblat M. et al. 2019. Polarized vs threshold training intensity distribution. JSCR 33(12).
- Sawka M. et al. 2007. ACSM position stand: exercise and fluid replacement. MSSE 39(2).
- Schoenfeld B., Ogborn D., Krieger J. 2016 (frequency) and 2017 (volume). Sports Med 46; J Sports Sci 35(11).
- Schumann M. et al. 2022. Compatibility of concurrent aerobic and strength training. Sports Med 52.
- Seiler S. 2010. What is best practice for training intensity and duration distribution? IJSPP 5(3).
- Stöggl T. and Sperlich B. 2014. Polarized training has greater impact on key endurance variables. Front Physiol 5.
- Thomas D., Erdman K., Burke L. 2016. Nutrition and athletic performance (ACSM / Academy / DC). MSSE 48(3).
- Wilson J. et al. 2012. Concurrent training: a meta-analysis. JSCR 26(8).
