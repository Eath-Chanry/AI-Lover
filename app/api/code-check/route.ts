// "Check my code": reads the learner's code against each "done when" item.
// With ANTHROPIC_API_KEY, Claude reads the code. Without it, simple pattern rules written for each lab
// (lib/lab-rules.ts) or daily challenge (lib/daily-challenge.ts) are used and the reply has demo: true.
// Nothing is compiled or run in either mode.
//
// POST { lessonId?, challengeId?, task?, checks: string[], code, platform, explain?, language? }
// → { results: [{ check, pass, note }], summary, demo }

import { NextResponse } from "next/server";
import { askClaude, clean, extractJson } from "@/lib/ai";
import { aiStyleNote } from "@/lib/ai-style";
import { runRules, summarize, type CheckResult, type CheckRules } from "@/lib/code-check";
import { getLesson } from "@/lib/curriculum";
import { challengeById } from "@/lib/daily-challenge";
import { LAB_RULES } from "@/lib/lab-rules";
import { PLATFORMS, type Platform } from "@/lib/profile";
import { limitAi, readJson, tooLarge } from "@/lib/rate-limit";

type Body = {
  lessonId?: string;
  challengeId?: string;
  task?: string;
  checks?: unknown;
  code?: string;
  platform?: string;
  explain?: string;
  language?: string;
};

const PLATFORM_IDS = Object.keys(PLATFORMS) as Platform[];

const SYSTEM = `You check a beginner's mobile code against a short "done when" checklist for AppMind Academy.
You cannot run or compile the code: read it carefully, like a kind senior developer reviewing a pull request.
For each checklist item decide if the code clearly does it (pass: true) or not yet (pass: false).
Be fair: accept any correct approach, not only the one in the task. Ignore code in comments.
Each note is one short sentence: say what you saw, or give a hint for what is missing (never paste the full answer).
Reply with JSON only, in this exact shape:
{"results":[{"check":"<the item, copied>","pass":true,"note":"..."}],"summary":"<one or two sentences>"}`;

export async function POST(req: Request) {
  const blocked = tooLarge(req, 300_000) ?? limitAi(req);
  if (blocked) return blocked;
  let body: Body;
  try {
    const parsed = await readJson(req, 300_000);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("bad body");
    body = parsed as Body;
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const code = typeof body.code === "string" ? body.code.slice(0, 20_000) : "";
  if (!code.trim()) return NextResponse.json({ error: "There is no code to check yet." }, { status: 400 });
  const platform = PLATFORM_IDS.includes(body.platform as Platform) ? (body.platform as Platform) : null;
  if (!platform) return NextResponse.json({ error: "Unknown platform." }, { status: 400 });

  // Known lab or challenge: use our own task and checklist (the browser's copy is only a fallback).
  const lesson = body.lessonId ? getLesson(clean(body.lessonId, 10)) : undefined;
  const challenge = !lesson && body.challengeId ? challengeById(clean(body.challengeId, 60)) : undefined;
  const clientChecks = Array.isArray(body.checks)
    ? body.checks.filter((c): c is string => typeof c === "string" && !!c.trim()).slice(0, 12).map((c) => c.trim().slice(0, 300))
    : [];
  const checks = lesson?.lab.checks ?? challenge?.checks ?? clientChecks;
  if (!checks.length) return NextResponse.json({ error: "Please send at least one check." }, { status: 400 });
  const task = lesson?.lab.task ?? challenge?.task ?? clean(body.task, 2000);
  const starter = lesson?.lab.starter[platform] ?? challenge?.starter[platform];
  const rules: CheckRules[] | undefined = lesson ? LAB_RULES[lesson.id] : challenge?.rules;

  const system = [
    SYSTEM,
    aiStyleNote(clean(body.explain, 10), clean(body.language, 5)),
    "Keep the JSON keys and the copied checklist items in English.",
  ].join("\n");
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

  if (!result) {
    const results = runRules(checks, rules, platform, code, starter);
    return NextResponse.json({ results, summary: summarize(results, code), demo: true });
  }
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: 502 });

  const parsed = extractJson<{ results?: { check?: unknown; pass?: unknown; note?: unknown }[]; summary?: unknown }>(result.text);
  if (!parsed || !Array.isArray(parsed.results)) {
    return NextResponse.json({ error: "The AI's answer was not in the expected format. Please try again." }, { status: 502 });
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
  const summary = typeof parsed.summary === "string" && parsed.summary.trim() ? parsed.summary.trim().slice(0, 500) : summarize(results, code);
  return NextResponse.json({ results, summary, demo: false });
}
