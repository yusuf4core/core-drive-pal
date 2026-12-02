import asyncio
from playwright.async_api import async_playwright
async def main():
 async with async_playwright() as p:
  b=await p.chromium.launch();page=await b.new_page();await page.goto('http://localhost:8080/share/demo-jake-strength')
  result=await page.evaluate('''async()=>{ const {renderWorkoutShareImage,DEMO_STRENGTH_WORKOUT,DEMO_CARDIO_WORKOUT}=await import('/src/lib/fc/share.ts');const original=CanvasRenderingContext2D.prototype.fillText; const failures=[]; let count=0; CanvasRenderingContext2D.prototype.fillText=function(text,x,y,...rest){const m=this.measureText(text);const left=this.textAlign==='center'?x-m.width/2:x; if(left<0||left+m.width>1080||y-(m.actualBoundingBoxAscent||0)<0||y+(m.actualBoundingBoxDescent||0)>this.canvas.height)failures.push({text,x,y,height:this.canvas.height});count++;return original.call(this,text,x,y,...rest)};try{for(const workout of [DEMO_STRENGTH_WORKOUT,DEMO_CARDIO_WORKOUT])for(const height of [1350,1920])for(let cardIndex=0;cardIndex<4;cardIndex++)await renderWorkoutShareImage({workout,firstName:'Jake',cardIndex,background:'brand',streakDays:23,coresClosed:4,height});}finally{CanvasRenderingContext2D.prototype.fillText=original;}return {failures,count};}''')
  print(result);assert not result['failures'];assert result['count']>80
  await b.close()
asyncio.run(main())
