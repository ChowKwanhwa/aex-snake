import { readFileSync } from 'node:fs'
import { parseEnv } from 'node:util'
const url = JSON.parse(readFileSync('mini.jsonc')).vars.ORIGIN + '/'
const hook = JSON.parse(readFileSync('.env.operator')).hook
const token = parseEnv(readFileSync('../.env', 'utf8')).AEXSNAKEBOTTOKEN.trim()
async function call(method, p = {}) {
  const body = new URLSearchParams(p)
  const r = await fetch('https://api.telegram.org/bot' + token + '/' + method, {
    method: 'POST',
    body,
    redirect: 'error',
    signal: AbortSignal.timeout(12000),
  }).catch(() => {
    throw Error('Telegram connection failed')
  })
  const out = await r.json()
  if (!out.ok) throw Error(method + ' failed ' + r.status)
  return out.result
}
const me = await call('getMe')
if (me.username !== 'AEXSnakeBot') throw Error('Unexpected bot')
const before = await call('getWebhookInfo')
if (before.url && before.url !== url + 'api/bot') throw Error('Webhook in use')
if (process.argv.includes('--apply')) {
  const page = await fetch(url + 'api/season')
  if (!page.ok || !(await page.json()).p.id.startsWith('play'))
    throw Error('Mini App unavailable')
  await call('setWebhook', {
    url: url + 'api/bot',
    secret_token: hook,
    allowed_updates: '["message"]',
  })
  await call('setChatMenuButton', {
    menu_button: JSON.stringify({
      type: 'web_app',
      text: 'Play',
      web_app: { url },
    }),
  })
  for (const zh of [false, true]) {
    const labels = zh
      ? ['进入游戏', '开始挑战', '查看荣誉榜', '玩法说明']
      : ['Open AEX Snake', 'Play a round', 'Weekly leaderboard', 'How to play']
    await call('setMyCommands', {
      commands: JSON.stringify(
        ['start', 'play', 'rank', 'help'].map((command, i) => ({
          command,
          description: labels[i],
        })),
      ),
      ...(zh ? { language_code: 'zh' } : {}),
    })
  }
}
const active = await call('getWebhookInfo'),
  menu = await call('getChatMenuButton')
console.log(
  me.username,
  'main',
  !!me.has_main_web_app,
  'webhook',
  active.url === url + 'api/bot',
  'pending',
  active.pending_update_count,
  'error',
  !!active.last_error_message,
  'menu',
  menu.type,
  menu.web_app?.url === url,
  'commands',
  (await call('getMyCommands')).map((c) => c.command),
)
