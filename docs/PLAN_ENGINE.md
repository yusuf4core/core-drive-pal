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
| Goal | Yes | Build muscle, Get fitter for sport, More energy, Recover better, **Train for an event** (new) | Split, volume, cardio, energy, protein |
| Event | **New** | The list in section 4 | Session types, phases, carbs |
| Event date | **New** (Goal plans had it for three events) | 2 to 52 weeks away | Phase of each week, taper |
| Current level for the event | **New** | Weekly distance band, recent race time or “Not sure”, longest ride, longest swim, longest hike, season start | Starting distances, run paces |
| Experience | Yes | New to it, Some experience, Experienced | Sets per muscle, split, deload timing, RIR |
| Days per week | Yes | 2 to 6 | Split, number of sessions, weekly kcal |
| Session length | **New** (fixed at 75 min today) | 30, 45, 60, 75, 90 min (under 18: up to 60) | Sets per session, run durations, training kcal |
| Usual time | Yes | Morning, After school or work, Evening | Session time, the order of strength and cardio on a shared day, the caffeine cut-off |
| Equipment | Yes | Full gym, Home dumbbells, Bodyweight only | Exercises, conditioning kit |
| Sex | Yes | Female, Male | BMR, safe minimum kcal, water fallback |
| Age | Yes (birthday) | 16+ | BMR, youth limits, caffeine cap, deficits |
| Height | Yes, optional | cm | BMR |
| Weight | Yes, optional | kg | BMR, protein, carbs, water, training kcal |
| Day-to-day activity | Yes | Mostly sitting, On my feet a bit, On my feet a lot, Physical job | NEAT factor |
| Body response | Yes, optional | Hard to gain, In between, Easy to gain, Not sure | Starting kcal (already in `body-response.ts`) |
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
   - Powerlifting: uses best lifts. Combat, Hyrox, functional fitness, obstacle race, team sport: running level only.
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
  | Endurance event (base / build / peak / taper) | 6 / 4 / 3 / 2 | same | same |

  Arms, calves and core get about half. Under 18s are capped at 12.
  Sources: Schoenfeld, Ogborn and Krieger 2017 (dose-response, more sets more growth up to about 10+ a week);
  Pelland et al. 2024 meta-regression (diminishing returns past about 10 to 20 sets); ACSM position stand on
  progression models (Ratamess et al. 2009). Evidence is mixed above 20 sets: we never prescribe it.
- **Frequency:** each main group at least twice a week whenever days allow (Schoenfeld, Ogborn and Krieger 2016;
  Grgic et al. 2018 found frequency matters little once volume is equal, so twice a week is chosen for spreading
  sets, not for a frequency effect).
- **Sets per session** come from session length: `(minutes - 10 warm-up) / 2.6` working sets, 10 to 28. Same-muscle
  hard sessions are 48 h apart (ACSM 2009).

### Splits by goal and days

Session names are plain words (section 6). A day can hold two parts, such as “Full body + Easy run”.

| Days | Build muscle | Get fitter for sport | More energy | Recover better |
| --- | --- | --- | --- | --- |
| 2 | Full body, Full body | Full body, Intervals | Full body, Full body | Full body, Mobility |
| 3 | Full body x3 | Full body, Intervals, Full body + Easy run | Full body, Easy cardio, Full body | Full body, Mobility, Full body |
| 4 | Upper, Lower, Upper, Lower | Full body, Intervals, Full body, Easy run | Full body, Easy cardio, Full body, Easy cardio | Full body, Easy cardio, Full body, Mobility |
| 5 | Upper, Lower, Push, Pull, Legs | Upper, Intervals, Lower, Easy run, Conditioning | Full body, Easy cardio, Full body, Mobility, Full body | Full body, Mobility, Full body, Easy cardio, Mobility |
| 6 | Push, Pull, Legs x2 | Upper, Intervals, Lower, Easy run, Full body, Long run | Full body, Easy cardio, Full body, Easy cardio, Full body, Mobility | Full body, Easy cardio, Mobility, Full body, Easy cardio, Mobility |

“Get fitter for sport” is hybrid: strength plus 2 to 3 runs or conditioning sessions (2 at 3 to 4 days, 3 at 5 to 6).
“More energy” adds a daily step target of 8,000 (7,000 if Mostly sitting, to start). “Recover better” keeps RIR at 3,
sessions to 45 min where possible and adds a 9,000 steps target.

### Concurrent training

- Interference is small for hypertrophy and maximal strength, larger for power, and larger with running than cycling,
  and grows with endurance frequency and duration (Wilson et al. 2012; Schumann et al. 2022). Evidence is mixed for
  trained people; the rules below are cautious.
- Hard runs (Intervals, Tempo) are not the day before a Lower or Legs day.
- On a shared day the goal’s main part goes first: strength first for strength goals, cardio first for endurance
  events (Murlasits et al. 2018). Morning members get the cardio part as a separate note: “Easy run later if you can,
  6 h apart is ideal”.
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
- **Deloads:** every 4th week (3 up, 1 down) for Some experience and Experienced, every 6th for New to it. Sets x 0.6,
  RIR +1, cardio time x 0.7 (Bell et al. 2023 Delphi consensus; evidence on timing is mostly expert opinion). Event
  plans use their step-back weeks instead.
- **Missed weeks** already re-plan in `goal-phases.ts`; the new engine keeps that.

### Progression, failure and rest

- **Double progression:** add reps up to the top of the range, then add load (+2.5 kg upper, +5 kg lower, smallest
  dumbbell jump at home) (ACSM 2009).
- **Reps in reserve:** compounds 1 to 3, isolation 0 to 2, last set of an isolation exercise may go to failure.
  New to it: 2 to 3 on everything, no failure on heavy compounds. Under 18: RIR at least 2 on compounds, no 1RM
  testing. Training to failure gives similar growth to stopping close (Refalo et al. 2023; Robinson et al. 2024), with
  more fatigue (Helms et al. 2016 for the RIR scale).
- **Rest days:** at least one full rest day a week, never more than 3 hard days in a row.

### Nutrition

- **Energy:** BMR by Mifflin-St Jeor (Mifflin et al. 1990; ADA 2005 review found it the most accurate) x NEAT factor
  (Mostly sitting 1.2, On my feet a bit 1.35, On my feet a lot 1.5, Physical job 1.65), plus the planned day’s
  training: `(MET - 1) x kg x hours`, METs from the 2024 Compendium of Physical Activities (Herrmann et al. 2024).
  Rest-day and training-day targets differ.
- **Goal change:** Build muscle +8% (at most +350 kcal, half on rest days; Iraki et al. 2019 suggest a small surplus
  for trained lifters). Recover better (`lean`) -15% (at most -500). All other goals and every event: no change.
  Body response and weigh-in adjustments are applied after, as now.
- **Safe limits:** never below 1,200 kcal (women) or 1,500 kcal (men); never a deficit under 18; never a deficit on
  an event plan; no weight-cutting, making weight or water-loading advice for any event, combat and powerlifting
  included. Energy availability below 30 kcal per kg of fat-free mass is a red flag (IOC REDs consensus, Mountjoy et
  al. 2023): a deficit is capped so estimated energy availability stays at 30 or above.
- **Protein:** g per kg: Build muscle 2.0, Recover better 2.2 (in a deficit), Get fitter for sport and combat 1.8,
  More energy 1.6, endurance events 1.6, strength events 2.0 (ISSN, Jäger et al. 2017: 1.4 to 2.0, higher in a
  deficit).
- **Carbohydrate by training load** (Thomas, Erdman and Burke 2016, ACSM / Academy / Dietitians of Canada): rest or
  light day 3 to 5 g/kg; about 1 h moderate 5 to 7; 1 to 3 h endurance 6 to 10; over 4 h 8 to 12. The target is the
  bottom of the band for the day’s planned minutes; strength-only goals use 3 to 5 / 4 to 6.
- **Fat** fills the rest, never under 20% of energy. If protein + carbs + 20% fat is more than the energy target,
  energy rises to fit (an endurance day must be fuelled).
- **Hydration:** 35 ml per kg (EFSA 2010 reference of about 2.0 L women, 2.5 L men from drinks and food when no weight
  is given), plus 500 ml per hour of training (ACSM fluid replacement, Sawka et al. 2007: drink to limit loss to 2%).
- **Caffeine:** 400 mg a day for adults, 3 mg per kg for under 18s (EFSA 2015). None after 14:00 for Evening members,
  shown as a tip.

## 3. Goals give different weeks

See the split table. The key differences, for a member training 4 days:

- **Build muscle:** Upper, Lower, Upper, Lower. 10 to 14 sets per main muscle, RIR 1 to 2, no cardio, +8% kcal,
  2.0 g/kg protein.
- **Get fitter for sport:** Full body, Intervals, Full body, Easy run. 6 to 10 sets, a run of 20 to 40 min, 80/20
  effort, maintenance kcal, 1.8 g/kg protein, carbs 5 to 7 g/kg on run days.
- **More energy:** Full body, Easy cardio, Full body, Easy cardio, 8,000 steps. 6 to 10 sets, maintenance, 1.6 g/kg.
- **Recover better:** Full body, Easy cardio, Full body, Mobility, 9,000 steps. 4 to 8 sets at RIR 3, -15% kcal,
  2.2 g/kg.

## 4. Events

Each event has its own sessions, phases and level question. “S” is a strength session (Full body or the event’s
strength day), sized by the endurance volume table above.

| Event | Sessions it uses | Base | Build | Peak | Taper |
| --- | --- | --- | --- | --- | --- |
| 5K | Easy run, Intervals, Tempo run, Long run, S | Easy runs, strides, 2 S | + Intervals | Intervals at 5K pace | 1 week, 50% |
| 10K | Easy run, Intervals, Tempo run, Long run, S | Easy runs, 2 S | + Tempo | Intervals at 10K pace | 1 week, 50% |
| Half marathon | Easy run, Tempo run, Intervals, Long run, S | Long run to 75 min | Tempo to 30 min | Long run to 2 h | 10 days |
| Marathon | Easy run, Tempo run, Marathon pace run, Long run, S | Long run to 1 h 45 | Marathon pace in long run | Long run to 3 h 15 | 2 weeks |
| Ultra | Easy run, Hill run, Long run, Back-to-back long runs, Hike, S | Time on feet | Hills | Back-to-backs | 2 weeks |
| Triathlon sprint | Swim technique, Easy ride, Easy run, Brick, Intervals, S | Technique, easy | + Brick | Race-pace brick | 1 week |
| Triathlon Olympic | as sprint + Swim endurance, Long ride | | | | 10 days |
| Triathlon 70.3 | Swim technique, Swim endurance, Long ride, Long run, Brick, Tempo ride | | | | 2 weeks |
| Triathlon full | as 70.3, longer | | | | 2 weeks |
| Duathlon | Easy run, Intervals, Easy ride, Brick, S | | | | 1 week |
| Hyrox | Run intervals, Station practice, Compromised run, Strength endurance, Easy run | (from Goal plans) | | | 1 week |
| Functional fitness | Strength, Skill and engine, Conditioning, Easy cardio | (from Goal plans) | | | 1 week |
| Cycling sportive | Easy ride, Tempo ride, Hill repeats, Long ride, S | Long ride 2 h | Hills | Long ride to 80% of event time | 1 week |
| Open-water swim | Swim technique, Swim endurance, Swim intervals, Dryland strength | | | Open-water practice | 1 week |
| Obstacle race | Easy run, Hill run, Grip and carry, Full body, Intervals | | | | 1 week |
| Boxing or combat bout | Pads and bag, Conditioning rounds, Strength, Easy run, Sparring (own session) | (from Goal plans) | | | 1 week |
| Powerlifting meet | Squat day, Bench day, Deadlift day, Accessory day | Volume (5s) | Intensity (3s) | Heavy singles | 1 week, openers only |
| Team sport season | Speed and agility, Full body, Conditioning, Team training (own session) | Pre-season | Pre-season build | In-season maintenance (2 S max) | none |
| Hiking trek | Hike, Stairs or incline walk, Legs and core, Easy cardio | Hikes to 3 h | Weighted pack | Back-to-back hikes | 1 week |

Every event keeps at least one rest day, and Sparring and Team training are the member’s own sessions (logged from
Log a session), never coached. No technique coaching, no weight cut.

## 5. Example members

Day 1 is Monday. Targets are a training day / rest day. P, C, F are grams.

| Member | Answers | Week | kcal | P / C / F | Water |
| --- | --- | --- | --- | --- | --- |
| Aisha, 24 F, 165 cm 60 kg | Build muscle, New to it, 4 days x 60 min, Full gym, On my feet a bit | Upper, Lower, rest, Upper, Lower, rest, rest | 2,230 / 1,900 | 120 / 180 / 114 | 2.6 L |
| Tom, 31 M, 180 cm 82 kg | Build muscle, Experienced, 6 x 75 min, Full gym, Mostly sitting | Push, Pull, Legs, Push, Pull, Legs, rest | 2,770 / 2,240 | 164 / 328 / 89 | 3.5 L |
| Leah, 17 F, 163 cm 55 kg | Get fitter for sport, Some experience, 4 x 60 (capped), Home dumbbells | Full body, Intervals, rest, Full body, Easy run, rest, rest | 2,120 / 1,790 | 99 / 275 / 69 | 2.5 L |
| Marcus, 28 M, 185 cm 90 kg | Get fitter for sport, Experienced, 5 x 60, Full gym, Physical job | Upper, Intervals, Lower, rest, Easy run, Conditioning, rest | 3,760 / 3,170 | 162 / 450 / 146 | 3.6 L |
| Priya, 45 F, 160 cm 70 kg | More energy, New to it, 3 x 45, Bodyweight, Mostly sitting | Full body, rest, Easy cardio, rest, Full body, rest, rest | 1,760 / 1,580 | 112 / 210 / 52 | 2.9 L |
| Dev, 52 M, 175 cm 88 kg, knee | Recover better, Some experience, 4 x 45, Full gym, On my feet a lot | Full body, Easy cardio (cycle), rest, Full body, Mobility, rest, rest | 2,330 / 2,190 | 194 / 264 / 55 | 3.5 L |
| Sophie, 34 F, 5K in 10 weeks | Event, 10 to 25 km a week, 5K in 27:30, 3 x 45 | Easy run, rest, Intervals, rest, Full body, Long run, rest | 2,170 / 1,830 | 102 / 320 / 54 | 2.6 L |
| James, 39 M, marathon in 18 weeks | Event, 25 to 40 km, 10K in 48:00, 5 x 70 | Easy run, Tempo run, rest, Easy run + Full body, rest, Long run, Easy run | 2,860 / 2,020 | 122 / 456 / 61 | 3.3 L |
| Nina, 36 F, 70.3 in 20 weeks | Event, swims 400 m, rides 1 to 2 h, 6 x 75 | Swim technique, Easy run, Swim endurance + Full body, Tempo ride, rest, Long ride, Long run | 2,350 / 1,810 | 99 / 372 / 52 | 2.8 L |
| Kwame, 29 M, Hyrox in 12 weeks | Event, 10 to 25 km, 5 x 60, Full gym, On my feet a lot | Strength endurance, Run intervals, rest, Station practice, Easy run, Compromised run, rest | 3,350 / 2,800 | 155 / 430 / 112 | 3.5 L |
| Sam, 22 M, boxing bout in 8 weeks | Event, up to 10 km, 5 x 60, Full gym | Pads and bag, Strength, Conditioning rounds, rest, Easy run, Strength, rest | 2,860 / 2,320 | 130 / 360 / 100 | 3.0 L |
| Ella, 27 F, powerlifting meet in 14 weeks | Event, Experienced, best lifts given, 4 x 90 | Squat day, Bench day, rest, Deadlift day, Accessory day, rest, rest | 2,330 / 1,920 | 136 / 272 / 78 | 3.1 L |
| Ravi, 61 M, hiking trek in 16 weeks | Event, longest hike 3 to 6 h, 3 x 60, Home dumbbells | Legs and core, rest, Stairs or incline walk, rest, rest, Hike, rest | 2,530 / 2,130 | 128 / 240 / 118 | 3.3 L |
| Grace, 48 F, sportive in 12 weeks | Event, longest ride 1 to 2 h, 100 to 160 km, 4 x 75 | Easy ride, Full body, rest, Hill repeats, rest, Long ride, rest | 2,170 / 1,560 | 106 / 330 / 47 | 3.0 L |

The code is the source of truth: the snapshot tests store each member’s full week (exercises, sets, durations,
efforts) and both days’ targets, and this table is regenerated from them.

## 6. Session names

Plain words only, no split jargon on screen:

- Strength: Full body, Upper, Lower, Push, Pull, Legs, Squat day, Bench day, Deadlift day, Accessory day, Strength
  endurance, Legs and core, Grip and carry, Dryland strength.
- Running: Easy run, Intervals, Tempo run, Long run, Hill run, Marathon pace run, Run intervals, Compromised run,
  Back-to-back long runs.
- Cycling: Easy ride, Tempo ride, Hill repeats, Long ride.
- Swimming: Swim technique, Swim endurance, Swim intervals, Open-water practice.
- Mixed: Brick, Conditioning, Conditioning rounds, Pads and bag, Station practice, Skill and engine, Speed and agility.
- Other: Easy cardio, Mobility, Hike, Stairs or incline walk.

Every cardio session has a target: time or distance, and effort in plain words (“easy, you can talk”, “hard, a few
words at a time”) with RPE in Advanced mode. Runs, rides, walks and hikes open the GPS recorder; swims, intervals,
conditioning and mobility open a timer.

## Existing members

The engine runs on saved answers. On the first launch after release, a member whose plan was never edited gets the new
plan from next Monday; one who edited their plan is asked first (“A new plan is ready. Keep yours or switch?”).
History, XP, levels and badges never change (scoring is forward-only, `scoring.ts`).

## References

- ACSM. Ratamess et al. 2009. Progression models in resistance training for healthy adults. MSSE 41(3).
- Bell L. et al. 2023. Integrating deloading into strength and physique sports training programmes. Sports Med Open.
- Bosquet L. et al. 2007. Effects of tapering on performance: a meta-analysis. MSSE 39(8).
- Buist I. et al. 2008. No effect of a graded training program on running injuries in novices. AJSM 36(1).
- EFSA 2010 dietary reference values for water; EFSA 2015 scientific opinion on the safety of caffeine.
- Grgic J. et al. 2018. Effect of resistance training frequency on gains in muscular strength. Sports Med 48.
- Helms E. et al. 2016. Application of the repetitions in reserve-based RPE scale. Strength Cond J 38(4).
- Herrmann S. et al. 2024. 2024 Adult Compendium of Physical Activities. J Sport Health Sci 13(1).
- Iraki J. et al. 2019. Nutrition recommendations for bodybuilders in the off-season. Sports 7(7).
- Jäger R. et al. 2017. ISSN position stand: protein and exercise. JISSN 14.
- Mifflin M. et al. 1990. A new predictive equation for resting energy expenditure. AJCN 51(2).
- Mountjoy M. et al. 2023. IOC consensus statement on REDs. BJSM 57(17).
- Mujika I. and Padilla S. 2003. Scientific bases for precompetition tapering strategies. MSSE 35(7).
- Murlasits Z. et al. 2018. The physiological effects of concurrent training sequence. J Sports Sci 36(11).
- Nielsen R. et al. 2014. Excessive progression in weekly running distance and risk of running-related injuries.
  JOSPT 44(10).
- Pelland J. et al. 2024. The resistance training dose-response (preprint meta-regression, SportRxiv).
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
