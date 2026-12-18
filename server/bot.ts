import { check, digest } from './auth.ts'
export async function bot(body: any, r: Request, e: any) {
  check(
    e.HOOK &&
      (await digest(r.headers.get('X-Telegram-Bot-Api-Secret-Token') || '')) ===
        (await digest(e.HOOK)),
  )
  const m = body.message
  if (m?.chat?.type !== 'private' || !m.text) return
  if (
    !(
      await e.DB.prepare('INSERT OR IGNORE INTO inbox VALUES(?,?)')
        .bind(body.update_id, Date.now())
        .run()
    ).meta.changes
  )
    return
  const [cmd, ref] = m.text.split(' '),
    zh = m.from?.language_code?.startsWith('zh')
  const url = new URL(e.ORIGIN)
  if (/^[a-f0-9]{12}$/.test(ref || '')) url.searchParams.set('ref', ref)
  if (cmd === '/rank') url.searchParams.set('page', 'rank')
  const text =
    cmd === '/help'
      ? zh
        ? '拖动转向，按住闪电冲刺。避开对手，收集光点。每周取表现最好的三天。'
        : 'Drag to steer and hold lightning to sprint. Collect light and avoid rivals. Your best three days count each week.'
      : zh
        ? 'AEX Snake · 60 秒生存挑战\n闯过五关，赢得本周荣誉。'
        : 'AEX Snake · 60 seconds to survive. Clear five stages and climb the weekly leaderboard.'
  const res = await fetch(
    'https://api.telegram.org/bot' + e.BOT_TOKEN + '/sendMessage',
    {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        chat_id: m.chat.id,
        text,
        reply_markup: {
          inline_keyboard: [
            [
              {
                text:
                  cmd === '/rank'
                    ? zh
                      ? '荣誉榜'
                      : 'Leaderboard'
                    : zh
                      ? '开始游戏'
                      : 'Play',
                web_app: { url: url.href },
              },
            ],
          ],
        },
      }),
    },
  )
  if (!res.ok) {
    await e.DB.prepare('DELETE FROM inbox WHERE id=?')
      .bind(body.update_id)
      .run()
    check(false, 'bot', 502)
  }
}
