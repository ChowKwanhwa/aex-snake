import React, { useEffect, useRef, useState } from 'react'
import { useApp, device, api, pools } from './lib'
import { ExternalLink, Wallet, ShieldCheck } from 'lucide-react'
import { quotas } from '../shared/rules'
export function Login() {
  const { t, data, refresh, modal, toast } = useApp(),
    [captcha, pass] = useState(''),
    [busy, set] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!data.key) return
    let id: any, cf: any
    const timer = setInterval(() => {
      cf = (window as any).turnstile
      if (cf && box.current) {
        clearInterval(timer)
        id = cf.render(box.current, {
          sitekey: data.key,
          theme: 'dark',
          callback: pass,
          'expired-callback': () => pass(''),
        })
      }
    }, 150)
    return () => {
      clearInterval(timer)
      if (id) cf.remove(id)
    }
  }, [data.key])
  const provider = (window as any).ethereum
  async function login() {
    set(true)
    try {
      const ask = (method: string, params?: any[]) =>
        provider.request({ method, params })
      const [address] = await ask('eth_requestAccounts')
      if (Number(await ask('eth_chainId')) !== 56)
        await ask('wallet_switchEthereumChain', [{ chainId: '0x38' }])
      const { message, nonce } = await api('auth/challenge', {
        captcha,
        address,
      })
      const hex =
        '0x' +
        Array.from(new TextEncoder().encode(message), (x) =>
          x.toString(16).padStart(2, '0'),
        ).join('')
      const signature = await ask('personal_sign', [hex, address])
      const x = await api('auth/verify', {
        address,
        nonce,
        signature,
        device,
        ref: localStorage.ref,
      })
      localStorage.session = x.session
      await refresh()
      modal('')
    } catch {
      toast(
        t(
          '请在 BSC 钱包确认登录签名并重新验证。',
          'Check your BSC wallet and sign in again.',
        ),
      )
      if (data.key) {
        pass('')
        ;(window as any).turnstile?.reset()
      }
    } finally {
      set(false)
    }
  }
  return (
    <>
      <Wallet className="accent" />
      <h2>{t('连接钱包', 'Connect wallet')}</h2>
      <p>
        {t(
          '使用 BSC 钱包签名登录。无需转账或授权代币。首次登录后，邀请关系自动绑定。',
          'Sign in with a BSC wallet. No transfer or approval. Your referral is set on first login.',
        )}
      </p>
      {provider ? (
        <>
          <div ref={box} />
          <button
            className="primary"
            disabled={busy || (!!data.key && !captcha)}
            onClick={login}
          >
            {busy ? '…' : t('签名登录', 'Sign in')}
          </button>
        </>
      ) : (
        <>
          <p>
            {t(
              '请在支持 BSC 的钱包浏览器中打开此页，或使用浏览器钱包扩展。',
              'Open this page in a BSC wallet browser or use a wallet extension.',
            )}
          </p>
          <a
            className="primary"
            href={
              'https://metamask.app.link/dapp/' +
              location.host +
              '/' +
              location.search
            }
          >
            MetaMask <ExternalLink size={18} />
          </a>
        </>
      )}
      <small>
        {t(
          '仅使用本人控制的地址。请勿提供助记词或私钥。',
          'Use your own address. Never share your private key or seed phrase.',
        )}
      </small>
    </>
  )
}
const q = [
  [
    'AEX 的定位？|What is AEX?',
    '去中心化交易所|Decentralized exchange',
    '视频平台|Video platform',
  ],
  [
    '哪项是 AEX 的产品？|Which is an AEX product?',
    '网约车|Ride sharing',
    '多链钱包|Multichain wallet',
  ],
  [
    '智能体依据什么执行操作？|How does an agent act?',
    '用户授权|User permissions',
    '随机决定|At random',
  ],
  ['本赛季奖励资产？|Season asset?', 'BNB', 'AXON'],
  ['本次收款网络？|Payout network?', 'BNB Smart Chain', 'Bitcoin'],
  [
    '哪个地址用于结算？|Which address receives rewards?',
    '他人地址|Another user’s',
    '登录签名地址|Your signed address',
  ],
  [
    '谁可以知道私钥？|Who should know your private key?',
    '客服|Support',
    '仅自己|Only you',
  ],
  ['登录需要转账吗？|Transfer to log in?', '不需要|No', '需要|Yes'],
  [
    '签名前核对什么？|Check before signing?',
    '域名和内容|Domain and message',
    '群人数|Group size',
  ],
  ['单局时长上限？|Round limit?', '60 s', '90 s'],
  ['每天挑战几次？|Ranked runs per day?', '3', '5'],
  [
    '周榜统计哪几天？|Which days count?',
    '最后三天|Last three',
    '最佳三天|Best three',
  ],
  ['开局保护多久？|Opening shield?', '2 s', '5 s'],
  [
    '单局 500 分是？|500 points in one game?',
    '邀请任务|Invite goal',
    '每日任务|Daily goal',
  ],
  ['练习计入榜单吗？|Does practice rank?', '不计入|No', '计入|Yes'],
  ['邀请奖励有几层？|Referral levels?', '1', '3'],
  [
    '好友需哪天回访？|When should a friend return?',
    '另一个自然日|A different day',
    '同一局|Same run',
  ],
  ['最多计入多少位好友？|Maximum qualified friends?', '20', '50'],
  ['官网地址？|Official domain?', '示例网站|Example site', 'aexchange.online'],
  ['哪个是 AEX 官方 X？|Official AEX X account?', '@A_EXchangeHQ', '@Example'],
  ['关注会产生 AP 吗？|Does following earn AP?', '会|Yes', '不会|No'],
  ['一季持续多久？|Season length?', '28 d', '10 d'],
  [
    '奖励依据？|Rewards depend on?',
    '充值额|Deposits',
    '分类贡献与排名|Contributions and rank',
  ],
  ['审核期多长？|Review period?', '72 h', '6 h'],
]
export function Explore() {
  const { t, p, me, toast, refresh, modal } = useApp(),
    [idx, set] = useState(-1),
    [answers, pick] = useState('')
  const titles = [
    ['认识 AEX', 'Meet AEX'],
    ['AXON 生态', 'AXON ecosystem'],
    ['钱包安全', 'Wallet safety'],
    ['比赛规则', 'Game rules'],
    ['每周挑战', 'Weekly challenge'],
  ]
  const keys = ['aex', 'axon', 'safe', 'guide', 'week' + p.week]
  async function answer(i: number) {
    const s = answers + i
    if (s.length < 3) return pick(s)
    if (!p.live) {
      toast(
        t(
          '试玩答题已结束，正式赛季开启后可获得积分。',
          'Practice complete. Points start next season.',
        ),
      )
      set(-1)
    } else
      try {
        await api('missions/quiz', { key: keys[idx], answers: s })
        set(-1)
        await refresh()
        toast(t('全部答对，积分已入账', 'Perfect score. Points credited.'))
      } catch {
        toast(
          t('再试一次，请答对三道题。', 'Try again. Get all three correct.'),
        )
      }
    pick('')
  }
  const question = q[(idx === 4 ? 4 + p.week : idx) * 3 + answers.length]
  const tr = (x: string) => (x.includes('|') ? t(...x.split('|')) : x)
  return (
    <>
      <h3>{t('社区探索', 'Explore')}</h3>
      {idx < 0 ? (
        titles.map((x, i) => (
          <button
            className="line"
            key={i}
            onClick={() => (p.live && !me ? modal('login') : set(i))}
          >
            {t(...x)}
            <b>
              {me?.keys.includes(keys[i]) ? '✓' : (i === 3 ? 50 : 100) + ' AP'}
            </b>
          </button>
        ))
      ) : (
        <div className="panel">
          <small>{answers.length + 1} / 3</small>
          <h3>{tr(question[0])}</h3>
          {question.slice(1).map((x, i) => (
            <button key={i} className="line" onClick={() => answer(i)}>
              {tr(x)}
            </button>
          ))}
        </div>
      )}
      <div className="links">
        {[
          ['@A_EXchangeHQ', 'https://x.com/A_EXchangeHQ'],
          [t('官网', 'Website'), 'https://aexchange.online/'],
          [t('资料库', 'Library'), 'https://library.aexchange.online/'],
        ].map(([n, url]) => (
          <a href={url} target="_blank" rel="noreferrer" key={url}>
            {n}
            <ExternalLink size={14} />
          </a>
        ))}
      </div>
    </>
  )
}
export function Rewards() {
  const { t, p, me, data, toast } = useApp()
  const labels: any = {
    aex: 'AEX',
    axon: 'AXON',
    safe: t('钱包安全', 'Safety'),
    guide: t('教学', 'Guide'),
    friend: t('好友奖励', 'Welcome'),
  }
  function desc(x: string) {
    const m = x.match(/^(d|w)(\d+)-(\d+)$/)
    if (m)
      return (
        (m[1] === 'd' ? t('日', 'Day ') : t('周', 'Week ')) +
        m[2] +
        ' · ' +
        (Number(m[3]) + 1)
      )
    return (
      labels[x] ||
      x
        .replace('lv', t('关卡 ', 'Stage '))
        .replace('invite', t('好友 ', 'Friend '))
        .replace('bonus', t('里程碑 ', 'Bonus '))
        .replace('week', t('周答题 ', 'Quiz '))
    )
  }
  return (
    <>
      <div className="ticket">
        <ShieldCheck />
        <small>
          {data.finished
            ? t('最终核定', 'Approved')
            : t('个人预估', 'Personal estimate')}
        </small>
        <h2>{p.official && me ? me.units[5] || '0' : '—'} AXON</h2>
        <small>
          {p.official
            ? t(
                '按分类贡献和名次计算，赛后审核 72 小时。',
                'Based on contribution and rank. Review lasts 72 hours.',
              )
            : t(
                '试玩仅记录挑战进度，正式赛季单独计分。',
                'Trial scores are separate from season points.',
              )}
        </small>
      </div>
      {p.review && me && (
        <button
          onClick={async () => {
            const message = prompt(
              t(
                '请说明需要复核的问题，限提交一次，5 至 600 字。',
                'Describe the issue in 5–600 characters. One appeal per player.',
              ),
            )
            if (!message || message.trim().length < 5) return
            try {
              await api('appeal', { message })
              toast(t('已提交复核', 'Appeal submitted'))
            } catch {
              toast(t('请检查是否已经提交', 'Check for a previous appeal'))
            }
          }}
        >
          {t('申请积分复核', 'Appeal result')}
        </button>
      )}
      {p.official && <p>BSC · {data.config.contract}</p>}
      {pools.map((x, i) => (
        <div className="line" key={i}>
          <span>
            {t(...x)} · {quotas[i]}%
          </span>
          <b>
            {p.official
              ? (i === 2 ? '' : (me?.pts[i] || 0) + ' AP · ') +
                (me?.units[i] || 0) +
                ' AXON'
              : '—'}
          </b>
        </div>
      ))}
      <p>
        {t(
          '每项奖池按个人有效积分占比分配，个人上限为该池的 1%。竞技榜按固定名次另算。未分配部分留作后续活动。',
          'Each points pool pays pro rata, capped at 1% per player. Rankings use fixed shares. Unallocated funds roll forward.',
        )}
      </p>
      {p.official && me && (
        <>
          <h3>{t('积分记录', 'Point history')}</h3>
          {me.ledger.map((x, i) => (
            <div className="line" key={i}>
              {t(...pools[x.index])} · {desc(x.key)}
              <b>+{x.points} AP</b>
            </div>
          ))}
        </>
      )}
    </>
  )
}
