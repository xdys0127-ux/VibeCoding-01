import './style.css'
import './bubble-wrap.css'
import './character-orb.css'
import './tarot.css'
import './experience-ui.css'
import './tarot-catalog.css'
import './firework-drawing.css'
import './typing-dog.css'
import './claw-machine.css'
import './tarot-room.css'
import './water-touch.css'
import './snow.css'
import './scarf.css'
import './akashic.css'
import './clover.css'
import './rubber-face.css'
import './navigation.css'
import './start-screen.css'
import './minecraft.css'
import './paper-punch.css'
import './voyage.css'
import './pixel-studio.css'
import './workshop-window.css'
import { createFireworksExample } from './fireworks'
import { createBubbleWrapExample } from './bubble-wrap'
import { createCharacterOrbExample } from './character-orb'
import { createTarotExample } from './tarot'
import { createExperienceUI } from './experience-ui'
import { createTypingDogExample } from './typing-dog'
import { createClawMachineExample } from './claw-machine'
import { createTarotRoomExample } from './tarot-room'
import { createWaterTouchExample } from './water-touch'
import { createSnowExample } from './snow'
import { createScarfExample } from './scarf'
import { createAkashicExample } from './akashic'
import { createCloverExample } from './clover'
import { createRubberFaceExample } from './rubber-face'
import { createMineCraftExample } from './minecraft'
import { createPaperPunchExample } from './paper-punch'
import { createVoyageExample } from './voyage'
import { createPixelStudioExample } from './pixel-studio'
import { createForestPlanet } from './forest-planet'
import { workshopIcon } from './workshop-desktop'
import { mountWorkshopShortcuts } from './workshop-shortcuts'
import { createGuestbook } from './guestbook'
import { createFortuneStorybookExample } from './fortune-storybook'

type Example = {
  id: string
  name: string
  title?: string
  theme: string
  create: (panel: HTMLElement) => { setActive(active: boolean): void }
}
type ExampleView = { example: Example; panel: HTMLElement; instance: ReturnType<Example['create']> | null }

const examples: Example[] = [
  { id: 'fireworks', name: '불꽃놀이', title: '밤의 아틀리에', theme: '#0b1424', create: createFireworksExample },
  { id: 'bubble-wrap', name: '뽁뽁이', title: '마음껏, 뽁뽁.', theme: '#232728', create: createBubbleWrapExample },
  { id: 'character-orb', name: '캐릭터 구', title: '눈이 마주치는 순간.', theme: '#f4f3ed', create: createCharacterOrbExample },
  { id: 'tarot', name: '타로', title: '손끝에 닿은, 오늘의 한 장.', theme: '#121c1b', create: createTarotExample },
  { id: 'typing-dog', name: '타이핑', title: '작은 강아지와 단어 비.', theme: '#87b96d', create: createTypingDogExample },
  { id: 'claw-machine', name: '인형뽑기', title: '오늘의 작은 행운.', theme: '#f8e8ef', create: createClawMachineExample },
  { id: 'tarot-room', name: '타로상담소', theme: '#eee4f2', create: createTarotRoomExample },
  { id: 'snow', name: 'Snow', theme: '#526b84', create: createSnowExample },
  { id: 'water-touch', name: 'WaterTouch', theme: '#0b3038', create: createWaterTouchExample },
  { id: 'scarf', name: '목도리 뜨기', theme: '#f3ecdf', create: createScarfExample },
  { id: 'akashic', name: '코드 포레스트', theme: '#08140f', create: createAkashicExample },
  { id: 'clover', name: '네잎클로버', theme: '#10291e', create: createCloverExample },
  { id: 'rubber-face', name: '고무 인간', theme: '#261e33', create: createRubberFaceExample },
  { id: 'minecraft', name: 'MineCraft', theme: '#182d2e', create: createMineCraftExample },
  { id: 'paper-punch', name: '페이퍼 펀치', theme: '#f1eee4', create: createPaperPunchExample },
  { id: 'voyage', name: '픽셀 항해', theme: '#173743', create: createVoyageExample },
  { id: 'pixel-studio', name: '픽셀 스튜디오', theme: '#f5eee5', create: createPixelStudioExample },
  { id: 'forest-planet', name: '동물의 숲', theme: '#aecfca', create: createForestPlanet },
  { id: 'fortune-storybook', name: '운세 동화책', title: '별빛 우체국', theme: '#f5eddd', create: createFortuneStorybookExample },
]

const icon = (path: string) => `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.28" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`
const homeIcon = icon('<path d="m2.8 9.2 7.2-6.1 7.2 6.1M4.8 8.3v8.1h10.4V8.3m-7.1 8.1v-4.8h3.8v4.8"/>')
const app = document.querySelector<HTMLDivElement>('#app')!
app.innerHTML = `
  <a class="examples-home-link" href="#home" aria-label="예제 홈으로" title="예제 홈으로" hidden>${homeIcon}</a>
  <main class="workshop-home" aria-labelledby="workshop-home-title" hidden>
    <a class="workshop-guestbook-link" href="#guestbook">${workshopIcon('guestbook')}<span>방명록</span></a>
    <div class="workshop-desktop">
      <div class="workshop-home-content">
        <h1 id="workshop-home-title" class="workshop-home-title" tabindex="-1">바이브코딩 워크숍</h1>
        <nav class="workshop-examples" aria-label="바탕화면 예제">
          ${examples.map(({ id, name }) => `
            <a class="workshop-example" href="#${id}" data-example="${id}">
              <span class="workshop-example-icon">${workshopIcon(id)}</span>
              <span class="workshop-example-name">${name}</span>
            </a>`).join('')}
        </nav>
      </div>
    </div>
    <footer class="workshop-taskbar">
      <button class="workshop-start-button" type="button" aria-expanded="false" aria-controls="workshop-program-menu">${workshopIcon('pixel-studio')}<span>시작</span></button>
      <span class="workshop-task-count">${examples.length}개 예제</span>
      <time class="workshop-clock" aria-label="현재 시각"></time>
    </footer>
    <section id="workshop-program-menu" class="workshop-program-menu" aria-labelledby="workshop-program-title" hidden>
      <header><h2 id="workshop-program-title">예제 찾기</h2><button class="workshop-program-close" type="button" aria-label="예제 찾기 닫기">×</button></header>
      <input class="workshop-program-search" type="search" aria-label="예제 이름 검색" placeholder="예제 이름 검색" autocomplete="off">
      <nav class="workshop-program-list" aria-label="검색한 예제">
        ${examples.map(({ id, name }) => `<a href="#${id}">${workshopIcon(id)}<span>${name}</span></a>`).join('')}
      </nav>
      <p class="workshop-program-empty" role="status" hidden>일치하는 예제가 없어요.</p>
    </section>
  </main>
  <div class="example-panels" hidden>
    <header class="workshop-window-titlebar" hidden><span class="workshop-window-icon"></span><span class="workshop-window-title"></span></header>
    <div class="workshop-window-body">
      <section id="panel-guestbook" class="example-panel" aria-label="방명록" tabindex="-1" hidden></section>
      ${examples.map(({ id, name }) => `<section id="panel-${id}" class="example-panel" aria-label="${name}" tabindex="-1" hidden></section>`).join('')}
    </div>
  </div>
`

const home = app.querySelector<HTMLElement>('.workshop-home')!
const heading = app.querySelector<HTMLElement>('#workshop-home-title')!
const homeLink = app.querySelector<HTMLAnchorElement>('.examples-home-link')!
const grid = app.querySelector<HTMLElement>('.workshop-examples')!
const links = Array.from(grid.querySelectorAll('a'))
const desktop = app.querySelector<HTMLElement>('.workshop-desktop')!
const shortcuts = mountWorkshopShortcuts(desktop, links)
const startButton = app.querySelector<HTMLButtonElement>('.workshop-start-button')!
const programs = app.querySelector<HTMLElement>('.workshop-program-menu')!
const search = app.querySelector<HTMLInputElement>('.workshop-program-search')!
const programLinks = Array.from(programs.querySelectorAll('a'))
const noPrograms = app.querySelector<HTMLElement>('.workshop-program-empty')!
const clock = app.querySelector<HTMLTimeElement>('.workshop-clock')!
const windowTitlebar = app.querySelector<HTMLElement>('.workshop-window-titlebar')!
const windowTitle = app.querySelector<HTMLElement>('.workshop-window-title')!
const windowIcon = app.querySelector<HTMLElement>('.workshop-window-icon')!
const panels = app.querySelector<HTMLElement>('.example-panels')!
const themeColor = document.querySelector('meta[name="theme-color"]')
const experienceUI = createExperienceUI(app)
const views = new Map<string, ExampleView>(examples.map(example => [example.id, {
  example,
  panel: document.getElementById(`panel-${example.id}`)!,
  instance: null,
}]))
views.set('guestbook', {
  example: { id: 'guestbook', name: '방명록', theme: '#e9f0c9', create: createGuestbook },
  panel: document.getElementById('panel-guestbook')!,
  instance: null,
})
let activeView: ExampleView | undefined

const formatClock = new Intl.DateTimeFormat('ko-KR', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
function updateClock() {
  if (home.hidden) return
  const now = new Date()
  clock.textContent = formatClock.format(now)
  clock.dateTime = now.toISOString()
}
window.setInterval(updateClock, 15000)

const normalizeSearch = (text: string) => text.normalize('NFKC').toLocaleLowerCase().replace(/\s/g, '')
const programKeywords = examples.map(({ name, id, title }) => normalizeSearch(`${name} ${id} ${title ?? ''}`))
function filterPrograms() {
  const value = normalizeSearch(search.value)
  let hits = 0
  programLinks.forEach((link, index) => {
    link.hidden = !programKeywords[index].includes(value)
    if (!link.hidden) hits++
  })
  noPrograms.hidden = hits > 0
}

function closePrograms(restoreFocus = false) {
  if (programs.hidden) return
  programs.hidden = true
  startButton.setAttribute('aria-expanded', 'false')
  if (restoreFocus) startButton.focus()
}
startButton.addEventListener('click', () => {
  if (!programs.hidden) { closePrograms(true); return }
  search.value = ''
  filterPrograms()
  programs.hidden = false
  startButton.setAttribute('aria-expanded', 'true')
  if (matchMedia('(pointer: fine)').matches) search.focus({ preventScroll: true })
})
programs.querySelector('button')!.addEventListener('click', () => closePrograms(true))
search.addEventListener('input', filterPrograms)
search.addEventListener('keydown', event => {
  if (event.key !== 'ArrowDown' && event.key !== 'Enter') return
  const first = programLinks.find(link => !link.hidden)
  if (!first) return
  event.preventDefault()
  if (event.key === 'ArrowDown') first.focus()
  else first.click()
})
home.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !programs.hidden) { event.preventDefault(); closePrograms(true) }
})
home.addEventListener('pointerdown', event => {
  if (event.target instanceof Node && !programs.contains(event.target) && !startButton.contains(event.target)) closePrograms()
})

function showRoute(moveFocus: boolean) {
  const next = views.get(location.hash.slice(1))
  if (next === activeView && app.dataset.example) return
  shortcuts.clearActivation()
  experienceUI.clear()
  if (activeView) {
    activeView.panel.hidden = true
    activeView.instance?.setActive(false)
    activeView.panel.querySelectorAll<HTMLDialogElement>('dialog[open]').forEach(dialog => dialog.close())
  }
  activeView = next
  home.hidden = !!next
  homeLink.hidden = panels.hidden = !next
  const framed = !!next && !['pixel-studio', 'guestbook'].includes(next.example.id)
  app.toggleAttribute('data-workshop-window', framed)
  windowTitlebar.hidden = !framed
  closePrograms()

  if (!next) {
    app.dataset.example = 'home'
    document.title = '바이브코딩 워크숍'
    themeColor?.setAttribute('content', '#1d3854')
    desktop.scrollTop = 0
    shortcuts.refresh()
    updateClock()
    if (moveFocus) heading.focus({ preventScroll: true })
    return
  }

  const { example, panel } = next
  app.dataset.example = example.id
  if (framed) {
    windowTitle.textContent = example.name
    windowIcon.innerHTML = workshopIcon(example.id)
  }
  document.title = `${example.title ?? example.name} · 바이브코딩 워크숍`
  themeColor?.setAttribute('content', example.theme)
  panel.hidden = false
  next.instance ??= example.create(panel)
  next.instance.setActive(true)
  if (!['guestbook', 'fortune-storybook'].includes(example.id)) experienceUI.select(example.id, panel)
  if (moveFocus && !panel.contains(document.activeElement)) panel.focus({ preventScroll: true })
}

grid.addEventListener('keydown', event => {
  if (event.altKey || event.metaKey || event.ctrlKey || event.shiftKey) return
  if (!(event.target instanceof HTMLAnchorElement)) return
  const index = links.indexOf(event.target)
  if (index < 0) return
  if (shortcuts.focusNeighbor(event.target, event.key)) { event.preventDefault(); return }
  const rows = getComputedStyle(grid).gridTemplateRows.trim().split(/\s+/).length
  const row = index % rows
  const offsets: Record<string, number> = {
    ArrowLeft: -rows,
    ArrowRight: rows,
    ArrowUp: row > 0 ? -1 : 0,
    ArrowDown: row < rows - 1 ? 1 : 0,
  }
  const offset = offsets[event.key]
  if (offset === undefined && event.key !== 'Home' && event.key !== 'End') return
  event.preventDefault()
  const destination = event.key === 'Home' ? 0 : event.key === 'End' ? links.length - 1 : index + offset
  links[destination]?.focus()
})

window.addEventListener('hashchange', () => showRoute(true))
showRoute(false)
