import { test } from "node:test";
import assert from "node:assert/strict";
import { parseConfig } from "../src/config.js";
import { createParticipant, MissingKeyError } from "../src/providers.js";

const base = {
  moderator: { name: "진행자", type: "anthropic", model: "claude-opus-5-5", apiKeyEnv: "ANTHROPIC_API_KEY" },
  participants: [
    { name: "GPT", type: "openai", model: "m", apiKeyEnv: "OPENAI_API_KEY" },
    { name: "꺼둠", type: "openai", model: "m", apiKeyEnv: "X", enabled: false },
  ],
};

test("enabled:false 참석자는 제외된다", () => {
  const cfg = parseConfig(base);
  assert.deepEqual(cfg.participants.map((p) => p.name), ["GPT"]);
});

test("name이나 type이 없으면 오류", () => {
  assert.throws(() => parseConfig({ ...base, participants: [{ type: "openai" }] }), /name/);
  assert.throws(() => parseConfig({ ...base, participants: [{ name: "A" }] }), /type/);
  assert.throws(() => parseConfig({ ...base, participants: [{ name: "A", type: "zzz" }] }), /type/);
});

test("참석자가 없으면 오류", () => {
  assert.throws(() => parseConfig({ ...base, participants: [] }), /참석자/);
});

test("키 환경변수가 비어 있으면 ask가 MissingKeyError", async () => {
  const p = createParticipant(base.participants[0], { env: {} });
  await assert.rejects(p.ask("s", "q"), MissingKeyError);
});

test("openai 형식: 주입한 클라이언트로 호출하고 텍스트 반환", async () => {
  let seen;
  const client = { chat: { completions: { create: async (req) => { seen = req; return { choices: [{ message: { content: "답" } }] }; } } } };
  const p = createParticipant({ ...base.participants[0], role: "실무자" }, { env: { OPENAI_API_KEY: "k" }, client });
  assert.equal(await p.ask("시스템", "질문"), "답");
  assert.equal(seen.model, "m");
  assert.deepEqual(seen.messages, [{ role: "system", content: "시스템" }, { role: "user", content: "질문" }]);
  assert.equal(p.role, "실무자");
});

test("anthropic 형식: text 블록만 이어 붙이고 refusal은 오류", async () => {
  const mk = (resp) => ({ beta: { messages: { create: async () => resp } } });
  const cfg = base.moderator;
  const ok = createParticipant(cfg, { env: { ANTHROPIC_API_KEY: "k" }, client: mk({ stop_reason: "end_turn", content: [{ type: "thinking", thinking: "" }, { type: "text", text: "가" }, { type: "text", text: "나" }] }) });
  assert.equal(await ok.ask("s", "q"), "가나");
  const no = createParticipant(cfg, { env: { ANTHROPIC_API_KEY: "k" }, client: mk({ stop_reason: "refusal", content: [] }) });
  await assert.rejects(no.ask("s", "q"), /거절/);
});

test("manual 형식: 입력 함수 결과를 반환, 빈 입력은 null", async () => {
  const p = createParticipant({ name: "피클", type: "manual" }, { env: {}, input: async () => "  피클 답  " });
  assert.equal(await p.ask("s", "q"), "피클 답");
  const e = createParticipant({ name: "피클", type: "manual" }, { env: {}, input: async () => "" });
  assert.equal(await e.ask("s", "q"), null);
});
