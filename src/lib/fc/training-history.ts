import type { WorkoutEntry } from './programmes';
export function seedTwelveWeekHistory(now=new Date()):WorkoutEntry[]{
 const rows:WorkoutEntry[]=[];
 const sessions=[{dayId:'bul-upper-a',title:'Chest and shoulders',lifts:[['bench-press','Barbell Bench Press',false,60],['incline-db','Incline Dumbbell Press',false,24],['ohp','Overhead Press',false,35],['lateral-raise','Lateral Raise',false,8]]},{dayId:'bul-lower-a',title:'Legs',lifts:[['back-squat','Back Squat',true,80],['rdl','Romanian Deadlift',true,70],['leg-curl','Seated Leg Curl',true,30],['calf-raise','Standing Calf Raise',true,40]]},{dayId:'bul-upper-b',title:'Back and arms',lifts:[['weighted-pull-up','Weighted Pull-up',false,0],['barbell-row','Barbell Row',false,50],['cable-seated-row','Seated Cable Row',false,40],['hammer-curl','Dumbbell Hammer Curl',false,10]]},{dayId:'bul-lower-b',title:'Hips and legs',lifts:[['rdl','Romanian Deadlift',true,70],['split-squat','Bulgarian Split Squat',true,16],['leg-curl','Seated Leg Curl',true,30]]}];
 for(let week=0;week<9;week++)for(let day=0;day<4;day++){
  const def=sessions[day];if(!def)continue;const date=new Date(now.getFullYear(),now.getMonth(),now.getDate());date.setDate(date.getDate()-((11-week)*7+6-day*2));
  const exercises=def.lifts.map(l=>{const id=String(l[0]),name=String(l[1]),isLower=Boolean(l[2]),base=Number(l[3]);return {exerciseId:id,name,isLower,sets:Array.from({length:3},(_,set)=>({weightKg:Math.round((base+week*(isLower?2.5:1.25)) /2.5)*2.5,reps:8+(week+day)%3-(set===2?1:0),rpe:7.5+(set===2?.5:0),done:true}))};});
  rows.push({id:`history-12w-${week}-${day}`,date:`${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`,week:week+1,programmeId:'demo-archive',dayId:def.dayId,title:def.title,durationMin:50+(week+day)%12,volumeKg:exercises.reduce((n,e)=>n+e.sets.reduce((m,s)=>m+s.weightKg*s.reps,0),0),prs:week>0&&week%3===0?[`${exercises[0]?.name} new best`]:[],exercises});
 }
 return rows;
}
