import {
  budget,
  calculate,
  dayAt,
  formatUnits,
  period,
} from '../shared/rules.ts'
import { check, isLocal } from './auth.ts'
import { getAddress } from 'viem'
export async function settings(e: any) {
  const c = JSON.parse(
    (await e.DB.prepare('SELECT data FROM config WHERE id=1').first())?.data ||
      'null',
  )
  const p = period(c, Date.now(), e.SITE === 'mini')
  return { c, p }
}
async function all(db: any, sql: string, params: any[] = []) {
  const out = []
  for (;;) {
    const { results } = await db
      .prepare(sql + ' LIMIT 4000 OFFSET ?')
      .bind(...params, out.length)
      .all()
    out.push(...results)
    if (results.length < 4000) return out
  }
}
export async function report(db: any, p: any, c: any) {
  const [users, days, credits] = await Promise.all([
    all(
      db,
      'SELECT id,address,name,parent,flag,created,reason FROM users ORDER BY id',
    ),
    all(db, 'SELECT * FROM days WHERE season=? ORDER BY uid,day', [p.id]),
    all(db, 'SELECT * FROM credits WHERE season=? ORDER BY uid,task', [p.id]),
  ])
  return {
    users,
    days,
    credits,
    ...calculate(users, days, credits, p.official ? budget(c) : 0n),
  }
}
const toUnits = (v: any, c: any) =>
  v.units.concat(v.sum).map((x) => formatUnits(x, c?.decimals || 0))
export const row = (x: any) => ({ name: x.name, score: x.score, best: x.best })
// Reprice the same field with and without the player's last completed game.
// Rebuilding just their day excludes unrelated changes in other players' scores.
async function roundReceipt(
  db: any,
  p: any,
  c: any,
  data: any,
  me: any,
  id: string,
) {
  const run = await db
    .prepare(
      "SELECT id,day,ended,valid FROM runs WHERE uid=? AND season=? AND status='done' ORDER BY started DESC,id DESC LIMIT 1",
    )
    .bind(me.id, p.id)
    .first()
  if (!run || run.id !== id) return null
  let before = me
  if (run.valid) {
    const { results: prior } = await db
      .prepare(
        "SELECT id,score,kos,ended FROM runs WHERE uid=? AND season=? AND day=? AND id<>? AND status='done' AND valid=1 ORDER BY score DESC,kos DESC,ended,id",
      )
      .bind(me.id, p.id, run.day, id)
      .all()
    const days = data.days.filter((d) => d.uid !== me.id || d.day !== run.day)
    if (prior.length) {
      const top = prior[0]
      days.push({
        uid: me.id,
        day: run.day,
        best: top.score,
        kos: top.kos,
        at: top.ended,
        rid: top.id,
        plays: prior.length,
        kills: prior.reduce((n, r) => n + r.kos, 0),
      })
    }
    const credits = data.credits.filter(
      (x) => x.uid !== me.id || x.at !== run.ended || !x.task.startsWith('lv'),
    )
    before = calculate(
      data.users,
      days,
      credits,
      p.official ? budget(c) : 0n,
    ).people.get(me.id)
  }
  const change = BigInt(me.sum) - BigInt(before.sum)
  return {
    id,
    points: me.points - before.points,
    total: me.points,
    stage: me.pts[0] - before.pts[0],
    activity: me.pts[1] - before.pts[1],
    invite: me.pts[3] - before.pts[3],
    weekRank: me.ranks[Math.floor(run.day / 7)] || 0,
    ...(p.official
      ? {
          estimate: formatUnits(me.sum, c.decimals),
          delta:
            (change < 0n ? '-' : '') +
            formatUnits(change < 0n ? -change : change, c.decimals),
        }
      : {}),
  }
}
let guestCache: any
export async function dashboard(
  e: any,
  u: any,
  p: any,
  c: any,
  board: number,
  receiptId?: string,
) {
  const db = e.DB
  const cached = guestCache?.key === p.id && guestCache.until > Date.now()
  const data = !u && cached ? guestCache.value : await report(db, p, c)
  if (!u && !cached)
    guestCache = {
      key: p.id,
      until: Date.now() + 15000,
      value: {
        boards: data.boards.map((rows) => rows.slice(0, 100).map(row)),
        total: data.boards[4].length,
        totals: data.totals,
      },
    }
  const me = u && data.people.get(u.id)
  const boardRows = data.boards[board] || []
  const slots = u
    ? (
        await db
          .prepare(
            "SELECT count(*) AS n FROM runs WHERE uid=? AND season=? AND day=? AND status!='void'",
          )
          .bind(u.id, p.id, p.day)
          .first()
      ).n
    : 0
  const active = u
    ? await db
        .prepare("SELECT id FROM runs WHERE uid=? AND status='active'")
        .bind(u.id)
        .first()
    : null
  const finished = !!(await db
    .prepare("SELECT 1 AS ok FROM snapshots WHERE k='final'")
    .first())
  return {
    receipt:
      me && receiptId
        ? await roundReceipt(db, p, c, data, me, receiptId)
        : undefined,
    config: c,
    p,
    key: isLocal(e) ? '' : e.SITEKEY,
    board,
    finished,
    players: data.total ?? data.boards[4].length,
    totals: data.totals,
    rows: boardRows.slice(0, 100).map(row),
    notice: JSON.parse(
      (
        await db
          .prepare("SELECT content FROM snapshots WHERE k='notice'")
          .first()
      )?.content || 'null',
    ),
    me: !u
      ? null
      : !me
        ? {
            flag: 'ban',
            name: u.name,
            days: [],
            ledger: [],
            pts: [],
            friends: [],
            keys: [],
            units: [],
            level: 0,
            slots: 5,
          }
        : {
            name: u.name,
            address: e.SITE === 'mini' ? undefined : u.address,
            ref: u.ref,
            flag: u.flag,
            level: me.level,
            best: me.best,
            days: me.days,
            ledger: me.ledger,
            keys: me.keys,
            ranks: me.ranks,
            pts: me.pts,
            units: toUnits(me, c),
            slots,
            active: active?.id,
            rank: boardRows.findIndex((x) => x.id === u.id) + 1,
            boardScore: boardRows.find((x) => x.id === u.id)?.score ?? 0,
            points: me.points,
            count: me.count,
            invited: data.list.filter((x) => x.parent === u.id).length,
            friends: me.friends
              .slice(0, 50)
              .map(({ name, at, full }) => ({ name, at, full })),
            champion: finished && data.boards[4][0]?.id === u.id,
          },
  }
}
export async function manage(
  action: string,
  b: any,
  actor: string,
  e: any,
  c: any,
  p: any,
) {
  const db = e.DB,
    at = Date.now()
  const log = (event: string, details: any) =>
    db
      .prepare('INSERT INTO audit(at,actor,event,details) VALUES(?,?,?,?)')
      .bind(at, actor, event, JSON.stringify(details))
  const lock = await db
    .prepare("SELECT at FROM snapshots WHERE k='final'")
    .first()
  if (action === 'status') {
    const x = await report(db, p, c)
    const n = await db
      .prepare(
        "SELECT COUNT(*) AS n FROM runs WHERE season=? AND status='done'",
      )
      .bind(p.id)
      .first()
    return {
      p,
      c,
      lock,
      notice: JSON.parse(
        (
          await db
            .prepare("SELECT content FROM snapshots WHERE k='notice'")
            .first()
        )?.content || 'null',
      ),
      total: x.users.length,
      players: x.boards[4].length,
      active: x.list.filter((m) => m.days.some((d) => d.day === p.day)).length,
      runs: n.n,
      totals: x.totals,
      bound: x.users.filter((u) => u.parent).length,
      levels: [1, 2, 3, 4, 5].map(
        (n) => x.list.filter((u) => u.level >= n).length,
      ),
      appeals: (
        await db
          .prepare("SELECT content FROM snapshots WHERE k LIKE 'appeal%'")
          .all()
      ).results.map((x) => JSON.parse(x.content)),
      reviews: x.users.filter((u) => u.flag && u.flag !== 'clear'),
      audit: (
        await db.prepare('SELECT * FROM audit ORDER BY id DESC LIMIT 30').all()
      ).results,
    }
  }
  if (action === 'lock') {
    check(
      !c &&
        /^([1-9]\d{0,17})$/.test(b.pool) &&
        Number.isInteger(b.start) &&
        b.start > dayAt(at) &&
        Number.isInteger(b.decimals) &&
        b.decimals >= 0 &&
        b.decimals <= 36 &&
        /^0x[a-fA-F0-9]{40}$/.test(b.contract) &&
        BigInt(b.contract) > 0n &&
        b.confirm === 'GENESIS',
      'invalid_config',
    )
    const firstClear = b.firstClear || [100, 200, 300, 500, 900]
    check(
      Array.isArray(firstClear) &&
        firstClear.length === 5 &&
        firstClear.every((n) => Number.isInteger(n) && n > 0 && n <= 10000) &&
        firstClear.reduce((a, b) => a + b) === 2000,
      'invalid_stage_weights',
    )
    const config = {
      pool: String(b.pool),
      start: b.start,
      contract: getAddress(b.contract),
      decimals: b.decimals,
      firstClear,
    }
    await db.batch([
      db.prepare('INSERT INTO config VALUES(1,?)').bind(JSON.stringify(config)),
      log(action, config),
    ])
  } else if (action === 'review') {
    check(
      !lock &&
        (await db
          .prepare('SELECT 1 FROM users WHERE id=?')
          .bind(String(b.uid))
          .first()) &&
        ['clear', 'ban', 'review'].includes(b.flag) &&
        b.reason?.length >= 3,
    )
    await db.batch([
      db
        .prepare(
          "UPDATE users SET flag=?,reason=? WHERE id=? AND NOT EXISTS(SELECT 1 FROM snapshots WHERE k='final')",
        )
        .bind(b.flag, String(b.reason).slice(0, 200), b.uid),
      log(action, b),
    ])
  } else if (action === 'notice') {
    const notice = {
      message: String(b.message || '').slice(0, 220),
      pause: b.pause === true,
    }
    await db.batch([
      db
        .prepare("INSERT OR REPLACE INTO snapshots VALUES('notice',?,?)")
        .bind(at, JSON.stringify(notice)),
      log(action, notice),
    ])
  } else if (action === 'finalize') {
    check(p.closed && !p.review && !lock && b.confirm === 'FINALIZE')
    const last = (await db.prepare('SELECT max(id) AS n FROM audit').first()).n
    const x = await report(db, p, c)
    check(!x.users.some((u) => u.flag === 'review'), 'review_pending')
    const rows = x.list.filter((v) => v.sum > 0n)
    check(rows.reduce((a, v) => a + v.sum, 0n) <= budget(c), 'overflow')
    const k = 'batch' + crypto.randomUUID()
    for (let i = 0; i < rows.length; i += 50)
      await db.batch(
        rows
          .slice(i, i + 50)
          .map((v) =>
            db
              .prepare('INSERT INTO payout VALUES(?,?,?,?)')
              .bind(k, v.id, v.address, JSON.stringify(toUnits(v, c))),
          ),
      )
    const batch = await db.batch([
      db
        .prepare(
          "INSERT INTO snapshots SELECT 'final',?,? WHERE (SELECT max(id) FROM audit)=?",
        )
        .bind(at, k, last),
      log(action, { k, n: rows.length }),
    ])
    check(batch[0].meta.changes, 'reload')
  } else if (action === 'csv') {
    check(lock)
    const rows = await all(
      db,
      "SELECT address,amounts FROM payout WHERE season=(SELECT content FROM snapshots WHERE k='final') ORDER BY address",
    )
    await log(action, { n: rows.length }).run()
    return new Response(
      [
        'address,stage,active,rank,invite,community,total_AXON,status',
        ...rows.map((v) =>
          [v.address, ...JSON.parse(v.amounts), 'approved'].join(','),
        ),
      ].join('\r\n'),
      { headers: { 'Content-Type': 'text/csv', 'Cache-Control': 'no-store' } },
    )
  } else check(false, 'unknown')
  return { ok: true }
}
export async function maintenance(e: any) {
  const db = e.DB,
    now = Date.now()
  const { p, c } = await settings(e)
  await db.batch([
    db.prepare('DELETE FROM tickets WHERE expires<?').bind(now),
    db.prepare('DELETE FROM inbox WHERE at<?').bind(now - 86400000 * 7),
    db
      .prepare(
        "UPDATE runs SET status='void',slot=-rowid WHERE status='active' AND started<?",
      )
      .bind(now - 150000),
  ])
  if (p.official) {
    for (let w = 0; w < (p.closed ? 4 : p.week); w++) {
      const key = 'board' + w
      if (
        !(await db
          .prepare('SELECT 1 FROM snapshots WHERE k=?')
          .bind(key)
          .first())
      ) {
        const x = await report(db, p, c)
        await db
          .prepare('INSERT OR IGNORE INTO snapshots VALUES(?,?,?)')
          .bind(key, now, JSON.stringify(x.boards[w].slice(0, 100)))
          .run()
      }
    }
  }
}
