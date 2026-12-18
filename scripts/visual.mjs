import { chromium, webkit } from 'playwright'
import { mkdirSync } from 'node:fs'
mkdirSync('reports', { recursive: true })
const base = process.argv[2] || 'http://127.0.0.1:8787'
const mini = base.includes('workers.dev')
for (const [engine, width, height] of [
  [chromium, 390, 844],
  [chromium, 1366, 820],
  [webkit, 375, 667],
]) {
  const b = await engine.launch({
    headless: true,
    ...(engine === chromium
      ? { channel: 'chrome' }
      : {
          executablePath:
            process.env.HOME +
            '/Library/Caches/ms-playwright/webkit-2388/pw_run.sh',
        }),
  })
  try {
    const page = await b.newPage({
      viewport: { width, height },
      locale: 'zh-CN',
      hasTouch: width < 500,
    })
    page.on('pageerror', (e) => console.error('page', e.message.slice(0, 200)))
    page.on('console', (m) => {
      if (m.type() === 'error') console.log(m.text().slice(0, 180))
    })
    if (!process.argv[2])
      await page.route('https://challenges.cloudflare.com/**', (r) => r.abort())
    await page.goto(base, { waitUntil: 'domcontentloaded' })
    await page.waitForTimeout(1150)
    console.log(width, (await page.locator('body').innerText()).slice(0, 150))
    await page.screenshot({
      path: 'reports/' + (mini ? 'mini' : 'web') + width + '.png',
      fullPage: true,
    })
    await page.locator('.lead .primary').click({ timeout: 4500 })
    await page.waitForTimeout(900)
    await page.screenshot({ path: 'reports/game' + width + '.png' })
    await page.locator('.hud button').click({ timeout: 3000 })
    await page.locator('.close').click({ timeout: 3000 })
    for (let i = 1; i < (mini ? 5 : 6); i++) {
      await page.locator('nav button').nth(i).click({ timeout: 3000 })
      await page.waitForTimeout(170)
      console.log(
        i,
        await page.evaluate(() => document.body.scrollWidth === innerWidth),
      )
      if (i === 1)
        await page.screenshot({
          path: 'reports/tasks' + width + '.png',
          fullPage: true,
        })
    }
  } finally {
    await b.close()
  }
}
