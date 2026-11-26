import { WebSocketServer, WebSocket } from 'ws'
import { networkInterfaces } from 'node:os'
import { randomUUID } from 'node:crypto'
import { SalonRoom } from './salon-room.mjs'

export const SALON_PROTOCOL = 2
const ATTACHMENT = Symbol.for('vibe-workshop.salon-server')

export function attachSalonServer(httpServer, middlewares) {
  // Reusing an HTTP server must never leave an old room listening beside the new one.
  httpServer[ATTACHMENT]?.close()
  const build = randomUUID(), runtime = { protocol: SALON_PROTOCOL, build }
  let closed = false
  const room = new SalonRoom(), sockets = new Map()
  const wss = new WebSocketServer({ noServer: true, maxPayload: 2048, perMessageDeflate: false })
  const send = (socket, message) => { if (socket.readyState === WebSocket.OPEN && socket.bufferedAmount < 128000) socket.send(JSON.stringify(message)) }
  const flush = () => { for (const event of room.drainEvents()) { const socket = sockets.get(event.id); if (socket) send(socket, event.message) } }
  function upgrade(request, socket, head) {
    if (request.url?.split('?')[0] !== '/salon-socket') return
    try {
      if (request.headers.origin && new URL(request.headers.origin).host !== request.headers.host) { socket.end('HTTP/1.1 403 Forbidden\r\n\r\n'); return }
      if (wss.clients.size >= 40) { socket.end('HTTP/1.1 503 Service Unavailable\r\n\r\n'); return }
      wss.handleUpgrade(request, socket, head, ws => wss.emit('connection', ws))
    } catch { socket.destroy() }
  }
  httpServer.on('upgrade', upgrade)
  wss.on('connection', socket => {
    let id = null, alive = true, tokens = 60, bucketAt = Date.now()
    const joinTimer = setTimeout(() => { if (!id) socket.close(1008, 'Join required') }, 10000)
    socket.on('pong', () => { alive = true })
    socket.isAlive = () => alive
    socket.markPing = () => { alive = false }
    socket.on('error', () => {})
    socket.on('message', raw => {
      const now = Date.now(); tokens = Math.min(60, tokens + (now - bucketAt) * .04); bucketAt = now
      if (tokens < 1) return
      tokens--
      let message
      try { message = JSON.parse(raw.toString()) } catch { return }
      if (!message || typeof message !== 'object') return
      if (!id && message.type === 'join') {
        try {
          id = room.join(message.nickname); sockets.set(id, socket); clearTimeout(joinTimer)
          send(socket, { type: 'welcome', id, ...runtime, ...room.snapshot() })
        } catch (error) { send(socket, { type: 'error', message: error.message }); socket.close(1008) }
      } else if (id) {
        if (message.type === 'move') room.move(id, message.x, message.z)
        else if (message.type === 'act') room.act(id)
        else if (message.type === 'stand') room.stand(id)
        else if (message.type === 'constellation-select') room.selectConstellation(id, message.value)
        else if (message.type === 'constellation-step') room.drawConstellationStep(id, message.value, message.step, message.star)
        flush()
      }
    })
    socket.on('close', () => { clearTimeout(joinTimer); if (id) { room.leave(id); sockets.delete(id) } })
  })
  let ticks = 0
  const timer = setInterval(() => {
    room.tick(.05); flush()
    if (++ticks % 2 === 0 && sockets.size) { const state = { type: 'state', ...room.snapshot() }; for (const socket of sockets.values()) send(socket, state) }
  }, 50)
  const heartbeat = setInterval(() => {
    for (const socket of wss.clients) { if (!socket.isAlive()) socket.terminate(); else { socket.markPing(); socket.ping() } }
  }, 15000)
  timer.unref(); heartbeat.unref()
  const info = (request, response, next) => {
    if (closed) { next?.(); return }
    if (request.method !== 'GET') { response.statusCode = 405; response.end(); return }
    const address = httpServer.address(), port = typeof address === 'object' && address ? address.port : 5173
    const protocol = request.socket?.encrypted ? 'https' : 'http'
    const urls = Object.values(networkInterfaces()).flat().filter(info => info && info.family === 'IPv4' && !info.internal).map(info => `${protocol}://${info.address}:${port}/#tarot-room`)
    response.setHeader('Content-Type', 'application/json'); response.setHeader('Cache-Control', 'no-store')
    response.end(JSON.stringify({ ...runtime, urls, count: room.players.size }))
  }
  if (middlewares) middlewares.use('/api/salon-info', info)
  const close = () => {
    if (closed) return
    closed = true
    clearInterval(timer); clearInterval(heartbeat)
    httpServer.off('upgrade', upgrade); httpServer.off('close', close)
    for (const socket of wss.clients) socket.terminate()
    wss.close()
    // Connect exposes its stack. Remove our route on replacement instead of retaining stale closures.
    const stack = middlewares?.stack
    if (Array.isArray(stack)) { const index = stack.findIndex(layer => layer.handle === info); if (index >= 0) stack.splice(index, 1) }
    if (httpServer[ATTACHMENT] === attachment) delete httpServer[ATTACHMENT]
  }
  const attachment = { room, close, ...runtime }
  httpServer[ATTACHMENT] = attachment
  httpServer.once('close', close)
  return attachment
}
