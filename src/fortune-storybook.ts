import './fortune-storybook.css'
import { illustrate, greet, sceneActivity } from './fortune-scene'
import { foldPaper } from './fortune-page-turn'
import type { PaperTurn } from './fortune-page-turn'
import { currentMonth, fetchMonthly, seoulDate, signFromSource, sourceURL } from './fortune-reading'
import { buildBook, signFromBirthday, signs } from './fortune-story'
import type { FortuneReading, StorySign } from './fortune-story'

type Book = ReturnType<typeof buildBook>

export function createFortuneStorybookExample(panel: HTMLElement) {
  panel.innerHTML = `<main class="fortune-storybook">
    <div class="fortune-intake">
      <section class="fortune-invitation">
        <p class="fortune-brand">별빛 우체국</p>
        <h1>이번 달 운세,<br>나만의 그림책</h1>
        <p class="fortune-intro">이번 달, 어떤 손님이 소울이를 찾아올까요? 생일을 입력하고 이번 달 운세를 골라 그림책을 펼쳐요.</p>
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
            <button type="submit" class="fortune-primary">이번 달 운세 조회</button>
          </fieldset>
        </form>
        <p class="fortune-note">양력 생일로 별자리 운세를 가져와요. 태어난 시간은 이야기의 한 장면에 반영됩니다. 성별은 운세에 영향을 주지 않아요.</p>
      </section>
      <section class="fortune-invitation fortune-picker" aria-labelledby="fortune-picker-title" hidden>
        <p class="fortune-brand">별빛 우체국</p>
        <h2 id="fortune-picker-title">책에 담을 운세 고르기</h2>
        <label>운세를 볼 별자리
          <select class="fortune-sign">${signs.map(([id, label, symbol]) => `<option value="${id}">${symbol} ${label}</option>`).join('')}</select>
        </label>
        <div class="fortune-loading" hidden><progress aria-label="운세 조회 중"></progress></div>
        <p id="fortune-status" role="status" aria-live="polite"></p>
        <div class="fortune-preview" hidden>
          <h3></h3><p class="fortune-preview-theme"></p>
          <details><summary>선택할 운세 원문</summary><blockquote lang="en"></blockquote></details>
        </div>
        <div class="fortune-pick-actions">
          <button type="button" class="fortune-primary fortune-confirm" disabled>이 운세로 책 열기</button>
          <button type="button" class="fortune-retry" hidden>다시 조회</button>
          <button type="button" class="fortune-back">입력 수정</button>
        </div>
        <details class="fortune-import">
          <summary>제공 사이트에서 직접 고르기</summary>
          <p>새 창에서 별자리를 고르고 Send를 누르세요. 결과의 Copy로 원문을 복사해 여기에 붙여넣으면 같은 별자리의 월간 운세를 불러와요.</p>
          <a href="https://freehoroscopeapi.com/explorer?endpoint=monthly" target="_blank" rel="noopener noreferrer">FreeHoroscopeAPI 열기 ↗</a>
          <label>원문 JSON 또는 요청 주소<textarea rows="2" class="fortune-source-input" spellcheck="false"></textarea></label>
          <button type="button" class="fortune-import-button">선택한 운세 가져오기</button>
          <p class="fortune-import-status" role="status"></p>
        </details>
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
        <a class="fortune-source-link" target="_blank" rel="noopener noreferrer">선택한 월간 운세 응답 보기 ↗</a> · <a href="https://freehoroscopeapi.com" target="_blank" rel="noopener noreferrer">Powered by FreeHoroscopeAPI</a>
      </details>
    </section>
  </main>`

  const get = <T extends HTMLElement = HTMLElement>(selector: string) => panel.querySelector<T>(selector)!
  const intake = get('.fortune-intake')
  const form = get<HTMLFormElement>('#fortune-form')
  const birthday = get<HTMLInputElement>('input[name=birthday]')
  const birthTime = get<HTMLInputElement>('input[name=birthTime]')
  const invitation = get('.fortune-invitation')
  const picker = get('.fortune-picker')
  const signSelect = get<HTMLSelectElement>('.fortune-sign')
  const confirm = get<HTMLButtonElement>('.fortune-confirm')
  const retry = get<HTMLButtonElement>('.fortune-retry')
  const preview = get('.fortune-preview')
  const sourceInput = get<HTMLTextAreaElement>('.fortune-source-input')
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
  let selection: { sign: StorySign; reading: FortuneReading; book: Book } | undefined
  let request: AbortController | undefined
  let completed = new Set<number>()
  let book: Book
  let page = -1
  let turn: { paper: PaperTurn; progress: number; frame?: number } | undefined
  let gesture: { id: number; x: number; y: number; direction: number; span: number; started: number } | undefined
  let draggedCover = false

  function makePage(index: number) {
    if (index === book.pages.length) {
      const scene = illustrate(book, book.pages.length - 1)
      const copy = document.createElement('article')
      copy.className = 'fortune-page-copy fortune-verdict'
      copy.innerHTML = `<h2></h2><p class="fortune-score"></p><strong class="fortune-verdict-theme"></strong>
        <p class="fortune-verdict-text"></p><details class="fortune-evidence"><summary>풀이에 담은 원문 한 줄</summary><blockquote lang="en"></blockquote></details><details class="fortune-calculation"><summary>별빛 점수 계산법</summary><p></p></details>`
      const { score, opportunities, cautions, outlook, advice, heading } = book.verdict
      copy.querySelector('h2')!.textContent = heading
      copy.querySelector('.fortune-score')!.textContent = `별빛 점수 ${score} / 100점`
      copy.querySelector('strong')!.textContent = book.label
      copy.querySelector('.fortune-verdict-text')!.textContent = outlook + ' ' + advice
      copy.querySelector('blockquote')!.textContent = book.verdict.evidence
      copy.querySelector('.fortune-calculation p')!.textContent = `선택한 원문에서 기회·성장을 나타내는 문장은 ${opportunities}개, 부담·주의를 나타내는 문장은 ${cautions}개로 읽었어요. 별빛 우체국은 양쪽에 중립 1표씩을 더한 뒤 기회 쪽 비율을 100점으로 환산해 반올림해요. 두 신호가 함께 있으면 양쪽에 한 번씩 셉니다. 이 점수는 동화책의 자체 해석이에요.`
      return [scene.host, copy] as const
    }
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
    const ending = index === book.pages.length
    get('#fortune-progress').textContent = ending ? '이달의 총평' : `${index + 1} / ${book.pages.length}장`
    next.textContent = index === book.pages.length - 1 ? '이번 달 총평 보기' : '다음 장'
    next.hidden = ending
    previous.disabled = index === 0
    next.disabled = ending
    const following = book.pages[index + 1]
    if (following) new Image().src = following.image
  }

  function lift(direction: number) {
    const dest = page + direction
    if (turn || dest < 0 || dest > book.pages.length) return false
    const content = makePage(dest)
    if (page < 0) {
      const width = cover.offsetWidth, height = cover.offsetHeight
      stage.dataset.turning = 'cover'
      spread.replaceChildren(...content)
      spread.hidden = false
      const scaleX = width / spread.offsetWidth, scaleY = height / spread.offsetHeight
      spread.style.transformOrigin = 'center top'
      const lining = document.createElement('div')
      lining.className = 'fortune-cover-lining'
      lining.setAttribute('aria-hidden', 'true')
      lining.style.width = width + 'px'
      lining.style.height = height + 'px'
      stage.append(lining)
      const portrait = singlePage.matches
      const paper: PaperTurn = {
        draw(p) {
          const eased = p * p * (3 - 2 * p)
          spread.style.transform = `scale(${scaleX + (1 - scaleX) * eased},${scaleY + (1 - scaleY) * eased})`
          const angle = (portrait ? -90 : -180) * p
          const pose = `translateX(${portrait ? 0 : width * .5 * eased}px) rotateY(${angle}deg)`
          cover.style.transform = lining.style.transform = pose
          cover.style.visibility = angle > -90 ? 'visible' : 'hidden'
          lining.style.visibility = angle < -90 ? 'visible' : 'hidden'
        },
        finish(commit) {
          spread.style.removeProperty('transform')
          spread.style.removeProperty('transform-origin')
          lining.remove()
          cover.style.removeProperty('visibility')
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
      const paper = foldPaper(stage, spread, content, direction, singlePage.matches)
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
    const focused = document.activeElement
    showNumber(page + direction)
    if (focused === next && next.disabled || focused === previous && previous.disabled)
      stage.focus({ preventScroll: true })
  }

  singlePage.addEventListener('change', () => {
    gesture = undefined
    finish(false, 0)
  })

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
    if (lift(direction)) settle(true, direction)
  }

  cover.addEventListener('click', event => {
    if (!draggedCover || event.detail === 0) turnPage(1)
    draggedCover = false
  })
  previous.addEventListener('click', () => void turnPage(-1))
  next.addEventListener('click', () => void turnPage(1))
  function showIntake() {
    request?.abort()
    request = undefined
    selection = undefined
    readingSection.hidden = true
    picker.hidden = true
    intake.hidden = false
    invitation.hidden = false
    panel.scrollTop = 0
  }
  function edit() {
    if (turn) return
    showIntake()
    birthday.focus({ preventScroll: true })
  }
  get('.fortune-edit').addEventListener('click', edit)
  get('.fortune-back').addEventListener('click', edit)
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
      if (Math.abs(dy) > Math.abs(dx) || !lift(dir)) {
        gesture = undefined
        return
      }
      gesture.direction = dir
      draggedCover = page < 0
      stage.setPointerCapture(event.pointerId)
    }
    if (turn) {
      turn.progress = Math.min(1, Math.max(0, -gesture.direction * dx / gesture.span))
      if (!reducedMotion.matches) turn.paper.draw(turn.progress)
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

  async function lookup(sign: StorySign) {
    request?.abort()
    const controller = new AbortController()
    request = controller
    selection = undefined
    signSelect.value = sign[0]
    confirm.disabled = true
    retry.hidden = true
    preview.hidden = true
    loading.hidden = false
    status.textContent = `${sign[1]}의 이번 달 운세를 조회하고 있어요.`
    try {
      const reading = await fetchMonthly(sign, controller.signal)
      if (controller.signal.aborted) return
      const candidate = buildBook(reading, sign, birthTime.value)
      selection = { sign, reading, book: candidate }
      preview.querySelector('h3')!.textContent = candidate.verdict.heading.replace(' 총평', ' 운세')
      get('.fortune-preview-theme').textContent = candidate.label
      preview.querySelector('blockquote')!.textContent = reading.horoscope
      preview.querySelector('details')!.open = false
      preview.hidden = false
      confirm.disabled = false
      status.textContent = ''
    } catch {
      if (controller.signal.aborted) return
      status.textContent = '이번 달 운세를 불러오지 못했어요. 잠시 뒤 다시 조회해 주세요.'
      retry.hidden = false
    } finally {
      if (request === controller) {
        request = undefined
        loading.hidden = true
      }
    }
  }

  const selectedSign = () => signs[signSelect.selectedIndex]
  signSelect.addEventListener('change', () => void lookup(selectedSign()))
  retry.addEventListener('click', () => void lookup(selectedSign()))
  get('.fortune-import-button').addEventListener('click', () => {
    const sign = signFromSource(sourceInput.value)
    const message = get('.fortune-import-status')
    if (!sign) {
      message.textContent = '이번 달 월간 운세의 응답 JSON이나 별자리가 들어 있는 요청 주소를 붙여넣어 주세요.'
      sourceInput.focus()
      return
    }
    message.textContent = ''
    sourceInput.value = ''
    get<HTMLDetailsElement>('.fortune-import').open = false
    signSelect.focus()
    void lookup(sign)
  })

  birthday.max = seoulDate.format(new Date())
  form.addEventListener('submit', event => {
    event.preventDefault()
    if (!form.reportValidity()) return
    invitation.hidden = true
    picker.hidden = false
    sourceInput.value = ''
    get('.fortune-import-status').textContent = ''
    get<HTMLDetailsElement>('.fortune-import').open = false
    signSelect.focus()
    void lookup(signFromBirthday(birthday.value))
  })

  confirm.addEventListener('click', async () => {
    const chosen = selection
    if (!chosen || confirm.disabled) return
    const { reading, sign } = chosen
    if (reading.date !== currentMonth()) return void lookup(sign)
    confirm.disabled = true
    book = chosen.book
    const art = illustrate(book, -1)
    await Promise.all([prepareImage(art.plate), prepareImage(art.actor)])
    if (selection !== chosen) return
    completed = new Set<number>()
    get('.fortune-cover-art').replaceChildren(art.host)
    get('.fortune-cover-title').textContent = book.guest.title
    get('.fortune-cover-brand').textContent = sign[1] + ' · 별빛 우체국'
    new Image().src = book.pages[0].image
    page = -1
    spread.hidden = true
    navigation.hidden = true
    cover.hidden = false
    details.open = false
    get('#fortune-reading-date').textContent = `${reading.date.slice(0, 4)}년 ${Number(reading.date.slice(5))}월 · ${sign[2]} ${sign[1]}`
    get('.fortune-theme').textContent = `이야기에 담은 주제 · ${book.label}`
    get('.fortune-original').textContent = reading.horoscope
    get<HTMLAnchorElement>('.fortune-source-link').href = sourceURL(sign)
    intake.hidden = true
    readingSection.hidden = false
    panel.scrollTop = 0
    cover.focus({ preventScroll: true })
  })

  return {
    setActive(active: boolean) {
      if (!active) {
        gesture = undefined
        finish(false, 0)
        showIntake()
      }
    },
  }
}
