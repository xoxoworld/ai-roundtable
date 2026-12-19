import { test } from "node:test";
import assert from "node:assert/strict";
import { runMeeting } from "../src/meeting.js";

function fake(name, reply, log) {
  return {
    name, role: `${name}역할`, manual: false,
    ask: async (system, prompt) => { log?.push({ name, system, prompt }); return typeof reply === "function" ? reply(prompt) : reply; },
  };
}
const failing = (name) => ({ name, role: "", manual: false, ask: async () => { throw new Error(`${name} 고장`); } });

test("1라운드는 서로의 답을 보지 않고, 2라운드는 다른 참석자 답과 자기 이전 답을 본다", async () => {
  const log = [];
  const ps = [fake("A", (p) => (p.includes("A의 첫 답") || p.includes("B의 첫 답") ? "A 수정" : "A의 첫 답"), log),
              fake("B", (p) => (p.includes("A의 첫 답") ? "B 수정" : "B의 첫 답"), log)];
  const m = await runMeeting({ topic: "안건X", participants: ps, moderator: fake("M", "정리"), rounds: 2 });
  const r1 = log.filter((l) => !l.prompt.includes("다른 참석자"));
  assert.equal(r1.length, 2);
  for (const l of r1) assert.ok(l.prompt.includes("안건X"));
  const bR2 = log.find((l) => l.name === "B" && l.prompt.includes("다른 참석자"));
  assert.ok(bR2.prompt.includes("A의 첫 답"));
  assert.ok(bR2.prompt.includes("당신의 이전 답"));
  assert.ok(bR2.prompt.includes("B의 첫 답"));
  assert.ok(bR2.system.includes("B역할"));
  assert.deepEqual(m.rounds[1].map((t) => t.text), ["A 수정", "B 수정"]);
  assert.equal(m.summary, "정리");
});

test("실패한 참석자는 error로 기록되고 회의는 계속된다", async () => {
  const m = await runMeeting({ topic: "t", participants: [fake("A", "a"), failing("B")], moderator: fake("M", "정리"), rounds: 2 });
  assert.equal(m.rounds[0][1].error, "B 고장");
  assert.equal(m.rounds[1][0].text, "a");
  assert.equal(m.summary, "정리");
});

test("전원 실패하면 진행자를 부르지 않고 summary는 null", async () => {
  const log = [];
  const m = await runMeeting({ topic: "t", participants: [failing("A"), failing("B")], moderator: fake("M", "정리", log), rounds: 1 });
  assert.equal(m.summary, null);
  assert.equal(log.length, 0);
});

test("수동 참석자가 null을 내면 건너뜀으로 기록", async () => {
  const manual = { name: "피클", role: "", manual: true, ask: async () => null };
  const m = await runMeeting({ topic: "t", participants: [fake("A", "a"), manual], moderator: fake("M", "정리"), rounds: 1 });
  assert.equal(m.rounds[0][1].skipped, true);
});

test("진행자 프롬프트에는 모든 라운드의 답이 들어간다", async () => {
  const log = [];
  let n = 0;
  await runMeeting({ topic: "t", participants: [fake("A", () => `답${++n}`)], moderator: fake("M", "정리", log), rounds: 2 });
  assert.ok(log[0].prompt.includes("답1") && log[0].prompt.includes("답2"));
  assert.ok(log[0].prompt.includes("합의"));
});

test("진행자가 실패해도 회의 결과는 남는다", async () => {
  const m = await runMeeting({ topic: "t", participants: [fake("A", "a")], moderator: failing("M"), rounds: 1 });
  assert.equal(m.summary, null);
  assert.equal(m.summaryError, "M 고장");
});
