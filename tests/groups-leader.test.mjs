import { expect, test } from "bun:test";
import { groupLeaderWindow, previousLeaderWindow, pickGroupLeader, groupLeaderStandings, recordGroupLeaderBadge, badgeCount, freshUserGameState, nextLeaderLabel } from "../src/lib/fc/game";
import { seedDemoGroups, createGroup, joinGroup, leaveGroup } from "../src/lib/fc/social";
import { useDemo, initialData } from "../src/lib/fc/store";
const at=(value)=>Date.parse(value);
const anchor=at("2026-12-02T09:00:00Z");
const window={start:anchor,end:at("2026-12-04T09:00:00Z")};
const owner={id:"self",name:"Jake",initials:"JM",weeklyXp:0,activeToday:true};
const award={...window,id:"win-1",groupId:"leg",groupName:"Leg Day Legends",memberId:"self",name:"Jake",xp:420,seen:false,inviteCode:"jake"};
test("UK leader anchor switches exactly at 09:00 Wednesday 2 December and ends Friday",()=>{
  expect(groupLeaderWindow(anchor-1).end).toBe(anchor);
  expect(groupLeaderWindow(anchor)).toEqual(window);
  expect(groupLeaderWindow(window.end).start).toBe(window.end);
  expect(nextLeaderLabel(anchor)).toBe("Next leader picked at 09:00 Friday");
});
test("spring GMT to BST boundaries stay at 09:00 UK on alternate days",()=>{
  const march=groupLeaderWindow(at("2026-03-28T10:00:00Z"));
  expect(march.start).toBe(at("2026-03-27T09:00:00Z"));
  expect(march.end).toBe(at("2026-03-29T08:00:00Z"));
  expect(march.end-march.start).toBe(47*3600000);
  expect(groupLeaderWindow(march.end-1).end).toBe(march.end);
  expect(groupLeaderWindow(march.end).start).toBe(march.end);
});
test("autumn BST to GMT boundaries stay at 09:00 UK on alternate days",()=>{
  const oct=groupLeaderWindow(at("2026-10-24T10:00:00Z"));
  expect(oct.start).toBe(at("2026-10-23T08:00:00Z"));
  expect(oct.end).toBe(at("2026-10-25T09:00:00Z"));
  expect(oct.end-oct.start).toBe(49*3600000);
  expect(previousLeaderWindow(oct.end+1)).toEqual(oct);
});
test("ties go to the member who first reached the final winning XP",()=>{
 const members=[{id:"a"},{id:"b"}];const events=[{memberId:"a",xp:100,at:anchor+2},{memberId:"b",xp:50,at:anchor+1},{memberId:"b",xp:50,at:anchor+3}];
 expect(pickGroupLeader(members,events,window)?.memberId).toBe("a");
});
test("zero XP produces no group leader",()=>{expect(pickGroupLeader([{id:"a"}],[],window)).toBeNull();expect(pickGroupLeader([{id:"a"}],[{memberId:"a",xp:0,at:anchor+1}],window)).toBeNull();});
test("mid-window join counts only XP at or after joining and excludes end boundary",()=>{
 const events=[{memberId:"a",xp:500,at:anchor+1},{memberId:"a",xp:20,at:anchor+2},{memberId:"a",xp:40,at:window.end}];
 expect(groupLeaderStandings([{id:"a",joinedAt:anchor+2}],events,window)[0]?.xp).toBe(20);
});
test("repeat wins increment badge count and each award adds exactly 25 XP once",()=>{
 let game=freshUserGameState(anchor);const start=game.xp;
 game=recordGroupLeaderBadge(game,award,window.end);
 expect(badgeCount(game,"group-leader")).toBe(1);expect(game.xp).toBe(start+25);
 game=recordGroupLeaderBadge(game,award,window.end);expect(game.xp).toBe(start+25);
 game=recordGroupLeaderBadge(game,{...award,id:"win-2"},window.end);expect(badgeCount(game,"group-leader")).toBe(2);expect(game.xp).toBe(start+50);
});
test("group cap accepts member 20 and rejects member 21",()=>{
 let group=createGroup({id:"g",name:"Test",description:"",iconColour:"purple"},owner,anchor);
 for(let i=1;i<20;i++){const result=joinGroup(group,{...owner,id:`m-${i}`},anchor+i);expect(result.ok).toBe(true);group=result.group;}
 expect(group.members.length).toBe(20);const denied=joinGroup(group,{...owner,id:"extra"},anchor+50);expect(denied.ok).toBe(false);expect(denied.group.members.length).toBe(20);
});
test("owner leaving transfers ownership to longest-standing remaining member",()=>{
 let group=createGroup({id:"g",name:"Test",description:"",iconColour:"purple"},owner,anchor);
 group=joinGroup(group,{...owner,id:"newer"},anchor+20).group;group=joinGroup(group,{...owner,id:"oldest"},anchor+10).group;
 const next=leaveGroup(group,"self");expect(next?.ownerId).toBe("oldest");expect(next?.members.some((m)=>m.id==="self")).toBe(false);
});
test("last member leaving deletes the group",()=>{const group=createGroup({id:"g",name:"Test",description:"",iconColour:"purple"},owner,anchor);expect(leaveGroup(group,"self")).toBeNull();});
test("demo has 8 and 5 members and Jake's fifth badge is unseen",()=>{const groups=seedDemoGroups(anchor);expect(groups.map((g)=>g.members.length)).toEqual([8,5]);const state=initialData();expect(badgeCount(state.game,"group-leader")).toBe(5);expect(state.game.leaderBadges?.filter((b)=>!b.seen).length).toBe(1);expect(state.social.crews[0]?.leader?.name).toBe("Jake");});
test("local group management creates chat, synchronises rename and removes departed chat",()=>{
 useDemo.getState().skipToDemo();const id=useDemo.getState().createUserGroup("Test group","Hello","purple");expect(id).toBeTruthy();
 useDemo.getState().updateUserGroup(id,"Renamed","Updated");expect(useDemo.getState().chats.find((t)=>t.id===`chat-${id}`)?.title).toBe("Renamed");
 useDemo.getState().leaveUserGroup(id);expect(useDemo.getState().social.crews.some((g)=>g.id===id)).toBe(false);expect(useDemo.getState().chats.some((t)=>t.id===`chat-${id}`)).toBe(false);
});

test("custom group invite snapshots join without losing member names or capacity",async()=>{
 const {groupInviteToken,groupFromInviteToken}=await import("../src/lib/fc/social");
 const group=createGroup({id:"custom",name:"Sunday's team",description:"Local demo",iconColour:"grey"},owner,anchor);
 const token=groupInviteToken(group);const snapshot=groupFromInviteToken(token);
 expect(snapshot?.name).toBe("Sunday's team");expect(snapshot?.members[0]?.id).toBe("fr-jake");
 useDemo.getState().deleteAllData();useDemo.getState().set({dob:{d:"01",m:"01",y:"2000"}});
 expect(useDemo.getState().joinCrewByCode(token).ok).toBe(true);
 expect(useDemo.getState().social.crews.find((g)=>g.id==="custom")?.members.length).toBe(2);
 expect(useDemo.getState().joinCrewByCode(token).ok).toBe(false);
});
test("leader settlement awards once, preserves count on replay and never changes scan points",()=>{
 useDemo.getState().skipToDemo();const state=useDemo.getState();const now=Date.now();const previous=previousLeaderWindow(now);const groups=seedDemoGroups(now);
 const group=groups[0];if(!group)throw new Error("Missing group");
 const before=state.game.xp;const points=state.points;
 useDemo.getState().set({game:{...state.game,leaderBadges:[],xpLedger:[]},social:{...state.social,crews:[{...group,lastLeaderEnd:previous.start,xpEvents:[{memberId:"self",xp:80,at:previous.start+1000}]}]}});
 useDemo.getState().settleGroupLeaders();expect(useDemo.getState().game.xp).toBe(before+25);expect(useDemo.getState().points).toBe(points);
 expect(useDemo.getState().game.leaderBadges?.length).toBe(1);useDemo.getState().settleGroupLeaders();expect(useDemo.getState().game.xp).toBe(before+25);
 const earned=useDemo.getState().game.leaderBadges?.[0];if(!earned)throw new Error("Missing award");
 useDemo.getState().seeLeaderBadge(earned.id);useDemo.getState().replayLeaderBadge(earned.id);expect(useDemo.getState().game.leaderBadges?.length).toBe(1);expect(useDemo.getState().game.xp).toBe(before+25);
});
test("non-owners cannot rename or remove members and under-16s cannot create a group",()=>{
 useDemo.getState().skipToDemo();const state=useDemo.getState();const group=state.social.crews[1];if(!group)throw new Error("Missing run group");
 useDemo.getState().updateUserGroup(group.id,"Not allowed","");useDemo.getState().removeGroupMember(group.id,"fr-sam");
 expect(useDemo.getState().social.crews[1]?.name).toBe("Sunday Run Club");expect(useDemo.getState().social.crews[1]?.members.length).toBe(5);
 useDemo.getState().set({dob:{d:"01",m:"01",y:"2012"}});expect(useDemo.getState().createUserGroup("No","","purple")).toBeNull();
});
