// Claude as the code checker: reads the code against each "done when" item.
// Used by /api/code-check, and by research/grader/run.ts so the experiment tests the same prompt learners get.

import { askClaude, extractJson } from "./ai";
import { aiStyleNote } from "./ai-style";
import type { CheckResult } from "./code-check";
import { PLATFORMS, type Platform } from "./profile";

const SYSTEM = `You check a beginner's mobile code against a short "done when" checklist for AppMind Academy.
You cannot run or compile the code: read it carefully, like a kind senior developer reviewing a pull request.
For each checklist item decide if the code clearly does it (pass: true) or not yet (pass: false).
Be fair: accept any correct approach, not only the one in the task. Ignore code in comments.
Each note is one short sentence: say what you saw, or give a hint for what is missing (never paste the full answer).
Reply with JSON only, in this exact shape:
{"results":[{"check":"<the item, copied>","pass":true,"note":"..."}],"summary":"<one or two sentences>"}`;

type Input = { checks: string[]; task: string; starter?: string; code: string; platform: Platform; explain?: string; language?: string };
type Graded = { ok: true; results: CheckResult[]; summary: string } | { ok: false; error: string };

/** Returns null when there is no API key. */
export async function gradeWithAi({ checks, task, starter, code, platform, explain = "", language = "" }: Input): Promise<Graded | null> {
  const system = [SYSTEM, aiStyleNote(explain, language), "Keep the JSON keys and the copied checklist items in English."].join("\n");
  const prompt = [
    `Platform: ${PLATFORMS[platform].name} (${PLATFORMS[platform].lang})`,
    task ? `Task: ${task}` : "",
    "Checklist:",
    ...checks.map((c, i) => `${i + 1}. ${c}`),
    starter ? `\nThe starter code they began with:\n\`\`\`\n${starter}\n\`\`\`` : "",
    `\nThe learner's code now:\n\`\`\`\n${code}\n\`\`\``,
  ]
    .filter(Boolean)
    .join("\n");

  const result = await askClaude({ system, messages: [{ role: "user", content: prompt }], maxTokens: 900, temperature: 0 });
  if (!result) return null;
  if (!result.ok) return { ok: false, error: result.error };

  const parsed = extractJson<{ results?: { check?: unknown; pass?: unknown; note?: unknown }[]; summary?: unknown }>(result.text);
  if (!parsed || !Array.isArray(parsed.results)) {
    return { ok: false, error: "The AI's answer was not in the expected format. Please try again." };
  }
  // Keep our own checklist order and wording; take pass/note from the AI by position.
  const results: CheckResult[] = checks.map((check, i) => {
    const r = parsed.results![i] ?? {};
    return {
      check,
      pass: r.pass === true,
      note: typeof r.note === "string" && r.note.trim() ? r.note.trim().slice(0, 300) : r.pass === true ? "Looks done." : "Not done yet.",
    };
  });
  return { ok: true, results, summary: typeof parsed.summary === "string" ? parsed.summary.trim().slice(0, 500) : "" };
}
