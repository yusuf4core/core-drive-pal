// Hosted demo photo URLs, copied from the retired web demo's assets (apps/web, in git history).
// A web test checks they still match.
export const FEED_PHOTO_URLS = {"gym": "/__l5e/assets-v1/6dda707b-a707-453a-8188-b6cc2b1a0629/gym-bench.webp", "park": "/__l5e/assets-v1/02cbb81d-7128-4c04-90fe-66e5dc75ab54/park-run.webp", "rowing": "/__l5e/assets-v1/032b64d1-1dfa-43a6-aadf-b8f72d1f8c87/rowing-studio.webp", "recovery": "/__l5e/assets-v1/f102855a-0ee6-493c-ba2d-233e49ee1127/recovery-kit.webp"} as const;
const { gym, park, rowing, recovery } = FEED_PHOTO_URLS;
const svgData = (inner: string) =>
  `data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><rect width="400" height="300" fill="#171421"/><rect x="24" y="24" width="352" height="252" rx="28" fill="#211c30"/>${inner}</svg>`)}`;
const ART_BARBELL = svgData(`<rect x="76" y="142" width="248" height="16" rx="8" fill="#9b5cff"/><rect x="96" y="102" width="24" height="96" rx="10" fill="#5802ae"/><rect x="126" y="114" width="18" height="72" rx="8" fill="#e5d4ff"/><rect x="280" y="102" width="24" height="96" rx="10" fill="#5802ae"/><rect x="256" y="114" width="18" height="72" rx="8" fill="#e5d4ff"/>`);
const ART_TRACK = svgData(`<rect x="64" y="84" width="272" height="132" rx="66" fill="none" stroke="#5802ae" stroke-width="26"/><rect x="96" y="116" width="208" height="68" rx="34" fill="none" stroke="#9b5cff" stroke-width="6" stroke-dasharray="14 10"/><circle cx="290" cy="84" r="14" fill="#ffffff"/>`);
const ART_DUMBBELLS = svgData(`<g fill="#9b5cff"><rect x="88" y="118" width="104" height="14" rx="7"/><rect x="78" y="96" width="22" height="58" rx="8" fill="#5802ae"/><rect x="180" y="96" width="22" height="58" rx="8" fill="#5802ae"/></g><g fill="#e5d4ff"><rect x="208" y="168" width="104" height="14" rx="7"/><rect x="198" y="146" width="22" height="58" rx="8" fill="#9b5cff"/><rect x="300" y="146" width="22" height="58" rx="8" fill="#9b5cff"/></g>`);
const ART_KETTLEBELL = svgData(`<path d="M164 114a36 36 0 0 1 72 0" fill="none" stroke="#9b5cff" stroke-width="18" stroke-linecap="round"/><circle cx="200" cy="176" r="56" fill="#5802ae"/><path d="M174 176h52M200 150v52" stroke="#ffffff" stroke-width="8" stroke-linecap="round" opacity="0.85"/>`);
export const FEED_ART = [gym, park, ART_BARBELL, ART_TRACK, ART_DUMBBELLS, rowing, recovery, ART_KETTLEBELL];
import { t } from "./i18n.ts";
import type { WorkoutEntry } from './programmes';
import { DEMO_CARDIO_WORKOUT } from './share';
export type FeedVisibility='friends'|'groups'|'private';
export type FeedPhoto={src:string;checked:true;alt:string};
export type FeedComment={id:string;authorId:string;authorName:string;text:string;createdAt:string};
export type WorkoutPost={id:string;authorId:string;authorName:string;initials:string;title:string;caption:string;photos:FeedPhoto[];workout:WorkoutEntry;visibility:FeedVisibility;groupIds:string[];createdAt:string;likes:string[];comments:FeedComment[]};

type SeedDef = {
 authorId: string; authorName: string; initials: string; title: string; caption: string; alt: string;
 visibility: FeedVisibility; durationMin: number; volumeKg: number; distanceKm?: number; prs: string[];
 likers: string[]; commentAuthorId: string; commentAuthorName: string; commentText: string;
 exercises: WorkoutEntry['exercises'];
};

const SEED_DEFS: SeedDef[] = [
 {
  authorId: 'fr-sam', get authorName() { return t("squad:feed.samTaylor"); }, initials: 'ST', get title() { return t("squad:feed.upperBodyStrength"); },
  get caption() { return t("squad:feed.benchFeltLockedInToday"); }, get alt() { return t("squad:feed.illustratedWeightBench"); },
  visibility: 'friends', durationMin: 54, volumeKg: 8420, prs: ['Barbell bench press 82.5 kg x 8'],
  likers: ['fr-maya', 'fr-jas', 'fr-priya', 'fr-callum', 'like-a', 'like-b', 'like-c', 'like-d', 'like-e'],
  commentAuthorId: 'fr-jas', commentAuthorName: 'Jas', get commentText() { return t("squad:feed.cleanRepsToday"); },
  exercises: [
   { exerciseId: 'bench-press', name: 'Barbell bench press', isLower: false, sets: [{ weightKg: 82.5, reps: 8, rpe: 8, done: true }, { weightKg: 82.5, reps: 8, rpe: 8, done: true }, { weightKg: 82.5, reps: 8, rpe: 8.5, done: true }] },
   { exerciseId: 'lat-pulldown', name: 'Lat pulldown', isLower: false, sets: [{ weightKg: 65, reps: 10, rpe: 8, done: true }, { weightKg: 65, reps: 10, rpe: 8, done: true }] },
  ],
 },
 {
  authorId: 'fr-jas', get authorName() { return t("squad:feed.jasPatel"); }, initials: 'JP', get title() { return t("squad:feed.easyParkRun"); },
  get caption() { return t("squad:feed.anEasy5kLoopBefore"); }, get alt() { return t("squad:feed.illustratedParkRunningTrail"); },
  visibility: 'friends', durationMin: 29, volumeKg: 0, distanceKm: 5.1, prs: [],
  likers: ['fr-priya', 'fr-sam', 'fr-maya', 'like-a', 'like-b', 'like-c'],
  commentAuthorId: 'fr-sam', commentAuthorName: 'Sam', get commentText() { return t("squad:feed.greatWayToStartThe"); },
  exercises: [],
 },
 {
  authorId: 'fr-maya', get authorName() { return t("squad:feed.mayaLin"); }, initials: 'ML', get title() { return t("squad:feed.lowerBodyStrength"); },
  get caption() { return t("squad:feed.legDayDoneKeptTwo"); }, get alt() { return t("squad:feed.illustratedBarbellWeights"); },
  visibility: 'friends', durationMin: 61, volumeKg: 11640, prs: ['Back squat 95 kg x 8', 'Romanian deadlift 85 kg x 8'],
  likers: ['fr-callum', 'fr-sam', 'fr-jas', 'fr-priya', 'like-a', 'like-b', 'like-c', 'like-d', 'like-e', 'like-f', 'like-g', 'like-h', 'like-i', 'like-j'],
  commentAuthorId: 'fr-priya', commentAuthorName: 'Priya', get commentText() { return t("squad:feed.strongNumbersOnSquats"); },
  exercises: [
   { exerciseId: 'back-squat', name: 'Back squat', isLower: true, sets: [{ weightKg: 95, reps: 8, rpe: 8, done: true }, { weightKg: 95, reps: 8, rpe: 8, done: true }, { weightKg: 95, reps: 8, rpe: 8, done: true }] },
   { exerciseId: 'rdl', name: 'Romanian deadlift', isLower: true, sets: [{ weightKg: 85, reps: 8, rpe: 8, done: true }, { weightKg: 85, reps: 8, rpe: 8, done: true }] },
  ],
 },
 {
  authorId: 'fr-priya', get authorName() { return t("squad:feed.priyaShah"); }, initials: 'PS', get title() { return t("squad:feed.lunchBreak5k"); },
  get caption() { return t("squad:feed.aLittleQuickerThanLast"); }, get alt() { return t("squad:feed.illustratedRunningTrack"); },
  visibility: 'friends', durationMin: 26, volumeKg: 0, distanceKm: 5.0, prs: ['5K best 26:12'],
  likers: ['fr-maya', 'fr-jas', 'like-a', 'like-b', 'like-c'],
  commentAuthorId: 'fr-jas', commentAuthorName: 'Jas', get commentText() { return t("squad:feed.tidyPacing"); },
  exercises: [],
 },
 {
  authorId: 'fr-callum', get authorName() { return t("squad:feed.callumReid"); }, initials: 'CR', get title() { return t("squad:feed.backAndArms"); },
  get caption() { return t("squad:feed.shortLunchSessionSolidFocus"); }, get alt() { return t("squad:feed.illustratedDumbbells"); },
  visibility: 'friends', durationMin: 44, volumeKg: 6850, prs: [],
  likers: ['fr-sam', 'fr-maya', 'fr-priya', 'like-a', 'like-b', 'like-c', 'like-d', 'like-e', 'like-f', 'like-g', 'like-h'],
  commentAuthorId: 'fr-maya', commentAuthorName: 'Maya', get commentText() { return t("squad:feed.consistentWork"); },
  exercises: [
   { exerciseId: 'cable-seated-row', name: 'Seated cable row', isLower: false, sets: [{ weightKg: 60, reps: 10, rpe: 8, done: true }, { weightKg: 60, reps: 10, rpe: 8, done: true }] },
   { exerciseId: 'db-bicep-curl', name: 'Alternating dumbbell curl', isLower: false, sets: [{ weightKg: 14, reps: 12, rpe: 8, done: true }, { weightKg: 14, reps: 12, rpe: 8, done: true }] },
  ],
 },
 {
  authorId: 'fr-sam', get authorName() { return t("squad:feed.samTaylor"); }, initials: 'ST', get title() { return t("squad:feed.sundayGroupRun"); },
  get caption() { return t("squad:feed.eightKilometresRoundThePark"); }, get alt() { return t("squad:feed.illustratedStudioTraining"); },
  visibility: 'groups', durationMin: 43, volumeKg: 0, distanceKm: 8.2, prs: [],
  likers: ['fr-jas', 'fr-maya', 'fr-priya', 'fr-callum', 'like-a', 'like-b', 'like-c', 'like-d', 'like-e', 'like-f', 'like-g', 'like-h', 'like-i', 'like-j', 'like-k', 'like-l', 'like-m'],
  commentAuthorId: 'fr-callum', commentAuthorName: 'Callum', get commentText() { return t("squad:feed.seeYouAtTheNext"); },
  exercises: [],
 },
 {
  authorId: 'fr-maya', get authorName() { return t("squad:feed.mayaLin"); }, initials: 'ML', get title() { return t("squad:feed.upperBodyPush"); },
  get caption() { return t("squad:feed.controlledTempoOnOverheadPress"); }, get alt() { return t("squad:feed.illustratedRecoveryKit"); },
  visibility: 'friends', durationMin: 48, volumeKg: 5940, prs: ['Seated dumbbell press 18 kg x 10'],
  likers: ['fr-priya', 'fr-sam', 'like-a', 'like-b', 'like-c', 'like-d', 'like-e', 'like-f'],
  commentAuthorId: 'fr-sam', commentAuthorName: 'Sam', get commentText() { return t("squad:feed.solidSession"); },
  exercises: [
   { exerciseId: 'seated-db-press', name: 'Seated dumbbell press', isLower: false, sets: [{ weightKg: 18, reps: 10, rpe: 8, done: true }, { weightKg: 18, reps: 10, rpe: 8, done: true }] },
   { exerciseId: 'lateral-raise', name: 'Lateral raise', isLower: false, sets: [{ weightKg: 8, reps: 12, rpe: 8, done: true }, { weightKg: 8, reps: 12, rpe: 8, done: true }] },
  ],
 },
 {
  authorId: 'fr-jas', get authorName() { return t("squad:feed.jasPatel"); }, initials: 'JP', get title() { return t("squad:feed.fullBodyFinisher"); },
  get caption() { return t("squad:feed.finishedTheWeekFeelingStrong"); }, get alt() { return t("squad:feed.illustratedKettlebell"); },
  visibility: 'friends', durationMin: 52, volumeKg: 9180, prs: ['Machine hack squat 90 kg x 10'],
  likers: ['fr-callum', 'fr-maya', 'fr-sam', 'like-a', 'like-b', 'like-c', 'like-d', 'like-e', 'like-f', 'like-g', 'like-h', 'like-i'],
  commentAuthorId: 'fr-priya', commentAuthorName: 'Priya', get commentText() { return t("squad:feed.niceWayToWrapThe"); },
  exercises: [
   { exerciseId: 'hack-squat', name: 'Machine hack squat', isLower: true, sets: [{ weightKg: 90, reps: 10, rpe: 8, done: true }, { weightKg: 90, reps: 10, rpe: 8, done: true }] },
   { exerciseId: 'cable-tricep-pushdown', name: 'Cable tricep pushdown', isLower: false, sets: [{ weightKg: 25, reps: 12, rpe: 8, done: true }, { weightKg: 25, reps: 12, rpe: 8, done: true }] },
  ],
 },
];

export function seedWorkoutPosts(art:string[]=FEED_ART,nowMs=Date.now()):WorkoutPost[]{
 return SEED_DEFS.map((d,i)=>{
  const cardio = d.distanceKm !== undefined && DEMO_CARDIO_WORKOUT.cardio
   ? { ...DEMO_CARDIO_WORKOUT.cardio, activity: d.title, distanceKm: d.distanceKm, durationSec: d.durationMin * 60, avgPaceSecPerKm: Math.round((d.durationMin * 60) / d.distanceKm) }
   : undefined;
  const photoSrc = art.length ? art[i % art.length] : undefined;
  return {
   id: `post-demo-${i}`,
   authorId: d.authorId,
   authorName: d.authorName,
   initials: d.initials,
   title: d.title,
   caption: d.caption,
   photos: photoSrc ? [{ src: photoSrc, checked: true, alt: d.alt }] : [],
   workout: {
    id: `feed-workout-${i}`,
    date: new Date(nowMs - (i * 5 + 1) * 3600000).toISOString().slice(0, 10),
    week: 3,
    programmeId: 'tailored-upper-lower',
    dayId: `feed-day-${i}`,
    title: d.title,
    durationMin: d.durationMin,
    volumeKg: d.volumeKg,
    prs: [...d.prs],
    exercises: d.exercises.map(e => ({ ...e, sets: e.sets.map(st => ({ ...st })) })),
    ...(cardio ? { cardio } : {}),
   },
   visibility: d.visibility,
   groupIds: ['crew-leg-day-legends', 'crew-sunday-run-club'],
   createdAt: new Date(nowMs - (i * 5 + 1) * 3600000).toISOString(),
   likes: [...d.likers],
   comments: [{ id: `comment-${i}`, authorId: d.commentAuthorId, authorName: d.commentAuthorName, text: d.commentText, createdAt: new Date(nowMs - i * 3600000).toISOString() }],
  };
 });
}
export type ImageCheckScores={safe:number;nudity:number;violence:number};
export function photoCheckDecision(scores:ImageCheckScores|null):{ok:boolean;reason:string}{
 if(!scores||Object.values(scores).some(n=>!Number.isFinite(n)||n<0||n>1))return {ok:false,reason:t("squad:feed.photoCheckUnavailableThisPhoto")};
 if(scores.nudity>=.12||scores.violence>=.12||scores.safe<.7)return {ok:false,reason:t("squad:feed.thisPhotoCouldNotPass")};
 return {ok:true,reason:t("squad:feed.photoChecked")};
}
export function togglePostLike(posts:WorkoutPost[],postId:string,userId='self'){return posts.map(p=>p.id===postId?{...p,likes:p.likes.includes(userId)?p.likes.filter(id=>id!==userId):[...p.likes,userId]}:p);}
