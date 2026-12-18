import {
  readFileSync,
  writeFileSync,
  mkdtempSync,
  unlinkSync,
  rmdirSync,
  chmodSync,
  existsSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { randomBytes } from 'node:crypto'
import { parseEnv } from 'node:util'
import { execFileSync } from 'node:child_process'
import { widget } from './cloud.mjs'
const rand = () => randomBytes(32).toString('hex')
const mini = process.argv[2] === 'mini'
const file = mini ? 'mini.jsonc' : 'wrangler.jsonc'
const cf = JSON.parse(readFileSync(file))
const privateFile = '.env.operator'
if (!existsSync(privateFile))
  writeFileSync(
    privateFile,
    JSON.stringify({
      operator: rand(),
      web: rand(),
      play: rand(),
      hook: rand(),
    }),
    { mode: 0o600, flag: 'wx' },
  )
chmodSync(privateFile, 0o600)
const local = JSON.parse(readFileSync(privateFile))
const secrets = mini
  ? {
      SALT: local.play,
      HOOK: local.hook,
      BOT_TOKEN: parseEnv(
        readFileSync('../.env', 'utf8'),
      ).AEXSNAKEBOTTOKEN.trim(),
    }
  : { OPERATOR: local.operator, SALT: local.web }
if (!mini) {
  const w = await widget()
  cf.vars.SITEKEY = w.sitekey
  secrets.TURN_SECRET = w.secret
  writeFileSync(file, JSON.stringify(cf, null, 2) + '\n')
}
const dir = mkdtempSync(tmpdir() + '/snake-')
const path = dir + '/bindings.json'
try {
  writeFileSync(path, JSON.stringify(secrets), { mode: 0o600 })
  execFileSync('wrangler', ['deploy', '-c', file, '--secrets-file', path], {
    stdio: 'inherit',
  })
} finally {
  unlinkSync(path)
  rmdirSync(dir)
}
