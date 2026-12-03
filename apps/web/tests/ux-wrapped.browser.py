import asyncio,json
from pathlib import Path
from playwright.async_api import async_playwright
async def bounds(page):
 return await page.evaluate("()=>({overflow:document.documentElement.scrollWidth>innerWidth+1,card:[...document.querySelectorAll('.fc-wrapped-card>*')].some(el=>{const p=el.parentElement.getBoundingClientRect(),r=el.getBoundingClientRect();return r.left<p.left||r.right>p.right||r.top<p.top||r.bottom>p.bottom;})})")
async def main():
 async with async_playwright() as p:
  b=await p.chromium.launch(headless=True);errors=[]
  for width,height in [(375,667),(390,844)]:
   for theme in ['light','dark']:
    page=await b.new_page(viewport={'width':width,'height':height},color_scheme=theme);page.on('pageerror',lambda e:errors.append(str(e)))
    await page.goto('http://localhost:8080/onboarding',wait_until='domcontentloaded');await page.get_by_role('button',name='Skip to demo',exact=True).click();await page.get_by_role('button',name='Done',exact=True).click()
    await page.goto('http://localhost:8080/wrapped',wait_until='domcontentloaded');await page.get_by_role('heading',name='Your sessions',exact=True).wait_for()
    for ratio in ['Story 9:16','Post 4:5']:
     await page.get_by_role('button',name=ratio,exact=True).click()
     for i in range(8):
      await page.get_by_role('button',name=f'Show card {i+1}',exact=True).click();assert not (await bounds(page))['overflow'];assert not (await bounds(page))['card'];await page.screenshot(path=f'/tmp/browser/ux/wrapped-{width}-{theme}-{ratio[:4]}-{i}.png',animations='disabled')
    await page.goto('http://localhost:8080/library',wait_until='domcontentloaded');await page.get_by_role('button',name='No equipment',exact=False).click();await page.get_by_role('button',name='Start session',exact=True).click();await page.get_by_role('button',name='Complete set',exact=True).wait_for();await page.screenshot(path=f'/tmp/browser/ux/discovery-workout-{width}-{theme}.png',animations='disabled')
    await page.goto('http://localhost:8080/intake',wait_until='domcontentloaded');await page.get_by_role('tab',name='Meals',exact=True).click();await page.get_by_role('button',name='High-protein snacks',exact=False).click();await page.get_by_role('dialog',name='High-protein snacks',exact=True).wait_for();assert not (await bounds(page))['overflow'];await page.screenshot(path=f'/tmp/browser/ux/food-collection-{width}-{theme}.png',animations='disabled')
    print(width,theme,'all Wrapped cards and discovery flows passed',flush=True);await page.close()
  assert not errors,errors
  await b.close()
asyncio.run(main())
