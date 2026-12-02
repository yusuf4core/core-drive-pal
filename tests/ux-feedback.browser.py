import asyncio
from playwright.async_api import async_playwright
async def main():
 async with async_playwright() as p:
  b=await p.chromium.launch(headless=True)
  for width,height in [(375,667),(390,844)]:
   for theme in ['light','dark']:
    page=await b.new_page(viewport={'width':width,'height':height},color_scheme=theme)
    await page.goto('http://localhost:8080/onboarding',wait_until='domcontentloaded');await page.get_by_role('button',name='Skip to demo',exact=True).click();await page.get_by_role('button',name='Done',exact=True).click()
    await page.goto('http://localhost:8080/workout/bul-upper-b',wait_until='domcontentloaded');await page.get_by_role('button',name='Complete set',exact=True).click();await page.get_by_role('button',name='Finish workout',exact=True).click()
    await page.get_by_role('heading',name='How did that feel?',exact=True).wait_for();await page.get_by_role('button',name='Too easy',exact=True).click();await page.get_by_text('Thanks. Your next session will reflect that.').wait_for()
    await page.screenshot(path=f'/tmp/browser/ux/feedback-{width}-{theme}.png',animations='disabled')
    await page.goto('http://localhost:8080/workout/bul-upper-b',wait_until='domcontentloaded');await page.get_by_role('button',name='Increase weight by 2.5 kg',exact=True).wait_for()
    await page.goto('http://localhost:8080/profile?view=admin',wait_until='domcontentloaded');await page.get_by_role('button',name='Day 7 check-in',exact=True).click();await page.get_by_role('button',name='8',exact=True).click();await page.locator('textarea').fill('Make water logging quicker');await page.get_by_role('button',name='Send feedback',exact=True).click();await page.get_by_text('Day 7 · 8 of 10',exact=True).wait_for()
    await page.screenshot(path=f'/tmp/browser/ux/admin-{width}-{theme}.png',animations='disabled');print(width,theme,'feedback and Admin readback passed',flush=True);await page.close()
  await b.close()
asyncio.run(main())
