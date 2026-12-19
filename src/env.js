import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

export function decode(buf) {
  if (buf[0] === 0xff && buf[1] === 0xfe) return buf.subarray(2).toString("utf16le"); // 메모장 "유니코드"
  if (buf[0] === 0xfe && buf[1] === 0xff) return Buffer.from(buf.subarray(2)).swap16().toString("utf16le");
  return buf.toString("utf8").replace(/^\uFEFF/, ""); // UTF-8 BOM
}

/** 한 줄을 {key, value}로. 주석·빈 줄은 null, "=" 없는 줄은 {key:null}. */
function parseLine(raw) {
  const line = raw.trim();
  if (!line || line.startsWith("#")) return null;
  const eq = line.indexOf("=");
  if (eq < 1) return { key: null, value: line };
  return {
    key: line.slice(0, eq).trim().replace(/^export\s+/, ""),
    value: line.slice(eq + 1).trim().replace(/^(["'])(.*)\1$/, "$2"),
  };
}

/** 키 값을 숨긴 채 줄마다 이름과 값 글자수를 돌려준다. */
export function describeEnv(text) {
  return text.split(/\r?\n/).map(parseLine).filter(Boolean).map((p) => ({ key: p.key, length: p.value.length }));
}

/** .env 내용에 값을 넣는다. 빈 값은 무시해 기존 값을 지킨다. */
export function setEnvText(text, updates) {
  const left = Object.fromEntries(Object.entries(updates).filter(([, v]) => v));
  const lines = text.split(/\r?\n/);
  if (lines.at(-1) === "") lines.pop();
  const out = lines.map((raw) => {
    const p = parseLine(raw);
    if (!p?.key || !(p.key in left)) return raw;
    const v = left[p.key];
    delete left[p.key];
    return `${p.key}=${v}`;
  });
  for (const [k, v] of Object.entries(left)) out.push(`${k}=${v}`);
  return out.join("\n") + "\n";
}

/**
 * dir/.env를 읽어 env에 채운다. 이미 값이 있는 변수는 그대로 둔다.
 * 반환: { file: 읽은 경로|null, keys: 채운 변수 이름, lines: 줄 상태(describeEnv), warning?: 안내 문구 }
 */
export function loadEnv(dir = process.cwd(), env = process.env) {
  const file = join(dir, ".env");
  if (!existsSync(file)) {
    const txt = [".env.txt", "env.txt", ".env.env"].find((n) => existsSync(join(dir, n)));
    return {
      file: null,
      keys: [],
      warning: txt
        ? `.env 파일이 없고 "${txt}"가 있습니다. 파일 이름을 .env로 바꾸세요.`
        : ".env 파일이 없습니다. .env.example을 복사해 .env를 만드세요.",
    };
  }
  const text = decode(readFileSync(file));
  const keys = [];
  for (const p of text.split(/\r?\n/).map(parseLine)) {
    if (!p?.key || !p.value || env[p.key]) continue;
    env[p.key] = p.value;
    keys.push(p.key);
  }
  return { file, keys, lines: describeEnv(text) };
}
