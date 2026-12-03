export const signs = [
  ['aries', '양자리', '♈'], ['taurus', '황소자리', '♉'], ['gemini', '쌍둥이자리', '♊'],
  ['cancer', '게자리', '♋'], ['leo', '사자자리', '♌'], ['virgo', '처녀자리', '♍'],
  ['libra', '천칭자리', '♎'], ['scorpio', '전갈자리', '♏'], ['sagittarius', '사수자리', '♐'],
  ['capricorn', '염소자리', '♑'], ['aquarius', '물병자리', '♒'], ['pisces', '물고기자리', '♓'],
] as const

export type StorySign = typeof signs[number]

// Conventional month/day boundaries for the site's Western sun-sign readings.
const signStarts = [321, 420, 521, 621, 723, 823, 923, 1023, 1122, 1222, 120, 219]

export function signFromBirthday(birthday: string): StorySign {
  const [, month, day] = birthday.split('-').map(Number)
  const date = month * 100 + day
  let selected = 9
  let latest = 0
  signStarts.forEach((start, index) => {
    if (start <= date && start > latest) {
      selected = index
      latest = start
    }
  })
  return signs[selected]
}

export type FortuneReading = {
  date: string
  period: 'daily'
  sign: string
  horoscope: string
}

const themes = [
  {
    words: /\b(compromis\w*|listen\w*|relationship\w*|conversation\w*|perspective\w*|collaborat\w*|conflict\w*|communicat\w*|friend\w*)\b/gi,
    label: '작은 목소리에도 귀 기울이기',
    thought: '양의 울음 사이로 발굽이 돌을 긁는 소리가 났어요. 소울이가 “어디로 가고 싶어?” 하고 묻곤 가만있자, 양은 돌다리 쪽으로 고개를 돌렸어요.',
    gesture: '소울이는 앞서 걷다가 멈추고 양이 어느 쪽을 보는지 살폈어요. 이번에는 양이 가리킨 쪽으로 길을 잡았어요.',
    reply: '“내가 길을 정해 주려고만 했어. 네가 보고 있던 곳을 같이 보니까 길이 보였어.”',
  },
  {
    words: /\b(patien\w*|rest\w*|slow\w*|steady|pace|stress\w*|tired|relax\w*|ground\w*)\b/gi,
    label: '천천히 걸어도 괜찮아요',
    thought: '양이 소매에 코를 대고 길게 숨을 내쉬었어요. 소울이도 숨을 고르고 나무 기둥에 기대어 앉았어요. 그제야 떨리던 양의 다리가 조금씩 잦아들었어요.',
    gesture: '양의 짧은 보폭에 맞추니 다리 끝까지 열 걸음이 더 걸렸어요. 열 번째 걸음에서 양은 소울이보다 먼저 고개를 들었어요.',
    reply: '“오늘은 천천히 걸어서 네가 옆에 있다는 걸 내내 느낄 수 있었어.”',
  },
  {
    words: /\b(courag\w*|chang\w*|challeng\w*|opportunit\w*|bold\w*|risk\w*|explor\w*|new|venture|confiden\w*)\b/gi,
    label: '낯선 길에 한 발 내딛기',
    thought: '소울이는 양 앞에 장갑을 내려놓았어요. 양이 한 발 다가오길 기다렸다가 자기도 한 발 가까이 갔어요. 멀어 보이던 길이 작은 걸음 두 개로 줄었어요.',
    gesture: '다리 건너편은 여전히 어두웠지만, 한지등이 바로 앞 돌 하나를 비췄어요. 소울이와 양은 그 돌부터 밟아 보기로 했어요.',
    reply: '“용기가 생길 때까지 기다리려 했는데, 한 발 내딛고 나니 용기가 여기 와 있었어.”',
  },
  {
    words: /\b(creativ\w*|imagin\w*|inspira\w*|art\w*|express\w*|curios\w*|ideas?|invent\w*)\b/gi,
    label: '익숙한 것을 다른 모양으로 써 보기',
    thought: '양이 접힌 장갑에 코를 대자 벌어진 안쪽에 둥근 그늘이 생겼어요. 소울이는 주머니 속 봉투에도 그렇게 작은 공간을 만들 수 있을 것 같았어요.',
    gesture: '등 안의 빛이 종이 주름에 걸려 다리 위로 여러 갈래 펼쳐졌어요. 소울이는 그중 제일 밝은 빛줄기를 발끝으로 따라갔어요.',
    reply: '“편지를 담을 종이로 빛도 담을 수 있네. 다음에는 이 종이가 또 뭐가 될까?”',
  },
  {
    words: /\b(plann?\w*|detail\w*|priorit\w*|focus\w*|goal\w*|work\w*|organis\w*|organiz\w*|practic\w*|routine\w*)\b/gi,
    label: '지금 할 수 있는 작은 일부터',
    thought: '길을 찾는 일부터 생각하니 막막했어요. 소울이는 양의 코에 붙은 눈송이부터 떼어 주었어요. 이제는 양이 떨고 있는지 제대로 볼 수 있었어요.',
    gesture: '소울이는 다리 끝 대신 발밑을 봤어요. 마른 돌을 찾아 한 발, 얼음 고인 틈을 피해 한 발. 어느새 눈길보다 마룻바닥이 가까웠어요.',
    reply: '“처음엔 앞이 하나도 안 보였어. 지금 보이는 것부터 챙기니까 여기까지 왔네.”',
  },
]
const winterTheme = {
  label: '함께 걸으면 보이는 길',
  thought: '소울이가 장갑 낀 손을 내밀었어요. 양이 코끝으로 장갑을 톡 건드렸어요. 바람이 멎는 틈에 소울이는 조금 전보다 가까워진 발굽 소리를 들었어요.',
  gesture: '양이 다리 한가운데서 멈추자 소울이도 멈췄어요. 푸른 저고리의 친구가 등을 들어 주는 동안 두 발과 네 발이 다시 눈 위를 걸었어요.',
  reply: '“혼자서는 어두워 보였는데, 우리 발밑에 같은 빛이 있어서 걸을 수 있었어.”',
}
const picture = [
  '보라색 단발의 친구가 한옥 책상에서 책장을 넘긴다.',
  '소울이가 눈 덮인 한옥 마루에서 한지 봉투를 발견한다.',
  '마루 앞 눈밭으로 작은 발자국이 이어진다.',
  '달 아래 소나무 숲길에 작은 양이 서 있다.',
  '눈 덮인 감나무 아래에서 친구들이 길을 살핀다.',
  '소울이가 한옥 문 앞에서 어린 양에게 장갑을 내민다.',
  '세 친구가 처마 아래에서 한지등을 만든다.',
  '따뜻한 등불을 들고 눈 덮인 돌다리를 건넌다.',
  '세 친구가 한옥 대문에 작은 한지등을 매단다.',
  '방에 돌아온 친구들이 따뜻한 차를 앞에 두고 쉰다.',
]

export function buildBook(reading: FortuneReading, sign: StorySign, birthTime: string) {
  const ranked = themes.map(theme => [theme, [...reading.horoscope.matchAll(theme.words)].length] as const)
    .sort((a, b) => b[1] - a[1])
  const [theme, matches] = ranked[0]
  const chosen = matches ? theme : winterTheme
  const time = Number(birthTime.split(':')[0])
  const ribbon = !birthTime ? '' : time < 6 ? '새벽빛을 닮은 옅은 보랏빛'
    : time < 12 ? '아침 햇살을 닮은 풀빛' : time < 18 ? '낮의 온기를 닮은 호박빛' : '저녁 하늘을 닮은 짙은 남빛'
  const chapters = [
    ['겨울 한옥의 첫 장', '감나무 끝에 눈이 앉은 저녁이었어요. 보랏빛 단발에 동그란 안경을 쓴 친구가 한옥 책방의 마지막 책장을 넘겼어요. 소울이는 마루에 앉아 차가 식는 소리를 듣고 있었어요.'],
    ['눈 위에 놓인 편지', `마루 끝에 한지 봉투가 놓여 있었어요. 봉투에는 ${sign[1]}의 표시가 찍혀 있었어요. ${ribbon ? `${ribbon} 끈을 푸니` : '봉투를 열어 보니'} ‘${chosen.label}’이라고 적혀 있었어요. 보랏빛 친구가 창호를 열며 물었어요. “이 편지를 누가 두고 갔을까?”`],
    ['발자국을 따라', '눈 위에 동그란 발자국이 줄을 이루고 있었어요. 발자국 옆에는 어린 양의 털 한 올이 붙어 있었어요. 소울이는 장갑을 끼고 조심조심 문턱을 넘었어요.'],
    ['달 아래 어린 양', '소나무 사이에서 양 한 마리가 고개를 내밀었어요. 돌돌 말린 뿔에 눈가루가 살짝 앉아 있었어요. “편지를 두고 갔니?” 소울이가 부르자 양은 우물 옆으로 쏙 사라졌어요.'],
    ['감나무 아래에서', '두 사람은 감나무 아래에서 바람이 잦아들기를 기다렸어요. 그제야 옆집 쪽에서 여린 울음이 들렸어요. 보랏빛 친구가 발자국의 방향을 짚었어요. “저 처마 아래를 봐.”'],
    ['작은 손을 내밀면', `양은 처마 아래 쪼그려 앉아 있었어요. ${chosen.thought}`],
    ['빛을 품은 한지', '소울이는 가져온 봉투의 모서리를 펼쳤어요. 보랏빛 친구가 얇은 나뭇가지를 엮고, 소울이가 그 위를 한지로 감쌌어요. 작은 불빛을 넣자 봉투가 동그랗고 따뜻한 등불이 되었어요.'],
    ['돌다리 위 한 걸음', `개울은 얼어 있었고, 돌다리에는 하얀 눈이 쌓여 있었어요. ${chosen.gesture}`],
    ['문 앞에 남긴 불빛', `셋은 한옥 대문 고리에 등을 매달았어요. 내일 눈길을 걷는 누군가에게도 보이도록요. 소울이가 양에게 말했어요. ${chosen.reply}`],
    ['차가 식기 전에', '방 안으로 돌아오자 차에서 아직 김이 났어요. 양은 마루에 몸을 동그랗게 말고 잠이 들었어요. 소울이는 새 봉투를 한 장 꺼내 빈 채로 창가에 두었어요. 내일 마음에 남을 말이 들어올 자리였어요.'],
  ]
  return {
    label: chosen.label,
    pages: chapters.map(([title, body], index) => ({
      title, body, image: `${import.meta.env.BASE_URL}fortune-storybook/page-${String(index + 1).padStart(2, '0')}.webp?edition=paper-theatre`,
      alt: picture[index],
    })),
  }
}
