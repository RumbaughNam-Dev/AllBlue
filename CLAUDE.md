@AGENTS.md

# 올블루 앱을 고칠 때 MOOL 사이트의 웹 앱 화면도 함께 갱신하기

MOOL 사이트(mooldive.co.kr)의 오른쪽 아래 올블루 아이콘을 누르면, 휴대폰 모양 틀 안에 이 앱의 웹 빌드가 떠요.
이 웹 빌드는 자동으로 바뀌지 않아요. 앱 화면이나 동작을 바꿔서 main에 올렸다면, 마지막에 웹 빌드도 다시 만들어 넣어 주세요.

## 웹 빌드는 어디에 있나
- 빌드 결과는 MOOL 사이트 저장소(`/Users/rumbaughnam/Projects/mool_web`)의 `public/allblue-app/` 폴더에 들어 있어요.
- 사이트 주소는 https://mooldive.co.kr/allblue-app/ 예요.
- 웹 빌드용 설정은 이 저장소에 이미 들어 있어요.
  - `app.json`: web.output `"single"`, experiments.baseUrl `"/allblue-app"`
  - `utils/webSupport.web.ts`: 웹에서만 쓰는 보정. 알림창 대체, 소셜 로그인 팝업 처리, 마우스로 끌어 넘기기, 화면 겹침 방지(enableScreens)
  - `utils/authReturn.ts`: 웹에서 소셜 로그인 뒤 돌아갈 주소
  - `constants/Environment.ts`: 웹은 `EXPO_PUBLIC_APP_ENV` 값으로 운영 서버를 골라요

## 앱 고친 뒤 할 일 (앱 변경을 main에 푸시한 다음)
1. 웹 빌드는 반드시 origin/main 최신 코드로 만들어요. 로컬 폴더는 main보다 뒤처져 있거나, 남이 작업 중인 변경이 섞여 있을 수 있어요.
   그래서 깨끗한 작업 폴더를 따로 만들고, 그 안에서 의존성을 새로 설치해요. node_modules를 링크로 끌어다 쓰면 안 돼요(옛 버전이 섞여요).
   ```bash
   git worktree add --detach <임시폴더> origin/main
   cd <임시폴더>
   npm ci
   ```
2. 웹으로 내보내요. `EXPO_PUBLIC_APP_ENV=production`은 꼭 붙여요. 빠지면 개발 서버를 불러요.
   ```bash
   EXPO_PUBLIC_APP_ENV=production npx expo export --platform web --output-dir <임시폴더>/ab-dist
   ```
3. MOOL 사이트 폴더를 통째로 교체해요.
   ```bash
   rm -rf /Users/rumbaughnam/Projects/mool_web/public/allblue-app
   cp -R <임시폴더>/ab-dist /Users/rumbaughnam/Projects/mool_web/public/allblue-app
   ```
4. 확인해요. MOOL 사이트 미리보기 서버(launch.json의 `mool_web`, 포트 4100)로 http://localhost:4100/allblue-app/ 를 열어요.
   - 화면 크기를 390×844로 맞춰서 봐요.
   - 이번에 바꾼 화면이 나오는지, 콘솔에 오류가 없는지 봐요.
   - 로그인한 화면이 필요하면, localStorage에 아래 세 값을 넣고 새로고침해요.
     `hasSeenOnboarding` = `'true'`, `authToken` = 아무 값, `user` = 아무 JSON
   - 로컬에서는 운영 서버 데이터가 안 불러와져요(CORS). 실제 데이터는 배포 뒤 mooldive.co.kr에서 확인해요.
5. 정리해요.
   - mool_web에서 커밋하고 main에 fast-forward로 푸시해요.
     커밋 메시지에 어떤 AllBlue 커밋으로 빌드했는지 적어요. 예: "올블루 앱 웹 빌드 다시 만듦(AllBlue abc1234)"
   - 임시 작업 폴더를 지워요: `git worktree remove --force <임시폴더>`
   - 사용자에게 서버에서 `~/mool_web/deploy.sh` 를 실행하면 반영된다고 알려요.

## 웹에서 깨질 때 고치는 원칙
- 휴대폰 앱 동작은 바꾸지 않아요.
  - 웹에서만 필요한 보정은 `utils/webSupport.web.ts`에 넣거나, 파일 이름 끝을 `.web.ts`로 따로 만들어요.
  - 꼭 같은 파일 안에서 고쳐야 하면 `Platform.OS === 'web'` 조건으로 감싸요.
- 웹에 없는 기능이 있어요. 예: Image.resolveAssetSource, 업데이트 채널, 위젯, 라이브 액티비티, 푸시 알림.
  이런 걸 새로 쓰면 웹에서는 건너뛰거나 다른 방법을 쓰게 해 주세요.
- 웹에서는 Alert가 브라우저 창(alert / confirm)으로 바뀌어요. 버튼 3개 이상인 Alert는 웹에서 버튼 하나와 취소로만 나와요.
- 가로로 넘기는 목록은 마우스로 끌어서 넘어가요(webSupport의 끌기 코드).
  새 가로 목록이 안 넘어가면, 그 목록이 overflow-x 스크롤 영역인지 확인해요.
- 탭 화면이 투명한 배경을 쓰니, 웹에서 탭을 바꿀 때 이전 화면이 비쳐 보이지 않는지 꼭 봐요.

## 하지 말 것
- mool_web의 `.gitignore`를 `node_modules/` 로 되돌리지 마세요. 반드시 `/node_modules/` 여야 해요.
  되돌리면 빌드 안의 `public/allblue-app/assets/node_modules/` 폴더(아이콘 글꼴 등)가 빠져서, 아이콘이 네모로 나와요.
- 소셜 로그인이 돌아오는 주소(`/allblue-app/{kakao,google,naver,apple}-callback`)나 baseUrl을 바꾸면, 함께 바꿔야 하는 곳이 있어요.
  - 서버 `src/allblue/auth-return.ts`의 `APP_WEB_PATH`
  - 운영 서버의 nginx 설정(`location /allblue-app/`)
  꼭 바꿔야 하면 먼저 사용자에게 알려 주세요.
