import { randomInt, randomUUID } from 'node:crypto'
import { STATIONS, SALON_LIMIT, moveInSalon, nearestStation } from '../src/salon-world.ts'
import cards from '../src/assets/tarot-cards.json' with { type: 'json' }
import { CONSTELLATIONS, constellationSteps } from '../src/constellations.ts'

// A single authoritative room: clients send intentions, never positions, seats, or card results.
export class SalonRoom {
  constructor({ random = n => randomInt(n), now = () => Date.now() } = {}) {
    this.random = random; this.now = now; this.players = new Map(); this.events = []
  }
  join(rawNickname) {
    if (this.players.size >= SALON_LIMIT) throw new Error('상담소가 가득 찼어요. 잠시 후 다시 입장해주세요.')
    if (typeof rawNickname !== 'string') throw new Error('닉네임을 입력해주세요.')
    const nickname = Array.from(rawNickname.normalize('NFKC').replace(/[\p{Cc}\p{Cf}<>]/gu, '').trim()).slice(0, 12).join('')
    if (!nickname) throw new Error('닉네임을 입력해주세요.')
    const avatar = { color: this.random(8), outfit: this.random(4), hat: this.random(4), skin: this.random(5), hair: this.random(5) }
    // Even a repeated random draw cannot give two current visitors the same outfit.
    const used = new Set([...this.players.values()].map(p => `${p.avatar.color}:${p.avatar.outfit}:${p.avatar.hat}`))
    for (let i = 0; used.has(`${avatar.color}:${avatar.outfit}:${avatar.hat}`) && i < 128; i++) {
      avatar.color = (avatar.color + 1) % 8
      if (!avatar.color) { avatar.outfit = (avatar.outfit + 1) % 4; if (!avatar.outfit) avatar.hat = (avatar.hat + 1) % 4 }
    }
    const slot = this.players.size % 8, id = randomUUID(), time = this.now()
    const player = { id, nickname, avatar, x: -.9 + slot % 3 * .65, z: 1.7 + Math.floor(slot / 3) * .32,
      angle: Math.PI, seat: null, pose: 'walk', since: time, effect: null, drawing: null,
      input: { x: 0, z: 0 }, inputAt: time, actionAt: -Infinity, resultAt: -Infinity }
    this.players.set(id, player)
    return id
  }
  leave(id) { this.players.delete(id) }
  publicPlayer(p) {
    const { id, nickname, avatar, x, z, angle, seat, pose, since, effect } = p
    return { id, nickname, avatar: { ...avatar }, x, z, angle, seat, pose, since, effect: effect && { ...effect } }
  }
  snapshot() { return { now: this.now(), players: [...this.players.values()].map(p => this.publicPlayer(p)) } }
  emit(id, message) { this.events.push({ id, message }) }
  notice(id, message) { this.emit(id, { type: 'notice', message }) }
  drainEvents() { return this.events.splice(0) }
  move(id, x, z) {
    const p = this.players.get(id)
    if (!p || !Number.isFinite(x) || !Number.isFinite(z)) return
    const length = Math.max(1, Math.hypot(x, z))
    p.input = { x: x / length, z: z / length }; p.inputAt = this.now()
    if (p.seat && Math.hypot(x, z) > .1) this.stand(id)
  }
  stand(id) {
    const p = this.players.get(id)
    if (!p?.seat) return
    const seat = STATIONS.find(s => s.id === p.seat)
    if (seat) { p.x = seat.exitX; p.z = seat.exitZ }
    p.seat = null; p.pose = 'walk'; p.since = this.now(); p.drawing = null
  }
  act(id) {
    const p = this.players.get(id), now = this.now()
    if (!p || now - p.actionAt < 350) return
    p.actionAt = now; p.input = { x: 0, z: 0 }
    if (p.seat) {
      const seat = STATIONS.find(s => s.id === p.seat)
      if (seat.kind === 'tarot') this.result(p, 'tarot', now)
      else if (seat.kind === 'meditation') this.stand(id)
      else if (seat.kind === 'stars') this.openConstellation(p)
      return
    }
    const station = nearestStation(p.x, p.z)
    if (!station) { this.notice(id, '빛나는 자리 가까이 다가가 보세요.'); return }
    if (station.kind === 'crystal') { this.result(p, 'crystal', now); return }
    if ([...this.players.values()].some(other => other.seat === station.id)) { this.notice(id, '누군가 앉아 있어요. 다른 빈자리를 골라주세요.'); return }
    p.x = station.x; p.z = station.z; p.angle = station.angle; p.seat = station.id
    p.pose = station.kind === 'meditation' ? 'meditate' : 'sit'; p.since = now
    if (station.kind === 'stars') this.openConstellation(p)
  }
  result(player, kind, now) {
    if (now - player.resultAt < 2500) return
    player.resultAt = now
    const value = kind === 'tarot' ? cards[this.random(cards.length)].id : this.random(9)
    player.effect = { kind, value, until: now + 10000 }
    this.emit(player.id, { type: 'result', kind, value })
  }
  constellationPlayer(id) {
    const player = this.players.get(id)
    return player?.seat?.startsWith('stars-') ? player : null
  }
  openConstellation(player) {
    player.drawing ??= { value: 0, step: 0 }
    this.emit(player.id, { type: 'constellation-open', ...player.drawing })
  }
  selectConstellation(id, value) {
    const player = this.constellationPlayer(id)
    if (!player || !Number.isInteger(value) || value < 0 || value >= CONSTELLATIONS.length) return
    player.drawing = { value, step: 0 }
    this.openConstellation(player)
  }
  drawConstellationStep(id, value, step, star) {
    const player = this.constellationPlayer(id), drawing = player?.drawing
    if (!drawing || !Number.isInteger(value) || !Number.isInteger(step) || !Number.isInteger(star)) return
    if (drawing.value !== value || drawing.step !== step) return
    const steps = constellationSteps(value)
    // Each packet acknowledges exactly the next star. Completed/replayed packets never extend a reward.
    if (step < 0 || step >= steps.length || steps[step].star !== star) return
    drawing.step++
    const complete = drawing.step === steps.length
    if (complete) player.effect = { kind: 'constellation', value, until: this.now() + 60000 }
    this.emit(id, { type: 'constellation-progress', value, step: drawing.step, ...(complete ? { complete: true } : {}) })
  }
  tick(dt) {
    const now = this.now()
    for (const p of this.players.values()) {
      if (now - p.inputAt > 450) p.input = { x: 0, z: 0 }
      if (!p.seat && Math.hypot(p.input.x, p.input.z) > .01) {
        Object.assign(p, moveInSalon(p.x, p.z, p.input.x, p.input.z, dt))
        p.angle = Math.atan2(p.input.x, p.input.z)
      }
      if (p.effect && now >= p.effect.until) p.effect = null
    }
  }
}
