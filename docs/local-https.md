# 로컬 네트워크 HTTPS 개발

## 실행과 공유

이 프로젝트 폴더의 터미널에서 실행합니다.

```sh
npm run https:trust  # 최초 한 번: 이 PC에 CA 신뢰 등록, 관리자 비밀번호가 필요할 수 있음
npm run dev
```

현재 PC의 IPv4 주소는 `172.30.1.67`입니다. 기본 포트가 비어 있으면 다음 주소가 표시됩니다.

```text
Local:   https://localhost:5173/
Network: https://172.30.1.67:5173/
```

같은 Wi-Fi/LAN에 연결된 PC에는 **Network 주소**를 공유합니다. 5173 포트가 사용 중이면 기존 Vite 동작대로 다음 빈 포트를 사용하므로 실제 터미널에 표시된 주소를 사용하세요. 타로상담소의 공유 주소도 HTTPS를 따르며, 기존 WebSocket 코드는 자동으로 WSS를 사용합니다.

이번 설정 과정에서는 개발 서버를 실행하지 않았습니다. 현재 Mac의 시스템 신뢰 등록은 관리자 비밀번호가 필요하므로 위 명령으로 직접 완료해야 합니다.

## 다른 PC의 인증서 경고 해결

서버 PC의 **`.certs/ca/rootCA.pem` 파일만** 접속할 PC로 복사하고, 신뢰할 수 있는 루트 인증 기관에 설치합니다. 필요하면 복사본의 확장자를 `.crt`로 변경해 가져올 수 있습니다.

- Windows: 인증서 가져오기에서 현재 사용자의 **신뢰할 수 있는 루트 인증 기관** 저장소를 선택합니다.
- macOS: 키체인 접근의 로그인 또는 시스템 키체인으로 가져온 뒤 해당 인증서의 신뢰 설정을 **항상 신뢰**로 지정합니다.
- Firefox: 경고가 남으면 설정의 인증서 관리 → 인증 기관에서 같은 루트 인증서를 가져오고 웹사이트 식별 용도로 신뢰합니다.
- 접속할 PC에도 mkcert가 있으면, 복사한 `rootCA.pem`이 있는 폴더를 `CAROOT`로 지정한 뒤 `mkcert -install`을 실행할 수 있습니다. 새 CA를 별도로 생성하면 서버의 인증서를 신뢰할 수 없습니다.

브라우저를 완전히 종료했다가 다시 열고 HTTPS 주소에 접속합니다. `dev-key.pem`과 `rootCA-key.pem`은 비밀키이므로 공유하지 않습니다. [mkcert 공식 안내](https://github.com/FiloSottile/mkcert#installing-the-ca-on-other-systems)

## 카메라 또는 접속이 차단될 때

1. 경고를 건너뛰는 대신 위 루트 인증서를 신뢰 등록하여 주소창의 인증서 오류를 해결합니다. 카메라는 보안 컨텍스트와 사용자 권한이 필요합니다.
2. 해당 HTTPS 사이트의 브라우저 권한에서 **카메라 허용**을 선택합니다. 운영체제의 개인정보 보호 설정에서도 사용하는 브라우저의 카메라 접근을 허용합니다. 이전 HTTP 주소와 HTTPS 주소의 사이트 권한은 별개입니다.
3. 카메라를 점유한 다른 앱을 닫고 페이지를 새로고침한 뒤 카메라 시작 버튼을 누릅니다.
4. 페이지 자체가 열리지 않으면 같은 네트워크인지, 서버 PC 방화벽이 Node의 수신 연결/실제 포트를 허용하는지, 게스트 Wi-Fi의 기기 간 통신 차단이 켜져 있는지 확인합니다.

[카메라 API의 보안·권한 조건](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia#privacy_and_security)

## 인증서 재생성과 파일 위치

IP 변경 또는 인증서 만료 시 개발 서버를 종료하고 다음 명령을 실행한 후 다시 `npm run dev`를 실행합니다.

```sh
npm run https:setup
```

인증서에는 `localhost`, `127.0.0.1`, `::1`과 생성 시점의 외부 IPv4 주소가 포함됩니다. `.certs/ca/`를 유지한 채 서버 인증서만 재발급하면 다른 PC에 루트 인증서를 다시 설치할 필요가 없습니다. CA를 삭제하거나 교체한 경우에는 다시 설치해야 합니다.

| 경로 | 용도 |
| --- | --- |
| `.certs/dev-cert.pem` | Vite 개발용 서버 인증서 |
| `.certs/dev-key.pem` | 서버 비밀키, 공유 금지 |
| `.certs/ca/rootCA.pem` | 접속할 PC에 설치하는 공개 루트 인증서 |
| `.certs/ca/rootCA-key.pem` | CA 비밀키, 공유 금지 |
| `scripts/.tools/mkcert` | 이 Mac용 mkcert 실행 파일 |

인증서와 비밀키는 `public/` 또는 `dist/`에 들어가지 않으며 `.gitignore`로 제외됩니다. Vite의 기본 파일 접근 차단 규칙에 `.certs/`와 다운로드 도구 폴더 전체를 추가했습니다. 현재 폴더에는 Git 저장소가 없으므로 향후 저장소를 만들 때도 이 `.gitignore`를 유지하세요.

mkcert가 설치되어 있지 않아 [공식 v1.4.4 릴리스](https://github.com/FiloSottile/mkcert/releases/tag/v1.4.4)의 `mkcert-v1.4.4-darwin-arm64`를 `scripts/.tools/mkcert`에 설치했습니다. BSD-3-Clause 라이선스는 같은 폴더의 `LICENSE`에 보관했습니다. 다른 환경에서는 [mkcert 설치 안내](https://github.com/FiloSottile/mkcert#installation)를 따라 설치하면 스크립트가 PATH의 mkcert를 사용합니다. CA와 임시 신뢰 설정 파일도 이 프로젝트 안에서 관리합니다.

## 기존 빌드와 검사

`npm run build`, `npm run preview`, `npm run share`의 기존 동작은 유지합니다. HTTPS는 개발 서버에 적용되며, HTTP 미리보기의 LAN 카메라 사용에는 이 HTTPS 설정이 적용되지 않습니다. 빌드와 미리보기에는 인증서가 필요하지 않습니다.

브라우저 검사 스크립트의 기본 개발 주소도 `https://localhost:5173`으로 변경했습니다. 개발 서버를 사용자가 먼저 실행하고 신뢰 등록을 완료한 상태에서 실행합니다. Playwright의 Node 요청에도 이 CA를 알려줍니다.

```sh
NODE_EXTRA_CA_CERTS="$PWD/.certs/ca/rootCA.pem" npm run test:snow:browser
NODE_EXTRA_CA_CERTS="$PWD/.certs/ca/rootCA.pem" npm run test:water:browser
NODE_EXTRA_CA_CERTS="$PWD/.certs/ca/rootCA.pem" npm run test:scarf:browser
```

포트가 달라지면 기존 `SNOW_QA_URL`, `WATER_QA_URL`, `SCARF_QA_URL` 환경변수에 실제 HTTPS 주소를 지정합니다. 인증서 검증을 끄는 옵션은 추가하지 않았습니다. `npm test` 중 Vite 재시작 검사는 기존처럼 임시 HTTP 서버를 실행하도록 명시적인 `test` 모드를 사용합니다.

[Vite 서버 설정 공식 문서](https://vite.dev/config/server-options)
