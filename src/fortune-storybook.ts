import './fortune-storybook.css'
import { illustrate, greet, sceneActivity } from './fortune-scene'
import { foldPaper } from './fortune-page-turn'
import type { PaperTurn } from './fortune-page-turn'
import { buildBook, signFromBirthday } from './fortune-story'
import type { FortuneReading, StorySign } from './fortune-story'

const endpoint = 'https://freehoroscopeapi.com/api/v1/get-horoscope/monthly'
const seoulDate = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul' })
type Book = ReturnType<typeof buildBook>

export function createFortuneStorybookExample(panel: HTMLElement) {
  panel.innerHTML = `<main class="fortune-storybook">
    <div class="fortune-intake">
      <section class="fortune-invitation">
        <p class="fortune-brand">별빛 우체국</p>
        <h1>이번 달 운세,<br>나만의 그림책</h1>
        <p class="fortune-intro">이번 달, 어떤 손님이 소울이를 찾아올까요? 생일을 입력하면 내 별자리의 그림책이 열려요.</p>
        <form id="fortune-form">
          <fieldset>
            <label>생년월일<input type="date" name="birthday" autocomplete="bday" required></label>
            <div class="fortune-form-row">
              <label>태어난 시간 <small>선택</small><input type="time" name="birthTime"></label>
              <label>성별 <small>선택</small>
                <select name="gender" autocomplete="sex">
                  <option value="">선택 안 함</option>
                  <option>여성</option><option>남성</option><option>논바이너리</option><option>기타</option>
                </select>
              </label>
            </div>
            <button type="submit" class="fortune-primary">내 동화책 만들기</button>
          </fieldset>
          <div class="fortune-loading" hidden>
            <progress aria-label="동화책 준비 중"></progress>
          </div>
          <p id="fortune-status" role="status"></p>
        </form>
        <p class="fortune-note">양력 생일로 별자리 운세를 가져와요. 태어난 시간은 이야기의 한 장면에 반영됩니다. 성별은 운세에 영향을 주지 않아요.</p>
      </section>
      <div class="fortune-intake-art" aria-hidden="true"></div>
    </div>

    <section class="fortune-reading" aria-label="나의 운세 동화책" hidden>
      <div class="fortune-book-toolbar">
        <p id="fortune-reading-date"></p>
        <button type="button" class="fortune-edit">입력 수정</button>
      </div>
      <div class="fortune-book-stage" aria-label="책장 영역" tabindex="0">
        <button type="button" class="fortune-cover" aria-label="동화책 펼치기">
          <span class="fortune-cover-copy">
            <span class="fortune-cover-brand">별빛 우체국</span>
            <span class="fortune-cover-title"></span>
          </span>
          <span class="fortune-cover-art"></span>
          <span class="fortune-cover-action">책 펼치기</span>
        </button>
        <div class="fortune-spread" hidden></div>
      </div>
      <nav class="fortune-book-nav" aria-label="책장 넘기기" hidden>
        <button type="button" class="fortune-previous">이전 장</button>
        <output id="fortune-progress" aria-live="polite"></output>
        <button type="button" class="fortune-next">다음 장</button>
      </nav>
      <details class="fortune-details">
        <summary>이번 달 운세 원문</summary>
        <p class="fortune-theme"></p>
        <blockquote class="fortune-original" lang="en"></blockquote>
        <a href="https://freehoroscopeapi.com">Powered by FreeHoroscopeAPI</a>
      </details>
    </section>
  </main>`

  const get = <T extends HTMLElement = HTMLElement>(selector: string) => panel.querySelector<T>(selector)!
  const intake = get('.fortune-intake')
  const form = get<HTMLFormElement>('#fortune-form')
  const birthday = get<HTMLInputElement>('input[name=birthday]')
  const birthTime = get<HTMLInputElement>('input[name=birthTime]')
  const fields = get<HTMLFieldSetElement>('fieldset')
  const loading = get('.fortune-loading')
  const status = get('#fortune-status')
  const readingSection = get('.fortune-reading')
  const stage = get('.fortune-book-stage')
  const cover = get<HTMLButtonElement>('.fortune-cover')
  const spread = get('.fortune-spread')
  const navigation = get('.fortune-book-nav')
  const previous = get<HTMLButtonElement>('.fortune-previous')
  const next = get<HTMLButtonElement>('.fortune-next')
  const details = get<HTMLDetailsElement>('.fortune-details')
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
  const singlePage = matchMedia('(max-width: 600px)')
  const readings = new Map<string, FortuneReading>()
  let request: AbortController | undefined
  let completed = new Set<number>()
  let book: Book
  let page = -1
  let turn: { paper: PaperTurn; progress: number; frame?: number } | undefined
  let gesture: { id: number; x: number; y: number; direction: number; span: number; started: number } | undefined
  let draggedCover = false

  function makePage(index: number) {
    const { title: heading, body } = book.pages[index]
    const scene = illustrate(book, index)
    const copy = document.createElement('article')
    copy.className = 'fortune-page-copy'
    const chapter = document.createElement('h2')
    chapter.textContent = heading
    const paragraph = document.createElement('p')
    paragraph.textContent = body
    copy.append(chapter, paragraph)
    if (index === 3 || index === 7) copy.append(sceneActivity(book, index, scene, completed))
    return [scene.host, copy] as const
  }

  async function prepareImage(image: HTMLImageElement) {
    await image.decode().catch(() => {})
  }

  function showNumber(index: number) {
    page = index
    const actor = spread.querySelector<HTMLImageElement>('.fortune-puppet')
    if (actor && index === 3) greet(actor, book)
    get('#fortune-progress').textContent = `${index + 1} / ${book.pages.length}장`
    previous.disabled = index === 0
    next.disabled = index === book.pages.length - 1
    const following = book.pages[index + 1]
    if (following) new Image().src = following.image
  }

  function lift(direction: number, fromTop: boolean) {
    const dest = page + direction
    if (turn || dest < 0 || dest >= book.pages.length) return false
    const content = makePage(dest)
    if (page < 0) {
      const width = cover.offsetWidth, height = cover.offsetHeight
      stage.dataset.turning = 'cover'
      spread.replaceChildren(...content)
      spread.hidden = false
      const scaleX = width / spread.offsetWidth, scaleY = height / spread.offsetHeight
      spread.style.transformOrigin = 'center top'
      const paper: PaperTurn = {
        draw(p) {
          const eased = p * p * (3 - 2 * p)
          spread.style.transform = `scale(${scaleX + (1 - scaleX) * eased},${scaleY + (1 - scaleY) * eased})`
          cover.style.transform = `translateX(${width * .5 * eased}px) rotateY(${-175 * p}deg)`
        },
        finish(commit) {
          spread.style.removeProperty('transform')
          spread.style.removeProperty('transform-origin')
          cover.style.removeProperty('transform')
          cover.hidden = commit
          spread.hidden = !commit
          navigation.hidden = !commit
          if (commit) stage.focus({ preventScroll: true })
        },
      }
      turn = { paper, progress: 0 }
      paper.draw(0)
    } else {
      stage.dataset.turning = 'page'
      const paper = foldPaper(stage, spread, content, direction, singlePage.matches, fromTop)
      turn = { paper, progress: 0 }
    }
    return true
  }

  function finish(commit: boolean, direction: number) {
    if (!turn) return
    cancelAnimationFrame(turn.frame ?? 0)
    turn.paper.finish(commit)
    turn = undefined
    delete stage.dataset.turning
    if (!commit) return
    showNumber(page + direction)
    if (document.activeElement === next && next.disabled || document.activeElement === previous && previous.disabled)
      stage.focus({ preventScroll: true })
  }

  function settle(commit: boolean, direction: number) {
    if (!turn || turn.frame !== undefined) return
    const moving = turn
    const start = moving.progress
    const end = commit ? 1 : 0
    if (reducedMotion.matches || Math.abs(end - start) < .003) return finish(commit, direction)
    const duration = 120 + (page < 0 ? 510 : 430) * Math.abs(end - start)
    const since = performance.now()
    function step(now: number) {
      if (turn !== moving) return
      const t = Math.min(1, (now - since) / duration)
      const ease = start === 0 ? t * t * (3 - 2 * t) : 1 - (1 - t) ** 3
      moving.progress = start + (end - start) * ease
      moving.paper.draw(moving.progress)
      if (t < 1) moving.frame = requestAnimationFrame(step)
      else finish(commit, direction)
    }
    moving.frame = requestAnimationFrame(step)
  }

  function turnPage(direction: number) {
    if (lift(direction, false)) settle(true, direction)
  }

  cover.addEventListener('click', event => {
    if (!draggedCover || event.detail === 0) turnPage(1)
    draggedCover = false
  })
  previous.addEventListener('click', () => void turnPage(-1))
  next.addEventListener('click', () => void turnPage(1))
  get('.fortune-edit').addEventListener('click', () => {
    if (turn) return
    readingSection.hidden = true
    intake.hidden = false
    panel.scrollTop = 0
    birthday.focus({ preventScroll: true })
  })
  readingSection.addEventListener('keydown', event => {
    if (event.target instanceof HTMLInputElement || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault()
      void turnPage(event.key === 'ArrowRight' ? 1 : -1)
    }
  })
  stage.addEventListener('pointerdown', event => {
    if (event.target instanceof Element && event.target.closest('.fortune-activity')) return
    if (!event.isPrimary || event.button !== 0 || turn || (page < 0 && !cover.contains(event.target as Node))) return
    draggedCover = false
    gesture = { id: event.pointerId, x: event.clientX, y: event.clientY, direction: 0,
      span: page < 0 ? cover.offsetWidth : stage.clientWidth, started: performance.now() }
  })
  stage.addEventListener('pointermove', event => {
    if (!gesture || gesture.id !== event.pointerId) return
    const dx = event.clientX - gesture.x, dy = event.clientY - gesture.y
    if (!gesture.direction) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 7) return
      const dir = dx < 0 ? 1 : -1
      if (Math.abs(dy) > Math.abs(dx) || !lift(dir, gesture.y < stage.getBoundingClientRect().top + stage.clientHeight / 2)) {
        gesture = undefined
        return
      }
      gesture.direction = dir
      draggedCover = page < 0
      stage.setPointerCapture(event.pointerId)
    }
    if (turn) {
      const travel = gesture.span * (singlePage.matches && page >= 0 ? 2 : 1)
      turn.progress = Math.min(1, Math.max(0, -gesture.direction * dx / travel))
      if (!reducedMotion.matches) turn.paper.draw(turn.progress, dy)
    }
  })
  stage.addEventListener('pointerup', event => {
    if (!gesture || gesture.id !== event.pointerId) return
    const { direction, x, started, span } = gesture
    gesture = undefined
    if (!direction) return
    const distance = (x - event.clientX) * direction
    const flick = distance >= 38 && distance / Math.max(1, performance.now() - started) > .38
    settle(distance >= span * .22 || flick, direction)
  })
  function cancelDrag() {
    if (gesture?.direction) settle(false, gesture.direction)
    gesture = undefined
  }
  stage.addEventListener('pointercancel', cancelDrag)
  stage.addEventListener('lostpointercapture', event => {
    if (event.target === stage) cancelDrag()
  })
  stage.addEventListener('pointerleave', () => {
    if (!gesture?.direction) gesture = undefined
  })

  async function fetchReading(sign: StorySign, signal: AbortSignal) {
    const month = seoulDate.format(new Date()).slice(0, 7)
    const key = `${month}:${sign[0]}`
    const cached = readings.get(key)
    if (cached) return cached
    const url = new URL(endpoint)
    url.searchParams.set('sign', sign[0])
    const response = await fetch(url, { signal: AbortSignal.any([signal, AbortSignal.timeout(12000)]) })
    if (!response.ok) throw new Error('Reading unavailable')
    const { data } = await response.json()
    if (typeof data?.sign !== 'string' || data.sign.toLowerCase() !== sign[0] ||
        data.period !== 'monthly' || data.date !== month ||
        typeof data.horoscope !== 'string' || !data.horoscope.trim()) {
      throw new Error('Unexpected reading')
    }
    const reading: FortuneReading = data
    readings.set(key, reading)
    return reading
  }

  birthday.max = seoulDate.format(new Date())
  form.addEventListener('submit', async event => {
    event.preventDefault()
    if (request || !form.reportValidity()) return
    const sign = signFromBirthday(birthday.value)
    const time = birthTime.value
    const controller = new AbortController()
    request = controller
    fields.disabled = true
    loading.hidden = false
    status.textContent = `${sign[1]}의 이번 달 운세를 가져와 동화책을 만드는 중이에요.`
    try {
      const reading = await fetchReading(sign, controller.signal)
      if (controller.signal.aborted) return
      book = buildBook(reading, sign, time)
      completed = new Set<number>()
      const art = illustrate(book, -1)
      get('.fortune-cover-art').replaceChildren(art.host)
      get('.fortune-cover-title').textContent = book.guest.title
      get('.fortune-cover-brand').textContent = sign[1] + ' · 별빛 우체국'
      await Promise.all([prepareImage(art.plate), prepareImage(art.actor)])
      if (controller.signal.aborted) return
      new Image().src = book.pages[0].image
      page = -1
      spread.hidden = true
      navigation.hidden = true
      cover.hidden = false
      details.open = false
      get('#fortune-reading-date').textContent = `${reading.date.slice(0, 4)}년 ${Number(reading.date.slice(5))}월 · ${sign[2]} ${sign[1]}`
      get('.fortune-theme').textContent = `이야기에 담은 주제 · ${book.label}`
      get('.fortune-original').textContent = reading.horoscope
      intake.hidden = true
      readingSection.hidden = false
      panel.scrollTop = 0
      cover.focus({ preventScroll: true })
      status.textContent = ''
    } catch {
      status.textContent = controller.signal.aborted ? '' : '이번 달 운세를 불러오지 못했어요. 잠시 뒤 다시 눌러 주세요.'
    } finally {
      request = undefined
      fields.disabled = false
      loading.hidden = true
    }
  })

  return {
    setActive(active: boolean) {
      if (!active) {
        request?.abort()
        gesture = undefined
        finish(false, 0)
      }
    },
  }
}
