import { FOUR_PATH } from "@/components/fc/Brand";
import type { GroupLeaderAward } from "@4core/core/game";
export function leaderShareText(award: GroupLeaderAward): string { return `${award.name} won the Group leader badge on 4Core`; }
export function leaderShareId(award: GroupLeaderAward): string {
  return JSON.stringify({ name: award.name, group: award.groupName, start: award.start, end: award.end, xp: award.xp, invite: award.inviteCode });
}
export function publicLeaderAward(id: string): GroupLeaderAward | null {
  try {
    const data = JSON.parse(id) as Record<string, unknown>;
    if (typeof data["name"] !== "string" || typeof data["group"] !== "string" || typeof data["start"] !== "number" || typeof data["end"] !== "number" || typeof data["xp"] !== "number" || !Number.isFinite(data["start"]) || !Number.isFinite(data["end"]) || data["end"] <= data["start"] || data["xp"] <= 0 || !Number.isFinite(data["xp"]) || Math.abs(data["start"]) > 8.64e15 || Math.abs(data["end"]) > 8.64e15) return null;
    return { id, groupId: "shared", name: data["name"].slice(0,40), groupName: data["group"].slice(0,40), start: data["start"], end: data["end"], xp: Math.round(data["xp"]), inviteCode: typeof data["invite"] === "string" ? data["invite"].slice(0,80) : "jake", memberId: "shared", seen: true };
  } catch { return null; }
}
export function renderLeaderImage(award: GroupLeaderAward, height: 1920 | 1350): HTMLCanvasElement {
  const canvas = document.createElement("canvas");canvas.width=1080;canvas.height=height;
  const ctx=canvas.getContext("2d"); if(!ctx) return canvas;
  const tokens=getComputedStyle(document.documentElement);
  const token=(name:string) => tokens.getPropertyValue(name).trim();
  ctx.fillStyle=token("--fc-badge-bg");ctx.fillRect(0,0,1080,height);
  const centre=height*.34;
  ctx.fillStyle=token("--fc-accent");ctx.beginPath();for(let i=0;i<6;i++){const angle=(-90+i*60)*Math.PI/180;const x=540+190*Math.cos(angle),y=centre+190*Math.sin(angle);if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);}ctx.closePath();ctx.fill();
  ctx.strokeStyle=token("--fc-badge-ink");ctx.lineWidth=10;ctx.lineJoin="round";ctx.beginPath();ctx.moveTo(435,centre-35);ctx.lineTo(490,centre+5);ctx.lineTo(540,centre-75);ctx.lineTo(590,centre+5);ctx.lineTo(645,centre-35);ctx.lineTo(615,centre+85);ctx.lineTo(465,centre+85);ctx.closePath();ctx.stroke();
  ctx.beginPath();ctx.moveTo(465,centre+110);ctx.lineTo(615,centre+110);ctx.stroke();
  ctx.fillStyle=token("--fc-badge-ink");ctx.textAlign="center";ctx.font='700 64px Saira';
  const wrap=(text:string,y:number,maxWidth:number,lineHeight:number) => {let line="";for(const word of text.split(" ")){const next=line ? `${line} ${word}`:word;if(ctx.measureText(next).width>maxWidth && line){ctx.fillText(line,540,y);y+=lineHeight;line=word;}else line=next;}ctx.fillText(line,540,y);return y+lineHeight;};
  let y=wrap(leaderShareText(award),centre+280,900,82);
  ctx.font='500 42px Geist';y=wrap(award.groupName,y+22,880,60);ctx.font='700 78px Saira';ctx.fillText(`${award.xp} XP`,540,y+76);
  ctx.font='400 30px Geist';const fmt=(at:number)=>new Intl.DateTimeFormat("en-GB",{timeZone:"Europe/London",day:"numeric",month:"short",year:"numeric"}).format(at);ctx.fillText(`${fmt(award.start)} to ${fmt(award.end)}`,540,y+144);
  ctx.save();ctx.translate(480,height-170);ctx.scale(.14,.14);ctx.fill(new Path2D(FOUR_PATH));ctx.restore();return canvas;
}
