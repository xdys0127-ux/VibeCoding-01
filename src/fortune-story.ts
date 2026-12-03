import { scoreMonthly } from './fortune-verdict'
import { guests } from './fortune-guests'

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
    action: 'listen' as const,
    advice: '가까운 사람의 말에 평소보다 한 번 더 귀를 기울여 보세요. 의견이 엇갈릴 때는 상대가 가장 바라는 게 무엇인지 먼저 물어보면 대화의 실마리가 생겨요.',
    attempt: '“길을 잃었구나! 내가 데려다줄게.” 손님이 입을 달싹였지만 소울이는 벌써 앞서 걷고 있었어요.',
    choice: '이번엔 먼저 묻고 장갑 낀 손을 가만히 내밀었어요. 잠시 뒤 조그만 목소리가 나왔어요.',
    crossing: '“불빛이 어디까지 닿아야 할까?” 소울이는 난간에 기대어 귀를 기울였어요. 이번만큼은 자기 짐작대로 등을 걸지 않기로 했어요.',
    echo: '“차에 꿀 넣을까?” 소울이는 꿀단지를 기울이다 말고 기다렸어요. 대답이 돌아온 다음에야 딱 한 방울을 톡.',
  },
  {
    words: /\b(rest|resting|recharg\w*|well-being|health\w*|patien\w*|breaks|balance|slow|overwhelm\w*|stress\w*|tired|relax\w*)\b/gi,
    label: '멈추고 숨을 고를 때 알아차리는 것',
    action: 'rest' as const,
    advice: '이번 달에는 일정을 채우는 일만큼 비워 두는 시간도 중요해요. 유난히 바쁜 날에는 다음 약속 앞에 잠깐 숨을 고를 여유를 남겨 보세요.',
    attempt: '“눈이 더 오기 전에, 얼른!” 소울이가 달리자 무리해서 따라오던 손님이 우물가에서 멈춰 섰어요. 하얀 입김만 자꾸 피어올랐어요.',
    choice: '소울이는 장갑에 앉은 눈을 털고 그 자리에 앉았어요. 나란히 입김을 하나, 둘, 셋 내뿜고 나니 손님에게도 말할 숨이 생겼어요.',
    crossing: '다리 한복판에서 바람이 거세졌어요. 소울이는 등을 들고 난간 곁에 앉았어요. 친구들이 한숨 돌리는 동안 얇아진 불씨도 숨을 고를 참이었어요.',
    echo: '찻잔을 밀어 주던 소울이는 손님이 졸고 있는 걸 보았어요. 조용히 뚜껑을 덮었지요. 차야 나중에 다시 데우면 되니까요.',
  },
  {
    words: /\b(reflect\w*|nostalgi\w*|introspect\w*|look(?:ing)? back|look back|past year|memories|reminisc\w*)\b/gi,
    label: '지나온 길에서 다음 걸음의 단서 찾기',
    action: 'remember' as const,
    advice: '지금 마음에 걸리는 일이 있다면 비슷한 고비를 넘겼던 때를 떠올려 보세요. 그때 도움이 된 작은 습관 하나가 이번 달의 선택에도 단서가 될 수 있어요.',
    attempt: '소울이는 우물 옆에 새 화살표를 그렸어요. 눈 한 줌이 떨어지자 금세 하얘졌어요. 어제 그린 것도 바로 거기 있었는데 말이에요.',
    choice: '“아까 우릴 만나러 올 때 무엇을 남겼니?” 손님이 장갑 위에 편지 속 그림을 다시 그리기 시작했어요.',
    crossing: '다리 위에서 눈보라가 휘몰아쳤어요. 어느 갈림길에 표식을 두기로 했더라? 소울이는 봉투에 들어 있던 단서를 떠올렸어요.',
    echo: '소울이는 오늘을 기억하려고 새 봉투에 동그라미 둘을 그렸어요. 하나는 찻잔 자국, 하나는 그 옆에 내려놓은 등이었어요.',
  },
  {
    words: /\b(prioriti\w*|organiz\w*|organis\w*|tasks?|practical|plans?|planning|goals?|responsibilit\w*|one by one|step by step|busy|juggling|routines?)\b/gi,
    label: '가장 필요한 한 가지부터 해 보기',
    action: 'choose' as const,
    advice: '여러 일이 한꺼번에 손을 잡아끄는 달이에요. 아침마다 꼭 마치고 싶은 일 하나를 먼저 고르면 뜻밖의 제안이 와도 내 속도를 지키기 쉬워요.',
    attempt: '소울이는 눈 위에 우물도, 감나무도, 돌다리도 그렸어요. 지도를 다 그리기도 전에 처음 그린 우물이 눈 속으로 쑥 들어가 버렸어요.',
    choice: '지도를 그리던 손을 폈어요. “딱 하나만 알려 줘. 제일 찾기 힘든 게 뭐야?” 기다리던 대답이 돌아왔어요.',
    crossing: '다리에 올라서니 우물도 지붕도 죄다 하얬어요. 소울이는 지도를 내려놓았어요. 눈이 다시 오기 전에 제일 필요한 한 곳부터 밝히기로 했지요.',
    echo: '소울이는 내일 할 일을 봉투 가득 쓰려다가 한 줄만 남겼어요. ‘해가 지면 불 켜기.’ 그러고는 따뜻할 때 차를 한 모금 마셨어요.',
  },
  {
    words: /\b(creativ\w*|imagin\w*|ideas?|invent\w*|curios\w*|inspir\w*|experiment\w*|express\w*)\b/gi,
    label: '익숙한 물건에 새 쓰임 찾아주기',
    action: 'fold' as const,
    advice: '익숙한 재료나 방법을 조금 다르게 써 보세요. 떠오른 생각을 작게라도 시험해 보면 오래 미뤄 둔 일에 의외의 입구가 열릴 수 있어요.',
    attempt: '소울이는 봉투를 활짝 펴서 깃발처럼 흔들었어요. “이게 길표시야!” 흰 종이가 흰 눈 속에서 감쪽같이 사라졌어요.',
    choice: '빈 봉투에 바람이 쏙 들어가자 작은 집처럼 불룩해졌어요. 소울이는 종이 모서리를 만지작거리며 손님의 말을 들었어요.',
    crossing: '바람이 종이 등을 푹 눌렀어요. 불씨가 종이에 닿을 듯했지요. 두 귀퉁이를 접어 둥근 등 안에 바람이 머물 자리를 만들어 주기로 했어요.',
    echo: '소울이가 빈 봉투의 두 귀를 접자 손바닥만 한 종이배가 되었어요. 찻잔 받침 옆에 아주 작은 배가 정박했지요.',
  },
  {
    words: /\b(courag\w*|chang\w*|challeng\w*|opportunit\w*|confiden\w*|risk\w*|explor\w*|uncertain\w*|new|bold)\b/gi,
    label: '낯선 길에 작은 첫발 내딛기',
    action: 'cross' as const,
    advice: '낯선 제안 앞에서는 끝까지 내다보려 애쓰기보다 지금 해볼 수 있는 한 걸음을 정해 보세요. 작게 시작하면 다음 결정을 내릴 단서가 생겨요.',
    attempt: '“저 다리는 깜깜하니까 내일 가자.” 소울이가 돌아섰어요. 눈이 더 쌓이면 내일은 첫 돌조차 찾기 어려울 텐데요.',
    choice: '“사실 나도 저 다리가 좀 무서워.” 소울이가 먼저 털어놓자 손님도 제 걱정을 살며시 꺼냈어요.',
    crossing: '첫 돌에 올라서니 다리 끝은 아직 어두웠어요. 소울이는 손님 곁에 등을 낮추었어요. 불빛을 한 뼘씩 옮기면 다음 돌이 나타날 거예요.',
    echo: '소울이는 장갑을 문 옆에 널어 두었어요. 다음에 낯선 문 두드리는 소리가 나도 금방 나가 볼 수 있도록요.',
  },
]
const together = {
  label: '서로의 손을 빌려 길 밝히기',
  action: 'share' as const,
  advice: '혼자 정리하기 어려운 일은 도움을 주고받을 사람과 나눠 보세요. 서로 맡을 일을 하나씩 정하면 이번 달의 계획이 한결 가벼워질 수 있어요.',
  attempt: '소울이는 혼자 눈을 헤치며 길을 냈어요. 우물에 닿기도 전에 뒤쪽 길이 다시 하얗게 메워졌어요.',
  choice: '“우리 같이 생각해 볼까?” 소울이가 장갑 낀 손을 내밀자 손님도 한 걸음 다가왔어요.',
  crossing: '다리 위에서 불씨가 흔들렸어요. 한 사람은 바람을 막고 다른 친구는 손잡이를 잡아야 했어요.',
  echo: '소울이는 찻잔을 모으고 친구는 이불을 가져왔어요. 어느새 방 안에는 모두 함께 쉴 자리가 생겼지요.',
}
const stageNames = ['page-01', 'page-02', 'page-03', 'stages/well', 'page-05', 'stages/eaves',
  'stages/workbench', 'stages/bridge', 'stages/gate', 'stages/tea']
const settings = ['책방', '눈 내린 마루', '눈길', '우물가', '감나무 길', '처마 밑', '한지 작업대', '돌다리', '대문', '찻방']

export function buildBook(reading: FortuneReading, sign: StorySign, birthTime: string) {
  const sentences = reading.horoscope.match(/[^.!?]+(?:[.!?]+|$)/g) ?? [reading.horoscope]
  // The opening of a monthly forecast usually states its main concern.
  const ranked = themes.map(theme => ({
    theme,
    score: sentences.reduce((total, sentence, i) =>
      total + [...sentence.matchAll(theme.words)].length * (i < 2 ? 3 : 1), 0),
  })).sort((a, b) => b.score - a.score)
  const chosen = ranked[0].score ? ranked[0].theme : together
  const verdict = scoreMonthly(reading.horoscope)
  const evidence = ranked[0].score ? sentences.reduce((best, line) =>
    [...line.matchAll(ranked[0].theme.words)].length > [...best.matchAll(ranked[0].theme.words)].length ? line : best,
    sentences[0]).trim() : sentences[0].trim()
  const month = Number(reading.date.slice(5, 7))
  const time = Number(birthTime.split(':')[0])
  const ribbon = !birthTime ? '' : time < 6 ? '새벽빛을 닮은 옅은 보랏빛'
    : time < 12 ? '아침 햇살을 닮은 풀빛' : time < 18 ? '낮의 온기를 닮은 호박빛' : '저녁 하늘을 닮은 짙은 남빛'
  const guest = guests[sign[0]]
  const coverPlate = {
    aries: 'well', taurus: 'gate', gemini: 'eaves', cancer: 'well', leo: 'well', virgo: 'tea',
    libra: 'gate', scorpio: 'eaves', sagittarius: 'well', capricorn: 'gate', aquarius: 'tea', pisces: 'well',
  }[sign[0]]
  const greeting = sign[0] === 'gemini' || sign[0] === 'pisces' ? '우린' : '난'
  const base = import.meta.env.BASE_URL + 'fortune-storybook/'
  const chapters = [
    ['빈칸 하나', `별빛 우체국에서는 달마다 답장 한 통을 책에 남겨요. 보랏빛 친구가 ${month}월 장을 펼쳤어요. 그때 문밖에서 ${guest.beat}! 소울이가 문을 열자 눈 밟는 소리만 멀어지고 봉투 하나가 남아 있었어요.`],
    ['길이 끊긴 그림', `봉투에는 ${sign[1]} 도장이 찍혀 있었어요. 소울이가 ${ribbon ? ribbon + ' 끈을 풀고' : '봉투를 열고'} 그림을 펼쳤어요. 돌다리와 지붕만 남은 하얀 집. 그 옆에 그려진 건 ${guest.clue}! “이걸 남긴 손님을 찾으면 되겠어.”`],
    [guest.beat, `${guest.beat}! 아까 문밖에서 들린 소리가 눈밭 저쪽에서 다시 났어요. 소울이는 남은 장갑 한 짝을 쑥 끼고 뛰어내렸어요. 친구도 등잔의 불씨를 작은 불통에 담아 뒤따랐어요.`],
    ['우물가의 손님', `${guest.arrival} “반가워! ${greeting} ${guest.who}!” ${chosen.attempt}`],
    ['하얗게 닫힌 길', '후두둑! 감나무에 얹혔던 눈이 쏟아졌어요. 우체국으로 돌아가는 길이 한꺼번에 지워졌어요. “이제 어느 쪽이지?” 보랏빛 친구가 가까운 처마를 가리켰어요. “저기서 눈부터 털자.”'],
    ['편지에 못 쓴 말', `${chosen.choice} “${guest.wish}” 그제야 소울이는 그림 속 하얀 집이 어디인지 알았어요.`],
    ['봉투를 펴면', '소울이는 답장을 쓸 봉투의 솔기를 살살 뜯었어요. “멀리서도 읽을 수 있는 답장을 만들자.” 친구가 버들가지를 둥글게 휘고 소울이가 한지를 둘렀어요. 불씨 하나를 옮기자 손안에 조그만 달이 켜졌어요.'],
    ['다리 한가운데', chosen.crossing],
    ['저기, 보여요!', `친구가 대문 고리에 등을 걸었어요. 손님은 자기 길로 되돌아가서 돌아보았어요. 눈발 사이로 노란 점 하나가 깜박였어요. 잠시 뒤 ${guest.beat}! 이번에는 문 안에서 소울이가 대답했어요. “어서 와. 잘 찾아왔네!” ${guest.home}`],
    ['불빛이 찍힌 자리', `${chosen.echo} 친구는 책의 빈칸에 조그만 노란 동그라미를 찍었어요. ${month}월의 답장은 밤새 대문에서 반짝였답니다.`],
  ]
  return {
    label: chosen.label, action: chosen.action, guest, sign: sign[0],
    verdict: { ...verdict, evidence, advice: chosen.advice, heading: month + '월 ' + sign[1] + ' 총평' },
    puppet: base + 'guests/' + sign[0] + '.webp',
    cover: base + 'stages/' + coverPlate + '.webp',
    pages: chapters.map(([title, body], index) => ({
      title, body, image: base + stageNames[index] + '.webp',
      alt: settings[index] + '에 등장한 ' + guest.who,
    })),
  }
}
