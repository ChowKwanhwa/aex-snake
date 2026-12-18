import { execFileSync } from 'node:child_process'
const cli = (...args) =>
  execFileSync('wrangler', args, { encoding: 'utf8' }).trim()
const account = JSON.parse(cli('whoami', '--json')).accounts[0].id
const token = JSON.parse(cli('auth', 'token', '--json')).token
const api = async (path, data) => {
  const r = await fetch(
    'https://api.cloudflare.com/client/v4/accounts/' + account + '/' + path,
    {
      headers: {
        Authorization: 'Bearer ' + token,
        'Content-Type': 'application/json',
      },
      method: data ? 'POST' : 'GET',
      body: data ? JSON.stringify(data) : undefined,
    },
  )
  const b = await r.json()
  if (!b.success)
    throw Error(
      path + ' ' + r.status + ' ' + b.errors.map((x) => x.code).join(','),
    )
  return b.result
}
export async function widget() {
  const name = 'AEX Snake Web'
  let w = (await api('challenges/widgets')).find((x) => x.name === name)
  w = w
    ? await api('challenges/widgets/' + w.sitekey)
    : await api('challenges/widgets', {
        domains: ['snake.aexchange.online'],
        name,
        mode: 'managed',
      })
  if (!w.secret) throw Error('no secret')
  return w
}
