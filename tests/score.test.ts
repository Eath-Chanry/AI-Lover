import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { getLesson } from "../lib/curriculum";
import { accuracyInterval, count, kappa, score, type Judged } from "../research/grader/score";

const judged = (id: string, expected: boolean[], predicted: boolean[], variant: Judged["variant"] = "correct"): Judged => ({
  id, lesson: "1-1", platform: "flutter", variant, items: expected.map((_, i) => i), expected, predicted,
});

test("counts false fails and false passes separately", () => {
  const c = count([judged("a", [true, true, false, false], [true, false, true, false])]);
  assert.deepEqual(c, { items: 4, done: 2, notDone: 2, agree: 2, falseFail: 1, falsePass: 1 });
});

test("kappa is 1 for perfect agreement and 0 for chance", () => {
  assert.equal(kappa(count([judged("a", [true, false], [true, false])])), 1);
  assert.equal(kappa(count([judged("a", [true, true, false, false], [true, false, true, false])])), 0);
});

test("the interval is repeatable and contains the accuracy", () => {
  const list = Array.from({ length: 20 }, (_, i) => judged(`s${i}`, [true, false], [true, i % 4 === 0]));
  const [lo, hi] = accuracyInterval(list);
  assert.deepEqual(accuracyInterval(list), [lo, hi]);
  const { accuracy } = score(list);
  assert.ok(lo <= accuracy && accuracy <= hi);
});

test("a flawed submission counts as caught only when a real mistake is flagged", () => {
  const caught = judged("a", [true, false], [true, false], "flawed");
  const wrongItem = judged("b", [true, false], [false, true], "flawed");
  assert.deepEqual(score([caught, wrongItem]).flawedCaught, { n: 1, of: 2 });
});

test("the data set is complete and labelled for every checklist item", () => {
  let total = 0;
  for (const p of ["ios", "android", "flutter", "rn"]) {
    const labels = JSON.parse(readFileSync(`research/grader/submissions/${p}/labels.json`, "utf8")) as { lesson: string; variant: string; expected: boolean[]; file: string }[];
    total += labels.length;
    for (const l of labels) {
      assert.equal(l.expected.length, getLesson(l.lesson)!.lab.checks.length, `${p}/${l.file}`);
      assert.equal(l.expected.every(Boolean), l.variant === "correct", `${p}/${l.file}`);
    }
  }
  assert.equal(total, 96);
});
