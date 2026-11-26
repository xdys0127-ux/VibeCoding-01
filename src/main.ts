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

type Example = {
  id: string
  name: string
  title?: string
  theme: string
  colors: [string, string]
  icon: string
  create: (panel: HTMLElement) => { setActive(active: boolean): void }
}
type ExampleView = { example: Example; panel: HTMLElement; instance: ReturnType<Example['create']> | null }

const examples: Example[] = [
  { id: 'fireworks', name: '불꽃놀이', title: '밤의 아틀리에', theme: '#0b1424', colors: ['#ecc4ff', '#b378da'], create: createFireworksExample,
    icon: '<path d="M8 1v3m0 8v3M1 8h3m8 0h3M3 3l2 2m6 6 2 2m0-10-2 2m-6 6-2 2M15 15v4m-2-2h4m0-15v4m-2-2h4"/>' },
  { id: 'bubble-wrap', name: '뽁뽁이', title: '마음껏, 뽁뽁.', theme: '#232728', colors: ['#ffcede', '#e594b9'], create: createBubbleWrapExample,
    icon: '<path d="M10 17s-7-4.7-7-9.1a3.9 3.9 0 0 1 7-2.4 3.9 3.9 0 0 1 7 2.4C17 12.3 10 17 10 17Z"/><path d="M5.8 8.7q-.4-1.9 1.5-2.2M15 2v3m-1.5-1.5h3"/>' },
  { id: 'character-orb', name: '캐릭터 구', title: '눈이 마주치는 순간.', theme: '#f4f3ed', colors: ['#d4efda', '#9bc8ab'], create: createCharacterOrbExample,
    icon: '<circle cx="10" cy="10" r="7.8"/><path d="M5.6 7.8c1.2-1.8 2.7-2.4 4.8-2.4m-3 4.6h.1m5 0h.1m-4.3 2.6q1.8 2.1 3.6 0M3 14.8c1.4 1.1 3.8 1.6 6.9 1.6"/>' },
  { id: 'tarot', name: '타로', title: '손끝에 닿은, 오늘의 한 장.', theme: '#121c1b', colors: ['#f3d99e', '#ccb074'], create: createTarotExample,
    icon: '<rect x="4" y="2" width="12" height="16" rx="2"/><path d="m10 6 1.2 2.8L14 10l-2.8 1.2L10 14l-1.2-2.8L6 10l2.8-1.2L10 6Z"/>' },
  { id: 'typing-dog', name: '타이핑', title: '작은 강아지와 단어 비.', theme: '#87b96d', colors: ['#d7e9a6', '#a7ca76'], create: createTypingDogExample,
    icon: '<rect x="2" y="4" width="16" height="12" rx="2"/><path d="M5 8h1m3 0h1m3 0h1M5 11h1m3 0h1m3 0h1M7 14h6"/>' },
  { id: 'claw-machine', name: '인형뽑기', title: '오늘의 작은 행운.', theme: '#f8e8ef', colors: ['#ffd0d1', '#ec9d9c'], create: createClawMachineExample,
    icon: '<path d="M10 1v5M6 8h8m-8 0-4 6 3 4m9-10 4 6-3 4m-5-10v8"/>' },
  { id: 'tarot-room', name: '타로상담소', theme: '#eee4f2', colors: ['#e3d2ff', '#b7a8e6'], create: createTarotRoomExample,
    icon: '<path d="m2 9 8-6 8 6M4 8v9h12V8m-9 9v-6h6v6"/>' },
  { id: 'snow', name: 'Snow', theme: '#526b84', colors: ['#d9efff', '#a6cfea'], create: createSnowExample,
    icon: '<path d="M10 2v16M3.1 6l13.8 8M3.1 14l13.8-8M7.5 3.5 10 6l2.5-2.5M7.5 16.5 10 14l2.5 2.5M3.2 9.1l3.4-.9-.9-3.4m8.6 10.4-.9-3.4 3.4-.9m-11.1 4.3.9-3.4-3.4-.9m13.6 0-3.4-.9.9-3.4"/>' },
  { id: 'water-touch', name: 'WaterTouch', theme: '#0b3038', colors: ['#b9eee9', '#68c9cb'], create: createWaterTouchExample,
    icon: '<path d="M10 2S4.5 8 4.5 12a5.5 5.5 0 0 0 11 0C15.5 8 10 2 10 2Z"/><path d="M7.5 12.5c0 1.2.8 2 2 2"/>' },
  { id: 'scarf', name: '목도리 뜨기', theme: '#f3ecdf', colors: ['#ffd8ba', '#e4aa92'], create: createScarfExample,
    icon: '<path d="m5 4 1.8-1 8-1 1.1 3.9-5.4 1.3-3.1 4.7v5.4H3.3V9.7L6.6 6l4.5-.7m.3 2.2 4.5 4.9v5H12v-3.7l-2.9-3.2M3.5 15h3.8m5 0h3.6M4.4 17v1.3m1.9-1.3v1.3m6.8-1.3v1.3m1.7-1.3v1.3"/>' },
  { id: 'akashic', name: '코드 포레스트', theme: '#08140f', colors: ['#bce7cb', '#78b395'], create: createAkashicExample,
    icon: '<path d="m10 2-5 6h3l-5 7h6v3h2v-3h6l-5-7h3L10 2Z"/>' },
  { id: 'clover', name: '네잎클로버', theme: '#10291e', colors: ['#e4ebac', '#afc66e'], create: createCloverExample,
    icon: '<path d="M10 10C0 10 3 0 8 3c4-4 8 3 2 7Zm0 0C10 0 20 3 17 8c4 4-3 8-7 2Zm0 0c10 0 7 10 2 7-4 4-8-3-2-7Zm0 0c0 10-10 7-7 2-4-4 3-8 7-2Z"/>' },
  { id: 'rubber-face', name: '고무 인간', theme: '#261e33', colors: ['#efd0f2', '#cc9bd7'], create: createRubberFaceExample,
    icon: '<path d="M17 11c-2.5.5-3.1 6-7 6a7 7 0 1 1 5.5-11.3C16.4 7 18 7.3 18 9c0 .9-.4 1.6-1 2ZM7 8.5h.1m4.3 0h.1M7 12c1.3 1.6 3.5 1.6 5 0"/>' },
  { id: 'minecraft', name: 'MineCraft', theme: '#182d2e', colors: ['#d9e4b4', '#a2b680'], create: createMineCraftExample,
    icon: '<path d="m10 2 7 4v8l-7 4-7-4V6l7-4Zm0 8 7-4m-7 4L3 6m7 4v8"/>' },
  { id: 'paper-punch', name: '페이퍼 펀치', theme: '#f1eee4', colors: ['#fff0c1', '#dfbf83'], create: createPaperPunchExample,
    icon: '<path d="M8 3h6l3 3v10H8zM5 5H3v13h10v-1m1-14v4h3M12.3 8.6l.9 1.8 2 .3-1.4 1.4.3 2-1.8-.9-1.7.9.3-2-1.4-1.4 2-.3z"/>' },
  { id: 'voyage', name: '픽셀 항해', theme: '#173743', colors: ['#c5eaf2', '#74bcd5'], create: createVoyageExample,
    icon: '<path d="M9 2v10M9 3 4 11h5m1-7 4.7 7H10M2.5 13.6h15l-2.9 3.1H6zm.3 5q2.2-1.2 4.4 0 2.2 1.2 4.4 0 2.2-1.2 4.4 0"/>' },
  { id: 'pixel-studio', name: '픽셀 스튜디오', theme: '#f5eee5', colors: ['#ffdfc2', '#ce9bc9'], create: createPixelStudioExample,
    icon: '<path d="M2 6h4l2-2h4l2 2h4v10H2z"/><path d="M7 8h5v5H7zM15 8h1m-1 3h1"/>' },
]

const icon = (path: string) => `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.28" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`
const homeIcon = icon('<path d="m2.8 9.2 7.2-6.1 7.2 6.1M4.8 8.3v8.1h10.4V8.3m-7.1 8.1v-4.8h3.8v4.8"/>')
const app = document.querySelector<HTMLDivElement>('#app')!
app.innerHTML = `
  <a class="examples-home-link" href="#home" aria-label="예제 홈으로" title="예제 홈으로" hidden>${homeIcon}</a>
  <main class="workshop-home" aria-labelledby="workshop-home-title" hidden>
    <div class="workshop-home-content">
      <header class="workshop-home-header">
        <h1 id="workshop-home-title" tabindex="-1">바이브코딩 워크숍</h1>
        <p>${examples.length}개 예제</p>
      </header>
      <nav class="workshop-examples" aria-label="웹사이트 예제">
        ${examples.map(({ id, name, colors, icon: art }) => `
          <a class="workshop-example" href="#${id}" data-example="${id}" style="--tile-light:${colors[0]};--tile-shade:${colors[1]}">
            <span class="workshop-example-icon">${icon(art)}</span>
            <span class="workshop-example-name">${name}</span>
          </a>`).join('')}
      </nav>
    </div>
  </main>
  <div class="example-panels" hidden>
    ${examples.map(({ id, name }) => `<section id="panel-${id}" class="example-panel" aria-label="${name}" tabindex="-1" hidden></section>`).join('')}
  </div>
`

const home = app.querySelector<HTMLElement>('.workshop-home')!
const heading = app.querySelector<HTMLElement>('#workshop-home-title')!
const homeLink = app.querySelector<HTMLAnchorElement>('.examples-home-link')!
const grid = app.querySelector<HTMLElement>('.workshop-examples')!
const links = Array.from(grid.querySelectorAll('a'))
const panels = app.querySelector<HTMLElement>('.example-panels')!
const themeColor = document.querySelector('meta[name="theme-color"]')
const experienceUI = createExperienceUI(app)
const views = new Map<string, ExampleView>(examples.map(example => [example.id, {
  example,
  panel: document.getElementById(`panel-${example.id}`)!,
  instance: null,
}]))
let activeView: ExampleView | undefined

function showRoute(moveFocus: boolean) {
  const next = views.get(location.hash.slice(1))
  if (next === activeView && app.dataset.example) return
  experienceUI.clear()
  if (activeView) {
    activeView.panel.hidden = true
    activeView.instance?.setActive(false)
    activeView.panel.querySelectorAll<HTMLDialogElement>('dialog[open]').forEach(dialog => dialog.close())
  }
  activeView = next
  home.hidden = !!next
  homeLink.hidden = panels.hidden = !next

  if (!next) {
    app.dataset.example = 'home'
    document.title = '바이브코딩 워크숍'
    themeColor?.setAttribute('content', '#151c2b')
    home.scrollTop = 0
    if (moveFocus) heading.focus({ preventScroll: true })
    return
  }

  const { example, panel } = next
  app.dataset.example = example.id
  document.title = `${example.title ?? example.name} · 바이브코딩 워크숍`
  themeColor?.setAttribute('content', example.theme)
  panel.hidden = false
  next.instance ??= example.create(panel)
  next.instance.setActive(true)
  experienceUI.select(example.id, panel)
  if (moveFocus && !panel.contains(document.activeElement)) panel.focus({ preventScroll: true })
}

grid.addEventListener('keydown', event => {
  if (event.altKey || event.metaKey || event.ctrlKey || event.shiftKey) return
  if (!(event.target instanceof HTMLAnchorElement)) return
  const index = links.indexOf(event.target)
  if (index < 0) return
  const columns = getComputedStyle(grid).gridTemplateColumns.split(' ').length
  const offsets: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -columns, ArrowDown: columns }
  const offset = offsets[event.key]
  if (offset === undefined && event.key !== 'Home' && event.key !== 'End') return
  event.preventDefault()
  const destination = event.key === 'Home' ? 0 : event.key === 'End' ? links.length - 1 : index + offset
  links[destination]?.focus()
})

window.addEventListener('hashchange', () => showRoute(true))
showRoute(false)
