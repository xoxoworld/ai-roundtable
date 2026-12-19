# ai-roundtable Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 여러 회사 AI가 한 안건을 두고 라운드를 돌며 토론하고, 진행자가 정리한 회의록을 남기는 CLI.

**Architecture:** 참석자는 `ask(system, prompt) -> Promise<string>` 하나만 가진 객체. 형식별 구현(openai 호환 / anthropic / manual)이 있고, 회의 진행 로직은 이 인터페이스에만 의존해 가짜 참석자로 테스트한다.

**Tech Stack:** Node.js 22 (ESM), `openai`(OpenAI·Gemini·Meta 호환 주소), `@anthropic-ai/sdk`(Claude), `node:test`.

**Spec:** `docs/superpowers/specs/2026-12-19-roundtable-design.md`
(변경: 설계의 "의존성 0개" 대신 공식 SDK 2개 사용. 재시도·오류 처리를 SDK가 맡음.)

## Global Constraints
- 키는 환경변수(`.env`)로만 읽는다. `.env`는 `.gitignore`에 포함.
- 모델 이름·주소는 `roundtable.config.json`에서 바꾼다.
- Claude 기본 모델 `claude-opus-5-5`, refusal 대비 `fallbacks: "default"`.

## Review Focus
1. 한 참석자가 실패(키 없음, 404 모델) → 그 참석자만 오류로 기록, 회의 계속. (Task 2 테스트)
2. 모든 참석자가 실패 → 진행자 정리 생략, 명확한 오류 메시지. (Task 2 테스트)
3. 키 환경변수가 비어 있음 → 호출 전에 해당 참석자를 "키 없음"으로 건너뜀. (Task 1 테스트)
4. 수동 참석자가 빈 입력 → 건너뜀으로 기록. (Task 2 테스트)
5. 한글 안건 → 파일 이름에 한글 유지, 경로 문자 제거. (Task 3 테스트)

### Task 1: 설정과 참석자(provider)
**Files:** `src/config.js`, `src/providers.js`, `test/config.test.js`, `roundtable.config.json`, `.env.example`, `.gitignore`, `package.json`
**Produces:** `loadConfig(path) -> {participants: Participant[], moderator: ParticipantConfig}`; `createParticipant(cfg, {env, clients?, input?}) -> {name, role, ask(system, prompt)}`; 키 없음이면 `ask`가 `MissingKeyError`.

- [ ] 테스트: 필수 필드(name, type) 누락 시 오류, `enabled:false` 제외, 키 없는 참석자 ask → MissingKeyError
- [ ] 구현 → 테스트 통과 → 커밋

### Task 2: 회의 진행
**Files:** `src/prompts.js`, `src/meeting.js`, `test/meeting.test.js`
**Produces:** `runMeeting({topic, participants, moderator, rounds, onEvent}) -> {topic, rounds: Turn[][], summary: string|null}`; `Turn = {name, role, text?, error?}`

- [ ] 테스트: 1라운드는 다른 참석자 답을 보지 않음 / 2라운드 프롬프트에 다른 참석자 답 포함, 자기 답은 "당신의 이전 답" / 실패 참석자 error 기록 / 전원 실패 시 summary null / 진행자 프롬프트에 전 라운드 포함
- [ ] 구현 → 통과 → 커밋

### Task 3: 회의록과 CLI
**Files:** `src/transcript.js`, `bin/roundtable.js`, `test/transcript.test.js`, `README.md`
**Produces:** `toMarkdown(meeting, date) -> string`, `meetingFilename(date, topic) -> "YYYY-MM-DD-slug.md"`; CLI `roundtable "안건" [--rounds N] [--config path] [--out dir]`, `roundtable --check`

- [ ] 테스트: 한글 slug, `/` 등 제거, 40자 제한; 마크다운에 라운드·오류·정리 포함
- [ ] 구현, README 사용법 → 통과 → 커밋, push
