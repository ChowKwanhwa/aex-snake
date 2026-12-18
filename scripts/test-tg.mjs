import { createHmac, randomInt } from 'node:crypto'
import assert from 'node:assert/strict'
const base = 'http://127.0.0.1:8788/api/'
const h = (k, s) => createHmac('sha256', k).update(s).digest()
const q = new URLSearchParams({
  auth_date: String(Math.floor(Date.now() / 1000)),
  query_id: 'test',
  user: JSON.stringify({ id: randomInt(1000000), first_name: 'Guest' }),
})
q.sort()
q.set(
  'hash',
  h(
    h('WebAppData', 'localBot'),
    [...q].map(([k, v]) => k + '=' + v).join('\n'),
  ).toString('hex'),
)
const send = async (initData) =>
  fetch(base + 'auth/telegram', {
    method: 'POST',
    headers: { 'Content-type': 'application/json' },
    body: JSON.stringify({ initData }),
  })
assert.equal((await send(q.toString() + 'wrong')).status, 403)
const res = await send(q.toString())
assert.equal(res.status, 200)
const { session } = await res.json()
const data = await (
  await fetch(base + 'season', {
    headers: { Authorization: 'Bearer ' + session },
  })
).json()
assert.equal(data.me.name, 'Guest')
assert.equal(data.me.address, undefined)
assert.equal((await send(q.toString())).status, 403)
console.log('Telegram signed entry, invalid and duplicate test passed')
