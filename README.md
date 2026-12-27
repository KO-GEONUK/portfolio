# KO GEONUK's Portfolio 🐱

**고양이와 마을을 걸으며 보는 이력서**예요. 건물 하나하나가 경력의 한 시기예요. (한국어 / 日本語)
ねこと町を歩いて見る履歴書です。建物のひとつひとつが、経歴の一つの時期です。

### ▶ 바로 보기 / 今すぐ見る: https://ko-geonuk.github.io/portfolio/

[![처음 화면](docs/images/title.png)](https://ko-geonuk.github.io/portfolio/)

| 이력서 바로 보기 | 미니게임 「냥이의 놀이터」 |
|---|---|
| ![이력서](docs/images/resume.png) | ![냥이의 놀이터](docs/images/playground.png) |

## 만든 사람
- 고건욱 (KO GEONUK) — AI(Claude Code)를 활용해 서비스를 만드는 개발자
- 일본 IT 실무 3년 이상 · 일본어로 업무 가능 (JLPT N2)
- geonuk0806@naver.com
- 바쁘신 분은 화면 오른쪽 위 「이력서 바로 보기」(R 키)를 눌러 주세요. 인쇄·PDF 저장도 돼요.

## AI와 이렇게 만들었어요
코드는 Claude Code가 작성했고, 저는 **무엇을 만들지 정하고, 직접 해 보고, 고칠 점을 정하는 일**을 맡았어요.
1. **요구사항**: 하고 싶은 것을 말과 화면 캡처로 전달
2. **구현**: 범위와 완료 조건을 정해 Claude Code에 맡김
3. **확인**: 직접 플레이하고, 여러 화면 크기의 자동 스크린샷과 콘솔 오류도 확인
4. **밸런스**: 자동 플레이로 평균 점수와 한 판 길이를 재서 숫자로 조정
5. **두 언어**: 모든 문구를 한국어와 일본어로 작성

## 기술
- HTML · CSS · JavaScript(Canvas), 외부 라이브러리 없음. 파일을 더블클릭하면 바로 열려요.
- 미니게임의 원 충돌 물리와 합체 판정도 물리 엔진 없이 만들었어요.
- 소리는 음원 파일 없이 WebAudio로 만들어요.
- 순위표는 Firebase Firestore(REST)이고, 연결이 안 되면 브라우저에 저장해요.

마을 그림·화면 테두리·커서는 **Sprout Lands**(Cup Nooble), 고양이는 ikoiku의 흰 고양이(CC BY-ND 4.0)예요. 맨 아래 「크레딧」을 봐 주세요.

## 보는 방법
- 위 링크를 열면 바로 볼 수 있어요. 내려받은 경우에는 `index.html`을 더블클릭하면 돼요. 설치할 것은 없어요.
- WASD·방향키로 걷고 **Space**로 살펴봐요. 마우스로 건물이나 땅을 눌러도 걸어가요. 휴대폰은 화면을 끌어서 걸어요.
- **Q**를 누르면 고양이가 경력 순서대로 자동으로 안내해요.
- 게임 규칙·파일 구성 등 자세한 내용은 [docs/details.md](docs/details.md)에 있어요.

## 크레딧
- Assets - From: Sprout Lands, Sprout Lands Sorry Pack, Sprout Lands UI Pack - By: Cup Nooble — https://cupnooble.itch.io/sprout-lands-asset-pack
  - 사용한 것: Sprout Lands - Sprites - Basic pack (타일·소품·닭·소), Sprout Lands Sorry Pack (Village pack 집, 벚꽃 숲, 벌통·피크닉·나무 소품, 꿀벌·거미·생쥐·개구리·박쥐 등 미니게임 그림), Sprout Lands UI Pack (고양이 발 커서, 패널·버튼 테두리, 픽셀 글꼴). 공항 지붕 색은 팩의 색 견본 안에서 바꿨고, 팩에 없는 비행기·국기·숨은 물고기·길 안내 화살표는 직접 그렸어요. 소리 파일은 쓰지 않아요.
  - 라이선스 요약 (받은 팩에 들어 있는 read_me 기준)
    - 공통: 비상업적 프로젝트에서 사용·수정 가능 / 에셋 자체의 재배포·재판매는 수정했더라도 금지 / NFT에 사용 금지
    - Basic pack·Sorry Pack: AI 학습에 사용 금지 / 크레딧 표기 필수 / 프로젝트를 오픈소스로 공개해도 됨 (에셋이 Cup Nooble의 것이라는 표기와 라이선스 조건을 함께 적을 것)
    - UI Pack: 오픈소스 공개에 대한 말이 없어서, 원본 그림·글꼴 파일(`assets/ui/`, `assets/sprout/ui*.png`)은 저장소에 올리지 않아요. 게임은 묶어 둔 파일(`ui-assets.css`, `js/sprout-data.js`)을 쓰므로 그대로 동작해요.
  - 이 저장소의 `assets/sprout/`·`assets/ui/`·`js/sprout-data.js`·`ui-assets.css` 의 그림·글꼴은 위 라이선스를 따르며, 이 프로젝트 밖에서 따로 쓰거나 다시 배포할 수 없어요.
- White cat: ikoiku — CC BY-ND 4.0 (https://ikoiku.itch.io/16-x-16-pixel-art-character-cat)
  - `assets/whitecat/` 의 PNG는 원본 파일 그대로예요 (변형 금지 라이선스라 픽셀을 고치거나 색을 바꾸지 않아요). 좌우 반전·잘라 그리기는 화면에 그릴 때 캔버스에서만 해요.
