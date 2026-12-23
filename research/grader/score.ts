// Turns grader decisions into numbers. Pure functions, tested in tests/score.test.ts.

export type Judged = {
  id: string;
  lesson: string;
  platform: string;
  variant: "correct" | "flawed";
  /** Checklist index of each judged item. */
  items: number[];
  /** True answer per checklist item, and what the grader said. */
  expected: boolean[];
  predicted: boolean[];
};

export type Counts = { items: number; done: number; notDone: number; agree: number; falseFail: number; falsePass: number };

export function count(list: Judged[]): Counts {
  const c: Counts = { items: 0, done: 0, notDone: 0, agree: 0, falseFail: 0, falsePass: 0 };
  for (const j of list) {
    j.expected.forEach((want, i) => {
      const got = j.predicted[i] ?? false;
      c.items++;
      if (want) c.done++;
      else c.notDone++;
      if (want === got) c.agree++;
      else if (want) c.falseFail++;
      else c.falsePass++;
    });
  }
  return c;
}

const ratio = (a: number, b: number) => (b ? a / b : 0);
const round = (x: number) => Math.round(x * 1000) / 1000;

/** Agreement corrected for chance (Cohen's kappa). */
export function kappa(c: Counts): number {
  const saidDone = c.done - c.falseFail + c.falsePass;
  const chance = ratio(saidDone, c.items) * ratio(c.done, c.items) + ratio(c.items - saidDone, c.items) * ratio(c.notDone, c.items);
  return chance === 1 ? 0 : (ratio(c.agree, c.items) - chance) / (1 - chance);
}

/** Small seeded random generator, so the confidence interval is the same on every run. */
function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 95% bootstrap interval for accuracy. Resamples whole submissions, because items in one submission are related. */
export function accuracyInterval(list: Judged[], rounds = 2000): [number, number] {
  if (!list.length) return [0, 0];
  const random = seeded(42);
  const values = Array.from({ length: rounds }, () => {
    const c = count(Array.from({ length: list.length }, () => list[Math.floor(random() * list.length)]));
    return ratio(c.agree, c.items);
  }).sort((a, b) => a - b);
  return [round(values[Math.floor(rounds * 0.025)]), round(values[Math.floor(rounds * 0.975)])];
}

export function score(list: Judged[]) {
  const summary = (part: Judged[]) => {
    const c = count(part);
    return { ...c, accuracy: round(ratio(c.agree, c.items)), falseFailRate: round(ratio(c.falseFail, c.done)), falsePassRate: round(ratio(c.falsePass, c.notDone)) };
  };
  const correct = list.filter((j) => j.variant === "correct");
  const flawed = list.filter((j) => j.variant === "flawed");
  const all = count(list);
  const group = (key: "platform" | "lesson") =>
    Object.fromEntries([...new Set(list.map((j) => j[key]))].map((k) => [k, summary(list.filter((j) => j[key] === k))]));
  return {
    submissions: list.length,
    ...summary(list),
    accuracy95: accuracyInterval(list),
    kappa: round(kappa(all)),
    /** What you'd score by always answering "done". */
    baselineAccuracy: round(ratio(all.done, all.items)),
    correctFullyPassed: { n: correct.filter((j) => j.predicted.every(Boolean)).length, of: correct.length },
    flawedCaught: { n: flawed.filter((j) => j.expected.some((want, i) => !want && !j.predicted[i])).length, of: flawed.length },
    byPlatform: group("platform"),
    byLesson: group("lesson"),
    errors: list.flatMap((j) =>
      j.expected.flatMap((want, i) => (want === (j.predicted[i] ?? false) ? [] : [{ id: j.id, item: j.items[i], kind: want ? "false fail" : "false pass" }])),
    ),
  };
}
