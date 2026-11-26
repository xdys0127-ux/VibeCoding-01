import './forest-planet.css'
import { pick, names, species, makeWorld, sharedMoods, chats } from './forest-planet-world'
import type { Place, Animal, Feature, Mood } from './forest-planet-world'
import type { forestScene, Resident } from './forest-planet-scene'
import { portrait } from './forest-planet-art'

export function createForestPlanet(panel: HTMLElement) {
  panel.innerHTML = `<main class="fp"><div class="fp-stars"></div><div class="fp-stage" aria-label="드래그로 돌리는 주민 행성"></div>
    <header class="fp-card fp-weather"><small>행성 관측 일지</small><strong></strong><span></span></header>
    <div class="fp-zoom"><span class="fp-help"></span><button data-do="in" aria-label="확대">＋</button><button data-do="out" aria-label="축소">−</button></div>
    <div class="fp-hud"><div class="fp-note" role="status"></div><nav aria-label="행성 도구"><button data-do="list">♧ 주민 <b></b></button><button data-do="dig" aria-pressed="false">⚒ 삽</button><button data-do="apply">＋ 입주 신청</button></nav></div>
    <section class="fp-card fp-talk" hidden><b></b><p></p><div></div></section>
    <dialog class="fp-card fp-dialog"><header><h2></h2><button data-do="close" aria-label="닫기">×</button></header><article></article></dialog></main>`
  const q = <T extends HTMLElement>(s: string) => panel.querySelector<T>(s)!
  const stage = q('.fp-stage'),
    dialog = q<HTMLDialogElement>('dialog'),
    article = q('article'),
    bubble = q('.fp-talk')
  const world = makeWorld(),
    origin = world.location()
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
  let meeting: { a: Resident; b: Resident; end: number; headingA: number; headingB: number } | null =
    null
  let stream: MediaStream | null = null,
    cameraSession = 0,
    draft: { animal: Animal; feature: Feature } = { animal: pick(species), feature: '' }
  const people: Resident[] = []
  const colors = ['#a298c4', '#75b29b', '#e9a26e', '#d798ad', '#7ca7c1']
  function add(animal: Animal, feature: Feature, name: string, place: Place) {
    const person: Resident = {
      ...place,
      name,
      animal,
      feature,
      mood: '보통',
      talk: false,
      heading: Math.random() * 6.28,
      until: 0,
      shirt: pick(colors),
    }
    people.push(person)
    q('nav b').textContent = String(people.length)
    return person
  }
  const available = [...species]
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
      available.splice(Math.floor(Math.random() * available.length), 1)[0],
      '',
      names[i + Math.floor(Math.random() * 3) * 3],
      place,
    )
  }
  const hint = (s: string) => {
    q('.fp-note').textContent = s
  }
  const normalHint = () => hint('행성을 드래그하고 주민을 두 번 눌러 대화하세요.')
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
      world.sample(lon, lat).water ||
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
        const p = add(pick(species), '', pick(names), world.location(scene!.view))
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
      if (!dialog.open) advance(dt)
      scene.draw(people, time)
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
    q('.fp-talk b').textContent = chat.name + ' · ' + (turn + 1) + '/3'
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
    const choices = q('.fp-talk div')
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
            chat.talk = false
            chat = null
            bubble.hidden = true
            Object.assign(scene!.view, returnView)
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
    returnView = { ...scene.view }
    chat = p
    p.talk = true
    Object.assign(scene.view, { lon: p.lon, lat: p.lat, zoom: 2.3 })
    score = turn = 0
    story = pick(chats)
    showTurn()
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
      portrait(icon, p.animal, p.feature, p.mood, 0, false, 1, p.shirt)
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
    }
    if (!people.length) article.textContent = '새 주민의 입주를 기다리고 있어요.'
  }
  function application() {
    open('입주 신청')
    draft = { animal: pick(species), feature: '' }
    article.innerHTML = `<canvas class="fp-portrait" width="64" height="72"></canvas><strong class="fp-result"></strong><label>주민 이름<input maxlength="12" class="fp-name"></label><video autoplay muted playsinline hidden></video><small role="status"></small>`
    q<HTMLInputElement>('.fp-name').value = pick(names)
    function preview() {
      portrait(q('.fp-portrait'), draft.animal, draft.feature, '보통', 0)
      q('.fp-result').textContent = [draft.animal, draft.feature].filter(Boolean).join(' · ')
    }
    preview()
    const video = q<HTMLVideoElement>('video'),
      note = q('article small')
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
          note.textContent = '얼굴을 정면으로 맞춰 주세요.'
        } else {
          const shot = document.createElement('canvas')
          shot.width = 480
          shot.height = Math.round((480 * video.videoHeight) / video.videoWidth)
          shot.getContext('2d')!.drawImage(video, 0, 0, shot.width, shot.height)
          note.textContent = '얼굴 특징을 살펴보는 중…'
          const { readPortrait } = await import('./forest-planet-camera')
          const result = await readPortrait(shot)
          if (id !== cameraSession) return
          draft = result
          stopCamera()
          video.srcObject = null
          video.hidden = true
          preview()
          camera.textContent = '다시 촬영'
          note.textContent = '닮은 주민이 준비됐어요.'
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
    rowButton('입주시키기', () => {
      const input = q<HTMLInputElement>('.fp-name')
      if (!input.value.trim()) {
        input.focus()
        return
      }
      const p = add(draft.animal, draft.feature, input.value.trim(), world.location(scene!.view))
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
    if (!scene || chat) return
    if (action === 'list') roster()
    if (action === 'apply') application()
    if (action === 'close') close()
    if (action === 'dig') {
      setDig(!dig)
      dig ? hint('땅을 눌러 구덩이를 파고 주민을 끌어다 놓아 방출하세요.') : normalHint()
    }
    if (action === 'in' || action === 'out') zoom(action === 'in' ? 1.2 : 1 / 1.2)
  })
  function zoom(f: number) {
    if (scene) scene.view.zoom = Math.max(0.7, Math.min(3.4, scene.view.zoom * f))
  }
  stage.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault()
      if (!chat) zoom(Math.exp(-e.deltaY * 0.0015))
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
    tapped: Resident | undefined
  function span() {
    const [a, b] = [...touches.values()]
    return Math.hypot(a.x - b.x, a.y - b.y)
  }
  stage.onpointerdown = (e) => {
    if (!scene || chat) return
    stage.setPointerCapture(e.pointerId)
    touches.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (touches.size > 1) {
      down = dragged = undefined
      moved = true
      return
    }
    down = scene.labeled(e.target) ?? scene.at(e.clientX, e.clientY)
    startX = e.clientX
    startY = e.clientY
    moved = false
  }
  stage.addEventListener('click', (e) => {
    const p = scene?.labeled(e.target)
    if (p && e.detail === 0) converse(p)
  })
  stage.onpointermove = (e) => {
    const old = touches.get(e.pointerId)
    if (!old || !scene) return
    const before = touches.size === 2 ? span() : 0
    touches.set(e.pointerId, { x: e.clientX, y: e.clientY })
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
      if (p && !world.sample(p.lon, p.lat).water) Object.assign(dragged, p)
    } else {
      scene.view.lon -= ((e.clientX - old.x) * 0.009) / scene.view.zoom
      scene.view.lat = Math.max(
        -1.5,
        Math.min(1.5, scene.view.lat + ((e.clientY - old.y) * 0.009) / scene.view.zoom),
      )
    }
  }
  stage.onpointerup = (e) => {
    if (!touches.delete(e.pointerId) || !scene) return
    const p = scene.ground(e.clientX, e.clientY)
    if (dragged && p && scene.holes.some((h) => scene!.near(h.place, p) < 0.08)) {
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
        hint(down.name + ' · ' + down.animal + ' · 한 번 더 눌러 대화')
      }
    } else if (!moved && dig && p) {
      if (world.sample(p.lon, p.lat).water) hint('구덩이는 땅 위에 팔 수 있어요.')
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
        scene = mod.forestScene(stage, world, origin)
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
      stopCamera()
      if (dialog.open) close()
      cancelAnimationFrame(frame)
      frame = last = 0
    } else if (active) void start()
  })
  return {
    setActive(value: boolean) {
      active = value
      if (value) void start()
      else {
        cancelAnimationFrame(frame)
        frame = last = 0
        close()
        touches.clear()
        dragged = down = undefined
      }
    },
  }
}
