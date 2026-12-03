import { EXERCISES, type Exercise, type MuscleZone } from './exercises';
import type { GoalType } from './goals';
import { DEMO_CARDIO_DAY } from './cardio-entry';
import type { Programme, ProgrammeDay, ExerciseTemplate } from './programmes';

export const PLAN_MUSCLES = ['chest','back','shoulders','biceps','triceps','quads','hamstrings','glutes','calves','core'] as const;
export type PlanMuscle = typeof PLAN_MUSCLES[number];
export type Split = 'auto'|'full-body'|'upper-lower'|'ppl'|'ppl2'|'arnold'|'bro'|'hybrid';
export type PlanPreferences = { split: Split; experience: 'beginner'|'intermediate'|'advanced'; equipment: 'gym'|'dumbbells'|'bodyweight'; minutes: number; injuries: Array<'shoulder'|'knee'|'lower-back'> };
export const DEFAULT_PLAN_PREFS: PlanPreferences = {split:'auto',experience:'beginner',equipment:'gym',minutes:75,injuries:[]};
export const JAKE_PLAN_PREFS: PlanPreferences = {split:'upper-lower',experience:'intermediate',equipment:'gym',minutes:75,injuries:[]};
export const SPLITS: Array<{id:Split;label:string;days:number[];explanation:string}> = [
 {id:'auto',label:'Recommended for me',days:[2,3,4,5,6],explanation:'Balances your available days and recovery.'},
 {id:'full-body',label:'Full body',days:[2,3,4,5,6],explanation:'Rotating focus groups, usually twice weekly.'},
 {id:'upper-lower',label:'Upper / lower',days:[4],explanation:'Upper and lower body each twice weekly.'},
 {id:'ppl',label:'Push / pull / legs',days:[3],explanation:'Each muscle once weekly.'},
 {id:'ppl2',label:'PPL x2',days:[6],explanation:'Each muscle twice weekly.'},
 {id:'arnold',label:'Arnold split',days:[3,6],explanation:'Chest and back, shoulders and arms, legs. Once or twice weekly.'},
 {id:'bro',label:'Bro split',days:[5],explanation:'One main muscle focus daily. Lower frequency, once weekly.'},
 {id:'hybrid',label:'Hybrid',days:[3,4,5,6],explanation:'Strength with running finishers. Rotating muscle focus.'},
];
export const PLAN_EVIDENCE = [
 {title:'Schoenfeld, Ogborn and Krieger (2017)',text:'Weekly volume has a graded relationship with muscle growth. Around 10 hard sets is a useful starting point, not a guarantee.',url:'https://pubmed.ncbi.nlm.nih.gov/27433992/'},
 {title:'Baz-Valle et al. (2022)',text:'12 to 20 weekly sets is a practical target for trained lifters. Individual needs vary.',url:'https://doi.org/10.2478/hukin-2022-0017'},
 {title:'Pelland et al.',text:'Benefits diminish as volume rises. Direct and indirect work are not interchangeable.',url:'https://pubmed.ncbi.nlm.nih.gov/41343037/'},
 {title:'Schoenfeld, Ogborn and Krieger (2016)',text:'Training muscles twice weekly can improve growth compared with once weekly.',url:'https://pubmed.ncbi.nlm.nih.gov/27102172/'},
 {title:'UKSCA / International Consensus (2014)',text:'Young athletes need qualified supervision, technique first and conservative progression.',url:'https://pubmed.ncbi.nlm.nih.gov/24055781/'},
];
export function availableSplits(days:number) {return SPLITS.filter(s=>s.days.includes(days));}
export function muscleForZone(zone:MuscleZone): PlanMuscle|null {
 if(zone==='lats'||zone==='upper_back')return 'back';
 if(zone.endsWith('delts'))return 'shoulders';
 if(zone==='abs'||zone==='obliques')return 'core';
 return PLAN_MUSCLES.find(m=>m===zone)??null;
}
export function primaryMuscle(ex:Exercise):PlanMuscle|null{const first=ex.primaryMuscles[0];return first?muscleForZone(first):null;}
export function directMuscles(ex:Exercise):PlanMuscle[]{const p=primaryMuscle(ex);return p?[p]:[];}
const HEAVY_SQUAT_IDS=new Set(['back-squat','front-squat','box-squat','hack-squat','leg-press','pendulum-squat','goblet-squat','kb-goblet-squat','thruster-db']);
const HEAVY_HINGE_IDS=new Set(['rdl','conv-deadlift','sumo-deadlift','trap-bar-deadlift','db-rdl']);
const HEAVY_UPPER_IDS=new Set(['bench-press','incline-bb-press','decline-bb-press','ohp','barbell-row','pendlay-row','t-bar-row','weighted-pull-up','neutral-pullup','chin-up']);
const ISOLATION_IDS=new Set(['leg-extension','leg-curl','lying-leg-curl','nordic-curl','cable-glute-kickback','hip-abduction','banded-lateral-walk','straight-arm-pulldown','db-pullover','bb-shrug','front-raise-db','face-pull']);
const ISOLATION_POSES=new Set(['curl','fly','tricep','leg_ext']);
export function isHeavyBilateralSquat(ex:Exercise):boolean{return HEAVY_SQUAT_IDS.has(ex.id);}
export function isHeavyHinge(ex:Exercise):boolean{return HEAVY_HINGE_IDS.has(ex.id);}
export type ExerciseTier=1|2|3|4|5;
export function exerciseTier(ex:Exercise):ExerciseTier{
 const pm=primaryMuscle(ex);
 if(pm==='calves')return 4;
 if(pm==='core')return 5;
 if(HEAVY_SQUAT_IDS.has(ex.id)||HEAVY_HINGE_IDS.has(ex.id)||HEAVY_UPPER_IDS.has(ex.id))return 1;
 if(ISOLATION_IDS.has(ex.id)||ISOLATION_POSES.has(ex.pose))return 3;
 return 2;
}
function tierSubOrder(ex:Exercise):number{
 const pm=primaryMuscle(ex);
 const tier=exerciseTier(ex);
 if(tier===1){if(HEAVY_SQUAT_IDS.has(ex.id))return 0;if(HEAVY_HINGE_IDS.has(ex.id))return 1;if(pm==='chest')return 2;if(pm==='shoulders')return 3;return 4;}
 if(tier===2){const map:Partial<Record<PlanMuscle,number>>={quads:0,chest:0,glutes:1,back:1,hamstrings:2,shoulders:2,triceps:3,biceps:3};return map[pm??'core']??4;}
 if(tier===3){const map:Partial<Record<PlanMuscle,number>>={quads:0,chest:0,hamstrings:1,back:1,glutes:2,shoulders:2,biceps:3,triceps:4};return map[pm??'core']??5;}
 if(tier===4)return ex.id==='calf-raise'?0:1;
 return ex.pose==='plank'?1:0;
}
// Heavy compounds rest longest. Secondary compounds rest 90 s, enough for hypertrophy work.
function restForTier(tier:ExerciseTier):number{return tier===1?150:tier===2?90:tier===3?75:60;}
function isVerticalPull(ex:Exercise):boolean{return ex.pose==='pulldown'||ex.pose==='pullup';}
function isHorizontalPull(ex:Exercise):boolean{return ex.pose==='row';}
export function allowedPlanExercise(ex:Exercise,p:PlanPreferences,age:number):boolean{
 if(ex.type!=='strength')return false;
 if(p.equipment==='dumbbells'&&!['dumbbell','bodyweight'].includes(ex.equipment))return false;
 if(p.equipment==='bodyweight'&&(ex.equipment!=='bodyweight'||/weighted|pull.?up|chin.?up|inverted|dip|nordic/i.test(ex.name)))return false;
 if((age<18||p.experience==='beginner')&&ex.difficulty==='advanced')return false;
 if(p.equipment==='dumbbells'&&/weighted|pull.?up|chin.?up|inverted|nordic/i.test(ex.name))return false;
 if(p.injuries.includes('shoulder')&&(ex.primaryMuscles.some(m=>m.endsWith('delts'))||/dip|fly|overhead|upright/i.test(ex.name)))return false;
 if(p.injuries.includes('knee')&&['squat','lunge'].includes(ex.movementPattern))return false;
 if(p.injuries.includes('lower-back')&&(ex.primaryMuscles.includes('lower_back')||ex.secondaryMuscles.includes('lower_back')||/deadlift|rdl|bent.over/i.test(ex.name)))return false;
 return true;
}
const preferredA:Record<PlanMuscle,string[]> = {
 chest:['bench-press','cable-chest-fly','db-bench-press','db-chest-fly','push-up','incline-push-up'],
 back:['barbell-row','lat-pulldown','cable-seated-row','single-arm-db-row','chest-supported-row','inverted-row'],
 shoulders:['seated-db-press','lateral-raise','pike-push-up','front-raise-db'],
 biceps:['db-bicep-curl','hammer-curl','cable-bicep-curl','bb-bicep-curl'],
 triceps:['cable-tricep-pushdown','overhead-cable-ext','db-overhead-tricep','diamond-push-up','bench-dip'],
 quads:['back-squat','leg-extension','goblet-squat','reverse-lunge','bodyweight-squat'],
 hamstrings:['rdl','leg-curl','db-rdl','single-leg-rdl'],
 glutes:['hip-thrust','cable-glute-kickback','glute-bridge','single-leg-bridge','curtsy-lunge','hip-abduction'],
 calves:['calf-raise','single-leg-db-calf-raise','seated-calf-raise','leg-press-calf-raise'],
 core:['cable-crunch','dead-bug','bicycle-crunch','front-plank']
};
const preferredB:Record<PlanMuscle,string[]> = {
 chest:['incline-db','pec-deck-fly','incline-bb-press','high-to-low-fly','floor-press-db','db-chest-fly','decline-push-up','push-up'],
 back:['neutral-pullup','chest-supported-row','assisted-pullup','barbell-row','machine-row','single-arm-db-row','straight-arm-pulldown'],
 shoulders:['ohp','face-pull','machine-shoulder-press','cable-lateral-raise','arnold-press','rear-delt-fly','pike-push-up','front-raise-db'],
 biceps:['incline-db-curl','preacher-curl','ez-bar-curl','concentration-curl','hammer-curl'],
 triceps:['skullcrusher','rope-tricep-pushdown','db-overhead-tricep','close-grip-bench','bench-dip','diamond-push-up'],
 quads:['hack-squat','split-squat','leg-press','walking-lunge','goblet-squat','reverse-lunge','leg-extension','bodyweight-squat'],
 hamstrings:['conv-deadlift','lying-leg-curl','db-rdl','single-leg-rdl','leg-curl','rdl'],
 glutes:['cable-pull-through','hip-abduction','glute-bridge','curtsy-lunge','single-leg-bridge','hip-thrust'],
 calves:['seated-calf-raise','leg-press-calf-raise','calf-raise','single-leg-db-calf-raise'],
 core:['hanging-knee-raise','pallof-press','side-plank','front-plank','dead-bug','bicycle-crunch']
};
export type TailoredPlan = Programme & {preferences:PlanPreferences; muscleSets:Record<PlanMuscle,number>; targetBand:[number,number]; issues:string[]; feasible:boolean; age:number; frequencies:Record<PlanMuscle,number>};
export function estimateSessionMinutes(exercises:ExerciseTemplate[],cardioMinutes=0):number{
 return Math.ceil(7 + exercises.reduce((n,e)=>n+e.sets*.65+Math.max(0,e.sets-1)*e.restSec/60+1.5,0)+cardioMinutes);
}
const lower:PlanMuscle[]=['quads','hamstrings','glutes','calves','core'];
/** A lower session trains quads and hamstrings and no upper-body group: it gets one heavy squat and one heavy hinge. */
export function isLowerSession(groups:readonly PlanMuscle[]):boolean{return groups.includes('quads')&&groups.includes('hamstrings')&&groups.every(g=>lower.includes(g));}
const upper:PlanMuscle[]=['chest','back','shoulders','biceps','triceps'];
export function generateTrainingPlan(input:{days:number;goal:GoalType;age:number;preferences:PlanPreferences;week?:number}):TailoredPlan{
 const days=Math.max(2,Math.min(6,Math.round(input.days)));const p={...input.preferences,injuries:[...input.preferences.injuries]};
 const split=availableSplits(days).some(s=>s.id===p.split)?p.split:'auto';
 const resolved=split==='auto'?(days===4?'upper-lower':days===6?'ppl2':'full-body'):split;
 let focus:PlanMuscle[][];
 if(resolved==='upper-lower')focus=[upper,lower,upper,lower];
 else if(resolved==='ppl'||resolved==='ppl2')focus=Array.from({length:days},(_,i)=>i%3===0?['chest','shoulders','triceps']:i%3===1?['back','biceps','core']:['quads','hamstrings','glutes','calves']);
 else if(resolved==='arnold')focus=Array.from({length:days},(_,i)=>i%3===0?['chest','back']:i%3===1?['shoulders','biceps','triceps','core']:['quads','hamstrings','glutes','calves']);
 else if(resolved==='bro')focus=[['chest','triceps'],['back','biceps'],['shoulders','core'],['quads','glutes'],['hamstrings','calves']];
 else {focus=Array.from({length:days},()=>[]);PLAN_MUSCLES.forEach((m,i)=>{const a=focus[i%days];if(a)a.push(m);const b=focus[(i+Math.ceil(days/2))%days];if(b&&!b.includes(m))b.push(m);});}
 const issues:string[]=[];const target=input.age<18||p.experience==='beginner'?10:12;
 const candidates=EXERCISES.filter(e=>allowedPlanExercise(e,p,input.age));
 const labels:Record<number,string[]>={2:['Mon','Thu'],3:['Mon','Wed','Fri'],4:['Mon','Tue','Thu','Sat'],5:['Mon','Tue','Thu','Fri','Sat'],6:['Mon','Tue','Wed','Thu','Fri','Sat']};
 const seenCount=Object.fromEntries(PLAN_MUSCLES.map(m=>[m,0])) as Record<PlanMuscle,number>;
 // Exercises picked for each muscle in variant A (0) and B (1), so B can avoid repeating A.
 const usedByVariant=Object.fromEntries(PLAN_MUSCLES.map(m=>[m,[new Set<string>(),new Set<string>()]])) as Record<PlanMuscle,[Set<string>,Set<string>]>;
 const generated:ProgrammeDay[]=focus.map((groups,i)=>{
  const chosen=new Map<string,Exercise>();
  const lowerDay=isLowerSession(groups);
  const canAdd=(e:Exercise)=>{
   if(chosen.has(e.id))return false;
   if(isHeavyBilateralSquat(e)&&[...chosen.values()].some(isHeavyBilateralSquat))return false;
   if(isHeavyHinge(e)&&[...chosen.values()].some(isHeavyHinge))return false;
   return true;
  };
  // On lower days the heavy squat and heavy hinge are anchors: every other pick is a different movement.
  const canAddSupport=(e:Exercise)=>canAdd(e)&&!(lowerDay&&(isHeavyBilateralSquat(e)||isHeavyHinge(e)));
  for(const group of groups){
   const variant=(seenCount[group]%2) as 0|1;
   seenCount[group]++;
   const pref=variant===0?preferredA[group]:preferredB[group];
   const own=usedByVariant[group][variant],other=usedByVariant[group][variant===0?1:0];
   const sorted=candidates.filter(e=>primaryMuscle(e)===group).sort((a,b)=>{
    const ai=pref.indexOf(a.id),bi=pref.indexOf(b.id);
    const pa=ai<0?100:ai,pb=bi<0?100:bi;
    if(pa!==pb)return pa-pb;
    return exerciseTier(a)-exerciseTier(b);
   });
   // Real A/B variation: try exercises the other variant has not used first, and repeat one only when the pool runs out.
   const pool=[...sorted.filter(e=>!other.has(e.id)),...sorted.filter(e=>other.has(e.id))];
   const anchor=lowerDay&&group==='quads'?isHeavyBilateralSquat:lowerDay&&group==='hamstrings'?isHeavyHinge:null;
   const first=(anchor?pool.find(e=>anchor(e)&&canAdd(e)):undefined)??pool.find(canAddSupport);
   if(first){chosen.set(first.id,first);own.add(first.id);}
   const second=
    (group==='back'&&first?pool.find(e=>canAddSupport(e)&&e.name!==first.name&&((isHorizontalPull(first)&&isVerticalPull(e))||(isVerticalPull(first)&&isHorizontalPull(e)))):undefined)
    ??pool.find(e=>canAddSupport(e)&&e.name!==first?.name&&e.pose!==first?.pose)
    ??pool.find(e=>canAddSupport(e)&&e.name!==first?.name);
   if(second){chosen.set(second.id,second);own.add(second.id);}
   else issues.push(`Two suitable ${group} exercises are not available with these equipment and injury choices.`);
  }
  if(lowerDay){
   const picked=[...chosen.values()];
   if(candidates.some(isHeavyBilateralSquat)&&picked.filter(isHeavyBilateralSquat).length!==1)issues.push('A lower session needs exactly one heavy squat.');
   if(candidates.some(isHeavyHinge)&&picked.filter(isHeavyHinge).length!==1)issues.push('A lower session needs exactly one heavy hinge.');
  }
  const exercises:ExerciseTemplate[]=[...chosen.values()]
   .sort((a,b)=>exerciseTier(a)-exerciseTier(b)||tierSubOrder(a)-tierSubOrder(b))
   .map(e=>{const tier=exerciseTier(e);return {id:e.id,name:e.name,sets:2,reps:e.trackingType==='time'?'30':tier===1?'6-10':'8-12',targetRpe:input.age<18?7:8,restSec:restForTier(tier),isLower:e.isLower,alternatives:[]};});
  const title=resolved==='upper-lower'?(['Upper A','Lower A','Upper B','Lower B'][i]??`Day ${i+1}`):groups.map(g=>g==='back'?'Back':g.charAt(0).toUpperCase()+g.slice(1)).join(' & ');
  return {id:`tailored-${resolved}-${i}`,dayLabel:labels[days]?.[i]??'Mon',title,estMinutes:0,load:'moderate',exercises};
 });
 const finisher=input.goal==='lean'||input.goal==='perform'||resolved==='hybrid'?10:0;
 const cap=Math.min(input.age<18?60:75,Math.max(45,p.minutes));
 const counts=()=>Object.fromEntries(PLAN_MUSCLES.map(m=>[m,generated.reduce((sum,d)=>sum+d.exercises.reduce((n,e)=>n+(primaryMuscle(EXERCISES.find(x=>x.id===e.id) as Exercise)===m?e.sets:0),0),0)])) as Record<PlanMuscle,number>;
 let totals=counts();
 for(const m of PLAN_MUSCLES){
  let safety=0;
  while(totals[m]<target&&safety++<60){
   const eligible=generated.flatMap(d=>d.exercises.map(e=>({d,e,meta:EXERCISES.find(x=>x.id===e.id) as Exercise})))
    .filter(({e,meta})=>meta&&primaryMuscle(meta)===m&&e.sets<10&&totals[m]<20)
    .sort((a,b)=>{
     const aFits=estimateSessionMinutes(a.d.exercises.map(x=>x===a.e?{...x,sets:x.sets+1}:x),finisher)<=cap?0:1;
     const bFits=estimateSessionMinutes(b.d.exercises.map(x=>x===b.e?{...x,sets:x.sets+1}:x),finisher)<=cap?0:1;
     return aFits-bFits||estimateSessionMinutes(a.d.exercises,finisher)-estimateSessionMinutes(b.d.exercises,finisher)||a.e.sets-b.e.sets||exerciseTier(a.meta)-exerciseTier(b.meta);
    });
   const next=eligible[0];if(!next)break;next.e.sets++;totals=counts();
  }
 }
 // Trim over-cap sessions by reducing sets (minimum 2 per exercise) before flagging infeasibility.
 // Accessories lose sets before heavy compounds: shortest rest first, then the most sets.
 const trimOrder=(a:ExerciseTemplate,b:ExerciseTemplate)=>a.restSec-b.restSec||b.sets-a.sets;
 for(const d of generated){
  let safety=0;
  while(estimateSessionMinutes(d.exercises,finisher)>cap&&safety++<40){
   const reducible=d.exercises.filter(e=>e.sets>2);
   if(reducible.length===0)break;
   // Prefer moving a set to another session training the same muscle that still fits under cap.
   let moved=false;
   for(const e of [...reducible].sort(trimOrder)){
    const pm=primaryMuscle(EXERCISES.find(x=>x.id===e.id) as Exercise);if(!pm)continue;
    const receiver=generated.filter(o=>o!==d).flatMap(o=>o.exercises.map(oe=>({o,oe})))
     .find(({o,oe})=>primaryMuscle(EXERCISES.find(x=>x.id===oe.id) as Exercise)===pm&&oe.sets<6&&estimateSessionMinutes(o.exercises.map(x=>x===oe?{...x,sets:x.sets+1}:x),finisher)<=cap);
    if(receiver){e.sets--;receiver.oe.sets++;moved=true;break;}
   }
   if(moved){totals=counts();continue;}
   // Otherwise reduce the highest-rest/highest-set exercise down to minimum 2 sets.
   const drop=[...reducible].sort(trimOrder)[0];
   if(!drop)break;
   drop.sets--;totals=counts();
  }
 }
 const frequencies=Object.fromEntries(PLAN_MUSCLES.map(m=>[m,generated.filter(d=>d.exercises.some(e=>{const meta=EXERCISES.find(x=>x.id===e.id);return meta&&primaryMuscle(meta)===m;})).length])) as Record<PlanMuscle,number>;
 generated.forEach((d,i)=>{d.estMinutes=Math.max(45,estimateSessionMinutes(d.exercises,finisher));if(d.estMinutes>cap)issues.push(`Session ${i+1} needs about ${d.estMinutes} minutes, above your ${cap}-minute limit. Try more days or fewer focus groups.`);});
 for(const m of PLAN_MUSCLES)if(totals[m]<target||totals[m]>20)issues.push(`${m}: ${totals[m]} sets, outside the ${target} to 20 target.`);
 const unique=[...new Set(issues)];
 return {id:`tailored-${resolved}`,name:SPLITS.find(s=>s.id===resolved)?.label??'Tailored plan',goal:input.goal,daysPerWeek:days,deloadEvery:input.age<18||p.experience==='beginner'?5:6,summary:'Compounds first. Keep 1 to 3 reps in reserve. Add reps before adding load.',days:generated,preferences:p,muscleSets:totals,targetBand:[target,20],issues:unique,feasible:unique.length===0,age:input.age,frequencies};
}
export function doubleProgression(reps:number[],top=12,rir=2):'add-load'|'add-reps'{return reps.length>0&&reps.every(r=>r>=top)&&rir>=1?'add-load':'add-reps';}
const WEEKDAY_ORDER:Record<string,number>={Mon:1,Tue:2,Wed:3,Thu:4,Fri:5,Sat:6,Sun:7};
export function demoJakePlan():TailoredPlan{
 const plan=generateTrainingPlan({days:4,goal:'build',age:32,preferences:JAKE_PLAN_PREFS});
 const days=[...plan.days,DEMO_CARDIO_DAY].sort((a,b)=>(WEEKDAY_ORDER[a.dayLabel]??1)-(WEEKDAY_ORDER[b.dayLabel]??1));
 return {...plan,days};
}
