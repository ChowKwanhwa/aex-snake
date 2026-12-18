import { auth, admin, viewer, check, hex, hmac } from './auth.ts'
import { bot } from './bot.ts'
import { dashboard, maintenance, manage, settings } from './results.ts'
import { levelOf, quizPay } from '../shared/rules.ts'
export { Arena } from './arena.ts'
const json = (x: any) =>
  Response.json(x, {
    headers: {
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  })
const answers = {
  aex: '010',
  axon: '101',
  safe: '100',
  guide: '011',
  week0: '110',
  week1: '001',
  week2: '101',
  week3: '010',
}
async function api(r: Request, e: any, url: URL) {
  const path = url.pathname.slice(5),
    db = e.DB,
    now = Date.now(),
    mini = e.SITE === 'mini'
  check(['GET', 'POST'].includes(r.method))
  const hook = path === 'bot' && mini,
    operator = path.startsWith('admin/') && !mini
  if (!hook) {
    check(!r.headers.has('origin') || r.headers.get('origin') === url.origin)
    if (r.headers.has('CF-Connecting-IP') && e.LIMIT)
      check(
        (
          await e.LIMIT.limit({
            key: r.headers.get('CF-Connecting-IP') + ':' + path.split('/')[0],
          })
        ).success,
        'limit',
        429,
      )
  }
  if (r.method === 'POST')
    check(
      r.headers.get('content-type')?.includes('application/json') &&
        Number(r.headers.get('content-length') || 0) < 40000,
    )
  const b: any = r.method === 'POST' ? await r.json().catch(() => null) : {}
  check(b && typeof b === 'object' && !Array.isArray(b), 'body', 400)
  if (hook) {
    await bot(b, r, e)
    return json({ ok: true })
  }
  if (path.startsWith('auth/')) {
    check(r.method === 'POST')
    return json(await auth(path.slice(5), b, r, e))
  }
  const isStep = path === 'game/step' || path === 'game/stop'
  const { p, c } = isStep ? { p: null, c: null } : await settings(e)
  if (operator) {
    check(r.method === 'POST')
    const result = await manage(path.slice(6), b, await admin(r, e), e, c, p)
    return result instanceof Response ? result : json(result)
  }
  const u = await viewer(r, e)
  if (
    ['season', 'leaderboard', 'missions', 'referrals', 'rewards'].includes(path)
  ) {
    const board = url.searchParams.get('board')
    return json(
      await dashboard(
        e,
        u,
        p,
        c,
        board && /^[0-6]$/.test(board) ? Number(board) : p.week,
        url.searchParams.get('receipt') || undefined,
      ),
    )
  }
  check(
    r.method === 'POST' &&
      u &&
      (u.flag !== 'ban' || ['appeal', 'logout'].includes(path)),
    'login',
    401,
  )
  if (path === 'logout') {
    await db
      .prepare("DELETE FROM tickets WHERE data=? AND k LIKE 's%'")
      .bind(u.id)
      .run()
    return json({ ok: true })
  }
  if (path === 'profile') {
    check(
      typeof b.name === 'string' &&
        /^[\p{L}\p{N} _-]{2,18}$/u.test(b.name.trim()),
      'name',
    )
    await db
      .prepare('UPDATE users SET name=? WHERE id=?')
      .bind(b.name.trim(), u.id)
      .run()
    return json({ ok: true })
  }
  if (path === 'appeal' && !mini) {
    check(
      p.review && typeof b.message === 'string' && b.message.trim().length >= 5,
      'appeal',
    )
    const change = await db.batch([
      db
        .prepare('INSERT OR IGNORE INTO snapshots VALUES(?,?,?)')
        .bind(
          'appeal' + u.id,
          now,
          JSON.stringify({ id: u.id, message: b.message.trim().slice(0, 600) }),
        ),
      db
        .prepare(
          "UPDATE users SET flag='review',reason='appeal' WHERE id=? AND changes()=1 AND flag!='ban'",
        )
        .bind(u.id),
    ])
    check(change[0].meta.changes, 'duplicate')
    return json({ ok: true })
  }
  if (path === 'missions/quiz') {
    check(
      p.live &&
        !mini &&
        quizPay(b.key, p.week) > 0 &&
        b.answers === answers[b.key],
      'quiz',
    )
    await db
      .prepare('INSERT OR IGNORE INTO credits VALUES (?,?,?,?,?)')
      .bind(p.id, u.id, b.key, quizPay(b.key, p.week), now)
      .run()
    return json({ ok: true })
  }
  if (path.startsWith('game/')) {
    const action = path.slice(5)
    let run: any = await db
      .prepare("SELECT * FROM runs WHERE uid=? AND status='active'")
      .bind(u.id)
      .first()
    if (action === 'start' && !run) {
      check(!p.closed && (!p.live || p.end - now > 95000), 'closed')
      check(
        !JSON.parse(
          (
            await db
              .prepare("SELECT content FROM snapshots WHERE k='notice'")
              .first()
          )?.content || 'null',
        )?.pause,
        'paused',
      )
      const slots = (
        await db
          .prepare(
            'SELECT slot FROM runs WHERE uid=? AND season=? AND day=? AND slot>0',
          )
          .bind(u.id, p.id, p.day)
          .all()
      ).results
      const slot = [1, 2, 3, 4, 5].find((s) => !slots.some((x) => x.slot === s))
      check(slot, 'limit')
      const seed = parseInt(
        hex(await hmac(e.SALT, p.id + '-' + p.day + '-' + slot)).slice(0, 8),
        16,
      )
      run = await db
        .prepare(
          'INSERT OR IGNORE INTO runs(id,uid,season,day,slot,started,seed) VALUES(?,?,?,?,?,?,?) RETURNING *',
        )
        .bind(crypto.randomUUID(), u.id, p.id, p.day, slot, now, seed)
        .first()
      check(run, 'restart', 409)
    }
    if (action !== 'start' && (!run || b.id !== run.id)) {
      const old = await db
        .prepare(
          "SELECT id,score,kos,ticks,valid FROM runs WHERE id=? AND uid=? AND status='done'",
        )
        .bind(b.id, u.id)
        .first()
      check(old, 'expired')
      return json({ ...old, level: levelOf(old.ticks, old.score), done: true })
    }
    check(['start', 'step', 'stop'].includes(action))
    if (run.season === 'genesis' && c) run.firstClear = c.firstClear
    const stub = e.ARENA.get(e.ARENA.idFromName(run.id))
    try {
      const res = await stub.fetch('https://arena/play', {
        method: 'POST',
        body: JSON.stringify({
          action: action === 'start' ? 'resume' : action,
          run,
          from: b.from,
          data: b.data,
        }),
      })
      check(res.ok, 'sync', 503)
      return json(await res.json())
    } catch (err) {
      if (action === 'start' && run.started === now)
        await db
          .prepare(
            "UPDATE runs SET status='void',slot=-rowid WHERE id=? AND status='active'",
          )
          .bind(run.id)
          .run()
      throw err
    }
  }
  check(false, 'missing', 404)
}
export default {
  async fetch(r: Request, e: any) {
    try {
      const url = new URL(r.url)
      if (url.pathname.startsWith('/api/')) return await api(r, e, url)
      const res = await e.ASSETS.fetch(r)
      const headers = new Headers(res.headers)
      headers.set('X-Content-Type-Options', 'nosniff')
      headers.set('Referrer-Policy', 'no-referrer')
      headers.set(
        'Content-Security-Policy',
        "default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; script-src 'self' https://telegram.org https://challenges.cloudflare.com https://static.cloudflareinsights.com; connect-src 'self' https://challenges.cloudflare.com; frame-src https://challenges.cloudflare.com; base-uri 'none'; object-src 'none'; frame-ancestors " +
          (e.SITE === 'mini'
            ? 'https://*.telegram.org https://telegram.org'
            : "'none'"),
      )
      if (url.pathname === '/' || url.pathname.endsWith('.html'))
        headers.set('Cache-Control', 'no-cache')
      return new Response(res.body, { headers, status: res.status })
    } catch (err) {
      if (err instanceof Response) return err
      console.error('request failed', err instanceof Error ? err.name : 'error')
      return Response.json({ error: 'server' }, { status: 500 })
    }
  },
  async scheduled(_c: any, e: any) {
    await maintenance(e)
  },
}
