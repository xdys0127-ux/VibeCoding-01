import type { StorySign } from './fortune-story'

type Guest = {
  who: string
  title: string
  clue: string
  beat: string
  arrival: string
  invite: string
  reveal: string
  wish: string
  home: string
  motion: string[]
}

export const guests = {
  aries: {
    who: '어린 양 몽실이', title: '몽실이와 첫 번째 불빛', clue: '돌돌 말린 털 한 올', beat: '톡, 토독',
    arrival: '우물돌 너머로 조그만 뿔 두 개가 솟았어요.', invite: '몽실이와 돌 넘기',
    reveal: '몽실이가 폴짝 뛰자 뿔에 매달렸던 눈 방울이 작은 종처럼 울렸어요.',
    wish: '동생이 처음 혼자 걷는 날, 어느 문으로 들어가야 할지 알려 주고 싶어요.',
    home: '작은 뿔 두 쌍이 나란히 불빛을 향해 폴짝 뛰었어요.', motion: ['translateY(-25%) rotate(-8deg)', 'translateX(9%) rotate(4deg)'],
  },
  taurus: {
    who: '아기 황소 보리', title: '보리가 끌고 온 겨울', clue: '파란 목도리의 실 한 올', beat: '쿵, 사각',
    arrival: '우물가에서 파란 목도리를 두른 황소가 눈을 밀고 있었어요.', invite: '보리와 눈 밀기',
    reveal: '보리가 어깨를 낮추고 눈을 밀자 썰매가 지나갈 자리가 났어요.',
    wish: '제가 끄는 고구마 썰매가 눈 오는 밤에도 우체국 부엌을 찾게 해 주세요.',
    home: '보리가 김이 오르는 고구마 한 알을 소울이의 장갑에 쏙 넣어 주었어요.', motion: ['translateX(-12%) rotate(-12deg)', 'translateX(10%) rotate(5deg)'],
  },
  gemini: {
    who: '쌍둥이 전령 두리와 나리', title: '두 통의 편지, 하나의 약속', clue: '두 빛깔 매듭실', beat: '똑똑, 딱딱',
    arrival: '우물 양쪽에서 노란 소매와 남빛 소매가 동시에 올라왔어요.', invite: '쌍둥이와 신호 나누기',
    reveal: '두리가 한 번, 나리가 두 번 몸을 기울였어요. 둘만 아는 인사였어요.',
    wish: '다른 마을로 편지를 전하러 가도 해 질 무렵엔 같은 곳에서 만나고 싶어요.',
    home: '서로 다른 길에서 걸어온 쌍둥이가 등 아래에서 두 손바닥을 짝 마주쳤어요.', motion: ['rotate(-15deg)', 'rotate(15deg)'],
  },
  cancer: {
    who: '꽃게 집게별', title: '집게별의 옆걸음 우체국', clue: '반달 모양 종잇조각', beat: '딸깍, 딸깍',
    arrival: '붉은 집게 두 개가 우물돌 옆으로 비스듬히 나타났어요.', invite: '집게별과 옆걸음 걷기',
    reveal: '집게별이 옆으로 세 걸음 가더니 집게로 반달 모양을 만들었어요.',
    wish: '개울 가장자리를 따라 옆으로 걸어도 우체국에 닿는 길이 보이면 좋겠어요.',
    home: '집게별은 마지막 굽이까지 옆으로 걸어와 불빛 아래 반달 도장을 콕 찍었어요.', motion: ['translateX(-24%) rotate(-4deg)', 'translateX(18%)'],
  },
  leo: {
    who: '아기 사자 해솔', title: '해솔의 조그만 해', clue: '햇살 빛 갈기 한 올', beat: '타닥, 어흥',
    arrival: '우물가에 조그만 해가 떴나 봐요. 해솔의 동그란 갈기였어요.', invite: '해솔과 갈기 털기',
    reveal: '해솔이 갈기를 부르르 털자 노란 털 위의 눈이 별가루처럼 흩어졌어요.',
    wish: '밤길이 무섭다는 친구들에게 제가 앞장서서 찾아갈 집을 보여 주고 싶어요.',
    home: '해솔은 대문 앞에서 갈기를 흔들었어요. 뒤따라온 친구들 얼굴에도 작은 해가 떴어요.', motion: ['rotate(-12deg) scale(1.12)', 'rotate(13deg) scale(1.06)'],
  },
  virgo: {
    who: '밀밭지기 이삭', title: '이삭이 맡긴 씨앗', clue: '금빛 보리 까끄라기', beat: '사각, 사각',
    arrival: '밀 이삭을 안은 초록 저고리 아이가 우물가에서 종이 주머니를 세고 있었어요.', invite: '이삭과 씨앗 고르기',
    reveal: '이삭이 고개를 숙여 씨앗 하나를 골랐어요. 손바닥에 꼭 맞는 봄이었어요.',
    wish: '봄까지 씨앗을 맡아 줄 집이 필요해요. 눈 덮인 날에도 제가 다시 찾아올 수 있게요.',
    home: '이삭은 가장 통통한 씨앗을 대문 안쪽 화분에 심었어요.', motion: ['translateY(8%) rotate(-16deg)', 'translateY(-6%) rotate(5deg)'],
  },
  libra: {
    who: '저울지기 누리', title: '누리와 기우뚱한 등불', clue: '작은 놋접시 자국', beat: '댕, 도롱',
    arrival: '우물 옆에서 은빛 머리의 아이가 놋저울을 양손으로 받치고 있었어요.', invite: '누리와 저울 맞추기',
    reveal: '한쪽으로 기울던 저울이 누리의 손 위에서 꼭 수평을 이루었어요.',
    wish: '다리 양쪽 마을에서 빌려 쓰는 저울이에요. 누구나 돌려놓을 곳을 찾았으면 해요.',
    home: '누리는 대문 아래 저울을 놓았어요. 두 마을의 발자국이 양쪽에서 모여들었어요.', motion: ['rotate(-17deg)', 'rotate(10deg)'],
  },
  scorpio: {
    who: '보랏빛 전갈 초롱', title: '초롱이 숨겨 둔 신호', clue: '꼬리 끝으로 그린 작은 점', beat: '톡, 또톡톡',
    arrival: '우물돌 틈에서 보랏빛 꼬리가 둥글게 말렸다 펴졌어요.', invite: '초롱과 꼬리 신호 보내기',
    reveal: '초롱이 꼬리를 말아 톡, 또톡톡 신호를 보냈어요. 작은 소리가 돌 밑까지 닿았어요.',
    wish: '우리 식구는 돌 밑에서 살아요. 땅 가까이에서도 우체국 불빛을 보고 싶어요.',
    home: '초롱은 돌 틈에서 불빛을 올려다보고 꼬리 끝으로 답장을 두드렸어요.', motion: ['rotate(16deg) translateY(-5%)', 'rotate(-9deg) translateX(-8%)'],
  },
  sagittarius: {
    who: '숲길 궁수 솔', title: '솔이 겨눈 작은 별', clue: '솔잎 빛 활시위 실', beat: '팅, 티잉',
    arrival: '숲빛 옷을 입은 궁수가 활줄을 살짝 튕겼어요. 소리가 우물 안까지 맴돌았어요.', invite: '솔과 활시위 튕기기',
    reveal: '솔이 활을 들어 별을 가리켰어요. 빈 활시위에서 맑은 음 하나가 튀어나왔어요.',
    wish: '구름이 별을 덮어도 숲길에서 바라볼 표적 하나가 있으면 좋겠어요.',
    home: '솔은 활을 등에 메고 구름 아래 노란 별을 향해 곧장 걸었어요.', motion: ['rotate(-20deg) translateX(5%)', 'rotate(6deg) translateX(-7%)'],
  },
  capricorn: {
    who: '산염소 바위', title: '바위의 마지막 디딤돌', clue: '이끼 빛 목도리 술', beat: '탁, 타닥',
    arrival: '긴 뿔을 가진 산염소가 우물가 돌 위에서 사뿐히 균형을 잡고 있었어요.', invite: '바위와 돌계단 오르기',
    reveal: '바위가 앞발을 올리고 뒷발을 모았어요. 높은 돌도 두 걸음이면 되었어요.',
    wish: '산마루를 내려오다 보면 맨 마지막 디딤돌이 안 보여요. 거기까지 빛이 닿을까요?',
    home: '바위는 마지막 디딤돌을 톡 밟고 불빛이 닿는 자리에 이끼 한 줌을 놓았어요.', motion: ['translate(-10%,-12%)', 'translate(-18%,-27%) rotate(-5deg)'],
  },
  aquarius: {
    who: '물동이지기 여울', title: '여울의 달 한 동이', clue: '푸른 물동이가 남긴 물방울', beat: '찰랑, 똑',
    arrival: '푸른 머리의 아이가 우물에서 물동이를 살짝 기울였어요. 동이 안에 달이 하나 들어 있었어요.', invite: '여울과 물동이 기울이기',
    reveal: '여울이 동이를 기울이자 물에 비친 달이 가장자리까지 미끄러졌어요.',
    wish: '밤마다 물을 나를 때면 두 손이 꽉 차요. 등을 들지 않고도 돌아갈 문을 찾고 싶어요.',
    home: '여울이 불빛 아래 동이를 내려놓자 우체국 찻주전자에 맑은 물이 찰랑 찼어요.', motion: ['rotate(-23deg)', 'rotate(8deg)'],
  },
  pisces: {
    who: '별물고기 금빛과 쪽빛', title: '두 물고기가 건넌 하늘', clue: '물결 모양 은빛 자국', beat: '포롱, 퐁',
    arrival: '금빛 지느러미와 쪽빛 지느러미가 달빛에 떠올랐어요. 밤하늘을 헤엄치는 물고기들이었어요.', invite: '두 물고기와 헤엄치기',
    reveal: '두 물고기가 꼬리를 맞대고 물결 한 줄을 그리며 공중을 헤엄쳤어요.',
    wish: '구름 속에서 서로 놓쳐도 함께 헤엄쳐 돌아올 빛 하나를 정하고 싶어요.',
    home: '금빛과 쪽빛은 등 주위를 한 바퀴 헤엄쳐 같은 동그라미 안에 나란히 잠들었어요.', motion: ['translate(-14%,-12%) rotate(-10deg)', 'translate(13%,5%) rotate(7deg)'],
  },
} satisfies Record<StorySign[0], Guest>
