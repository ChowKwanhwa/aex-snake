import { readFileSync } from 'node:fs'
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const local = JSON.parse(readFileSync('.env.operator'))
const browser = await chromium.launch({ channel: 'chrome' })
try {
  for (const mini of [false, true]) {
    const base = JSON.parse(
      readFileSync(mini ? 'mini.jsonc' : 'wrangler.jsonc'),
    ).vars.ORIGIN
    const check = async (path, headers = {}, body = {}) =>
      fetch(base + '/api/' + path, {
        method: 'POST',
        headers: { 'content-type': 'application/json', ...headers },
        body: JSON.stringify(body),
      })
    if (mini) {
      assert.equal((await check('bot')).status, 403)
      assert.equal(
        (await check('bot', { 'X-Telegram-Bot-Api-Secret-Token': local.hook }))
          .status,
        200,
      )
    } else {
      assert.equal((await check('admin/status')).status, 403)
      assert.equal(
        (
          await check('admin/status', {
            Authorization: 'Bearer ' + local.operator,
          })
        ).status,
        200,
      )
      assert.equal(
        (await check('auth/challenge', {}, { address: '0x' + '1'.repeat(40) }))
          .status,
        403,
      )
    }
    const data = await (await fetch(base + '/api/season')).json()
    console.log(base, data.p.id, 'live', data.p.live, 'key', !!data.key)
    const page = await browser.newPage({
      locale: 'zh-CN',
      viewport: { width: 390, height: 844 },
    })
    const errors = []
    page.on('pageerror', (e) => errors.push(e.name))
    page.on('console', (m) => {
      if (m.type() === 'error') console.log('Console', m.text().slice(0, 140))
    })
    await page.goto(base, { waitUntil: 'domcontentloaded' })
    await page.locator('h1').waitFor({ timeout: 10000 })
    await page.waitForTimeout(1400)
    if (mini)
      assert.equal(await page.evaluate(() => !!window.Telegram?.WebApp), true)
    assert.equal(await page.locator('nav button').count(), mini ? 5 : 6)
    await page.screenshot({
      path: 'reports/' + (mini ? 'telegram' : 'web') + '-live.png',
      fullPage: true,
    })
    await page.locator('.lead .primary').click({ timeout: 3000 })
    await page.waitForTimeout(600)
    await page.locator('.hud button').click({ timeout: 3000 })
    await page.locator('.result').waitFor({ timeout: 3000 })
    const recap=await page.locator('.earn').innerText()
    assert(recap.includes('+0'))
    assert.equal(recap.includes('AXON'),!mini)
    await page.locator('.roundActions button').last().click()
    await page.locator('.leaderboard-switch button.selected',{hasText:'积分榜'}).waitFor({timeout:7000})
    await page.getByText('邀请榜',{exact:true}).click()
    await page.locator('.leaderboard-switch button.selected',{hasText:'邀请榜'}).waitFor({timeout:7000})
    assert.deepEqual(errors, [])
    console.log('verified')
    await page.close()
  }
} finally {
  await browser.close()
}
