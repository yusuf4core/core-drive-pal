import { expect, it } from 'bun:test';
import { photoCheckDecision, seedWorkoutPosts, togglePostLike } from '../src/lib/fc/feed.ts';
import { moderateFeedComment, validateWorkoutPost, visibleWorkoutPosts } from '../src/lib/fc/social.ts';
it('seeds eight illustrated workout posts with comments and likes',()=>{const posts=seedWorkoutPosts(['/safe-illustration.webp']);expect(posts).toHaveLength(8);expect(posts.every(p=>p.photos.length===1&&p.photos[0].checked&&p.comments.length>0&&p.likes.length>0)).toBe(true);});
it('limits posts to four checked photos and locks photos and comments under16',()=>{expect(validateWorkoutPost(15,[{checked:true}],'friends').ok).toBe(false);expect(validateWorkoutPost(16,Array(5).fill({checked:true}),'friends').ok).toBe(false);expect(validateWorkoutPost(16,[{checked:false}],'friends').ok).toBe(false);expect(validateWorkoutPost(16,[{checked:true}],'friends').ok).toBe(true);expect(moderateFeedComment('Nice work',15).ok).toBe(false);});
it('filters private, group, hidden and blocked posts and younger users see friends only',()=>{const posts=seedWorkoutPosts([]);const opts={age:15,friendIds:['fr-sam'],groupIds:['crew-leg-day-legends'],blockedIds:[],hiddenIds:[]};expect(visibleWorkoutPosts(posts,opts).map(p=>p.id)).toEqual(['post-demo-0']);expect(visibleWorkoutPosts(posts,{...opts,age:18}).some(p=>p.id==='post-demo-5')).toBe(true);expect(visibleWorkoutPosts(posts,{...opts,blockedIds:['fr-sam']})).toHaveLength(0);expect(visibleWorkoutPosts(posts,{...opts,hiddenIds:['post-demo-0']})).toHaveLength(0);expect(visibleWorkoutPosts([{...posts[0],visibility:'private'}],opts)).toHaveLength(0);});
it('uses the chat filter for comments including mild swearing and youth contacts',()=>{expect(moderateFeedComment('That was bloody good',18).text).toBe('That was b***** good');expect(moderateFeedComment('kill yourself',18).ok).toBe(false);expect(moderateFeedComment('Call 07123456789',17).ok).toBe(false);});
it('fails closed for missing image checks, nudity and violence',()=>{expect(photoCheckDecision(null).ok).toBe(false);expect(photoCheckDecision({safe:.9,nudity:.05,violence:.05}).ok).toBe(true);expect(photoCheckDecision({safe:.75,nudity:.2,violence:.05}).ok).toBe(false);expect(photoCheckDecision({safe:.75,nudity:.05,violence:.2}).ok).toBe(false);expect(photoCheckDecision({safe:NaN,nudity:0,violence:0}).ok).toBe(false);});
it('likes toggle without losing comments',()=>{const posts=seedWorkoutPosts([]);const liked=togglePostLike(posts,'post-demo-0');expect(liked[0].likes.includes('self')).toBe(true);expect(togglePostLike(liked,'post-demo-0')[0].likes.includes('self')).toBe(false);expect(liked[0].comments).toEqual(posts[0].comments);});
it('seeded feed posts have consistent stats, unique images, varied likes and no self-likes',()=>{
 const posts=seedWorkoutPosts();
 expect(new Set(posts.map(p=>p.photos[0]?.src)).size).toBe(8);
 const lunch5k=posts.find(p=>p.title==='Lunch break 5K');
 expect(lunch5k?.workout.cardio?.distanceKm).toBe(5.0);
 const mayaLegs=posts.find(p=>p.caption.includes('Leg day done'));
 expect(mayaLegs?.title).toBe('Lower body strength');
 for(const p of posts){
  expect(p.likes.includes(p.authorId)).toBe(false);
  expect(p.comments.every(c=>c.authorId!==p.authorId)).toBe(true);
 }
 const strengthVolumes=posts.filter(p=>!p.workout.cardio).map(p=>p.workout.volumeKg);
 expect(new Set(strengthVolumes).size).toBe(strengthVolumes.length);
});
