const pad = (n) => String(n).padStart(2, "0");
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export function meetingFilename(date, topic) {
  const slug = topic
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40)
    .replace(/-+$/, "");
  return `${ymd(date)}-${slug || "meeting"}.md`;
}

function turnBody(t) {
  if (t.text) return t.text;
  if (t.skipped) return "_(건너뜀)_";
  return `_(오류: ${t.error})_`;
}

export function toMarkdown(meeting, date) {
  const out = [`# ${meeting.topic}`, `- 날짜: ${ymd(date)}`, ""];
  meeting.rounds.forEach((turns, i) => {
    out.push(`## ${i + 1}라운드`, "");
    for (const t of turns) out.push(`### ${t.role ? `${t.name} (${t.role})` : t.name}`, "", turnBody(t), "");
  });
  out.push("## 진행자 정리", "");
  if (meeting.summary) out.push(meeting.summary);
  else out.push(meeting.summaryError ? `_(정리 실패: ${meeting.summaryError})_` : "_(답한 참석자가 없어 정리하지 않았습니다)_");
  return out.join("\n") + "\n";
}
