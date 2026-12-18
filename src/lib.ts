import { createContext, useContext } from 'react'
export const tg = __MINI__ ? (window as any).Telegram?.WebApp : null
export const params = new URLSearchParams(location.search)
if (params.get('ref')?.match(/^[a-f0-9]{12}$/) && !localStorage.ref)
  localStorage.ref = params.get('ref')
export const device =
  localStorage.device || (localStorage.device = crypto.randomUUID())
export const app = createContext<any>({})
export const useApp = () => useContext(app)
export async function api(path: string, b?: any) {
  const res = await fetch('/api/' + path, {
    headers: {
      'content-type': 'application/json',
      Authorization: 'Bearer ' + (localStorage.session || ''),
    },
    method: b ? 'POST' : 'GET',
    body: b ? JSON.stringify(b) : undefined,
    signal: AbortSignal.timeout(12000),
  })
  const x: any = await res.json()
  if (x.error || !res.ok) throw Error(x.error || 'server')
  return x
}
export const names = [
  ['初次觉醒', 'Awakening'],
  ['能量收集', 'Gather light'],
  ['迅速成长', 'Growth'],
  ['竞技猎手', 'Hunter'],
  ['终极进化', 'Ascension'],
]
export const tasks = [
  ['完成一局有效比赛', 'Complete a qualifying run'],
  ['完成三局有效比赛', 'Qualify three times'],
  ['单局达到 500 分', 'Score 500 in one run'],
  ['累计击败三个对手', 'Defeat three rivals'],
  ['本周活跃三天', 'Play on three days'],
  ['本周活跃五天', 'Play on five days'],
  ['本周全勤', 'Play all seven days'],
]
export const skins = [
  '#cdff56',
  '#66eeff',
  '#ffc951',
  '#fe8cab',
  '#beb0ff',
  '#ffedba',
  '#ffffff',
]
export const pools = [
  ['游戏通关', 'Stages'],
  ['活跃任务', 'Activity'],
  ['竞技排名', 'Rank'],
  ['邀请好友', 'Invites'],
  ['社区探索', 'Community'],
]
export function shareLink(me: any) {
  return __MINI__
    ? 'https://t.me/AEXSnakeBot/play?startapp=' + me.ref
    : location.origin + '/?ref=' + me.ref
}
export const localize =
  (lang: string, convert: any) => (zh: string, en: string) =>
    lang === 'en' ? en : lang === 'tw' ? convert(zh) : zh
let ac: AudioContext
export function beep(f = 700, d = 0.065) {
  if (localStorage.mute === '1') return
  try {
    ac ||= new AudioContext()
    if (ac.state === 'suspended') ac.resume()
    const src = ac.createOscillator(),
      vol = ac.createGain()
    src.frequency.value = f
    src.frequency.exponentialRampToValueAtTime(f * 1.35, ac.currentTime + d)
    vol.gain.value = 0.036
    vol.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + d)
    src.connect(vol)
    vol.connect(ac.destination)
    src.start()
    src.stop(ac.currentTime + d)
  } catch {}
}
