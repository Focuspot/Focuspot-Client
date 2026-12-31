<div align="center">

<img src="build/icon.png" width="120" alt="focusPot 아이콘 — 고양이 귀가 달린 화분" />

# focusPot

**화면 구석에서 함께 집중하는 작은 타이머**

유튜브 PiP처럼 다른 앱 위에 항상 떠 있는 데스크톱 집중 타이머예요.<br />
내 캐릭터가 옆에서 같이 노트북을 두드리며, 오늘 얼마나 집중했는지 기록해 줘요. 🌱

[![Release](https://img.shields.io/github/v/release/Focuspot/Focuspot-Client?label=release&color=F2784B)](https://github.com/Focuspot/Focuspot-Client/releases/latest)
[![CI](https://github.com/Focuspot/Focuspot-Client/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/Focuspot/Focuspot-Client/actions/workflows/ci.yml)

[**내려받기**](https://github.com/Focuspot/Focuspot-Client/releases/latest) · [사용 방법](#-사용-방법) · [개발하기](#-개발하기)

<img src="docs/images/overlay.png" width="720" alt="다른 앱 위에 떠 있는 focusPot 오버레이 — 라이트 모드와 다크 모드" />

</div>

## ✨ 주요 기능

- **항상 떠 있는 작은 오버레이** — 투명한 164×212 창이라 작업을 가리지 않아요. 원하는 곳으로 끌어다 놓으면 위치를 기억해요.
- **바로 시작** — 회원가입 없이 닉네임과 캐릭터만 고르면 끝. 내 이미지(PNG·JPG·GIF·WebP)도 쓸 수 있어요.
- **믿을 수 있는 기록** — 컴퓨터가 잠들거나 화면이 잠기면 자동으로 멈추고, 앱이 갑자기 꺼져도 집중한 시간을 다음에 켤 때 기록해요.
- **배지와 돌아보기** — 배지 11종, 연속 집중 일수, 주간 그래프, 월간·연간 돌아보기.
- **내 컴퓨터에서 도는 AI 친구** — 말풍선에서 바로 물어봐요. 인터넷 없이도 답해요.
- **서버로 보내지 않아요** — 기록과 이미지는 내 컴퓨터에만 저장되고, AI에게 한 질문도 밖으로 나가지 않아요.

> 친구와 같이하기는 준비 중이에요.

## 📸 미리보기

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/screens-dark.png" />
  <img src="docs/images/screens-light.png" alt="시작, 프로필 설정, 집중 결과, 내 배지, 월간 돌아보기 화면" />
</picture>

<p align="center"><sub>시작 · 프로필 설정 · 집중 결과 · 내 배지 · 월간 돌아보기 (기록은 예시)</sub></p>

### 🤖 AI 친구

말풍선에 `?`로 시작해 쓰면 AI가 답해요. 카카오의 작은 언어 모델 [Kanana 1.5 2.1B](https://huggingface.co/kakaocorp/kanana-1.5-2.1b-instruct-2505)가 내 컴퓨터에서 돌고, 쓰지 않을 때는 꺼져 있어요. 작은 모델이라 틀릴 수 있으니 중요한 내용은 꼭 확인해 주세요.

<img src="docs/images/ai.png" alt="말풍선에 질문을 쓰는 모습, AI가 답한 모습, 일시정지해서 고양이가 쉬는 모습" />

### 🐾 캐릭터

<table>
  <tr>
    <th>고양이</th>
    <th>햄스터</th>
    <th>강아지</th>
    <th>레서판다</th>
  </tr>
  <tr>
    <td><img src="docs/images/cat.gif" width="140" alt="타자 치는 고양이" /></td>
    <td><img src="docs/images/hamster.gif" width="140" alt="타자 치는 햄스터" /></td>
    <td><img src="docs/images/dog.gif" width="140" alt="타자 치는 강아지" /></td>
    <td><img src="docs/images/lesserPanda.gif" width="140" alt="타자 치는 레서판다" /></td>
  </tr>
</table>

일시정지하면 같이 쉬고, 집중을 끝내면 함께 기뻐해요.

<img src="docs/images/characters.jpg" width="720" alt="캐릭터 4종의 쉬는 그림과 집중을 끝냈을 때 그림" />

## 📦 설치

[Releases](https://github.com/Focuspot/Focuspot-Client/releases/latest)에서 내려받아요. AI 모델이 들어 있어 파일이 약 1.65GB예요.

| 운영체제 | 파일                       |
| -------- | -------------------------- |
| Windows  | `focusPot-x.y.z-setup.exe` |
| macOS    | `focusPot-x.y.z.dmg`       |

Windows는 64비트(x64), macOS는 애플 실리콘(M1 이후)을 지원해요.

> [!NOTE]
> 아직 코드 서명이 없어 처음 실행할 때 운영체제가 경고를 띄울 수 있어요. Windows 11의 스마트 앱 컨트롤이 켜져 있으면 실행이 차단돼요.

새 버전은 지우지 않고 그대로 덮어 설치하면 돼요. 기록과 설정은 유지돼요.

## 🌱 사용 방법

1. **혼자 집중하기**를 누르고 닉네임과 캐릭터를 골라요.
2. **집중 시작하기**를 누르면 오버레이가 떠요.
3. 다 했으면 ■ 버튼으로 끝내고 결과를 확인해요.

| 오버레이에서         | 하는 일         |
| -------------------- | --------------- |
| 드래그               | 위치 옮기기     |
| 타이머 숫자 클릭     | 일시정지 / 재개 |
| 말풍선 클릭          | 한마디 쓰기     |
| 말풍선에 `?`로 시작  | AI에게 질문     |
| 말풍선에 마우스 올림 | 긴 글 전부 보기 |
| ■ 버튼               | 집중 끝내기     |

시작 화면 왼쪽 위 🏅에서 배지를, 🗓️에서 돌아보기를 볼 수 있어요.

## 💻 개발하기

Node.js 24를 권장해요(`.nvmrc`, 최소 22.12).

```bash
npm install
npm run dev
```

| 명령                | 하는 일                                            |
| ------------------- | -------------------------------------------------- |
| `npm run dev`       | 개발 모드 실행                                     |
| `npm run test`      | 부분 테스트 (Vitest)                               |
| `npm run test:e2e`  | 앱을 빌드해 실제로 띄우는 통합 테스트 (Playwright) |
| `npm run typecheck` | 타입 검사                                          |
| `npm run lint`      | 린트                                               |
| `npm run build:win` | Windows 설치 파일 → `dist/`                        |
| `npm run build:mac` | macOS 설치 파일 → `dist/`                          |

설치 파일을 만들 때 AI 모델(약 1.5GB)이 없으면 자동으로 내려받아요. 개발 모드에서 AI를 쓰려면 모델 파일을 `~/focuspot-models/`에 두거나 환경 변수 `FOCUSPOT_LLM_MODEL`로 경로를 알려 주세요. 없어도 나머지 기능은 그대로 동작해요.

### 기술 스택

| 기술                        | 역할                          |
| --------------------------- | ----------------------------- |
| Electron                    | 데스크톱 앱, 투명 오버레이 창 |
| React · TypeScript          | 화면                          |
| Vite (electron-vite)        | 빌드                          |
| Tailwind CSS                | 스타일                        |
| Zustand                     | 상태 관리와 저장              |
| node-llama-cpp · Kanana 1.5 | 내 컴퓨터에서 도는 AI         |
| Vitest · Playwright         | 테스트                        |

### 폴더 구조

```text
focuspot-client/
├── src/
│   ├── main/            # Electron 메인 프로세스 (창, 세션 저장, 보안)
│   │   └── ai/          # AI 친구 (모델 실행, 프롬프트, 대화 기억)
│   ├── preload/         # 화면에 여는 기능
│   └── renderer/src/    # 화면 (React)
│       ├── screens/     # 시작 · 프로필 · 오버레이 · 결과 · 배지 · 돌아보기
│       ├── components/
│       ├── hooks/
│       ├── store/       # 상태와 저장
│       └── assets/      # 캐릭터 그림, 스타일
├── tests/               # 부분 테스트(unit), 통합 테스트(e2e)
├── scripts/             # AI 모델 준비 등
├── build/               # 앱 아이콘, 모델 라이선스
└── docs/images/         # README 이미지
```

## 🔗 관련 저장소

- 백엔드: [Focuspot-Server](https://github.com/Focuspot/Focuspot-Server)

AI 모델 Kanana 1.5는 카카오가 Apache 2.0 라이선스로 공개했어요. [라이선스 전문](build/kanana-LICENSE.txt)
