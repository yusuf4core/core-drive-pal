import { canonicalExerciseId, exerciseById } from './exercises';
import { est1RM, type WorkoutEntry, type LoggedSet } from './programmes';
export type ProgressMetric='weight'|'oneRm'|'setVolume'|'totalVolume'|'reps';
export type ProgressRange='1M'|'3M'|'1Y'|'All';
export const PROGRESS_METRICS: Array<{id:ProgressMetric;label:string}>=[{id:'weight',label:'Heaviest weight'},{id:'oneRm',label:'Estimated 1RM'},{id:'setVolume',label:'Best set volume'},{id:'totalVolume',label:'Total volume'},{id:'reps',label:'Reps'}];
export function workingSets(sets:LoggedSet[]){return sets.filter(s=>s.done&&s.setType!=='warmup');}
export function exerciseSessions(log:WorkoutEntry[],id:string){return log.flatMap(w=>{const matching=w.exercises.filter(e=>canonicalExerciseId(e.exerciseId,e.name)===id);return matching.length?[{workout:w,sets:matching.flatMap(e=>e.sets)}]:[];}).sort((a,b)=>a.workout.date.localeCompare(b.workout.date));}
export function metricValue(sets:LoggedSet[],metric:ProgressMetric):number{const rows=workingSets(sets);if(!rows.length)return 0;switch(metric){case 'weight':return Math.max(...rows.map(s=>s.weightKg));case 'oneRm':return Math.max(...rows.map(s=>est1RM(s.weightKg,s.reps)));case 'setVolume':return Math.max(...rows.map(s=>s.weightKg*s.reps));case 'totalVolume':return rows.reduce((n,s)=>n+s.weightKg*s.reps,0);case 'reps':return Math.max(...rows.map(s=>s.reps));}}
export function exerciseTrend(log:WorkoutEntry[],id:string,metric:ProgressMetric,range:ProgressRange,now=new Date()){const start=new Date(now);if(range!=='All')start.setMonth(start.getMonth()-(range==='1M'?1:range==='3M'?3:12));const cutoff=range==='All'?'':`${start.getFullYear()}-${String(start.getMonth()+1).padStart(2,'0')}-${String(start.getDate()).padStart(2,'0')}`;return exerciseSessions(log,id).filter(s=>s.workout.date>=cutoff).map(s=>({date:s.workout.date,value:metricValue(s.sets,metric)}));}
export function exerciseRecords(log:WorkoutEntry[],id:string){const all=exerciseSessions(log,id).flatMap(s=>workingSets(s.sets));return {weight:metricValue(all,'weight'),oneRm:metricValue(all,'oneRm'),setVolume:metricValue(all,'setVolume'),reps:metricValue(all,'reps')};}
export function canViewExerciseLeaderboard(age:number){return age>=18;}
export function canRecordLiftPr(age:number,id:string){const e=exerciseById(id);return age>=18&&e?.type==='strength'&&!/assisted/i.test(e.name);}
