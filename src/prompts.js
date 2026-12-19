const label = (t) => (t.role ? `${t.name} (${t.role})` : t.name);

export function participantSystem(p) {
  return [
    `당신은 여러 AI가 함께하는 원탁회의에 "${p.name}"(으)로 참석했습니다.`,
    p.role ? `당신의 역할: ${p.role}` : "",
    "한국어로 답하세요. 핵심부터, 근거와 함께, 600자 안팎으로 씁니다.",
    "다른 참석자에게 무조건 동의하지 마세요. 동의할 때도 이유를 밝히고, 틀렸다고 보면 분명히 반박하세요.",
  ].filter(Boolean).join("\n");
}

export function firstRoundPrompt(topic) {
  return `안건:\n${topic}\n\n이 안건에 대한 당신의 의견을 말해 주세요.`;
}

/** 2라운드 이후: 자기 이전 답과 다른 참석자 답을 보여 준다. */
export function laterRoundPrompt(topic, self, prevTurns) {
  const mine = prevTurns.find((t) => t.name === self.name && t.text);
  const others = prevTurns.filter((t) => t.name !== self.name && t.text);
  return [
    `안건:\n${topic}`,
    `[당신의 이전 답]\n${mine ? mine.text : "(이전 라운드에 답하지 않았습니다)"}`,
    `[다른 참석자들의 답]\n${others.map((t) => `### ${label(t)}\n${t.text}`).join("\n\n") || "(없음)"}`,
    "다른 참석자의 의견에 동의·반박·보완하고, 당신의 입장을 다시 정리하세요. 이전 답에서 바뀐 점이 있으면 무엇이 왜 바뀌었는지 밝히세요.",
  ].join("\n\n");
}

export const moderatorSystem =
  "당신은 여러 AI가 참석한 원탁회의의 진행자입니다. 참석자 발언을 공정하게 요약하고, 특정 참석자 편을 들지 않습니다. 한국어로 씁니다.";

export function moderatorPrompt(topic, rounds) {
  const body = rounds
    .map((turns, i) => `## ${i + 1}라운드\n` + turns.filter((t) => t.text).map((t) => `### ${label(t)}\n${t.text}`).join("\n\n"))
    .join("\n\n");
  return [
    `안건:\n${topic}`,
    body,
    "위 회의를 다음 제목으로 정리하세요.\n## 합의된 점\n## 쟁점 (누가 어떤 입장인지)\n## 최종 권고\n## 남은 질문",
  ].join("\n\n");
}
