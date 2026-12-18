import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
const browser = await chromium.launch({ channel: 'chrome' })
try {
  for (const mini of [true, false]) {
    const page = await browser.newPage({
      viewport: { width: 360, height: 704 },
      locale: 'zh-CN',
    })
    page.setDefaultTimeout(4000)
    const e = []
    page.on('pageerror', (x) => e.push(x.message))
    await page.addInitScript(() => {
      window.Telegram = {
        WebApp: {
          ready: () => {},
          expand: () => {},
          openTelegramLink: (link) => (window.shared = link),
        },
      }
      window.open = (link) => (window.shared = link)
      Object.defineProperty(navigator, 'clipboard', {
        value: { writeText: async (x) => (window.copied = x) },
      })
    })
    const folder = mini ? 'dist-mini' : 'dist'
    await page.route('**/*', async (r) => {
      const u = new URL(r.request().url()),
        p = u.pathname
      if (u.host !== 'preview.test')
        return r.fulfill({ body: '', contentType: 'text/javascript' })
      if (!p.startsWith('/api/'))
        return r.fulfill({ path: folder + (p === '/' ? '/index.html' : p) })
      if (p.endsWith('start'))
        return r.fulfill({
          json: {
            id: 'demo',
            done: true,
            score: 751,
            ticks: 1938,
            kos: 1,
            level: 3,
            valid: true,
          },
        })
      const board = Number(u.searchParams.get('board') || 0)
      return r.fulfill({
        json: {
          board,
          rows: [
            { name: 'Orion', score: board === 6 ? 3 : 801 },
            { name: '阿澄', score: board === 6 ? 2 : 650 },
          ],
          me: {
            name: '阿澄',
            days: [],
            friends: [],
            count: 2,
            ranks: [2],
            boardScore: board === 6 ? 2 : 650,
            rank: 2,
            ref: 'deadbeef1234',
            slots: 1,
            points: 650,
            best: 751,
            level: 3,
          },
          p: { week: 0, live: !mini, official: !mini, day: 0 },
          config: mini ? null : { pool: '1000000' },
          receipt: u.searchParams.has('receipt')
            ? {
                id: 'demo',
                stage: 600,
                activity: 50,
                points: 650,
                total: 650,
                weekRank: 2,
                ...(mini
                  ? {}
                  : { delta: '447.108021', estimate: '1147.108021' }),
              }
            : null,
        },
      })
    })
    await page.goto('https://preview.test/')
    const shot = async (k) =>
      page.screenshot({
        path: 'reports/' + (mini ? 'tg' : 'web') + '-' + k + '.png',
      })
    await page.getByText('开始挑战', { exact: true }).click()
    await page.locator('.result .earn').waitFor()
    const content = await page.locator('.result').innerText()
    assert(content.includes('+650'))
    assert.equal(content.includes('AXON'), !mini)
    await page.waitForTimeout(810)
    await shot('result')
    await page.locator('.roundActions button').last().click()
    await page
      .locator('.leaderboard-switch button.selected')
      .getByText('积分榜')
      .or(
        page.locator('.leaderboard-switch button.selected', {
          hasText: '积分榜',
        }),
      )
      .first()
      .waitFor()
    await page.getByText('邀请榜', { exact: true }).click()
    await page.locator('.rankSelf b', { hasText: '2 人' }).waitFor()
    await page.waitForTimeout(220)
    assert.equal(
      await page
        .locator('.leaderboard-switch .selected')
        .evaluate((b) => getComputedStyle(b).backgroundColor),
      'rgb(212, 252, 107)',
    )
    await shot('invites')
    await page.locator('nav button').nth(3).click()
    await page.locator('.qr').waitFor()
    await page.getByText('复制邀请').click()
    await page.locator('.invite').getByText('Telegram').click()
    const [copy, share] = await page.evaluate(() => [
      window.copied,
      window.shared,
    ])
    const sp = new URL(share).searchParams
    assert(
      copy.includes('751') &&
        copy.includes(sp.get('text')) &&
        copy.endsWith(sp.get('url')),
    )
    assert(
      sp
        .get('url')
        .endsWith(mini ? '/play?startapp=deadbeef1234' : '/?ref=deadbeef1234'),
    )
    assert.equal(copy.includes('AXON'), !mini)
    await page.waitForTimeout(3700)
    await shot('invite')
    assert.deepEqual(e, [])
    console.log(
      folder,
      'mobile result, points and invite boards, copy and Telegram share OK',
    )
    await page.close()
  }
} finally {
  await browser.close()
}
