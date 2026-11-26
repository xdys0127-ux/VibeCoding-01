import { ClawGame } from './claw-game'
import type { ClawPhase, PlushKind } from './claw-game'
import type { createClawScene } from './claw-scene'

const names: Record<PlushKind, string> = { chiikawa: '치이카와', usagi: '우사기', hachiware: '하치와레' }
const phaseLabels: Record<ClawPhase, string> = { ready: '방향키로 이동 · 스페이스로 뽑기', descending: '집게가 내려가요', closing: '꼬옥, 잡아볼게요', lifting: '조심조심 올라가는 중', carrying: '출구로 이동하는 중', opening: '이제 집게를 펼쳐요', delivering: '친구가 나오는 중', returning: '다시 제자리로' }
const arrow = '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="m7 14 5-5 5 5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>'
export function createClawMachineExample(container: HTMLElement) {
  container.innerHTML = `<div class="claw-page">
    <div class="claw-heading"><h1>인형뽑기</h1></div>
    <div class="claw-stage"><canvas class="claw-canvas" tabindex="0" aria-label="3차원 인형뽑기. 방향키로 이동하고 스페이스 키로 뽑으세요."></canvas></div>
    <div class="claw-collection" aria-label="뽑은 인형"><span class="claw-collection-title">뽑은 인형 <strong class="claw-total">0 / 9</strong></span><div><span data-kind="chiikawa"><i></i>치이카와 <b>0</b></span><span data-kind="usagi"><i></i>우사기 <b>0</b></span><span data-kind="hachiware"><i></i>하치와레 <b>0</b></span></div></div>
    <div class="claw-feedback" role="status" aria-live="polite"><i></i><span>작은 기계를 준비하고 있어요…</span></div>
    <div class="claw-controls">
      <div class="claw-dpad" role="group" aria-label="집게 방향 조작">
        <button type="button" data-direction="up" aria-label="뒤로 이동" title="뒤로 · ↑">${arrow}</button>
        <button type="button" data-direction="left" aria-label="왼쪽으로 이동" title="왼쪽 · ←">${arrow}</button>
        <span aria-hidden="true"></span>
        <button type="button" data-direction="right" aria-label="오른쪽으로 이동" title="오른쪽 · →">${arrow}</button>
        <button type="button" data-direction="down" aria-label="앞으로 이동" title="앞으로 · ↓">${arrow}</button>
      </div>
      <button type="button" class="claw-grab" disabled><svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 2v6m-4 2h8m-8 0-5 7 4 5m9-12 5 7-4 5m-5-12v9" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg><span>뽑기<small>SPACE</small></span></button>
      <div class="claw-tools"><button type="button" class="claw-view" aria-pressed="false" aria-label="위에서 보기" title="시점 바꾸기"><svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="m12 3 9 5-9 5-9-5 9-5Zm-9 9 9 5 9-5m-18 5 9 5 9-5" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg></button><button type="button" class="claw-refill" aria-label="인형 다시 채우기" title="인형 다시 채우기"><svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M5 8a8 8 0 1 1-1 7M3 3v6h6" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg></button></div>
    </div>
    <div class="claw-load-error" hidden><p></p><button type="button">다시 불러오기</button></div>
  </div>`
  const $ = <T extends HTMLElement>(selector: string) => container.querySelector<T>(selector)!
  const page = $('.claw-page'), canvas = $<HTMLCanvasElement>('.claw-canvas')
  const grab = $<HTMLButtonElement>('.claw-grab'), refill = $<HTMLButtonElement>('.claw-refill')
  const feedback = $('.claw-feedback span'), game = new ClawGame()
  const directions = Array.from(container.querySelectorAll<HTMLButtonElement>('[data-direction]'))
  const down = new Set<string>(), pointerKeys = new Map<number, string>()
  const arrows: Record<string, string> = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' }
  let active = false, loaded = false, contextLost = false, scene: ReturnType<typeof createClawScene> | undefined
  let frame = 0, last = 0, view = false, lastStatus = '', loading = false
  const tutorial = document.querySelector<HTMLDialogElement>('#experience-tutorial')!
  const paused = () => !active || document.hidden || tutorial.open || contextLost
  const clearKeys = () => { down.clear(); pointerKeys.clear(); for (const button of directions) button.classList.remove('is-held') }
  function updateUI() {
    const unavailable = !loaded || game.busy || contextLost
    for (const button of directions) button.disabled = unavailable
    grab.disabled = unavailable || !game.remaining; refill.disabled = unavailable
    grab.querySelector('span')!.innerHTML = game.busy ? '뽑는 중<small>AUTO</small>' : '뽑기<small>SPACE</small>'
    page.dataset.phase = game.phase
    let message = phaseLabels[game.phase]
    if (game.result === 'won') message = `${names[game.lastWon!]} 친구가 나왔어요!`
    else if (game.result === 'slipped') message = '앗, 미끄러졌어요. 다시 도전해봐요!'
    else if (game.phase === 'ready' && game.result === 'missed') message = '조금 더 가까이, 다시 도전해봐요'
    if (!game.remaining && !game.busy) message = '친구들을 모두 데려왔어요!'
    if (!loaded) message = '작은 기계를 준비하고 있어요…'
    if (contextLost) message = '화면을 복구하고 있어요…'
    if (message !== lastStatus) { feedback.textContent = message; lastStatus = message }
    $('.claw-feedback').classList.toggle('is-won', game.result === 'won')
    $('.claw-total').textContent = `${game.totalWon} / 9`
    for (const kind of Object.keys(names) as PlushKind[]) $(`[data-kind="${kind}"] b`).textContent = String(game.wins[kind])
  }
  function startDrop() {
    if (!loaded || paused()) return
    if (game.drop()) { clearKeys(); updateUI(); start() }
  }
  function tick(now: number) {
    frame = 0
    if (paused() || !scene) { last = 0; return }
    const dt = last ? Math.min((now - last) / 1000, .04) : 1 / 60; last = now
    const keys = new Set([...down, ...pointerKeys.values()])
    const moving = keys.size > 0 && !game.busy, wasBusy = game.busy
    if (moving) game.move(Number(keys.has('right')) - Number(keys.has('left')), Number(keys.has('down')) - Number(keys.has('up')), dt)
    const oldPhase = game.phase, oldResult = game.result
    game.update(dt)
    if (moving || wasBusy) scene.draw()
    if (oldPhase !== game.phase || oldResult !== game.result) updateUI()
    // The idle machine costs no continuous frames; animations wake only on interaction.
    if (game.busy || keys.size) frame = requestAnimationFrame(tick)
    else last = 0
  }
  function start() { if (loaded && !paused() && !frame) { last = 0; frame = requestAnimationFrame(tick) } }
  function suspend() { clearKeys(); cancelAnimationFrame(frame); frame = 0; last = 0 }
  function focusGame() { if (active && !tutorial.open) canvas.focus({ preventScroll: true }) }
  window.addEventListener('keydown', event => {
    if (paused() || !loaded || event.metaKey || event.ctrlKey || event.altKey) return
    const target = event.target as HTMLElement
    if (target.matches('input,textarea,select,[contenteditable=true],a[href]')) return
    if (arrows[event.key]) {
      event.preventDefault(); if (game.busy) return
      down.add(arrows[event.key]!); start()
    } else if (event.code === 'Space' && (target === canvas || !target.closest('button'))) {
      event.preventDefault(); if (!event.repeat) startDrop()
    }
  })
  window.addEventListener('keyup', event => { if (arrows[event.key]) down.delete(arrows[event.key]!) })
  window.addEventListener('blur', suspend)
  window.addEventListener('focus', start)
  for (const button of directions) {
    button.addEventListener('pointerdown', event => {
      if (event.button !== 0 || game.busy || !loaded) return
      event.preventDefault(); button.setPointerCapture(event.pointerId); focusGame()
      pointerKeys.set(event.pointerId, button.dataset.direction!); button.classList.add('is-held'); start()
    })
    const release = (event: PointerEvent) => { pointerKeys.delete(event.pointerId); button.classList.remove('is-held') }
    button.addEventListener('pointerup', release); button.addEventListener('pointercancel', release); button.addEventListener('lostpointercapture', release)
    // A keyboard/screen-reader click moves one small step; pointer holds use the frame loop.
    button.addEventListener('click', event => { if (event.detail === 0 && !game.busy && loaded) { const direction = button.dataset.direction; game.move(direction === 'left' ? -1 : direction === 'right' ? 1 : 0, direction === 'up' ? -1 : direction === 'down' ? 1 : 0, .1); scene?.draw() } })
  }
  grab.addEventListener('click', () => { focusGame(); startDrop() })
  canvas.addEventListener('pointerdown', focusGame)
  refill.addEventListener('click', () => { if (game.refill()) { clearKeys(); scene?.draw(); updateUI(); focusGame() } })
  $('.claw-view').addEventListener('click', () => {
    view = !view; scene?.setView(view); $('.claw-view').setAttribute('aria-pressed', String(view)); $('.claw-view').setAttribute('aria-label', view ? '정면에서 보기' : '위에서 보기'); focusGame()
  })
  document.addEventListener('visibilitychange', () => { if (document.hidden) suspend(); else start() })
  new MutationObserver(() => { if (tutorial.open) suspend(); else start() }).observe(tutorial, { attributes: true, attributeFilter: ['open'] })
  new ResizeObserver(() => { if (active) scene?.resize() }).observe($('.claw-stage'))
  canvas.addEventListener('webglcontextlost', event => { event.preventDefault(); contextLost = true; suspend(); updateUI() })
  canvas.addEventListener('webglcontextrestored', () => { contextLost = false; scene?.resize(); updateUI(); start() })
  async function load() {
    if (loading || loaded) return
    loading = true; $('.claw-load-error').hidden = true
    try {
      const module = await import('./claw-scene')
      scene = module.createClawScene(canvas, game); loaded = true; scene.setView(view)
      if (active) scene.resize()
      updateUI(); start()
    } catch (error) {
      console.error('Claw machine could not load', error)
      $('.claw-load-error').hidden = false
      $('.claw-load-error p').textContent = '3D 화면을 열지 못했어요. 브라우저의 그래픽 가속을 확인하고 다시 시도해주세요.'
      feedback.textContent = '3D 화면을 불러오지 못했어요'
    } finally { loading = false }
  }
  $('.claw-load-error button').addEventListener('click', load)
  updateUI()
  return {
    setActive(value: boolean) {
      active = value
      if (active) {
        void load(); scene?.resize(); start()
        if (!document.activeElement?.matches(':focus-visible')) focusGame()
      } else suspend()
    },
  }
}
