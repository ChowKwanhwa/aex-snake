import test from 'node:test'
import assert from 'node:assert/strict'
import {
  period,
  dayAt,
  calculate,
  formatUnits,
  levelOf,
  rankWeight,
  DAY,
} from '../shared/rules.ts'
import { E, create, step, encode, summary } from '../shared/sim.ts'
const date = Date.parse('2026-12-31T16:00:00Z'),
  c = { start: dayAt(date) }
test('Beijing boundaries and season separation', () => {
  assert.equal(period(c, date - 1).official, false)
  assert.equal(period(c, date).day, 0)
  assert.equal(period(c, date + 7 * DAY).week, 1)
  assert.equal(period(c, date + 28 * DAY).review, true)
  assert.equal(period(c, date + 31 * DAY).review, false)
  assert.notEqual(period(c, date, true).id, period(c, date).id)
})
test('levels and weekly weights', () => {
  assert.equal(levelOf(299, 2000), 0)
  assert.equal(levelOf(300, 120), 1)
  assert.equal(levelOf(3600, 1800), 5)
  assert.equal(
    Array.from({ length: 110 }, (_, i) => rankWeight(i + 1)).reduce(
      (a, b) => a + b,
    ),
    1000,
  )
  assert.equal(formatUnits(10n, 0), '10')
  assert.equal(formatUnits(100200000n, 6), '100.2')
})
const days = (uid, n) =>
  Array.from({ length: n }, (_, day) => ({
    uid,
    day,
    best: 500 + day,
    at: day + 100,
    kos: 1,
    kills: 3,
    plays: 3,
    rid: uid,
  }))
test('full season, tie break, inactive, division remainders and caps', () => {
  const users = Array.from({ length: 130 }, (_, i) => ({ id: String(i + 100) }))
  for (const n of [0, 1, 41, 100, 130]) {
    const pool = 10000000000000001n
    const subset = users.slice(0, n)
    const x = calculate(
      subset,
      subset.flatMap((u) => days(u.id, 28)),
      subset.flatMap((u) => [{ uid: u.id, task: 'safe', points: 100 }]),
      pool,
    )
    assert(x.list.reduce((s, v) => s + v.sum, 0n) <= pool)
    if (n) {
      assert.equal(x.boards[0][0].score, 1515)
      assert.equal(x.boards[0][0].id, '100')
      assert.equal(x.list[0].pts[1], 4600)
      assert(x.list[0].units[1] <= (pool * 2n) / 1000n)
      assert.equal(x.list[0].units[2], ((pool * 25n * 100n) / 400000n) * 4n)
    }
  }
})
test('direct referral, second day, ban and maximum', () => {
  const u = [
    { id: 'p' },
    ...Array.from({ length: 54 }, (_, i) => ({
      id: 'f' + i,
      parent: 'p',
      flag: i === 2 ? 'ban' : '',
    })),
  ]
  const x = calculate(
    u,
    u.flatMap((x) => days(x.id, x.id === 'f0' ? 1 : 2)),
    u.map((x) => ({ uid: x.id, task: 'lv5', points: 900 })),
  )
  assert.equal(x.people.get('p').pts[3], 33600)
  assert.equal(x.people.get('f0').pts[3], 0)
  assert(!x.people.has('f2'))
  assert.equal(x.list.filter((x) => x.pts[3] === 200).length, 50)
})
test('engine snapshot and deterministic replay', () => {
  const s = create(123)
  for (let i = 0; i < 240; i++) step(s, encode(i * 0.01, i > 100))
  const a = E.restore(JSON.parse(JSON.stringify(E.snapshot(s))))
  for (let i = 0; i < 800; i++) {
    step(a, 200)
    step(s, 200)
  }
  assert.deepEqual(E.snapshot(s), E.snapshot(a))
  assert(!summary(600, s, 0).valid)
})
