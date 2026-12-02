import asyncio
from playwright.async_api import async_playwright
async def state(page):return await page.evaluate("()=>{const s=JSON.parse(localStorage.getItem('4core-demo')).state;return {water:s.waterMl[new Date().toLocaleDateString('en-CA')]||0,logs:s.log.length}}")
async def main():
 async with async_playwright() as p:
  b=await p.chromium.launch(headless=True)
  for width,height in [(375,667),(390,844)]:
   for theme in ['light','dark']:
    page=await b.new_page(viewport={'width':width,'height':height},color_scheme=theme)
    await page.goto('http://localhost:8080/onboarding',wait_until='domcontentloaded');await page.get_by_role('button',name='Skip to demo',exact=True).click();await page.get_by_role('button',name='Done',exact=True).click()
    before=await state(page)
    await page.get_by_role('button',name='Log',exact=True).click();await page.get_by_role('textbox',name='Search everything',exact=True).fill('water');await page.get_by_role('button',name='Log a glass of water',exact=False).click();await page.get_by_role('button',name='Undo',exact=True).last.click();assert (await state(page))['water']==before['water']
    await page.goto('http://localhost:8080/today',wait_until='domcontentloaded');await page.get_by_role('button',name='Log',exact=True).click();await page.get_by_role('textbox',name='Search everything',exact=True).fill('bench');await page.screenshot(path=f'/tmp/browser/ux/search-{width}-{theme}.png',animations='disabled');await page.get_by_role('button',name='Close',exact=True).click()
    await page.goto('http://localhost:8080/profile?view=goals',wait_until='domcontentloaded');await page.get_by_role('button',name='Edit goals',exact=True).click();weight=page.locator('input[placeholder="e.g. 72"]');await weight.fill('29');await page.get_by_text('Enter a weight between 30 and 250 kg',exact=True).wait_for();await weight.fill('72');assert await page.get_by_text('Enter a weight between 30 and 250 kg',exact=True).count()==0
    await page.screenshot(path=f'/tmp/browser/ux/form-{width}-{theme}.png',animations='disabled');print(width,theme,'search undo and inline validation passed',flush=True);await page.close()
  await b.close()
asyncio.run(main())
