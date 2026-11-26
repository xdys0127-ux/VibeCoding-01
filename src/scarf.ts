import { createScarfDwell, createScarfMotion, createScarfProject, scarfCameraLayout, scarfMotifGauge, scarfMeasurements, scarfYarnGauge, scarfStyleOptions, scarfStyle, type ScarfStyle, scarfHand, scarfNeck, SCARF_WOODS, SCARF_YARNS, type ScarfHand, type ScarfNeck } from './scarf-model'
import { createScarfVision, type ScarfFeatures } from './scarf-vision'
import { createScarfRenderer } from './scarf-renderer'
import { scarfMotifs, type ScarfDecoration } from './scarf-decoration'

const yarnIcon = `<svg viewBox="0 0 64 64" fill="none" aria-hidden="true"><circle cx="30" cy="29" r="22" fill="currentColor"/><g stroke="#fff" stroke-opacity=".45" stroke-width="1.5"><path d="M11 18c9 0 28 15 36 26M15 12c12 2 28 14 35 25M24 7c10 5 21 13 28 24M9 26c8 0 23 11 32 23M9 34c8 1 15 7 22 17M19 49c-3-13 7-29 21-40M11 40C9 27 20 12 29 7M29 51c-2-11 10-25 22-28"/></g><path d="M39 49c6 10 17-3 20 7" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`
const cameraIcon = '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><rect x="3" y="6" width="13" height="12" rx="3" stroke="currentColor" stroke-width="1.5"/><path d="m16 10 5-3v10l-5-3" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>'
const random = <T,>(items: readonly T[]) => items[Math.floor(Math.random() * items.length)]!

export function createScarfExample(root: HTMLElement) {
  root.innerHTML = `<main class="scarf-page" data-camera="off" data-mode="knit" data-started="false" data-rows="0" aria-label="목도리 뜨기">
    <video class="scarf-video" autoplay muted playsinline aria-hidden="true"></video>
    <div class="scarf-vignette" aria-hidden="true"></div>
    <canvas class="scarf-canvas" aria-label="나무 대바늘로 뜨는 목도리. 완성 후 화면을 드래그해 착용 위치를 조절할 수 있어요."></canvas>
    <header class="scarf-heading"><h1>목도리 뜨기</h1></header>
    <div class="scarf-controls"><button class="scarf-camera" type="button" aria-pressed="false">${cameraIcon}<span>카메라 켜기</span></button><button class="scarf-retry" type="button" hidden>인식 재연결</button></div>
    <section class="scarf-intro experience-start"><div class="start-content"><h2>목도리 뜨기</h2><p class="start-description">실 색을 고르고 손을 움직여 한 단씩 떠보세요.</p><div class="start-actions"><button class="scarf-start start-primary" type="button">${cameraIcon} 카메라로 시작</button></div></div></section>
    <aside class="scarf-progress"><span class="scarf-progress-title">뜨는 중</span><strong><b class="scarf-length">0</b><small> cm</small></strong><span class="scarf-rows">0단 · 가상 길이</span><button class="scarf-finish" data-scarf-touch="finish" type="button" disabled>뜨개질 끝내기 <span>↗</span></button><div class="scarf-progress-actions"><button class="scarf-reset" type="button">새 목도리 시작</button><button class="scarf-auto" type="button" aria-pressed="false" data-scarf-touch="auto">자동 뜨기 ▶</button></div><span class="scarf-length-note">원하는 길이에서 마무리해요</span></aside>
    <label class="scarf-camera-zoom">카메라 축소 <input class="scarf-zoom" type="range" min="0.5" max="1.3" step="0.05" value="0.85" aria-label="카메라 배율"><output class="scarf-zoom-value">85%</output></label>
    <div class="scarf-live-status"><i></i><span>카메라 꺼짐</span></div>
    <section class="scarf-fitting" hidden aria-label="목도리 착용 조절"><strong>목도리 착용</strong><span class="scarf-fit-state">얼굴이 보이면 목에 맞춰져요</span><label class="scarf-style-label">매는 방법 <select class="scarf-style" aria-label="목도리 매는 방법"><option value="auto">길이·폭에 맞춰 자동</option><option value="neck">목에만 두르기</option><option value="loop">풍성하게 한 번 감기</option><option value="drape">양쪽으로 늘어뜨리기</option><option value="hood">후드로 쓰기</option></select></label><small class="scarf-style-hint"></small><label>크기 <input class="scarf-size" aria-label="목도리 크기" type="range" min="0.6" max="1.7" step="0.05" value="1"></label><label>높이 <input class="scarf-offset" aria-label="목도리 높이" type="range" min="-0.4" max="0.6" step="0.02" value="0"></label><button class="scarf-auto-fit" type="button">목 위치 자동 맞춤</button><button class="scarf-save" type="button">착용 사진 저장 ↓</button><button class="scarf-resume" type="button">이어서 뜨기</button></section>
    <div class="scarf-guidance"><span class="scarf-gesture">✧ 한 손만 살짝 움직여도 떠져요 · 자동 뜨기도 가능해요</span><p class="scarf-feedback" role="status"></p></div>
    <section class="scarf-tray" aria-label="실 색상과 뜨개 도구"><div class="scarf-tray-top"><div><strong>실 색상 <small class="scarf-selected-name"></small></strong></div><div class="scarf-tools"><button class="scarf-multi" data-scarf-touch="multi" type="button" aria-pressed="false">여러 실 함께</button><button class="scarf-random" data-scarf-touch="random" type="button">실 색 랜덤 ↝</button><details class="scarf-settings"><summary>뜨개 도구 ＋</summary><div><label>나만의 실 <input class="scarf-custom" type="color" value="#bb6170" aria-label="원하는 실 색상"></label><button class="scarf-add-color" type="button">이 색 실 선택</button><label>대바늘 색 <input class="scarf-wood" type="color" aria-label="나무 대바늘 색상"></label><label>뜨개 무늬 <select class="scarf-pattern" aria-label="뜨개 무늬"><option value="0">메리야스 · 겉뜨기 V</option><option value="1">씨드 · 오돌토돌</option><option value="2">고무뜨기 · 세로 골</option><option value="3">꽈배기 · 교차 꼬임</option><option value="4">가터 · 가로 골</option><option value="5">모스 · 바둑 조직</option></select></label><button class="scarf-shuffle" type="button">무늬·바늘 랜덤 ↝</button></div></details></div></div><div class="scarf-easy"><label>실 굵기 <select class="scarf-weight" aria-label="실 굵기"><option value="0.6">가는 실</option><option value="1" selected>보통 실</option><option value="1.6">굵은 실</option></select></label><label>뜨는 방향 <select class="scarf-direction" aria-label="뜨는 방향"><option value="length">길이 늘리기</option><option value="width">폭 넓히기</option></select></label></div><div class="scarf-yarn-row"><div class="scarf-yarns" role="group" aria-label="실타래 색상"></div><button class="scarf-manual" type="button">＋<span>한 단 뜨기</span></button></div><div class="scarf-tray-bottom"><button class="scarf-yarn-prev" data-scarf-touch="prev-yarns" type="button" aria-label="이전 실 색상">←</button><p class="scarf-tray-hint">검지로 실타래를 0.7초 짚거나 클릭하세요 <span>· 색 변경은 다음 단부터 적용돼요</span></p><button class="scarf-yarn-next" data-scarf-touch="next-yarns" type="button" aria-label="다음 실 색상">→</button></div></section>
    <div class="scarf-fingers" aria-hidden="true"><i hidden></i><i hidden></i></div>
  </main>`
  const $ = <T extends HTMLElement>(selector: string) => root.querySelector<T>(selector)!
  const oldSettings = $('.scarf-settings'), settings = document.createElement('section')
  settings.className = 'scarf-settings'; settings.innerHTML = '<h3>코와 뜨개 도구</h3>'; settings.append(oldSettings.querySelector('div')!); oldSettings.replaceWith(settings)
  const left = document.createElement('aside'); left.className = 'scarf-workbench'
  left.append(settings, $('.scarf-easy'), $('.scarf-manual')); $('.scarf-page').append(left)
  const patternButtons = document.createElement('div'); patternButtons.className = 'scarf-pattern-buttons'; patternButtons.setAttribute('role', 'group'); patternButtons.setAttribute('aria-label', '코 무늬 선택')
  patternButtons.innerHTML = ['메리야스', '씨드', '고무뜨기', '꽈배기', '가터', '모스'].map((name, i) => `<button type="button" data-knit-pattern="${i}" aria-pressed="false">${name}</button>`).join('')
  $('.scarf-pattern').parentElement!.after(patternButtons); $('.scarf-pattern').parentElement!.hidden = true
  const previewBox = document.createElement('section'); previewBox.className = 'scarf-overview'; previewBox.innerHTML = '<header>목도리 프리뷰 <span class="scarf-overview-length">0cm</span></header><div class="scarf-overview-scroll"><canvas class="scarf-overview-canvas" width="400" height="280" aria-label="전체 목도리 프리뷰"></canvas></div><button class="scarf-preview-detail" type="button" aria-pressed="false">무늬 확대 보기</button>'; $('.scarf-page').append(previewBox)
  const design = document.createElement('section'); design.className = 'scarf-design'; design.innerHTML = `<h3>무늬와 하단 술</h3><div class="scarf-motifs" role="group" aria-label="반복 무늬 선택">${scarfMotifs.map(m => `<button type="button" data-scarf-motif="${m.id}" data-scarf-touch="motif-${m.id}" aria-pressed="false">${m.name}</button>`).join('')}</div><label>무늬 색 <input class="scarf-motif-color" type="color" value="#a63e43" aria-label="반복 무늬 색상"></label><label>배치 <select class="scarf-motif-layout" aria-label="무늬 배치"><option value="rows">차례로 반복</option><option value="alternate">좌우 번갈아</option></select></label><label>무늬 간격 <input class="scarf-motif-spacing" type="range" min="1" max="2" step="0.1" value="1.3" aria-label="무늬 간격"></label><label>하단 술 <select class="scarf-fringe" aria-label="하단 술"><option value="0">없음</option><option value="3">짧은 술 · 3cm</option><option value="7">긴 술 · 7cm</option></select></label><small>여러 무늬를 고르면 순서대로 반복돼요</small><p class="scarf-motif-detail" role="status"></p>`; $('.scarf-page').append(design)
  const decoration: ScarfDecoration = { motifs: [], color: '#a63e43', spacing: 1.3, layout: 'rows', fringe: 0 }
  const page = $('.scarf-page'), video = $<HTMLVideoElement>('.scarf-video'), canvas = $<HTMLCanvasElement>('.scarf-canvas')
  // The landing page and studio are separate states; camera errors never hide a started project.
  const manualStart = document.createElement('button'); manualStart.className = 'scarf-start-manual start-secondary'; manualStart.type = 'button'; manualStart.textContent = '카메라 없이 시작'; $('.scarf-start').after(manualStart)
  let started = false, openCategory = ''
  const categories = document.createElement('nav'); categories.className = 'scarf-categories'; categories.setAttribute('aria-label', '목도리 도구 카테고리')
  const panels = document.createElement('div'); panels.className = 'scarf-tool-panels'
  const knitTools = document.createElement('section'); knitTools.className = 'scarf-knit-tools'; knitTools.append($('.scarf-easy'), $('.scarf-manual'))
  const workSummary = document.createElement('p'); workSummary.className = 'scarf-work-summary'; workSummary.setAttribute('role', 'status'); knitTools.append(workSummary)
  const customColor = document.createElement('div'); customColor.className = 'scarf-custom-tools'; customColor.append($('.scarf-custom').parentElement!, $('.scarf-add-color')); $('.scarf-tray-top').after(customColor)
  const cameraTools = document.createElement('section'); cameraTools.append($('.scarf-camera-zoom'), $('.scarf-live-status'))
  const cameraNote = document.createElement('p'); cameraNote.className = 'scarf-camera-note'; cameraNote.textContent = '착용할 때 영상도 목도리 위치를 따라가요. 크기·높이를 바꾸거나 목도리를 드래그해 함께 맞춰보세요.'; cameraTools.append(cameraNote)
  const toolGroups: [string, string, HTMLElement][] = [['knit', '뜨기', knitTools], ['yarn', '실 색상', $('.scarf-tray')], ['stitch', '코 · 바늘', settings], ['decorate', '무늬 · 술', design], ['fit', '착용', $('.scarf-fitting')], ['camera', '카메라', cameraTools]]
  for (const [id, label, content] of toolGroups) {
    const button = document.createElement('button'); button.type = 'button'; button.dataset.category = id; button.dataset.scarfTouch = `category-${id}`; button.id = `scarf-category-${id}`; button.setAttribute('aria-expanded', 'false'); button.setAttribute('aria-controls', `scarf-tools-${id}`); button.textContent = label; categories.append(button)
    const panel = document.createElement('section'); panel.className = 'scarf-tool-panel'; panel.id = `scarf-tools-${id}`; panel.dataset.categoryPanel = id; panel.hidden = true; panel.setAttribute('aria-labelledby', button.id)
    panel.innerHTML = `<header><strong>${label}</strong><button type="button" class="scarf-panel-close" aria-label="${label} 도구 닫기">×</button></header>`; panel.append(content); panels.append(panel)
    button.addEventListener('click', () => showCategory(openCategory === id ? '' : id))
    panel.querySelector('button')!.addEventListener('click', () => { showCategory(''); button.focus() })
  }
  left.remove(); page.append(panels, categories)
  // Keep a single category level. Every option is visible as a direct button.
  const choiceControls = ['scarf-weight', 'scarf-direction', 'scarf-style', 'scarf-motif-layout', 'scarf-fringe'].map(name => {
    const select = $<HTMLSelectElement>(`.${name}`), label = select.parentElement!
    const group = document.createElement('fieldset'); group.className = `scarf-choices ${name}-choices`
    const legend = document.createElement('legend'); legend.textContent = label.firstChild?.textContent?.trim() ?? ''
    const buttons = document.createElement('div'); buttons.className = 'scarf-choice-buttons'
    for (const option of select.options) {
      const button = document.createElement('button'); button.type = 'button'; button.textContent = option.textContent
      button.dataset.scarfChoice = name; button.dataset.value = option.value; button.dataset.scarfTouch = `${name}-${option.value}`
      button.addEventListener('click', () => { select.value = option.value; select.dispatchEvent(new Event('input', { bubbles: true })); select.dispatchEvent(new Event('change', { bubbles: true })); syncChoices() })
      buttons.append(button)
    }
    group.append(legend, buttons); label.hidden = true; label.after(group)
    return { select, buttons }
  })
  function syncChoices() {
    for (const { select, buttons } of choiceControls) for (const button of buttons.querySelectorAll('button')) {
      const option = [...select.options].find(o => o.value === button.dataset.value)!
      button.disabled = select.disabled || option.disabled
      button.setAttribute('aria-pressed', String(select.value === option.value))
    }
  }
  function showCategory(id: string) {
    openCategory = id; page.dataset.category = id
    panels.querySelectorAll<HTMLElement>('[data-category-panel]').forEach(p => p.hidden = p.dataset.categoryPanel !== id)
    categories.querySelectorAll('button').forEach(b => b.setAttribute('aria-expanded', String(b.dataset.category === id)))
  }
  page.addEventListener('keydown', event => { if (event.key === 'Escape' && openCategory) { const button = categories.querySelector<HTMLButtonElement>(`[data-category="${openCategory}"]`)!; showCategory(''); button.focus() } })
  function enterStudio() { started = true; syncProject(); showCategory('knit') }
  manualStart.addEventListener('click', enterStudio)
  const previewControls = document.createElement('div'); previewControls.className = 'scarf-preview-controls'; previewControls.innerHTML = '<button type="button" class="scarf-preview-smaller" aria-label="프리뷰창 축소">−</button><button type="button" class="scarf-preview-larger" aria-label="프리뷰창 확대">＋</button><button type="button" class="scarf-preview-collapse" aria-label="프리뷰 접기" aria-expanded="true">⌃</button>'
  previewBox.querySelector('header')!.append(previewControls)
  let previewSize = 1
  function changePreview(delta: number) {
    previewSize = Math.max(.65, Math.min(1.8, Math.round((previewSize + delta) * 100) / 100)); previewBox.style.setProperty('--preview-scale', String(previewSize))
    $<HTMLButtonElement>('.scarf-preview-smaller').disabled = previewSize <= .65; $<HTMLButtonElement>('.scarf-preview-larger').disabled = previewSize >= 1.8
  }
  $('.scarf-preview-smaller').addEventListener('click', () => changePreview(-.2)); $('.scarf-preview-larger').addEventListener('click', () => changePreview(.2))
  $('.scarf-preview-collapse').addEventListener('click', () => { const collapsed = previewBox.dataset.collapsed !== 'true'; previewBox.dataset.collapsed = String(collapsed); $('.scarf-preview-collapse').setAttribute('aria-expanded', String(!collapsed)); $('.scarf-preview-collapse').setAttribute('aria-label', collapsed ? '프리뷰 펼치기' : '프리뷰 접기'); $('.scarf-preview-collapse').textContent = collapsed ? '⌄' : '⌃' })
  const project = createScarfProject(), motion = createScarfMotion(), renderer = createScarfRenderer(canvas, $<HTMLCanvasElement>('.scarf-overview-canvas'))
  $('.scarf-preview-detail').addEventListener('click', () => { const preview = $('.scarf-overview-canvas'), expanded = preview.dataset.detail !== 'true'; preview.dataset.detail = String(expanded); $('.scarf-preview-detail').setAttribute('aria-pressed', String(expanded)); $('.scarf-preview-detail').textContent = expanded ? '전체 길이 보기' : '무늬 확대 보기' })
  const palette = SCARF_YARNS.map(y => ({ ...y })), dwells = [createScarfDwell(), createScarfDwell()]
  const markers = [...root.querySelectorAll<HTMLElement>('.scarf-fingers i')]
  let selected = [random(palette).color], multi = false, wood = random(SCARF_WOODS), pattern = Math.floor(Math.random() * 6)
  let active = false, animation = 0, width = 1, height = 1, lastPaint = 0, generation = 0, detectorGeneration = 0
  let stream: MediaStream | null = null, vision: ReturnType<typeof createScarfVision> | null = null
  let cameraState = 'off', features: ScarfFeatures = { hands: false, face: false }
  let hands: ScarfHand[] = [], handsSeen = 0, neck: ScarfNeck | null = null, neckSeen = 0, manualNeck: ScarfNeck | null = null
  let cameraZoom = .85
  let displayedCamera: ReturnType<typeof scarfCameraLayout> | null = null
  let automatic = false, nextAuto = 0
  let activity = 0, stitchTime = -Infinity, drag: { id: number; x: number; y: number; neck: ScarfNeck } | null = null
  const blocked = () => !active || document.hidden || !!document.querySelector('#experience-tutorial[open]')
  const frame = () => ({ width, height, videoWidth: video.videoWidth || 640, videoHeight: video.videoHeight || 480, mirror: true, zoom: 1, viewHeight: height })
  const text = (selector: string, value: string) => { if ($(selector).textContent !== value) $(selector).textContent = value }
  function feedback(message: string) { text('.scarf-feedback', message) }
  function syncWork() {
    const weight = Number($<HTMLSelectElement>('.scarf-weight').value), gauge = scarfYarnGauge(weight)
    const widening = $<HTMLSelectElement>('.scarf-direction').value === 'width'
    text('.scarf-work-summary', `${gauge.label} · ${widening ? `양옆으로 코를 더해 폭이 ${gauge.widthGain}cm씩 넓어져요. 길이는 유지돼요.` : `한 동작마다 ${gauge.rowLength}cm씩 내려가요.`} 선택은 다음 단부터 적용돼요.`)
  }
  $('.scarf-zoom').addEventListener('input', () => {
    cameraZoom = Number($<HTMLInputElement>('.scarf-zoom').value)
    text('.scarf-zoom-value', `${Math.round(cameraZoom * 100)}%`)
  })
  function clearTracking() { hands = []; handsSeen = neckSeen = 0; neck = null; page.dataset.hands = page.dataset.grips = '0'; page.dataset.face = 'false'; motion.reset(); dwells.forEach(d => d.reset()); markers.forEach(m => m.hidden = true) }
  function syncProject() {
    const measure = scarfMeasurements(project.rows)
    text('.scarf-overview-length', `${measure.length} × ${measure.width}cm`)
    text('.scarf-motif-detail', `${scarfMotifGauge(project.rows).label} · 실 굵기와 목도리 폭에 맞춰져요`)
    const styles = scarfStyleOptions(project.rows), select = $<HTMLSelectElement>('.scarf-style')
    for (const option of select.options) option.disabled = option.value !== 'auto' && !styles.available.includes(option.value as ScarfStyle)
    if (select.selectedOptions[0]?.disabled) select.value = 'auto'
    text('.scarf-style-hint', project.length <= 100 ? '100cm 이하는 목에만 둘러요.' : styles.hood ? '170cm 이상 · 넉넉한 폭 또는 굵은 실로 후드도 가능해요.' : '후드: 170cm 이상 + 폭 24cm 이상 또는 굵은 실이 필요해요.')
    page.dataset.rows = String(project.rows.length); page.dataset.mode = project.finished ? 'wear' : 'knit'
    page.dataset.started = String(started)
    text('.scarf-length', String(project.length)); text('.scarf-rows', `${project.rows.length - measure.widthRows}단 · 폭 ${measure.width}cm · 가상 치수`)
    text('.scarf-progress-title', project.finished ? '완성' : '뜨는 중')
    $<HTMLButtonElement>('.scarf-finish').disabled = !project.rows.length || project.finished
    text('.scarf-finish', project.finished ? '목도리 완성 ✓' : '뜨개질 끝내기 ↗')
    $('.scarf-fitting').hidden = !project.finished
    $<HTMLButtonElement>('.scarf-manual').disabled = project.finished
    $<HTMLButtonElement>('.scarf-auto').disabled = project.finished
    $('.scarf-tray').hidden = project.finished
    for (const id of ['knit', 'yarn', 'stitch']) categories.querySelector<HTMLButtonElement>(`[data-category="${id}"]`)!.disabled = project.finished
    categories.querySelector<HTMLButtonElement>('[data-category="fit"]')!.disabled = !project.finished
    syncChoices(); syncWork()
  }
  function syncColors() {
    $('.scarf-yarns').innerHTML = palette.map((y, i) => `<button type="button" class="scarf-yarn" data-color="${y.color}" data-scarf-touch="yarn-${i}" aria-label="${y.name} 실" aria-pressed="${selected.includes(y.color)}" style="--yarn:${y.color}">${yarnIcon}<span>${y.name}</span><b aria-hidden="true">✓</b></button>`).join('')
    $('.scarf-multi').setAttribute('aria-pressed', String(multi))
    text('.scarf-selected-name', selected.length > 1 ? `${selected.length}색 함께 뜨는 중` : palette.find(y => y.color === selected[0])?.name ?? '나만의 색')
    root.querySelectorAll<HTMLButtonElement>('[data-knit-pattern]').forEach(b => b.setAttribute('aria-pressed', String(Number(b.dataset.knitPattern) === pattern)))
    $<HTMLInputElement>('.scarf-wood').value = wood; $<HTMLSelectElement>('.scarf-pattern').value = String(pattern)
  }
  function choose(color: string) {
    if (project.finished) return
    if (!multi) selected = [color]
    else if (selected.includes(color)) { if (selected.length > 1) selected = selected.filter(c => c !== color) }
    else selected = [...selected, color]
    syncColors(); feedback(`${selected.length > 1 ? selected.length + '가지 실을 함께 사용해요.' : '실 색을 골랐어요.'} 다음 단부터 반영돼요.`)
  }
  function setAuto(value: boolean) { automatic = value; nextAuto = performance.now() + 300; $('.scarf-auto').setAttribute('aria-pressed', String(value)); text('.scarf-auto', value ? '자동 뜨기 멈춤 ■' : '자동 뜨기 ▶') }
  $('.scarf-auto').addEventListener('click', () => setAuto(!automatic))
  $('.scarf-weight').addEventListener('change', syncWork)
  $('.scarf-direction').addEventListener('change', () => { if (!project.rows.length && $<HTMLSelectElement>('.scarf-direction').value === 'width') { $<HTMLSelectElement>('.scarf-direction').value = 'length'; feedback('먼저 한 단을 뜬 다음 폭을 넓혀주세요.') } else feedback('길이 늘리기는 아래로, 폭 넓히기는 양옆으로 코를 더해요. 선택은 다음 동작부터 적용돼요.'); syncWork() })
  function stitch() {
    if (!project.stitch(selected, pattern, Number($<HTMLSelectElement>('.scarf-weight').value), $<HTMLSelectElement>('.scarf-direction').value as 'length' | 'width')) return
    stitchTime = performance.now(); syncProject()
    const row = project.rows.at(-1)!, gauge = scarfYarnGauge(row.weight)
    feedback(row.kind === 'width' ? `${gauge.label}로 폭 +${gauge.widthGain}cm · 총 폭 ${scarfMeasurements(project.rows).width}cm / 길이 ${project.length}cm 유지` : `${gauge.label}로 길이 +${gauge.rowLength}cm · 총 ${project.length}cm`)
  }
  function finish() {
    if (!project.finish()) return
    setAuto(false); motion.reset(); syncProject(); showCategory('fit'); feedback(stream ? '목도리 완성! 얼굴을 카메라에 보여주세요. 크기와 높이도 조절할 수 있어요.' : '목도리 완성! 카메라를 켜면 내 목에 착용할 수 있어요.')
  }
  function setCamera(state: string) {
    cameraState = state; page.dataset.camera = state; page.dataset.video = String(!!stream)
    $('.scarf-camera').setAttribute('aria-pressed', String(!!stream || state === 'requesting'))
    text('.scarf-camera span', state === 'requesting' ? '연결 취소' : stream ? '카메라 끄기' : '카메라 켜기')
    $<HTMLButtonElement>('.scarf-start').disabled = state === 'requesting'
    $('.scarf-retry').hidden = !['partial', 'untracked'].includes(state)
    text('.scarf-live-status span', state === 'live' ? '손과 얼굴 인식 중' : state === 'partial' ? '일부 인식 연결됨' : state === 'loading' ? '손과 얼굴 준비 중' : state === 'requesting' ? '카메라 연결 중' : stream ? '카메라 켜짐' : '카메라 꺼짐')
    syncProject()
  }
  function stopCamera(message = '') {
    generation++; detectorGeneration++; vision?.close(); vision = null; clearTracking()
    stream?.getTracks().forEach(track => track.stop()); stream = null; video.pause(); video.srcObject = null
    features = { hands: false, face: false }; setCamera('off'); if (message) feedback(message)
  }
  function connectVision() {
    vision?.close(); clearTracking(); const token = ++detectorGeneration
    setCamera('loading'); feedback('양손과 목 위치를 인식할 준비를 하고 있어요…')
    const current = () => token === detectorGeneration && !!stream
    vision = createScarfVision({
      progress() { if (current()) { clearTracking(); setCamera('loading'); feedback('영상은 유지하면서 인식을 다시 연결하고 있어요…') } },
      ready(available) {
        if (!current()) return
        features = available
        setCamera(features.hands && features.face ? 'live' : features.hands || features.face ? 'partial' : 'untracked')
        feedback(features.hands && features.face ? '한 손을 가볍게 오므리고 아무 방향으로 조금씩 움직여보세요. 자동 뜨기도 사용할 수 있어요.' : '카메라는 유지 중이에요. 인식 재연결을 누르거나 한 단 뜨기·착용 위치 드래그를 이용해주세요.')
      },
      result(data) {
        if (!current() || blocked()) return
        const now = performance.now()
        hands = data.landmarks.map(p => scarfHand(p, frame())).filter((h): h is ScarfHand => !!h).sort((a, b) => a.center.x - b.center.x); handsSeen = now
        page.dataset.hands = String(hands.length); page.dataset.grips = String(hands.filter(h => h.grip).length)
        if (!project.finished) { const result = motion.update(hands, now); activity = result.activity; if (result.stitch && !automatic) stitch() }
        if (data.face !== undefined) {
          const next = scarfNeck(data.face, frame())
          if (next) {
            const old = neck && now - neckSeen < 650 ? neck : next
            neck = { x: old.x * .45 + next.x * .55, y: old.y * .45 + next.y * .55, width: old.width * .6 + next.width * .4, headHeight: (old.headHeight ?? next.headHeight!) * .6 + next.headHeight! * .4, angle: old.angle * .65 + next.angle * .35 }; neckSeen = now
          }
          page.dataset.face = String(!!next)
        }
      },
      unavailable() { if (current()) { clearTracking(); features = { hands: false, face: false }; setCamera('untracked'); feedback('영상은 계속 켜져 있어요. 인식 재연결을 누르거나 버튼·터치로 이어갈 수 있어요.') } },
    })
  }
  async function startCamera() {
    if (!active) return
    if (!started) enterStudio()
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) { feedback('카메라는 localhost 또는 HTTPS에서 사용할 수 있어요. 한 단 뜨기로도 만들 수 있어요.'); return }
    const token = ++generation; setCamera('requesting'); feedback('카메라 권한을 허용해주세요. 영상은 저장하거나 전송하지 않아요.')
    let local: MediaStream | null = null
    try {
      local = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'user', width: { ideal: 960 }, height: { ideal: 720 }, frameRate: { ideal: 30, max: 30 } } })
      if (token !== generation || !active || document.hidden) { local.getTracks().forEach(t => t.stop()); return }
      stream = local; video.srcObject = local; await video.play()
      if (token !== generation || !active) { local.getTracks().forEach(t => t.stop()); return }
      connectVision()
      local.getVideoTracks()[0]?.addEventListener('ended', () => { if (token === generation) stopCamera('카메라 연결이 종료됐어요. 작업은 남아 있으니 다시 켜서 이어가세요.') })
    } catch (error) {
      local?.getTracks().forEach(t => t.stop())
      if (token !== generation) return
      stopCamera(error instanceof DOMException && error.name === 'NotAllowedError' ? '카메라 권한이 필요해요. 브라우저에서 허용한 뒤 다시 켜주세요. 버튼으로 먼저 떠볼 수도 있어요.' : '카메라에 연결하지 못했어요. 연결 상태를 확인한 뒤 다시 켜주세요. 만든 목도리는 유지돼요.')
    }
  }
  const toggleCamera = () => { if (stream || cameraState === 'requesting') stopCamera('카메라를 껐어요. 뜨던 목도리는 그대로예요.'); else void startCamera() }
  $('.scarf-camera').addEventListener('click', toggleCamera); $('.scarf-start').addEventListener('click', toggleCamera)
  $('.scarf-retry').addEventListener('click', () => { if (stream) connectVision() })
  $('.scarf-finish').addEventListener('click', finish)
  $('.scarf-manual').addEventListener('click', stitch)
  $('.scarf-yarns').addEventListener('click', event => { const button = (event.target as Element).closest<HTMLElement>('[data-color]'); if (button) choose(button.dataset.color!) })
  $('.scarf-multi').addEventListener('click', () => { multi = !multi; if (!multi) selected = [selected[0]!]; syncColors(); feedback(multi ? '함께 뜰 실을 여러 개 골라주세요. 선택한 실을 다시 누르면 제외돼요.' : '실 한 가지씩 골라서 뜨고 있어요.') })
  $('.scarf-random').addEventListener('click', () => { const shuffled = [...palette].sort(() => Math.random() - .5); selected = shuffled.slice(0, multi ? 3 : 1).map(y => y.color); syncColors(); feedback('새 실 색을 골랐어요. 다음 단부터 반영돼요.') })
  $('.scarf-add-color').addEventListener('click', () => {
    const color = $<HTMLInputElement>('.scarf-custom').value
    if (!palette.some(y => y.color === color)) palette.push({ name: `내 색 ${palette.length - SCARF_YARNS.length + 1}`, color })
    choose(color); $('.scarf-yarns').scrollTo({ top: $('.scarf-yarns').scrollHeight, behavior: 'smooth' })
  })
  $('.scarf-yarn-prev').addEventListener('click', () => $('.scarf-yarns').scrollBy({ top: -160, behavior: 'smooth' }))
  $('.scarf-yarn-next').addEventListener('click', () => $('.scarf-yarns').scrollBy({ top: 160, behavior: 'smooth' }))
  $('.scarf-wood').addEventListener('input', () => { wood = $<HTMLInputElement>('.scarf-wood').value })
  $('.scarf-pattern').addEventListener('change', () => { pattern = Number($<HTMLSelectElement>('.scarf-pattern').value) })
  patternButtons.addEventListener('click', event => { const button = (event.target as Element).closest<HTMLElement>('[data-knit-pattern]'); if (button) { pattern = Number(button.dataset.knitPattern); syncColors(); feedback('선택한 코 무늬로 다음 단부터 떠요.') } })
  design.addEventListener('click', event => { const button = (event.target as Element).closest<HTMLButtonElement>('[data-scarf-motif]'); if (button) { button.setAttribute('aria-pressed', String(button.getAttribute('aria-pressed') !== 'true')); design.dispatchEvent(new Event('input')) } })
  design.addEventListener('input', () => { decoration.motifs = [...design.querySelectorAll<HTMLButtonElement>('[data-scarf-motif][aria-pressed=true]')].map(b => b.dataset.scarfMotif!); decoration.color = $<HTMLInputElement>('.scarf-motif-color').value; decoration.layout = $<HTMLSelectElement>('.scarf-motif-layout').value as 'rows' | 'alternate'; decoration.spacing = Number($<HTMLInputElement>('.scarf-motif-spacing').value); decoration.fringe = Number($<HTMLSelectElement>('.scarf-fringe').value); renderer.invalidate() })
  $('.scarf-shuffle').addEventListener('click', () => { wood = random(SCARF_WOODS); pattern = Math.floor(Math.random() * 6); syncColors() })
  $('.scarf-reset').addEventListener('click', () => { setAuto(false); project.reset(); $<HTMLSelectElement>('.scarf-direction').value = 'length'; motion.reset(); renderer.invalidate(); manualNeck = null; wood = random(SCARF_WOODS); pattern = Math.floor(Math.random() * 6); syncColors(); syncProject(); showCategory('knit'); feedback('새 목도리를 시작해요. 실을 골라 양손을 움직여주세요.') })
  $('.scarf-resume').addEventListener('click', () => { project.resume(); motion.reset(); syncProject(); showCategory('knit'); feedback('뜨던 색과 길이를 유지한 채 이어서 떠요.') })
  $('.scarf-auto-fit').addEventListener('click', () => { manualNeck = null; $<HTMLInputElement>('.scarf-size').value = '1'; $<HTMLInputElement>('.scarf-offset').value = '0' })
  function currentNeck(now: number) { return manualNeck ?? (neck && now - neckSeen < 900 ? neck : null) }
  function cameraLayout() {
    const anchor = project.finished ? neck ?? manualNeck ?? { x: width / 2, y: height * .4, width: Math.min(180, width * .42), angle: 0 } : null
    return scarfCameraLayout(frame(), {
      zoom: cameraZoom, neck: anchor, target: project.finished ? manualNeck : null,
      size: project.finished ? Number($<HTMLInputElement>('.scarf-size').value) : 1,
      offset: project.finished ? Number($<HTMLInputElement>('.scarf-offset').value) : 0,
    })
  }
  canvas.addEventListener('pointerdown', event => {
    if (!project.finished || blocked() || event.button !== 0) return
    const base = currentNeck(performance.now()) ?? { x: width / 2, y: height * .38, width: Math.min(180, width * .42), angle: 0 }
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, neck: { ...base } }; canvas.setPointerCapture(event.pointerId)
  })
  canvas.addEventListener('pointermove', event => { if (drag?.id === event.pointerId) manualNeck = { ...drag.neck, x: Math.max(0, Math.min(width, drag.neck.x + event.clientX - drag.x)), y: Math.max(0, Math.min(height, drag.neck.y + event.clientY - drag.y)) } })
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(name, () => { drag = null })
  $('.scarf-save').addEventListener('click', () => {
    const image = document.createElement('canvas'); image.width = canvas.width; image.height = canvas.height
    const ctx = image.getContext('2d')!
    ctx.fillStyle = '#f3ede3'; ctx.fillRect(0, 0, image.width, image.height)
    if (stream && video.readyState >= 2) {
      const view = displayedCamera ?? cameraLayout(), ratioX = image.width / width, ratioY = image.height / height
      ctx.save(); ctx.scale(ratioX, ratioY); ctx.translate(view.x + view.width, view.y); ctx.scale(-1, 1); ctx.drawImage(video, 0, 0, view.width, view.height); ctx.restore()
    }
    ctx.drawImage(canvas, 0, 0)
    image.toBlob(blob => { if (!blob) return; const url = URL.createObjectURL(blob), a = document.createElement('a'); a.href = url; a.download = '내가-뜬-목도리.png'; a.click(); setTimeout(() => URL.revokeObjectURL(url), 10000) }, 'image/png')
    feedback('지금 화면을 사진으로 저장했어요.')
  })
  function touchTargets(now: number) {
    const rect = page.getBoundingClientRect()
    const points = now - handsSeen < 350 ? hands.map(h => h.pointer).filter(p => !!p) : []
    markers.forEach((marker, i) => {
      const point = points[i]
      if (!point || point.x < 0 || point.x > 1 || point.y < 0 || point.y > 1) { marker.hidden = true; dwells[i]!.reset(); return }
      const x = point.x * width, y = point.y * height
      marker.hidden = false; marker.style.transform = `translate(${x}px,${y}px) translate(-50%,-50%)`
      const target = document.elementFromPoint(rect.left + x, rect.top + y)?.closest<HTMLButtonElement>('[data-scarf-touch]')
      const allowed = target && root.contains(target) && !target.disabled
      const dwell = dwells[i]!.update(allowed ? target.dataset.scarfTouch! : '', now)
      marker.style.setProperty('--progress', `${dwell.progress * 360}deg`)
      if (allowed && dwell.activate) target.click()
    })
  }
  function render(now: number) {
    animation = 0
    if (!active || document.hidden) return
    if (!started) { animation = requestAnimationFrame(render); return }
    if (blocked()) { setAuto(false); motion.reset(); dwells.forEach(d => d.reset()); markers.forEach(m => m.hidden = true); animation = requestAnimationFrame(render); return }
    if (now - lastPaint < 30) { animation = requestAnimationFrame(render); return }
    lastPaint = now
    if (stream) vision?.detect(video, now)
    if (now - handsSeen > 350) { hands = []; activity = 0; motion.reset() }
    if (automatic && !project.finished && now >= nextAuto) { stitch(); nextAuto = now + 300 }
    touchTargets(now)
    page.dataset.wearStyle = scarfStyle(project.rows, $<HTMLSelectElement>('.scarf-style').value as ScarfStyle)
    const fit = currentNeck(now)
    const view = cameraLayout()
    displayedCamera = view
    video.style.left = `${view.x}px`; video.style.top = `${view.y}px`; video.style.width = `${view.width}px`; video.style.height = `${view.height}px`
    const visibleHands = hands.map(hand => ({ ...hand, center: { x: .5 + (hand.center.x - .5) * view.zoom + view.offsetX / width, y: .5 + (hand.center.y - .5) * view.zoom + view.offsetY / height } }))
    renderer.render({ decoration, rows: project.rows, colors: selected, pattern, wood, hands: visibleHands, activity, stitchTime, time: now, live: !!stream || project.rows.length > 0, finished: project.finished, style: $<HTMLSelectElement>('.scarf-style').value as ScarfStyle, neck: view.neck, size: 1, offset: 0, weight: Number($<HTMLSelectElement>('.scarf-weight').value), direction: $<HTMLSelectElement>('.scarf-direction').value as 'length' | 'width' })
    if (project.finished) {
      text('.scarf-fit-state', manualNeck ? '직접 맞춘 위치 · 자동 맞춤으로 되돌리기' : fit ? '목 위치를 따라가고 있어요' : '얼굴을 보여주거나 목도리를 드래그해 맞춰주세요')
      text('.scarf-gesture', fit ? '✧ 고개를 살짝 움직여, 나만의 목도리를 입어봐요' : '✧ 카메라에 얼굴과 어깨가 보이게 해주세요')
    } else text('.scarf-gesture', hands.filter(h => h.grip).length === 2 ? '✧ 손을 편하게 움직이면 한 단씩 자라요' : '✧ 한 손만 살짝 움직여도 떠져요 · 자동 뜨기도 가능해요')
    animation = requestAnimationFrame(render)
  }
  function resize() {
    const rect = page.getBoundingClientRect(); if (!rect.width || !rect.height) return
    width = rect.width; height = rect.height; renderer.resize(width, height); clearTracking(); manualNeck = null
  }
  new ResizeObserver(resize).observe(page)
  document.addEventListener('visibilitychange', () => { if (document.hidden) { setAuto(false); stopCamera(); cancelAnimationFrame(animation); animation = 0 } else if (active && !animation) animation = requestAnimationFrame(render) })
  syncColors(); syncProject()
  return { setActive(value: boolean) {
    active = value
    if (!value) { setAuto(false); stopCamera(); cancelAnimationFrame(animation); animation = 0 }
    else { resize(); if (!animation) animation = requestAnimationFrame(render) }
  } }
}
