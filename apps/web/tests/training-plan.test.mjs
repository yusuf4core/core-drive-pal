import { expect, it } from 'bun:test';
import { availableSplits, DEFAULT_PLAN_PREFS, demoJakePlan, directMuscles, generateTrainingPlan, allowedPlanExercise, doubleProgression, PLAN_MUSCLES } from '../src/lib/fc/training-plan.ts';
import { isCardioDay } from '../src/lib/fc/cardio-entry.ts';
import { exerciseById } from '../src/lib/fc/exercises.ts';
it('every generated session pairs every directly trained group and has no duplicate exercises',()=>{
 for(let days=2;days<=6;days++)for(const split of availableSplits(days))for(const experience of ['beginner','intermediate','advanced']){
 const p=generateTrainingPlan({days,age:32,goal:'build',preferences:{...DEFAULT_PLAN_PREFS,split:split.id,experience}});
 for(const d of p.days){expect(new Set(d.exercises.map(e=>e.id)).size).toBe(d.exercises.length);for(const m of PLAN_MUSCLES){const count=d.exercises.filter(e=>directMuscles(exerciseById(e.id)).includes(m)).length;expect(count===0||count>=2).toBe(true);}}
 if(p.feasible){for(const sets of Object.values(p.muscleSets))expect(sets>=p.targetBand[0]&&sets<=20).toBe(true);for(const d of p.days)expect(d.estMinutes>=45&&d.estMinutes<=75).toBe(true);}
 }
});
it('does not pretend two short days can fit all muscle targets',()=>{const p=generateTrainingPlan({days:2,age:32,goal:'build',preferences:{...DEFAULT_PLAN_PREFS,minutes:45}});expect(p.feasible).toBe(false);expect(p.issues.some(i=>i.includes('limit'))).toBe(true);});
it('youth plans never apply sessions above 60 minutes or prescribe maximum effort',()=>{for(let days=2;days<=6;days++){const p=generateTrainingPlan({days,age:16,goal:'build',preferences:DEFAULT_PLAN_PREFS});expect(p.days.every(d=>d.exercises.every(e=>e.targetRpe===7))).toBe(true);if(p.feasible)expect(p.days.every(d=>d.estMinutes<=60)).toBe(true);else expect(p.issues.length).toBeGreaterThan(0);}});
it('equipment and injury exclusions are enforced without unsafe substitutions',()=>{for(const equipment of ['gym','dumbbells','bodyweight']){const preferences={...DEFAULT_PLAN_PREFS,equipment,injuries:['lower-back']};const p=generateTrainingPlan({days:6,age:16,goal:'build',preferences});for(const d of p.days)for(const e of d.exercises)expect(allowedPlanExercise(exerciseById(e.id),preferences,16)).toBe(true);}});
it('only compatible splits appear and overload requires every set to reach the top',()=>{expect(availableSplits(4).some(s=>s.id==='ppl2')).toBe(false);expect(availableSplits(6).some(s=>s.id==='ppl2')).toBe(true);expect(availableSplits(3).some(s=>s.id==='upper-lower')).toBe(false);expect(doubleProgression([12,12,11])).toBe('add-reps');expect(doubleProgression([12,12,12])).toBe('add-load');});
it('demo account plan uses Upper/Lower with 2+ exercises per trained muscle group and Wed run sorted in order',()=>{
 const plan=demoJakePlan();
 expect(plan.id).toBe('tailored-upper-lower');
 expect(plan.feasible).toBe(true);
 expect(plan.days.map(d=>d.dayLabel)).toEqual(['Mon','Tue','Wed','Thu','Sat']);
 expect(plan.days[2]?.title).toBe('Easy run 5 km');
 for(const d of plan.days){
  if(isCardioDay(d))continue;
  expect(new Set(d.exercises.map(e=>e.id)).size).toBe(d.exercises.length);
  for(const m of PLAN_MUSCLES){
   const count=d.exercises.filter(e=>directMuscles(exerciseById(e.id)).includes(m)).length;
   expect(count===0||count>=2).toBe(true);
  }
 }
});
