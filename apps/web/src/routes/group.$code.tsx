import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { FourSplash } from "@/components/fc/Brand";
import { PageHeader, F } from "@/components/fc/ui";
import { pageHead } from "@4core/core/head";
import { seedDemoGroups, groupFromInviteToken } from "@4core/core/social";
import { isUnder16, useDemo, useHydrated } from "@/lib/fc/store";
import "../designs/4core-styles.css";
import "@/components/fc/groups.css";
export const Route=createFileRoute("/group/$code")({head:pageHead("Group invitation","Join a 4Core group to chat, train together and earn XP."),component:GroupInvite});
function GroupInvite(){const {code}=Route.useParams();const s=useDemo();const ready=useHydrated();const nav=useNavigate();const clean=code.toLowerCase();const group=s.social.crews.find((g)=>g.inviteCode.toLowerCase()===clean)??seedDemoGroups().find((g)=>g.inviteCode.toLowerCase()===clean || clean==="jake" && g.id==="crew-leg-day-legends")??groupFromInviteToken(code);if(!ready)return <FourSplash/>;
const member=group ? s.social.crews.some((g)=>g.id===group.id && g.members.some((m)=>m.id==="self")) : false;
return <div className="fourcore-design" style={{minHeight:"100dvh",background:"var(--fc-bg)",color:"var(--fc-text)"}}><PageHeader title="Group invite"/><main className="fc-group-stack" style={{padding:20,maxWidth:480,margin:"auto"}}>{group?<><h2 style={F.title}>Join {group.name}?</h2><p>{group.description}</p><span className="fc-group-chip">{group.members.length} of 20</span>{group.members.length>=20 && <p>This group is full</p>}{!s.onboarded?<Button asChild className="fc-btn"><Link to="/onboarding" search={{invite:groupFromInviteToken(code)?code:group.inviteCode}}>Join 4Core</Link></Button>:isUnder16(s.dob)?<p>Groups unlock at 16. Nothing about you is shared.</p>:member?<Button asChild className="fc-btn"><Link to="/squad" onClick={()=>s.setTabState("/squad",{segment:"friends"})}>Open group</Link></Button>:<Button disabled={group.members.length>=20} className="fc-btn" onClick={()=>{const result=s.joinCrewByCode(code);if(result.ok){toast.success(`Joined ${result.name}`);s.setTabState("/squad",{segment:"friends"});void nav({to:"/squad"});}else toast.error(result.reason);}}>Accept invite</Button>}<Button asChild className="fc-btn-secondary"><Link to={s.onboarded?"/today":"/onboarding"}>Decline</Link></Button></>:<><h2>Invite not found</h2><p>Ask the group owner for a new link.</p><Button asChild className="fc-btn"><Link to="/onboarding">Join 4Core</Link></Button></>}</main></div>;}
