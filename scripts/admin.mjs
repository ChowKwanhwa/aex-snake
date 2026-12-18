import { createServer } from 'node:http'
import { readFileSync } from 'node:fs'
import { randomBytes } from 'node:crypto'
if (process.argv.includes('--help')) {
  console.log('npm run admin')
  process.exit(0)
}
const key = JSON.parse(readFileSync('.env.operator', 'utf8')).operator
const csrf = randomBytes(24).toString('hex'),
  local = 'http://127.0.0.1:8791'
const end = 'https://snake.aexchange.online/api/admin/'
const ui = readFileSync(
  new URL('./panel.html', import.meta.url),
  'utf8',
).replaceAll('__KEY__', csrf)
createServer(async (r, res) => {
  res.setHeader('Cache-Control', 'no-store')
  res.setHeader('X-Frame-Options', 'DENY')
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; script-src 'nonce-" +
      csrf +
      "'; style-src 'unsafe-inline'; frame-ancestors 'none'",
  )
  const reject = () => {
    res.writeHead(403)
    res.end('Forbidden')
  }
  if (r.headers.host !== '127.0.0.1:8791') return reject()
  if (r.url === '/' && r.method === 'GET') {
    res.setHeader('Content-Type', 'text/html;charset=utf-8')
    return res.end(ui)
  }
  if (
    !/^\/(status|lock|review|notice|finalize|csv)$/.test(r.url) ||
    r.method !== 'POST' ||
    r.headers.origin !== local ||
    r.headers['x-admin'] !== csrf
  )
    return reject()
  let data = ''
  try {
    for await (const chunk of r) {
      data += chunk
      if (data.length > 10000) return reject()
    }
    const response = await fetch(end + r.url.slice(1), {
      method: 'POST',
      redirect: 'error',
      headers: {
        Authorization: 'Bearer ' + key,
        'Content-Type': 'application/json',
      },
      body: data,
    })
    res.writeHead(response.status, {
      'Content-Type': response.headers.get('content-type'),
    })
    res.end(await response.text())
  } catch {
    res.writeHead(502)
    res.end('{"error":"network"}')
  }
}).listen(8791, '127.0.0.1', () => console.log('AEX Snake · ' + local))
