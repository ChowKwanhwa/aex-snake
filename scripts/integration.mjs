import { spawn, execFileSync } from 'node:child_process'
import { setTimeout as sleep } from 'node:timers/promises'
for (const mini of [false, true]) {
  const name = mini ? 'aex-snake-play' : 'aex-snake-web',
    port = mini ? '8788' : '8787'
  const base = [
    '--local',
    '--persist-to',
    '.wrangler/integration-' + name,
    '-c',
    mini ? 'mini.local.jsonc' : 'wrangler.local.jsonc',
  ]
  execFileSync(
    'wrangler',
    ['d1', 'execute', name, ...base, '--file=schema.sql', '--yes'],
    { stdio: 'ignore' },
  )
  const proc = spawn(
    'wrangler',
    [
      'dev',
      ...base,
      '--ip',
      '127.0.0.1',
      '--port',
      port,
      '--inspector-port',
      mini ? '19931' : '19930',
      '--var',
      'SALT:localdevonly',
      '--var',
      'LOCAL_TEST:yes',
      '--var',
      'BOT_TOKEN:localBot',
    ],
    { detached: true, stdio: ['ignore', 'ignore', 'inherit'] },
  )
  try {
    let ready = false
    for (let i = 0; i < 50; i++) {
      await sleep(250)
      if (proc.exitCode !== null) throw Error('Worker stopped')
      try {
        const r = await fetch('http://127.0.0.1:' + port + '/api/season')
        if (r.ok) {
          ready = true
          break
        }
      } catch {}
    }
    if (!ready) throw Error('Local worker unavailable')
    for (const file of mini ? ['tg'] : ['local', 'wallet'])
      execFileSync('node', ['scripts/test-' + file + '.mjs'], {
        stdio: 'inherit',
        timeout: 60000,
      })
  } finally {
    if (proc.exitCode === null) process.kill(-proc.pid, 'SIGTERM')
  }
}
