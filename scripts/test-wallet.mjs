import { chromium } from 'playwright'
import { privateKeyToAccount, generatePrivateKey } from 'viem/accounts'
import assert from 'node:assert/strict'
const b = await chromium.launch({ channel: 'chrome' })
try {
  const account = privateKeyToAccount(generatePrivateKey())
  const p = await b.newPage({
    viewport: { width: 390, height: 844 },
    locale: 'en-US',
  })
  p.on('pageerror', (e) => console.log('error', e.message.slice(0, 120)))
  await p.route('https://challenges.cloudflare.com/**', (r) => r.abort())
  await p.exposeFunction('wallet', async ({ method, params }) => {
    if (method === 'eth_requestAccounts') return [account.address]
    if (method === 'eth_chainId') return '0x38'
    if (method === 'personal_sign')
      return account.signMessage({ message: { raw: params[0] } })
    throw Error('unknown')
  })
  p.setDefaultTimeout(6000)
  await p.addInitScript(() => {
    window.ethereum = { request: (x) => window.wallet(x) }
  })
  await p.goto('http://127.0.0.1:8787')
  await p.locator('.signin').click({ timeout: 4000 })
  await p.locator('.modal .primary').click({ timeout: 4500 })
  await p.waitForSelector('.modal', { state: 'detached', timeout: 4500 })
  assert.match(await p.locator('.note').innerText(), /5 \/ 5/)
  await p.locator('.lead .primary').click()
  await p.waitForSelector('.arena', { timeout: 4000 })
  await p.mouse.move(100, 210)
  await p.waitForTimeout(500)
  await p.mouse.move(50, 510)
  await p.waitForTimeout(1500)
  await p.reload()
  await p.waitForFunction(
    () => document.querySelector('.primary')?.textContent.includes('Resume'),
    undefined,
    { timeout: 4000 },
  )
  await p.locator('.primary').click()
  await p.waitForSelector('.arena', { timeout: 4000 })
  await p.locator('.hud button').click()
  await p.waitForSelector('.result', { timeout: 5000 })
  await p.locator('.close').click()
  await p.locator('nav button').nth(3).click()
  await p.waitForSelector('.qr', { timeout: 4000 })
  const wait = p.waitForEvent('download', { timeout: 4000 })
  await p.getByText('Download invite').click()
  console.log(
    'Verified wallet challenge / game restore / export',
    (await wait).suggestedFilename(),
  )
  await p.locator('select').selectOption('tw')
  await p.waitForTimeout(500)
  console.log('Traditional title', await p.locator('h2').first().innerText())
} finally {
  await b.close()
}
