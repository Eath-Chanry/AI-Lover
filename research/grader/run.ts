// How well does the code grader judge learners' code?
//   npm run research:grader            scores the rule-based grader (free, no key, same result every time)
//   npm run research:grader -- --ai    also scores Claude (needs ANTHROPIC_API_KEY; costs money)
//
// Reads research/grader/submissions/<platform>/labels.json and writes results.json.
// Method, limits and how the labels were made: research/grader/README.md

import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { aiModel } from "../../lib/ai";
import { gradeWithAi } from "../../lib/ai-grader";
import { runRules } from "../../lib/code-check";
import { getLesson } from "../../lib/curriculum";
import { LAB_RULES } from "../../lib/lab-rules";
import type { Platform } from "../../lib/profile";
import { score, type Judged } from "./score";

type Label = { lesson: string; platform: Platform; variant: "correct" | "flawed"; file: string; expected: boolean[]; mistake: string };

const DIR = path.join(process.cwd(), "research", "grader");
/**
 * Left out of the scores, decided before the first run: "you ran the tests and they pass"
 * can't be judged by reading code, for a person or a program. Lesson id → item indexes.
 */
const EXCLUDED: Record<string, number[]> = { "3-3": [3] };

const PLATFORMS: Platform[] = ["ios", "android", "flutter", "rn"];

const labels = PLATFORMS.flatMap((p) => JSON.parse(readFileSync(path.join(DIR, "submissions", p, "labels.json"), "utf8")) as Label[]);

function load(l: Label) {
  const lesson = getLesson(l.lesson);
  if (!lesson) throw new Error(`Unknown lesson ${l.lesson}`);
  if (l.expected.length !== lesson.lab.checks.length) throw new Error(`Wrong label count: ${l.platform}/${l.file}`);
  return { lab: lesson.lab, code: readFileSync(path.join(DIR, "submissions", l.platform, l.file), "utf8") };
}

/** Drops excluded items; `items` keeps the original indexes so errors point at the right checklist line. */
function judged(l: Label, predicted: boolean[]): Judged {
  const items = l.expected.map((_, i) => i).filter((i) => !EXCLUDED[l.lesson]?.includes(i));
  return {
    id: `${l.platform}/${l.file.replace(".txt", "")}`,
    lesson: l.lesson,
    platform: l.platform,
    variant: l.variant,
    items,
    expected: items.map((i) => l.expected[i]),
    predicted: items.map((i) => predicted[i] ?? false),
  };
}

const rules: Judged[] = labels.map((l) => {
  const { lab, code } = load(l);
  return judged(l, runRules(lab.checks, LAB_RULES[l.lesson], l.platform, code, lab.starter[l.platform]).map((r) => r.pass));
});

async function judgeWithAi(): Promise<Judged[]> {
  const out: Judged[] = [];
  const queue = [...labels];
  await Promise.all(
    Array.from({ length: 4 }, async () => {
      for (let l = queue.shift(); l; l = queue.shift()) {
        const { lab, code } = load(l);
        const input = { checks: lab.checks, task: lab.task, starter: lab.starter[l.platform], code, platform: l.platform };
        let r = await gradeWithAi(input);
        if (r && !r.ok) r = await gradeWithAi(input); // one retry
        if (!r) throw new Error("Set ANTHROPIC_API_KEY to score Claude.");
        if (!r.ok) throw new Error(`${l.platform}/${l.file}: ${r.error}`);
        out.push(judged(l, r.results.map((x) => x.pass)));
      }
    }),
  );
  return out;
}

async function main() {
  const file = path.join(DIR, "results.json");
  let previous: { ai?: unknown } = {};
  try {
    previous = JSON.parse(readFileSync(file, "utf8"));
  } catch {
    /* first run */
  }
  const ai = process.argv.includes("--ai") ? { model: aiModel(), ...score(await judgeWithAi()) } : (previous.ai ?? null);
  const results = { rules: score(rules), ai };
  writeFileSync(file, JSON.stringify(results, null, 2) + "\n");
  const { errors, ...summary } = results.rules;
  console.log(JSON.stringify(summary, null, 2));
  console.log(`${errors.length} wrong judgements listed in research/grader/results.json`);
}

void main();
