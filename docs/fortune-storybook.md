# 별빛 우체국

소울이와 보랏빛 친구, 별자리 손님이 등장하는 월간 그림책입니다. 양력 생일의 별자리를 기본값으로 보여주며, 조회할 때마다 FreeHoroscopeAPI에서 선택한 별자리의 이번 달 원문을 새로 받습니다. 미리보기에서 확정한 원문 하나로 본문 10장과 총평을 엮습니다. 태어난 시간은 두 번째 장의 봉투 묘사에만 쓰고 성별은 선택 항목입니다. [FreeHoroscopeAPI 월간 운세 문서](https://freehoroscopeapi.com/docs)

브라우저는 운세 API에 별자리 이름만 보냅니다. 표지를 눌러 책을 열고, 책장을 손가락으로 밀거나 마우스로 끌어서 넘길 수 있습니다. 이전·다음 버튼과 좌우 방향키도 지원합니다. 기기의 동작 줄이기 설정을 켜면 애니메이션 없이 장이 바뀝니다.

제공 사이트의 월간 Explorer에서 직접 고른 경우 응답 JSON이나 요청 주소를 붙여넣어 해당 별자리를 다시 조회할 수 있습니다. 이전 달 응답과 다른 기간의 응답은 선택할 수 없습니다.

10장을 넘기면 별자리와 월이 적힌 한국어 총평이 나옵니다. 별빛 점수는 원문의 기회 표현이 있는 문장 수와 주의 표현이 있는 문장 수를 기준으로 한 동화책 자체 점수입니다. 각 항목에 중립 1표를 더하고 기회 쪽의 비율을 100점으로 환산해 반올림합니다. 두 종류의 신호가 모두 없는 원문은 50점입니다. 원문과 계산 근거는 책에서 확인할 수 있습니다.

## 열 장의 시놉시스

| 장 | 이야기 |
| --- | --- |
| 1–2장 · 기 | 별빛 우체국의 월간 답장 책에 빈칸이 남아 있다. 손님이 집 그림과 자신의 단서를 봉투에 넣어 두고 간다. |
| 3–5장 · 승 | 소울이는 편지에 담긴 소리를 따라 별자리 손님을 찾는다. 자기 짐작대로 답하려는 첫 시도가 실패하고, 눈이 돌아갈 길마저 덮는다. |
| 6–8장 · 전 | 별자리 손님이 편지에 담지 못한 소원을 들려준다. 셋은 봉투와 챙겨 온 불씨로 한지등을 만들어 돌다리 위에서 시험한다. |
| 9–10장 · 결 | 손님이 스스로 대문의 불빛을 찾아와 처음과 같은 박자로 문을 두드린다. 책의 빈칸은 노란 원 하나로 채워진다. |

이번 달 API 원문에서 두드러진 주제에 따라 4장의 첫 시도, 6장의 선택, 8장의 고비, 10장의 뒷이야기가 함께 바뀝니다. 관계, 휴식, 회고, 우선순위, 창의성, 용기 중 뚜렷한 단서가 없으면 함께 길을 찾는 기본 이야기를 사용합니다. 읽은 원문은 책 아래에서 펼칠 수 있습니다.

## 열두 손님과 월간 운세

선택한 운세의 별자리로 표지 제목과 등장인물을 정합니다. 4장에서는 손님의 고유 동작을 함께 해 보고, 8장에서는 월간 운세의 주제에 따라 부탁 듣기, 잠깐 쉬기, 편지의 단서 찾기, 먼저 밝힐 곳 고르기, 한지 접기, 불빛 옮기기, 역할 나누기 중 하나를 경험합니다. 활동을 건너뛰어도 책을 끝까지 읽을 수 있고, 같은 책에서 이전 장으로 돌아오면 완료한 결과가 남습니다.

양자리부터 차례로 어린 양, 아기 황소, 쌍둥이 전령, 꽃게, 아기 사자, 밀밭지기, 저울지기, 전갈, 숲길 궁수, 산염소, 물동이지기, 별물고기가 나옵니다. 각 손님의 소리, 편지 속 단서, 소원과 마지막 장면은 `src/fortune-guests.ts`에서 관리합니다.

Higgsfield GPT Image 2.6에서 종이 인형 12종을 투명 시트 한 장(작업 `6570e64e-8d6b-46be-8756-5bf2c73f6ffa`), 동물이 없는 무대 6곳을 한 장(작업 `940c7c44-5abd-465f-a23f-2d515855959e`)으로 제작했습니다. 두 장 모두 medium, 2k이며 생성 전 견적은 각각 1.75크레딧이었습니다. 각 칸을 WebP로 분리했고 브라우저는 해당 별자리의 인형 한 종과 필요한 무대를 조합합니다. 매 방문이나 매월 운세 갱신에 이미지 생성 호출이 없습니다.

## 인물과 그림 출처

- 소울이의 얼굴, 양갈래 머리, 크림색 옷은 [SoulReading v0.1의 에셋](https://www.figma.com/design/D0OLYh0aX5Fj9NpaAjHkjV/SoulReading-v0.1?node-id=1006-36692), [앱 온보딩](https://www.figma.com/design/D0OLYh0aX5Fj9NpaAjHkjV/SoulReading-v0.1?node-id=2495-59792), 신년 콘텐츠 원본 `소울이 1.png`를 참고했습니다.
- 보랏빛 단발 인물과 어린 양, 겨울 한옥 분위기는 사용자가 첨부한 한지 그림을 참고했습니다.

## 바탕이 된 한지 그림책의 삽화 제작 기록

표지 1장과 본문 10장을 각각 세로 4:5로 생성했습니다. 아래 세 작품을 힉스필드 생성 기록에서 확인하고, 장면에 해당하는 완성 이미지를 GPT Image 2.6의 이미지 참조로 전달했습니다. 모델 설정은 medium, 1k로 맞췄습니다. 배포용 그림은 `public/fortune-storybook/`에 있습니다.

| 원본 | 힉스필드 작업 ID | 원본 프롬프트에서 이어받은 요소 |
| --- | --- | --- |
| 한옥 마루의 두 인물 | `e889ab32-7365-4a4b-a85d-49a34edae8fe` | 두 사람의 뒷모습, 김이 오르는 찻잔, 감나무와 장독이 보이는 마루 |
| 책장을 넘기는 인물 | `e0124535-fe3f-4257-8f4e-cb198e89a30e` | 분홍색 머리 한 가닥, 둥근 보라색 안경, 파란 한복, 낮은 책상과 실에 매단 종이 눈 |
| 겨울 숲의 양 | `a6399a87-6c32-42f8-84cc-9861d8a9afe3` | 흰 재단 테두리, 둥근 뿔, 종이 소나무, 큰 달과 멀리 보이는 한옥 |

### 공통 생성 프롬프트

One full-bleed portrait picture-book plate. Make a new photograph in the exact same physical stop-motion paper set as the supplied original image(s). Match their hand-cut edges, palette, tiny oval eyes, face proportions, gouache surfaces and softly directional light. Real fibrous textured craft paper and cardboard standing in layers with small cast shadows between them. Figures are flat hand-painted paper cutout puppets with a distinct thick warm white cut border like a sticker. Hair and folds are built from paper shapes. A little foreground depth of field, a quiet upper quarter, generous breathing room. Preserve identities whenever present: young woman with short lilac bob, single wide pink streak, round purple glasses, blue hanbok with pink ribbon; Souli is the small girl with dark-brown double buns and two long corkscrew pigtails, cream cable cardigan over white dress; white woolly sheep has small tan curved ram horns and dark tiny hooves. Only the cast specified for this scene. No letters, text, signatures, frames, panel grids or watermarks.

### 장면별 생성 프롬프트

- **표지** (`1d5dbd4e-cdc3-4033-99d5-de026124ab4a`, 참조 마루)
  Our cover, a new composition of the veranda reference. From behind the young woman at LEFT and Souli at RIGHT sit side by side on the brown cardboard sill, admiring a paper moon and a snowy persimmon tree in the soft blue courtyard. A small round unlettered amber paper lantern suspended from the top right eave, tea steam curling up between the girls. Frame with cropped hanok eaves and two uprights. Peaceful. No sheep in this scene.
- **1장** (`16ca7ba2-78b8-4ac2-be1b-172a596134d1`, 참조 책방)
  First page. The violet-haired woman in the original reference leans toward the open thread-bound book, one hand lifting a single tiny page at her low desk, facing the camera. Tiny teacup at right. The simple paper lattice behind holds white paper snowballs on threads, soft blue sky and distant tiled roof. A closer view of the original room. Only this one woman.
- **2장** (`2b67405a-bb1b-45ea-9434-6206d88c1d60`, 참조 마루·책방)
  Second page. At the sill of the hanok on a snowy afternoon, Souli alone is picking up ONE small folded unmarked cream paper envelope with both hands. Three-quarter view so her two dark chocolate curled pigtails, tied in buns, are clear. Cream cardigan over white dress, rounded cheeks. A sliver of sky above the low courtyard wall and a few orange persimmons. Make the envelope a legible silhouette. No other character.
- **3장** (`5e95bcc4-ae3a-48c2-82b8-3fc97ca9664b`, 참조 마루·양)
  Third page. Low over-the-shoulder shot from behind Souli as she leans out at one side of the veranda. A string of small paired sheep hoofprints, cut as little paired ovals indented in layers of white paper snow, curves away toward a pine. Tiny tuft of wool lies by the very first print. Snow and prints dominate. No sheep in sight.
- **4장** (`a0400d8a-bbc9-4805-8483-81d4f5ea4655`, 참조 양)
  Fourth page. An intimate portrait of the same little ram with curled tan horns from its reference, alone among cut-paper pine trees. It has turned its face toward the viewer beside a low paper stone well. Its white wool is made of overlapping scallops. Warm ochre winter grass and little paper snow, big pale moon on blue sky, faraway house. A quiet near-reprise of the sheep reference.
- **5장** (`a5ac985b-5a38-4464-a76a-4889a173657d`, 참조 마루·책방)
  Fifth page. In profile under the crooked brown paper persimmon tree heavy with little caps of snow and three orange fruits, the blue-hanbok woman points toward a distant hanok doorway. Souli follows her gesture. Show them from the side on a snowy path, one bare branch framing the top. No sheep or lantern yet.
- **6장** (`b26ed22e-7dce-499f-b33a-04cb20da14df`, 참조 마루·양)
  Sixth page. Under the wooden eave, Souli kneels and gently holds out one small mitten; the reference lamb leans forward and touches the mitten with its nose. Show just these two characters in profile, noses and mitten clearly silhouetted. Layered cardboard post, snow beyond, warm side light. No lantern yet.
- **7장** (`27422998-4aaa-4e3f-bea6-e1ed4d0da841`, 참조 책방·마루·양)
  Seventh page. Close view at a broad wooden step, the woman with purple glasses and Souli folding cream paper around a small twig hoop to build one round paper lantern. Little lamb peeks over the step. Emphasize tiny paper hands, one visible fold, and the first amber light glowing through its thin paper. Pale blue snowy yard beyond.
- **8장** (`1e453b79-ef86-4e1c-af91-e81945cc4426`, 참조 마루·책방·양)
  Eighth page. Side-on wide view, Souli, the young woman and the little ram crossing a low curved grey stone footbridge over a frozen paper stream. The woman carries the small round amber hanji lantern low to light the next stone. Snow-edged pines and soft blue dusk. A procession of three distinct cutout profiles. Keep the whole bridge visible.
- **9장** (`2de250d4-c7b5-49d7-923c-5b283f0b434d`, 참조 책방·마루·양)
  Ninth page. At a simple hanok wooden gate, the violet-haired woman is lifting the handle of their little amber round paper lantern onto a modest hook; Souli looks up from her side and the sheep stands at her feet. Lantern lights the snowy threshold. Rich but light slate-blue paper night backdrop, quiet amber gate, no other lamps.
- **10장** (`76727250-9858-45b6-b8d2-4114b764aacb`, 참조 마루·책방·양)
  Tenth page. Returning indoors, Souli lays a fresh blank cream envelope on the window sill. The violet-haired friend sits at the low desk with a steaming teacup. The ram has curled up asleep at their feet. The one small lantern shines outside through the lattice. Calm final scene; warm brown card floor, pale moon and blue beyond.
