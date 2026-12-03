import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Sheet, F, card } from "./ui";

import { groupLeaderStandings, groupLeaderWindow, nextLeaderLabel } from "@4core/core/game";
import { crewActiveCount, crewStreakQualified, groupInviteToken, type Crew } from "@4core/core/social";
import { groupChatId, useDemo } from "@/lib/fc/store";
import "./groups.css";

export function GroupsPanel() {
  const s = useDemo();
  const groups = s.social.crews.filter((g) => g.members.some((m) => m.id === "self"));
  const [selected,setSelected] = useState<string>(groups[0]?.id ?? "");
  const group = groups.find((g) => g.id === selected) ?? groups[0];
  const [creating,setCreating] = useState(false);
  const [name,setName] = useState("");
  const [description,setDescription] = useState("");
  const [colour,setColour] = useState<"purple" | "black" | "grey">("purple");
  const [code,setCode] = useState("");
  const [invite,setInvite] = useState<Crew | null>(null);
  const submitInvite = () => {
    const last = code.trim().replace(/\/$/,"").split("/").at(-1) ?? "";
    let clean = last; try { clean = decodeURIComponent(last); } catch { toast.error("Invalid invite link"); return; }
    const existing = s.social.crews.find((g) => g.inviteCode.toLowerCase() === clean.toLowerCase());
    if (existing) setInvite(existing); else { window.location.assign(`/group/${encodeURIComponent(clean)}`); }
  };
  return <div className="fc-group-stack"><section style={card}><h3 style={{...F.title,fontSize:22,margin:0}}>Your groups</h3><p style={{...F.sub,margin:0}}>Up to 20 members. Train together and earn XP.</p><div className="fc-grouped-list" aria-label="Your groups">{groups.map((g) => <Button key={g.id} variant="ghost" className="fc-group-row" aria-pressed={g.id === group?.id} onClick={() => setSelected(g.id)}><span className={`fc-group-colour-${g.iconColour ?? "purple"}`}>{g.name}</span><span style={F.sub}>{g.members.length} of 20 <span aria-hidden>›</span></span></Button>)}</div><Button className="fc-btn" onClick={() => setCreating(true)}>Create group</Button><label className="fc-group-stack">Invite link or code<input className="fc-group-input" value={code} onChange={(e) => setCode(e.target.value)} placeholder="Friend code, e.g. sam" /></label><Button className="fc-btn-secondary" disabled={!code.trim()} onClick={submitInvite}>View invite</Button></section>
    {group && <GroupDetail group={group}/>}
    <Sheet open={creating} onClose={() => setCreating(false)} title="Create group"><form className="fc-group-stack" onSubmit={(e) => {e.preventDefault();const id=s.createUserGroup(name,description,colour);if(id){setSelected(id);setCreating(false);setName("");setDescription("");toast.success("Group created");}}}><label>Name<input required maxLength={40} className="fc-group-input" value={name} onChange={(e) => setName(e.target.value)}/></label><label>Short description<textarea maxLength={120} className="fc-group-input" value={description} onChange={(e) => setDescription(e.target.value)}/></label><fieldset><legend>Icon colour</legend><div className="fc-group-actions">{(["purple","black","grey"] as const).map((c) => <Button key={c} type="button" variant="ghost" className={`fc-group-row fc-group-colour-${c}`} aria-pressed={c === colour} onClick={() => setColour(c)}><span aria-hidden>●</span>{c.charAt(0).toUpperCase()+c.slice(1)}</Button>)}</div></fieldset><Button type="submit" className="fc-btn" disabled={!name.trim()}>Create group</Button></form></Sheet>
    <Sheet open={!!invite} onClose={() => setInvite(null)} title="Group invite">{invite && <div className="fc-group-stack"><h3 style={F.title}>Join {invite.name}?</h3><p>{invite.members.length} of 20</p>{invite.members.length >= 20 ? <p>This group is full</p> : <Button className="fc-btn" onClick={() => {const result=s.joinCrewByCode(invite.inviteCode);result.ok ? toast.success(`Joined ${result.name}`):toast.error(result.reason);setInvite(null);}}>Accept invite</Button>}<Button className="fc-btn-secondary" onClick={() => setInvite(null)}>Decline</Button></div>}</Sheet>
  </div>;
}
function GroupDetail({group}:{group:Crew}) {
  const s=useDemo();const [sheet,setSheet]=useState<"leave"|"manage"|"invite"|null>(null);
  const [name,setName]=useState(group.name); const [description,setDescription]=useState(group.description ?? "");
  const [friendCode,setFriendCode]=useState("");
  const owner=group.ownerId === "self";
  const standings=groupLeaderStandings(group.members,group.xpEvents ?? [],groupLeaderWindow(Date.now()));
  const share=async () => {const url=`${window.location.origin}/group/${encodeURIComponent(groupInviteToken(group))}`;try{if(navigator.share)await navigator.share({title:`Join ${group.name} on 4Core`,url});else{await navigator.clipboard.writeText(url);toast.success("Group invite link copied");}}catch{toast.error("Could not share invite");}};
  const add=(id:string) => {const result=s.addGroupMember(group.id,id); result.ok ? toast.success("Invite accepted in demo") : toast.error(result.reason);};
  return <section style={card} className="fc-group-stack"><div><h3 style={{...F.title,fontSize:24,margin:0}}>{group.name}</h3><p style={F.sub}>{group.description}</p><span className="fc-group-chip">{group.members.length} of 20</span></div><p style={{...F.sub,margin:0}}>{crewStreakQualified(group) ? "Group streak secured today" : `${Math.max(0,Math.ceil(group.members.length/2)-crewActiveCount(group))} more needed today`} · {group.streakDays} days</p>
    <div className="fc-group-actions"><Button asChild className="fc-btn"><Link to="/chat/$chatId" params={{chatId:groupChatId(group.id)}}>Group chat</Link></Button><Button className="fc-btn-secondary" onClick={() => setSheet("invite")}>Invite members</Button>{owner && <Button className="fc-btn-secondary" onClick={() => {setName(group.name);setDescription(group.description ?? "");setSheet("manage");}}>Manage group</Button>}<Button className="fc-btn-secondary" onClick={() => setSheet("leave")}>Leave group</Button></div>
    <h4 style={{...F.title,fontSize:20,margin:0}}>Group leaderboard</h4><p style={{...F.sub,margin:0}}>Live XP this window</p><p style={{...F.sub,margin:0}}>{nextLeaderLabel(Date.now())}</p><div className="fc-grouped-list" aria-label="Group leaderboard">{standings.map((rank,i) => {const member=group.members.find((m) => m.id === rank.memberId);return <div key={rank.memberId} className="fc-leaderboard-row"><span>{i+1}</span><span className="fc-rank-avatar">{member?.name.split(" ").map((n) => n[0]).join("").slice(0,2)}</span><div className="fc-rank-name">{member?.name}{group.leader?.memberId === member?.id && <div style={{fontSize:13}}>Group leader</div>}</div><span className="fc-rank-xp">{rank.xp} XP</span></div>;})}</div>
    <Sheet open={sheet === "leave"} onClose={() => setSheet(null)} title="Leave group?"><div className="fc-group-stack"><p>{group.members.length === 1 ? "You are the last member. This group will be deleted." : owner ? "Ownership will pass to the longest-standing member." : "You will leave the group and its chat."}</p><Button className="fc-btn" onClick={() => {s.leaveUserGroup(group.id);setSheet(null);toast.success("You left the group");}}>Leave group</Button><Button className="fc-btn-secondary" onClick={() => setSheet(null)}>Stay</Button></div></Sheet>
    <Sheet open={sheet === "manage"} onClose={() => setSheet(null)} title="Manage group"><div className="fc-group-stack"><label>Name<input className="fc-group-input" maxLength={40} value={name} onChange={(e) => setName(e.target.value)}/></label><label>Short description<textarea className="fc-group-input" maxLength={120} value={description} onChange={(e) => setDescription(e.target.value)}/></label><Button className="fc-btn" disabled={!name.trim()} onClick={() => {s.updateUserGroup(group.id,name,description);setSheet(null);}}>Save changes</Button><Button className="fc-btn-secondary" onClick={() => void share()}>Share invite link</Button><h4>Members</h4>{group.members.filter((m) => m.id !== "self").map((m) => <div key={m.id} className="fc-group-row"><span>{m.name}</span><Button variant="ghost" onClick={() => {s.removeGroupMember(group.id,m.id);toast.success("Member removed");}}>Remove</Button></div>)}</div></Sheet>
    <Sheet open={sheet === "invite"} onClose={() => setSheet(null)} title="Invite members"><div className="fc-group-stack">{group.members.length >=20 ? <p>This group is full</p> : <><Button className="fc-btn" onClick={() => void share()}>Share invite link</Button><label>Friend code<input className="fc-group-input" value={friendCode} placeholder="e.g. @priyashah" onChange={(e) => setFriendCode(e.target.value)}/></label><Button className="fc-btn-secondary" onClick={() => {const person=s.social.friends.find((f) => f.handle.toLowerCase() === friendCode.toLowerCase() || f.id === friendCode);if(person)add(person.id);else toast.error("Friend not found");}}>Invite by friend code</Button><p style={F.sub}>Demo friends accept straight away.</p>{s.social.friends.filter((f) => !s.social.blockedIds.includes(f.id) && !group.members.some((m) => m.id===f.id)).map((f) => <Button key={f.id} className="fc-group-row" variant="ghost" onClick={() => add(f.id)}><span>{f.name}</span><span>Invite</span></Button>)}</>}</div></Sheet>
  </section>;
}
