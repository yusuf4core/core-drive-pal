import type { WorkoutEntry } from './programmes';
export function seedTwelveWeekHistory(now=new Date()):WorkoutEntry[]{
 const rows:WorkoutEntry[]=[];
 const sessions=[
  // Mirrors the four demo sessions from demoJakePlan, so history, previous weights and charts match the plan.
  // A base of 0 is a bodyweight lift: reps progress, load stays at 0.
  {dayId:'tailored-upper-lower-0',title:'Upper A',lifts:[['bench-press','Barbell Bench Press',false,65],['barbell-row','Barbell Row',false,60],['lat-pulldown','Lat Pulldown',false,55],['seated-db-press','Seated Dumbbell Press',false,20],['cable-chest-fly','Cable Chest Fly',false,15],['lateral-raise','Lateral Raise',false,8],['db-bicep-curl','Alternating Dumbbell Curl',false,12],['overhead-cable-ext','Overhead Cable Tricep Extension',false,20]]},
  {dayId:'tailored-upper-lower-1',title:'Lower A',lifts:[['back-squat','Back Squat',true,90],['rdl','Romanian Deadlift',true,80],['hip-thrust','Barbell Hip Thrust',true,90],['leg-extension','Seated Leg Extension',true,45],['leg-curl','Seated Leg Curl',true,35],['calf-raise','Standing Calf Raise',true,45],['cable-crunch','Kneeling Cable Crunch',true,30]]},
  {dayId:'tailored-upper-lower-2',title:'Upper B',lifts:[['ohp','Overhead Press',false,40],['neutral-pullup','Neutral-Grip Pull-up',false,0],['incline-db','Incline Dumbbell Press',false,24],['chest-supported-row','Chest-Supported DB Row',false,24],['pec-deck-fly','Pec Deck Machine Fly',false,40],['lateral-raise','Lateral Raise',false,8],['incline-db-curl','Incline Dumbbell Curl',false,10],['skullcrusher','EZ-Bar Skullcrusher',false,25]]},
  {dayId:'tailored-upper-lower-3',title:'Lower B',lifts:[['hack-squat','Machine Hack Squat',true,80],['conv-deadlift','Conventional Deadlift',true,110],['split-squat','Bulgarian Split Squat',true,16],['lying-leg-curl','Lying Leg Curl',true,35],['hip-abduction','Seated Hip Abduction Machine',true,50],['seated-calf-raise','Seated Calf Raise',true,30],['hanging-knee-raise','Hanging Knee Raise',true,0]]},
 ];
 for(let week=0;week<9;week++)for(let day=0;day<4;day++){
  const def=sessions[day];if(!def)continue;const date=new Date(now.getFullYear(),now.getMonth(),now.getDate());date.setDate(date.getDate()-((11-week)*7+6-day*2));
  const exercises=def.lifts.map(l=>{const id=String(l[0]),name=String(l[1]),isLower=Boolean(l[2]),base=Number(l[3]);return {exerciseId:id,name,isLower,sets:Array.from({length:3},(_,set)=>({weightKg:base===0?0:Math.round((base+week*(isLower?2.5:1.25)) /2.5)*2.5,reps:8+(week+day)%3-(set===2?1:0),rpe:7.5+(set===2?.5:0),done:true}))};});
  rows.push({id:`history-12w-${week}-${day}`,date:`${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`,week:week+1,programmeId:'demo-archive',dayId:def.dayId,title:def.title,durationMin:58+(week+day)%12,volumeKg:exercises.reduce((n,e)=>n+e.sets.reduce((m,s)=>m+s.weightKg*s.reps,0),0),prs:week>0&&week%3===0?[`${exercises[0]?.name} new best`]:[],exercises});
 }
 return rows;
}
