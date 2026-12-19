import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { loadEnv } from "../src/env.js";

const dir = (files) => {
  const d = mkdtempSync(join(tmpdir(), "rt-"));
  for (const [n, c] of Object.entries(files)) writeFileSync(join(d, n), c);
  return d;
};

test("UTF-8 BOM이 있어도 첫 키를 읽는다", () => {
  const env = {};
  loadEnv(dir({ ".env": "\uFEFFANTHROPIC_API_KEY=a\nOPENAI_API_KEY=b\n" }), env);
  assert.equal(env.ANTHROPIC_API_KEY, "a");
  assert.equal(env.OPENAI_API_KEY, "b");
});

test("UTF-16(메모장 유니코드) 파일도 읽는다", () => {
  const env = {};
  const buf = Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from("GEMINI_API_KEY=g\r\n", "utf16le")]);
  loadEnv(dir({ ".env": buf }), env);
  assert.equal(env.GEMINI_API_KEY, "g");
});

test("공백, 따옴표, 주석, CRLF를 처리한다", () => {
  const env = {};
  loadEnv(dir({ ".env": "# 주석\r\nA = \"x\"\r\nB='y'\r\nC=\r\n" }), env);
  assert.deepEqual([env.A, env.B, env.C], ["x", "y", undefined]);
});

test("이미 값이 있는 환경변수는 덮어쓰지 않지만 빈 값은 채운다", () => {
  const env = { A: "old", B: "" };
  loadEnv(dir({ ".env": "A=new\nB=fill\n" }), env);
  assert.deepEqual([env.A, env.B], ["old", "fill"]);
});

test(".env가 없고 .env.txt만 있으면 그 사실을 알려 준다", () => {
  const r = loadEnv(dir({ ".env.txt": "A=1\n" }), {});
  assert.equal(r.file, null);
  assert.match(r.warning, /\.env\.txt/);
});

import { setEnvText, describeEnv } from "../src/env.js";

test("setEnvText: 있는 줄은 값만 바꾸고, 없는 키는 끝에 붙이고, 주석은 둔다", () => {
  const out = setEnvText("# 설명\r\nA=\r\nB=old\n", { A: "1", C: "3" });
  assert.equal(out, "# 설명\nA=1\nB=old\nC=3\n");
});

test("setEnvText: 빈 값은 기존 값을 지우지 않는다", () => {
  assert.equal(setEnvText("A=keep\n", { A: "" }), "A=keep\n");
});

test("describeEnv: 줄마다 이름과 값 글자수, = 없는 줄을 알려 준다", () => {
  const d = describeEnv("# c\nA=abc\nB=\nsk-ant-xxxxx\n");
  assert.deepEqual(d, [
    { key: "A", length: 3 },
    { key: "B", length: 0 },
    { key: null, length: 12 },
  ]);
});
