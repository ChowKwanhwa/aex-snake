import { getAddress, verifyMessage } from 'viem'
import { createSiweMessage } from 'viem/siwe'
import { createRemoteJWKSet, jwtVerify } from 'jose'
const enc = new TextEncoder()
export const hex = (b: ArrayBuffer) =>
  Array.from(new Uint8Array(b), (n) => n.toString(16).padStart(2, '0')).join('')
export const random = () =>
  hex(crypto.getRandomValues(new Uint8Array(24)).buffer)
export const digest = async (s: string) =>
  hex(await crypto.subtle.digest('SHA-256', enc.encode(s)))
export async function hmac(key: string | ArrayBuffer, value: string) {
  const k = await crypto.subtle.importKey(
    'raw',
    typeof key === 'string' ? enc.encode(key) : key,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  )
  return crypto.subtle.sign('HMAC', k, enc.encode(value))
}
export function check(ok: any, err = 'forbidden', status = 403) {
  if (!ok)
    throw new Response(JSON.stringify({ error: err }), {
      status,
      headers: {
        'content-type': 'application/json',
        'cache-control': 'no-store',
      },
    })
}
export const isLocal = (e: any) =>
  e.SALT === 'localdevonly' && e.LOCAL_TEST === 'yes'
export async function admin(r: Request, e: any) {
  const bearer = r.headers.get('authorization') || ''
  if (
    e.OPERATOR &&
    bearer &&
    (await digest(bearer)) === (await digest('Bearer ' + e.OPERATOR))
  )
    return 'operator'
  const token = r.headers.get('cf-access-jwt-assertion')
  check(token && e.ACCESS_TEAM && e.ACCESS_AUD)
  const issuer = 'https://' + e.ACCESS_TEAM + '.cloudflareaccess.com'
  const { payload } = await jwtVerify(
    token!,
    createRemoteJWKSet(new URL(issuer + '/cdn-cgi/access/certs')),
    { issuer, audience: e.ACCESS_AUD },
  ).catch(() => ({ payload: { email: '' } }))
  check(payload.email)
  return String(payload.email)
}
export async function auth(action: string, b: any, r: Request, e: any) {
  const db = e.DB,
    now = Date.now(),
    mini = e.SITE === 'mini',
    ip = r.headers.get('CF-Connecting-IP') || 'dev'
  const ticket = async (k: string, ttl: number, data = '') =>
    check(
      (
        await db
          .prepare('INSERT OR IGNORE INTO tickets VALUES (?,?,?)')
          .bind(k, now + ttl, data)
          .run()
      ).meta.changes,
      'used',
    )
  const origin = isLocal(e) ? new URL(r.url).origin : e.ORIGIN
  let address = '',
    name = ''
  if (!mini) {
    try {
      address = getAddress(b.address)
    } catch {
      check(false, 'address', 400)
    }
    if (action === 'challenge') {
      if (!isLocal(e)) {
        check(e.TURN_SECRET && b.captcha, 'captcha')
        const v: any = await (
          await fetch(
            'https://challenges.cloudflare.com/turnstile/v0/siteverify',
            {
              method: 'POST',
              body: new URLSearchParams({
                secret: e.TURN_SECRET,
                response: b.captcha,
                remoteip: ip,
              }),
            },
          )
        ).json()
        check(v.success && v.hostname === new URL(origin).hostname, 'captcha')
      }
      const nonce = random(),
        message = createSiweMessage({
          domain: new URL(origin).host,
          address: address as any,
          uri: origin,
          version: '1',
          chainId: 56,
          nonce,
          issuedAt: new Date(now),
          expirationTime: new Date(now + 300000),
          statement: 'Sign in to AEX Snake. No transfer or token approval.',
        })
      await ticket('n' + nonce, 300000, JSON.stringify({ message, address }))
      return { message, nonce }
    }
    check(action === 'verify' && typeof b.nonce === 'string')
    const row = await db
      .prepare('DELETE FROM tickets WHERE k=? AND expires>? RETURNING data')
      .bind('n' + b.nonce, now)
      .first()
    check(row, 'expired')
    const x = JSON.parse(row.data)
    check(
      x.address === address &&
        (await verifyMessage({
          address: address as any,
          message: x.message,
          signature: b.signature,
        }).catch(() => false)),
      'signature',
    )
    name = 'Pilot ' + address.slice(-5)
  } else {
    check(action === 'telegram' && e.BOT_TOKEN)
    const q = new URLSearchParams(b.initData),
      hash = q.get('hash'),
      age = now / 1000 - Number(q.get('auth_date'))
    q.delete('hash')
    q.sort()
    const signed = Array.from(q, ([k, v]) => k + '=' + v).join('\n')
    check(
      age >= -30 &&
        age < 600 &&
        hash === hex(await hmac(await hmac('WebAppData', e.BOT_TOKEN), signed)),
      'telegram',
    )
    const user = JSON.parse(q.get('user') || '{}')
    check(Number.isSafeInteger(user.id))
    address = 'tg' + user.id
    name = String(user.first_name || 'Pilot').slice(0, 18)
    b.ref = q.get('start_param') || b.ref
    await ticket('tg' + hash, 660000)
  }
  const iphash = await digest(e.SALT + ip),
    device = await digest(e.SALT + String(b.device || random()))
  const existing = await db
    .prepare('SELECT id FROM users WHERE address=?')
    .bind(address)
    .first()
  if (!existing) {
    const parent = await db
      .prepare('SELECT id FROM users WHERE ref=?')
      .bind(String(b.ref || '').slice(0, 24))
      .first()
    const count = await db
      .prepare(
        'SELECT (SELECT COUNT(*) FROM users WHERE ip=?) AS ips,(SELECT COUNT(*) FROM users WHERE device=?) AS devices',
      )
      .bind(iphash, device)
      .first()
    const risk = !mini && (count.ips >= 12 || count.devices >= 3)
    await db
      .prepare(
        'INSERT OR IGNORE INTO users (id,address,name,ref,parent,created,device,ip,flag,reason) VALUES (?,?,?,?,?,?,?,?,?,?)',
      )
      .bind(
        random().slice(0, 20),
        address,
        name,
        random().slice(0, 12),
        parent?.id || null,
        now,
        device,
        iphash,
        risk ? 'review' : '',
        risk ? 'shared network/device' : '',
      )
      .run()
  }
  const u = await db
    .prepare('SELECT id FROM users WHERE address=?')
    .bind(address)
    .first()
  const session = random()
  await ticket('s' + (await digest(session)), 7 * 86400000, u.id)
  return { session }
}
export async function viewer(r: Request, e: any) {
  const token = r.headers
    .get('Authorization')
    ?.match(/^Bearer ([a-f0-9]{48})$/)?.[1]
  if (!token) return null
  return e.DB.prepare(
    'SELECT u.* FROM tickets t JOIN users u ON t.data=u.id WHERE t.k=? AND t.expires>?',
  )
    .bind('s' + (await digest(token)), Date.now())
    .first()
}
