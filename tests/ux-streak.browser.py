import asyncio
from playwright.async_api import async_playwright
async def main():
 async with async_playwright() as p:
  b=await p.chromium.launch(headless=True)
  for width,height in [(375,667),(390,844)]:
   for theme in ['light','dark']:
    page=await b.new_page(viewport={'width':width,'height':height},color_scheme=theme)
    await page.goto('http://localhost:8080/onboarding',wait_until='domcontentloaded')
    await page.get_by_role('button',name='Skip to demo',exact=True).click()
    await page.get_by_role('button',name='Done',exact=True).click()
    await page.goto('http://localhost:8080/streak',wait_until='domcontentloaded');await page.get_by_role('button',name='Buy 1 freeze (200 XP)',exact=True).click()
    await page.screenshot(path=f'/tmp/browser/ux/streak-{width}-{theme}.png',animations='disabled')
    await page.goto('http://localhost:8080/profile?view=demo',wait_until='domcontentloaded');await page.get_by_role('button',name='Reach 30-day streak',exact=True).click()
    await page.get_by_role('dialog',name='Streak milestone').wait_for();await page.screenshot(path=f'/tmp/browser/ux/milestone-{width}-{theme}.png',animations='disabled')
    await page.get_by_role('button',name='Done',exact=True).click();print(width,theme,'streak and milestone passed',flush=True)
    await page.close()
  await b.close()
asyncio.run(main())
