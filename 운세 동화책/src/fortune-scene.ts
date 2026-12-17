import type { buildBook } from './fortune-story'

type Book = ReturnType<typeof buildBook>
type Scene = ReturnType<typeof illustrate>

// Positions on the portrait plates, measured from the left edge and floor.
const staging = [
  [77, 6, 20], [20, 10, 26], [75, 45, 17], [40, 10, 52], [78, 12, 28],
  [23, 10, 37], [18, 6, 31], [27, 40, 32], [32, 8, 38], [19, 6, 30],
]

export function illustrate(book: Book, index: number) {
  const host = document.createElement('span')
  host.className = 'fortune-illustration'
  const frame = document.createElement('span')
  frame.className = 'fortune-frame'
  const plate = new Image()
  plate.className = 'fortune-plate'
  plate.draggable = false
  plate.alt = index < 0 ? book.guest.who + '의 동화책 표지' : book.pages[index].alt
  plate.src = index < 0 ? book.cover : book.pages[index].image
  const actor = new Image()
  actor.className = 'fortune-puppet'
  actor.draggable = false
  actor.alt = ''
  actor.src = book.puppet
  const [left, bottom, width] = index < 0 ? (book.cover.endsWith('/well.webp') ? [46, 10, 61] : [30, 8, 47]) : staging[index]
  actor.style.left = left - width / 2 + '%'
  actor.style.bottom = bottom + '%'
  actor.style.width = width + '%'
  frame.append(plate, actor)
  if (index === 7) {
    frame.dataset.challenge = book.action
    const glow = document.createElement('span')
    glow.className = 'fortune-lantern'
    glow.setAttribute('aria-hidden', 'true')
    frame.append(glow)
  }
  host.append(frame)
  return { host, frame, plate, actor }
}

export function greet(actor: HTMLImageElement, book: Book) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
  actor.getAnimations().forEach(animation => animation.cancel())
  const motions = ['none', ...book.guest.motion, 'none']
  actor.animate(motions.map(transform => ({ transform })), { duration: 850, easing: 'ease-in-out' })
}

const endings = {
  listen: '목소리가 가리킨 자리에서 등불이 반짝였어요. 손님이 “그래, 거기야!” 하고 대답했어요.',
  rest: '가쁜 숨이 잦아들었어요. 등 속의 불씨도 동그랗게 살아나고 일행은 다시 걸었어요.',
  remember: '편지의 단서가 꼭 맞았어요. 일행은 아까 왔던 길을 알아보고 등불을 들었어요.',
  choose: '대문 하나에 빛을 모으자 돌아오는 길이 눈 속에서도 또렷해졌어요.',
  fold: '양쪽 귀퉁이가 포개지자 등이 둥글게 부풀었어요. 흔들리던 빛이 환해졌어요.',
  cross: '불빛이 마지막 돌에 닿았어요. 바로 뒤에서 손님이 다리를 건넜어요.',
  share: '바람을 가린 손과 등을 든 손이 만났어요. 그림자들이 나란히 다리 끝에 닿았어요.',
}

export function sceneActivity(book: Book, index: number, scene: Scene, completed: Set<number>) {
  const box = document.createElement('div')
  box.className = 'fortune-activity'
  const controls = document.createElement('div')
  controls.className = 'fortune-choices'
  const note = document.createElement('p')
  note.setAttribute('role', 'status')
  box.append(controls, note)

  function button(label: string, action: () => void) {
    const el = document.createElement('button')
    el.type = 'button'
    el.textContent = label
    el.addEventListener('click', action)
    controls.append(el)
    return el
  }
  const isEncounter = index === 3
  const outcome = isEncounter ? book.guest.reveal : endings[book.action]
  function complete() {
    completed.add(index)
    scene.frame.dataset.finished = 'true'
    note.textContent = outcome
    controls.replaceChildren()
    if (isEncounter) button(book.guest.invite, () => greet(scene.actor, book))
    greet(scene.actor, book)
  }
  function options(prompt: string, labels: string[], answer: string) {
    note.textContent = prompt
    for (const label of labels) button(label, () => {
      if (label === answer) complete()
      else note.textContent = '다시 살펴볼까요? ' + prompt
    })
  }
  function twoSteps(first: string, second: string, result: string) {
    const step = button(first, () => {
      if (step.textContent === second) return complete()
      step.textContent = second
      note.textContent = result
      scene.frame.dataset.step = 'one'
      greet(scene.actor, book)
    })
  }

  function slider(label: string, target: number, update: (value: number) => void) {
    const input = document.createElement('input')
    input.type = 'range'
    input.min = '0'
    input.max = '4'
    input.value = '0'
    input.setAttribute('aria-label', label)
    note.textContent = label
    input.addEventListener('input', () => {
      const value = Number(input.value)
      update(value)
      if (value === target) complete()
    })
    controls.append(input)
  }

  function encounter() {
    switch (book.sign) {
      case 'taurus':
        slider('보리와 눈을 오른쪽 끝까지 밀어요.', 4, n => { scene.actor.style.translate = n * 4 + '%' })
        break
      case 'libra':
        scene.actor.style.rotate = '-12deg'
        slider('눈금을 가운데에 맞춰 누리의 저울을 바로 세워요.', 2, n => { scene.actor.style.rotate = (n - 2) * 6 + 'deg' })
        break
      case 'aquarius':
        slider('손잡이를 끝까지 옮겨 물동이를 기울여요.', 4, n => { scene.actor.style.rotate = -n * 5 + 'deg' })
        break
      case 'gemini': twoSteps('두리의 신호 보내기', '나리의 답신 보내기', '똑똑! 이번에는 나리 차례예요.'); break
      case 'capricorn': twoSteps('첫 디딤돌 밟기', '높은 디딤돌 오르기', '앞발이 닿았어요. 한 계단 더 올라요.'); break
      case 'sagittarius': twoSteps('솔의 활시위 당기기', '시위 놓기', '솔잎 위에 팽팽한 활줄이 떨려요.'); break
      case 'scorpio': twoSteps('꼬리로 톡 두드리기', '또톡톡 답하기', '돌 밑에서 작은 메아리가 돌아왔어요.'); break
      case 'virgo':
        options('이삭의 주머니에 남은 봄을 찾아요.', ['조약돌', '통통한 씨앗', '눈송이'], '통통한 씨앗')
        break
      default: button(book.guest.invite, complete)
    }
  }
  if (completed.has(index)) {
    scene.frame.dataset.finished = 'true'
    note.textContent = outcome
    if (isEncounter) button(book.guest.invite, () => greet(scene.actor, book))
    return box
  }
  if (isEncounter) {
    encounter()
    return box
  }
  switch (book.action) {
    case 'listen':
      button('손님의 부탁 듣기', () => {
        controls.replaceChildren()
        options('“' + book.guest.wish + '” 이 말에 어떻게 답할까요?',
          ['일단 앞장서기', '손님이 볼 자리에서 등 들기'], '손님이 볼 자리에서 등 들기')
        controls.querySelector('button')?.focus({ preventScroll: true })
      })
      break
    case 'rest':
      button('함께 숨 고르기', () => {
        controls.hidden = true
        note.textContent = '하나, 둘… 불씨가 둥글어질 때까지 잠깐 쉬어요.'
        scene.frame.dataset.step = 'one'
        window.setTimeout(() => { if (box.isConnected) complete() }, 1800)
      })
      break
    case 'remember':
      options('봉투에 그려졌던 단서를 찾아요.',
        ['감나무 잎', book.guest.clue, '흰 찻잔'], book.guest.clue)
      break
    case 'choose':
      options('돌아오는 손님에게 먼저 밝혀 줄 곳은 어디일까요?',
        ['우물 바닥', '돌담 뒤', '우체국 대문'], '우체국 대문')
      break
    case 'fold':
      twoSteps('왼쪽 귀퉁이 접기', '오른쪽 귀퉁이 포개기', '한쪽 종이가 섰어요. 반대쪽도 포개 주세요.')
      break
    case 'cross':
      slider('불빛을 오른쪽 끝 돌까지 옮겨 주세요.', 4, n => {
        scene.frame.style.setProperty('--lamp-left', 27 + n * 12 + '%')
      })
      break
    case 'share':
      twoSteps('소울이가 바람 막기', '손님이 등 들어 주기', '이제 불씨가 안전해요. 함께 등을 들어요.')
  }
  return box
}
