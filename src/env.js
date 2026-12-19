import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

function decode(buf) {
  if (buf[0] === 0xff && buf[1] === 0xfe) return buf.subarray(2).toString("utf16le"); // 메모장 "유니코드"
  if (buf[0] === 0xfe && buf[1] === 0xff) return Buffer.from(buf.subarray(2)).swap16().toString("utf16le");
  return buf.toString("utf8").replace(/^\uFEFF/, ""); // UTF-8 BOM
}

/**
 * dir/.env를 읽어 env에 채운다. 이미 값이 있는 변수는 그대로 둔다.
 * 반환: { file: 읽은 경로|null, keys: 채운 변수 이름, warning?: 안내 문구 }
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
  const keys = [];
  for (const raw of decode(readFileSync(file)).split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq < 1) continue;
    const key = line.slice(0, eq).trim().replace(/^export\s+/, "");
    const value = line.slice(eq + 1).trim().replace(/^(["'])(.*)\1$/, "$2");
    if (!value || env[key]) continue;
    env[key] = value;
    keys.push(key);
  }
  return { file, keys };
}
