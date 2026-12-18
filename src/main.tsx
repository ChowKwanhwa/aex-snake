import React, { useState, useEffect, useRef } from 'react'
import { createRoot } from 'react-dom/client'
import {
  Trophy,
  Users,
  Play,
  Gamepad2,
  Gift,
  Flag,
  Volume2,
  VolumeX,
  UserRound,
  Languages,
  X,
  ChevronRight,
  Check,
  Lock,
  BookOpen,
  Copy,
  Crown,
  Share2,
  Download,
  Medal,
  Zap,
  ArrowLeft,
} from 'lucide-react'
import {
  app,
  tg,
  params,
  api,
  device,
  useApp,
  beep,
  names,
  skins,
  tasks,
  shareLink,
  localize,
} from './lib'
import { Login, Explore, Rewards } from './Web'
import axonMark from './axon.svg'
import Arena from './Arena'
import Result from './Result'
import {
  levels,
  weekly,
  daily,
  milestones,
  taskCodes,
  weekChecks,
  rankWeight,
} from '../shared/rules'
import '@fontsource/space-grotesk/latin-600.css'
import '@fontsource/barlow-condensed/latin-800-italic.css'
import './style.css'
let convert = (x: string) => x
const mini = __MINI__
function Hero() {
  const { t, me, launch, go, p, data, modal, busy } = useApp()
  const [now, clock] = useState(Date.now())
  useEffect(() => {
    const id = setInterval(() => clock(Date.now()), 1000)
    return () => clearInterval(id)
  }, [])
  const timer = p.live
    ? p.end
    : data.config && !p.official
      ? p.end - 28 * 864e5
      : 0
  const left = Math.max(0, Math.floor((timer - now) / 1000))
  const ranked = me && !p.closed && (me.slots < 5 || me.active)
  return (
    <>
      <section className="hero">
        <div className="scene" aria-hidden="true">
          <div className="seal" />
          <div className="orbit" />
          <div className="orbit small" />
          <div className="spheres">
            {Array.from({ length: 27 }, (_, i) => {
              const a = ((i * 7 + 20) * Math.PI) / 180
              return (
                <i
                  key={i}
                  className={i % 5 === 0 ? 'gold' : ''}
                  style={{
                    left: 50 + 47 * Math.cos(a) + '%',
                    top: 50 + 44 * Math.sin(a) + '%',
                    width: 9 - i * 0.24 + '%',
                  }}
                />
              )
            })}
          </div>
          <img src="/adult-leap.webp" alt="" fetchPriority="high" />
          <div className="token">
            <img src={__MINI__ ? '/bell-paper.svg' : axonMark} />
          </div>
          <div className="token b">
            <img src={__MINI__ ? '/bell-paper.svg' : axonMark} />
          </div>
          <span className="glint g1">✦</span>
          <span className="glint g2">✦</span>
        </div>
        <div className="lead">
          <div className="live">
            <i />
            {mini
              ? t('每周荣誉挑战', 'Weekly challenge')
              : p.live
                ? t('创世赛季进行中', 'Genesis season')
                : p.closed
                  ? t('赛季已结束', 'Season ended')
                  : t('创世赛季 · 公开试玩', 'Genesis · Open practice')}
          </div>
          <h1>AEX SNAKE</h1>
          <p>
            {t(
              '60 秒生存挑战。吞噬光点，突破五关。',
              'Collect light. Clear five stages. Survive 60 seconds.',
            )}
          </p>
          {!mini && (
            <div className="pool">
              <span>{t('赛季奖池', 'Season pool')}</span>
              <b>
                {data.config
                  ? Number(data.config.pool).toLocaleString('en-US') + ' AXON'
                  : t('AXON · 待公布', 'AXON · TBA')}
              </b>
            </div>
          )}
          {timer > 0 && (
            <small>
              {p.live ? t('距结束 ', 'Ends in ') : t('距开赛 ', 'Opens in ')}
              {Math.floor(left / 86400)}d{' '}
              {new Date(left * 1000).toISOString().slice(11, 19)}
            </small>
          )}
          <div className="actions">
            <button
              className="primary"
              disabled={busy}
              onClick={() => launch(!!ranked)}
            >
              <Play size={20} fill="currentColor" />
              {busy
                ? '…'
                : ranked
                  ? me.active
                    ? t('恢复挑战', 'Resume')
                    : t('开始挑战', 'Play ranked')
                  : t('开始练习', 'Play now')}
            </button>
            <button onClick={() => modal('help')}>
              <BookOpen size={18} />
              {t('玩法', 'Rules')}
            </button>
          </div>
          <div className="note">
            {ranked ? (
              <>
                {t('今日剩余 ', 'Runs left ')}
                {Math.max(0, 5 - me.slots)} / 5{' '}
                <button onClick={() => launch(false)}>
                  {t('无限练习', 'Practice')}
                </button>
              </>
            ) : !me ? (
              mini ? (
                t('在 Telegram 中参与荣誉挑战', 'Play ranked inside Telegram')
              ) : (
                <button onClick={() => modal('login')}>
                  {t('连接钱包参加挑战榜', 'Connect wallet for ranked play')}{' '}
                  <ChevronRight size={14} />
                </button>
              )
            ) : p.closed ? (
              t('本季比赛已结束', 'Season complete')
            ) : (
              t(
                '今日挑战已结束，可继续练习',
                'Daily runs complete. Practice is open.',
              )
            )}
          </div>
        </div>
      </section>
      <section className="strip">
        {[
          [
            Zap,
            t('最佳单局', 'Personal best'),
            Math.max(Number(localStorage.best || 0), me?.best || 0),
            'rank',
          ],
          [
            Flag,
            t('通关进度', 'Stages'),
            (me?.level || Number(localStorage.unlocked || 0)) + ' / 5',
            'missions',
          ],
          [
            Trophy,
            t('本周排名', 'Weekly rank'),
            me?.ranks?.[p.week] ? '#' + me.ranks[p.week] : '—',
            'rank',
          ],
        ].map(([I, label, v, key]: any) => (
          <button key={label} onClick={() => go(key)}>
            <I />
            <span>
              <small>{label}</small>
              <b>{v}</b>
            </span>
            <ChevronRight />
          </button>
        ))}
      </section>
      {!mini && !p.official && (
        <small className="trial">
          {t(
            '试玩成绩独立记录，正式赛季开始后重新计分。',
            'Trial scores are separate. The season starts with a clean slate.',
          )}
        </small>
      )}
    </>
  )
}
function Missions() {
  const { t, p, me, data } = useApp(),
    level = me?.level ?? Number(localStorage.unlocked || 0)
  const days = me?.days || [],
    checks = taskCodes(days.find((d) => d.day === p.day) || {}).concat(
      weekChecks(days.filter((d) => Math.floor(d.day / 7) === p.week).length),
    )
  return (
    <>
      <p>
        {mini
          ? t('通过关卡解锁新外观。', 'Clear stages to unlock skins.')
          : p.live
            ? t(
                '有效比赛结束后自动入账。',
                'Points are credited automatically.',
              )
            : t(
                '赛季奖励预览。试玩可解锁外观。',
                'Season reward preview. Unlock skins in practice.',
              )}
      </p>
      <div className="stages">
        {levels.map(([s, n, v], i) => (
          <div key={i} className={level > i ? 'cleared' : ''}>
            <small>
              0{i + 1} {level > i ? <Check /> : <Flag />}
            </small>
            <strong>{t(...names[i])}</strong>
            <span>
              {s}s · {n} {t('分', 'pts')}
            </span>
            <b>
              +{data.config?.firstClear?.[i] ?? v}{' '}
              {mini ? t('分', 'pts') : 'AP'}
            </b>
          </div>
        ))}
      </div>
      <h3>{t('每日挑战', 'Daily challenges')}</h3>
      {tasks.map((x, i) => (
        <React.Fragment key={i}>
          {i === 4 && <h3>{t('每周挑战', 'Weekly challenges')}</h3>}
          <div className="line">
            <span className={checks[i] ? 'accent' : ''}>
              {checks[i] ? <Check /> : <Medal />}
              {t(...x)}
            </span>
            <b>
              +{[...daily, ...weekly][i]} {mini ? t('分', 'pts') : 'AP'}
            </b>
          </div>
        </React.Fragment>
      ))}
      {!__MINI__ && <Explore />}
    </>
  )
}
function Rank() {
  const { t, data, refresh, p, me, toast } = useApp()
  const rows = data.rows || [],
    board = data.board ?? p.week,
    invites = board === 6,
    points = board === 5,
    racing = board < 5
  const unit = invites
    ? t('人', 'friends')
    : points && !mini
      ? 'AP'
      : t('分', 'pts')
  const choose = (i: number) =>
    refresh(i).catch(() =>
      toast(t('榜单加载失败，请重试。', 'Unable to load standings. Retry.')),
    )
  return (
    <>
      <div className="tabs leaderboard-switch">
        {[
          [p.week, Trophy, t('竞技榜', 'Score')],
          [5, Zap, t('积分榜', 'Points')],
          [6, Users, t('邀请榜', 'Invites')],
        ].map(([k, Icon, name]: any) => {
          const active = k < 5 ? racing : k === board
          return (
            <button
              key={k}
              aria-pressed={active}
              className={active ? 'selected' : ''}
              onClick={() => choose(k)}
            >
              <Icon />
              {name}
            </button>
          )
        })}
      </div>
      {racing && (
        <div className="tabs periods">
          {[0, 1, 2, 3, 4].map((i) => (
            <button
              key={i}
              disabled={i < 4 && i > p.week}
              className={board === i ? 'selected' : ''}
              onClick={() => choose(i)}
            >
              {i === 4 ? t('总榜', 'All') : t('周 ', 'W') + (i + 1)}
            </button>
          ))}
        </div>
      )}
      <p>
        {invites
          ? t(
              '按本期有效直邀人数排名。好友通过第二关并在两个不同日期完成有效挑战后计入，最多 50 人。',
              'Ranked by qualified direct invites this season. Friends must clear stage two and qualify on two different days. Up to 50 count.',
            )
          : points
            ? mini
              ? t(
                  '本期荣誉积分来自首次通关、活跃任务和有效邀请。',
                  'Honor points come from first clears, activity and qualified invites.',
                )
              : p.official
                ? t(
                    '累计本季所有任务积分。空投按各奖池贡献与竞技周榜分别计算。',
                    'Total season AP. Each pool and weekly competition is settled separately.',
                  )
                : t(
                    '按累计试玩积分排名。正式赛季开始时重新计分。',
                    'Ranks by trial AP. The official season starts at zero.',
                  )
            : t(
                '每周取三个不同日期的最佳成绩相加，总榜累计四周。',
                'Each week counts your best three daily scores. The full standings combine all four weeks.',
              )}
        {!racing &&
          t(
            ' 同分时单局最高分优先。',
            ' Ties favor the higher single-run score.',
          )}
      </p>
      {me && (
        <div className="line me rankSelf">
          <span>
            <UserRound />
            {t('我的排名', 'My rank')} {me.rank ? '#' + me.rank : '—'}
          </span>
          <b>
            {me.boardScore || 0} {unit}
          </b>
        </div>
      )}
      {rows.length ? (
        <>
          <div className="podium">
            {[1, 0, 2]
              .filter((i) => rows[i])
              .map((i) => (
                <div key={i} className={'pos' + i}>
                  <Crown />
                  <small>0{i + 1}</small>
                  {rows[i].name}
                  <b>
                    {rows[i].score} <small>{unit}</small>
                  </b>
                </div>
              ))}
          </div>
          {rows.slice(3).map((x, i) => (
            <div key={i} className="line">
              <span>
                #{i + 4}　{x.name}
              </span>
              <b>
                {x.score} {unit}
              </b>
            </div>
          ))}
        </>
      ) : (
        <div className="empty">
          <img src="/hatchling.webp" />
          <p>
            {invites
              ? t(
                  '邀请好友完成挑战，争取第一个上榜。',
                  'Invite a friend to claim the first spot.',
                )
              : points
                ? t(
                    '完成首次通关或活跃任务即可上榜。',
                    'Clear a stage or complete an activity to join.',
                  )
                : t(
                    '榜单虚位以待，完成有效挑战即可上榜。',
                    'Be the first to finish a qualifying run.',
                  )}
          </p>
        </div>
      )}
      {!mini && racing && (
        <>
          <h3>{t('周榜前 100 名', 'Weekly top 100')}</h3>
          {[[1], [2], [3], [4, 10], [11, 30], [31, 100]].map((x) => (
            <div key={x[0]} className="line">
              #{x.join(' – ')}
              <b>
                {rankWeight(x[0]) / 10}% {t('周奖池 / 人', 'per player')}
              </b>
            </div>
          ))}
        </>
      )}
    </>
  )
}
function Invite() {
  const { me, t, modal, toast, go, p } = useApp(),
    [qr, set] = useState(''),
    url = me?.ref ? shareLink(me) : ''
  const opener = me?.best
    ? t(
        '我在 AEX Snake 拿到了 ' + me.best + ' 分，你能超过我吗？',
        'I scored ' + me.best + ' in AEX Snake. Can you beat it?',
      )
    : t(
        '来和我比一局 AEX Snake，看看谁能先闯过五关！',
        'Race me in AEX Snake! Who can clear all five stages first?',
      )
  const caption =
    '🐍 ' +
    opener +
    '\n\n' +
    t(
      '每局 60 秒，吃光点、躲围堵，找准时机冲刺反超。',
      '60 seconds. Collect orbs, dodge rivals and sprint past them.',
    ) +
    (!mini && p.live
      ? t(
          ' 完成挑战，赢取 AP，参与 AXON 空投。',
          ' Complete challenges for AP toward the AXON airdrop.',
        )
      : t(' 点开链接就能玩。', ' Tap the link to play.'))
  const fullText = caption + '\n\n' + url
  useEffect(() => {
    if (url)
      import('qrcode')
        .then((m) =>
          m.default.toDataURL(url, {
            width: 400,
            margin: 2,
            color: { dark: '#083e36', light: '#fff8dc' },
          }),
        )
        .then(set)
  }, [url])
  async function poster() {
    const c = document.createElement('canvas')
    c.width = 900
    c.height = 1230
    const g = c.getContext('2d')!
    g.fillStyle = '#06332c'
    g.fillRect(0, 0, 900, 1230)
    g.textAlign = 'center'
    g.fillStyle = '#fff2cb'
    g.font = 'italic 800 140px Barlow Condensed'
    g.fillText('AEX SNAKE', 450, 166)
    for (const [src, x, y, w] of [
      ['/adult-leap.webp', 170, 190, 560],
      [qr, 290, 770, 320],
    ] as any[]) {
      const img = new Image()
      img.src = src
      await img.decode()
      g.drawImage(img, x, y, w, w)
    }
    g.font = '600 32px Space Grotesk'
    g.fillText(
      t('扫码挑战 · 60 秒生存赛', 'Scan to play · 60 seconds'),
      450,
      1170,
    )
    const a = document.createElement('a')
    a.href = c.toDataURL()
    a.download = 'AEX-Snake.png'
    a.click()
  }
  return (
    <>
      <div className="invite">
        <img src="/final.webp" />
        <div>
          <h2>{t('一起挑战 60 秒', 'Challenge a friend')}</h2>
          {url ? (
            <>
              <p className="invitation-text">{caption}</p>
              <small>{url}</small>
              <div className="actions">
                <button
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(fullText)
                      toast(t('已复制', 'Copied'))
                    } catch {
                      prompt(t('复制邀请', 'Copy invite'), fullText)
                    }
                  }}
                >
                  <Copy />
                  {t('复制邀请', 'Copy invite')}
                </button>
                <button
                  onClick={() => {
                    const link =
                      'https://t.me/share/url?url=' +
                      encodeURIComponent(url) +
                      '&text=' +
                      encodeURIComponent(caption)
                    if (tg?.openTelegramLink && mini) tg.openTelegramLink(link)
                    else window.open(link, '_blank', 'noopener')
                  }}
                >
                  <Share2 />
                  Telegram
                </button>
              </div>
              {qr && (
                <button onClick={poster}>
                  <Download />
                  {t('下载邀请海报', 'Download invite')}
                </button>
              )}
            </>
          ) : (
            <button onClick={() => modal('login')}>
              {t('登录获取链接', 'Sign in for your link')}
            </button>
          )}
        </div>
        {qr && <img className="qr" src={qr} />}
      </div>
      <button className="line inviteBoard" onClick={() => go('rank', 6)}>
        <span>
          <Users />
          {t('有效邀请', 'Qualified invites')} · {me?.count || 0} / 50
        </span>
        <b>{t('邀请榜', 'Invite ranks')} ›</b>
      </button>
      <h3>
        {t('好友进度', 'Friends')} · {me?.invited || 0}
      </h3>
      {me?.friends?.map((x, i) => (
        <div key={i} className="line">
          {x.name}
          <b>{x.full ? '5/5' : x.at ? t('已回访', 'Returned') : '2/5'}</b>
        </div>
      ))}
      {!mini && (
        <>
          <p>
            {t(
              '仅限正式赛季。好友通过第二关并在另一自然日完成有效比赛后，双方解锁奖励。每人最多计入 50 位直邀好友。',
              'Season only. Clear stage two and return for a qualifying run on another day. Up to 50 direct referrals.',
            )}
          </p>
          <div className="line">
            {t('好友任务', 'Milestone')}
            <small>{t('邀请人 / 好友', 'You / friend')}</small>
          </div>
          {[
            [t('通过第二关', 'Stage two'), 100, 50],
            [t('次日或之后回访', 'Return'), 150, 50],
            [t('全部通关', 'All stages'), 250, 100],
          ].map(([s, a, b]) => (
            <div key={s} className="line">
              {s}
              <b>
                {a} / {b} AP
              </b>
            </div>
          ))}
          <h3>{t('邀请里程碑', 'Milestones')}</h3>
          {milestones.map(([n, v]) => (
            <div className="line" key={n}>
              {Math.min(n, me?.count || 0)} / {n}
              <b>+{v} AP</b>
            </div>
          ))}
        </>
      )}
    </>
  )
}
function Profile() {
  const { t, me, modal, toast, refresh } = useApp(),
    [skin, set] = useState(Number(localStorage.skin || 0))
  return (
    <>
      <h3>{me?.name || t('练习玩家', 'Guest')}</h3>
      <small>{me?.address}</small>
      {me ? (
        <button
          onClick={async () => {
            const name = prompt(
              t('输入昵称，2–18 个字符', 'Name, 2–18 characters'),
              me.name,
            )
            if (name)
              try {
                await api('profile', { name })
                await refresh()
              } catch {
                toast(t('请使用字母、汉字或数字', 'Use letters or numbers'))
              }
          }}
        >
          {t('修改昵称', 'Edit name')}
        </button>
      ) : (
        <button onClick={() => modal('login')}>{t('登录', 'Sign in')}</button>
      )}
      <h3>{t('我的外观', 'My skins')}</h3>
      <div className="skins">
        {skins.map((c, i) => {
          const locked =
            i === 6
              ? !me?.champion
              : i > Math.max(me?.level || 0, Number(localStorage.unlocked || 0))
          return (
            <button
              key={c}
              disabled={locked}
              style={{ background: c }}
              onClick={() => {
                localStorage.skin = i
                set(i)
              }}
            >
              {locked ? <Lock /> : skin === i ? <Check /> : i}
            </button>
          )
        })}
      </div>
      <p>
        {t('每通过一关解锁一种新配色。', 'Each stage unlocks a new color.')}
      </p>
      {!mini && me && (
        <button
          onClick={async () => {
            await api('logout', {}).catch(() => {})
            delete localStorage.session
            location.reload()
          }}
        >
          {t('断开连接', 'Disconnect')}
        </button>
      )}
    </>
  )
}
function Rules() {
  const { t } = useApp()
  return (
    <>
      <h2>{t('比赛规则', 'How to play')}</h2>
      <p>
        {t(
          '拖动转向，长按闪电冲刺。电脑可用鼠标或方向键控制，按空格加速。',
          'Drag to steer. Hold the bolt to sprint. On desktop, use mouse or arrows and Space.',
        )}
      </p>
      <p>
        {t(
          '光点 +10，红果 +24，晶体 +55，拦截对手 +75，拾取掉落物 +32。护盾保护 10 秒。金币仅作收藏。',
          'Light +10, berries +24, crystals +55, interception +75, drops +32. Shields last 10s. Coins are collectibles.',
        )}
      </p>
      <p>
        {t(
          '每天 5 场挑战，练习不限。至少转向两次，生存 5 秒并达到 120 分才计入榜单。每天北京时间零点重置。断线后 15 秒内可恢复，计时继续。',
          'Five ranked runs daily, unlimited practice. Turn at least twice, survive 5s and score 120 to qualify. Daily reset at 00:00 UTC+8. Rejoin within 15s, clock continues.',
        )}
      </p>
      <p>
        {t(
          '每周取最佳三天的单局最高分。平分时依次比较最高单局、击败数、达成时间及比赛编号。',
          'Best three daily scores count. Ties use best run, knockouts, earliest finish and run ID.',
        )}
      </p>
      {!mini && (
        <p>
          {t(
            '正式赛季共 28 天。异常操作或重复轨迹将进入人工审核。活动记录包括签名地址、游戏操作、邀请关系及设备与网络摘要。',
            'The season lasts 28 days. Suspicious play is reviewed. We record the signed address, inputs, referrals and hashed network and device IDs.',
          )}
        </p>
      )}
    </>
  )
}
function Main() {
  const [lang, language] = useState(
    localStorage.lang ||
      (/zh/i.test(tg?.initDataUnsafe?.user?.language_code || navigator.language)
        ? /TW|HK|Hant/i.test(navigator.language)
          ? 'tw'
          : 'zh'
        : 'en'),
  )
  const [data, update] = useState<any>({ p: { week: 0 }, rows: [] }),
    [page, pageTo] = useState(params.get('page') === 'rank' ? 'rank' : 'home'),
    [dialog, modal] = useState(''),
    [msg, toast] = useState(''),
    [mute, sound] = useState(localStorage.mute === '1'),
    [run, start] = useState(null),
    [result, end] = useState<any>(),
    [busy, wait] = useState(false)
  const [ready, converted] = useState(false),
    seq = useRef(0)
  const t = localize(lang, convert),
    { me, p } = data
  useEffect(() => {
    localStorage.lang = lang
    document.documentElement.lang = lang === 'tw' ? 'zh-Hant' : lang
    if (lang === 'tw' && !ready)
      import('opencc-js/cn2t').then((m) => {
        convert = m.Converter({ from: 'cn', to: 'tw' })
        converted(true)
      })
  }, [lang])
  async function refresh(board?: number, receipt?: string) {
    const n = ++seq.current
    const x = await api(
      'season' +
        (receipt
          ? '?receipt=' + encodeURIComponent(receipt)
          : board === undefined
            ? ''
            : '?board=' + board),
    )
    if (n === seq.current) update(x)
    return x
  }
  useEffect(() => {
    ;(async () => {
      tg?.ready()
      tg?.expand()
      tg?.disableVerticalSwipes?.()
      if (mini) {
        const fingerprint = new URLSearchParams(tg?.initData || '').get('hash')
        if (!fingerprint || sessionStorage.tgEntry !== fingerprint)
          delete localStorage.session
        if (fingerprint) sessionStorage.tgEntry = fingerprint
      }
      let cur = await refresh()
      if (mini && tg?.initData && !cur.me) {
        const x = await api('auth/telegram', {
          initData: tg.initData,
          device,
          ref: params.get('ref') || localStorage.ref,
        })
        localStorage.session = x.session
        await refresh()
      }
    })().catch(() =>
      toast(t('连接未完成，仍可练习。', 'Offline. Practice is available.')),
    )
  }, [])
  useEffect(() => {
    if (msg) {
      const id = setTimeout(() => toast(''), 3600)
      return () => clearTimeout(id)
    }
  }, [msg])
  useEffect(() => {
    if (run) return
    const reload = () => {
      if (!document.hidden)
        refresh(page === 'rank' ? data.board : undefined).catch(() => {})
    }
    const timer = setInterval(reload, 60000)
    document.addEventListener('visibilitychange', reload)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', reload)
    }
  }, [run, page, data.board])
  function go(key: string, board?: number) {
    pageTo(key)
    modal('')
    window.scrollTo(0, 0)
    refresh(board).catch(() => {})
  }
  async function readReceipt(x: any) {
    end((old) => (old?.id === x.id ? { ...x, syncError: false } : old))
    try {
      const y = await refresh(undefined, x.id)
      if (!y.receipt || y.receipt.id !== x.id) throw Error('no receipt')
      end((old) =>
        old?.id === x.id ? { ...x, receipt: y.receipt, syncError: false } : old,
      )
    } catch {
      end((old) => (old?.id === x.id ? { ...x, syncError: true } : old))
    }
  }
  function finish(x: any) {
    if (!x.official) {
      localStorage.best = Math.max(Number(localStorage.best || 0), x.score)
      localStorage.unlocked = Math.max(
        Number(localStorage.unlocked || 0),
        x.level || 0,
      )
    }
    start(null)
    end(x)
    modal('result')
    if (x.official && !x.offline && x.id) void readReceipt(x)
    else refresh().catch(() => {})
  }
  async function launch(official: boolean) {
    if (busy) return
    wait(true)
    beep()
    try {
      const r = official
        ? await api('game/start', {})
        : { seed: crypto.getRandomValues(new Uint32Array(1))[0] }
      modal('')
      if (r.done) finish({ ...r, official: true })
      else start(r)
    } catch {
      toast(
        t(
          '暂时无法开局，请刷新挑战状态。',
          'Unable to start. Refresh your challenge status.',
        ),
      )
      refresh().catch(() => {})
    } finally {
      wait(false)
    }
  }
  const pages: any[] = [
    ['home', Gamepad2, t('游戏', 'Play'), Hero],
    ['missions', Flag, t('任务', 'Tasks'), Missions],
    ['rank', Trophy, t('排行', 'Ranks'), Rank],
    ['invite', Users, t('邀请', 'Invite'), Invite],
    ...(__MINI__ ? [] : [['rewards', Gift, t('奖励', 'Rewards'), Rewards]]),
    ['profile', UserRound, t('我的', 'Profile'), Profile],
  ]
  const [, , title, Page] = pages.find((v) => v[0] === page)
  return (
    <app.Provider
      value={{ lang, t, me, data, p, modal, go, toast, refresh, launch, busy }}
    >
      {run ? (
        <Arena run={run} finish={finish} />
      ) : (
        <div className="shell">
          <header>
            <button
              className="brand"
              aria-label="AEX"
              onClick={() => go('home')}
            >
              <img src="/bell-paper.svg" />
              <img src="/wordmark-paper.svg" />
            </button>
            <nav>
              {pages.map(([key, I, n]) => (
                <button
                  className={page === key ? 'selected' : ''}
                  key={key}
                  onClick={() => go(key)}
                >
                  <I />
                  {n}
                </button>
              ))}
            </nav>
            <div className="tools">
              <button
                aria-label="Sound"
                onClick={() => {
                  localStorage.mute = mute ? '0' : '1'
                  sound(!mute)
                  beep()
                }}
              >
                {mute ? <VolumeX /> : <Volume2 />}
              </button>
              <label>
                <Languages />
                <select
                  aria-label="Language"
                  value={lang}
                  onChange={(e) => language(e.target.value)}
                >
                  <option value="en">EN</option>
                  <option value="zh">简中</option>
                  <option value="tw">繁中</option>
                </select>
              </label>
              {!mini && (
                <button
                  className="signin"
                  onClick={() => (me ? go('profile') : modal('login'))}
                >
                  {me?.name || t('连接钱包', 'Connect')}
                </button>
              )}
            </div>
          </header>
          {data.notice?.message && (
            <p className="notice">{data.notice.message}</p>
          )}
          {me?.flag && me.flag !== 'clear' && (
            <p>
              {t('账号正在复核或已限制', 'Account under review or restricted')}
            </p>
          )}
          <main className={page === 'home' ? 'home' : 'inside'}>
            {page !== 'home' && (
              <div className="heading">
                <button onClick={() => go('home')}>
                  <ArrowLeft />
                </button>
                <h2>{title}</h2>
              </div>
            )}
            <Page />
          </main>
          {dialog && (
            <div
              className="veil"
              onMouseDown={(e) => {
                if (e.target === e.currentTarget) modal('')
              }}
            >
              <div className="modal" role="dialog">
                <button
                  className="close"
                  aria-label="Close"
                  onClick={() => modal('')}
                >
                  <X />
                </button>
                {dialog === 'login' &&
                  (__MINI__ ? (
                    <a href="https://t.me/AEXSnakeBot">
                      {t('在 Telegram 打开', 'Open in Telegram')}
                    </a>
                  ) : (
                    <Login />
                  ))}
                {dialog === 'help' && <Rules />}
                {dialog === 'result' && result && (
                  <Result
                    result={result}
                    retry={readReceipt}
                    launch={launch}
                    busy={busy}
                  />
                )}
              </div>
            </div>
          )}
        </div>
      )}
      {msg && <div className="toast">{msg}</div>}
    </app.Provider>
  )
}
createRoot(document.getElementById('root')!).render(<Main />)
