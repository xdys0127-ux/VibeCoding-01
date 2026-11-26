export type TiltPoint = { x: number; y: number }
type Reading = { beta: number; gamma: number }
type OrientationAPI = typeof DeviceOrientationEvent & { requestPermission?: () => Promise<'granted' | 'denied'> }

/** Map relative pitch/roll to the same circular focal area used by the pointer. */
export function orientationPoint(reading: Reading, baseline: Reading, screenAngle: number): TiltPoint {
  const radians = Math.PI / 180
  const gravity = (value: Reading): [number, number, number] => {
    const beta = value.beta * radians, gamma = value.gamma * radians
    return [-Math.cos(beta) * Math.sin(gamma), Math.sin(beta), Math.cos(beta) * Math.cos(gamma)]
  }
  const base = gravity(baseline), current = gravity(reading)
  const angle = screenAngle * radians
  // Project screen-right onto the calibrated gravity plane. Working with vectors
  // avoids Euler-angle jumps when a phone is held upright near beta = 90 degrees.
  let rx = -Math.cos(angle), ry = Math.sin(angle), rz = 0
  let projection = rx * base[0] + ry * base[1] + rz * base[2]
  rx -= projection * base[0]; ry -= projection * base[1]; rz -= projection * base[2]
  let magnitude = Math.hypot(rx, ry, rz)
  if (magnitude < .0001) {
    projection = -base[2]
    rx = -projection * base[0]; ry = -projection * base[1]; rz = -1 - projection * base[2]
    magnitude = Math.hypot(rx, ry, rz)
  }
  rx /= magnitude; ry /= magnitude; rz /= magnitude
  const dx = ry * base[2] - rz * base[1]
  const dy = rz * base[0] - rx * base[2]
  const dz = rx * base[1] - ry * base[0]
  const forward = current[0] * base[0] + current[1] * base[1] + current[2] * base[2]
  const roll = Math.atan2(current[0] * rx + current[1] * ry + current[2] * rz, forward) / radians
  const pitch = Math.atan2(current[0] * dx + current[1] * dy + current[2] * dz, forward) / radians
  const normalize = (degrees: number) => Math.sign(degrees) * Math.max(0, Math.abs(degrees) - .6) / 21.4
  let x = normalize(roll), y = normalize(pitch)
  const length = Math.hypot(x, y)
  if (length > .9) { x *= .9 / length; y *= .9 / length }
  return { x, y }
}

export function createOrbTiltControl(options: {
  button: HTMLButtonElement
  calibrateButton: HTMLButtonElement
  onPoint: (point: TiltPoint) => void
  onEnable: () => void
  onMessage: (message: string, error?: boolean) => void
  onState: (enabled: boolean) => void
}) {
  const { button, calibrateButton, onPoint, onEnable, onMessage, onState } = options
  const mobile = matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0
  button.hidden = !mobile
  let enabled = false, active = false, listening = false, requesting = false
  let baseline: Reading | null = null, lastReading: Reading | null = null
  let pointerUntil = 0, signalTimer = 0
  let lastPoint: TiltPoint | null = null
  const angle = () => screen.orientation?.angle ?? (window as Window & { orientation?: number }).orientation ?? 0

  function label(text: string) {
    button.querySelector('span')!.textContent = text
    button.setAttribute('aria-pressed', String(enabled))
    calibrateButton.hidden = !enabled
    calibrateButton.disabled = !lastReading
    onState(enabled)
  }
  function orientation(event: DeviceOrientationEvent) {
    if (!enabled || !active || document.hidden || event.beta === null || event.gamma === null || !Number.isFinite(event.beta) || !Number.isFinite(event.gamma)) return
    const reading = { beta: event.beta, gamma: event.gamma }
    lastReading = reading
    if (!baseline) {
      baseline = reading
      clearTimeout(signalTimer)
      label('기울기 켜짐')
      onMessage('지금 자세가 정면이에요. 눈과 입 쪽으로 기울여보세요.')
    }
    if (performance.now() < pointerUntil) return
    const point = orientationPoint(reading, baseline, angle())
    if (lastPoint && Math.hypot(point.x - lastPoint.x, point.y - lastPoint.y) < .003) return
    lastPoint = point
    onPoint(point)
  }
  function synchronize() {
    if (listening) window.removeEventListener('deviceorientation', orientation)
    listening = false
    clearTimeout(signalTimer)
    if (!enabled || !active || document.hidden) return
    window.addEventListener('deviceorientation', orientation, { passive: true })
    listening = true
    lastPoint = null
    signalTimer = window.setTimeout(() => {
      if (!baseline && enabled && active) onMessage('센서 신호를 기다리고 있어요. 화면을 터치해서도 움직일 수 있어요.')
    }, 3000)
  }
  function calibrate() {
    baseline = lastReading
    lastPoint = null
    pointerUntil = 0
    onPoint({ x: 0, y: 0 })
    if (enabled) onMessage(lastReading ? '현재 자세를 정면으로 맞췄어요.' : '휴대폰을 편한 자세로 잠깐 들고 있어주세요.')
  }
  button.addEventListener('click', async () => {
    if (requesting) return
    if (enabled) {
      enabled = false
      synchronize(); label('기울기로 조작')
      onMessage('화면을 움직이거나 터치해 돋보기를 옮겨보세요.')
      return
    }
    if (!window.isSecureContext) {
      onMessage('기울기 조작은 HTTPS 주소에서 사용할 수 있어요. 지금은 터치로 움직여보세요.', true)
      return
    }
    if (typeof DeviceOrientationEvent === 'undefined') {
      onMessage('이 기기에서는 기울기 센서를 사용할 수 없어요. 터치로도 같은 효과를 볼 수 있어요.', true)
      return
    }
    requesting = true; button.disabled = true
    try {
      const api = DeviceOrientationEvent as OrientationAPI
      // iOS permission requests must originate directly from this user click.
      const permission = api.requestPermission ? await api.requestPermission() : 'granted'
      if (permission !== 'granted') {
        onMessage('기울기 권한이 허용되지 않았어요. 화면을 터치해도 돋보기가 움직여요.', true)
        return
      }
      enabled = true; baseline = lastReading = null; pointerUntil = 0
      onEnable(); label('센서 연결 중'); synchronize()
      onMessage('휴대폰을 편하게 들면, 그 자세를 정면으로 맞출게요.')
    } catch {
      onMessage('기울기 센서에 연결하지 못했어요. 터치 조작은 계속 사용할 수 있어요.', true)
    } finally {
      requesting = false; button.disabled = false
    }
  })
  calibrateButton.addEventListener('click', calibrate)
  const rotated = () => {
    if (!enabled || !active) return
    baseline = lastReading = null
    calibrateButton.disabled = true
    onPoint({ x: 0, y: 0 })
    onMessage('화면 방향에 맞춰 정면을 다시 잡고 있어요.')
  }
  screen.orientation?.addEventListener('change', rotated)
  window.addEventListener('orientationchange', rotated)
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && enabled) baseline = null
    synchronize()
  })
  return {
    setActive(value: boolean) {
      active = value
      if (value && enabled) { baseline = null; pointerUntil = 0 }
      synchronize()
    },
    overrideForPointer() { pointerUntil = performance.now() + 1000; lastPoint = null },
    calibrate,
  }
}
