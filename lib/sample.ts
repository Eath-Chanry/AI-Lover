"use client";

// "Look around with a sample learner": fills the browser with made-up progress so a visitor
// (for example a teacher or reviewer) sees every page working without two weeks of study.
// Only offered when there is no saved plan. Anything already in the browser is backed up first
// and put back when the visitor leaves the sample, so real work is never lost.
// A banner on every page says the data is a sample (components/sample-banner.tsx).

import { getLesson, LESSONS, lessonNumber } from "./curriculum";
import { addDays, FLASHCARDS_KEY, cardsForLesson, type FlashcardState } from "./flashcards";
import { ACTIVITY_KEY } from "./activity";
import { EVALS_KEY, TEMPLATES } from "./evals";
import { PROFILE_KEY, type Profile } from "./profile";
import { codeKey, dayKey, PROGRESS_KEY, type Progress } from "./progress";
import { BRIEFS, projectFromBrief, PROJECTS_KEY } from "./projects";
import { NAME_KEY } from "./settings";
import { writeStored } from "./use-stored";
import { XP_FOR, XP_KEY, type XpEvent, type XpKind } from "./xp";

export const SAMPLE_KEY = "appmind.sample";
export type SampleState = { backup: Record<string, string> };

/** Comfort settings and community posts (their delete tokens) belong to the visitor: never touched. */
const isOwn = (k: string) => k === "appmind.settings" || k.startsWith("appmind.community.");
const sampleKeys = () => Object.keys(localStorage).filter((k) => k.startsWith("appmind.") && !isOwn(k));

/** Finished lessons: [id, quiz score, days ago]. The weak score in 1-2 makes the coach suggest a review. */
const FINISHED: [string, number, number][] = [
  ["1-1", 100, 12],
  ["1-2", 67, 9],
  ["1-3", 100, 4],
  ["2-1", 100, 2],
];
const CURRENT = "2-2";
/** The sample learner's half-finished lab: Stop works, but the " (stopped)" note is still missing. */
export const CURRENT_CODE = (getLesson(CURRENT)?.lab.starter.flutter ?? "")
  .replace(/^ *\/\/ TODO: cancel _sub.*$/m, "    _sub?.cancel();\n    setState(() => _sub = null);")
  .replace(
    /^ *\/\/ TODO: show a 'Stop'.*\n.*FilledButton.*$/m,
    "        _streaming\n            ? FilledButton(onPressed: _stop, child: const Text('Stop'))\n            : FilledButton(onPressed: _start, child: const Text('Ask')),",
  );
/** Checklist items that code passes (tests/learning.test.ts keeps this true). */
export const CURRENT_PASSED = [0, 1, 3];

function at(daysAgo: number): Date {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return d;
}

export function hasProfile(): boolean {
  try {
    return Boolean(JSON.parse(localStorage.getItem(PROFILE_KEY) || "null"));
  } catch {
    return false;
  }
}

/** Loads the sample learner. Returns false (and changes nothing) when a plan is already saved. */
export function loadSample(): boolean {
  if (hasProfile()) return false;
  const backup = Object.fromEntries(sampleKeys().map((k) => [k, localStorage.getItem(k) ?? ""]));
  const today = dayKey();
  const profile: Profile = { goal: "school", platform: "flutter", aiLevel: "some", hours: 5, createdAt: at(16).toISOString() };

  const checks: Progress["checks"] = { [CURRENT]: CURRENT_PASSED };
  const read: Progress["read"] = {};
  for (const l of LESSONS) {
    if (FINISHED.some(([id]) => id === l.id)) checks[l.id] = l.lab.checks.map((_, i) => i);
    if (l.id === CURRENT || checks[l.id]?.length) read[l.id] = l.sections.map((_, i) => i);
  }
  const progress: Progress = {
    completed: FINISHED.map(([id]) => id),
    quizScores: Object.fromEntries(FINISHED.map(([id, score]) => [id, score])),
    code: { [codeKey(CURRENT, "flutter")]: CURRENT_CODE },
    checks,
    activeDays: [12, 9, 4, 3, 2, 1, 0].map((n) => dayKey(at(n))),
    read,
    labRuns: { [CURRENT]: { passed: CURRENT_PASSED, at: at(1).toISOString() } },
  };

  const events: XpEvent[] = [];
  const add = (kind: XpKind, note: string, key: string, daysAgo: number) =>
    events.push({ id: `sample-${events.length}`, at: at(daysAgo).toISOString(), day: dayKey(at(daysAgo)), kind, xp: XP_FOR[kind], note, key });
  for (const [id, , ago] of FINISHED) {
    add("lesson", `Finished lesson ${lessonNumber(id)}`, `lesson:${id}`, ago);
    add("lab", `Code lab ${lessonNumber(id)} passed`, `lab:${id}`, ago);
    add("quiz", `Passed quiz ${lessonNumber(id)}`, `quiz:${id}`, ago);
  }

  // Older cards have moved up the boxes; cards from the newest lesson are still new.
  const cards: FlashcardState["cards"] = {};
  FINISHED.slice(0, 3).forEach(([id], i) =>
    cardsForLesson(id).forEach((c, j) => {
      const box = Math.max(1, 3 - i - (j % 2));
      cards[c.id] = { box, due: addDays(today, j === 0 ? 0 : box), reviews: box };
    }),
  );

  const minutes = [35, 22, 41, 18, 0, 30, 0, 25];
  const seconds = Object.fromEntries(minutes.map((m, i) => [dayKey(at(i)), m * 60]));

  writeStored<SampleState>(SAMPLE_KEY, { backup });
  writeStored(NAME_KEY, "Dara");
  writeStored(PROGRESS_KEY, progress);
  writeStored(XP_KEY, { events });
  writeStored(FLASHCARDS_KEY, { cards, sessions: [] });
  writeStored(ACTIVITY_KEY, { seconds });
  // One project and one set of AI test cases, ready to run.
  writeStored(PROJECTS_KEY, BRIEFS.filter((b) => b.key === "study-rag").map((b) => projectFromBrief(b, "flutter")));
  writeStored(EVALS_KEY, TEMPLATES.filter((t) => t.key === "study").map((t) => t.make()));
  writeStored("appmind.home.simple", false); // show the charts and stats too
  writeStored(PROFILE_KEY, profile);
  return true;
}

/** Leaves the sample: removes it and anything done in it, then restores what was there before. */
export function clearSample() {
  let backup: Record<string, string> = {};
  try {
    backup = (JSON.parse(localStorage.getItem(SAMPLE_KEY) || "null") as SampleState | null)?.backup ?? {};
  } catch {
    /* unreadable backup: nothing to restore */
  }
  const keys = new Set([...sampleKeys(), ...Object.keys(backup)]);
  for (const k of keys) {
    if (k in backup) localStorage.setItem(k, backup[k]);
    else localStorage.removeItem(k);
    window.dispatchEvent(new CustomEvent("appmind:stored", { detail: k }));
  }
}
