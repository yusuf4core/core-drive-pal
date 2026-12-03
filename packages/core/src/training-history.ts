import type { WorkoutEntry } from './programmes';
export function seedTwelveWeekHistory(now=new Date()):WorkoutEntry[]{
 const rows:WorkoutEntry[]=[];
 const sessions=[
  // Mirrors the four demo sessions from demoJakePlan, so history, previous weights and charts match the plan.
  {dayId:'tailored-upper-lower-0',title:'Upper A',lifts:[['bench-press','Barbell Bench Press',false,65],['barbell-row','Barbell Row',false,60],['lat-pulldown','Lat Pulldown',false,55],['seated-db-press','Seated Dumbbell Press',false,20],['cable-chest-fly','Cable Chest Fly',false,15],['lateral-raise','Lateral Raise',false,8],['db-bicep-curl','Alternating Dumbbell Curl',false,12],['cable-tricep-pushdown','Cable Tricep Pushdown',false,22.5]]},
  {dayId:'tailored-upper-lower-1',title:'Lower A',lifts:[['back-squat','Back Squat',true,90],['rdl','Romanian Deadlift',true,80],['hip-thrust','Barbell Hip Thrust',true,90],['leg-extension','Seated Leg Extension',true,45],['leg-curl','Seated Leg Curl',true,35],['calf-raise','Standing Calf Raise',true,45]]},
  {dayId:'tailored-upper-lower-2',title:'Upper B',lifts:[['ohp','Overhead Press',false,40],['incline-db','Incline Dumbbell Press',false,24],['chest-supported-row','Chest-Supported DB Row',false,24],['close-grip-bench','Close-Grip Barbell Bench Press',false,55],['pec-deck-fly','Pec Deck Machine Fly',false,40],['preacher-curl','Machine Preacher Curl',false,25],['skullcrusher','EZ-Bar Skullcrusher',false,25]]},
  {dayId:'tailored-upper-lower-3',title:'Lower B',lifts:[['hack-squat','Machine Hack Squat',true,80],['conv-deadlift','Conventional Deadlift',true,110],['split-squat','Bulgarian Split Squat',true,16],['cable-pull-through','Cable Pull-Through',true,30],['lying-leg-curl','Lying Leg Curl',true,35],['seated-calf-raise','Seated Calf Raise',true,30]]},
 ];
 for(let week=0;week<9;week++)for(let day=0;day<4;day++){
  const def=sessions[day];if(!def)continue;const date=new Date(now.getFullYear(),now.getMonth(),now.getDate());date.setDate(date.getDate()-((11-week)*7+6-day*2));
  const exercises=def.lifts.map(l=>{const id=String(l[0]),name=String(l[1]),isLower=Boolean(l[2]),base=Number(l[3]);return {exerciseId:id,name,isLower,sets:Array.from({length:3},(_,set)=>({weightKg:Math.round((base+week*(isLower?2.5:1.25)) /2.5)*2.5,reps:8+(week+day)%3-(set===2?1:0),rpe:7.5+(set===2?.5:0),done:true}))};});
  rows.push({id:`history-12w-${week}-${day}`,date:`${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`,week:week+1,programmeId:'demo-archive',dayId:def.dayId,title:def.title,durationMin:58+(week+day)%12,volumeKg:exercises.reduce((n,e)=>n+e.sets.reduce((m,s)=>m+s.weightKg*s.reps,0),0),prs:week>0&&week%3===0?[`${exercises[0]?.name} new best`]:[],exercises});
 }
 return rows;
}
