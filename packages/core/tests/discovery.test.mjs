import { test, expect } from 'bun:test';
import { collectionExercises, collectionFoods, discoveryProgramme } from '../src/discovery.ts';
import { emptyNutrients, nutrientsForItem } from '../src/foods.ts';
const set=(weightKg,reps,done=true,setType='working')=>({weightKg,reps,done,setType,rpe:7});
const workout=(date)=>({id:date,date,week:1,programmeId:'x',dayId:'x',title:'Bench',durationMin:45,volumeKg:99999,prs:[],exercises:[{exerciseId:'bench-press',name:'Barbell bench press',isLower:false,sets:[set(50,10),set(60,8),set(100,1,false),set(20,10,true,'warmup')]}]});
test('collections respect their food and equipment claims',()=>{expect(collectionExercises('no-equipment').every(e=>e.equipment==='bodyweight')).toBe(true);expect(collectionExercises('dumbbells').every(e=>e.equipment==='dumbbell')).toBe(true);expect(collectionFoods('protein').every(f=>nutrientsForItem(f,'serving',1).protein>=15)).toBe(true);expect(collectionFoods('under400').every(f=>nutrientsForItem(f,'serving',1).kcal<400)).toBe(true);expect(collectionFoods('vegetarian').some(f=>/chicken|beef|salmon|tuna/i.test(f.name))).toBe(false);expect(discoveryProgramme('discovery-20min')?.days[0]?.estMinutes).toBe(20);});
