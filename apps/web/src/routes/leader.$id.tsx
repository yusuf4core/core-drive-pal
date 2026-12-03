import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { FourMark, FourSplash } from "@/components/fc/Brand";
import { LeaderHex, awardDates } from "@/components/fc/GroupLeaderBadge";
import { PageHeader } from "@/components/fc/ui";
import { pageHead } from "@4core/core/head";
import { useDemo, useHydrated, isUnder16 } from "@/lib/fc/store";
import { leaderShareId, leaderShareText, renderLeaderImage } from "@/lib/fc/group-share";
import { downloadBlob } from "@/lib/fc/download";
import "../designs/4core-styles.css";
export const Route=createFileRoute("/leader/$id")({head:pageHead("Share Group leader badge","Celebrate your group XP and share your Group leader badge on 4Core."),component:LeaderShare});
function LeaderShare(){
  const {id}=Route.useParams();const s=useDemo();const ready=useHydrated();const [height,setHeight]=useState<1920|1350>(1920);
  const award=s.game.leaderBadges?.find((b)=>b.id===id);
  if(!ready)return <FourSplash/>;
  if(!award || isUnder16(s.dob))return <div className="fourcore-design fc-page"><PageHeader title="Badge" backTo="/profile"/><p>Badge not available.</p></div>;
  const origin=typeof window==="undefined"?"https://app.4corefuel.com":window.location.origin;
  const link=`${origin}/badge/${encodeURIComponent(leaderShareId(award))}`;
  const text=`${leaderShareText(award)}. ${award.groupName}. ${link}`;
  const image=async(destination:string)=>{try{await document.fonts.ready;const canvas=renderLeaderImage(award,height);const blob=await new Promise<Blob|null>((resolve)=>canvas.toBlob(resolve,"image/png"));if(!blob){toast.error("Could not make share card");return;}const file=new File([blob],`4core-group-leader-${height}.png`,{type:"image/png"});if(navigator.canShare?.({files:[file]})){await navigator.share({files:[file],title:leaderShareText(award),text});}else{downloadBlob(blob,file.name);toast.success(destination==="Instagram Stories"?"Card saved for Instagram Stories":"Share card saved");}}catch(error){if((error as DOMException).name!=="AbortError")toast.error("Could not share card");}};
  const shareText=(destination:string)=>{const encoded=encodeURIComponent(text);window.open(destination==="WhatsApp"?`https://wa.me/?text=${encoded}`:destination==="X"?`https://twitter.com/intent/tweet?text=${encoded}`:`sms:?&body=${encoded}`,destination==="Messages"?"_self":"_blank","noopener,noreferrer");};
  return <div className="fourcore-design" style={{minHeight:"100dvh",background:"var(--fc-bg)",color:"var(--fc-text)"}}><PageHeader title="Share badge" backTo="/profile"/><main className="fc-group-stack" style={{maxWidth:480,margin:"auto",padding:16}}><div className="fc-leader-share-card" style={{aspectRatio:height===1920?"9/16":"4/5"}}><LeaderHex size={110}/><h2>{leaderShareText(award)}</h2><p>{award.groupName}</p><strong style={{fontSize:32}}>{award.xp} XP</strong><span style={{fontSize:14}}>{awardDates(award)}</span><FourMark size={30}/></div><div className="fc-group-actions" role="group" aria-label="Share size"><Button className="fc-btn-secondary" aria-pressed={height===1920} onClick={()=>setHeight(1920)}>Story 1080 × 1920</Button><Button className="fc-btn-secondary" aria-pressed={height===1350} onClick={()=>setHeight(1350)}>Post 1080 × 1350</Button></div><div className="fc-group-actions"><Button className="fc-btn" onClick={()=>void image("Instagram Stories")}>Instagram Stories</Button>{["WhatsApp","Messages","X"].map((destination)=><Button key={destination} className="fc-btn-secondary" onClick={()=>shareText(destination)}>{destination}</Button>)}<Button className="fc-btn-secondary" onClick={()=>void image("More")}>More</Button><Button className="fc-btn-secondary" onClick={()=>{void navigator.clipboard.writeText(link).then(()=>toast.success("Link copied")).catch(()=>toast.error("Could not copy link"));}}>Copy link</Button></div><Button asChild variant="link"><Link to="/badge/$id" params={{id:leaderShareId(award)}}>View public page</Link></Button></main></div>;
}
