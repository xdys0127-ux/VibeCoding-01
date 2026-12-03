import './fortune-storybook.css'
import { buildBook, signFromBirthday } from './fortune-story'
import type { FortuneReading, StorySign } from './fortune-story'

const endpoint = 'https://freehoroscopeapi.com/api/v1/get-horoscope/daily'
const seoulDate = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul' })
type Book = ReturnType<typeof buildBook>

export function createFortuneStorybookExample(panel: HTMLElement) {
  panel.innerHTML = `<main class="fortune-storybook">
    <div class="fortune-intake">
      <section class="fortune-invitation">
        <p class="fortune-brand">별빛 우체국</p>
        <h1>오늘의 운세,<br>나만의 그림책</h1>
        <p class="fortune-intro">태어난 날의 별자리에 오늘의 이야기를 담아, 열 장의 겨울 그림책을 만들어요.</p>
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
            <span class="fortune-cover-title">눈 내리는 밤,<br>한지등 하나</span>
          </span>
          <img src="${import.meta.env.BASE_URL}fortune-storybook/cover.webp?edition=paper-theatre" alt="" width="896" height="1120" draggable="false">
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
        <summary>오늘의 운세 원문</summary>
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
  let book: Book
  let page = -1
  let turning = false
  let gesture: { id: number; x: number; y: number } | undefined

  function makePage(index: number) {
    const { image, alt, title: heading, body } = book.pages[index]
    const picture = new Image()
    picture.className = 'fortune-picture'
    picture.alt = alt
    picture.draggable = false
    picture.src = image
    const copy = document.createElement('article')
    copy.className = 'fortune-page-copy'
    const chapter = document.createElement('h2')
    chapter.textContent = heading
    const paragraph = document.createElement('p')
    paragraph.textContent = body
    copy.append(chapter, paragraph)
    return [picture, copy] as const
  }

  async function prepareImage(image: HTMLImageElement) {
    await image.decode().catch(() => {})
  }

  function renderPage(index: number, content: ReturnType<typeof makePage>) {
    page = index
    spread.replaceChildren(...content)
    get('#fortune-progress').textContent = `${index + 1} / ${book.pages.length}장`
    previous.disabled = index === 0
    next.disabled = index === book.pages.length - 1
    const following = book.pages[index + 1]
    if (following) new Image().src = following.image
  }

  function animateLeaf(element: HTMLElement, direction: number, isCover = false) {
    if (reducedMotion.matches) return Promise.resolve()
    const start = isCover && !singlePage.matches ? 'translateX(-50%)' : ''
    return element.animate([
      { transform: `${start} rotateY(0deg)` },
      { transform: `translateX(0) rotateY(${-180 * direction}deg)` },
    ], { duration: isCover ? 620 : 510, easing: 'cubic-bezier(.42, .06, .24, 1)', fill: 'forwards' }).finished.catch(() => {})
  }

  async function openCover() {
    if (turning || page !== -1) return
    turning = true
    stage.dataset.turning = 'cover'
    const first = makePage(0)
    await prepareImage(first[0])
    renderPage(0, first)
    spread.hidden = false
    const animation = animateLeaf(cover, 1, true)
    await animation
    cover.hidden = true
    cover.getAnimations().forEach(effect => effect.cancel())
    navigation.hidden = false
    stage.focus({ preventScroll: true })
    delete stage.dataset.turning
    turning = false
  }

  async function turnPage(direction: number) {
    if (page < 0) {
      if (direction > 0) await openCover()
      return
    }
    const destination = page + direction
    if (turning || destination < 0 || destination >= book.pages.length) return
    turning = true
    const content = makePage(destination)
    await prepareImage(content[0])
    if (!reducedMotion.matches) {
      const flip = document.createElement('div')
      flip.className = `fortune-leaf ${direction < 0 ? 'fortune-leaf-backward' : ''}`
      flip.setAttribute('aria-hidden', 'true')
      const oldPage = Array.from(spread.children)
      const clone = (node: Element) => node.cloneNode(true)
      const front = document.createElement('div')
      front.className = 'fortune-leaf-front'
      const back = document.createElement('div')
      back.className = 'fortune-leaf-back'
      const mobile = singlePage.matches
      if (mobile) {
        front.append(...oldPage.map(clone))
        back.append(...content.map(clone))
      } else {
        const turnSide = direction > 0 ? 1 : 0
        front.append(clone(oldPage[turnSide]))
        back.append(clone(content[1 - turnSide]))
      }
      flip.append(front, back)
      const hold = document.createElement('div')
      hold.className = direction > 0 ? 'fortune-leaf-hold' : 'fortune-leaf-hold fortune-leaf-hold-right'
      hold.setAttribute('aria-hidden', 'true')
      if (!mobile) hold.append(clone(oldPage[direction > 0 ? 0 : 1]))
      stage.dataset.turning = 'page'
      renderPage(destination, content)
      if (!mobile) stage.append(hold)
      stage.append(flip)
      await animateLeaf(flip, direction)
      flip.remove()
      hold.remove()
      delete stage.dataset.turning
    } else renderPage(destination, content)
    turning = false
    if (document.activeElement === document.body || document.activeElement === next && next.disabled ||
        document.activeElement === previous && previous.disabled) stage.focus({ preventScroll: true })
  }

  cover.addEventListener('click', () => void openCover())
  previous.addEventListener('click', () => void turnPage(-1))
  next.addEventListener('click', () => void turnPage(1))
  get('.fortune-edit').addEventListener('click', () => {
    if (turning) return
    readingSection.hidden = true
    intake.hidden = false
    panel.scrollTop = 0
    birthday.focus({ preventScroll: true })
  })
  readingSection.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault()
      void turnPage(event.key === 'ArrowRight' ? 1 : -1)
    }
  })
  stage.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0 || turning) return
    gesture = { id: event.pointerId, x: event.clientX, y: event.clientY }
  })
  stage.addEventListener('pointerup', event => {
    if (gesture?.id !== event.pointerId) return
    const dx = event.clientX - gesture.x
    const dy = event.clientY - gesture.y
    gesture = undefined
    if (Math.abs(dx) >= 40 && Math.abs(dx) > Math.abs(dy) * 1.25) void turnPage(dx < 0 ? 1 : -1)
  })
  stage.addEventListener('pointercancel', () => { gesture = undefined })
  stage.addEventListener('pointerleave', () => { gesture = undefined })

  async function fetchReading(sign: StorySign, signal: AbortSignal) {
    const key = `${seoulDate.format(new Date())}:${sign[0]}`
    const cached = readings.get(key)
    if (cached) return cached
    const url = new URL(endpoint)
    url.searchParams.set('sign', sign[0])
    const response = await fetch(url, { signal: AbortSignal.any([signal, AbortSignal.timeout(12000)]) })
    if (!response.ok) throw new Error('Reading unavailable')
    const { data } = await response.json()
    if (typeof data?.sign !== 'string' || data.sign.toLowerCase() !== sign[0] ||
        data.period !== 'daily' || !/^\d{4}-\d{2}-\d{2}$/.test(data.date) ||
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
    status.textContent = `${sign[1]} 운세를 가져와 동화책을 만드는 중이에요.`
    try {
      const reading = await fetchReading(sign, controller.signal)
      await prepareImage(cover.querySelector('img')!)
      if (controller.signal.aborted) return
      book = buildBook(reading, sign, time)
      page = -1
      spread.hidden = true
      navigation.hidden = true
      cover.hidden = false
      details.open = false
      get('#fortune-reading-date').textContent = `${reading.date} · ${sign[2]} ${sign[1]}`
      get('.fortune-theme').textContent = `이야기에 담은 주제 · ${book.label}`
      get('.fortune-original').textContent = reading.horoscope
      intake.hidden = true
      readingSection.hidden = false
      panel.scrollTop = 0
      cover.focus({ preventScroll: true })
      status.textContent = ''
    } catch {
      status.textContent = controller.signal.aborted ? '' : '오늘의 운세를 불러오지 못했어요. 잠시 뒤 다시 눌러 주세요.'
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
      }
    },
  }
}
