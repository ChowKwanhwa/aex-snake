import { privateKeyToAccount, generatePrivateKey } from 'viem/accounts'
import { E, encode, step } from '../shared/sim.ts'
import assert from 'node:assert/strict'
import { setTimeout as sleep } from 'node:timers/promises'
const base = 'http://127.0.0.1:8787/api/'
let token = ''
async function ask(k, b, expected = false) {
  const res = await fetch(base + k, {
    method: b ? 'POST' : 'GET',
    headers: {
      'Content-Type': 'application/json',
      Authorization: 'Bearer ' + token,
    },
    body: b ? JSON.stringify(b) : undefined,
  })
  const x = await res.json()
  if (!expected && (!res.ok || x.error))
    throw Error(k + ' ' + JSON.stringify(x))
  if (expected) assert(x.error)
  return x
}
const a = privateKeyToAccount(generatePrivateKey()),
  address = a.address
const { message, nonce } = await ask('auth/challenge', { address })
const payload = { address, signature: await a.signMessage({ message }), nonce }
token = (await ask('auth/verify', payload)).session
await ask('auth/verify', payload, true)
await ask('admin/status', {}, true)
await ask('missions/quiz', { key: 'guide', answers: '011' }, true)
const r = await ask('game/start', {})
assert.equal((await ask('game/start', {})).id, r.id)
await ask('game/step', { id: r.id, from: 0, data: [-4], score: 2000000 }, true)
const s = E.restore(r.snapshot)
let target = 0,
  total = 0
for (let j = 0; j < 4; j++) {
  const data = []
  for (let n = 0; n < 90 && !s.ended; n++) {
    if (n % 12 === 0) {
      const p = s.snakes[0]
      let best = Infinity
      for (const f of E.allFood(s)) {
        if (!f.score) continue
        const a = E.aim(p, f)
        const d =
          Math.hypot(f.x - p.x, f.y - p.y) *
          (1 + Math.abs(E.diff(a, p.angle)) * 2)
        if (d < best) {
          best = d
          target = a
        }
      }
    }
    const v = encode(target, false)
    data.push(v)
    step(s, v)
  }
  await sleep(1490)
  const b = { id: r.id, from: total, data, score: 999999 }
  const resp = await ask('game/step', b)
  total += data.length
  assert.equal(resp.tick, total)
  if (resp.done) break
  if (j === 0) {
    assert.equal((await ask('game/step', b)).tick, total)
    assert.equal((await ask('game/start', {})).tick, total)
  }
}
const x = await ask('game/stop', { id: r.id })
assert.equal(x.score, s.score)
assert.equal((await ask('game/stop', { id: r.id })).score, s.score)
const receipt = (await ask('season?receipt=' + r.id)).receipt
assert.equal(receipt.id, r.id)
assert.equal(receipt.points, receipt.total)
assert.equal(receipt.estimate, undefined)
assert.equal(!!receipt.points, !!x.valid)
console.log('server verified score', s.score, 'valid', x.valid)
for (let i = 1; i < 5; i++) {
  const y = await ask('game/start', {})
  await ask('game/stop', { id: y.id })
}
await ask('game/start', {}, true)
const me = (await ask('season')).me
assert.equal(me.slots, 5)
console.log('5 slots, replay prevention, membership and daily stats', me.days)
