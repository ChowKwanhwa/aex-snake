import React, { useEffect, useRef, useState } from 'react'
import { Zap, X, Shield, Target } from 'lucide-react'
import { E, encode, create, step, summary } from '../shared/sim'
import { levels, levelOf } from '../shared/rules'
import { useApp, api, beep, names, skins } from './lib'
const TAU = Math.PI * 2
function paint(
  ctx: CanvasRenderingContext2D,
  s: any,
  w: number,
  h: number,
  color: string,
  particles: any[],
) {
  const p = s.snakes[0],
    zoom = Math.min(1.8, Math.max(0.83, Math.min(w, h) / 475))
  ctx.save()
  ctx.translate(w / 2, h / 2)
  ctx.scale(zoom, zoom)
  ctx.translate(-p.x, -p.y)
  const viewW = w / 2 / zoom,
    viewH = h / 2 / zoom
  const circ = (x: number, y: number, r: number, col: any) => {
    ctx.fillStyle = col
    ctx.beginPath()
    ctx.arc(x, y, r, 0, TAU)
    ctx.fill()
  }
  const ball = (x: number, y: number, r: number, c: string) => {
    const g = ctx.createRadialGradient(x - r * 0.38, y - r * 0.52, 0.2, x, y, r)
    g.addColorStop(0, '#fffef0')
    g.addColorStop(0.27, c)
    g.addColorStop(0.82, c + '99')
    g.addColorStop(1, '#071b1dcc')
    circ(x, y, r, g)
  }
  for (let x = Math.floor((p.x - viewW) / 44) * 44; x < p.x + viewW; x += 44)
    for (let y = Math.floor((p.y - viewH) / 44) * 44; y < p.y + viewH; y += 44)
      circ(x, y, 1.55, '#44857970')
  for (const f of E.allFood(s)) {
    if (Math.abs(f.x - p.x) > viewW + 20 || Math.abs(f.y - p.y) > viewH + 20)
      continue
    const c =
      f.kind === 'coin'
        ? '#ffc659'
        : f.kind === 'crystal'
          ? '#c79aff'
          : f.kind === 'berry'
            ? '#ff8a75'
            : f.kind === 'spark'
              ? ['#73ffe7', '#c9fe62', '#ffdf81'][f.tint % 3]
              : f.color
    circ(f.x, f.y, f.r * 1.9, c + '19')
    ball(f.x, f.y, f.r, c)
    if (f.kind === 'coin' || f.kind === 'armor') {
      ctx.fillStyle = '#183736'
      ctx.font = 'bold 12px sans-serif'
      ctx.textAlign = 'center'
      ctx.fillText(f.kind === 'coin' ? 'A' : '◆', f.x, f.y + 4)
    }
  }
  for (const q of s.snakes.slice().reverse()) {
    if (!q.alive && q.id) continue
    const c = [color, '#ff806e', '#61dfff', '#c6a4ff', '#30e7ac'][q.id],
      r = E.size(q)
    ctx.lineWidth = 2
    for (let i = q.tail.length - 1; i >= 0; i--) {
      const a = q.tail[i],
        z = r * Math.min(1, 0.35 + (q.tail.length - i) * 0.045)
      if (i % 2 === 0) {
        circ(a.x, a.y, z + 1, '#00221e')
        ball(a.x, a.y, z, i % 10 === 0 ? '#ffe3a4' : c)
      }
    }
    if (q.shield > 0 || (!q.id && s.armorUntil > s.t)) {
      circ(q.x, q.y, r + 11, c + '25')
      ctx.strokeStyle = c
      ctx.stroke()
    }
    ctx.save()
    ctx.translate(q.x, q.y)
    ctx.rotate(q.angle)
    ball(0, 0, r + 2, c)
    for (const side of [-1, 1]) {
      circ(3, r * 0.52 * side, 3.6, 'white')
      circ(4, r * 0.52 * side, 2.25, '#0c1c20')
    }
    if (!q.id && s.holdBoost) {
      ctx.strokeStyle = '#ffffffab'
      ctx.beginPath()
      for (let i = -1; i <= 1; i += 2) {
        ctx.moveTo(-6, i * 10)
        ctx.lineTo(-34, i * 10)
      }
      ctx.stroke()
    }
    ctx.restore()
  }
  for (const a of particles) {
    circ(a.x, a.y, Math.max(0, a.life * 3), a.c)
    a.x += a.dx
    a.y += a.dy
    a.life -= 0.05
  }
  ctx.restore()
}
export default function Arena({ run, finish }: any) {
  const { t, me } = useApp(),
    cv = useRef<HTMLCanvasElement>(null),
    boost = useRef(false),
    exit = useRef(false)
  const [hud, set] = useState<any>({ score: 0, time: 60, kos: 0, level: 0 }),
    [sync, status] = useState('')
  useEffect(() => {
    const canvas = cv.current!,
      ctx = canvas.getContext('2d')!,
      s = run.snapshot ? E.restore(run.snapshot) : create(run.seed)
    let tick = run.tick || 0,
      ack = tick,
      last = run.last ?? 16384,
      turns = run.turns || 0,
      aim = s.snakes[0].angle,
      alive = true,
      ending = false,
      pending = false,
      raf = 0
    const queue: number[] = [],
      fx: any[] = [],
      keys = new Set<string>(),
      before =
        performance.now() - Math.max(0, (run.elapsed || 0) - (tick * 1000) / 60)
    let w = 0,
      h = 0,
      joystick: any = null,
      lv = levelOf(tick, s.score)
    const color =
      skins[
        Math.min(
          Number(localStorage.skin || 0),
          me?.champion
            ? 6
            : Math.max(me?.level || 0, Number(localStorage.unlocked || 0)),
        )
      ] || skins[0]
    function size() {
      w = canvas.clientWidth
      h = canvas.clientHeight
      const d = Math.min(2, devicePixelRatio)
      canvas.width = w * d
      canvas.height = h * d
      ctx.setTransform(d, 0, 0, d, 0, 0)
    }
    function pointer(e: PointerEvent) {
      if (e.type === 'pointerdown') {
        canvas.setPointerCapture(e.pointerId)
        if (e.pointerType === 'mouse') boost.current = true
        else joystick = { x: e.clientX, y: e.clientY }
      }
      if (e.pointerType !== 'mouse' && !joystick) return
      const x = e.clientX - (joystick?.x ?? w / 2),
        y = e.clientY - (joystick?.y ?? h / 2)
      if (Math.hypot(x, y) > 5) aim = Math.atan2(y, x)
    }
    function up() {
      boost.current = false
      joystick = null
    }
    function key(e: KeyboardEvent) {
      if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault()
      if (e.type === 'keydown') keys.add(e.code)
      else keys.delete(e.code)
    }
    size()
    window.addEventListener('resize', size)
    canvas.onpointerdown = canvas.onpointermove = pointer
    canvas.onpointerup = canvas.onpointercancel = up
    window.addEventListener('keydown', key)
    window.addEventListener('keyup', key)
    const done = (result: any) => {
      if (!alive) return
      alive = false
      beep(240, 0.18)
      finish({ id: run.id, ...result, official: !!run.id })
    }
    let failAt = 0
    async function flush() {
      if (!alive || pending) return
      if (!run.id) {
        if (ending) done(summary(tick, s, turns))
        return
      }
      if (!ending && queue.length < 90) return
      pending = true
      try {
        const data = queue.slice(0, 720)
        const reply = await api(data.length ? 'game/step' : 'game/stop', {
          from: ack,
          data,
          id: run.id,
        })
        if (reply.done) {
          done(reply)
          return
        }
        if (reply.tick < ack || reply.tick > tick) throw Error('sync')
        queue.splice(0, reply.tick - ack)
        ack = reply.tick
        failAt = 0
        status('')
      } catch {
        failAt ||= performance.now()
        if (performance.now() - failAt > 15000) {
          done({ ...summary(tick, s, turns), offline: true })
          return
        }
        status(t('正在重新连接', 'Reconnecting'))
        await new Promise((resolve) => setTimeout(resolve, 950))
      } finally {
        pending = false
        if (ending && alive) void flush()
      }
    }
    function frame(now: number) {
      if (!alive) return
      const target = Math.min(
        3600,
        Math.floor((now - before) * 0.06) + (run.tick || 0),
      )
      const x =
          Number(keys.has('ArrowRight') || keys.has('KeyD')) -
          Number(keys.has('ArrowLeft') || keys.has('KeyA')),
        y =
          Number(keys.has('ArrowDown') || keys.has('KeyS')) -
          Number(keys.has('ArrowUp') || keys.has('KeyW'))
      if (x || y) aim = Math.atan2(y, x)
      while (!s.ended && tick < target && !exit.current) {
        const i = encode(aim, boost.current || keys.has('Space'))
        if (Math.abs((i & 65535) - (last & 65535)) > 400) turns++
        last = i
        if (run.id) queue.push(i)
        const events = step(s, i)
        tick++
        for (const ev of events)
          if (['eat', 'ko', 'coin', 'armor'].includes(ev.type)) {
            beep(ev.type === 'ko' ? 380 : 620 + (s.eaten % 5) * 70)
            for (let j = 0; j < 7; j++)
              fx.push({
                x: s.snakes[0].x,
                y: s.snakes[0].y,
                life: 1,
                c: '#fee89f',
                dx: Math.random() * 5 - 2.5,
                dy: Math.random() * 5 - 2.5,
              })
          }
      }
      const next = levelOf(tick, s.score)
      if (next > lv) {
        beep(1050, 0.22)
        lv = next
      }
      set({
        score: s.score,
        kos: s.kos,
        level: lv,
        time: 60 - Math.floor(tick / 60),
        shield: Math.ceil(s.snakes[0].shield),
        boost: s.holdBoost,
      })
      ctx.clearRect(0, 0, w, h)
      while (fx[0]?.life <= 0) fx.shift()
      paint(ctx, s, w, h, color, fx)
      if (joystick) {
        ctx.beginPath()
        ctx.arc(joystick.x, joystick.y, 38, 0, TAU)
        ctx.fillStyle = '#d8ffe524'
        ctx.fill()
        ctx.beginPath()
        ctx.arc(
          joystick.x + Math.cos(aim) * 26,
          joystick.y + Math.sin(aim) * 26,
          14,
          0,
          TAU,
        )
        ctx.fillStyle = '#e0ffc699'
        ctx.fill()
      }
      ending = exit.current || s.ended || tick >= 3600
      if (ending) status(t('结算中', 'Finishing'))
      void flush()
      if (!ending) raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
    return () => {
      alive = false
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', size)
      window.removeEventListener('keydown', key)
      window.removeEventListener('keyup', key)
    }
  }, [])
  return (
    <div className="arena">
      <canvas ref={cv} />
      <div className="hud">
        <button aria-label="Exit" onClick={() => (exit.current = true)}>
          <X />
        </button>
        <strong>{hud.score}</strong>
        <span>{hud.time}s</span>
        <small>
          <Target size={16} />
          {hud.kos}
        </small>
      </div>
      <div className="goal">
        {hud.level < 5 ? (
          <>
            {t(...names[hud.level])}　{levels[hud.level][0]}s /{' '}
            {levels[hud.level][1]} {t('分', 'pts')}
          </>
        ) : (
          t('全关通过', 'All stages cleared')
        )}
      </div>
      {hud.shield > 0 && (
        <div className="shield">
          <Shield size={18} />
          {hud.shield}s　
          {t('拖动转向 · 长按闪电冲刺', 'Drag to steer · Hold bolt to sprint')}
        </div>
      )}
      <button
        className={'dash ' + (hud.boost ? 'held' : '')}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId)
          boost.current = true
        }}
        onPointerUp={() => (boost.current = false)}
        onPointerCancel={() => (boost.current = false)}
      >
        <Zap fill="currentColor" />
      </button>
      {sync && <div className="sync">{sync}</div>}
    </div>
  )
}
