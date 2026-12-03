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
  period: 'monthly'
  sign: string
  horoscope: string
}

// Each reading selects a mistake, a change of mind, a test, and its payoff.
const themes = [
  {
    words: /\b(relationship\w*|listen\w*|communicat\w*|conversation\w*|compromis\w*|conflict\w*|friend\w*|family)\b/gi,
    label: '상대의 말을 끝까지 듣기',
    attempt: '“집을 잃었구나! 내가 데려다줄게.” 양이 입을 달싹였지만 소울이는 벌써 앞서 걷고 있었어요.',
    choice: '이번엔 먼저 묻고 장갑 낀 손을 가만히 내밀었어요. 양이 코끝을 대고 나서야 조그만 목소리가 나왔어요.',
    crossing: '“이만큼 높이 들면 보이니?” 양은 고개를 저었어요. 소울이는 허리를 굽혔어요. 양의 키에서 보니 돌난간에 불빛이 꼭 가려졌지 뭐예요. 친구가 등불을 번쩍 들자 양이 “거기!” 하고 외쳤어요.',
    echo: '“차에 꿀 넣을까?” 소울이는 꿀단지를 기울이다 말고 기다렸어요. 양이 고개를 끄덕이는 걸 보고 딱 한 방울을 톡.',
  },
  {
    words: /\b(rest|resting|recharg\w*|well-being|health\w*|patien\w*|breaks|balance|slow|overwhelm\w*|stress\w*|tired|relax\w*)\b/gi,
    label: '멈추고 숨을 고를 때 알아차리는 것',
    attempt: '“눈이 더 오기 전에, 얼른!” 소울이가 달리자 짧은 네 다리도 종종 뛰었어요. 우물가에 다다랐을 때 뒤에서는 헐떡이는 숨소리만 났어요.',
    choice: '소울이는 장갑에 소복이 쌓인 눈을 털고 그 자리에 앉았어요. 둘이서 입김을 하나, 둘, 셋 내뿜고 나니 양에게도 말할 숨이 생겼어요.',
    crossing: '다리 한복판에서 양의 숨이 또 가빠졌어요. 셋은 난간에 기대어 쉬었어요. 등 속의 불씨도 잠깐 가늘어졌다가 천천히 동그래졌어요. 이번에는 양이 먼저 다음 돌에 발을 올렸어요.',
    echo: '차가 식을까 봐 찻잔을 밀어 주던 소울이는 양이 벌써 잠든 걸 보았어요. 찻잔에 뚜껑을 덮어 두었어요. 나중에 다시 데우면 되니까요.',
  },
  {
    words: /\b(reflect\w*|nostalgi\w*|introspect\w*|look(?:ing)? back|look back|past year|memories|reminisc\w*)\b/gi,
    label: '지나온 길에서 다음 걸음의 단서 찾기',
    attempt: '소울이는 우물 옆에 새 화살표를 그렸어요. 눈 한 줌이 떨어지자 화살표는 금세 하얘졌어요. 어제 그린 것도 바로 거기 있었는데 말이에요.',
    choice: '소울이는 양 옆에 웅크렸어요. “어제는 뭘 보고 여기까지 왔니?” 양이 장갑에 코를 대자 젖은 털에서 어제 마신 모과차 냄새가 났어요.',
    crossing: '다리 위에서 돌풍이 등불을 흔들었어요. 소울이는 어제 우물가에서 두 손으로 찻잔을 감싸던 일을 떠올렸어요. 같은 모양으로 손을 오므리자 작은 불씨가 다시 노랗게 섰어요.',
    echo: '소울이는 오늘을 기억하려고 새 봉투에 동그라미 둘을 그렸어요. 하나는 찻잔의 둥근 자국, 하나는 그 옆에서 잠든 양이었어요.',
  },
  {
    words: /\b(prioriti\w*|organiz\w*|organis\w*|tasks?|practical|plans?|planning|goals?|responsibilit\w*|one by one|step by step|busy|juggling|routines?)\b/gi,
    label: '가장 필요한 한 가지부터 해 보기',
    attempt: '소울이는 눈 위에 우물도, 감나무도, 돌다리도 그렸어요. 지도를 다 그리기도 전에 처음 그린 우물이 눈 속으로 쑥 들어가 버렸어요.',
    choice: '소울이는 지도를 그리던 손을 폈어요. “딱 하나만 알려 줘. 제일 찾기 힘든 게 뭐야?” 양이 장갑 위에 앞발을 살포시 얹었어요.',
    crossing: '다리에 올라서니 우물도 지붕도 죄다 하얬어요. 소울이는 마음속 지도에서 그것들을 하나씩 지웠어요. 저쪽에 꼭 보여야 할 건 대문 하나. 셋은 대문 고리까지 불씨를 지켜 나르기로 했어요.',
    echo: '소울이는 내일 할 일을 봉투 가득 쓰려다가 한 줄만 남겼어요. ‘해가 지면 대문에 불 켜기.’ 그러고는 따뜻할 때 차를 한 모금 마셨어요.',
  },
  {
    words: /\b(creativ\w*|imagin\w*|ideas?|invent\w*|curios\w*|inspir\w*|experiment\w*|express\w*)\b/gi,
    label: '익숙한 물건에 새 쓰임 찾아주기',
    attempt: '소울이는 봉투를 활짝 펴서 깃발처럼 흔들었어요. “이게 길표시야!” 양이 눈을 가늘게 떴어요. 흰 종이가 흰 눈 속에서 감쪽같이 사라졌거든요.',
    choice: '양이 장갑 속에 코를 쏙 넣었어요. 장갑이 작은 집처럼 불룩해졌어요. 소울이는 제 납작한 봉투를 만지작거리며 양의 말을 들었어요.',
    crossing: '바람이 종이 등을 푹 눌렀어요. 불씨가 종이에 닿을 듯했지요. 소울이는 봉투 끈을 안쪽 살에 팽팽하게 걸었어요. 등이 다시 동그래지자 돌 위에 작은 달이 떴어요.',
    echo: '빈 봉투를 보던 소울이는 귀퉁이 둘을 접어 세웠어요. 이번엔 작은 양 귀가 되었어요. 잠든 양 옆에 종이 양이 나란히 앉았어요.',
  },
  {
    words: /\b(courag\w*|chang\w*|challeng\w*|opportunit\w*|confiden\w*|risk\w*|explor\w*|uncertain\w*|new|bold)\b/gi,
    label: '낯선 길에 작은 첫발 내딛기',
    attempt: '“저 돌다리는 깜깜하니까 내일 가자.” 소울이가 돌아서자 양은 우물곁에 그대로 섰어요. 눈이 쌓이면 내일은 첫 돌조차 찾기 어려울 텐데요.',
    choice: '소울이가 장갑 낀 손을 내밀었어요. “나도 저 다리가 좀 무서워.” 양이 차가운 코를 손바닥에 대고 제 걱정도 털어놓았어요.',
    crossing: '첫 돌에 올라서니 다리 끝은 아직 어두웠어요. 소울이는 등이 비춘 딱 한 뼘에 발을 디뎠어요. 그제야 다음 한 뼘이 밝아졌어요. 뒤에서 네 발굽이 차례차례 돌을 두드렸어요.',
    echo: '소울이는 내일 눈이 얼마나 올지 궁금했어요. 그래도 장갑을 깊숙이 넣어 두지는 않았어요. 작은 발굽 소리가 나면 금세 나갈 수 있게 문 옆에 널었지요.',
  },
]
const together = {
  label: '서로의 손을 빌려 길 밝히기',
  attempt: '소울이는 혼자 눈을 헤치며 길을 냈어요. 우물에 닿기도 전에 뒤쪽 길이 다시 하얗게 메워졌어요.',
  choice: '이번에는 양에게 장갑 한 짝을 내밀었어요. “우리 둘이 같이 생각해 볼까?” 양이 장갑에 묻은 눈을 살짝 핥았어요.',
  crossing: '바람이 불자 친구는 등 손잡이를 잡고, 소울이는 바람 오는 쪽을 막고, 양은 발굽으로 단단한 돌을 톡톡 짚었어요. 셋이 한 일은 달랐지만 그림자는 한 덩이로 다리를 건넜어요.',
  echo: '양의 잠든 콧등에서 눈 한 점이 녹았어요. 소울이는 찻잔을 모으고 친구는 이불을 가져왔어요. 어느새 방 안에는 셋이 함께 쉴 자리가 생겼지요.',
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
  const sentences = reading.horoscope.match(/[^.!?]+(?:[.!?]+|$)/g) ?? [reading.horoscope]
  // The opening of a monthly forecast usually states its main concern.
  const ranked = themes.map(theme => ({
    theme,
    score: sentences.reduce((total, sentence, i) =>
      total + [...sentence.matchAll(theme.words)].length * (i < 2 ? 3 : 1), 0),
  })).sort((a, b) => b.score - a.score)
  const chosen = ranked[0].score ? ranked[0].theme : together
  const month = Number(reading.date.slice(5, 7))
  const time = Number(birthTime.split(':')[0])
  const ribbon = !birthTime ? '' : time < 6 ? '새벽빛을 닮은 옅은 보랏빛'
    : time < 12 ? '아침 햇살을 닮은 풀빛' : time < 18 ? '낮의 온기를 닮은 호박빛' : '저녁 하늘을 닮은 짙은 남빛'
  const chapters = [
    ['빈칸 하나', `별빛 우체국에서는 달마다 답장 한 통을 책에 남겨요. 보랏빛 친구가 ${month}월 장을 펼쳤어요. 텅 빈 종이 위로 등잔불이 살랑였어요. 그때 문밖에서 톡, 토독. 문을 여니 누군가 놓고 간 봉투 하나가 마루 끝에 기대어 있었어요.`],
    ['길이 끊긴 그림', `봉투에는 ${sign[1]} 도장이 찍혀 있었어요. 소울이가 ${ribbon ? ribbon + ' 끈을 풀고' : '봉투를 열고'} 그림을 펼쳤어요. 돌다리, 작은 발굽 넷, 그리고 지붕만 남은 하얀 집. 발굽 자국은 다리 한복판에서 뚝 끊겼어요. “답장을 어디로 보내지?”`],
    ['톡, 토독', '톡, 토독. 아까 문밖에서 들린 소리가 눈밭 저쪽에서 또 났어요. 봉투에 그려진 것과 꼭 닮은 발자국! 소울이는 남은 장갑 한 짝을 쑥 끼고 마루를 뛰어내렸어요. 친구도 등잔의 불씨를 작은 불통에 담아 뒤따랐어요.'],
    ['우물가에서', `달 아래 어린 양 한 마리가 우물돌을 발굽으로 두드리고 있었어요. 톡, 토독. “네가 문을 두드렸구나!” ${chosen.attempt}`],
    ['하얗게 닫힌 길', '후두둑! 감나무에 얹혔던 눈이 쏟아졌어요. 발자국도, 우체국으로 돌아가는 길도 한꺼번에 지워졌어요. “이제 어느 쪽이지?” 소울이가 처음으로 양만큼 작은 소리로 물었어요. 친구가 가까운 처마를 가리켰어요. “저기서 눈부터 털자.”'],
    ['양이 묻고 싶던 말', `${chosen.choice} “오늘은 발자국이 있어서 왔어요. 그런데 내일 눈이 또 오면, 저 다리에서 우체국을 어떻게 찾지요?” 그제야 소울이는 그림 속 하얀 집이 어디인지 알았어요.`],
    ['봉투를 펴면', '소울이는 답장을 쓸 봉투의 솔기를 살살 뜯었어요. “다리에서도 읽을 수 있는 답장을 만들자.” 친구가 버들가지를 둥글게 휘고, 소울이가 그 둘레에 한지를 둘렀어요. 불통에서 불씨 하나를 옮기자 손안에 조그만 달이 켜졌어요.'],
    ['다리 한가운데', chosen.crossing],
    ['저기, 보여요!', '친구가 대문 고리에 등을 걸었어요. 양은 돌다리로 되짚어 가서 돌아보았어요. 눈발 사이로 노란 점 하나가 깜박였어요. 양이 단숨에 달려와 문을 두드렸어요. 톡, 토독! 이번에는 문 안에서 소울이가 대답했어요. “어서 와. 잘 찾아왔네!”'],
    ['불빛이 찍힌 자리', `${chosen.echo} 친구는 책의 빈칸에 조그만 노란 동그라미를 찍었어요. ${month}월의 답장은 밤새 대문에서 반짝였답니다.`],
  ]
  return {
    label: chosen.label,
    pages: chapters.map(([title, body], index) => ({
      title, body, image: `${import.meta.env.BASE_URL}fortune-storybook/page-${String(index + 1).padStart(2, '0')}.webp?edition=paper-theatre`,
      alt: picture[index],
    })),
  }
}
