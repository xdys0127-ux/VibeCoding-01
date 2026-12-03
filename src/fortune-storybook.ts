import './fortune-storybook.css'
import { signs, buildBook } from './fortune-story'
import type { FortuneReading, StorySign } from './fortune-story'

export function createFortuneStorybookExample(panel: HTMLElement) {
  panel.innerHTML = `<div class="fortune-storybook">
    <header class="masthead"><span aria-hidden="true">✦</span> 별빛 우체국</header>
    <main>
      <div class="spread">
        <div class="art">
          <img src="${import.meta.env.BASE_URL}fortune-storybook/cover.webp" alt="눈 내린 한옥 마루에서 소울이와 친구, 어린 양이 달을 바라본다." width="682" height="682" fetchpriority="high">
        </div>
        <section class="intro">
          <h1>눈 내리는 밤,<br>한지등 하나</h1>
          <p class="intro-copy">눈밭의 작은 발자국을 따라간 소울이. 겨울 한옥에서 어린 양의 집으로 가는 길에 하나뿐인 등불을 만들어요.</p>
          <button class="primary" id="fortune-read-winter" type="button">겨울 동화 읽기</button>
          <details class="fortune-options">
            <summary>오늘의 운세로 이야기 열기</summary>
            <form id="fortune-form">
              <fieldset>
                <legend>나의 별자리</legend>
                <div id="fortune-signs"></div>
              </fieldset>
              <button type="submit">운세와 동화 열기</button>
              <p id="fortune-status" role="status"></p>
            </form>
          </details>
        </section>
      </div>
      <section id="fortune-reading" hidden aria-labelledby="fortune-book-title">
        <div class="reading-header">
          <div><p id="fortune-reading-date" hidden></p><h2 id="fortune-book-title"></h2></div>
          <button type="button" id="fortune-return-to-cover">표지로 돌아가기</button>
        </div>
        <details id="fortune-details" hidden>
          <summary>오늘의 운세 보기</summary>
          <p id="fortune-theme"></p>
          <p id="fortune-method"></p>
          <blockquote id="fortune-original" lang="en"></blockquote>
          <a href="https://freehoroscopeapi.com">Powered by FreeHoroscopeAPI</a>
        </details>
        <div class="sheet">
          <img id="fortune-chapter-image" width="682" height="682" alt="">
          <div class="page-copy">
            <span class="page-ornament" aria-hidden="true">✦</span>
            <h3 id="fortune-chapter-title" tabindex="-1"></h3>
            <p id="fortune-chapter-text"></p>
          </div>
        </div>
        <nav aria-label="책장 넘기기">
          <button type="button" id="fortune-previous">이전 쪽</button>
          <output id="fortune-progress" aria-live="polite"></output>
          <button type="button" id="fortune-next">다음 쪽</button>
        </nav>
      </section>
    </main>
    <footer><span>소울리딩 캐릭터와 함께하는 그림책</span><a href="https://freehoroscopeapi.com">Powered by FreeHoroscopeAPI</a></footer>
  </div>`

  const form = panel.querySelector<HTMLFormElement>('#fortune-form')!
  const choices = panel.querySelector<HTMLElement>('#fortune-signs')!
  const status = panel.querySelector<HTMLElement>('#fortune-status')!
  const readingSection = panel.querySelector<HTMLElement>('#fortune-reading')!
  const chapter = panel.querySelector<HTMLElement>('#fortune-chapter-title')!
  const chapterImage = panel.querySelector<HTMLImageElement>('#fortune-chapter-image')!
  const fortuneDetails = panel.querySelector<HTMLDetailsElement>('#fortune-details')!
  const winterButton = panel.querySelector<HTMLButtonElement>('#fortune-read-winter')!
  const previous = panel.querySelector<HTMLButtonElement>('#fortune-previous')!
  const next = panel.querySelector<HTMLButtonElement>('#fortune-next')!
  let book: ReturnType<typeof buildBook>
  let page = 0
  let request: AbortController | undefined
  const readings = new Map<string, FortuneReading>()
  const koreanDate = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul' })

  for (const [id, name, symbol] of signs) {
    const label = document.createElement('label')
    const radio = document.createElement('input')
    radio.type = 'radio'
    radio.name = 'sign'
    radio.value = id
    radio.required = true
    const tile = document.createElement('span')
    const mark = document.createElement('span')
    mark.className = 'symbol'
    mark.setAttribute('aria-hidden', 'true')
    mark.textContent = symbol
    tile.append(mark, name)
    label.append(radio, tile)
    choices.append(label)
  }

  function showPage(focus = false) {
    const { title, body, image, alt } = book.pages[page]
    chapterImage.src = image
    chapterImage.alt = alt
    chapter.textContent = title
    panel.querySelector('#fortune-chapter-text')!.textContent = body
    panel.querySelector('#fortune-progress')!.textContent = `${page + 1} / ${book.pages.length}쪽`
    previous.disabled = page === 0
    next.disabled = page === book.pages.length - 1
    if (focus) chapter.focus({ preventScroll: true })
  }
  previous.addEventListener('click', () => { if (page > 0) { page--; showPage(true) } })
  next.addEventListener('click', () => { if (page < book.pages.length - 1) { page++; showPage(true) } })
  panel.querySelector('#fortune-return-to-cover')!.addEventListener('click', () => {
    winterButton.focus()
  })

  function openBook(reading?: FortuneReading, sign?: StorySign) {
    book = buildBook(reading, sign)
    page = 0
    const date = panel.querySelector<HTMLElement>('#fortune-reading-date')!
    date.hidden = !reading
    fortuneDetails.hidden = !reading
    fortuneDetails.open = false
    panel.querySelector('#fortune-book-title')!.textContent = book.title
    if (reading && sign) {
      date.textContent = `${reading.date} · ${sign[1]}`
      panel.querySelector('#fortune-theme')!.textContent = `동화에 담은 주제 · ${book.label}`
      panel.querySelector('#fortune-method')!.textContent = book.method
      panel.querySelector('#fortune-original')!.textContent = reading.horoscope
    }
    readingSection.hidden = false
    showPage(true)
    readingSection.scrollIntoView({ block: 'start' })
  }

  winterButton.addEventListener('click', () => openBook())

  async function fetchReading(sign: string, signal: AbortSignal) {
    const date = koreanDate.format(new Date())
    const key = `${date}:${sign}`
    const cached = readings.get(key)
    if (cached) return cached
    const url = new URL('https://freehoroscopeapi.com/api/v1/get-horoscope/daily')
    url.searchParams.set('sign', sign)
    url.searchParams.set('day', date)
    const response = await fetch(url, { signal: AbortSignal.any([signal, AbortSignal.timeout(12000)]) })
    if (!response.ok) throw new Error('reading unavailable')
    const { data } = await response.json()
    if (data?.sign?.toLowerCase() !== sign || data.period !== 'daily' ||
        !/^\d{4}-\d{2}-\d{2}$/.test(data.date) || typeof data.horoscope !== 'string' || !data.horoscope.trim()) {
      throw new Error('invalid reading')
    }
    const reading: FortuneReading = data
    readings.set(key, reading)
    return reading
  }

  form.addEventListener('submit', async event => {
    event.preventDefault()
    if (request) return
    const sign = signs.find(entry => entry[0] === new FormData(form).get('sign'))
    if (!sign) return
    const button = form.querySelector('button')!
    const controller = new AbortController()
    request = controller
    button.disabled = true
    winterButton.disabled = true
    form.querySelector('fieldset')!.disabled = true
    status.textContent = '오늘의 운세를 불러오는 중이에요.'
    try {
      const reading = await fetchReading(sign[0], controller.signal)
      if (!controller.signal.aborted) openBook(reading, sign)
      status.textContent = ''
    } catch {
      status.textContent = controller.signal.aborted ? '' : '운세를 불러오지 못했어요. 잠시 뒤 다시 눌러주세요.'
    } finally {
      request = undefined
      button.disabled = false
      winterButton.disabled = false
      form.querySelector('fieldset')!.disabled = false
    }
  })

  return {
    setActive(active: boolean) {
      if (!active) request?.abort()
    },
  }
}
