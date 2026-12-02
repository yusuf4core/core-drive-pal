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
export function directMuscles(ex:Exercise):PlanMuscle[]{return [...new Set(ex.primaryMuscles.map(muscleForZone).filter((m):m is PlanMuscle=>m!==null))];}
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
const preferred:Record<PlanMuscle,string[]> = {
 chest:['bench-press','cable-chest-fly','db-bench-press','floor-press-db','push-up','incline-push-up'],
 back:['lat-pulldown','cable-seated-row','single-arm-db-row','chest-supported-row'],
 shoulders:['seated-db-press','lateral-raise','pike-push-up','front-raise-db'],
 biceps:['db-bicep-curl','hammer-curl','incline-db-curl'],
 triceps:['cable-tricep-pushdown','overhead-cable-ext','db-overhead-tricep','diamond-push-up'],
 quads:['hack-squat','leg-extension','goblet-squat','reverse-lunge','bodyweight-squat'],
 hamstrings:['leg-curl','rdl','db-rdl','single-leg-rdl'],
 glutes:['hip-thrust','glute-bridge','single-leg-bridge'],
 calves:['calf-raise','seated-calf-raise'],core:['dead-bug','bicycle-crunch','front-plank','hanging-leg-raise']
};
export type TailoredPlan = Programme & {preferences:PlanPreferences; muscleSets:Record<PlanMuscle,number>; targetBand:[number,number]; issues:string[]; feasible:boolean; age:number; frequencies:Record<PlanMuscle,number>};
export function estimateSessionMinutes(exercises:ExerciseTemplate[],cardioMinutes=0):number{
 return Math.ceil(7 + exercises.reduce((n,e)=>n+e.sets*.65+Math.max(0,e.sets-1)*e.restSec/60+1.5,0)+cardioMinutes);
}
const lower:PlanMuscle[]=['quads','hamstrings','glutes','calves','core'];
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
 const generated:ProgrammeDay[]=focus.map((groups,i)=>{
  const chosen=new Map<string,Exercise>();
  for(const group of groups){
   const pool=candidates.filter(e=>directMuscles(e).includes(group)).sort((a,b)=>{const ai=preferred[group].indexOf(a.id),bi=preferred[group].indexOf(b.id);return (ai<0?100:ai)-(bi<0?100:bi);});
   const already=[...chosen.values()].filter(e=>directMuscles(e).includes(group));
   const first=already[0]??pool[0];if(first)chosen.set(first.id,first);
   const second=pool.find(e=>e.id!==first?.id&&e.name!==first?.name&&e.pose!==first?.pose)??pool.find(e=>e.id!==first?.id&&e.name!==first?.name);
   if(second)chosen.set(second.id,second);else issues.push(`Two suitable ${group} exercises are not available with these equipment and injury choices.`);
  }
  // Primary-muscle overlap must also have two distinct movements.
  for(let pass=0;pass<PLAN_MUSCLES.length;pass++){
   let changed=false;for(const m of PLAN_MUSCLES){const matches=[...chosen.values()].filter(e=>directMuscles(e).includes(m));if(matches.length===1){const extra=candidates.find(e=>directMuscles(e).includes(m)&&!chosen.has(e.id));if(extra){chosen.set(extra.id,extra);changed=true;}else issues.push(`Cannot safely pair ${m} in session ${i+1}.`);}}
   if(!changed)break;
  }
  const exercises:ExerciseTemplate[]=[...chosen.values()].sort((a,b)=>Number(['curl','fly','tricep','calf','crunch','plank'].includes(a.pose))-Number(['curl','fly','tricep','calf','crunch','plank'].includes(b.pose))).map(e=>({id:e.id,name:e.name,sets:2,reps:e.trackingType==='time'?'30':'8-12',targetRpe:input.age<18?7:8,restSec:['curl','fly','tricep','calf','crunch','plank'].includes(e.pose)?90:150,isLower:e.isLower,alternatives:[]}));
  const title=resolved==='upper-lower'?(['Upper A','Lower A','Upper B','Lower B'][i]??`Day ${i+1}`):groups.map(g=>g==='back'?'Back':g.charAt(0).toUpperCase()+g.slice(1)).join(' & ');
  return {id:`tailored-${resolved}-${i}`,dayLabel:labels[days]?.[i]??'Mon',title,estMinutes:0,load:'moderate',exercises};
 });
 const counts=()=>Object.fromEntries(PLAN_MUSCLES.map(m=>[m,generated.reduce((sum,d)=>sum+d.exercises.reduce((n,e)=>n+(directMuscles(EXERCISES.find(x=>x.id===e.id) as Exercise).includes(m)?e.sets:0),0),0)])) as Record<PlanMuscle,number>;
 let totals=counts();
 for(const m of PLAN_MUSCLES){let safety=0;while(totals[m]<target&&safety++<60){const eligible=generated.flatMap(d=>d.exercises.map(e=>({d,e}))).filter(({e})=>{const meta=EXERCISES.find(x=>x.id===e.id);return meta&&directMuscles(meta).includes(m)&&e.sets<10&&directMuscles(meta).every(g=>totals[g]<20);}).sort((a,b)=>estimateSessionMinutes(a.d.exercises)-estimateSessionMinutes(b.d.exercises)||a.e.sets-b.e.sets);const next=eligible[0];if(!next)break;next.e.sets++;totals=counts();}}
 const frequencies=Object.fromEntries(PLAN_MUSCLES.map(m=>[m,generated.filter(d=>d.exercises.some(e=>{const meta=EXERCISES.find(x=>x.id===e.id);return meta&&directMuscles(meta).includes(m);})).length])) as Record<PlanMuscle,number>;
 const cap=Math.min(input.age<18?60:75,Math.max(45,p.minutes));
 generated.forEach((d,i)=>{const finisher=input.goal==='lean'||input.goal==='perform'||resolved==='hybrid'?10:0;d.estMinutes=Math.max(45,estimateSessionMinutes(d.exercises,finisher));if(d.estMinutes>cap)issues.push(`Session ${i+1} needs about ${d.estMinutes} minutes, above your ${cap}-minute limit. Try more days or fewer focus groups.`);});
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
