import assert from "node:assert/strict";
import { test } from "node:test";
import { runRules, stripComments } from "../lib/code-check";
import { LESSONS } from "../lib/curriculum";
import { addDays, allCards, dueCards } from "../lib/flashcards";
import { KEY_WORDS } from "../lib/key-words";
import { LAB_RULES } from "../lib/lab-rules";
import { buildPlan } from "../lib/profile";
import { computeStreak, EMPTY_PROGRESS, lessonProgress } from "../lib/progress";
import { hit } from "../lib/rate-limit";
import { CURRENT_CODE, CURRENT_PASSED } from "../lib/sample";

test("every lesson is complete: quiz answers are valid, rules match the checklist, four key words", () => {
  for (const l of LESSONS) {
    for (const q of l.quiz) assert.ok(q.answer >= 0 && q.answer < q.options.length, `${l.id}: ${q.q}`);
    assert.equal(LAB_RULES[l.id].length, l.lab.checks.length, l.id);
    assert.equal(KEY_WORDS[l.id]?.length, 4, l.id);
    for (const w of KEY_WORDS[l.id]) assert.match(w.km, /[\u1780-\u17FF]/, `${l.id}: ${w.term}`);
  }
});

test("starter code never passes its own lab", () => {
  for (const l of LESSONS)
    for (const p of ["ios", "android", "flutter", "rn"] as const) {
      const starter = l.lab.starter[p];
      assert.ok(runRules(l.lab.checks, LAB_RULES[l.id], p, starter, starter).every((r) => !r.pass), `${l.id} ${p}`);
    }
});

test("comments don't count as code, but text in strings does", () => {
  assert.equal(stripComments('a // Button("Stop")\nb /* c */').includes("Stop"), false);
  assert.ok(stripComments('Text("https://example.com")').includes("https://example.com"));
});

test("plans get shorter with more hours, and phases follow each other", () => {
  for (const hours of [2, 5, 10, 20]) {
    const plan = buildPlan({ platform: "ios", aiLevel: "new", hours });
    assert.equal(plan.length, 4);
    const weeks = plan.map((x) => x.weeks.match(/\d+/g)!.map(Number));
    for (let i = 1; i < 4; i++) assert.equal(weeks[i][0], weeks[i - 1].at(-1)! + 1);
  }
});

test("streak survives until the end of today, then breaks", () => {
  const now = new Date(2026, 2, 1); // 1 March: also checks the month change
  assert.equal(computeStreak(["2026-02-27", "2026-02-28"], now), 2);
  assert.equal(computeStreak(["2026-02-26", "2026-02-27"], now), 0);
});

test("only finished lessons make flashcards, and only due cards come back", () => {
  assert.equal(allCards(EMPTY_PROGRESS).length, 0);
  const p = { ...EMPTY_PROGRESS, completed: ["1-1"] };
  const cards = allCards(p);
  assert.ok(cards.length > 1);
  const later = { cards: { [cards[0].id]: { box: 2, due: "2026-01-03", reviews: 1 } }, sessions: [] };
  assert.equal(dueCards(p, later, "2026-01-02").length, cards.length - 1);
  assert.equal(dueCards(p, later, "2026-01-03").length, cards.length);
  assert.equal(addDays("2026-12-31", 1), "2027-01-01");
});

test("lesson progress adds up reading, lab and quiz", () => {
  const l = LESSONS[0];
  assert.equal(lessonProgress(EMPTY_PROGRESS, l), 0);
  assert.equal(lessonProgress({ ...EMPTY_PROGRESS, read: { [l.id]: l.sections.map((_, i) => i) } }, l), 40);
  assert.equal(lessonProgress({ ...EMPTY_PROGRESS, completed: [l.id] }, l), 100);
});

test("the rate limit blocks extra calls and tells people how long to wait", () => {
  assert.equal(hit("t", 2, 10), 0);
  assert.equal(hit("t", 2, 10), 0);
  const wait = hit("t", 2, 10);
  assert.ok(wait > 0 && wait <= 60);
  assert.equal(hit("someone-else", 2, 10), 0);
});

test("the sample learner's ticked items match what the grader says about their code", () => {
  const lab = LESSONS.find((l) => l.id === "2-2")!.lab;
  assert.equal(CURRENT_CODE.includes("TODO"), false);
  const results = runRules(lab.checks, LAB_RULES["2-2"], "flutter", CURRENT_CODE, lab.starter.flutter);
  assert.deepEqual(results.flatMap((r, i) => (r.pass ? [i] : [])), CURRENT_PASSED);
});
