import React from 'react'
import { Flag, Trophy, RotateCcw, Zap, Users } from 'lucide-react'
import { names, useApp } from './lib'

function Amount({ value }: { value: string }) {
  const integer = value.split('.')[0]
  const frac = value.split('.')[1] || ''
  const short = frac.slice(0, 6).replace(/0+$/, '')
  const visible =
    integer === '0' && frac && !short
      ? '<0.000001'
      : integer.replace(/\B(?=(\d{3})+(?!\d))/g, ',') +
        (short ? '.' + short : '')
  return <span title={value}>{visible}</span>
}
function Breakdown({ result: r, retry }) {
  const { t, me, p } = useApp()
  const x = r.receipt
  if (r.offline)
    return (
      <p>
        {t(
          '已断线，请在榜单核对最终成绩。',
          'Disconnected. Check your rank for the final score.',
        )}
      </p>
    )
  if (r.official && !x) {
    return r.syncError ? (
      <button className="retry" onClick={() => retry(r)}>
        {t('重新获取结算明细', 'Retry loading results')}
      </button>
    ) : (
      <p role="status">{t('正在核对本局奖励…', 'Checking rewards…')}</p>
    )
  }
  const pts = x?.points || 0
  const prize = x?.estimate !== undefined
  const detail = [
    [Flag, t('首通', 'Stages'), x?.stage],
    [Zap, t('活跃', 'Activity'), x?.activity],
    [Users, t('邀请', 'Invites'), x?.invite],
  ].filter((row) => Number(row[2]) > 0)
  const label = __MINI__
    ? t('荣誉积分', 'Honor points')
    : prize || p.official
      ? t('赛季积分', 'Season AP')
      : t('试玩积分', 'Trial points')
  return (
    <>
      <div className="earn" aria-live="polite">
        <div className="gain">
          <div>
            <small>{t('本局新增', 'This run')}</small>
            <b>
              +{pts} {__MINI__ ? t('分', 'pts') : 'AP'}
            </b>
          </div>
          <div>
            <small>{label}</small>
            <b>{x?.total ?? me?.points ?? '—'}</b>
          </div>
          <div>
            <small>{t('本周排名', 'Week rank')}</small>
            <b>
              {x?.weekRank || me?.ranks?.[p.week]
                ? '#' + (x?.weekRank || me.ranks[p.week])
                : '—'}
            </b>
          </div>
        </div>
        {!!detail.length && (
          <div className="reasons">
            {detail.map(([Icon, name, n]: any) => (
              <span key={name}>
                <Icon />
                {name} +{n}
              </span>
            ))}
          </div>
        )}
        {!__MINI__ && (
          <div className="payout">
            {prize ? (
              <>
                <div>
                  <small>{t('本局预估变化', 'Est. change')}</small>
                  <b>
                    {x.delta.startsWith('-') ? '−' : '+'}
                    <Amount value={x.delta.replace('-', '')} /> AXON
                  </b>
                </div>
                <div>
                  <small>{t('赛季预估', 'Season estimate')}</small>
                  <b>
                    <Amount value={x.estimate} /> AXON
                  </b>
                </div>
              </>
            ) : (
              <>
                <small>{t('本局空投', 'Airdrop this run')}</small>
                <b>0 AXON</b>
              </>
            )}
          </div>
        )}
      </div>
      <p className="status">
        {!r.official
          ? t(
              '练习不计入积分和排行。',
              'Practice is unranked and earns no points.',
            )
          : !r.valid
            ? t(
                '有效成绩需 120 分、5 秒和至少两次转向。',
                'Reach 120 points, survive 5s and turn twice to qualify.',
              )
            : !pts
              ? t(
                  '成绩已记录，本局未解锁新的积分任务。',
                  'Run recorded. No new milestones this time.',
                )
              : __MINI__
                ? t(
                    '荣誉积分已计入本期积分榜。',
                    'Honor points added to the leaderboard.',
                  )
                : !prize
                  ? t(
                      '试玩积分独立记录，正式赛季重新计分。',
                      'Trial points reset when the season starts.',
                    )
                  : t('积分已入账。', 'Points recorded.')}
        {!__MINI__ &&
          prize &&
          t(
            ' AXON 随排名和奖池份额浮动，赛后核定。',
            ' AXON estimates change with the standings until review.',
          )}
      </p>
    </>
  )
}

export default function Result({ result: r, launch, busy, retry }: any) {
  const { t, me, go, p } = useApp()
  const ranked = !!r.official && me?.slots < 5 && !p.closed
  return (
    <div className="result">
      <div className="round">
        <img src={r.level >= 3 ? '/final.webp' : '/hatchling.webp'} />
        <div>
          <small>
            {r.official
              ? t('挑战成绩', 'Ranked score')
              : t('练习成绩', 'Practice score')}
          </small>
          <strong>{r.score}</strong>
          <h3>
            {r.level > 0
              ? t(...names[r.level - 1])
              : t('继续挑战', 'Try again')}
          </h3>
        </div>
      </div>
      <div className="runStats">
        <span>{(r.ticks / 60).toFixed(1)}s</span>
        <span>{r.kos} KO</span>
        <span>
          {r.level || 0} / 5 {t('关', 'stages')}
        </span>
      </div>
      <Breakdown result={r} retry={retry} />
      <button
        className="primary"
        disabled={
          busy || (r.official && !r.offline && !r.receipt && !r.syncError)
        }
        onClick={() => launch(ranked)}
      >
        <RotateCcw />
        {ranked
          ? t('再次挑战', 'Play ranked')
          : t('再次练习', 'Practice again')}
      </button>
      <div className="roundActions">
        <button onClick={() => go('missions')}>
          <Flag />
          {t('查看任务', 'Tasks')}
        </button>
        <button onClick={() => go('rank', 5)}>
          <Trophy />
          {t('积分榜', 'Points')}
        </button>
      </div>
    </div>
  )
}
