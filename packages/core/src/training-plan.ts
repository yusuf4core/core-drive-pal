import { t } from "./i18n.ts";
import { EXERCISES, exerciseRuleName, type Exercise, type MuscleZone } from './exercises.ts';
import type { GoalType } from './goals.ts';
import { DEMO_CARDIO_DAY } from './cardio-entry.ts';
import type { Programme, ProgrammeDay, ExerciseTemplate } from './programmes.ts';

export const PLAN_MUSCLES = ['chest','back','shoulders','biceps','triceps','quads','hamstrings','glutes','calves','core'] as const;
export type PlanMuscle = typeof PLAN_MUSCLES[number];
export type Split = 'auto'|'full-body'|'upper-lower'|'ppl'|'ppl2'|'arnold'|'bro'|'hybrid';
export type PlanPreferences = { split: Split; experience: 'beginner'|'intermediate'|'advanced'; equipment: 'gym'|'dumbbells'|'bodyweight'; minutes: number; injuries: Array<'shoulder'|'knee'|'lower-back'> };
export const DEFAULT_PLAN_PREFS: PlanPreferences = {split:'auto',experience:'beginner',equipment:'gym',minutes:75,injuries:[]};
export const JAKE_PLAN_PREFS: PlanPreferences = {split:'upper-lower',experience:'intermediate',equipment:'gym',minutes:75,injuries:[]};
export const SPLITS: Array<{id:Split;label:string;days:number[];explanation:string}> = [
 {id:'auto',get label() { return t("plan:trainingPlan.recommendedForMe"); },days:[2,3,4,5,6],get explanation() { return t("plan:trainingPlan.balancesYourAvailableDaysAnd"); }},
 {id:'full-body',get label() { return t("plan:trainingPlan.fullBody"); },days:[2,3,4,5,6],get explanation() { return t("plan:trainingPlan.rotatingFocusGroupsUsuallyTwice"); }},
 {id:'upper-lower',get label() { return t("plan:trainingPlan.upperLower"); },days:[4],get explanation() { return t("plan:trainingPlan.upperAndLowerBodyEach"); }},
 {id:'ppl',get label() { return t("plan:trainingPlan.pushPullLegs"); },days:[3],get explanation() { return t("plan:trainingPlan.eachMuscleOnceWeekly"); }},
 {id:'ppl2',get label() { return t("plan:trainingPlan.pplX2"); },days:[6],get explanation() { return t("plan:trainingPlan.eachMuscleTwiceWeekly"); }},
 {id:'arnold',get label() { return t("plan:trainingPlan.arnoldSplit"); },days:[3,6],get explanation() { return t("plan:trainingPlan.chestAndBackShouldersAnd"); }},
 {id:'bro',get label() { return t("plan:trainingPlan.broSplit"); },days:[5],get explanation() { return t("plan:trainingPlan.oneMainFocusDailyChest"); }},
 {id:'hybrid',get label() { return t("plan:trainingPlan.hybrid"); },days:[3,4,5,6],get explanation() { return t("plan:trainingPlan.strengthWithRunningFinishersRotating"); }},
];
export const PLAN_EVIDENCE = [
 {get title() { return t("plan:trainingPlan.schoenfeldOgbornAndKrieger2017"); },get text() { return t("plan:trainingPlan.weeklyVolumeHasAGraded"); },url:'https://pubmed.ncbi.nlm.nih.gov/27433992/'},
 {get title() { return t("plan:trainingPlan.bazValleEtAl2022"); },get text() { return t("plan:trainingPlan.n12To20WeeklySets"); },url:'https://doi.org/10.2478/hukin-2022-0017'},
 {get title() { return t("plan:trainingPlan.pellandEtAl"); },get text() { return t("plan:trainingPlan.benefitsDiminishAsVolumeRises"); },url:'https://pubmed.ncbi.nlm.nih.gov/41343037/'},
 {get title() { return t("plan:trainingPlan.schoenfeldOgbornAndKrieger2016"); },get text() { return t("plan:trainingPlan.trainingMusclesTwiceWeeklyCan"); },url:'https://pubmed.ncbi.nlm.nih.gov/27102172/'},
 {get title() { return t("plan:trainingPlan.ukscaInternationalConsensus2014"); },get text() { return t("plan:trainingPlan.youngAthletesNeedQualifiedSupervision"); },url:'https://pubmed.ncbi.nlm.nih.gov/24055781/'},
];
export function availableSplits(days:number) {return SPLITS.filter(s=>s.days.includes(days));}
export function muscleForZone(zone:MuscleZone): PlanMuscle|null {
 if(zone==='lats'||zone==='upper_back')return 'back';
 if(zone.endsWith('delts'))return 'shoulders';
 if(zone==='abs'||zone==='obliques')return 'core';
 return PLAN_MUSCLES.find(m=>m===zone)??null;
}
export function primaryMuscle(ex:Exercise):PlanMuscle|null{const first=ex.primaryMuscles[0];return first?muscleForZone(first):null;}
/** Every plan group in an exercise's primary muscles, first one first. */
export function directMuscles(ex:Exercise):PlanMuscle[]{return [...new Set(ex.primaryMuscles.map(muscleForZone).filter((m):m is PlanMuscle=>m!==null))];}
/** Plan groups an exercise works as a secondary muscle only. */
export function secondaryMuscles(ex:Exercise):PlanMuscle[]{const direct=directMuscles(ex);return [...new Set(ex.secondaryMuscles.map(muscleForZone).filter((m):m is PlanMuscle=>m!==null&&!direct.includes(m)))];}
/**
 * Fractional set counting (Pelland et al. 2026): a set counts 1 for the muscle the exercise mainly trains (its first
 * primary group) and 0.5 for every other muscle it works (front shoulders in pressing, biceps in rows, glutes in squats).
 */
export const INDIRECT_SET_SHARE=0.5;
/** Conditioning rounds, benchmarks, burpees and carries are timed conditioning, not hard resistance sets: they count 0. */
export function countsAsHardSets(ex:Pick<Exercise,'type'|'movementPattern'>):boolean{return ex.type==='strength'&&ex.movementPattern!=='cardio'&&ex.movementPattern!=='carry';}
// Worked out once per exercise: the plan builder asks thousands of times a week. Callers only read the result.
const SHARES=new WeakMap<Exercise,ReadonlyArray<readonly [PlanMuscle,number]>>();
export function setShares(ex:Exercise):ReadonlyArray<readonly [PlanMuscle,number]>{
 const had=SHARES.get(ex);if(had)return had;
 const direct=countsAsHardSets(ex)?directMuscles(ex):[];
 const out=countsAsHardSets(ex)?[...direct.map((m,i):[PlanMuscle,number]=>[m,i===0?1:INDIRECT_SET_SHARE]),...secondaryMuscles(ex).map((m):[PlanMuscle,number]=>[m,INDIRECT_SET_SHARE])]:[];
 SHARES.set(ex,out);
 return out;
}
// The first exercise with each id, as EXERCISES.find gives it.
let BY_ID:Map<string,Exercise>|null=null;
const exerciseMeta=(id:string):Exercise|undefined=>{
 if(!BY_ID){BY_ID=new Map();for(const x of EXERCISES)if(!BY_ID.has(x.id))BY_ID.set(x.id,x);}
 return BY_ID.get(id);
};
/** Groups that get two or more different exercises across the week. An exercise counts if the group is in its primary muscles. */
export const PRIMARY_GROUPS:readonly PlanMuscle[]=['chest','back','shoulders','quads','hamstrings','glutes'];
/** Groups that get exactly one dedicated exercise when a session trains them. */
export const SINGLE_GROUPS:readonly PlanMuscle[]=['biceps','triceps','calves','core'];
/** Working sets and minutes each strength session aims for. */
export const SESSION_SETS:readonly [number,number]=[20,24];
export const SESSION_MINUTES:readonly [number,number]=[55,60];
export const CALF_SETS=4;
/** 24 sets at 3 sets an exercise: a session holds 8 exercises at most. */
export const MAX_EXERCISES=8;
export function isLateralRaise(ex:Exercise):boolean{return /lateral raise/i.test(exerciseRuleName(ex))&&ex.primaryMuscles[0]==='side_delts';}
/** Rear-delt work, such as a face pull. The B shoulder session carries one. */
export function isRearDeltWork(ex:Exercise):boolean{return ex.primaryMuscles[0]==='rear_delts';}
/** Hard sets per muscle group: 1 for each primary muscle, 0.5 for each secondary muscle. */
export function weightedSets(exercises:ReadonlyArray<{id:string;sets:number}>):Record<PlanMuscle,number>{
 const out=Object.fromEntries(PLAN_MUSCLES.map(m=>[m,0])) as Record<PlanMuscle,number>;
 for(const e of exercises){const meta=exerciseMeta(e.id);if(!meta)continue;for(const [m,f] of setShares(meta))out[m]+=e.sets*f;}
 return out;
}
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
/** Reps in reserve: 2 on compounds, 1 on isolation work. Under 18, one more rep in reserve on each. */
export function targetRir(ex:Exercise,age:number):number{return (exerciseTier(ex)<=2?2:1)+(age<18?1:0);}
// Heavy compounds rest longest. Secondary compounds rest 90 s, enough for hypertrophy work.
function restForTier(tier:ExerciseTier):number{return tier===1?150:tier===2?90:tier===3?75:60;}
function isVerticalPull(ex:Exercise):boolean{return ex.pose==='pulldown'||ex.pose==='pullup';}
function isHorizontalPull(ex:Exercise):boolean{return ex.pose==='row';}
/** An exercise as the plan writes it: 3 sets (4 for calves), reps, effort and rest by tier. */
export function planTemplate(e:Exercise,age:number):ExerciseTemplate{const tier=exerciseTier(e);return {id:e.id,name:e.name,sets:primaryMuscle(e)==='calves'?CALF_SETS:3,reps:REP_OVERRIDES[e.id]??(e.trackingType==='time'?'30':tier===1?'6-10':'8-12'),targetRpe:10-targetRir(e,age),restSec:restForTier(tier),isLower:e.isLower,alternatives:[]};}
export function allowedPlanExercise(ex:Exercise,p:PlanPreferences,age:number):boolean{
 if(ex.type!=='strength'||ex.event)return false;
 if(p.equipment==='dumbbells'&&!['dumbbell','bodyweight'].includes(ex.equipment))return false;
 // Bodyweight: no bar, rings or partner, so no pull-ups, dips or Nordics with a partner. At-home options (a table, a door, a towel) are in.
 if(p.equipment==='bodyweight'&&(ex.equipment!=='bodyweight'||(!ex.home&&/weighted|pull.?up|chin.?up|inverted|dip|nordic|hanging|ab.?wheel/i.test(exerciseRuleName(ex)))))return false;
 if((age<18||p.experience==='beginner')&&ex.difficulty==='advanced')return false;
 if(p.equipment!=='bodyweight'&&ex.home)return false;
 if(p.equipment==='dumbbells'&&/weighted|pull.?up|chin.?up|inverted|nordic/i.test(exerciseRuleName(ex)))return false;
 if(p.injuries.includes('shoulder')&&(ex.primaryMuscles.some(m=>m.endsWith('delts'))||/dip|fly|overhead|upright/i.test(exerciseRuleName(ex))))return false;
 if(p.injuries.includes('knee')&&['squat','lunge'].includes(ex.movementPattern))return false;
 if(p.injuries.includes('lower-back')&&(ex.primaryMuscles.includes('lower_back')||ex.secondaryMuscles.includes('lower_back')||/deadlift|rdl|bent.over/i.test(exerciseRuleName(ex))))return false;
 return true;
}
const preferredA:Record<PlanMuscle,string[]> = {
 chest:['bench-press','cable-chest-fly','db-bench-press','db-chest-fly','push-up','incline-push-up'],
 back:['barbell-row','lat-pulldown','cable-seated-row','single-arm-db-row','chest-supported-row','inverted-row','table-row','door-frame-row'],
 shoulders:['seated-db-press','lateral-raise','pike-push-up','front-raise-db'],
 biceps:['db-bicep-curl','hammer-curl','cable-bicep-curl','bb-bicep-curl'],
 triceps:['overhead-cable-ext','cable-tricep-pushdown','db-overhead-tricep','bench-dip','diamond-push-up'],
 quads:['back-squat','leg-extension','goblet-squat','reverse-lunge','bodyweight-squat','bw-reverse-lunge'],
 hamstrings:['rdl','leg-curl','db-rdl','single-leg-rdl','sliding-leg-curl','bw-single-leg-rdl','hamstring-walkout'],
 glutes:['hip-thrust','cable-glute-kickback','glute-bridge','single-leg-bridge','curtsy-lunge','hip-abduction'],
 calves:['calf-raise','single-leg-db-calf-raise','seated-calf-raise','leg-press-calf-raise'],
 core:['cable-crunch','dead-bug','bicycle-crunch','front-plank']
};
const preferredB:Record<PlanMuscle,string[]> = {
 chest:['incline-db','pec-deck-fly','incline-bb-press','high-to-low-fly','floor-press-db','db-chest-fly','decline-push-up','push-up'],
 back:['neutral-pullup','chest-supported-row','assisted-pullup','barbell-row','machine-row','single-arm-db-row','straight-arm-pulldown','towel-door-row','table-row'],
 shoulders:['ohp','lateral-raise','face-pull','rear-delt-fly','machine-shoulder-press','arnold-press','pike-push-up','front-raise-db'],
 biceps:['incline-db-curl','preacher-curl','ez-bar-curl','concentration-curl','hammer-curl'],
 triceps:['skullcrusher','rope-tricep-pushdown','db-overhead-tricep','close-grip-bench','bench-dip','diamond-push-up'],
 quads:['hack-squat','split-squat','leg-press','walking-lunge','goblet-squat','reverse-lunge','leg-extension','bodyweight-squat','chair-split-squat','bw-split-squat'],
 hamstrings:['conv-deadlift','lying-leg-curl','db-rdl','single-leg-rdl','leg-curl','rdl','nordic-negative','bw-single-leg-rdl','sliding-leg-curl'],
 glutes:['hip-abduction','cable-pull-through','glute-bridge','curtsy-lunge','single-leg-bridge','hip-thrust'],
 calves:['seated-calf-raise','leg-press-calf-raise','calf-raise','single-leg-db-calf-raise'],
 core:['hanging-knee-raise','pallof-press','side-plank','front-plank','dead-bug','bicycle-crunch']
};
/** Rep ranges that differ from the tier default. */
const REP_OVERRIDES:Record<string,string>={'conv-deadlift':'5-8'};
export type TailoredPlan = Programme & {preferences:PlanPreferences; muscleSets:Record<PlanMuscle,number>; targetBand:[number,number]; issues:string[]; feasible:boolean; age:number; frequencies:Record<PlanMuscle,number>};
export function estimateSessionMinutes(exercises:ExerciseTemplate[],cardioMinutes=0):number{
 return Math.ceil(7 + exercises.reduce((n,e)=>n+e.sets*.65+Math.max(0,e.sets-1)*e.restSec/60+1.5,0)+cardioMinutes);
}
const lower:PlanMuscle[]=['quads','hamstrings','glutes','calves','core'];
/** A lower session trains quads and hamstrings and no upper-body group: it gets one heavy squat and one heavy hinge. */
export function isLowerSession(groups:readonly PlanMuscle[]):boolean{return groups.includes('quads')&&groups.includes('hamstrings')&&groups.every(g=>lower.includes(g));}
const upper:PlanMuscle[]=['chest','back','shoulders','biceps','triceps'];
const LOWER_DAY:PlanMuscle[]=['quads','hamstrings','glutes','calves','core'];
/** Focus groups for each session of a split. Lower days always carry calves and abs. */
function splitFocus(split:Exclude<Split,'auto'>,days:number):PlanMuscle[][]{
 const push:PlanMuscle[]=['chest','shoulders','triceps'],pull:PlanMuscle[]=['back','biceps'];
 if(split==='upper-lower')return [upper,LOWER_DAY,upper,LOWER_DAY];
 if(split==='ppl'||split==='ppl2')return Array.from({length:days},(_,i)=>i%3===0?push:i%3===1?pull:LOWER_DAY);
 if(split==='arnold')return Array.from({length:days},(_,i)=>i%3===0?['chest','back']:i%3===1?['shoulders','biceps','triceps']:LOWER_DAY);
 if(split==='bro')return [['chest','triceps'],['back','biceps'],LOWER_DAY,['shoulders','core'],LOWER_DAY];
 // Full body and hybrid: each primary group on two days where possible, arms, calves and abs spread across the week.
 const focus:PlanMuscle[][]=Array.from({length:days},()=>[]);
 const order:PlanMuscle[]=['chest','quads','back','hamstrings','shoulders','glutes'];
 let slot=0;
 for(const m of order)for(let k=0;k<Math.min(2,days);k++){let d=slot%days;while(focus[d]?.includes(m))d=(d+1)%days;focus[d]?.push(m);slot++;}
 ['biceps','triceps','calves','core'].forEach((m,i)=>{const d=focus[i%days];if(d)d.push(m as PlanMuscle);});
 // A day that lands on legs only is a lower session, so it carries calves and abs like any other.
 for(const d of focus)if(isLowerSession(d))for(const m of ['calves','core'] as PlanMuscle[])if(!d.includes(m))d.push(m);
 return focus;
}
export function generateTrainingPlan(input:{days:number;goal:GoalType;age:number;preferences:PlanPreferences;week?:number}):TailoredPlan{
 const days=Math.max(2,Math.min(6,Math.round(input.days)));const p={...input.preferences,injuries:[...input.preferences.injuries]};
 const split=availableSplits(days).some(s=>s.id===p.split)?p.split:'auto';
 const resolved=split==='auto'?(days===4?'upper-lower':days===6?'ppl2':'full-body'):split;
 const focus=splitFocus(resolved,days);
 const issues:string[]=[];const target=input.age<18||p.experience==='beginner'?10:12;
 const candidates=EXERCISES.filter(e=>allowedPlanExercise(e,p,input.age));
 const labels:Record<number,string[]>={2:['Mon','Thu'],3:['Mon','Wed','Fri'],4:['Mon','Tue','Thu','Sat'],5:['Mon','Tue','Thu','Fri','Sat'],6:['Mon','Tue','Wed','Thu','Fri','Sat']};
 const finisher=input.goal==='lean'||input.goal==='perform'||resolved==='hybrid'?10:0;
 // Hard limit on the whole session: 60 minutes under 18, otherwise the chosen session length (75 at most).
 const totalCap=Math.min(input.age<18?60:75,Math.max(45,p.minutes));
 // The 55 to 60 minute window is for the strength block. A cardio finisher comes on top, within the hard limit.
 const cap=Math.min(SESSION_MINUTES[1],totalCap-finisher);
 const floor=Math.min(SESSION_MINUTES[0],cap);
 const seenCount=Object.fromEntries(PLAN_MUSCLES.map(m=>[m,0])) as Record<PlanMuscle,number>;
 // Exercises picked for each muscle in variant A (0) and B (1), so B can avoid repeating A.
 const usedByVariant=Object.fromEntries(PLAN_MUSCLES.map(m=>[m,[new Set<string>(),new Set<string>()]])) as Record<PlanMuscle,[Set<string>,Set<string>]>;
 const template=(e:Exercise):ExerciseTemplate=>planTemplate(e,input.age);
 const built=focus.map((groups,i)=>{
  const chosen=new Map<string,Exercise>();
  const lowerDay=isLowerSession(groups);
  const picked=()=>[...chosen.values()];
  const count=(g:PlanMuscle)=>picked().filter(e=>SINGLE_GROUPS.includes(g)?primaryMuscle(e)===g:directMuscles(e).includes(g)).length;
  const canAdd=(e:Exercise)=>{
   if(chosen.has(e.id))return false;
   if(isHeavyBilateralSquat(e)&&picked().some(isHeavyBilateralSquat))return false;
   if(isHeavyHinge(e)&&picked().some(isHeavyHinge))return false;
   // Never add a second dedicated exercise for arms, calves or abs.
   const first=primaryMuscle(e);if(first&&SINGLE_GROUPS.includes(first)&&picked().some(x=>primaryMuscle(x)===first))return false;
   return true;
  };
  // Heavy squats and hinges only come in as quad and hamstring anchors.
  const dropped=new Set<string>();
  const canAddSupport=(e:Exercise)=>canAdd(e)&&!dropped.has(e.id)&&!isHeavyBilateralSquat(e)&&!isHeavyHinge(e);
  const add=(e:Exercise|undefined,group:PlanMuscle,variant:0|1)=>{if(!e)return false;chosen.set(e.id,e);usedByVariant[group][variant].add(e.id);return true;};
  const pools=new Map<PlanMuscle,{pool:Exercise[];variant:0|1}>();
  for(const group of groups){
   const variant=(seenCount[group]%2) as 0|1;
   seenCount[group]++;
   const pref=variant===0?preferredA[group]:preferredB[group];
   const other=usedByVariant[group][variant===0?1:0];
   const sorted=candidates.filter(e=>primaryMuscle(e)===group).sort((a,b)=>{
    const ai=pref.indexOf(a.id),bi=pref.indexOf(b.id);
    const pa=ai<0?100:ai,pb=bi<0?100:bi;
    if(pa!==pb)return pa-pb;
    return exerciseTier(a)-exerciseTier(b);
   });
   // Real A/B variation: try exercises the other variant has not used first, and repeat one only when the pool runs out.
   // The lateral raise is the one planned repeat.
   const pool=[...sorted.filter(e=>!other.has(e.id)||isLateralRaise(e)),...sorted.filter(e=>other.has(e.id)&&!isLateralRaise(e))];
   pools.set(group,{pool,variant});
   if(SINGLE_GROUPS.includes(group)){
    if(!add(pool.find(canAdd),group,variant))issues.push(t("plan:trainingPlan.noSuitableExerciseIsAvailable", { group }));
    continue;
   }
   const anchor=group==='quads'?isHeavyBilateralSquat:group==='hamstrings'?isHeavyHinge:null;
   if(!picked().some(e=>primaryMuscle(e)===group)){
    const first=(anchor?pool.find(e=>anchor(e)&&canAdd(e)):undefined)??pool.find(canAddSupport);
    add(first,group,variant);
   }
   if(group==='shoulders'&&!picked().some(isLateralRaise))add(pool.find(e=>isLateralRaise(e)&&canAdd(e)),group,variant);
   // Rows train rear delts only indirectly, so the B shoulder session adds direct rear-delt work.
   if(group==='shoulders'&&variant===1&&!picked().some(isRearDeltWork))add(pool.find(e=>isRearDeltWork(e)&&canAdd(e)),group,variant);
   while(count(group)<2){
    const firstPick=picked().find(e=>primaryMuscle(e)===group);
    // A fresh exercise beats a different movement pattern: repeat the other variant's pick only when nothing new is left.
    const fresh=pool.filter(e=>!other.has(e.id));
    const next=(group==='back'&&firstPick?fresh.find(e=>canAddSupport(e)&&((isHorizontalPull(firstPick)&&isVerticalPull(e))||(isVerticalPull(firstPick)&&isHorizontalPull(e)))):undefined)
     ??fresh.find(e=>canAddSupport(e)&&e.pose!==firstPick?.pose)
     ??fresh.find(canAddSupport)
     ??pool.find(e=>canAddSupport(e)&&e.pose!==firstPick?.pose)
     ??pool.find(canAddSupport);
    if(!add(next,group,variant))break;
   }
  }
  if(lowerDay){
   if(candidates.some(isHeavyBilateralSquat)&&picked().filter(isHeavyBilateralSquat).length!==1)issues.push(t("plan:trainingPlan.aLowerSessionNeedsExactly"));
   if(candidates.some(isHeavyHinge)&&picked().filter(isHeavyHinge).length!==1)issues.push(t("plan:trainingPlan.aLowerSessionNeedsExactly2"));
  }
  const sortExercises=()=>[...chosen.values()].sort((a,b)=>exerciseTier(a)-exerciseTier(b)||tierSubOrder(a)-tierSubOrder(b));
  const title=resolved==='upper-lower'?(['upperA','lowerA','upperB','lowerB'].map((k)=>t(`plan:trainingPlan.dayTitles.${k}`))[i]??t("plan:trainingPlan.day", { value: i+1 })):lowerDay?t("plan:trainingPlan.dayTitles.legs"):groups.filter(g=>g!=='core').map(g=>t(`plan:trainingPlan.groupTitles.${g}`)).join(' & ');
  const fit=():ProgrammeDay=>{
  let exercises=sortExercises().map(template);
  const minutes=()=>estimateSessionMinutes(exercises);
  const sets=()=>exercises.reduce((n,e)=>n+e.sets,0);
  const metaOf=(e:ExerciseTemplate)=>chosen.get(e.id) as Exercise;
  const fixedSets=(e:ExerciseTemplate)=>primaryMuscle(metaOf(e))==='calves';
  // Over time or sets: trim accessories before compounds. Arms first (they get indirect work from rows and presses), then shortest rest.
  const trimOrder=(a:ExerciseTemplate,b:ExerciseTemplate)=>{
   const single=(e:ExerciseTemplate)=>SINGLE_GROUPS.includes(primaryMuscle(metaOf(e))??'core')?0:1;
   return a.restSec-b.restSec||single(a)-single(b)||b.sets-a.sets;
  };
  for(let safety=0;(minutes()>cap||sets()>SESSION_SETS[1])&&safety<60;safety++){
   const drop=exercises.filter(e=>!fixedSets(e)&&e.sets>(exerciseTier(metaOf(e))===1?3:2)).sort(trimOrder)[0]
    ??exercises.filter(e=>!fixedSets(e)&&e.sets>2).sort(trimOrder)[0];
   if(!drop)break;drop.sets--;
  }
  // Under time or sets: add sets to compounds first (up to 4), then a further exercise for a primary focus group.
  const fits=(next:ExerciseTemplate[])=>estimateSessionMinutes(next)<=cap&&next.reduce((n,e)=>n+e.sets,0)<=SESSION_SETS[1];
  // Under time or sets: add sets to compounds first (up to 4), then a further exercise for a primary focus group,
  // and only then a fifth set or a fifth exercise for that group.
  for(let safety=0;(minutes()<floor||sets()<SESSION_SETS[0])&&safety<80;safety++){
   const growable=(max:number)=>exercises.filter(e=>!fixedSets(e)&&e.sets<max).sort((a,b)=>exerciseTier(metaOf(a))-exerciseTier(metaOf(b))||a.sets-b.sets)
    .find(e=>fits(exercises.map(x=>x===e?{...x,sets:x.sets+1}:x)));
   const extraFor=(max:number)=>chosen.size>=MAX_EXERCISES?undefined:groups.filter(g=>PRIMARY_GROUPS.includes(g)).map(g=>{const entry=pools.get(g);return entry?{g,variant:entry.variant,e:entry.pool.find(canAddSupport)}:null;})
    .find(x=>x?.e&&count(x.g)<max&&fits([...exercises,{...template(x.e),sets:2}]));
   const grow=growable(4);
   if(grow){grow.sets++;continue;}
   const extra=extraFor(4)??(growable(5)?null:extraFor(5));
   if(!extra){const last=growable(5);if(last){last.sets++;continue;}break;}
   if(!extra.e)break;
   add(extra.e,extra.g,extra.variant);
   const kept=new Map(exercises.map(e=>[e.id,e.sets]));
   exercises=sortExercises().map(e=>({...template(e),sets:kept.get(e.id)??2}));
  }
  return {id:`tailored-${resolved}-${i}`,dayLabel:labels[days]?.[i]??'Mon',title,estMinutes:0,load:'moderate',exercises};
  };
  return {chosen,dropped,fit};
 });
 // Two or more exercises per primary group is a weekly rule. A session over the exercise limit drops a second
 // exercise for a group that still gets two different exercises across the week. Isolation work goes first.
 const weeklyIds=(m:PlanMuscle,skip?:{day:number;id:string})=>new Set(built.flatMap((b,d)=>[...b.chosen.values()].filter(e=>directMuscles(e).includes(m)&&!(skip&&skip.day===d&&skip.id===e.id)).map(e=>e.id)));
 built.forEach((b,d)=>{
  for(let safety=0;b.chosen.size>MAX_EXERCISES&&safety<10;safety++){
   const picked=[...b.chosen.values()];
   // Weekly sets as planned so far, 3 a exercise: drop from the group with the most volume to spare.
   const planned=weightedSets(built.flatMap(x=>[...x.chosen.values()].map(e=>({id:e.id,sets:3}))));
   const drop=picked.filter(e=>{
    const g=primaryMuscle(e);
    if(!g||!PRIMARY_GROUPS.includes(g)||exerciseTier(e)===1||isLateralRaise(e)||isRearDeltWork(e))return false;
    if(!picked.some(x=>x!==e&&primaryMuscle(x)===g))return false;
    return directMuscles(e).filter(m=>PRIMARY_GROUPS.includes(m)).every(m=>weeklyIds(m,{day:d,id:e.id}).size>=2);
   }).sort((a,c)=>exerciseTier(c)-exerciseTier(a)||planned[primaryMuscle(c) as PlanMuscle]-planned[primaryMuscle(a) as PlanMuscle])[0];
   if(!drop)break;
   b.chosen.delete(drop.id);b.dropped.add(drop.id);
  }
 });
 const generated:ProgrammeDay[]=built.map(b=>b.fit());
 for(const m of PRIMARY_GROUPS){
  const trained=generated.some(d=>d.exercises.some(e=>primaryMuscle(EXERCISES.find(x=>x.id===e.id) as Exercise)===m));
  if(trained&&weeklyIds(m).size<2)issues.push(t("plan:trainingPlan.twoSuitableExercisesAWeek", { m }));
 }
 // Weekly balance: move a set within a session from a group with spare volume to a primary group under its minimum.
 const metaById=(id:string)=>EXERCISES.find(x=>x.id===id) as Exercise;
 const minSets=(e:ExerciseTemplate)=>exerciseTier(metaById(e.id))===1?3:2;
 for(let safety=0;safety<40;safety++){
  const totals=weightedSets(generated.flatMap(d=>d.exercises));
  const short=PRIMARY_GROUPS.find(m=>totals[m]<target);if(!short)break;
  let moved=false;
  for(const d of generated){
   const receiver=d.exercises.filter(e=>primaryMuscle(metaById(e.id))===short&&e.sets<5).sort((a,b)=>a.sets-b.sets)[0];
   if(!receiver)continue;
   const donor=d.exercises.filter(e=>{const g=primaryMuscle(metaById(e.id));return e!==receiver&&g!==null&&g!==short&&g!=='calves'&&e.sets>minSets(e)&&totals[g]-1>=(PRIMARY_GROUPS.includes(g)?target:0)+1;})
    .sort((a,b)=>{const ga=primaryMuscle(metaById(a.id)) as PlanMuscle,gb=primaryMuscle(metaById(b.id)) as PlanMuscle;return totals[gb]-totals[ga];})
    .find(e=>estimateSessionMinutes(d.exercises.map(x=>x===e?{...x,sets:x.sets-1}:x===receiver?{...x,sets:x.sets+1}:x))<=cap);
   if(!donor)continue;
   donor.sets--;receiver.sets++;moved=true;break;
  }
  if(!moved)break;
 }
 const allExercises=generated.flatMap(d=>d.exercises);
 const totals=weightedSets(allExercises);
 const frequencies=Object.fromEntries(PLAN_MUSCLES.map(m=>[m,generated.filter(d=>d.exercises.some(e=>{const meta=EXERCISES.find(x=>x.id===e.id);return meta&&directMuscles(meta).includes(m);})).length])) as Record<PlanMuscle,number>;
 generated.forEach((d,i)=>{
  const strength=estimateSessionMinutes(d.exercises);
  d.estMinutes=strength+finisher;
  const n=d.exercises.reduce((sum,e)=>sum+e.sets,0);
  if(strength>cap)issues.push(t("plan:trainingPlan.sessionNeedsAboutMinutesOf", { value: i+1, strength, cap }));
  else if(strength<floor)issues.push(t("plan:trainingPlan.sessionIsAboutMinutesUnder", { value: i+1, estMinutes: d.estMinutes, value2: floor+finisher }));
  if(d.exercises.length>MAX_EXERCISES)issues.push(t("plan:trainingPlan.sessionHasExercisesAboveThe", { value: i+1, exercises: d.exercises.length, MAX_EXERCISES }));
  if(n<SESSION_SETS[0]||n>SESSION_SETS[1])issues.push(t("plan:trainingPlan.sessionHasWorkingSetsOutside", { value: i+1, n, value2: SESSION_SETS[0], value3: SESSION_SETS[1] }));
 });
 for(const m of PRIMARY_GROUPS)if(totals[m]<target)issues.push(t("plan:trainingPlan.hardSetsAWeekUnder", { m, value: totals[m], target }));
 const unique=[...new Set(issues)];
 return {id:`tailored-${resolved}`,name:SPLITS.find(s=>s.id===resolved)?.label??t("plan:trainingPlan.tailoredPlan"),goal:input.goal,daysPerWeek:days,deloadEvery:input.age<18||p.experience==='beginner'?5:6,summary:t("plan:trainingPlan.compoundsFirstKeep1To"),days:generated,preferences:p,muscleSets:totals,targetBand:[target,24],issues:unique,feasible:unique.length===0,age:input.age,frequencies};
}
export function doubleProgression(reps:number[],top=12,rir=2):'add-load'|'add-reps'{return reps.length>0&&reps.every(r=>r>=top)&&rir>=1?'add-load':'add-reps';}
const WEEKDAY_ORDER:Record<string,number>={Mon:1,Tue:2,Wed:3,Thu:4,Fri:5,Sat:6,Sun:7};
export function demoJakePlan():TailoredPlan{
 const plan=generateTrainingPlan({days:4,goal:'build',age:32,preferences:JAKE_PLAN_PREFS});
 const days=[...plan.days,DEMO_CARDIO_DAY].sort((a,b)=>(WEEKDAY_ORDER[a.dayLabel]??1)-(WEEKDAY_ORDER[b.dayLabel]??1));
 return {...plan,days};
}
