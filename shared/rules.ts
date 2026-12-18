export const DAY = 86400000
export const levels = [
  [5, 120, 100],
  [10, 300, 200],
  [20, 600, 300],
  [40, 1200, 500],
  [60, 1800, 900],
]
export const milestones = [
  [3, 200],
  [5, 400],
  [10, 1000],
  [20, 2000],
  [50, 5000],
]
export const daily = [20, 30, 30, 20],
  weekly = [100, 150, 200],
  quotas = [30, 20, 25, 20, 5]
export const dayAt = (now: number) => Math.floor((now + 28800000) / DAY)
export function period(c: any, now = Date.now(), mini = false) {
  const d = dayAt(now),
    start = mini ? Math.floor((d - 4) / 28) * 28 + 4 : c?.start,
    official = !mini && !!c && d >= start
  const day = mini || official ? Math.min(27, d - start) : ((d % 28) + 28) % 28
  return {
    id: mini
      ? 'play' + start
      : official
        ? 'genesis'
        : 'trial' + Math.floor(d / 28),
    day,
    week: Math.floor(day / 7),
    live: official && d < start + 28,
    official,
    start,
    end: (start + 28) * DAY - 28800000,
    review: official && d >= start + 28 && d < start + 31,
    closed: official && d >= start + 28,
  }
}
export const rankWeight = (n: number) =>
  n < 1
    ? 0
    : n === 1
      ? 100
      : n === 2
        ? 70
        : n === 3
          ? 50
          : n <= 10
            ? 30
            : n <= 30
              ? 11
              : n <= 100
                ? 5
                : 0
export const levelOf = (ticks: number, score: number) =>
  levels.filter(([s, p]) => ticks >= s * 60 && score >= p).length
export function formatUnits(n: bigint, d: number) {
  let s = n.toString().padStart(d + 1, '0')
  return d ? (s.slice(0, -d) + '.' + s.slice(-d)).replace(/\.?0+$/, '') : s
}
export function budget(c: any) {
  if (!c) return 0n
  return BigInt(c.pool) * 10n ** BigInt(c.decimals)
}
export const taskCodes = (d: any) => [
  d.plays >= 1,
  d.plays >= 3,
  d.best >= 500,
  d.kills >= 3,
]
export const weekChecks = (n: number) => [3, 5, 7].map((t) => n >= t)
export function quizPay(k: string, week: number) {
  return ['aex', 'axon', 'safe', 'guide', 'week' + week].includes(k)
    ? k === 'guide'
      ? 50
      : 100
    : 0
}
export function calculate(
  users: any[],
  days: any[],
  credits: any[],
  pool = 0n,
) {
  const people = new Map<string, any>()
  for (const u of users) {
    if (u.flag === 'ban') continue
    people.set(u.id, {
      ...u,
      days: [],
      keys: [],
      friends: [],
      ledger: [],
      pts: [0, 0, 0, 0, 0],
      units: [0n, 0n, 0n, 0n, 0n],
      ranks: [],
      best: 0,
      level: 0,
    })
  }
  function add(p: any, index: number, key: string, points: number) {
    p.ledger.push({ index, key, points })
    p.pts[index] += points
  }
  for (const d of days) {
    const p = people.get(d.uid)
    if (!p) continue
    p.days.push(d)
    p.best = Math.max(p.best, d.best)
    taskCodes(d).forEach((yes, i) => {
      if (yes) add(p, 1, 'd' + (d.day + 1) + '-' + i, daily[i])
    })
  }
  for (const c of credits) {
    const p = people.get(c.uid)
    if (!p) continue
    p.keys.push(c.task)
    if (c.task.startsWith('lv'))
      p.level = Math.max(p.level, Number(c.task.slice(2)))
    add(p, c.task.startsWith('lv') ? 0 : 4, c.task, c.points)
  }
  const list = [...people.values()]
  for (const p of list) {
    const parent = people.get(p.parent)
    if (parent && p.parent !== p.id && p.level >= 2) {
      const second = p.days.slice().sort((a, b) => a.day - b.day)[1]
      parent.friends.push({
        id: p.id,
        name: p.name,
        at: second?.at || 0,
        full: p.level === 5,
      })
    }
  }
  for (const p of list) {
    p.friends.sort(
      (a, b) =>
        (a.at || Infinity) - (b.at || Infinity) || a.id.localeCompare(b.id),
    )
    const valid = p.friends.filter((f) => f.at).slice(0, 50)
    p.count = valid.length
    valid.forEach((f, i) => {
      add(p, 3, 'invite' + (i + 1), 250 + (f.full ? 250 : 0))
      add(people.get(f.id), 3, 'friend', 100 + (f.full ? 100 : 0))
    })
    for (const [n, v] of milestones) if (p.count >= n) add(p, 3, 'bonus' + n, v)
  }
  const boards: any[][] = []
  for (let w = 0; w < 4; w++) {
    const rows: any[] = []
    for (const p of list) {
      const ds = p.days
        .filter((x) => Math.floor(x.day / 7) === w)
        .sort((a, b) => b.best - a.best || b.kos - a.kos || a.at - b.at)
      if (!ds.length) continue
      weekChecks(ds.length).forEach((yes, i) => {
        if (yes) add(p, 1, 'w' + (w + 1) + '-' + i, weekly[i])
      })
      const top = ds.slice(0, 3),
        last = top.slice().sort((a, b) => b.at - a.at)[0]
      rows.push({
        id: p.id,
        name: p.name,
        score: top.reduce((s, x) => s + x.best, 0),
        best: ds[0].best,
        kos: top.reduce((s, x) => s + x.kos, 0),
        at: last.at,
        rid: last.rid,
      })
    }
    rows.sort(
      (a, b) =>
        b.score - a.score ||
        b.best - a.best ||
        b.kos - a.kos ||
        a.at - b.at ||
        a.rid.localeCompare(b.rid),
    )
    rows.forEach((r, i) => {
      const p = people.get(r.id)
      p.ranks[w] = i + 1
      p.units[2] += (pool * 25n * BigInt(rankWeight(i + 1))) / 400000n
      p.total = (p.total || 0) + r.score
    })
    boards.push(rows)
  }
  boards.push(
    list
      .filter((x) => x.total)
      .map((x) => ({ id: x.id, name: x.name, score: x.total, best: x.best }))
      .sort(
        (a, b) =>
          b.score - a.score || b.best - a.best || a.id.localeCompare(b.id),
      ),
  )
  // Keep competitive ranks at indices 0–4. The two social boards never allocate prizes.
  for (const p of list) p.points = p.pts.reduce((n, v) => n + v, 0)
  for (const key of ['points', 'count']) {
    boards.push(
      list
        .filter((x) => x[key] > 0)
        .map((x) => ({ id: x.id, name: x.name, score: x[key], best: x.best }))
        .sort(
          (a, b) =>
            b.score - a.score || b.best - a.best || a.id.localeCompare(b.id),
        ),
    )
  }
  const totals = quotas.map((_, i) => list.reduce((s, x) => s + x.pts[i], 0))
  for (const p of list) {
    quotas.forEach((v, i) => {
      if (i === 2 || !totals[i]) return
      const pot = (pool * BigInt(v)) / 100n,
        share = (pot * BigInt(p.pts[i])) / BigInt(totals[i])
      p.units[i] = share > pot / 100n ? pot / 100n : share
    })
    p.sum = p.units.reduce((a, b) => a + b, 0n)
  }
  return { people, list, boards, totals }
}
