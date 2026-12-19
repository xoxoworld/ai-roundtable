import { test } from "node:test";
import assert from "node:assert/strict";
import { toMarkdown, meetingFilename } from "../src/transcript.js";

const date = new Date("2026-12-19T10:00:00");

test("파일 이름: 날짜 + 한글 유지 + 경로 문자 제거", () => {
  assert.equal(meetingFilename(date, "견적 승인/흐름: 바꿔도 될까?"), "2026-12-19-견적-승인-흐름-바꿔도-될까.md");
});

test("파일 이름: 40자로 자르고 비면 meeting", () => {
  const name = meetingFilename(date, "가".repeat(100));
  assert.equal(name, `2026-12-19-${"가".repeat(40)}.md`);
  assert.equal(meetingFilename(date, "???"), "2026-12-19-meeting.md");
});

test("회의록에 안건, 라운드, 오류, 건너뜀, 정리가 들어간다", () => {
  const md = toMarkdown({
    topic: "안건X",
    rounds: [[{ name: "A", role: "r", text: "a답" }, { name: "B", role: "", error: "키 없음" }, { name: "피클", role: "", skipped: true }]],
    summary: "## 합의된 점\n정리",
  }, date);
  for (const s of ["# 안건X", "2026-12-19", "## 1라운드", "### A (r)", "a답", "키 없음", "건너뜀", "## 진행자 정리", "정리"]) {
    assert.ok(md.includes(s), s);
  }
});

test("정리 실패 시 이유를 적는다", () => {
  const md = toMarkdown({ topic: "t", rounds: [[]], summary: null, summaryError: "진행자 고장" }, date);
  assert.ok(md.includes("진행자 고장"));
});
