import { CHARACTER_HOLD_MS } from './characters'

type Step = { title: string; description: string; icon: string }
const icons = {
  tap: '<rect x="22" y="9" width="20" height="35" rx="10"/><path d="M32 10v12m-14 5-6-2m34 2 6-2M19 14l-5-5m31 5 5-5M24 52h16"/>',
  hold: '<circle cx="32" cy="32" r="23" stroke-dasharray="3 5"/><circle cx="32" cy="32" r="12"/><path d="M32 26v7l4 3"/>',
  drag: '<path d="M12 47c0-27 40-8 40-31m-6 4 6-5 4 6"/><circle cx="12" cy="47" r="5"/><path d="m9 12 3-6 3 6 6 3-6 3-3 6-3-6-6-3 6-3Z"/>',
  sound: '<path d="m29 15-12 10H9v14h8l12 10V15Z"/><path d="M39 23a14 14 0 0 1 0 18m7-24a23 23 0 0 1 0 30"/>',
  refill: '<path d="M13 22a22 22 0 1 1-1 20M7 12v13h13"/><path d="M32 24v16m-8-8h16"/>',
  eye: '<path d="M7 32s10-17 25-17 25 17 25 17-10 17-25 17S7 32 7 32Z"/><circle cx="32" cy="32" r="8"/>',
  smile: '<circle cx="32" cy="32" r="24"/><path d="M20 36q12 17 24 0M21 25h.1M43 25h.1"/>',
  lens: '<circle cx="29" cy="28" r="20"/><path d="m43 43 12 12M20 28h18m-9-9v18"/>',
  tilt: '<rect x="21" y="8" width="23" height="47" rx="6"/><path d="M29 48h7M7 25l5-7 5 7m30 15 5 7 5-7"/>',
  pinch: '<path d="M20 54V35l-6-7q-4-6 2-8l12 10V12q0-7 7-5v26l10-8q6-4 9 2l-8 20-8 7Z"/><path d="m7 10 3-5m35 4 4-4M5 39H1"/>',
  card: '<rect x="15" y="8" width="34" height="48" rx="5"/><path d="m32 19 4 9 9 4-9 4-4 9-4-9-9-4 9-4 4-9Z"/>',
}
const svg = (name: keyof typeof icons) => `<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]}</svg>`
const tutorials: Record<string, { name: string; steps: Step[]; dock: string }> = {
  'forest-planet': { name: '동물의 숲', dock: '.fp-help', steps: [
    { title: '작은 행성 둘러보기', description: '빈 공간을 드래그해 회전하고 두 손가락이나 확대 버튼으로 가까이 보세요. 1인칭 산책에서는 방향키나 화면 버튼으로 다리를 건너고, 돌계단을 따라 상류까지 걸어 올라갈 수 있어요.', icon: svg('drag') },
    { title: '주민과 이야기하기', description: '주민을 누르면 카메라가 얼굴을 따라가고, 배경을 누르면 행성 전체로 돌아갑니다. 대화하기에서 세 번 답하거나 옷과 선물을 골라 보세요. 주민 회의를 누르면 모두 공터에 모여요.', icon: svg('smile') },
    { title: '새 이웃 맞이하기', description: '입주 신청에서 육지·바다 주민을 골라요. 바다 주민은 버블을 쓰면 육지로 나올 수 있어요. 빈 땅에 판 구덩이에 주민을 놓으면 떠나요.', icon: svg('lens') },
  ] },
  'pixel-studio': { name: '픽셀 스튜디오', dock: '.ps-help', steps: [
    { title: '찍어서 소품 만들기', description: '카메라나 사진에서 사물을 누르세요. 배경이 같이 잡히면 배경 비교를 선택하고, 같은 위치에서 배경만 한 번, 소품을 놓고 한 번 찍으세요. 사진에서는 윤곽을 직접 따라 그려 잘라낼 수 있어요.', icon: svg('lens') },
    { title: '동물 친구와 공간 꾸미기', description: '모바일에서 캐릭터나 소품을 누르면 그 개체의 도구가 열려요. 아래 아이콘으로 공간을 바꾸거나 소품함을 여세요. 작은 방의 책상과 선반에도 소품을 놓을 수 있어요.', icon: svg('smile') },
    { title: '픽셀 사진관에서 촬영하기', description: '카메라 메뉴에서 픽셀 사진관을 열고, 캐릭터 위치와 필터를 고르세요. 손인사나 타이머를 켤 수 있어요. 카메라 AR에서 꾸민 장면도 사진으로 저장할 수 있어요.', icon: svg('lens') },
  ] },

  voyage: { name: '픽셀 항해', dock: '.voyage-help', steps: [
    { title: '키를 돌려 항해하세요', description: '1인칭에서 엄지와 검지를 맞대거나 주먹을 쥐고, 두 손은 키를 잡듯 기울이고 한 손은 좌우로 움직이세요. 화면의 키를 드래그하거나 방향키와 WASD로도 항해할 수 있어요. V로 시점을 바꿀 수 있어요.', icon: svg('drag') },
    { title: '섬 일곱 곳에 도착하세요', description: '지도에서 섬의 방향과 거리를 확인하세요. 1인칭에서는 섬에 닿으면 자동으로 정박하고 첫 방문 도장이 찍혀요. 카메라에 한 손바닥을 펴 보이면 돛을 올려 다시 출항해요. 3인칭에서는 섬에 가까워지면 정박해요.', icon: svg('card') },
    { title: '해적이 되어 사진을 찍으세요', description: '도장을 모두 모으면 해적 사진관이 열려요. 카메라 앞에서 모자와 안대를 쓰고, 주먹을 쥔 한 손을 얼굴 옆에 들면 후크가 나타나요. 찍은 사진은 PNG로 저장할 수 있어요.', icon: svg('lens') },
  ] },
  'paper-punch': { name: '페이퍼 펀치', dock: '.paper-help', steps: [
    { title: '두 장에 담기는 움직임', description: '카메라 앞에서 움직여 보세요. 한 장에서 뚫린 자리가 다른 장에는 종이 조각으로 나타나요. PC는 좌우, 모바일은 위아래로 보입니다. 옆에 선 친구도 함께 들어와요.', icon: svg('card') },
    { title: '모양 펀칭 고르기', description: '아래의 주변 버튼을 누르면 겹침으로 바뀌어요. 주변은 실루엣 둘레에 한 모양씩 찍고, 겹침은 윤곽을 가로질러 사진과 종이를 뒤바꿔요. 내 모양에서 직접 그린 펀칭을 적용할 수 있어요.', icon: svg('card') },
    { title: '종이 바꾸고 촬영하기', description: '왼쪽 종이 아이콘으로 무늬를 바꾸고 가운데 흰 셔터로 찍어요. 왼쪽 위 타이머를 누르면 4초 뒤에 찍고, 다시 누르면 취소해요. 오른쪽 화살표로 카메라를 전환하고 ×로 닫아요. 미리보기 사진은 드래그하거나 방향키로 움직일 수 있어요.', icon: svg('refill') },
  ] },
  minecraft: { name: 'MineCraft', dock: '.mine-controls', steps: [
    { title: '대상을 겨냥하고 도구 사용', description: '화면을 클릭하거나 터치하면 그 지점을 겨냥합니다. 화면에 초점을 두고 스페이스를 누르면 중앙 조준점으로 사용할 수 있어요. 검이나 화살이 인물에 명중하면 실루엣이 붉게 번쩍이고 하트가 줄어요.', icon: svg('eye') },
    { title: '곡괭이와 활', description: '곡괭이로 같은 목표를 세 번 두드리면 픽셀 조각이 흩어지고 그 자리가 배경으로 채워져요. 채집함에서 조각을 꺼내 배치할 수 있고, 장면 복원으로 원래 영상을 볼 수 있어요. 활은 눌러 당기고 손을 떼 발사합니다.', icon: svg('drag') },
    { title: '쿠키로 체력 회복', description: '쿠키를 고른 채 입을 벌리면 쿠키가 입으로 이동해 세 입에 사라지고 부스러기가 남아요. 먹기 버튼으로도 먹을 수 있습니다. 숫자 1~4로 도구를 바꿀 수 있어요.', icon: svg('smile') },
  ] },
  'rubber-face': { name: '고무 인간', dock: '.rubber-controls', steps: [
    { title: '얼굴을 집어서 당겨요', description: '카메라를 켜고 얼굴 위에서 엄지와 검지를 맞댄 채 움직여보세요. 양손으로 서로 다른 부분을 동시에 집고 늘릴 수 있어요.', icon: svg('pinch') },
    { title: '손을 놓으면 다시 돌아와요', description: '엄지와 검지를 벌리면 얼굴이 통통 튀며 돌아와요. 마우스나 터치로 드래그해도 돼요. 키보드는 방향키로 움직이고 스페이스로 잡거나 놓을 수 있어요.', icon: svg('drag') },
  ] },
  clover: { name: '네잎클로버 찾기', dock: '.clover-controls', steps: [
    { title: '풀숲 속 네 잎의 행운', description: '세잎클로버 사이에 네잎클로버가 딱 4개 숨어 있어요. 색이나 크기는 같으니 잎을 천천히 세어보세요. 네 개를 모두 찾으면 오늘의 행운이 찾아옵니다.', icon: svg('eye') },
    { title: '검지로 찾고, 집어서 뽑아요', description: '손으로 찾기를 누르고 카메라 권한을 허용하세요. 검지를 펴서 커서를 움직이고, 원하는 클로버 위에서 엄지와 검지를 모으면 뽑혀요. 손가락을 다시 벌린 뒤 다음 클로버를 뽑으세요. 카메라 영상은 작은 구석 미리보기로 보이며 기기 안에서만 처리됩니다.', icon: svg('pinch') },
    { title: '하트 세 개, 초시계 하나', description: '세잎클로버를 잘못 뽑으면 하트가 하나 줄어요. 세 번 틀리면 끝납니다. 빈 공간을 집는 것은 실수로 세지 않아요. 초시계는 플레이 시간만 기록하고, 잠시 멈추거나 사용 방법을 보는 동안에는 멈춥니다.', icon: svg('hold') },
    { title: '다른 방법으로도 찾아보세요', description: '마우스로 클릭하거나 손가락으로 탭해도 뽑을 수 있어요. 풀밭에 초점을 두고 방향키로 선택한 뒤 엔터나 스페이스로 뽑을 수도 있습니다. 원형 화살표는 새로운 풀밭, 오른쪽 위 홈 버튼은 예제 목록으로 이동해요.', icon: svg('tap') },
  ] },
  akashic: { name: '코드 포레스트', dock: '.akashic-controls', steps: [
    { title: '손끝으로 코드를 만들어요', description: '카메라를 켜고 양손이 보이도록 들어주세요. 피아노나 키보드를 치듯 손가락을 굽혔다 펴면 입력됩니다. 손 전체를 흔들거나 가만히 들고 있는 시간은 세지 않아요.', icon: svg('tap') },
    { title: '검정 후드와 가상 키보드', description: '검정 후드가 얼굴 위치를 따라 움직이고 손 아래에 키보드가 나타나요. 손가락을 움직이면 키가 반응하고 왼쪽 코드도 입력됩니다. 영상은 이 기기 안에서만 처리합니다.', icon: svg('eye') },
    { title: '3초에 시작, 10초에 완성', description: '실제로 입력한 시간을 누적합니다. 3초부터 가지가 자라고, 계속 타이핑하면 띠·전구·장식·별·선물이 차례로 완성됩니다. 10초에 완성된 트리가 회전해요. 멈추거나 손이 잠시 사라져도 진행 상태는 유지됩니다.', icon: svg('refill') },
    { title: '키보드로도 만들 수 있어요', description: '실제 키보드에서 여러 글자를 번갈아 입력하거나, 아래 키보드 아이콘을 눌러 화면의 키를 반복해서 두드려보세요. 키를 한 번 누른 채 기다리는 것으로는 진행되지 않습니다. 원형 화살표로 처음부터 시작할 수 있어요.', icon: svg('card') },
  ] },
  scarf: { name: '목도리 뜨기', dock: '.scarf-controls', steps: [
    { title: '두 손으로 만드는 온기', description: '한 손을 가볍게 오므려 아무 방향으로 조금만 움직여도 떠져요. 자동 뜨기를 누르면 편하게 연속으로 뜨고, 다시 누르면 멈춰요. 단 쌓기에서 길이 늘리기 또는 두께 쌓기를 고르고 실 굵기도 선택하세요.', icon: svg('drag') },
    { title: '검지로 고르는 오늘의 실', description: '오른쪽 실타래에 검지 커서를 0.7초 동안 올려주세요. 커서는 카메라 배율과 관계없이 화면 전체를 움직입니다. 카메라 축소 슬라이더로 영상 크기를 조절할 수 있어요. 클릭과 터치도 가능해요. 여러 실 함께를 켜면 선택한 색을 함께 엮어요. 색을 바꾸면 다음 단부터 적용돼요.', icon: svg('tap') },
    { title: '필요한 도구만 펼쳐요', description: '아래 카테고리를 누르면 도구가 하나씩 열려요. 실 색상에서 실을, 코·바늘에서 뜨개 조직을 고르고 무늬·술에서 캐릭터와 장식을 더하세요. 오른쪽 위 프리뷰의 ＋·−로 창 크기를 바꾸거나 접어둘 수 있어요.', icon: svg('card') },
    { title: '내가 만든 목도리 입기', description: '원하는 길이에서 왼쪽 중앙의 뜨개질 끝내기를 눌러요. 뜬 길이만큼만 목 앞쪽에 둘러져요. 두께 단이 많을수록 도톰해지고, 짧게 뜨면 짧은 앞부분만 보여요. 얼굴을 보여주면 목 위치를 따라 움직여요. 크기·높이를 조절하거나 화면에서 직접 드래그해 맞출 수도 있어요. 표시 길이는 가상 길이예요.', icon: svg('smile') },
    { title: '버튼으로도 한 단씩', description: '카메라 없이 한 단 뜨기로 만들고, 나중에 카메라를 켜서 입어보세요. 이어서 뜨기로 길이를 늘릴 수 있어요. 카메라는 localhost 또는 HTTPS에서 사용하며 영상은 이 기기 안에서만 처리돼요.', icon: svg('refill') },
  ] },
  snow: { name: 'Snow', dock: '.snow-controls', steps: [
    { title: '구름을 톡, 겨울을 불러요', description: '카메라를 켜고 검지만 펴서 떠다니는 구름을 찔러보세요. 구름마다 눈이 내려요. 마우스 클릭이나 터치로도 구름을 누를 수 있어요.', icon: svg('tap') },
    { title: '어깨 위로 소복소복', description: '몸이 화면에 보이도록 한 발 물러서보세요. 눈이 머리와 어깨에 쌓이고, 몸을 움직이면 떨어져요. 경사진 곳에서는 미끄러지고 화면 아래에도 눈이 쌓여요.', icon: svg('eye') },
    { title: '주먹으로 데굴데굴', description: '바닥에 눈이 쌓이면 주먹을 쥐고 좌우로 움직여 눈덩이를 뭉쳐요. 손바닥을 쫙 펴면 새 눈덩이를 시작해요. 두 눈덩이가 만나면 눈사람으로 변해요. 하단 눈 굴리기 버튼으로도 할 수 있어요.', icon: svg('drag') },
    { title: '눈사람을 콕, 콕, 콕', description: '검지로 눈사람을 찔러보세요. 처음 두 번은 버틸 수도, 부서질 수도 있어요. 손을 뗐다가 세 번째로 찌르면 반드시 눈으로 부서져요.', icon: svg('pinch') },
    { title: '숨결 위에 그리는 그림', description: '눈이 내릴 때 입을 벌리면 입 주변 카메라에 성에가 번져요. 검지로 성에를 닦아 그림을 그려보세요. 성에는 서서히 사라져요. 입김 버튼과 마우스·터치로도 체험할 수 있어요.', icon: svg('lens') },
    { title: '잠깐 쉬어도 괜찮아요', description: '원형 화살표는 눈과 성에를 처음으로 되돌려요. 다른 탭으로 가면 카메라와 인식이 꺼져요. 카메라 영상은 이 기기 안에서만 처리하며, localhost 또는 HTTPS에서 사용할 수 있어요.', icon: svg('refill') },
  ] },
  'water-touch': { name: 'WaterTouch', dock: '.water-controls', steps: [
    { title: '카메라 너머의 수면', description: '카메라 켜기를 누르고 권한을 허용해주세요. 내 영상이 화면을 가득 채우는 수면이 돼요. 영상은 기기 안에서만 처리해요. 카메라는 localhost 또는 HTTPS에서 켤 수 있어요.', icon: svg('eye') },
    { title: '열 손가락으로, 살며시', description: '양손을 펼쳐 카메라 안에 보여주세요. 엄지부터 새끼손가락까지 열 손끝을 따라 물결이 생겨요. 손끝을 움직이면 물살이 갈라지고, 파동이 퍼지면서 영상이 굴절돼요.', icon: svg('drag') },
    { title: '내게 맞는 물결', description: '물방울 옆 슬라이더로 강도를 조절해요. 원형 화살표로 수면을 고요하게 만들 수 있어요. 마우스나 터치로도 체험해보세요. 다른 탭으로 이동하면 카메라와 손 인식이 꺼져요.', icon: svg('refill') },
  ] },
  'tarot-room': { name: '타로상담소', dock: '.salon-controls', steps: [
    { title: '같은 달빛 아래 만나요', description: '닉네임을 입력하면 새로운 옷의 캐릭터로 입장해요. 초대 버튼으로 주소를 복사하고, 같은 와이파이의 친구에게 알려주세요. 서로의 캐릭터가 실시간으로 보여요.', icon: svg('smile') },
    { title: '작은 집 안을 산책해요', description: '방향키나 터치 조이스틱으로 걸어요. 빛나는 자리에서 스페이스 또는 아래 행동 버튼을 누르세요. 눈 모양 버튼을 누르면 바라보는 방향으로 카메라도 천천히 따라가요. 드래그로 둘러볼 수도 있고, 다시 움직이면 내 뒤로 부드럽게 돌아와요.', icon: svg('drag') },
    { title: '나에게 온 작은 메시지', description: '수정구슬을 둘러싼 도넛 모양의 빛 안에서는 어느 방향에서든 오늘의 치이카와 친구를 만나요. 타로 선생님 앞 의자에 앉고 스페이스를 한 번 더 누르면 64장 중 한 장과 짧은 풀이를 만나요.', icon: svg('card') },
    { title: '선생님과 고요한 시간', description: '명상 선생님 앞 양탄자에는 여덟 자리가 있어요. 빈 방석에 앉아 선생님을 바라보며 아빠다리로 숨을 골라요. 원이 커질 때 들이마시고, 작아질 때 내쉬어요.', icon: svg('hold') },
    { title: '나의 별자리 그리기', description: '별자리 자리에 앉으면 그리기 창이 열려요. 12개 도안 중 내 별자리를 골라 빛나는 별을 순서대로 누르거나 드래그해 이어보세요. 혼자서도 그릴 수 있고, 완성한 별자리는 닉네임 위에 1분 동안 떠올라 친구들에게 보여요.', icon: svg('refill') },
    { title: '쉬고 싶을 때는 편하게', description: '방향키로 움직이거나 일어나기 버튼을 눌러 자리를 비울 수 있어요. 다른 예제로 이동하거나 나가기 버튼을 누르면 퇴장해요. 다시 입장할 때 이름과 옷이 새로 시작돼요.', icon: svg('tap') },
  ] },
  'claw-machine': { name: '인형뽑기', dock: '.claw-controls', steps: [
    { title: '어떤 친구를 데려갈까요?', description: '방향키 또는 하단 화살표를 누르고 집게를 움직여요. ↑는 뒤로, ↓는 앞으로 이동해요. 바닥의 분홍 원을 인형에 맞춰보세요.', icon: svg('drag') },
    { title: '위치를 맞췄다면, 꼬옥', description: '스페이스 키나 ‘뽑기’를 누르면 집게가 내려가요. 그다음부터는 집게가 제자리로 돌아올 때까지 자동으로 움직여요.', icon: svg('pinch') },
    { title: '행운이 따라줄까요?', description: '가운데를 잘 맞출수록 안정적으로 잡혀요. 살짝 걸린 인형은 올라가다가 미끄러질 수도 있어요. 잡은 인형은 출구로 데려다줘요.', icon: svg('smile') },
    { title: '친구를 모아보세요', description: '치이카와, 우사기, 하치와레가 각각 세 마리씩 있어요. 층 모양 버튼은 위에서 보는 시점, 원형 화살표는 인형과 획득 수를 처음으로 되돌려요.', icon: svg('refill') },
  ] },
  fireworks: { name: '불꽃놀이', dock: '.controls', steps: [
    { title: '하늘을 가볍게 톡', description: '클릭하거나 터치하면 그 자리에 랜덤한 색과 모양의 불꽃이 피어나요. 스페이스 키로도 즐길 수 있어요.', icon: svg('tap') },
    { title: '꾹 눌러, 더 크게', description: `오래 누를수록 큰 폭죽이 터져요. ${CHARACTER_HOLD_MS / 1000}초 이상 누르면 40% 확률로 캐릭터 불꽃도 나타나요.`, icon: svg('hold') },
    { title: '손끝으로 그리는 불꽃', description: '누른 채 드래그하고 놓아보세요. 그린 길을 따라 폭죽이 이어져요. 아래 버튼에서 소리와 자동 재생도 켤 수 있어요.', icon: svg('drag') },
    { title: '내가 만드는 불꽃 공연', description: '하단 ‘그리기 모드’에서 불꽃과 크기를 골라 경로를 그려요. 캐릭터는 원하는 곳에 톡 배치해요. ‘플레이’로 순서대로 재생하고 ‘멈춤’으로 쉬거나 수정할 수 있어요.', icon: svg('lens') },
    { title: '알록달록, 원하는 것만 남기기', description: '선으로 그린 경로는 지점마다 다양한 색으로 터져요. 멈춘 상태에서 화면의 번호나 도구창의 번호를 누르면 그 항목만 지워져요. 다른 항목과 순서는 그대로 남아요.', icon: svg('card') },
  ] },
  'bubble-wrap': { name: '하트 뽁뽁이', dock: '.bubble-actions', steps: [
    { title: '하트를 톡, 뽁!', description: '클릭하거나 터치해 공기를 터뜨려보세요. 터지는 주름과 모양은 매번 조금씩 달라요.', icon: svg('tap') },
    { title: '쓱 밀면 연속으로', description: '누른 채 드래그하면 지나간 하트들이 연달아 터져요. 켜진 소리 버튼으로 세 가지 랜덤 팝 사운드를 즐겨보세요.', icon: svg('sound') },
    { title: '다시 빵빵해지는 마법', description: '잠시 기다리면 터진 하트가 천천히 부풀어요. 기다리기 싫다면 ‘다시 빵빵하게’를 눌러 한 번에 되돌려요.', icon: svg('refill') },
  ] },
  'character-orb': { name: '캐릭터 구', dock: '.orb-controls', steps: [
    { title: '눈이 마주치는 순간', description: '마우스나 손가락을 움직여보세요. 캐릭터의 눈과 얼굴이 자연스럽게 손끝을 따라와요.', icon: svg('eye') },
    { title: '웃어줄래?', description: '구를 클릭하거나 ‘웃어줘’를 눌러보세요. 바라보던 곳을 향해 방긋 웃어요. 구에 초점을 두고 스페이스 키를 눌러도 좋아요.', icon: svg('smile') },
    { title: '조금 더 가까이', description: '슬라이더로 배율을 조절해요. ‘볼록 MAX’를 켜면 손끝 가까운 눈이나 입이 더 크게 볼록해져요. 원형 화살표는 초기화예요.', icon: svg('lens') },
    { title: '휴대폰으로 기울여보기', description: '모바일에서는 ‘기울기로 조작’을 켜고 권한을 허용해보세요. 기울이는 방향으로 시선과 렌즈가 움직여요. ‘정면’으로 기준 자세를 맞출 수 있어요.', icon: svg('tilt') },
  ] },
  tarot: { name: '손끝 타로', dock: '.tarot-toolbar', steps: [
    { title: '손바닥으로 가볍게 섞기', description: '전체 64장 중 11장만 펼쳐져요. 카메라를 켜고 손바닥을 좌우로 쓸면 새로운 카드들이 섞여요. 영상은 기기 안에서만 처리돼요.', icon: svg('drag') },
    { title: '검지로 마음에 드는 카드 선택', description: '카드가 펼쳐지면 검지만 펴고 좌우로 움직여보세요. 올라온 카드가 선택된 카드예요. 검지만 들고 있을 때는 뽑히거나 다시 섞이지 않아요.', icon: svg('eye') },
    { title: '선택한 한 장을 집어 뽑기', description: '엄지와 검지를 모으면 선택해둔 카드가 머리 위에서 펼쳐져요. 카메라 없이 카드를 누르거나 ‘한 장 뽑기’를 눌러도 돼요. 드래그는 카드 이동이에요.', icon: svg('pinch') },
  ] },
  'typing-dog': { name: '타이핑 강아지', dock: '.typing-toolbar', steps: [
    { title: '오늘은 어떤 타이핑?', description: '하단에서 혼합 단어, 영문 단어, 한글 단어, 한글 문장, 자유 모드를 골라요. 모드를 바꾸면 새로 시작해요.', icon: svg('card') },
    { title: '단어를 완성하면 툭!', description: '중앙의 영문 또는 한글 단어를 직접 입력해요. 마지막 글자가 완성되는 즉시 떨어지고 다음 단어가 나와요. 엔터는 필요 없어요. 모바일에서는 ‘키보드 열기’를 눌러주세요.', icon: svg('tap') },
    { title: '문장도, 내 마음대로도', description: '한글 문장은 띄어쓰기와 문장 부호까지 완성하면 단어들이 떨어져요. 자유 모드는 정답 없이 한글·영문·숫자·기호를 마음대로 입력해요. 조합 중인 한글도 함께 바뀌며 떨어지고, 게임 종료 없이 계속 즐길 수 있어요.', icon: svg('drag') },
    { title: '한 글자씩, 한 자모씩', description: '입력한 알파벳은 색이 달라져요. 한글은 단어 아래 자음·모음도 하나씩 색이 바뀌어요. 틀린 곳은 백스페이스로 고치면 돼요. 단어를 빠르게 완성할수록 강아지가 피하기 어려워져요.', icon: svg('eye') },
    { title: '콩! 다시 한 번', description: '단어나 문장 연습 중 떨어지는 단어에 닿으면 게임이 끝나요. ‘다시 시작’을 누르면 같은 모드로 다시 해요. 자유 모드는 계속 이어져요. 다른 탭이나 사용 방법을 보는 동안은 잠시 멈춰요.', icon: svg('refill') },
  ] },
}

/** Presentation only: existing controls keep their nodes and event handlers. */
export function createExperienceUI(app: HTMLElement) {
  const launcher = document.createElement('button')
  launcher.className = 'tutorial-launch'
  launcher.type = 'button'
  launcher.setAttribute('aria-label', '사용 방법')
  launcher.setAttribute('aria-haspopup', 'dialog')
  launcher.setAttribute('aria-controls', 'experience-tutorial')
  launcher.innerHTML = '<span aria-hidden="true">?</span><span class="tutorial-launch-label">사용 방법</span>'
  const dialog = document.createElement('dialog')
  dialog.id = 'experience-tutorial'
  dialog.className = 'experience-tutorial'
  dialog.setAttribute('aria-labelledby', 'tutorial-step-title')
  dialog.setAttribute('aria-describedby', 'tutorial-step-description')
  dialog.innerHTML = `
    <div class="tutorial-top"><span class="tutorial-name"></span><button class="tutorial-close" type="button" aria-label="사용 방법 닫기"><svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="m6 6 8 8M14 6l-8 8" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg></button></div>
    <div class="tutorial-art"></div><span class="tutorial-step-count"></span>
    <h2 id="tutorial-step-title"></h2><p id="tutorial-step-description" aria-live="polite"></p>
    <div class="tutorial-bottom"><button class="tutorial-previous" type="button" aria-label="이전 단계">←</button><div class="tutorial-progress" aria-hidden="true"></div><button class="tutorial-next" type="button"></button></div>`
  app.append(dialog)
  let example = 'fireworks'
  let index = 0
  const $ = <T extends HTMLElement>(selector: string) => dialog.querySelector<T>(selector)!
  function render() {
    const tutorial = tutorials[example]!
    const step = tutorial.steps[index]!
    $('.tutorial-name').textContent = `${tutorial.name} · 사용 방법`
    $('.tutorial-art').innerHTML = step.icon
    $('.tutorial-step-count').textContent = `${String(index + 1).padStart(2, '0')} / ${String(tutorial.steps.length).padStart(2, '0')}`
    $('#tutorial-step-title').textContent = step.title
    $('#tutorial-step-description').textContent = step.description
    $<HTMLButtonElement>('.tutorial-previous').disabled = index === 0
    $('.tutorial-next').textContent = index === tutorial.steps.length - 1 ? '시작하기 ↗' : '다음 →'
    $('.tutorial-progress').innerHTML = tutorial.steps.map((_, i) => `<span class="${i === index ? 'current' : ''}"></span>`).join('')
  }
  launcher.addEventListener('click', () => { index = 0; render(); dialog.showModal() })
  $('.tutorial-close').addEventListener('click', () => dialog.close())
  $('.tutorial-previous').addEventListener('click', () => { if (index > 0) { index--; render() } })
  $('.tutorial-next').addEventListener('click', () => {
    if (index < tutorials[example]!.steps.length - 1) { index++; render() } else dialog.close()
  })
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return
    const rect = dialog.getBoundingClientRect()
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) dialog.close()
  })
  const prepared = new WeakSet<HTMLElement>()
  function prepare(root: HTMLElement) {
    if (prepared.has(root)) return
    prepared.add(root)
    // Hide routine instructions, but retain permission, loading and sensor feedback.
    for (const selector of ['.tarot-stage-note', '.orb-mode-hint']) {
      const status = root.querySelector<HTMLElement>(selector)
      if (!status) continue
      const update = () => status.classList.toggle('is-feedback', /권한|HTTPS|못했|실패|중단|처음에는|센서|지원하지|정면이에요/.test(status.textContent ?? ''))
      new MutationObserver(update).observe(status, { childList: true, characterData: true, subtree: true })
      update()
    }
  }
  return {
    clear() {
      if (dialog.open) dialog.close()
      launcher.remove()
    },
    select(next: string, root: HTMLElement) {
      example = next
      prepare(root)
      const dock = root.querySelector<HTMLElement>(tutorials[next]!.dock)!
      dock.classList.add('experience-dock')
      dock.prepend(launcher)
    },
  }
}
