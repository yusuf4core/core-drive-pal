import gym from "@/assets/gym-bench.webp.asset.json";
import park from "@/assets/park-run.webp.asset.json";
import rowing from "@/assets/rowing-studio.webp.asset.json";
import recovery from "@/assets/recovery-kit.webp.asset.json";
export const FEED_ART = [gym.url, park.url, rowing.url, recovery.url];
import type { WorkoutEntry } from './programmes';
import { DEMO_CARDIO_WORKOUT, DEMO_STRENGTH_WORKOUT } from './share';
export type FeedVisibility='friends'|'groups'|'private';
export type FeedPhoto={src:string;checked:true;alt:string};
export type FeedComment={id:string;authorId:string;authorName:string;text:string;createdAt:string};
export type WorkoutPost={id:string;authorId:string;authorName:string;initials:string;title:string;caption:string;photos:FeedPhoto[];workout:WorkoutEntry;visibility:FeedVisibility;groupIds:string[];createdAt:string;likes:string[];comments:FeedComment[]};
export function seedWorkoutPosts(art:string[]=FEED_ART,nowMs=Date.now()):WorkoutPost[]{
 const friends=[['fr-sam','Sam Taylor','ST'],['fr-jas','Jas Patel','JP'],['fr-maya','Maya Lin','ML'],['fr-priya','Priya Shah','PS'],['fr-callum','Callum Reid','CW'],['fr-sam','Sam Taylor','ST'],['fr-maya','Maya Lin','ML'],['fr-jas','Jas Patel','JP']];
 const captions=['Back on the bench. Smooth reps today.','An easy loop before work. Nice and steady.','Leg day done. Kept a couple of reps in reserve.','A little quicker than last week.','Short session, good focus.','Sunday kilometres with the group.','Slow reps and a proper cool-down.','Finished the week feeling strong.'];
 return friends.map((f,i)=>{const run=i===1||i===3||i===5;const base=run?DEMO_CARDIO_WORKOUT:DEMO_STRENGTH_WORKOUT;const title=run?['Easy park run','Lunch break 5K','Sunday group run'][i%3]??'Easy run':['Chest and shoulders','Leg day','Upper body'][i%3]??'Strength session';return {id:`post-demo-${i}`,authorId:f[0]??'fr-sam',authorName:f[1]??'Sam',initials:f[2]??'ST',title,caption:captions[i]??'',photos:art[i%art.length]?[{src:art[i%art.length]??'',checked:true,alt:run?'Illustrated park workout':'Illustrated gym equipment'}]:[],workout:{...base,id:`feed-workout-${i}`,title,durationMin:run?32+i*2:45+i*3,exercises:base.exercises.map(e=>({...e,sets:e.sets.map(st=>({...st}))}))},visibility:i===5?'groups':'friends',groupIds:['crew-leg-day-legends','crew-sunday-run-club'],createdAt:new Date(nowMs-(i*5+1)*3600000).toISOString(),likes:Array.from({length:14-i},(_,j)=>j===0?'fr-sam':`demo-like-${j}`),comments:[{id:`comment-${i}`,authorId:'fr-maya',authorName:'Maya',text:['Nice work.','Solid session.','See you at the next one.'][i%3]??'Nice work.',createdAt:new Date(nowMs-i*3600000).toISOString()}]};});
}
export type ImageCheckScores={safe:number;nudity:number;violence:number};
export function photoCheckDecision(scores:ImageCheckScores|null):{ok:boolean;reason:string}{
 if(!scores||Object.values(scores).some(n=>!Number.isFinite(n)||n<0||n>1))return {ok:false,reason:'Photo check unavailable. This photo has not been added.'};
 if(scores.nudity>=.12||scores.violence>=.12||scores.safe<.7)return {ok:false,reason:'This photo could not pass the safety check. Choose another.'};
 return {ok:true,reason:'Photo checked'};
}
export function togglePostLike(posts:WorkoutPost[],postId:string,userId='self'){return posts.map(p=>p.id===postId?{...p,likes:p.likes.includes(userId)?p.likes.filter(id=>id!==userId):[...p.likes,userId]}:p);}
