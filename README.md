# ai-roundtable

ChatGPT, Gemini, Claude, 메타 뮤즈 등 여러 회사의 AI가 한 안건을 두고 회의하는 터미널 도구입니다.
각자 의견을 낸 뒤 서로의 답을 보고 반박·보완하고, 마지막에 진행자가 합의점과 쟁점, 최종 권고를 정리합니다.
모델마다 성향이 달라서, 한 모델끼리 회의할 때보다 쉽게 맞장구만 치는 일이 줄어듭니다.

## 진행 방식

1. **1라운드:** 참석자마다 같은 안건을 받아 각자 답합니다 (서로의 답은 보지 않습니다).
2. **2라운드부터:** 자기 이전 답과 다른 참석자들의 답을 보고 동의·반박·보완합니다.
3. **정리:** 진행자가 `합의된 점 / 쟁점 / 최종 권고 / 남은 질문`으로 정리합니다.
4. 회의록은 `meetings/날짜-안건.md`로 저장됩니다.

API가 없는 AI(예: 피클)는 **수동 참석자**로 둡니다. 차례가 오면 질문이 화면에 나오니, 앱에 붙여넣고 받은 답을 다시 붙여넣은 뒤 `.` 한 줄로 끝내세요. 바로 `.`을 입력하면 건너뜁니다.

## 설치

Node.js 22 이상이 필요합니다.

```bash
git clone https://github.com/xoxoworld/ai-roundtable.git
cd ai-roundtable
npm install
npm run setup          # 키를 하나씩 물어보고 .env를 만들어 줍니다
```

`npm run setup`은 키를 붙여넣으면 화면에 `*`로만 보여 주고 `.env`에 저장합니다. 이미 넣은 키는 Enter로 건너뛰면 그대로 남습니다.
`.env`를 직접 고쳐도 됩니다(`.env.example`을 복사해서 `KEY=값` 형식으로).

| 환경변수 | 어디서 받나 |
|---|---|
| `ANTHROPIC_API_KEY` | Claude Console (platform.claude.com) |
| `OPENAI_API_KEY` | OpenAI Platform (platform.openai.com) |
| `GEMINI_API_KEY` | Google AI Studio (aistudio.google.com) |
| `META_API_KEY` | Meta Model API 대시보드 (developer.meta.com) |

ChatGPT Plus 같은 웹 구독과 API 요금은 따로입니다. 키가 없는 참석자는 회의에서 오류로 기록되고 나머지는 그대로 진행됩니다.
`.env`는 `.gitignore`에 들어 있어 저장소에 올라가지 않습니다.

## 사용법

```bash
npm start -- --check                                  # .env의 줄 상태와 각 참석자의 키·모델이 동작하는지 확인
npm start -- "견적 승인 흐름을 이렇게 바꿔도 될까?"        # 2라운드 회의
npm start -- "안건" --rounds 3 --out my-meetings     # 라운드 수, 저장 폴더 지정
```

`npm link`를 한 번 해 두면 어디서든 `roundtable "안건"`으로 실행할 수 있습니다.

## 참석자 바꾸기

`roundtable.config.json`에서 참석자, 모델, 역할을 바꿉니다.

```json
{
  "name": "Gemini",
  "type": "openai",
  "baseURL": "https://generativelanguage.googleapis.com/v1beta/openai/",
  "model": "gemini-3.8-flash",
  "apiKeyEnv": "GEMINI_API_KEY",
  "role": "반대 입장: 안건의 약점과 위험을 먼저 찾는다"
}
```

- `type`: `openai`(OpenAI 호환 주소: OpenAI, Gemini, Meta, OpenRouter 등), `anthropic`(Claude), `manual`(직접 붙여넣기)
- `enabled: false`로 잠시 빼 둘 수 있습니다.
- `role`을 다르게 주면 토론이 풍부해집니다. 예: 한 명은 반대 입장, 한 명은 실무 관점.
- **모델 이름은 자주 바뀝니다.** `--check`에서 모델 오류(404 등)가 나면 각 회사 문서에서 현재 이름을 확인해 고치세요.
- OpenRouter처럼 여러 회사 모델을 키 하나로 쓰는 서비스를 쓰려면 `baseURL`과 `apiKeyEnv`만 바꾸면 됩니다.

## 비용

참석자 4명 × 2라운드 + 정리 1번 = 한 회의에 API 호출 9번입니다. 라운드를 늘리면 그만큼 늘어나고, 뒤 라운드일수록 다른 참석자 답이 붙어 입력이 길어집니다.

## 개발

```bash
npm test
```
