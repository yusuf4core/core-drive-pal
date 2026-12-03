import { expect, it } from 'bun:test';
import { availableSplits, DEFAULT_PLAN_PREFS, demoJakePlan, directMuscles, generateTrainingPlan, allowedPlanExercise, doubleProgression, MAX_EXERCISES, PRIMARY_GROUPS, SINGLE_GROUPS, primaryMuscle, estimateSessionMinutes, exerciseTier } from '../src/training-plan.ts';
import { isCardioDay } from '../src/cardio-entry.ts';
import { exerciseById } from '../src/exercises.ts';
it('every feasible session meets the group, set and time rules and has no duplicate exercises',()=>{
 for(let days=2;days<=6;days++)for(const split of availableSplits(days))for(const experience of ['beginner','intermediate','advanced']){
 const p=generateTrainingPlan({days,age:32,goal:'build',preferences:{...DEFAULT_PLAN_PREFS,split:split.id,experience}});
 for(const d of p.days)expect(new Set(d.exercises.map(e=>e.id)).size).toBe(d.exercises.length);
 if(!p.feasible){expect(p.issues.length).toBeGreaterThan(0);continue;}
 for(const d of p.days){
  expect(d.exercises.length).toBeLessThanOrEqual(MAX_EXERCISES);
  for(const m of SINGLE_GROUPS)expect(d.exercises.filter(e=>primaryMuscle(exerciseById(e.id))===m).length).toBeLessThanOrEqual(1);
  const sets=d.exercises.reduce((n,e)=>n+e.sets,0);expect(sets).toBeGreaterThanOrEqual(20);expect(sets).toBeLessThanOrEqual(24);
  const minutes=estimateSessionMinutes(d.exercises);expect(minutes).toBeGreaterThanOrEqual(55);expect(minutes).toBeLessThanOrEqual(60);
 }
 for(const m of PRIMARY_GROUPS){
  expect(p.muscleSets[m]).toBeGreaterThanOrEqual(p.targetBand[0]);
  // Two or more different exercises a week for each primary group.
  expect(new Set(p.days.flatMap(d=>d.exercises).filter(e=>directMuscles(exerciseById(e.id)).includes(m)).map(e=>e.id)).size).toBeGreaterThanOrEqual(2);
 }
 }
});
it('does not pretend two short days can fit all muscle targets',()=>{const p=generateTrainingPlan({days:2,age:32,goal:'build',preferences:{...DEFAULT_PLAN_PREFS,minutes:45}});expect(p.feasible).toBe(false);expect(p.issues.some(i=>i.includes('limit'))).toBe(true);});
it('youth plans never apply sessions above 60 minutes or prescribe maximum effort',()=>{for(let days=2;days<=6;days++){const p=generateTrainingPlan({days,age:16,goal:'build',preferences:DEFAULT_PLAN_PREFS});expect(p.days.every(d=>d.exercises.every(e=>e.targetRpe===(exerciseTier(exerciseById(e.id))<=2?7:8)))).toBe(true);if(p.feasible)expect(p.days.every(d=>d.estMinutes<=60)).toBe(true);else expect(p.issues.length).toBeGreaterThan(0);}});
it('equipment and injury exclusions are enforced without unsafe substitutions',()=>{for(const equipment of ['gym','dumbbells','bodyweight']){const preferences={...DEFAULT_PLAN_PREFS,equipment,injuries:['lower-back']};const p=generateTrainingPlan({days:6,age:16,goal:'build',preferences});for(const d of p.days)for(const e of d.exercises)expect(allowedPlanExercise(exerciseById(e.id),preferences,16)).toBe(true);}});
it('only compatible splits appear and overload requires every set to reach the top',()=>{expect(availableSplits(4).some(s=>s.id==='ppl2')).toBe(false);expect(availableSplits(6).some(s=>s.id==='ppl2')).toBe(true);expect(availableSplits(3).some(s=>s.id==='upper-lower')).toBe(false);expect(doubleProgression([12,12,11])).toBe('add-reps');expect(doubleProgression([12,12,12])).toBe('add-load');});
it('demo account plan uses Upper/Lower with the group rules and Wed run sorted in order',()=>{
 const plan=demoJakePlan();
 expect(plan.id).toBe('tailored-upper-lower');
 expect(plan.feasible).toBe(true);
 expect(plan.days.map(d=>d.dayLabel)).toEqual(['Mon','Tue','Wed','Thu','Sat']);
 expect(plan.days[2]?.title).toBe('Easy run 5 km');
 for(const d of plan.days){
  if(isCardioDay(d))continue;
  expect(new Set(d.exercises.map(e=>e.id)).size).toBe(d.exercises.length);
  expect(d.exercises.length).toBeLessThanOrEqual(MAX_EXERCISES);
  for(const m of SINGLE_GROUPS){const count=d.exercises.filter(e=>primaryMuscle(exerciseById(e.id))===m).length;expect(count===0||count===1).toBe(true);}
 }
});
it('targets 2 reps in reserve on compounds and 1 on isolation work',()=>{
 for(const d of demoJakePlan().days.filter(d=>!isCardioDay(d)))for(const e of d.exercises){
  const tier=exerciseTier(exerciseById(e.id));
  expect([e.id,10-e.targetRpe]).toEqual([e.id,tier<=2?2:1]);
 }
});
