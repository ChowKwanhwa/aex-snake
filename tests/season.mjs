import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import { manage, settings, dashboard, maintenance } from '../server/results.ts'
import { DAY, dayAt } from '../shared/rules.ts'
function setup() {
  const conn = new DatabaseSync(':memory:')
  conn.exec(readFileSync('schema.sql', 'utf8'))
  function prepare(sql, values = []) {
    const st = conn.prepare(sql)
    return {
      bind: (...args) => prepare(sql, args),
      first: () => st.get(...values),
      all: () => ({ results: st.all(...values) }),
      run: () => ({ meta: st.run(...values) }),
    }
  }
  const db = {
    prepare,
    batch: (ops) => {
      conn.exec('BEGIN')
      try {
        const x = ops.map((o) => o.run())
        conn.exec('COMMIT')
        return x
      } catch (e) {
        conn.exec('ROLLBACK')
        throw e
      }
    },
  }
  return { conn, e: { SITE: 'web', DB: db } }
}
test('full local season, review, lock and immutable payout export', async () => {
  const { conn, e } = setup()
  const clock = Date.now
  const start = dayAt(Date.now()) + 1
  const call = async (action, b = {}) => {
    const { p, c } = await settings(e)
    return manage(action, b, 'test', e, c, p)
  }
  try {
    const lock = {
      pool: '1000000',
      decimals: 18,
      contract: '0x1111111111111111111111111111111111111111',
      start,
      confirm: 'GENESIS',
    }
    await call('lock', lock)
    await assert.rejects(call('lock', lock))
    assert.equal((await settings(e)).p.live, false)
    Date.now = () => start * DAY
    const { p, c } = await settings(e)
    assert(p.live)
    const address = '0x' + '2'.repeat(40)
    conn
      .prepare(
        "INSERT INTO users (id,address,name,ref,created) VALUES('myid',?,'Amy','me',0)",
      )
      .run(address)
    conn.exec(
      "INSERT INTO runs (id,uid,season,day,slot,started,seed) VALUES('r','myid','genesis',0,1,123,567);UPDATE runs SET status='done',score=620,ticks=1250,kos=3,valid=1,ended=4000; UPDATE runs SET status='done'; INSERT INTO credits VALUES('genesis','myid','lv1',100,333);INSERT INTO credits VALUES('trial','myid','lv2',200,333);",
    )
    const info = await dashboard(e, { id: 'myid' }, p, c, 0)
    assert.deepEqual(info.me.pts, [100, 70, 0, 0, 0])
    assert.equal(info.me.days[0].plays, 1)
    assert.equal(info.me.units[5], '11250')
    const end = { confirm: 'FINALIZE' }
    Date.now = () => (start + 28) * DAY
    await maintenance(e)
    await assert.rejects(call('finalize', end))
    await call('review', { uid: 'myid', reason: 'test', flag: 'review' })
    Date.now = () => (start + 31) * DAY
    await assert.rejects(call('finalize', end))
    await call('review', { uid: 'myid', reason: 'passed', flag: 'clear' })
    await call('finalize', end)
    const csv = await (await call('csv')).text()
    assert(csv.includes(address + ',3000,2000,6250,0,0,11250,approved'))
    await assert.rejects(
      call('review', { uid: 'myid', reason: 'test', flag: 'ban' }),
    )
    await assert.rejects(call('finalize', end))
    assert.equal(await (await call('csv')).text(), csv)
  } finally {
    Date.now = clock
    conn.close()
  }
})
test('receipt reprices only this run, including first clears and no repeat credits', async () => {
  const { conn, e } = setup()
  try {
    const c = { start: dayAt(Date.now()), pool: '1000000', decimals: 18 }
    const p = {
      ...(await settings(e)).p,
      id: 'genesis',
      official: true,
      live: true,
      day: 0,
    }
    const u = { id: 'alice' }
    conn.exec(`INSERT INTO users(id,address,name,ref,created) VALUES ('alice','x','Alice','a',0),('bob','y','Bob','b',0);
 INSERT INTO runs(id,uid,season,day,slot,started,seed) VALUES('round','alice','genesis',0,1,100,2);
 UPDATE runs SET status='done',score=751,ticks=1938,kos=1,valid=1,ended=32400;
 INSERT INTO credits VALUES ('genesis','alice','lv1',100,32400),('genesis','alice','lv2',200,32400),('genesis','alice','lv3',300,32400),('genesis','alice','safe',100,20000);`)
    const first = await dashboard(e, u, p, c, 5, 'round')
    assert.deepEqual(first.receipt, {
      id: 'round',
      points: 650,
      total: 750,
      stage: 600,
      activity: 50,
      invite: 0,
      weekRank: 1,
      estimate: '11750',
      delta: '11250',
    })
    assert.equal(first.me.rank, 1)
    assert.equal(first.rows[0].score, 750)
    assert.equal(
      (await dashboard(e, { id: 'bob' }, p, c, 5, 'round')).receipt,
      null,
    )
    assert.equal(
      (await dashboard(e, null, p, c, 5, 'round')).receipt,
      undefined,
    )
    assert.deepEqual(
      (await dashboard(e, u, p, c, 5, 'round')).receipt,
      first.receipt,
    )
    conn.exec(`INSERT INTO runs(id,uid,season,day,slot,started,seed) VALUES('second','alice','genesis',0,2,40000,5);
 UPDATE runs SET status='done',score=130,ticks=370,kos=0,valid=1,ended=47000 WHERE id='second';`)
    const x = await dashboard(e, u, p, c, 5, 'second')
    assert.equal(x.receipt.points, 0)
    assert.equal(x.receipt.delta, '0')
    const mini = await dashboard(
      { ...e, SITE: 'mini' },
      u,
      { ...p, official: false },
      null,
      5,
      'second',
    )
    assert(!('delta' in mini.receipt))
    assert.equal(mini.receipt.total, 750)
  } finally {
    conn.close()
  }
})
test('invite and points boards distinguish new referrals, qualified and banned friends', async () => {
  const { conn, e } = setup()
  try {
    const p = { id: 'test', day: 2, official: false }
    conn.exec(`INSERT INTO users(id,address,name,ref,created) VALUES ('inviter','x','A','i',0);
 INSERT INTO users(id,address,name,ref,parent,created) VALUES ('friend','a','B','aa','inviter',1),('new','b','C','bb','inviter',2),('bad','c','D','cc','inviter',3);
 UPDATE users SET flag='ban' WHERE id='bad';
 INSERT INTO days VALUES ('test','friend',0,310,0,100,'a',1,0),('test','friend',1,180,0,120,'b',1,0),('test','new',0,350,0,130,'c',1,0),('test','bad',0,460,1,140,'d',1,1),('test','bad',1,460,1,150,'e',1,1);
 INSERT INTO credits VALUES ('test','friend','lv2',200,100),('test','new','lv2',200,130),('test','bad','lv2',200,140);`)
    const x = await dashboard(e, { id: 'inviter' }, p, null, 6)
    assert.deepEqual(x.rows, [{ name: 'A', score: 1, best: 0 }])
    assert.equal(x.me.boardScore, 1)
    assert.equal(x.me.rank, 1)
    assert.equal(x.me.invited, 2)
    const y = await dashboard(e, { id: 'inviter' }, p, null, 5)
    assert.deepEqual(
      y.rows.map((z) => z.score),
      [340, 250, 220],
    )
    assert.equal(y.me.rank, 2)
    assert.equal(y.me.boardScore, 250)
  } finally {
    conn.close()
  }
})
