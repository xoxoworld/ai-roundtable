#!/usr/bin/env node
// 키를 물어보고 .env를 써 준다. 입력한 키는 화면에 *로만 보인다.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { createInterface } from "node:readline";
import { decode, describeEnv, setEnvText } from "../src/env.js";

const config = JSON.parse(readFileSync("roundtable.config.json", "utf8"));
const people = [config.moderator, ...config.participants].filter((p) => p.apiKeyEnv);
const keys = [...new Set(people.map((p) => p.apiKeyEnv))];
const whoUses = (k) => people.filter((p) => p.apiKeyEnv === k).map((p) => p.name).join(", ");

const file = resolve(".env");
const text = existsSync(file) ? decode(readFileSync(file)) : "";
const now = Object.fromEntries(describeEnv(text).filter((l) => l.key).map((l) => [l.key, l.length]));

let lines; // 터미널이 아닐 때(파이프 입력) 줄을 이어서 읽는다
function askHidden(question) {
  process.stdout.write(question);
  if (!process.stdin.isTTY) {
    lines ??= createInterface({ input: process.stdin })[Symbol.asyncIterator]();
    return lines.next().then((r) => { process.stdout.write("\n"); return r.done ? "" : r.value; });
  }
  return new Promise((ok) => {
    let value = "";
    process.stdin.setRawMode(true);
    process.stdin.resume();
    process.stdin.setEncoding("utf8");
    const onData = (chunk) => {
      for (const ch of chunk) {
        if (ch === "\r" || ch === "\n") {
          process.stdin.off("data", onData);
          process.stdin.setRawMode(false);
          process.stdin.pause();
          process.stdout.write("\n");
          return ok(value);
        }
        if (ch === "\u0003") { process.stdout.write("\n취소했습니다.\n"); process.exit(1); }
        if (ch === "\u007f" || ch === "\b") {
          if (value) { value = value.slice(0, -1); process.stdout.write("\b \b"); }
        } else if (ch >= " ") {
          value += ch;
          process.stdout.write("*");
        }
      }
    };
    process.stdin.on("data", onData);
  });
}

console.log("API 키를 넣습니다. 붙여넣기: 마우스 오른쪽 클릭 또는 Ctrl+V. 화면에는 *로만 보입니다.");
console.log("이미 넣은 키를 그대로 두거나 아직 없는 키는 그냥 Enter를 누르세요.\n");

const updates = {};
for (const k of keys) {
  const state = now[k] ? `지금 ${now[k]}글자 들어 있음` : "비어 있음";
  const v = (await askHidden(`${k} (${whoUses(k)}) [${state}]: `)).trim().replace(/^(["'])(.*)\1$/, "$2");
  if (/\s/.test(v)) console.log("  ⚠ 중간에 공백이 있습니다. 키를 다시 복사해 보세요.");
  updates[k] = v;
}

writeFileSync(file, setEnvText(text, updates), "utf8");
console.log(`\n저장했습니다: ${file}`);
for (const l of describeEnv(readFileSync(file, "utf8")).filter((l) => keys.includes(l.key))) {
  console.log(`  ${l.key} = (${l.length}글자)`);
}
console.log("\n이제 npm start -- --check 로 확인하세요.");
process.exit(0);
