// Skill levels and certificates, worked out from real progress (lessons, quiz scores,
// projects). Used by Home (skill levels), My plan (certificate progress) and Career (profile).

import { LESSONS, MODULES, passMark } from "./curriculum";
import { PLATFORMS, type Platform } from "./profile";
import type { Progress } from "./progress";
import type { XpEvent } from "./xp";

export type Skill = { id: string; name: string; value: number; lessons: string[] };

const SKILL_MAP: { id: string; name: (p: Platform) => string; lessons: string[] }[] = [
  { id: "ui", name: (p) => `${PLATFORMS[p].lang} & ${PLATFORMS[p].name} UI`, lessons: ["1-1", "1-3"] },
  { id: "state", name: () => "State management", lessons: ["1-2", "2-2"] },
  { id: "llm", name: () => "LLM APIs & prompting", lessons: ["2-1", "2-2", "2-3"] },
  { id: "ondevice", name: () => "On-device ML", lessons: ["3-1", "3-2"] },
  { id: "testing", name: () => "Testing & release", lessons: ["3-3", "4-1", "4-2", "4-3"] },
];

/** 0–100 per skill: a finished lesson counts its best quiz score (or 70 if no score). */
export function skillLevels(progress: Progress, platform: Platform): Skill[] {
  return SKILL_MAP.map((s) => {
    const known = s.lessons.filter((id) => LESSONS.some((l) => l.id === id));
    const sum = known.reduce(
      (acc, id) => acc + (progress.completed.includes(id) ? (progress.quizScores[id] ?? 70) : 0),
      0,
    );
    return { id: s.id, name: s.name(platform), value: known.length ? Math.round(sum / known.length) : 0, lessons: known };
  });
}

export type Certificate = {
  id: string;
  title: string;
  kind: "module" | "path";
  earned: boolean;
  /** 0–100 */
  percent: number;
  /** ISO date when earned (from XP history), if known */
  earnedAt?: string;
  needs: string[];
};

type ProjectLike = { status: string; published?: boolean };

/**
 * One certificate per finished module, plus the full path certificate, which needs
 * all 4 modules, 2 shipped or published projects, and the final quiz (lesson 4-3) passed.
 */
export function certificates(
  progress: Progress,
  platform: Platform,
  projects: ProjectLike[] = [],
  xpEvents: XpEvent[] = [],
): Certificate[] {
  const doneAt = (lessonId: string) => xpEvents.find((e) => e.key === `lesson:${lessonId}`)?.at;
  const mods: Certificate[] = MODULES.map((m) => {
    const ids = m.lessons.map((l) => l.id);
    const done = ids.filter((id) => progress.completed.includes(id));
    const earned = done.length === ids.length;
    const dates = ids.map(doneAt).filter(Boolean) as string[];
    return {
      id: `module-${m.n}`,
      title: m.n === 1 ? `${PLATFORMS[platform].name} Foundations` : m.title,
      kind: "module",
      earned,
      percent: Math.round((done.length / ids.length) * 100),
      earnedAt: earned && dates.length ? dates.sort().at(-1) : undefined,
      needs: earned ? [] : [`Finish ${ids.length - done.length} more lesson${ids.length - done.length === 1 ? "" : "s"}`],
    };
  });

  const modulesDone = mods.filter((c) => c.earned).length;
  const shipped = projects.filter((p) => p.status === "shipped" || p.published).length;
  const finalLesson = LESSONS.at(-1);
  const finalTotal = finalLesson?.quiz.length ?? 3;
  const finalScore = finalLesson ? progress.quizScores[finalLesson.id] ?? 0 : 0;
  const finalPassed = finalScore >= Math.round((passMark(finalTotal) / finalTotal) * 100);
  const parts = [modulesDone / MODULES.length, Math.min(shipped, 2) / 2, finalPassed ? 1 : 0];
  const weights = [0.6, 0.25, 0.15];
  const percent = Math.round(parts.reduce((s, v, i) => s + v * weights[i], 0) * 100);
  const needs: string[] = [];
  if (modulesDone < MODULES.length) needs.push(`${MODULES.length - modulesDone} module${MODULES.length - modulesDone === 1 ? "" : "s"}`);
  if (shipped < 2) needs.push(`${2 - shipped} project${2 - shipped === 1 ? "" : "s"} shipped`);
  if (!finalPassed) needs.push("final assessment");
  const path: Certificate = {
    id: "path",
    title: `${PLATFORMS[platform].name} + AI Developer`,
    kind: "path",
    earned: needs.length === 0,
    percent,
    needs,
  };
  return [...mods, path];
}
