import { readFile } from "node:fs/promises";

export const TYPES = ["openai", "anthropic", "manual"];

function checkOne(p, where) {
  if (!p || typeof p.name !== "string" || !p.name.trim()) {
    throw new Error(`${where}: name이 필요합니다`);
  }
  if (!TYPES.includes(p.type)) {
    throw new Error(`${where} "${p.name}": type은 ${TYPES.join(", ")} 중 하나여야 합니다`);
  }
  if (p.type !== "manual" && !p.model) {
    throw new Error(`${where} "${p.name}": model이 필요합니다`);
  }
  return p;
}

/** 설정 객체를 검사하고 꺼진 참석자를 뺀다. */
export function parseConfig(raw) {
  const participants = (raw.participants ?? [])
    .filter((p) => p?.enabled !== false)
    .map((p, i) => checkOne(p, `participants[${i}]`));
  if (participants.length === 0) throw new Error("참석자가 한 명 이상 필요합니다");
  const moderator = checkOne(raw.moderator, "moderator");
  if (moderator.type === "manual") throw new Error("진행자는 manual일 수 없습니다");
  return { participants, moderator, maxTokens: raw.maxTokens ?? 4000 };
}

export async function loadConfig(path) {
  return parseConfig(JSON.parse(await readFile(path, "utf8")));
}
