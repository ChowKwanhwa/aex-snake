import { DurableObject } from 'cloudflare:workers'
import { E, create, step, summary } from '../shared/sim.ts'
import { levels } from '../shared/rules.ts'
import { digest } from './auth.ts'
export class Arena extends DurableObject<any> {
  async fetch(req: Request) {
    return this.ctx.blockConcurrencyWhile(async () => {
      const { run, from, data, action }: any = await req.json()
      const now = Date.now(),
        storage = this.ctx.storage,
        db = this.env.DB
      let rec: any = await storage.get('game')
      const send = (x: any) => Response.json(x)
      if (!rec) {
        const s = create(run.seed)
        rec = {
          snapshot: E.snapshot(s),
          tick: 0,
          turns: 0,
          last: 32768,
          at: run.started,
          log: [],
          start: 0,
          tag: run.id,
          firstClear: run.firstClear,
        }
        await storage.setAlarm(run.started + 19000)
        await storage.put('game', rec)
      }
      if (rec.done) return send(rec.done)
      const s = E.restore(rec.snapshot)
      const timeout = now - rec.at > 15000 || now > run.started + 95000
      if (!timeout && action === 'resume')
        return send({
          snapshot: rec.snapshot,
          tick: rec.tick,
          seed: run.seed,
          id: run.id,
          elapsed: rec.start ? now - rec.start : 0,
          turns: rec.turns,
          last: rec.last,
        })
      if (!timeout && action === 'step') {
        if (from < rec.tick) return send({ tick: rec.tick })
        if (
          !Array.isArray(data) ||
          !data.length ||
          data.length > 960 ||
          data.some((n) => !Number.isInteger(n) || n < 0 || n > 131071) ||
          from !== rec.tick ||
          from + data.length > 3600
        )
          return send({ error: 'bad_input' })
        if (!rec.start)
          rec.start = Math.max(
            run.started,
            now - Math.min(2200, (data.length * 1000) / 60),
          )
        const skew = ((from + data.length) * 1000) / 60 - (now - rec.start)
        if (skew > 1400 || skew < -15000) return send({ error: 'clock' })
        for (const i of data) {
          if (s.ended || rec.tick >= 3600) break
          if (Math.abs((rec.last & 65535) - (i & 65535)) > 400) rec.turns++
          rec.last = i
          rec.log.push(i)
          step(s, i)
          rec.tick++
        }
        rec.at = now
        rec.snapshot = E.snapshot(s)
        if (!s.ended && rec.tick < 3600) {
          await storage.put('game', rec)
          return send({ tick: rec.tick })
        }
      } else if (!timeout && action !== 'stop')
        return send({ error: 'bad_action' })
      const result = summary(rec.tick, s, rec.turns)
      const trace = await digest(JSON.stringify(rec.log))
      const replay =
        result.valid &&
        (await db
          .prepare(
            "SELECT uid FROM runs WHERE trace=? AND uid!=? AND status='done' AND valid=1 LIMIT 1",
          )
          .bind(trace, run.uid)
          .first())
      const writes = [
        db
          .prepare(
            "UPDATE runs SET status='done',score=?,kos=?,ticks=?,valid=?,ended=?,trace=? WHERE id=? AND status='active'",
          )
          .bind(
            s.score,
            s.kos,
            rec.tick,
            Number(result.valid),
            now,
            trace,
            run.id,
          ),
      ]
      if (result.valid)
        for (let n = 1; n <= result.level; n++)
          writes.push(
            db
              .prepare(
                "INSERT OR IGNORE INTO credits SELECT season,uid,?,?,? FROM runs WHERE id=? AND status='done' AND valid=1",
              )
              .bind(
                'lv' + n,
                rec.firstClear?.[n - 1] ?? levels[n - 1][2],
                now,
                run.id,
              ),
          )
      if (result.valid && rec.turns > 0.94 * rec.tick && rec.tick > 600)
        writes.push(
          db
            .prepare(
              "UPDATE users SET flag='review',reason='input rate' WHERE id=? AND flag=''",
            )
            .bind(run.uid),
        )
      if (replay)
        writes.push(
          db
            .prepare(
              "UPDATE users SET flag='review',reason='duplicate input' WHERE id IN (?,?) AND flag=''",
            )
            .bind(run.uid, replay.uid),
        )
      await db.batch(writes)
      rec.done = { id: run.id, ...result, done: true, timeout, tick: rec.tick }
      await storage.put('game', { done: rec.done })
      await storage.setAlarm(now + 120000)
      return send(rec.done)
    })
  }
  async alarm() {
    const rec: any = await this.ctx.storage.get('game')
    if (!rec || rec.done) {
      await this.ctx.storage.deleteAll()
      return
    }
    if (Date.now() - rec.at <= 15000) {
      await this.ctx.storage.setAlarm(rec.at + 15500)
      return
    }
    const run = await this.env.DB.prepare(
      "SELECT * FROM runs WHERE id=? AND status='active'",
    )
      .bind(rec.tag)
      .first()
    if (run)
      await this.fetch(
        new Request('https://arena/finish', {
          method: 'POST',
          body: JSON.stringify({ run, action: 'stop' }),
        }),
      )
    else await this.ctx.storage.deleteAll()
  }
}
