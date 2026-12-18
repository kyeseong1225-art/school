# 실험 준비물·안전 체크 도구

과학 실험 전에 준비물 총량을 계산하고, 모둠 태블릿으로 준비물·안전 점검을 체크해 교사 화면에서 신호등으로 확인하는 도구입니다.

- `index.html`: 교사 화면 (실험 선택, 준비물 계산, 안전 수칙, 모둠 확인판, 크게 보기, 인쇄)
- `student.html`: 모둠 태블릿 화면 (QR코드로 접속 → 모둠 번호 선택 → 체크)
- `data/experiments.js`: 실험 데이터 (교과서에서 옮겨 적기)
- `data/hazards.js`: 위험 요소별 안전 수칙 (학교 과학실 안전 매뉴얼에서 옮겨 적기)
- `js/config.js`: Firebase 설정 (연결됨: `lab-check-school` 프로젝트, 싱가포르 리전. null 로 바꾸면 로컬 시험 모드)
- `database.rules.json`: Firebase 보안 규칙
- `js/motion.js`: 모션 효과 (토스트 알림, 버튼 물결, 입력 확인, 스크롤 등장, 타이핑, 줄어드는 머리글). 기기의 '움직임 줄이기'를 켜면 모두 꺼짐
- `audio/start.wav`: 학생이 모둠 번호를 눌러 체크를 시작할 때 한 번 나오는 안내 음성 (교사 제공). 바꾸려면 같은 이름으로 덮어쓰기
- `audio/bgm.mp3`: 배경 음악 「The Measured Breath」(교사 제공). 수업 중 교사 화면에서만 작게 반복 재생되고, 모든 모둠이 끝나면 천천히 멈춤. 「🎵 음악 끄기/켜기」 버튼으로 조절 (선택은 기억됨)
- `img/hero-teacher.webp`: 교사 화면 머리 그림 (Google Flow로 만든 AI 일러스트)
- `img/safety-poster.webp`: 안전수칙 포스터 (교사 제공). 모둠 선택 화면과 교사 화면의 크게 보기(전자칠판)에 나옴

## 1. 지금 바로 시험해 보기 (로컬 시험 모드)

`js/config.js`가 비어 있으면 같은 컴퓨터, 같은 브라우저의 탭끼리만 연동됩니다. 교사 화면에서 수업 시작을 누르고, 화면에 나온 학생용 주소를 새 탭에서 열어 체크해 보세요.

> 파일을 더블클릭해 열면 브라우저에 따라 탭끼리 연동이 안 될 수 있습니다. 실제 수업에는 아래처럼 Firebase를 연결하고 인터넷 주소에 올려 쓰세요.

## 2. Firebase 연결하기 (한 번만, 2026-12-18 완료)

> 이미 `lab-check-school` 프로젝트로 연결해 두었습니다. 아래는 새 프로젝트로 다시 만들 때의 순서입니다.

1. <https://console.firebase.google.com> 에 교사 Google 계정으로 들어가 **프로젝트 추가**를 누릅니다. Google 애널리틱스는 꺼도 됩니다.
2. 왼쪽 메뉴 **빌드 > Realtime Database > 데이터베이스 만들기**
   - 위치: `asia-southeast1 (싱가포르)` 권장
   - 보안 규칙: **잠금 모드로 시작**
3. Realtime Database 화면의 **규칙** 탭에 `database.rules.json` 내용을 그대로 붙여 넣고 **게시**합니다.
4. **프로젝트 설정(톱니바퀴) > 일반 > 내 앱 > 웹(`</>`)**을 눌러 앱을 등록합니다. 호스팅 체크는 하지 않아도 됩니다.
5. 화면에 나오는 `firebaseConfig = { ... }` 값을 복사해 `js/config.js`의 `window.FIREBASE_CONFIG = null;`을 아래처럼 바꿉니다.
   ```js
   window.FIREBASE_CONFIG = {
     apiKey: "…",
     authDomain: "…",
     databaseURL: "https://…firebasedatabase.app",
     projectId: "…",
     appId: "…"
   };
   ```
   `databaseURL`이 없으면 Realtime Database 화면 위쪽의 주소(`https://…`)를 복사해 넣으세요.
6. 교사 화면 위쪽 배지가 **Firebase 연결**로 바뀌면 성공입니다.

> `apiKey`는 비밀번호가 아니라 프로젝트 이름표 역할이라 웹 페이지에 들어가도 괜찮습니다. 접근 제한은 3번의 보안 규칙이 맡습니다.

## 3. 인터넷 주소에 올리기

태블릿이 QR코드로 접속하려면 이 폴더(`lab-check`)가 인터넷 주소(https)에 올라가 있어야 합니다.

### Vercel로 올리기 (이 저장소 기준)

저장소 맨 위의 `vercel.json`이 사이트 주소 `/`를 이 `lab-check` 폴더로 연결해 둡니다. 빌드 과정은 없습니다.

1. https://vercel.com 에 GitHub 계정으로 로그인합니다.
2. **Add New… → Project** 에서 `school` 저장소를 **Import** 합니다.
3. 설정은 그대로 둡니다. Framework Preset은 **Other**, Root Directory는 `./`, Build Command는 비워 둡니다. **Deploy** 를 누릅니다.
4. 1분쯤 뒤 `https://○○○.vercel.app` 주소가 나옵니다.
   - 교사 화면: `https://○○○.vercel.app/`
   - 학생 화면: 교사 화면의 QR코드가 `…/student.html?s=코드`로 연결합니다.
5. 이후 GitHub에 올릴 때마다 Vercel이 자동으로 다시 배포합니다.

> Firebase가 연결되어 있어 교사 컴퓨터와 학생 태블릿이 인터넷으로 연동됩니다. 교사 화면 배지가 **Firebase 연결**인지 확인하세요.

**지금 배포 주소: https://school-rho-jet-83.vercel.app/** (교사 화면). 카카오톡 등의 미리보기 그림(`og:image`)과 `og:url`은 이 주소로 맞춰 두었습니다. 주소가 바뀌면 `index.html`과 `student.html` 위쪽의 두 값을 새 주소로 바꾸세요. 카카오톡은 한 번 읽은 미리보기를 기억하므로, 바꾼 뒤에는 카카오 개발자 사이트의 "공유 디버거"에서 캐시를 지우면 바로 반영됩니다.

## 4. 보안과 개인정보

- 학생 이름은 저장하지 않고 모둠 번호와 체크 여부만 저장합니다.
- 세션 코드(6자리)를 아는 사람만 해당 수업에 접근할 수 있습니다.
- **수업 종료**를 누르면 그 수업의 기록이 Firebase에서 지워집니다.
- 수업 종료를 누르지 않고 창을 닫으면 기록이 남습니다. 가끔 Firebase 콘솔의 Realtime Database 데이터 탭에서 `sessions` 아래 오래된 항목을 지워 주세요.

## 5. 실험 데이터 넣기

`data/experiments.js`의 주석에 항목 설명이 있습니다. 교과서에 없는 내용은 지어내지 말고 비워 두세요. 교사 검토가 끝난 실험은 `reviewed: true`로 바꾸면 경고가 사라집니다.

준비물 계산 규칙:
- 재사용 기구(`type: "재사용"`): 1모둠 분량 × 모둠 수. 반 수와 여유분은 붙이지 않습니다.
- 소모품(`type: "소모"`): 1모둠 분량 × 모둠 수 × 반 수 (+여유분)
- 1인당 품목(`per: "1인"`): 1인 분량 × 학생 수
- 개수는 소수점 이하를 올립니다. 공용 준비물에는 여유분을 붙이지 않습니다.
