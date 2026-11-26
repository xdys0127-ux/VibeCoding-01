import test from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { WebSocket } from 'ws'
import { attachSalonServer, SALON_PROTOCOL } from '../server/salon-server.mjs'
import { STATIONS } from '../src/salon-world.ts'
import { constellationSteps } from '../src/constellations.ts'
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))
async function until(fn, timeout = 4000) { const start = Date.now(); while (!fn()) { if (Date.now() - start > timeout) throw new Error('Timed out waiting for room state'); await sleep(25) } }
async function setup() {
  const server = createServer(), { room } = attachSalonServer(server)
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  const url = `ws://127.0.0.1:${server.address().port}/salon-socket`, clients = []
  const send = (client, message) => client.socket.send(JSON.stringify(message))
  async function join(name) {
    const socket = new WebSocket(url), client = { socket, id: '', state: null, results: [], drawings: [] }
    clients.push(client)
    socket.on('message', raw => {
      const m = JSON.parse(raw)
      if (m.type === 'welcome') client.id = m.id
      if (m.type === 'welcome' || m.type === 'state') client.state = m
      if (m.type === 'result') client.results.push(m)
      if (m.type.startsWith('constellation-')) client.drawings.push(m)
    })
    await new Promise(resolve => socket.once('open', resolve)); send(client, { type: 'join', nickname: name }); await until(() => client.id)
    return client
  }
  const placeNear = (client, seatId) => { const seat = STATIONS.find(s => s.id === seatId); Object.assign(room.players.get(client.id), { x: seat.x, z: seat.z }); send(client, { type: 'act' }) }
  const close = async () => { for (const client of clients) client.socket.terminate(); await new Promise(resolve => server.close(resolve)) }
  return { room, join, send, placeNear, close }
}

test('fourteen WebSocket guests share movement, eight meditation seats, tarot and independent constellation results', async () => {
  const { room, join, send, placeNear, close } = await setup()
  try {
    const a = await join('테스트 A'), b = await join('테스트 B')
    await until(() => b.state.players.some(p => p.id === a.id))
    const x = room.players.get(a.id).x
    send(a, { type: 'move', x: 1, z: 0 }); await until(() => b.state.players.find(p => p.id === a.id).x > x + .2)
    send(a, { type: 'move', x: 0, z: 0 }); await sleep(120)
    send(a, { type: 'teleport', x: 10000, z: 10000 }); send(a, { type: 'act', seat: 'tarot-0', value: 64 })
    await sleep(100); assert.equal(room.players.get(a.id).seat, null); assert.equal(a.results.length, 0)
    for (let i = 0; i < 8; i++) { const client = await join(`명상 ${i + 1}`); placeNear(client, `meditation-${i}`) }
    await until(() => b.state.players.filter(p => p.pose === 'meditate').length === 8)
    const artists = []
    for (let i = 0; i < 4; i++) { const client = await join(`별그림 ${i + 1}`); artists.push(client); placeNear(client, `stars-${i}`) }
    await until(() => artists.every(c => c.drawings.some(d => d.type === 'constellation-open')))
    await until(() => b.state.players.length === 14)
    assert.equal(b.state.players.length, 14)
    assert.equal('stars' in b.state, false)
    for (let value = 0; value < artists.length; value++) {
      const client = artists[value]
      send(client, { type: 'constellation-select', value })
      for (const [step, target] of constellationSteps(value).entries()) send(client, { type: 'constellation-step', value, step, star: target.star })
    }
    await until(() => artists.every(c => c.drawings.some(d => d.complete)))
    await until(() => artists.every(c => b.state.players.find(p => p.id === c.id).effect?.kind === 'constellation'))
    assert.equal(a.drawings.length, 0); assert.equal(b.drawings.length, 0, 'unfinished drawing progress is private to its owner')
    assert.ok(b.state.players.every(p => !('drawing' in p)))
    for (let i = 0; i < artists.length; i++) assert.equal(b.state.players.find(p => p.id === artists[i].id).effect.value, i)
    await sleep(400); placeNear(a, 'tarot-0'); await until(() => b.state.players.find(p => p.id === a.id).seat === 'tarot-0')
    await sleep(400); send(a, { type: 'act' }); await until(() => a.results.some(r => r.kind === 'tarot'))
    assert.equal(b.results.length, 0, 'a personal card result is sent only to its owner')
    await until(() => b.state.players.find(p => p.id === a.id).effect?.kind === 'tarot')
    a.socket.close(); await until(() => !b.state.players.some(p => p.id === a.id))
    artists[0].socket.close(); await until(() => !b.state.players.some(p => p.id === artists[0].id))
    assert.ok(artists.slice(1).every(c => b.state.players.find(p => p.id === c.id).effect?.kind === 'constellation'))
    assert.equal(new Set(b.state.players.filter(p => p.seat).map(p => p.seat)).size, b.state.players.filter(p => p.seat).length)
  } finally { await close() }
})

test('one WebSocket guest can draw alone, resume, reject wrong points and leave without replaying a reward', async () => {
  const { room, join, send, placeNear, close } = await setup()
  try {
    const client = await join('혼자 별 그리기')
    send(client, { type: 'constellation-select', value: 1 }); send(client, { type: 'constellation-step', value: 0, step: 0, star: 0 })
    await sleep(100); assert.equal(client.drawings.length, 0)
    placeNear(client, 'stars-3'); await until(() => client.drawings.length === 1)
    assert.deepEqual(client.drawings[0], { type: 'constellation-open', value: 0, step: 0 })
    const value = 11, steps = constellationSteps(value)
    send(client, { type: 'constellation-select', value }); await until(() => client.drawings.at(-1).value === value)
    const count = client.drawings.length
    send(client, { type: 'constellation-step', value, step: 1, star: steps[1].star })
    send(client, { type: 'constellation-step', value: 10, step: 0, star: steps[0].star })
    await sleep(100); assert.equal(client.drawings.length, count)
    send(client, { type: 'constellation-step', value, step: 0, star: steps[0].star })
    await until(() => client.drawings.at(-1).step === 1)
    await sleep(400); send(client, { type: 'act' })
    await until(() => client.drawings.at(-1).type === 'constellation-open')
    assert.deepEqual(client.drawings.at(-1), { type: 'constellation-open', value, step: 1 })
    for (let step = 1; step < steps.length; step++) send(client, { type: 'constellation-step', value, step, star: steps[step].star })
    await until(() => client.drawings.at(-1).complete)
    assert.equal(client.state.players.length, 1)
    const untilAt = room.players.get(client.id).effect.until, completedEvents = client.drawings.length
    send(client, { type: 'constellation-step', value, step: steps.length - 1, star: steps.at(-1).star })
    await sleep(120); assert.equal(client.drawings.length, completedEvents); assert.equal(room.players.get(client.id).effect.until, untilAt)
    send(client, { type: 'stand' }); await until(() => !client.state.players.find(p => p.id === client.id).seat)
    assert.equal(room.players.get(client.id).drawing, null)
    assert.equal(room.players.get(client.id).effect.kind, 'constellation', 'the completed sign remains over the walking avatar')
    send(client, { type: 'constellation-select', value: 0 }); await sleep(100); assert.equal(client.drawings.length, completedEvents)
    await sleep(400); placeNear(client, 'stars-0'); await until(() => client.drawings.length > completedEvents)
    assert.deepEqual(client.drawings.at(-1), { type: 'constellation-open', value: 0, step: 0 })
  } finally { await close() }
})

test('replacing a salon server removes its old sockets, room handlers and info route', async () => {
  const middlewares = { stack: [], use(route, handle) { this.stack.push({ route, handle }) } }
  const server = createServer((request, response) => {
    const layer = middlewares.stack.find(layer => request.url.startsWith(layer.route))
    if (layer) layer.handle(request, response)
    else { response.statusCode = 404; response.end() }
  })
  const first = attachSalonServer(server, middlewares), sockets = []
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  const origin = `http://127.0.0.1:${server.address().port}`
  async function join() {
    const socket = new WebSocket(origin.replace('http:', 'ws:') + '/salon-socket'), messages = []
    sockets.push(socket); socket.on('message', raw => messages.push(JSON.parse(raw)))
    await new Promise(resolve => socket.once('open', resolve))
    socket.send(JSON.stringify({ type: 'join', nickname: '서버 갱신 확인' }))
    await until(() => messages.some(m => m.type === 'welcome'))
    return { socket, welcome: messages.find(m => m.type === 'welcome') }
  }
  try {
    const original = await join(), oldInfo = await (await fetch(origin + '/api/salon-info')).json()
    assert.equal(original.welcome.protocol, SALON_PROTOCOL)
    assert.equal(original.welcome.build, oldInfo.build)
    assert.equal(oldInfo.count, 1)
    const second = attachSalonServer(server, middlewares)
    await until(() => original.socket.readyState === WebSocket.CLOSED)
    assert.notEqual(second.build, first.build)
    assert.equal(server.listenerCount('upgrade'), 1)
    assert.equal(middlewares.stack.length, 1)
    first.close(); first.close()
    const fresh = await join(), newInfo = await (await fetch(origin + '/api/salon-info')).json()
    assert.equal(fresh.welcome.build, second.build)
    assert.equal(newInfo.build, second.build)
    assert.equal(newInfo.protocol, SALON_PROTOCOL)
    assert.equal(newInfo.count, 1)
    assert.equal(second.room.players.size, 1)
    await until(() => first.room.players.size === 0)
    second.close(); second.close()
    assert.equal(server.listenerCount('upgrade'), 0)
    assert.equal(middlewares.stack.length, 0)
  } finally {
    for (const socket of sockets) socket.terminate()
    await new Promise(resolve => server.close(resolve))
  }
})
