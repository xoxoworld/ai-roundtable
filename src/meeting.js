import { participantSystem, firstRoundPrompt, laterRoundPrompt, moderatorSystem, moderatorPrompt } from "./prompts.js";

async function takeTurn(p, prompt) {
  const base = { name: p.name, role: p.role };
  try {
    const text = await p.ask(participantSystem(p), prompt);
    return text == null ? { ...base, skipped: true } : { ...base, text };
  } catch (err) {
    return { ...base, error: err.message };
  }
}

/**
 * 회의를 진행한다. API 참석자는 동시에, 수동 참석자는 그 뒤 한 명씩 묻는다.
 * 결과의 turn 순서는 participants 순서를 따른다.
 */
export async function runMeeting({ topic, participants, moderator, rounds = 2, onEvent = () => {} }) {
  const done = [];
  for (let r = 0; r < rounds; r++) {
    onEvent({ type: "round", round: r + 1 });
    const promptFor = (p) => (r === 0 ? firstRoundPrompt(topic) : laterRoundPrompt(topic, p, done[r - 1]));
    const turns = new Array(participants.length);
    const report = (i, t) => { turns[i] = t; onEvent({ type: "turn", round: r + 1, turn: t }); };
    await Promise.all(participants.map(async (p, i) => { if (!p.manual) report(i, await takeTurn(p, promptFor(p))); }));
    for (const [i, p] of participants.entries()) if (p.manual) report(i, await takeTurn(p, promptFor(p)));
    done.push(turns);
  }

  const result = { topic, rounds: done, summary: null };
  if (!done.flat().some((t) => t.text)) return result;
  onEvent({ type: "summarizing" });
  try {
    result.summary = await moderator.ask(moderatorSystem, moderatorPrompt(topic, done));
  } catch (err) {
    result.summaryError = err.message;
  }
  return result;
}
