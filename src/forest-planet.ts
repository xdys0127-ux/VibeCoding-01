import './forest-planet.css'
import {
  pick,
  names,
  species,
  makeWorld,
  sharedMoods,
  chats,
  isMarine,
  landSpecies,
  bridgePoint,
  seaSpecies,
} from './forest-planet-world'
import type { Place, Animal, Feature, Mood } from './forest-planet-world'
import type { forestScene, Resident, Walker } from './forest-planet-scene'
import {
  naturalLook,
  accessories,
  tops,
  swatches,
  eyeStyles,
  noseStyles,
  mouthStyles,
} from './forest-planet-look'
import type { Appearance, Look } from './forest-planet-look'
import { planetMusic } from './forest-planet-music'
import { clearPath } from './forest-planet-path'

export function createForestPlanet(panel: HTMLElement) {
  panel.innerHTML = `<main class="fp"><canvas class="fp-sky" aria-hidden="true"></canvas><div class="fp-stage" aria-label="드래그로 돌리는 주민 행성"></div>
    <header class="fp-card fp-weather"><small>행성 관측 일지</small><strong></strong><span></span></header>
    <div class="fp-zoom"><span class="fp-help"></span><button data-do="music" aria-label="배경음악 켜기" aria-pressed="false">♫</button><button data-do="in" aria-label="확대">＋</button><button data-do="out" aria-label="축소">−</button></div>
    <div class="fp-hud"><div class="fp-note" role="status"></div><nav aria-label="행성 도구"><button data-do="list">♧ 주민 <b></b></button><button data-do="walk">1인칭 산책</button><button data-do="dig" aria-pressed="false">⚒ 삽</button><button data-do="assembly">주민 회의</button><button data-do="apply">＋ 입주 신청</button></nav></div>
    <section class="fp-card fp-walk" aria-label="1인칭 산책" hidden><header><strong></strong><button data-do="endwalk">전체 보기</button></header><small>방향키로 걷기 · 화면을 끌어 둘러보기</small><div>
      <button data-step="left" aria-label="왼쪽으로 돌기">↶</button><button data-step="forward" aria-label="앞으로 걷기">▲</button><button data-step="back" aria-label="뒤로 걷기">▼</button><button data-step="right" aria-label="오른쪽으로 돌기">↷</button></div></section>
    <section class="fp-card fp-follow" hidden><strong></strong><div><button data-do="speak">대화하기</button><button data-do="wear">옷장</button><button data-do="gift">선물</button><button data-do="shell" hidden>버블</button><button data-do="shore" hidden>육지 나들이</button><button data-do="unfollow">전체 보기</button></div></section>
    <section class="fp-card fp-talk" hidden><b></b><p></p><div class="fp-choices"></div><footer><button data-do="wear">옷 갈아입기</button><button data-do="gift">선물 주기</button><button data-do="assembly">주민 회의</button></footer></section>
    <section class="fp-card fp-council" hidden><strong>주민 회의</strong><span role="status"></span><button data-do="dismiss">회의 마치기</button></section>
    <dialog class="fp-card fp-dialog"><header><h2></h2><button data-do="close" aria-label="닫기">×</button></header><article></article></dialog></main>`
  const q = <T extends HTMLElement>(s: string) => panel.querySelector<T>(s)!
  const stage = q('.fp-stage'),
    dialog = q<HTMLDialogElement>('dialog'),
    article = q('article'),
    bubble = q('.fp-talk')
  const world = makeWorld(),
    origin = world.plaza
  const music = planetMusic(world.season)
  let soundWanted = false
  q('.fp-weather strong').textContent = world.season + '의 작은 별'
  q('.fp-weather span').textContent = world.regions.join(' · ')
  let active = false,
    scene: ReturnType<typeof forestScene> | undefined,
    loading = false,
    frame = 0,
    last = 0,
    time = 0,
    nextArrival = 65,
    nextMeeting = 2
  let dig = false,
    chat: Resident | null = null,
    turn = 0,
    score = 0,
    story = chats[0],
    returnView = { ...origin, zoom: 1 }
  let tracked: Resident | null = null
  let walker: Walker | null = null
  const walkingKeys = new Map<string, string>()
  const walkingPanel = q('.fp-walk')
  function beginWalk() {
    if (!scene || walker) return
    const map = scene
    const bridge = [...world.bridges].sort(
      (a, b) => map.near(a.place, map.view) - map.near(b.place, map.view),
    )[0]
    let start = { ...origin }
    if (bridge) {
      const bank = bridgePoint(bridge, -bridge.halfSpan)
      start = bank
      for (const setback of [0.085, 0.055, 0.025]) {
        const approach = bridgePoint(bridge, -bridge.halfSpan - setback)
        if (map.canStand(approach) && clearPath(approach, bank, map.canStand)) {
          start = approach
          break
        }
      }
    }
    walker = { ...start, heading: 0, pitch: -0.18 }
    setDig(false)
    walkingPanel.hidden = false
    updateWalk(0)
    q<HTMLButtonElement>('[data-do=endwalk]').focus({ preventScroll: true })
  }
  function endWalk() {
    walker = null
    walkingKeys.clear()
    walkingPanel.hidden = true
    scene?.draw(people, time, null, false, false)
    q<HTMLButtonElement>('[data-do=walk]').focus({ preventScroll: true })
  }
  function updateWalk(dt: number) {
    if (!walker || !scene) return
    const keys = new Set(walkingKeys.values())
    walker.heading += (Number(keys.has('left')) - Number(keys.has('right'))) * dt * 1.65
    const travel = (Number(keys.has('forward')) - Number(keys.has('back'))) * dt * 0.15
    if (travel) {
      const next = {
        lon: walker.lon + (Math.cos(walker.heading) * travel) / Math.cos(walker.lat),
        lat: walker.lat + Math.sin(walker.heading) * travel,
      }
      if (Math.abs(next.lat) < 1.52 && clearPath(walker, next, scene.canStand))
        Object.assign(walker, next)
    }
    const bridge = world.bridgeAt(walker)
    const terrain = world.sample(walker.lon, walker.lat)
    const place = bridge?.style ?? (terrain.elevation > 0.42 ? '산등성이' : terrain.theme)
    const title = walkingPanel.querySelector('strong')!
    if (title.textContent !== place) title.textContent = place
  }
  const directions: Record<string, string> = {
    ArrowUp: 'forward',
    KeyW: 'forward',
    ArrowDown: 'back',
    KeyS: 'back',
    ArrowLeft: 'left',
    KeyA: 'left',
    ArrowRight: 'right',
    KeyD: 'right',
  }
  document.addEventListener('keydown', (e) => {
    if (
      !active ||
      !walker ||
      document.querySelector('dialog[open]') ||
      e.ctrlKey ||
      e.metaKey ||
      e.altKey
    )
      return
    if (e.code === 'Escape') {
      endWalk()
      return
    }
    if (directions[e.code]) {
      e.preventDefault()
      walkingKeys.set(e.code, directions[e.code])
    }
  })
  document.addEventListener('keyup', (e) => walkingKeys.delete(e.code))
  window.addEventListener('blur', () => walkingKeys.clear())
  walkingPanel.addEventListener('pointerdown', (e) => {
    const button = (e.target as Element).closest<HTMLButtonElement>('[data-step]')
    if (!walker || !button) return
    button.setPointerCapture(e.pointerId)
    walkingKeys.set(String(e.pointerId), button.dataset.step!)
  })
  walkingPanel.addEventListener('lostpointercapture', (e) => walkingKeys.delete(String(e.pointerId)))
  type Seat = {
    p: Resident
    home: Place
    heading: number
    hadBubble: boolean
    entry: Place
    seat: Place
  }
  let council: { elapsed: number; seats: Seat[] } | null = null
  let meeting: { a: Resident; b: Resident; end: number; headingA: number; headingB: number } | null =
    null
  let stream: MediaStream | null = null,
    cameraSession = 0
  const people: Resident[] = []
  function add(
    animal: Animal,
    feature: Feature,
    name: string,
    place: Place,
    look = naturalLook(animal),
  ) {
    const person: Resident = {
      ...place,
      name,
      animal,
      bubble: false,
      affection: 0,
      feature,
      mood: '보통',
      talk: false,
      heading: -Math.PI / 2 + (Math.random() - 0.5) * 2.4,
      until: 0,
      look,
    }
    people.push(person)
    q('nav b').textContent = String(people.length)
    return person
  }
  const available = [...landSpecies]
  for (let i = 0; i < 3; i++) {
    let place = origin
    const center = i === 1 ? people[0] : origin
    for (let n = 0; n < 160; n++) {
      place = world.location(center, i === 1 ? 0.3 : 0.69)
      if (
        people.every(
          (p) => Math.hypot((p.lon - place.lon) * Math.cos(place.lat), p.lat - place.lat) > 0.22,
        )
      )
        break
    }
    add(
      i === 2 ? pick(seaSpecies) : available.splice(Math.floor(Math.random() * available.length), 1)[0],
      '',
      names[i + Math.floor(Math.random() * 3) * 3],
      i === 2 ? world.oceanNear(origin) : place,
    )
  }
  const hint = (s: string) => {
    q('.fp-note').textContent = s
  }
  const normalHint = () => hint('주민을 누르면 얼굴을 따라가요. 배경을 누르면 행성 전체로 돌아와요.')
  normalHint()
  const mood = (p: Resident, m: Mood, seconds = 4) => {
    p.mood = m
    p.until = time + seconds
  }
  const locked = (p: Resident) => p === chat || p === dragged || p === meeting?.a || p === meeting?.b
  function walk(p: Resident, dt: number) {
    const speed = p.mood === '우울' || p.mood === '슬픔' ? 0.018 : 0.038
    const lon = p.lon + (Math.cos(p.heading) * dt * speed) / Math.max(0.25, Math.cos(p.lat)),
      lat = p.lat + Math.sin(p.heading) * dt * speed
    if (
      Math.abs(lat) > 1.42 ||
      !scene!.canTravel(p, { lon, lat }) ||
      scene!.holes.some((h) => scene!.near(h.place, { lon, lat }) < 0.065)
    ) {
      p.heading += 1.8
      return
    }
    p.lon = lon
    p.lat = lat
  }
  function releaseMeeting(react: boolean) {
    if (!meeting) return
    const { a, b } = meeting,
      [ma, mb] = sharedMoods()
    a.talk = b.talk = false
    a.heading = meeting.headingA
    b.heading = meeting.headingB
    if (react) {
      mood(a, ma, 6)
      mood(b, mb, 6)
    }
    meeting = null
    nextMeeting = time + 6
  }
  function advance(dt: number) {
    time += dt
    if (council) {
      council.elapsed += dt
      let seated = 0
      for (const [i, r] of council.seats.entries()) {
        const progress = Math.min(1, Math.max(0, (council.elapsed - i * 0.06) / 1.5))
        r.p.lon = r.entry.lon + (r.seat.lon - r.entry.lon) * progress
        r.p.lat = r.entry.lat + (r.seat.lat - r.entry.lat) * progress
        r.p.talk = progress === 1
        if (r.p.talk) seated++
      }
      const count = seated + ' / ' + people.length + '명 모임'
      if (q('.fp-council span').textContent !== count) q('.fp-council span').textContent = count
      return
    }
    for (const p of people) {
      if (p.until < time) p.mood = '보통'
      if (!locked(p)) walk(p, dt)
    }
    if (meeting && time >= meeting.end) releaseMeeting(true)
    if (!meeting && time >= nextMeeting) {
      nextMeeting = time + 1
      const candidates = people.filter((p) => !locked(p) && p.mood === '보통')
      for (const a of candidates) {
        const b = candidates.find((p) => p !== a && scene!.near(p, a) < 0.35)
        if (!b) continue
        meeting = { a, b, end: time + 2.7, headingA: a.heading, headingB: b.heading }
        a.talk = b.talk = true
        a.heading = Math.atan2(b.lat - a.lat, Math.sin(b.lon - a.lon) * Math.cos(a.lat))
        b.heading = a.heading + Math.PI
        break
      }
    }
    if (time >= nextArrival) {
      nextArrival = time + 45 + Math.random() * 55
      if (people.length < 12 && Math.random() < 0.7) {
        const animal = pick(species),
          p = add(animal, '', pick(names), scene!.arrival(scene!.view, animal))
        hint(p.name + ' 주민이 이사 왔어요!')
      }
    }
  }
  function loop(now: number) {
    frame = 0
    if (!active || !scene || document.hidden) return
    if (!last || now - last >= 33) {
      const dt = last ? Math.min(0.09, (now - last) / 1000) : 0
      last = now
      if (!dialog.open) {
        advance(dt)
        if (tracked && tracked !== dragged) {
          scene.view.lon = tracked.lon
          scene.view.lat = tracked.lat
        }
        updateWalk(dt)
        scene.draw(people, time, tracked, !!council, !!dragged && tracked === dragged, walker)
        if (tracked && !chat) updateShoreButton(tracked)
      }
    }
    frame = requestAnimationFrame(loop)
  }
  function stopCamera() {
    cameraSession++
    stream?.getTracks().forEach((track) => track.stop())
    stream = null
  }
  function close() {
    stopCamera()
    dialog.close()
  }
  function open(title: string) {
    stopCamera()
    article.replaceChildren()
    q('h2').textContent = title
    if (!dialog.open) dialog.showModal()
  }
  dialog.addEventListener('close', stopCamera)
  function rowButton(text: string, go: () => void, parent: HTMLElement = article) {
    const b = document.createElement('button')
    b.type = 'button'
    b.textContent = text
    b.onclick = go
    parent.append(b)
    return b
  }
  function showTurn() {
    if (!chat) return
    const line = story[turn]
    bubble.hidden = false
    q('.fp-talk b').textContent = chat.name + ' · ♥ ' + chat.affection + ' · ' + (turn + 1) + '/3'
    const reaction =
      turn === 0
        ? ''
        : chat.mood === '기쁨'
          ? '헤헤, 고마워! '
          : chat.mood === '화남'
            ? '그 말은 화가 나. '
            : chat.mood === '슬픔'
              ? '그 말은 조금 속상해. '
              : ''
    q('.fp-talk p').textContent = reaction + line[0]
    const choices = q('.fp-choices')
    choices.replaceChildren()
    const items = [1, 2, 3]
    while (items.length) {
      const i = items.splice(Math.floor(Math.random() * items.length), 1)[0]
      rowButton(
        line[i],
        () => {
          if (!chat) return
          score += i === 1 ? 1 : i === 3 ? -1 : 0
          mood(chat, i === 1 ? '기쁨' : i === 3 ? pick(['화남', '슬픔'] as const) : '보통', 3)
          if (++turn === 3) {
            mood(chat, score > 0 ? '기쁨' : score < 0 ? pick(['화남', '슬픔'] as const) : '보통', 7)
            hint(
              chat.name + ' 주민이 ' + (score > 0 ? '웃으며 산책을 이어가요.' : '다시 산책을 시작해요.'),
            )
            chat.affection = Math.min(100, Math.max(0, chat.affection + score))
            unfollow()
          } else showTurn()
        },
        choices,
      )
    }
  }
  function converse(p: Resident) {
    if (!scene || chat) return
    if (meeting?.a === p || meeting?.b === p) releaseMeeting(false)
    close()
    setDig(false)
    track(p)
    chat = p
    q('.fp-follow').hidden = true
    p.talk = true
    Object.assign(scene.view, { lon: p.lon, lat: p.lat, zoom: 3.05 })
    score = turn = 0
    story = pick(chats)
    showTurn()
  }
  function track(p: Resident) {
    if (!scene || council) return
    if (!tracked) returnView = { ...scene.view }
    updateShoreButton(p)
    setDig(false)
    tracked = p
    Object.assign(scene.view, { lon: p.lon, lat: p.lat, zoom: 2.75 })
    const follow = q('.fp-follow')
    follow.hidden = false
    q('.fp-follow strong').textContent = p.name + ' · ' + p.animal + ' · ♥ ' + p.affection
    const button = q<HTMLButtonElement>('[data-do=shell]')
    button.hidden = !isMarine(p.animal)
    button.textContent = p.bubble ? '버블 벗기' : '버블 쓰기'
  }
  function updateShoreButton(p: Resident) {
    const button = q<HTMLButtonElement>('[data-do=shore]')
    button.hidden = !isMarine(p.animal) || !p.bubble
    const title = world.sample(p.lon, p.lat).ocean ? '육지 나들이' : '바다로 돌아가기'
    if (button.textContent !== title) button.textContent = title
  }
  function unfollow() {
    if (chat) chat.talk = false
    chat = null
    tracked = null
    tapped = undefined
    bubble.hidden = true
    q('.fp-follow').hidden = true
    if (scene) {
      Object.assign(scene.view, returnView)
      scene.draw(people, time, null, false, false)
    }
  }
  function gifts(p: Resident) {
    open(p.name + '에게 줄 선물')
    const status = document.createElement('p')
    status.textContent = '호감도 ♥ ' + p.affection
    article.append(status)
    for (const item of ['조개껍데기', ...accessories]) {
      const worn = p.look.accessories.find((a) => a === item)
      const b = rowButton(item + (worn ? ' · 착용 중' : ''), () => {
        const a = accessories.find((a) => a === item)
        if (a) p.look = { ...p.look, accessories: [...p.look.accessories, a] }
        p.affection = Math.min(100, p.affection + (a ? 5 : 2))
        mood(p, '기쁨', 7)
        close()
        if (chat) {
          showTurn()
          q('.fp-talk p').prepend('선물 고마워! ')
        } else track(p)
      })
      b.disabled = !!worn
    }
  }
  function beginCouncil() {
    if (council || !people.length || !scene) return
    close()
    if (tracked) unfollow()
    if (meeting) releaseMeeting(false)
    setDig(false)
    returnView = { ...scene.view }
    const radius = people.length <= 5 ? 0.093 : 0.145
    const seats = people.map((p, i) => {
      const angle = (i * Math.PI * 2) / people.length
      function spot(r: number) {
        return {
          lon: origin.lon + (Math.cos(angle) * r) / Math.cos(origin.lat),
          lat: origin.lat + Math.sin(angle) * r,
        }
      }
      const entry = spot(0.198),
        seat = spot(radius)
      const info = {
        p,
        home: { lon: p.lon, lat: p.lat },
        heading: p.heading,
        hadBubble: p.bubble,
        entry,
        seat,
      }
      if (isMarine(p.animal)) p.bubble = true
      Object.assign(p, entry)
      p.heading = angle + Math.PI
      p.talk = false
      return info
    })
    council = { elapsed: 0, seats }
    Object.assign(scene.view, { ...origin, zoom: 1.8 })
    q('.fp-council').hidden = false
    q('.fp-council span').textContent = '공터로 모이는 중'
  }
  function endCouncil() {
    if (!council) return
    for (const r of council.seats) {
      Object.assign(r.p, r.home)
      r.p.heading = r.heading
      r.p.bubble = r.hadBubble
      r.p.talk = false
    }
    council = null
    nextMeeting = time + 5
    q('.fp-council').hidden = true
    Object.assign(scene!.view, returnView)
    normalHint()
  }
  function roster() {
    open('주민 수첩')
    for (const p of people) {
      const row = document.createElement('div')
      row.className = 'fp-row'
      article.append(row)
      const icon = document.createElement('canvas')
      icon.width = 64
      icon.height = 72
      scene!.preview(icon, p)
      row.append(icon)
      const label = document.createElement('input')
      label.value = p.name
      label.maxLength = 12
      label.setAttribute('aria-label', p.animal + ' 주민 이름')
      label.onchange = () => {
        p.name = label.value.trim() || p.name
        label.value = p.name
      }
      row.append(label)
      rowButton(p.animal + ' · 대화', () => converse(p), row)
      rowButton(
        '꾸미기',
        () =>
          wardrobe(
            p,
            p.name,
            (look) => {
              p.look = look
              roster()
            },
            roster,
          ),
        row,
      )
    }
    if (!people.length) article.textContent = '새 주민의 입주를 기다리고 있어요.'
  }
  function wardrobe(who: Appearance, name: string, save: (look: Look) => void, back: () => void) {
    open(name + '의 옷장')
    const look: Look = { ...who.look, accessories: [...who.look.accessories] }
    article.innerHTML = `<div class="fp-fitting"><canvas width="168" height="152" aria-label="입체 착용 미리보기"></canvas><label>돌려보기<input aria-label="주민 회전" type="range" min="-180" max="180" value="12"></label></div>`
    const canvas = q<HTMLCanvasElement>('.fp-fitting canvas'),
      angle = q<HTMLInputElement>('.fp-fitting input')
    const refresh = () => scene!.preview(canvas, { ...who, look }, (Number(angle.value) * Math.PI) / 180)
    angle.oninput = refresh
    function options(
      title: string,
      labels: readonly string[],
      selected: (v: string) => boolean,
      choose: (v: string) => void,
    ) {
      const field = document.createElement('fieldset'),
        legend = document.createElement('legend')
      legend.textContent = title
      field.className = 'fp-options'
      field.append(legend)
      article.append(field)
      const buttons = labels.map((item) => {
        const b = rowButton(
          item,
          () => {
            choose(item)
            for (const [i, button] of buttons.entries())
              button.setAttribute('aria-pressed', String(selected(labels[i])))
            refresh()
          },
          field,
        )
        b.setAttribute('aria-pressed', String(selected(item)))
        if (title === '상의 색상') b.style.setProperty('--swatch', swatches[item])
        return b
      })
    }
    options(
      '눈 모양',
      eyeStyles,
      (v) => look.eyes === v,
      (v) => {
        look.eyes = eyeStyles.find((e) => e === v)!
      },
    )
    options(
      '코 모양',
      noseStyles,
      (v) => look.nose === v,
      (v) => {
        look.nose = noseStyles.find((n) => n === v)!
      },
    )
    options(
      '입 모양',
      mouthStyles,
      (v) => look.mouth === v,
      (v) => {
        look.mouth = mouthStyles.find((m) => m === v)!
      },
    )
    options(
      '상의',
      tops,
      (v) => look.top === v,
      (v) => {
        look.top = tops.find((t) => t === v)!
      },
    )
    options(
      '상의 색상',
      Object.keys(swatches),
      (v) => look.shirt === swatches[v],
      (v) => {
        look.shirt = swatches[v]
      },
    )
    options(
      '액세서리 · 여러 개 선택',
      accessories,
      (v) => look.accessories.some((a) => a === v),
      (v) => {
        const item = accessories.find((a) => a === v)!
        look.accessories = look.accessories.includes(item)
          ? look.accessories.filter((a) => a !== item)
          : [...look.accessories, item]
      },
    )
    const actions = document.createElement('div')
    actions.className = 'fp-actions'
    article.append(actions)
    rowButton('취소', back, actions)
    rowButton('옷차림 적용', () => save(look), actions)
    refresh()
  }
  function application(initial?: Appearance, name = pick(names), message = '') {
    open('입주 신청')
    const animal = initial?.animal ?? pick(species)
    let draft: Appearance = initial ?? { animal, feature: '', look: naturalLook(animal) }
    article.innerHTML = `<canvas class="fp-portrait" width="96" height="110"></canvas><strong class="fp-result"></strong><label>종류<select class="fp-species"></select></label><label>주민 이름<input maxlength="12" class="fp-name"></label><video autoplay muted playsinline hidden></video><small role="status"></small>`
    q<HTMLInputElement>('.fp-name').value = name
    const select = q<HTMLSelectElement>('.fp-species')
    for (const id of species) select.add(new Option(id + (isMarine(id) ? ' · 바다' : ''), id))
    select.value = animal
    select.onchange = () => {
      const next = species.find((s) => s === select.value)!
      draft = { animal: next, feature: '', look: naturalLook(next) }
      preview()
    }
    function preview() {
      scene!.preview(q('.fp-portrait'), draft)
      q('.fp-result').textContent = [draft.animal, draft.feature, ...draft.look.accessories]
        .filter(Boolean)
        .join(' · ')
    }
    preview()
    const video = q<HTMLVideoElement>('video'),
      note = q('article small')
    note.textContent = message
    const camera = rowButton('카메라로 닮은 주민 만들기', async () => {
      const id = cameraSession
      camera.disabled = true
      try {
        if (!stream) {
          const media = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: 'user' },
            audio: false,
          })
          if (id !== cameraSession) {
            media.getTracks().forEach((t) => t.stop())
            return
          }
          stream = media
          video.srcObject = media
          video.hidden = false
          await video.play()
          if (id !== cameraSession) return
          camera.textContent = '얼굴 촬영'
          note.textContent = '귀와 목, 가슴 윗부분까지 화면에 담아 주세요.'
        } else {
          const shot = document.createElement('canvas')
          shot.width = 480
          shot.height = Math.round((480 * video.videoHeight) / video.videoWidth)
          shot.getContext('2d')!.drawImage(video, 0, 0, shot.width, shot.height)
          note.textContent = '얼굴 특징을 살펴보는 중…'
          const { readPortrait } = await import('./forest-planet-camera')
          const result = await readPortrait(shot)
          if (id !== cameraSession) return
          draft = {
            ...result,
            look: {
              ...draft.look,
              eyes:
                result.feature === '동그란 눈'
                  ? '큰 눈'
                  : result.feature === '날렵한 눈'
                    ? '올라간 눈'
                    : draft.look.eyes,
              accessories: result.accessories,
            },
          }
          select.value = result.animal
          stopCamera()
          video.srcObject = null
          video.hidden = true
          preview()
          camera.textContent = '다시 촬영'
          note.textContent =
            '닮은 주민이 준비됐어요. ' +
            (result.recognized
              ? '옷장에서 감지한 액세서리를 확인하세요.'
              : '옷장에서 액세서리를 직접 골라 주세요.')
        }
      } catch (error) {
        if (id === cameraSession)
          note.textContent =
            error instanceof Error && error.message.startsWith('얼굴')
              ? error.message
              : '카메라 또는 얼굴 인식을 사용할 수 없어요. 다시 시도하거나 현재 주민으로 입주해 주세요.'
      } finally {
        camera.disabled = false
      }
    })
    rowButton('입주 전 꾸미기', () => {
      const name = q<HTMLInputElement>('.fp-name').value,
        msg = note.textContent
      wardrobe(
        draft,
        name || '주민',
        (look) => application({ ...draft, look }, name, msg),
        () => application(draft, name, msg),
      )
    })
    rowButton('입주시키기', () => {
      const input = q<HTMLInputElement>('.fp-name')
      if (!input.value.trim()) {
        input.focus()
        return
      }
      const p = add(
        draft.animal,
        draft.feature,
        input.value.trim(),
        scene!.arrival(scene!.view, draft.animal),
        draft.look,
      )
      Object.assign(scene!.view, { lon: p.lon, lat: p.lat })
      close()
      hint(p.name + ' 주민을 환영해요!')
    })
  }
  function setDig(value: boolean) {
    dig = value
    q('[data-do=dig]').setAttribute('aria-pressed', String(value))
  }
  panel.addEventListener('click', (e) => {
    const action = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-do]')?.dataset.do
    if (!scene || !action) return
    if (action === 'music') {
      soundWanted = !soundWanted
      if (soundWanted)
        void music.start().catch(() => {
          soundWanted = false
          syncMusic()
        })
      else music.stop()
      syncMusic()
      return
    }
    if (action === 'walk') {
      beginWalk()
      return
    }
    if (action === 'endwalk') {
      endWalk()
      return
    }
    if (walker) return
    if (action === 'close') {
      close()
      return
    }
    if (action === 'assembly') {
      beginCouncil()
      return
    }
    if (action === 'dismiss') {
      endCouncil()
      return
    }
    if (council) return
    if (tracked) {
      const p = tracked
      if (action === 'speak') {
        converse(p)
        return
      }
      if (action === 'gift') {
        gifts(p)
        return
      }
      if (action === 'wear') {
        wardrobe(
          p,
          p.name,
          (look) => {
            p.look = look
            close()
          },
          close,
        )
        return
      }
      if (action === 'shore' && isMarine(p.animal) && p.bubble) {
        if (meeting?.a === p || meeting?.b === p) releaseMeeting(false)
        const toSea = !world.sample(p.lon, p.lat).ocean
        Object.assign(p, toSea ? scene.arrival(p, p.animal) : scene.arrival(p, '토끼'))
        if (toSea) p.bubble = false
        track(p)
        return
      }
      if (action === 'shell') {
        if (p.bubble && !world.sample(p.lon, p.lat).ocean) {
          q('.fp-follow strong').textContent = '바다로 돌아가면 버블을 벗을 수 있어요.'
          return
        }
        p.bubble = !p.bubble
        track(p)
        return
      }
      if (action === 'unfollow') {
        unfollow()
        normalHint()
        return
      }
    }
    if (chat) return
    if (action === 'list') roster()
    if (action === 'apply') application()

    if (action === 'dig') {
      setDig(!dig)
      dig ? hint('땅을 눌러 구덩이를 파고 주민을 끌어다 놓아 방출하세요.') : normalHint()
    }
    if (action === 'in' || action === 'out') zoom(action === 'in' ? 1.2 : 1 / 1.2)
  })
  function syncMusic() {
    const b = q<HTMLButtonElement>('[data-do=music]')
    b.setAttribute('aria-pressed', String(soundWanted))
    b.setAttribute('aria-label', soundWanted ? '배경음악 끄기' : '배경음악 켜기')
  }
  function zoom(f: number) {
    if (scene) scene.view.zoom = Math.max(0.7, Math.min(3.4, scene.view.zoom * f))
  }
  stage.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault()
      if (!chat && !walker) zoom(Math.exp(-e.deltaY * 0.0015))
    },
    { passive: false },
  )
  const touches = new Map<number, { x: number; y: number }>()
  let dragged: Resident | undefined,
    down: Resident | undefined,
    startX = 0,
    startY = 0,
    moved = false,
    lastTap = 0,
    tapX = 0,
    tapY = 0,
    tapped: Resident | undefined
  function span() {
    const [a, b] = [...touches.values()]
    return Math.hypot(a.x - b.x, a.y - b.y)
  }
  stage.onpointerdown = (e) => {
    if (!scene || council || e.button !== 0) return
    stage.setPointerCapture(e.pointerId)
    touches.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (touches.size > 1) {
      down = dragged = undefined
      moved = true
      return
    }
    if (walker) return
    down = dig ? undefined : (scene.labeled(e.target) ?? scene.at(e.clientX, e.clientY))
    if (
      !dig &&
      !chat &&
      !down &&
      tracked &&
      tapped === tracked &&
      performance.now() - lastTap < 500 &&
      Math.hypot(e.clientX - tapX, e.clientY - tapY) < 7
    )
      down = tracked
    startX = e.clientX
    startY = e.clientY
    moved = false
  }
  stage.addEventListener('click', (e) => {
    const p = scene?.labeled(e.target)
    if (p && e.detail === 0 && !chat && !council) track(p)
  })
  stage.onpointermove = (e) => {
    const old = touches.get(e.pointerId)
    if (!old || !scene) return
    const before = touches.size === 2 ? span() : 0
    touches.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (walker) {
      walker.heading -= (e.clientX - old.x) * 0.006
      walker.pitch = Math.max(-0.96, Math.min(0.85, walker.pitch - (e.clientY - old.y) * 0.006))
      return
    }
    if (chat) {
      if (Math.hypot(e.clientX - startX, e.clientY - startY) > 4) moved = true
      return
    }
    if (before) {
      zoom(span() / Math.max(1, before))
      return
    }
    if (Math.hypot(e.clientX - startX, e.clientY - startY) > 4) moved = true
    if (!moved) return
    if (down) {
      if (down === meeting?.a || down === meeting?.b) releaseMeeting(false)
      dragged = down
      const p = scene.ground(e.clientX, e.clientY)
      if (p && clearPath(dragged, p, (point) => scene!.canTravel(dragged!, point)))
        Object.assign(dragged, p)
    } else if (!tracked) {
      scene.view.lon -= ((e.clientX - old.x) * 0.009) / scene.view.zoom
      scene.view.lat = Math.max(
        -1.5,
        Math.min(1.5, scene.view.lat + ((e.clientY - old.y) * 0.009) / scene.view.zoom),
      )
    }
  }
  stage.onpointerup = (e) => {
    if (!touches.delete(e.pointerId) || !scene || walker) return
    if (Math.hypot(e.clientX - startX, e.clientY - startY) > 4) moved = true
    if (!moved && tracked && !down) {
      unfollow()
      normalHint()
      return
    }
    if (chat) return
    const p = scene.ground(e.clientX, e.clientY)
    if (
      dragged &&
      p &&
      clearPath(dragged, p, (point) => scene!.canTravel(dragged!, point)) &&
      scene.holes.some((h) => scene!.near(h.place, p) < 0.08)
    ) {
      if (tracked === dragged) unfollow()
      people.splice(people.indexOf(dragged), 1)
      q('nav b').textContent = String(people.length)
      hint(dragged.name + ' 주민이 행성을 떠났어요.')
    } else if (!moved && down) {
      if (tapped === down && performance.now() - lastTap < 500) {
        converse(down)
        tapped = undefined
      } else {
        tapped = down
        lastTap = performance.now()
        tapX = e.clientX
        tapY = e.clientY
        track(down)
      }
    } else if (!moved && dig && p) {
      if (scene.near(origin, p) < 0.235 || world.bridgeAt(p))
        hint('공터와 다리 바깥의 빈 땅을 골라 주세요.')
      else if (!scene.canStand(p)) hint('나무와 풀을 피해 빈 땅에 구덩이를 파세요.')
      else {
        scene.hole(p)
        setDig(false)
        hint('주민을 구덩이에 끌어다 놓으면 행성을 떠나요.')
      }
    }
    dragged = down = undefined
  }
  stage.onpointercancel = (e) => {
    touches.delete(e.pointerId)
    dragged = down = undefined
    moved = true
  }
  async function start() {
    if (!scene && !loading) {
      loading = true
      try {
        const mod = await import('./forest-planet-scene')
        scene = mod.forestScene(stage, world, origin, [origin, ...people])
      } catch {
        hint('3D 행성을 열려면 WebGL을 지원하는 브라우저로 접속해 주세요.')
      } finally {
        loading = false
      }
    }
    if (active && scene && !document.hidden && !frame) frame = requestAnimationFrame(loop)
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      walkingKeys.clear()
      music.stop()
      stopCamera()
      if (dialog.open) close()
      cancelAnimationFrame(frame)
      frame = last = 0
    } else if (active) {
      void start()
      if (soundWanted) void music.start().catch(() => {})
    }
  })
  return {
    setActive(value: boolean) {
      active = value
      if (value) {
        void start()
        if (soundWanted) void music.start().catch(() => {})
      } else {
        music.stop()
        cancelAnimationFrame(frame)
        frame = last = 0
        close()
        walkingKeys.clear()
        touches.clear()
        dragged = down = undefined
      }
    },
  }
}
