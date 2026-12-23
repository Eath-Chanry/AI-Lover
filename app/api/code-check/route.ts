// "Check my code": reads the learner's code against each "done when" item.
// With ANTHROPIC_API_KEY, Claude reads the code. Without it, simple pattern rules written for each lab
// (lib/lab-rules.ts) or daily challenge (lib/daily-challenge.ts) are used and the reply has demo: true.
// Nothing is compiled or run in either mode.
//
// POST { lessonId?, challengeId?, task?, checks: string[], code, platform, explain?, language? }
// → { results: [{ check, pass, note }], summary, demo }

import { NextResponse } from "next/server";
import { clean } from "@/lib/ai";
import { gradeWithAi } from "@/lib/ai-grader";
import { runRules, summarize, type CheckRules } from "@/lib/code-check";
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

  const graded = await gradeWithAi({ checks, task, starter, code, platform, explain: clean(body.explain, 10), language: clean(body.language, 5) });

  if (!graded) {
    const results = runRules(checks, rules, platform, code, starter);
    return NextResponse.json({ results, summary: summarize(results, code), demo: true });
  }
  if (!graded.ok) return NextResponse.json({ error: graded.error }, { status: 502 });
  return NextResponse.json({ results: graded.results, summary: graded.summary || summarize(graded.results, code), demo: false });
}
