import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, mkdir, readFile, writeFile, copyFile, symlink, rm, realpath } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'
import { WebSocket } from 'ws'
import { SALON_RUNTIME_FILES } from '../server/salon-vite.mjs'

const root = fileURLToPath(new URL('..', import.meta.url)), pause = ms => new Promise(resolve => setTimeout(resolve, ms))
async function until(fn, timeout = 15000) {
  const started = Date.now()
  while (true) {
    try { const value = await fn(); if (value) return value } catch { /* A restarting port briefly refuses connections. */ }
    if (Date.now() - started > timeout) throw new Error('Vite did not refresh its salon backend')
    await pause(75)
  }
}

test('Vite refreshes room code and shared world rules on the same port', { timeout: 40000 }, async () => {
  // Use a disposable source tree: never mutate or restart the developer’s live app.
  const fixture = await realpath(await mkdtemp(join(tmpdir(), 'salon-vite-test-'))), sockets = []
  let vite
  try {
    for (const file of ['vite.config.mjs', ...SALON_RUNTIME_FILES]) {
      await mkdir(dirname(join(fixture, file)), { recursive: true })
      await copyFile(join(root, file), join(fixture, file))
    }
    await writeFile(join(fixture, 'package.json'), '{"type":"module"}')
    await symlink(join(root, 'node_modules'), join(fixture, 'node_modules'), 'dir')
    vite = await createServer({ root: fixture, cacheDir: join(fixture, '.vite'), mode: 'test', logLevel: 'silent', server: { host: '127.0.0.1', port: 0, strictPort: true } })
    await vite.listen()
    const port = vite.httpServer.address().port, origin = `http://127.0.0.1:${port}`
    const info = async () => (await fetch(origin + '/api/salon-info')).json()
    async function joinGuest() {
      const socket = new WebSocket(origin.replace('http:', 'ws:') + '/salon-socket'), messages = []
      sockets.push(socket); socket.on('message', raw => messages.push(JSON.parse(raw))); socket.on('error', () => {})
      await new Promise((resolve, reject) => { socket.once('open', resolve); socket.once('error', reject) })
      socket.send(JSON.stringify({ type: 'join', nickname: '갱신 확인' }))
      const response = await until(() => messages.find(m => m.type === 'welcome' || m.type === 'error'))
      return { socket, response }
    }
    const firstInfo = await info(), first = await joinGuest()
    assert.equal(first.response.protocol, 2)
    assert.equal(first.response.build, firstInfo.build)
    for (const file of SALON_RUNTIME_FILES) assert.ok(vite.config.configFileDependencies.includes(join(fixture, file)), `${file} is registered for backend refresh`)
    const roomPath = join(fixture, 'server/salon-room.mjs')
    await writeFile(roomPath, (await readFile(roomPath, 'utf8')).replace('snapshot() { return { now:', "snapshot() { return { hotReloadCheck: 'room-updated', now:"))
    const secondInfo = await until(async () => { const current = await info(); return current.build !== firstInfo.build && current })
    await until(() => first.socket.readyState === WebSocket.CLOSED)
    const second = await joinGuest()
    assert.equal(second.response.hotReloadCheck, 'room-updated', 'new connections execute edited room code')
    assert.equal(second.response.build, secondInfo.build)
    assert.equal(vite.httpServer.address().port, port)
    assert.equal(vite.httpServer.listenerCount('upgrade'), 2, 'only Vite HMR and the current salon handle upgrades')
    const worldPath = join(fixture, 'src/salon-world.ts')
    await writeFile(worldPath, (await readFile(worldPath, 'utf8')).replace('SALON_LIMIT = 32', 'SALON_LIMIT = 1'))
    await until(async () => (await info()).build !== secondInfo.build)
    await until(() => second.socket.readyState === WebSocket.CLOSED)
    const third = await joinGuest(), rejected = await joinGuest()
    assert.equal(third.response.type, 'welcome')
    assert.equal(rejected.response.type, 'error', 'the new shared capacity rule is enforced by Node')
    assert.match(rejected.response.message, /가득/)
    assert.equal(vite.httpServer.address().port, port)
  } finally {
    for (const socket of sockets) socket.terminate()
    if (vite) await vite.close()
    await rm(fixture, { recursive: true, force: true })
  }
})
