import OpenAI from "openai";
import Anthropic from "@anthropic-ai/sdk";

export class MissingKeyError extends Error {
  constructor(name, envName) {
    super(`${name}: 환경변수 ${envName}에 API 키가 없습니다`);
    this.name = "MissingKeyError";
  }
}

function requireKey(cfg, env) {
  const key = env[cfg.apiKeyEnv];
  if (!key) throw new MissingKeyError(cfg.name, cfg.apiKeyEnv);
  return key;
}

function openaiAsk(cfg, { env, client, maxTokens }) {
  return async (system, prompt) => {
    const apiKey = requireKey(cfg, env);
    const c = client ?? new OpenAI({ apiKey, baseURL: cfg.baseURL });
    const res = await c.chat.completions.create({
      model: cfg.model,
      max_completion_tokens: maxTokens,
      messages: [
        { role: "system", content: system },
        { role: "user", content: prompt },
      ],
    });
    const text = res.choices?.[0]?.message?.content;
    if (!text) throw new Error(`${cfg.name}: 빈 응답`);
    return text.trim();
  };
}

function anthropicAsk(cfg, { env, client, maxTokens }) {
  return async (system, prompt) => {
    const apiKey = requireKey(cfg, env);
    const c = client ?? new Anthropic({ apiKey, baseURL: cfg.baseURL });
    const res = await c.beta.messages.create({
      model: cfg.model,
      max_tokens: maxTokens,
      output_config: { effort: cfg.effort ?? "medium" },
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      system,
      messages: [{ role: "user", content: prompt }],
    });
    if (res.stop_reason === "refusal") throw new Error(`${cfg.name}: 모델이 답변을 거절했습니다`);
    const text = res.content.filter((b) => b.type === "text").map((b) => b.text).join("");
    if (!text) throw new Error(`${cfg.name}: 빈 응답`);
    return text.trim();
  };
}

function manualAsk(cfg, { input }) {
  return async (system, prompt) => {
    const answer = (await input(cfg, system, prompt)) ?? "";
    return answer.trim() || null; // null = 건너뜀
  };
}

/**
 * 설정 하나로 참석자를 만든다. 참석자는 ask(system, prompt) 하나만 가진다.
 * opts.client / opts.input은 테스트용 주입.
 */
export function createParticipant(cfg, { env = process.env, client, input, maxTokens = 4000 } = {}) {
  const make = { openai: openaiAsk, anthropic: anthropicAsk, manual: manualAsk }[cfg.type];
  return { name: cfg.name, role: cfg.role ?? "", manual: cfg.type === "manual", ask: make(cfg, { env, client, input, maxTokens }) };
}
