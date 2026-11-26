# WaterTouch · 9번째 예제

`npm run dev` 후 `https://localhost:5173/#water-touch`에서 카메라 켜기를 누릅니다. 카메라 권한을 허용하고 양손을 화면 안에 펼치면 엄지·검지·중지·약지·새끼손가락 끝에 물결이 생깁니다. 손끝을 움직이면 지나간 경로가 수면을 밀어내며 카메라 영상이 굴절됩니다. 웹캠은 거울 방향으로 표시합니다.

하단 슬라이더로 강도를 조절하고 원형 화살표로 물결을 초기화합니다. 도움말은 물음표 버튼에 있습니다. 카메라 없이도 마우스나 터치로 수면을 체험할 수 있습니다.

## 손 인식과 복구

- MediaPipe Tasks Vision 1.2.0 HandLandmarker, VIDEO 모드, `numHands: 2`를 사용합니다. 각 손의 21개 관절 중 4·8·12·16·20번을 손끝으로 사용합니다. [공식 문서](https://developers.google.com/edge/mediapipe/solutions/vision/hand_landmarker?tab=Web)
- 인식은 `public/vision/water-hand-worker.js`의 classic worker에서 처리합니다. 이 파일은 개발 서버와 배포 서버 모두에서 변환 없이 제공하므로 TypeScript 변환 과정의 `export {}` 문법 오류가 발생하지 않습니다.
- 실행 번들, WASM과 모델을 모두 `public/vision/`에서 읽습니다. `FilesetResolver.forVisionTasks`의 module 옵션을 false로 지정해 classic WASM 로더를 사용합니다.
- 매번 새 카메라 프레임만 전송하며 한 번에 한 장만 처리합니다. 인식 결과 순서가 바뀌어도 두 손의 위치·방향을 연결하고, 화면에서 잘린 손끝과 오래된 좌표는 제외합니다.
- worker 실행 실패, 프레임 전송 오류 또는 응답 지연 시 카메라 영상을 유지하며 메인 스레드의 MediaPipe로 전환합니다. 일시적인 프레임 오류는 건너뜁니다.
- 모델 로드까지 실패하면 영상과 물결은 계속 유지하며 하단에 손 인식 재연결 버튼을 표시합니다. 이 버튼은 카메라 권한을 다시 요청하지 않고 인식만 재시도합니다.
- 카메라 끄기, 다른 예제 이동, 브라우저 백그라운드 전환 시 인식기와 카메라 트랙을 종료합니다. 시작 중 탭을 바꾼 경우에도 뒤늦게 준비된 카메라를 종료합니다.

카메라는 브라우저의 보안 실행 환경(localhost 또는 HTTPS)이 필요합니다. 다른 기기에서 LAN의 일반 HTTP IP 주소로 접속하면 카메라 API를 사용할 수 없는 브라우저가 있으므로 HTTPS로 접속합니다. 영상과 손 인식 프레임은 브라우저 안에서만 처리합니다.

## 물결

WebGL 2의 두 수면 버퍼에서 파동을 전파합니다. 손끝의 이전 위치와 현재 위치 사이에 물을 누르는 흔적을 넣고, 주변 높이 차이로 카메라 영상을 굴절시킵니다. 여러 손가락의 파동은 서로 간섭하고 가장자리에서 감쇠합니다. half-float 렌더 타깃을 우선 사용하며 해당 확장을 사용할 수 없으면 RGBA8의 16비트 높이 인코딩으로 전환합니다. 모바일의 수면 계산 해상도와 화면 픽셀 비율은 제한합니다.

## 검증

- `npm run test:water`: 좌표·미러링·화면 크롭·10개 손끝·손 순서 변화·손이 사라졌다 돌아올 때의 연결 검사
- `npm run test:water:browser`: 실제 MediaPipe 모델에 공식 양손 사진을 넣은 카메라 스트림으로 10개 손끝, 이동 추적, 영상 유지, worker 실패 복구, 모델 실패 후 재연결, 시작 중 퇴장과 GPU 파동 전파를 검사
- 브라우저 검사는 실행 중인 개발 서버를 기본으로 사용합니다. `WATER_QA_URL`로 다른 서버 주소를 지정하고 `WATER_QA_BROWSER`로 Chrome 실행 파일을 지정할 수 있습니다.
- 검증 사진·결과·화면은 `자료/WaterTouch/검증/`에 저장됩니다. 실제 사람의 웹캠을 자동으로 켜지 않습니다.

주요 파일: `src/water-touch.ts`(화면·카메라), `src/water-hand-detector.ts`(인식기 수명 및 복구), `public/vision/water-hand-worker.js`(손 인식 작업), `src/water-touch-tracking.ts`(손끝 추적), `src/water-touch-renderer.ts`(수면 계산·영상 굴절), `src/water-touch.css`(화면 스타일).
