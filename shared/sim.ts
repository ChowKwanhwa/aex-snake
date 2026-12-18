import './engine.js'
import { levelOf } from './rules.ts'
export const E = (globalThis as any).SnakeAuthorityEngine
export const create = (seed: number) => {
  const s = E.create({
    seed,
    ai: 4,
    movement: true,
    combat: true,
    armor: true,
    escape: true,
  })
  s.snakes[0].shield = 5
  return s
}
export const step = (s: any, input: number) =>
  E.step(s, 1 / 60, {
    target: (((input & 65535) / 65535) * 2 - 1) * Math.PI,
    boost: input >= 65536,
  })
export const encode = (angle: number, boost: boolean) =>
  Math.round(
    (Math.atan2(Math.sin(angle), Math.cos(angle)) / Math.PI + 1) * 32767.5,
  ) + (boost ? 65536 : 0)
export const valid = (tick: number, s: any, turns: number) =>
  levelOf(tick, s.score) > 0 && turns >= 2
export const summary = (tick: number, s: any, turns: number) => ({
  score: s.score,
  kos: s.kos,
  ticks: tick,
  level: levelOf(tick, s.score),
  valid: valid(tick, s, turns),
})
