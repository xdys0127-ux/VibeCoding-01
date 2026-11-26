import { createStudioCamera, createStudioCapture, drawStudioSprite } from './pixel-studio-capture'
import { createStudioPhotoBooth, paintStudioVideo } from './pixel-studio-photo'
import {
  accessoryOptions, defaultStudioLayout, defaultTransform, eyeOptions, mouthOptions, patternOptions, readStudioState, roomSurfaces, species, studioBuiltins,
  studioClamp, studioKey, studioObjectLimit, studioPalette, studioPropLimit, studioSpecies, studioSurfacePoint,
} from './pixel-studio-state'
import type { Accessory, Species, StudioLayout, StudioLook, StudioPoint, StudioSpace, StudioSurface } from './pixel-studio-state'
import type { createPixelStudioScene, StudioPreview } from './pixel-studio-scene'

const artwork = {
  camera: '<path d="M3 6.5h3L8 4h8l2 2.5h3v12H3z"/><circle cx="12" cy="12.4" r="3.2"/>',
  room: '<path d="m3 10 9-7 9 7v10H3zM9 20v-6h6v6"/>',
  garden: '<path d="M12 21v-8m0 3C5 16 5 11 5 9c5 0 7 2 7 7Zm0-3c0-5 3-8 7-8 0 4-2 8-7 8Z"/>',
  aperture: '<path d="M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5"/><circle cx="12" cy="12" r="4"/>',
  album: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8" cy="9" r="1.5"/><path d="m4 17 5-4 3 2 4-5 5 6"/>',
  crate: '<path d="M4 8 12 4l8 4v9l-8 4-8-4zm0 0 8 4 8-4m-8 4v9M8 6l8 4"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9 9a3 3 0 1 1 4 3c-1 .5-1 1-1 2m0 3h.01"/>',
  reset: '<path d="M4 5v5h5M4.5 10a8 8 0 1 1 1 6"/>',
  lamp: '<path d="M5 11a7 7 0 1 1 14 0ZM12 12v7m-4 1h8"/>',
  plant: '<path d="M7 15h10l-2 6H9Zm5 0V8m0 4c-5 0-6-2-6-5 4 0 6 1 6 5Zm0-3c0-4 3-6 6-6 0 3-2 6-6 6Z"/>',
  stool: '<path d="M5 7h14v4H5zm2 4-1 10m11-10 1 10m-11-4h10"/>',
  rabbit: '<path d="M6 13C2 4 7 1 9 11h6C17 1 22 4 18 13a5 5 0 0 1-1 8H7a5 5 0 0 1-1-8Z"/><path d="M8 16h.1m8 0h.1m-5 2h2"/>',
  frog: '<path d="M4 12a4 4 0 1 1 6-5h4a4 4 0 1 1 6 5c3 5-2 8-8 8s-11-3-8-8Z"/><path d="M7 9h.1m10 0h.1m-9 6q4 3 8 0"/>',
  bear: '<path d="M5 10a4 4 0 1 1 5-5h4a4 4 0 1 1 5 5c4 6 0 11-7 11s-11-5-7-11Z"/><path d="M8 13h.1m8 0h.1m-6 4h4"/>',
  cat: '<path d="m3 14 1-10 6 4h4l6-4 1 10c0 5-4 7-9 7s-9-2-9-7Z"/><path d="M8 14h.1m8 0h.1m-6 3 2 1 2-1"/>',
  dog: '<path d="M8 6c-6-2-8 9-5 10 2 1 3-1 4-4m9-6c6-2 8 9 5 10-2 1-3-1-4-4M6 12c0-5 2-6 6-6s6 1 6 6v4a6 6 0 0 1-12 0Z"/><path d="M9 13h.1m6 0h.1m-4 3h2"/>',
}
const glyph = (key: keyof typeof artwork) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${artwork[key]}</svg>`
const field = (name: string, values: Record<string, string>) =>
  `<label>${name}<select>${Object.entries(values).map(([value, label]) => `<option value="${value}">${label}</option>`).join('')}</select></label>`
type SceneView = ReturnType<typeof createPixelStudioScene>
type Intent = { item: string } | { move: string }
type MobilePanel = 'spaces' | 'animal' | 'props' | 'selection' | 'camera'
const spaceNames = { room: '작은 방', garden: '야외 정원', ar: '카메라 AR' }
const viewNames: Record<StudioPreview, [string, string]> = {
  friend: ['캐릭터', '캐릭터'], wide: ['다른 각도', '다른 각도'], desk: ['책상', '연못'], shelf: ['선반', '나무'],
}
const viewCard = (view: StudioPreview) =>
  `<button class="ps-view-card" type="button" data-scene-view="${view}"><span>${viewNames[view][0]}</span><canvas width="210" height="147" aria-hidden="true"></canvas></button>`
const getId = (type: string) => type + '-' + (globalThis.crypto?.randomUUID?.() ?? Date.now().toString(36) + Math.random().toString(36).slice(2))

export function createPixelStudioExample(root: HTMLElement) {
  root.innerHTML = `
    <main class="ps-page" aria-label="픽셀 스튜디오" data-space="room">
      <header class="ps-header" hidden>
        <div class="ps-title-bar">${glyph('room')}<h1>픽셀 스튜디오</h1></div>
        <div class="ps-header-actions" aria-label="작업 도구">
          <button type="button" data-desktop-tool="animal" aria-controls="ps-editor" aria-expanded="false">${glyph('rabbit')}캐릭터</button>
          <button type="button" data-desktop-tool="props" aria-controls="ps-editor" aria-expanded="false">${glyph('crate')}소품함</button>
          <button class="ps-capture" type="button">${glyph('camera')}<span>소품 찍기</span></button>
          <button class="ps-portrait-open" type="button">${glyph('album')}픽셀 사진관</button>
          <button class="ps-desktop-help" type="button">${glyph('help')}도움말</button>
        </div>
      </header>
      <div class="ps-workbench">
        <section class="ps-viewport" aria-label="배치 공간">
          <div class="ps-world-panel" id="ps-world-panel" aria-label="공간 선택" hidden>
            <div class="ps-sheet-head"><h2>공간 선택</h2><button type="button" data-sheet-close aria-label="공간 선택 닫기">×</button></div>
            <div class="ps-spaces" role="group" aria-label="배치 공간 선택">
              <span class="ps-space-caption">공간</span>
              <button type="button" data-space="room">${glyph('room')}작은 방</button>
              <button type="button" data-space="garden">${glyph('garden')}야외 정원</button>
              <button type="button" data-space="ar">${glyph('aperture')}카메라 AR</button>
              <button class="ps-reset-space" type="button" title="현재 공간의 배치 초기화">${glyph('reset')}공간 리셋</button>
            </div>
          </div>
          <div class="ps-surface">
            <video class="ps-ar-video" muted autoplay playsinline hidden></video>
            <canvas class="ps-scene" tabindex="-1" aria-label="3D 배치 공간. 객체를 드래그하거나 이동 버튼을 선택한 뒤 놓을 위치를 누르세요."></canvas>
            <div class="ps-view-windows" aria-label="공간 미리보기" hidden>
              <div class="ps-view-rail ps-view-rail-left">${viewCard('friend')}${viewCard('wide')}</div>
              <div class="ps-view-rail ps-view-rail-right">${viewCard('desk')}${viewCard('shelf')}</div>
            </div>
            <div class="ps-viewport-actions" hidden>
              <div class="ps-orbit" role="group" aria-label="보는 각도와 크기">
                <button class="ps-view-left" type="button" aria-label="공간 왼쪽으로 보기" title="왼쪽으로 보기">↶</button>
                <button class="ps-view-right" type="button" aria-label="공간 오른쪽으로 보기" title="오른쪽으로 보기">↷</button>
                <button class="ps-zoom-out" type="button" aria-label="축소" title="축소">−</button>
                <button class="ps-zoom-in" type="button" aria-label="확대" title="확대">+</button>
                <button class="ps-view-home" type="button" aria-label="기본 시점" title="기본 시점">${glyph('aperture')}</button>
              </div>
              <button class="ps-ar-retry" type="button" hidden>카메라 켜기</button>
              <button class="ps-native-ar" type="button" hidden>실제 표면 배치</button>
              <button class="ps-ar-photo" type="button" hidden>${glyph('camera')}<span>AR 사진</span></button>
            </div>
          </div>
          <div class="ps-status" hidden><span class="ps-space-summary"></span><span role="status"></span><button class="ps-cancel-place" type="button" hidden>취소</button><button class="ps-undo-reset" type="button" hidden>되돌리기</button></div>
        </section>
        <aside class="ps-editor" id="ps-editor" aria-label="꾸미기 도구" hidden>
          <div class="ps-sheet-head"><h2 class="ps-sheet-title"></h2><button type="button" data-sheet-close aria-label="편집 도구 닫기">×</button></div>
          <div class="ps-pet-tabs" role="group" aria-label="캐릭터 편집">
            <button type="button" data-pet-tab="look" aria-pressed="true">외형</button>
            <button type="button" data-pet-tab="placement" aria-pressed="false">배치</button>
          </div>
          <section class="ps-animal">
            <label class="ps-pet-visible"><input type="checkbox" checked>캐릭터 표시</label>
            <div class="ps-species" role="group" aria-label="동물 종류">
              ${studioSpecies.map(id => `<button type="button" data-animal="${id}">${glyph(id)}<span>${species[id].name}</span></button>`).join('')}
            </div>
            <fieldset class="ps-tones"><legend>색상</legend>
              ${studioPalette.map((tone, i) => `<button type="button" style="--tone:${tone}" data-tone="${tone}" aria-label="${['크림색', '연두색', '갈색', '보라색', '모래색', '분홍색', '하늘색', '회보라색'][i]}"></button>`).join('')}
            </fieldset>
            <div class="ps-expressions">${field('눈 모양', eyeOptions)}${field('입 모양', mouthOptions)}${field('얼룩무늬', patternOptions)}</div>
            <fieldset class="ps-accessories"><legend>액세서리</legend>
              ${Object.entries(accessoryOptions).map(([id, label]) => `<button type="button" data-accessory="${id}">${label}</button>`).join('')}
            </fieldset>
          </section>
          <section class="ps-props" hidden>
            <div class="ps-library"></div>
            <p class="ps-prop-hint">소품을 고른 뒤 공간에서 놓을 곳을 누르세요.</p>
          </section>
          <section class="ps-camera-menu" hidden>
            <button class="ps-menu-capture" type="button">${glyph('camera')}<span>소품 찍기</span></button>
            <button class="ps-menu-portrait" type="button">${glyph('album')}<span>픽셀 사진관</span></button>
            <button class="ps-menu-ar" type="button">${glyph('aperture')}<span>카메라 AR</span></button>
          </section>
          <section class="ps-selection" hidden>
            <h2 class="ps-selected-name"></h2>
            <div class="ps-object-actions">
              <button class="ps-move" type="button">이동</button>
              <button class="ps-rotate" type="button">회전</button>
              <button class="ps-copy" type="button" hidden>복제</button>
              <button class="ps-remove" type="button" hidden>배치에서 빼기</button>
            </div>
            <label class="ps-size-label">크기<input class="ps-size" type="range" min=".35" max="2" step=".05"></label>
            <label class="ps-level-label">놓을 면<select class="ps-level">${Object.entries(roomSurfaces).map(([key, entry]) => `<option value="${key}">${entry.label}</option>`).join('')}</select></label>
          </section>
          <div class="ps-help"></div>
        </aside>
        <nav class="ps-mobile-dock" aria-label="픽셀 스튜디오 도구" hidden>
          <button type="button" data-open-panel="spaces" aria-controls="ps-world-panel" aria-expanded="false">${glyph('room')}<span>공간</span></button>
          <button type="button" data-open-panel="animal" aria-controls="ps-editor" aria-expanded="false">${glyph('rabbit')}<span>캐릭터</span></button>
          <button type="button" data-open-panel="props" aria-controls="ps-editor" aria-expanded="false">${glyph('crate')}<span>소품함</span></button>
          <button type="button" data-open-panel="camera" aria-controls="ps-editor" aria-expanded="false">${glyph('camera')}<span>카메라</span></button>
          <button class="ps-mobile-help" type="button" aria-label="사용 방법">${glyph('help')}</button>
        </nav>
      </div>
      <div class="ps-start experience-start">
        <div class="start-content">
          <h1>픽셀 스튜디오</h1>
          <p class="start-description">카메라로 찍은 사물을 픽셀 소품으로 바꾸고 동물 친구와 함께 공간을 꾸며요.</p>
          <div class="start-actions">
            <button class="ps-start-editor start-primary" type="button">스튜디오 열기</button>
            <button class="ps-start-camera start-secondary" type="button">카메라로 소품 만들기</button>
          </div>
        </div>
      </div>
      <dialog class="ps-capture-dialog" aria-labelledby="ps-capture-title"></dialog>
      <dialog class="ps-photo-dialog" aria-labelledby="ps-photo-title"></dialog>
      <div class="ps-xr-overlay" hidden>
        <p role="status"></p><button class="ps-xr-close" type="button">AR 닫기</button>
      </div>
    </main>`

  const $ = <T extends HTMLElement = HTMLElement>(name: string) => root.querySelector<T>(`.ps-${name}`)!
  const page = $('page'), surface = $('surface'), canvas = $<HTMLCanvasElement>('scene')
  const liveVideo = $<HTMLVideoElement>('ar-video'), dialog = $<HTMLDialogElement>('capture-dialog')
  const captureButton = $<HTMLButtonElement>('capture'), library = $('library'), xr = $('xr-overlay')
  const mobile = matchMedia('(max-width: 730px), (pointer: coarse) and (max-height: 550px)')
  const wide = matchMedia('(min-width: 1020px) and (min-height: 590px)')
  const viewButtons = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-scene-view]'))
  const views = viewButtons.map(button => ({ canvas: button.querySelector('canvas')!, focus: button.dataset.sceneView as StudioPreview }))
  const state = (() => { try { return readStudioState(localStorage.getItem(studioKey)) } catch { return readStudioState(null) } })()
  let active = false, started = false, ready = false, space: StudioSpace = 'room', lastVirtual: 'room' | 'garden' = 'room'
  let scene: SceneView | null = null, loading = false, failed = false, frame = 0
  let inspectorOpen = false, previewsDirty = true
  let tool: 'animal' | 'props' = 'animal', selected: string | null = 'pet', intent: Intent | null = null
  let mobilePanel: MobilePanel | null = null, petTab: 'look' | 'placement' = 'look'
  let undoReset: { space: StudioSpace; layout: StudioLayout; view?: ReturnType<SceneView['setView']> } | null = null
  let sheetAnchor: HTMLElement | null = null
  let marker: StudioPoint | null = null, xrAvailable = false
  let arState: 'off' | 'loading' | 'live' | 'xr' = 'off', arToken = 0
  let drag: { id: number; selection: string | null; x: number; y: number; moved: boolean; offset: StudioPoint | null } | null = null
  const currentLayout = () => state.layouts[space]
  const getTransform = (id: string | null) => id === 'pet' && !currentLayout().hidePet ? currentLayout().pet : currentLayout().objects.find(obj => obj.id === id)
  const defaultPoint = (): StudioPoint => space === 'room' ? studioSurfacePoint('floor', .85, .75) : { x: 1.4, z: .9 }
  const clampPoint = (x: number, z: number, layer?: StudioSurface): StudioPoint => space === 'room'
    ? studioSurfacePoint(layer ?? 'floor', x, z) : { x: studioClamp(x, -4.1, 4.1), z: studioClamp(z, -3.3, 3.3) }
  const itemName = (id: string) => studioBuiltins[id as keyof typeof studioBuiltins] ?? state.props.find(prop => prop.id === id)?.name ?? '소품'
  const status = (message: string) => {
    const element = $('status [role="status"]')
    if (element.textContent !== message) element.textContent = message
  }

  function persist(layoutChanged = false) {
    if (layoutChanged && undoReset?.space === space) {
      undoReset = null
      $('undo-reset').hidden = true
    }
    try { localStorage.setItem(studioKey, JSON.stringify(state)) }
    catch { status('이 브라우저에 저장할 수 없어요. 편집은 계속할 수 있어요.') }
  }

  const arCamera = createStudioCamera(liveVideo, () => {
    arState = 'off'; renderToolbar(); status('카메라 연결이 끊겼어요. 다시 켜 주세요.')
  })
  const capture = createStudioCapture(dialog, (sprite, name) => {
    if (state.props.length >= studioPropLimit) return
    const id = getId('shot')
    state.props.push({ ...sprite, id, name: name || `찍은 소품 ${state.props.length + 1}` })
    setTool('props')
    renderLibrary()
    renderToolbar()
    queueItem(id)
    persist()
  })
  const photo = createStudioPhotoBooth($<HTMLDialogElement>('photo-dialog'))

  function requestDraw() {
    if (!active || !scene || frame) return
    frame = requestAnimationFrame(() => {
      frame = 0
      if (!active || !scene) return
      if (previewsDirty && !drag && !intent && !$('view-windows').hidden) {
        previewsDirty = false
        scene.drawPreviews(views)
      }
      scene.draw()
    })
  }
  function sync() {
    const highlight = (mobile.matches ? mobilePanel === 'animal' || mobilePanel === 'selection' : inspectorOpen)
    scene?.sync(state, space, started && highlight ? selected : null, marker)
    $('cancel-place').hidden = !intent
    $('undo-reset').hidden = !!intent || undoReset?.space !== space
    const count = currentLayout().objects.length
    $('space-summary').textContent = `${spaceNames[space]} · 배치 ${count}개`
    previewsDirty = true
    page.toggleAttribute('data-placing', !!intent)
    requestDraw()
  }
  function resize() {
    scene?.resize(surface.clientWidth, surface.clientHeight)
    if (active) scene?.draw()
    previewsDirty = true
    requestDraw()
  }
  const resizeObserver = new ResizeObserver(resize)
  resizeObserver.observe(surface)

  function prepare() {
    if (loading || scene || failed) return
    loading = true
    void import('./pixel-studio-scene').then(({ createPixelStudioScene }) => {
      scene = createPixelStudioScene(canvas)
      resize()
      sync()
      ready = true
    }).catch(() => {
      failed = true
      $('status').hidden = false
      status('이 브라우저에서는 3D 공간을 표시할 수 없어요.')
    }).finally(() => { loading = false })
  }

  function renderToolbar() {
    page.dataset.space = space
    for (const button of root.querySelectorAll<HTMLButtonElement>('.ps-spaces [data-space]')) button.setAttribute('aria-pressed', String(button.dataset.space === space))
    liveVideo.hidden = arState !== 'live' || space !== 'ar'
    $('orbit').hidden = space === 'ar'
    $('ar-retry').hidden = space !== 'ar' || arState !== 'off'
    $('native-ar').hidden = !xrAvailable || space !== 'ar' || !scene || arState === 'xr'
    $('ar-photo').hidden = arState !== 'live' || space !== 'ar'
    for (const button of viewButtons) {
      const label = viewNames[button.dataset.sceneView as StudioPreview][space === 'garden' ? 1 : 0]
      button.querySelector('span')!.textContent = label
      button.setAttribute('aria-label', `${label} 자세히 보기`)
    }
    captureButton.disabled = $<HTMLButtonElement>('menu-capture').disabled = state.props.length >= studioPropLimit
    captureButton.title = captureButton.disabled ? `소품은 ${studioPropLimit}개까지 보관할 수 있어요.` : '소품 찍기'
    $<HTMLInputElement>('pet-visible input').checked = !currentLayout().hidePet
    renderPanels()
  }

  function selectObject(id: string | null) {
    const at = getTransform(id), panel = $('selection')
    selected = at ? id : null
    panel.hidden = !at
    if (at) {
      const obj = currentLayout().objects.find(o => o.id === id)
      $('selected-name').textContent = obj ? itemName(obj.item) : species[state.animal].name
      $<HTMLInputElement>('size').value = String(at.size)
      $('remove').hidden = id === 'pet'
      $('copy').hidden = id === 'pet'
      $('level-label').hidden = space !== 'room'
      $<HTMLSelectElement>('level').value = at.surface ?? 'floor'
    }
    renderPanels()
    sync()
  }

  function setTool(next: typeof tool) {
    tool = next
    renderPanels()
  }

  function renderPanels() {
    const small = mobile.matches, editingPet = mobilePanel === 'animal' && getTransform('pet') !== undefined
    page.dataset.panel = small ? mobilePanel ?? '' : ''
    $('world-panel').hidden = !started || (small && mobilePanel !== 'spaces')
    $('editor').hidden = !started || (small ? !mobilePanel || mobilePanel === 'spaces' : !inspectorOpen)
    page.toggleAttribute('data-inspector', started && !small && inspectorOpen)
    $('mobile-dock').hidden = !small || !started
    $('animal').hidden = small ? mobilePanel !== 'animal' || petTab !== 'look' : tool !== 'animal'
    $('props').hidden = small ? mobilePanel !== 'props' : tool !== 'props'
    $('camera-menu').hidden = !small || mobilePanel !== 'camera'
    $('selection').hidden = !getTransform(selected) || (small && mobilePanel !== 'selection' && !(editingPet && petTab === 'placement'))
    $('pet-tabs').hidden = !small || !editingPet
    $('view-windows').hidden = !started || !wide.matches || small || space === 'ar'
    for (const button of root.querySelectorAll<HTMLButtonElement>('[data-desktop-tool]')) {
      button.setAttribute('aria-expanded', String(inspectorOpen && tool === button.dataset.desktopTool))
    }
    for (const button of root.querySelectorAll<HTMLButtonElement>('[data-pet-tab]')) button.setAttribute('aria-pressed', String(button.dataset.petTab === petTab))
    for (const button of root.querySelectorAll<HTMLButtonElement>('[data-open-panel]')) button.setAttribute('aria-expanded', String(mobilePanel === button.dataset.openPanel))
    const panel = small ? mobilePanel : tool
    $('sheet-title').textContent = panel === 'props' ? '소품함' : panel === 'camera' ? '카메라'
      : panel === 'selection' ? $('selected-name').textContent : '캐릭터'
  }

  function toggleInspector(next: typeof tool) {
    inspectorOpen = !inspectorOpen || next !== tool
    setTool(next)
    if (inspectorOpen && next === 'animal' && !selected) selectObject('pet')
    else sync()
    if (inspectorOpen) $('editor').querySelector<HTMLButtonElement>('[data-sheet-close]')?.focus({ preventScroll: true })
  }

  function openPanel(next: MobilePanel | null, anchor?: HTMLElement, restore = false) {
    if (!mobile.matches && next) return
    if (anchor) sheetAnchor = anchor
    mobilePanel = next
    if (next === 'animal') { petTab = 'look'; selectObject('pet') }
    renderPanels()
    sync()
    if (next && anchor) {
      root.querySelector<HTMLButtonElement>(`${next === 'spaces' ? '.ps-world-panel' : '.ps-editor'} [data-sheet-close]`)?.focus({ preventScroll: true })
    } else if (!next) {
      if (restore) sheetAnchor?.focus({ preventScroll: true })
      sheetAnchor = null
    }
  }

  const selects = Array.from($('expressions').querySelectorAll('select'))
  function renderAnimal() {
    const look = state.looks[state.animal]
    selects[0].value = look.eyes; selects[1].value = look.mouth; selects[2].value = look.pattern
    for (const button of root.querySelectorAll<HTMLButtonElement>('[data-animal],[data-tone],[data-accessory]')) {
      const { animal, tone, accessory } = button.dataset
      const value = animal ? animal === state.animal : tone ? tone === look.tone : look.accessories.includes(accessory as Accessory)
      button.setAttribute('aria-pressed', String(value))
    }
  }

  function renderLibrary() {
    const cards = document.createDocumentFragment()
    for (const [id, name] of Object.entries(studioBuiltins)) append(id, name)
    for (const p of state.props) append(p.id, p.name, p)
    library.replaceChildren(cards)
    function append(id: string, name: string, sprite?: StudioStateProp) {
      const button = document.createElement('button')
      button.type = 'button'
      button.dataset.item = id
      button.className = 'ps-library-item'
      const art = document.createElement('span'), title = document.createElement('span')
      art.className = 'ps-library-art'
      if (sprite) {
        const icon = document.createElement('canvas')
        drawStudioSprite(icon, sprite)
        art.append(icon)
      } else art.innerHTML = glyph(id as keyof typeof artwork)
      title.textContent = name
      button.append(art, title)
      button.onclick = () => queueItem(id)
      cards.append(button)
    }
  }

  function changeLook(change: Partial<StudioLook>) {
    Object.assign(state.looks[state.animal], change)
    intent = marker = null
    renderAnimal()
    selectObject('pet')
    persist()
  }
  function focusSurface() {
    canvas.focus({ preventScroll: true })
  }
  function queueItem(item: string) {
    if (currentLayout().objects.length >= studioObjectLimit) { status(`공간에는 소품을 ${studioObjectLimit}개까지 놓을 수 있어요.`); return }
    intent = { item }
    if (mobile.matches) openPanel(null)
    status(space === 'room' ? `${itemName(item)}을 놓을 바닥, 책상, 선반을 누르세요.` : `${itemName(item)}을 놓을 위치를 누르세요.`)
    if (!dialog.open) focusSurface()
    sync()
  }

  function finishPlacement(target: StudioPoint) {
    if (!intent) return
    if ('item' in intent) {
      const id = getId('placed')
      currentLayout().objects.push({ id, item: intent.item, ...defaultTransform(target.x, target.z), ...target,
        size: space === 'ar' ? .69 : 1 })
      selected = id
    } else {
      const at = getTransform(intent.move)
      if (at) Object.assign(at, target)
      selected = intent.move
    }
    intent = marker = null
    if (!mobile.matches) inspectorOpen = true
    selectObject(selected)
    status(target.surface ? `${roomSurfaces[target.surface].label}에 놓았어요.` : '배치했어요. 드래그해서 위치를 바꿀 수 있어요.')
    persist(true)
  }

  function stopAR() {
    arToken++
    arCamera.close()
    scene?.closeAR()
    arState = 'off'
    xr.hidden = true
  }

  async function cameraAR(placementMessage = false) {
    if (!active || space !== 'ar' || arState === 'loading' || arState === 'live' || dialog.open || photoDialog.open || arState === 'xr') return
    const token = ++arToken
    arState = 'loading'
    renderToolbar()
    if (!placementMessage) status('카메라에 연결하고 있어요.')
    try {
      if (!await arCamera.open() || token !== arToken) return
      arState = 'live'
      if (!intent) status('카메라 화면에서 캐릭터와 소품을 배치하세요.')
    } catch {
      if (token !== arToken) return
      arState = 'off'
      status('카메라를 열 수 없어요. 권한을 확인하거나 방과 정원에서 계속 꾸미세요.')
    }
    renderToolbar()
  }

  function changeSpace(next: StudioSpace) {
    openPanel(null)
    if (next === space) { if (space === 'ar') void cameraAR(); return }
    stopAR()
    space = next
    if (space !== 'ar') lastVirtual = space
    intent = marker = null
    renderToolbar()
    selectObject('pet')
    if (space === 'ar') void cameraAR()
    else status('')
  }

  $<HTMLButtonElement>('native-ar').onclick = () => {
    if (!scene || space !== 'ar') return
    const token = ++arToken
    arCamera.close()
    arState = 'xr'
    xr.hidden = false
    renderToolbar()
    const label = xr.querySelector('p')!
    label.textContent = '카메라를 바닥이나 탁자 쪽으로 움직여 주세요.'
    void scene.openAR(xr, result => {
      if (token !== arToken || !active) return
      if (result === 'search') label.textContent = '카메라를 바닥이나 탁자 쪽으로 움직여 주세요.'
      else if (result === 'ready') label.textContent = '화면을 눌러 배치하세요.'
      else if (result === 'placed') label.textContent = '공간에 배치했어요.'
      else { xr.hidden = true; arState = 'off'; resize(); renderToolbar(); status('카메라 화면에서 편집을 이어갈 수 있어요.') }
    }).then(opened => {
      if (!opened && token === arToken) throw new Error('AR unavailable')
    }).catch(() => {
      if (token !== arToken) return
      arState = 'off'
      xr.hidden = true
      renderToolbar()
      status('실제 표면 배치를 열 수 없어요. 카메라 화면 배치를 사용할 수 있어요.')
    })
  }
  $('xr-close').onclick = () => scene?.closeAR()

  function openCapture(usingCamera: boolean) {
    if (state.props.length >= studioPropLimit) return
    openPanel(null)
    if (space === 'ar') stopAR()
    capture.open(usingCamera)
  }
  dialog.addEventListener('close', () => {
    if (active && intent) focusSurface()
    if (active && space === 'ar') void cameraAR(!!intent)
    else requestDraw()
  })

  const photoDialog = $<HTMLDialogElement>('photo-dialog')
  function openPortrait() {
    openPanel(null)
    if (space === 'ar') stopAR()
    photo.open(state.animal, state.looks[state.animal])
  }
  photoDialog.addEventListener('close', () => {
    if (active && space === 'ar') void cameraAR(!!intent)
    else if (active) focusSurface()
  })
  $('ar-photo').onclick = () => {
    if (!scene || space !== 'ar' || arState !== 'live' || liveVideo.readyState < 2) return
    const art = document.createElement('canvas')
    const w = canvas.clientWidth, h = canvas.clientHeight
    if (!w || !h) return
    const scale = 1000 / Math.max(w, h)
    art.width = Math.round(w * scale); art.height = Math.round(h * scale)
    const ctx = art.getContext('2d')!
    paintStudioVideo(ctx, liveVideo, art.width, art.height)
    scene.draw(false)
    ctx.imageSmoothingEnabled = false
    ctx.drawImage(canvas, 0, 0, art.width, art.height)
    requestDraw()
    openPanel(null)
    stopAR()
    photo.review(art)
  }

  function start(camera: boolean) {
    started = true
    $('start').hidden = true
    $('header').hidden = $('viewport-actions').hidden = $('status').hidden = false
    canvas.tabIndex = 0
    renderToolbar()
    selectObject('pet')
    resize()
    if (camera) openCapture(true)
    else canvas.focus({ preventScroll: true })
  }
  $('start-editor').onclick = () => start(false)
  $('start-camera').onclick = () => start(true)
  captureButton.onclick = () => openCapture(true)
  $('menu-capture').onclick = () => openCapture(true)
  $('portrait-open').onclick = $('menu-portrait').onclick = openPortrait
  $('desktop-help').onclick = () => $('help').querySelector('button')?.click()
  for (const button of root.querySelectorAll<HTMLButtonElement>('[data-desktop-tool]')) {
    button.onclick = () => toggleInspector(button.dataset.desktopTool as typeof tool)
  }
  $('menu-ar').onclick = () => changeSpace('ar')
  $('mobile-dock').onclick = event => {
    const target = (event.target as Element).closest<HTMLButtonElement>('[data-open-panel],.ps-mobile-help')
    if (!target) return
    if (target.dataset.openPanel) {
      const next = target.dataset.openPanel as MobilePanel
      openPanel(mobilePanel === next ? null : next, target, true)
    } else {
      openPanel(null)
      $('help').querySelector('button')?.click()
    }
  }
  for (const close of root.querySelectorAll<HTMLButtonElement>('[data-sheet-close]')) close.onclick = () => {
    if (mobile.matches) { openPanel(null, undefined, true); return }
    inspectorOpen = false
    renderPanels()
    sync()
    focusSurface()
  }
  $('pet-tabs').onclick = event => {
    const button = (event.target as Element).closest<HTMLButtonElement>('[data-pet-tab]')
    if (!button) return
    petTab = button.dataset.petTab === 'placement' ? 'placement' : 'look'
    renderPanels()
  }
  mobile.addEventListener('change', () => { openPanel(null); resize() })
  wide.addEventListener('change', () => { renderPanels(); resize() })
  function cancelPlacement() {
    intent = marker = null
    status('')
    sync()
  }
  $('cancel-place').onclick = () => { cancelPlacement(); focusSurface() }
  $('reset-space').onclick = () => {
    const view = scene?.setView()
    if (undoReset?.space !== space) undoReset = { space, layout: currentLayout(), view }
    state.layouts[space] = defaultStudioLayout(space)
    intent = marker = null
    drag = null
    openPanel(null, undefined, true)
    renderToolbar()
    selectObject('pet')
    status('현재 공간의 배치를 초기화했어요.')
    persist()
  }
  $('undo-reset').onclick = () => {
    if (undoReset?.space !== space) return
    const { layout, view } = undoReset
    undoReset = null
    state.layouts[space] = layout
    intent = marker = null
    if (view) scene?.setView(view)
    renderToolbar()
    selectObject('pet')
    status('이전 배치로 되돌렸어요.')
    persist()
    focusSurface()
  }
  page.addEventListener('keydown', event => {
    if (event.key === 'Escape' && mobilePanel && !dialog.open && !photoDialog.open) {
      event.preventDefault()
      openPanel(null, undefined, true)
    } else if (event.key === 'Escape' && !mobile.matches && inspectorOpen && !intent && !dialog.open && !photoDialog.open) {
      event.preventDefault()
      inspectorOpen = false
      renderPanels()
      sync()
    }
  })
  $('ar-retry').onclick = () => void cameraAR()
  $('view-left').onclick = () => { scene?.orbit(-.22); requestDraw() }
  $('view-right').onclick = () => { scene?.orbit(.22); requestDraw() }
  $('zoom-in').onclick = () => { scene?.zoom(.18); requestDraw() }
  $('zoom-out').onclick = () => { scene?.zoom(-.18); requestDraw() }
  $('view-home').onclick = () => { scene?.setView(); requestDraw() }
  for (const button of viewButtons) button.onclick = () => {
    scene?.showPreview(button.dataset.sceneView as StudioPreview)
    requestDraw()
    focusSurface()
  }
  $<HTMLInputElement>('pet-visible input').onchange = event => {
    currentLayout().hidePet = !(event.target as HTMLInputElement).checked
    if (currentLayout().hidePet && intent && 'move' in intent && intent.move === 'pet') intent = marker = null
    if (currentLayout().hidePet) petTab = 'look'
    selectObject(currentLayout().hidePet && selected === 'pet' ? null : selected ?? 'pet')
    persist(true)
  }
  $('rotate').onclick = () => {
    const at = getTransform(selected)
    if (!at) return
    at.turn = (at.turn + Math.PI / 6) % (Math.PI * 2)
    sync(); persist(true)
  }
  $('move').onclick = () => {
    if (!selected) return
    intent = { move: selected }
    if (mobile.matches) openPanel(null)
    status('이동할 위치를 누르세요.')
    focusSurface()
    sync()
  }
  $<HTMLSelectElement>('level').onchange = event => {
    const at = getTransform(selected)
    if (!at || space !== 'room') return
    const layer = (event.target as HTMLSelectElement).value as StudioSurface, area = roomSurfaces[layer]
    Object.assign(at, studioSurfacePoint(layer, layer === 'floor' ? at.x : area.x, layer === 'floor' ? at.z + .55 : area.z))
    intent = marker = null
    sync(); persist(true)
    status(`${area.label}에 놓았어요.`)
  }
  $('copy').onclick = () => {
    const layout = currentLayout(), object = layout.objects.find(o => o.id === selected)
    if (!object) return
    if (layout.objects.length >= studioObjectLimit) { status(`공간에는 소품을 ${studioObjectLimit}개까지 놓을 수 있어요.`); return }
    const next = clampPoint(object.x + .54, object.z, object.surface)
    const point = next.x - object.x < .28 ? clampPoint(object.x - .54, object.z, object.surface) : next
    const copy = { ...object, ...point, id: getId('placed') }
    layout.objects.push(copy)
    intent = marker = null
    selectObject(copy.id)
    status('복제했어요. 복제한 소품을 드래그해서 옮길 수 있어요.')
    persist(true)
  }
  $('remove').onclick = () => {
    if (!currentLayout().objects.some(o => o.id === selected)) return
    currentLayout().objects = currentLayout().objects.filter(o => o.id !== selected)
    intent = marker = null
    if (mobilePanel === 'selection') openPanel(null)
    selectObject('pet')
    status('공간에서 소품을 뺐어요.')
    persist(true)
  }
  $<HTMLInputElement>('size').oninput = event => {
    const at = getTransform(selected)
    if (at) { at.size = Number((event.target as HTMLInputElement).value); sync(); persist(true) }
  }
  $('spaces').onclick = event => {
    const button = (event.target as HTMLElement).closest<HTMLButtonElement>('button[data-space]')
    if (button) changeSpace(button.dataset.space as StudioSpace)
  }
  $('animal').onclick = event => {
    const button = (event.target as HTMLElement).closest<HTMLButtonElement>('button')
    if (!button) return
    const { animal, tone, accessory } = button.dataset
    if (animal) { state.animal = animal as Species; changeLook({}) }
    if (tone) changeLook({ tone })
    if (accessory) {
      const set = new Set(state.looks[state.animal].accessories), id = accessory as Accessory
      if (set.has(id)) set.delete(id)
      else set.add(id)
      changeLook({ accessories: [...set] })
    }
  }
  selects[0].onchange = () => changeLook({ eyes: selects[0].value as StudioLook['eyes'] })
  selects[1].onchange = () => changeLook({ mouth: selects[1].value as StudioLook['mouth'] })
  selects[2].onchange = () => changeLook({ pattern: selects[2].value as StudioLook['pattern'] })

  function coordinates(e: PointerEvent) {
    const rect = canvas.getBoundingClientRect()
    return [(e.clientX - rect.left) / rect.width, (e.clientY - rect.top) / rect.height] as const
  }
  canvas.onpointerdown = event => {
    if (!ready || !started || event.button !== 0 || drag) return
    const position = coordinates(event), selection = scene!.hit(...position), at = getTransform(selection)
    const anchor = at && scene!.dragPoint(...position, at)
    drag = {
      id: event.pointerId, selection, x: event.clientX, y: event.clientY, moved: false,
      offset: anchor && at ? { x: at.x - anchor.x, z: at.z - anchor.z } : null,
    }
    canvas.setPointerCapture(event.pointerId)
  }
  canvas.onpointermove = event => {
    if (!scene || !started) return
    if (intent) {
      marker = scene.point(...coordinates(event))
      sync()
      return
    }
    if (drag?.id !== event.pointerId) return
    const dx = event.clientX - drag.x, dy = event.clientY - drag.y
    if (!drag.moved && Math.abs(dx) + Math.abs(dy) < 6) return
    drag.x = event.clientX; drag.y = event.clientY; drag.moved = true
    if (drag.selection) {
      if (drag.selection !== selected) selectObject(drag.selection)
      const at = getTransform(drag.selection), offset = drag.offset
      const position = at && scene.dragPoint(...coordinates(event), at)
      if (position && at && offset) { Object.assign(at, clampPoint(position.x + offset.x, position.z + offset.z, at.surface)); sync() }
    } else {
      scene.orbit(-dx * .006, dy * .004)
      requestDraw()
    }
  }
  canvas.onpointerup = event => {
    if (!scene || drag?.id !== event.pointerId) return
    if (intent) {
      const target = scene.point(...coordinates(event))
      if (target) finishPlacement(target)
      else status(space === 'room' ? '바닥, 책상, 선반 중 놓을 면을 눌러 주세요.' : '공간 안에서 놓을 위치를 눌러 주세요.')
    } else if (!drag.moved) {
      if (!mobile.matches) {
        inspectorOpen = !!drag.selection
        if (drag.selection) tool = drag.selection === 'pet' ? 'animal' : 'props'
      }
      selectObject(drag.selection)
      if (mobile.matches) openPanel(drag.selection === 'pet' ? 'animal' : drag.selection ? 'selection' : null, drag.selection ? canvas : undefined)
    }
    else if (drag.selection) persist(true)
    drag = null
    requestDraw()
  }
  canvas.onlostpointercapture = () => { if (drag?.moved && drag.selection) persist(true); drag = null }
  canvas.onpointerleave = () => { if (marker) { marker = null; sync() } }
  canvas.onkeydown = event => {
    const arrows: Record<string, [number, number]> = { ArrowLeft: [-.16, 0], ArrowRight: [.16, 0], ArrowUp: [0, -.16], ArrowDown: [0, .16] }
    const move = arrows[event.key]
    if (event.key === 'Escape' && intent) { cancelPlacement(); return }
    if (event.key === 'Enter' && !intent && mobile.matches && selected) { openPanel(selected === 'pet' ? 'animal' : 'selection', canvas); return }
    if (event.key === 'Enter' && intent) {
      event.preventDefault()
      finishPlacement(marker ?? defaultPoint())
    } else if (move) {
      event.preventDefault()
      const at = intent ? (marker ?? defaultPoint()) : getTransform(selected)
      if (!at) return
      Object.assign(at, clampPoint(at.x + move[0], at.z + move[1], at.surface))
      if (intent) marker = at
      else persist(true)
      sync()
    }
  }

  if (navigator.xr) void navigator.xr.isSessionSupported('immersive-ar').then(value => {
    xrAvailable = value
    renderToolbar()
  }).catch(() => {})
  renderAnimal()
  renderLibrary()
  renderToolbar()
  return {
    setActive(value: boolean) {
      active = value
      if (active) { prepare(); resize(); sync(); return }
      capture.close()
      photo.close()
      stopAR()
      if (drag?.moved && drag.selection) persist(true)
      if (space === 'ar') { space = lastVirtual; selectObject('pet') }
      renderToolbar()
      intent = marker = drag = null
      openPanel(null)
      cancelAnimationFrame(frame)
      frame = 0
    },
  }
}

type StudioStateProp = ReturnType<typeof readStudioState>['props'][number]
