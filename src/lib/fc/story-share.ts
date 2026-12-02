import { LOGO } from './data';
import { deliverFile } from './download';
export type StoryCard = { firstName: string; title: string; value: string; detail: string; dateLabel: string };
export async function renderStoryCard(card: StoryCard, height: 1350 | 1920): Promise<HTMLCanvasElement> {
 await document.fonts.ready;
 const canvas=document.createElement('canvas');canvas.width=1080;canvas.height=height;
 const ctx=canvas.getContext('2d');if(!ctx)throw new Error('Could not make the image');
 const styles=getComputedStyle(document.documentElement);
 ctx.fillStyle=styles.getPropertyValue('--fc-story-bg').trim();ctx.beginPath();ctx.roundRect(0,0,1080,height,Number.parseFloat(styles.getPropertyValue('--fc-radius-card')));ctx.fill();
 ctx.fillStyle=styles.getPropertyValue('--fc-story-ink').trim();ctx.textAlign='center';
 const logo=new Image();logo.src=LOGO;await logo.decode();ctx.filter='brightness(0) invert(1)';ctx.drawImage(logo,360,90,360,360*logo.naturalHeight/logo.naturalWidth);ctx.filter='none';
 const text=(value:string,y:number,size:number,family='Geist')=>{ctx.font=`700 ${size}px ${family}`;while(ctx.measureText(value).width>900&&size>26)ctx.font=`700 ${--size}px ${family}`;ctx.fillText(value,540,y);};
 text(card.firstName,height*.28,60,'Saira');text(card.title,height*.37,60,'Saira');text(card.value,height*.56,150,'Saira');
 let line='',y=height*.68;ctx.font='500 38px Geist';for(const word of card.detail.split(' ')){const next=`${line} ${word}`.trim();if(ctx.measureText(next).width>860){ctx.fillText(line,540,y);y+=54;line=word;}else line=next;}ctx.fillText(line,540,y);
 text(card.dateLabel,height-160,32);text('Join 4Core · app.4corefuel.com',height-90,30);return canvas;
}
export async function shareStoryCard(card:StoryCard,height:1350|1920,text:string){
 const canvas=await renderStoryCard(card,height);const blob=await new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,'image/png'));if(!blob)throw new Error('Could not make the image');
 const file=new File([blob],'4core-story.png',{type:'image/png'}),url=`${window.location.origin}/invite/${encodeURIComponent(card.firstName.toLowerCase())}`;
 if(navigator.canShare?.({files:[file]}))await navigator.share({files:[file],text:`${text}. ${url}`});else await deliverFile(blob,file.name);
}
