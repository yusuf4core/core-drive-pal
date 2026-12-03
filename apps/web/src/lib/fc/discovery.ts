import { EXERCISES, findExerciseByName, type Exercise } from "./exercises";
import { UK_FOODS, nutrientsForItem } from "./foods";
import type { Programme } from "./programmes";
export type Collection = { id: string; title: string; detail: string; art: number };
export const EXERCISE_COLLECTIONS: Collection[] = [{id:"no-equipment",title:"No equipment",detail:"Your body is enough",art:3},{id:"20min",title:"20-minute sessions",detail:"A short, steady session",art:0},{id:"glutes",title:"Glutes focus",detail:"Hips and lower body",art:0},{id:"dumbbells",title:"Home dumbbells",detail:"A pair and a little space",art:0},{id:"recovery",title:"Recovery and mobility",detail:"Keep movement comfortable",art:3}];
export const FOOD_COLLECTIONS: Collection[] = [{id:"protein",title:"High-protein snacks",detail:"15 g protein or more",art:3},{id:"before",title:"Before training",detail:"Carb-rich choices",art:3},{id:"after",title:"After training",detail:"Protein for recovery",art:3},{id:"under400",title:"Under 400 kcal",detail:"Per standard serving",art:3},{id:"halal",title:"Halal friendly",detail:"Vegetarian and fish options. Check ingredients and certification.",art:3},{id:"vegetarian",title:"Vegetarian",detail:"No meat or fish",art:3}];
export function collectionExercises(id: string): Exercise[] {
 return EXERCISES.filter(ex => id==="no-equipment" ? ex.equipment==="bodyweight" && ex.type!=="cardio" : id==="20min" ? ex.equipment==="bodyweight" && ex.difficulty==="beginner" && ex.type==="strength" : id==="glutes" ? ex.primaryMuscles.includes("glutes") : id==="dumbbells" ? ex.equipment==="dumbbell" : id==="recovery" ? ex.type==="mobility" : false);
}
export function collectionFoods(id: string) {
 return UK_FOODS.filter(food => { const n=nutrientsForItem(food,"serving",1),name=food.name.toLowerCase(),veg=!/chicken|beef|turkey|pork|bacon|ham\b|salmon|tuna|cod|prawn|fish|sausage|gelatin|gelatine/.test(name);return id==="protein" ? n.protein>=15 && n.kcal<=400 && !/chicken|beef|steak|mince|salmon fillet/i.test(name) : id==="before" ? n.carbs>=20&&n.fat<15 : id==="after" ? n.protein>=20 : id==="under400" ? n.kcal>0&&n.kcal<400 : id==="vegetarian" ? veg : id==="halal" ? veg||/salmon|tuna|cod|fish/.test(name) : false; });
}
export function discoveryProgramme(id: string): Programme | null {
 const key=id.replace("discovery-","");const collection=EXERCISE_COLLECTIONS.find(c=>c.id===key);if(!collection)return null;
 const preferred = key==="dumbbells" ? ["Goblet Squat","Dumbbell Reverse Lunge","Dumbbell Bench Press","Dumbbell Fly"] : key==="glutes" ? ["Hip Thrust","Glute Bridge","Romanian Deadlift","Reverse Lunge"] : key==="recovery" ? [] : ["Bodyweight Squat","Reverse Lunge","Dead Bug","Plank"];
 const pool=collectionExercises(key);const selected=preferred.map(name=>findExerciseByName(name)).filter((ex):ex is Exercise=>!!ex && (key!=="dumbbells"||ex.equipment==="dumbbell"));const exercises=(selected.length>=3?selected:pool.slice(0,4)).slice(0,4);
 return {id:`discovery-${key}`,goal:"maintain",name:collection.title,daysPerWeek:1,deloadEvery:5,summary:collection.detail,days:[{id:`discovery-${key}`,dayLabel:"Mon",title:collection.title,estMinutes:key==="20min"?20:25,load:"low",exercises:exercises.map(ex=>({id:ex.id,name:ex.name,sets:2,reps:ex.type==="mobility"||ex.trackingType==="time"?"30-45":"8-12",targetRpe:6,restSec:60,isLower:ex.isLower,alternatives:[]}))}]};
}