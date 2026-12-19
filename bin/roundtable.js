#!/usr/bin/env node
import { parseArgs } from "node:util";
import { existsSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { loadConfig } from "../src/config.js";
import { loadEnv } from "../src/env.js";
import { createParticipant } from "../src/providers.js";
import { runMeeting } from "../src/meeting.js";
import { toMarkdown, meetingFilename } from "../src/transcript.js";

const HELP = `사용법:
  roundtable "안건" [--rounds 2] [--config roundtable.config.json] [--out meetings]
  roundtable --check     각 참석자의 키와 모델이 동작하는지 확인
`;

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    rounds: { type: "string", default: "2" },
    config: { type: "string", default: "roundtable.config.json" },
    out: { type: "string", default: "meetings" },
    check: { type: "boolean", default: false },
    help: { type: "boolean", short: "h", default: false },
  },
});

if (values.help || (!values.check && positionals.length === 0)) {
  process.stdout.write(HELP);
  process.exit(values.help ? 0 : 1);
}
const envInfo = loadEnv();

// 수동 참석자 입력: 답을 붙여넣고 "." 한 줄로 끝낸다. 바로 "."이면 건너뜀.
let lines;
function nextLine() {
  if (!lines) {
    const rl = createInterface({ input: process.stdin });
    lines = rl[Symbol.asyncIterator]();
  }
  return lines.next().then((r) => (r.done ? "." : r.value));
}
async function manualInput(cfg, system, prompt) {
  console.log(`\n──── ${cfg.name}에게 보낼 질문 (복사해서 붙여넣으세요) ────\n${system}\n\n${prompt}\n────────────────────────────`);
  console.log(`${cfg.name}의 답을 붙여넣고, 끝나면 "." 한 줄을 입력하세요. (바로 "." = 건너뛰기)`);
  const got = [];
  for (let line = await nextLine(); line.trim() !== "."; line = await nextLine()) got.push(line);
  return got.join("\n");
}

const config = await loadConfig(values.config);
const opts = { maxTokens: config.maxTokens, input: manualInput };
const participants = config.participants.map((c) => createParticipant(c, opts));
const moderator = createParticipant(config.moderator, opts);

if (values.check) {
  if (envInfo.file) {
    console.log(`.env 읽음: ${envInfo.file} (키 ${envInfo.keys.length}개: ${envInfo.keys.join(", ") || "없음"})`);
    for (const l of envInfo.lines) {
      console.log(l.key ? `  ${l.key} = (${l.length}글자)${l.length ? "" : "  ← 값이 비어 있음"}` : `  (= 없는 줄, ${l.length}글자)  ← 키가 다음 줄로 넘어갔거나 형식이 틀림`);
    }
    if (envInfo.keys.length === 0) console.log("  → npm run setup 으로 키를 다시 넣어 보세요.");
  } else {
    console.log(`⚠ ${envInfo.warning}`);
  }
  let bad = 0;
  for (const p of [...participants.filter((p) => !p.manual), moderator]) {
    try {
      await p.ask("짧게 답하세요.", "'OK'라고만 답하세요.");
      console.log(`✓ ${p.name}`);
    } catch (err) {
      bad++;
      console.log(`✗ ${p.name}: ${err.message}`);
    }
  }
  process.exit(bad ? 1 : 0);
}

if (envInfo.warning) console.log(`⚠ ${envInfo.warning}`);
const rounds = Number.parseInt(values.rounds, 10);
if (!(rounds >= 1 && rounds <= 5)) {
  console.error("--rounds는 1~5 사이 숫자여야 합니다");
  process.exit(1);
}
const topic = positionals.join(" ");

const meeting = await runMeeting({
  topic, participants, moderator, rounds,
  onEvent: (e) => {
    if (e.type === "round") console.log(`\n=== ${e.round}라운드 ===`);
    if (e.type === "turn") {
      const t = e.turn;
      console.log(`\n[${t.name}]\n${t.text ?? (t.skipped ? "(건너뜀)" : `(오류: ${t.error})`)}`);
    }
    if (e.type === "summarizing") console.log("\n=== 진행자가 정리하는 중... ===");
  },
});
console.log(`\n${meeting.summary ?? (meeting.summaryError ? `(정리 실패: ${meeting.summaryError})` : "(답한 참석자가 없어 정리하지 않았습니다)")}`);

const now = new Date();
await mkdir(values.out, { recursive: true });
let file = join(values.out, meetingFilename(now, topic));
for (let n = 2; existsSync(file); n++) file = join(values.out, meetingFilename(now, topic).replace(/\.md$/, `-${n}.md`));
await writeFile(file, toMarkdown(meeting, now));
console.log(`\n회의록 저장: ${file}`);
process.exit(0);
