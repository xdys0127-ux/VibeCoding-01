import { chmodSync, existsSync, mkdirSync } from 'node:fs'
import { networkInterfaces } from 'node:os'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const certs = join(root, '.certs'), ca = join(certs, 'ca'), temporary = join(certs, 'tmp')
const localMkcert = join(root, 'scripts/.tools', process.platform === 'win32' ? 'mkcert.exe' : 'mkcert')
const mkcert = existsSync(localMkcert) ? localMkcert : 'mkcert'
const trustOnly = process.argv.includes('--trust')

if (spawnSync(mkcert, ['-version'], { stdio: 'ignore' }).status !== 0) {
  console.error('mkcert가 필요합니다. 설치 방법: https://github.com/FiloSottile/mkcert#installation')
  process.exit(1)
}
if (trustOnly && !existsSync(join(ca, 'rootCA.pem'))) {
  console.error('npm run https:setup 을 먼저 실행하세요.')
  process.exit(1)
}

// Keep the CA and its private key inside this project, outside public and Git.
process.umask(0o077)
for (const directory of [certs, ca, temporary]) {
  mkdirSync(directory, { recursive: true, mode: 0o700 })
  chmodSync(directory, 0o700)
}
const addresses = [...new Set(Object.values(networkInterfaces()).flat()
  .filter(info => info && info.family === 'IPv4' && !info.internal)
  .map(info => info.address))].sort()
const args = trustOnly ? ['-install'] : [
  '-cert-file', join(certs, 'dev-cert.pem'), '-key-file', join(certs, 'dev-key.pem'),
  'localhost', '127.0.0.1', '::1', ...addresses,
]
const result = spawnSync(mkcert, args, {
  cwd: root,
  env: { ...process.env, CAROOT: ca, TMPDIR: temporary },
  stdio: 'inherit',
})
if (result.error) console.error(result.error.message)
if (result.status !== 0) process.exit(result.status ?? 1)

if (!trustOnly) {
  for (const file of ['dev-cert.pem', 'dev-key.pem', 'ca/rootCA.pem', 'ca/rootCA-key.pem']) {
    const path = join(certs, file)
    if (existsSync(path)) chmodSync(path, 0o600)
  }
  console.log('\n인증서 생성 완료. 현재 PC에서 신뢰하려면 npm run https:trust 를 실행하세요.')
  console.log('다른 PC에는 .certs/ca/rootCA.pem 만 복사하여 신뢰 인증서로 설치하세요. 비밀키는 공유하지 마세요.')
  console.log('npm run dev 실행 후 터미널의 Network 주소를 공유하세요 (기본 포트 5173).')
  for (const address of addresses) console.log(`  https://${address}:5173/`)
}
