"use client";

// The learner's lesson progress, saved in the browser under "appmind.progress".

import { useCallback, useMemo } from "react";
import { LESSONS, type Lesson } from "./curriculum";
import type { Platform } from "./profile";
import { useStored } from "./use-stored";

export const PROGRESS_KEY = "appmind.progress";

export type Progress = {
  /** Completed lesson ids, in the order they were finished. */
  completed: string[];
  /** Best quiz score per lesson, 0–100. */
  quizScores: Record<string, number>;
  /** Code lab text per lesson and platform; key is "<lessonId>:<platform>". */
  code: Record<string, string>;
  /** Ticked "done when" items per lesson (indexes into lab.checks). */
  checks: Record<string, number[]>;
  /** Days with learning activity, as local "YYYY-MM-DD". */
  activeDays: string[];
  /** Reading sections seen per lesson (indexes into lesson.sections). Optional: added later. */
  read?: Record<string, number[]>;
  /** Last "Check my code" result per lesson: which checks passed and when. Optional: added later. */
  labRuns?: Record<string, { passed: number[]; at: string }>;
};

export const EMPTY_PROGRESS: Progress = { completed: [], quizScores: {}, code: {}, checks: {}, activeDays: [], read: {}, labRuns: {} };

/** Local date as YYYY-MM-DD (not UTC, so "today" matches the learner's clock). */
export function dayKey(d = new Date()): string {
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day}`;
}

export function codeKey(lessonId: string, platform: Platform) {
  return `${lessonId}:${platform}`;
}

/** Consecutive active days ending today, or ending yesterday if today has no activity yet. */
export function computeStreak(activeDays: readonly string[], now = new Date()): number {
  const days = new Set(activeDays);
  const cursor = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (!days.has(dayKey(cursor))) cursor.setDate(cursor.getDate() - 1);
  let streak = 0;
  while (days.has(dayKey(cursor))) {
    streak++;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

// Older or hand-edited data may miss fields; fill them in.
function normalize(p: Partial<Progress> | null | undefined): Progress {
  return {
    completed: p?.completed ?? [],
    quizScores: p?.quizScores ?? {},
    code: p?.code ?? {},
    checks: p?.checks ?? {},
    activeDays: p?.activeDays ?? [],
    read: p?.read ?? {},
    labRuns: p?.labRuns ?? {},
  };
}

/**
 * How far the learner is inside one lesson, 0–100: reading counts 40%, the lab checklist 40%
 * and the quiz 20% (a finished lesson is always 100).
 */
export function lessonProgress(p: Progress, lesson: Lesson): number {
  if (p.completed.includes(lesson.id)) return 100;
  const read = Math.min(1, (p.read?.[lesson.id]?.length ?? 0) / Math.max(1, lesson.sections.length));
  const lab = Math.min(1, (p.checks[lesson.id]?.length ?? 0) / Math.max(1, lesson.lab.checks.length));
  const quiz = (p.quizScores[lesson.id] ?? 0) > 0 ? 1 : 0;
  return Math.round((read * 0.4 + lab * 0.4 + quiz * 0.2) * 100);
}

/** True once the learner has done anything in the lesson (read, saved code, ticked a check). */
export function lessonStarted(p: Progress, lessonId: string): boolean {
  return (
    (p.read?.[lessonId]?.length ?? 0) > 0 ||
    (p.checks[lessonId]?.length ?? 0) > 0 ||
    Object.keys(p.code).some((k) => k.startsWith(`${lessonId}:`))
  );
}

/** Result of the optional skill check in onboarding (written by the onboarding flow). */
export const SKILLCHECK_KEY = "appmind.skillcheck";
export type SkillCheck = { known: string[]; score: number; total: number; takenAt: string };

/** Lesson ids the learner already showed they know in the onboarding skill check. */
export function useKnownLessons(): string[] {
  const [check] = useStored<SkillCheck | null>(SKILLCHECK_KEY, null);
  return useMemo(() => (Array.isArray(check?.known) ? check.known : []), [check]);
}

function withToday(days: string[]): string[] {
  const today = dayKey();
  return days.includes(today) ? days : [...days, today];
}

export function useProgress() {
  const [raw, setRaw, loaded] = useStored<Progress>(PROGRESS_KEY, EMPTY_PROGRESS);
  const progress = useMemo(() => normalize(raw), [raw]);

  const update = useCallback((fn: (p: Progress) => Progress) => setRaw((prev) => fn(normalize(prev))), [setRaw]);

  /** Records the lesson as done with its quiz score (keeps the best score) and marks today active. */
  const completeLesson = useCallback(
    (id: string, score: number) =>
      update((p) => ({
        ...p,
        completed: p.completed.includes(id) ? p.completed : [...p.completed, id],
        quizScores: { ...p.quizScores, [id]: Math.max(score, p.quizScores[id] ?? 0) },
        activeDays: withToday(p.activeDays),
      })),
    [update],
  );

  const saveCode = useCallback(
    (id: string, platform: Platform, text: string) =>
      update((p) => ({ ...p, code: { ...p.code, [codeKey(id, platform)]: text } })),
    [update],
  );

  /** Forget saved code so the lab shows the starter again. */
  const resetCode = useCallback(
    (id: string, platform: Platform) =>
      update((p) => {
        const code = { ...p.code };
        delete code[codeKey(id, platform)];
        return { ...p, code };
      }),
    [update],
  );

  const toggleCheck = useCallback(
    (id: string, index: number) =>
      update((p) => {
        const current = p.checks[id] ?? [];
        const next = current.includes(index) ? current.filter((i) => i !== index) : [...current, index].sort((a, b) => a - b);
        return { ...p, checks: { ...p.checks, [id]: next }, activeDays: withToday(p.activeDays) };
      }),
    [update],
  );

  /** Remembers that a reading section was seen. */
  const markRead = useCallback(
    (id: string, index: number) =>
      update((p) => {
        const current = p.read?.[id] ?? [];
        if (current.includes(index)) return p;
        return { ...p, read: { ...p.read, [id]: [...current, index].sort((a, b) => a - b) }, activeDays: withToday(p.activeDays) };
      }),
    [update],
  );

  /** Saves a "Check my code" run and ticks the checks that passed (keeps ticks the learner set by hand). */
  const saveLabRun = useCallback(
    (id: string, passed: number[]) =>
      update((p) => {
        const ticked = Array.from(new Set([...(p.checks[id] ?? []), ...passed])).sort((a, b) => a - b);
        return {
          ...p,
          checks: { ...p.checks, [id]: ticked },
          labRuns: { ...p.labRuns, [id]: { passed, at: new Date().toISOString() } },
          activeDays: withToday(p.activeDays),
        };
      }),
    [update],
  );

  const markActiveToday = useCallback(() => update((p) => ({ ...p, activeDays: withToday(p.activeDays) })), [update]);

  const resetProgress = useCallback(() => setRaw(EMPTY_PROGRESS), [setRaw]);

  // Only count ids that exist in the course (old ids are ignored).
  const doneCount = LESSONS.filter((l) => progress.completed.includes(l.id)).length;
  const percent = Math.round((doneCount / LESSONS.length) * 100);
  const streak = computeStreak(progress.activeDays);

  return {
    progress,
    loaded,
    doneCount,
    total: LESSONS.length,
    percent,
    streak,
    isDone: (id: string) => progress.completed.includes(id),
    completeLesson,
    saveCode,
    resetCode,
    toggleCheck,
    markRead,
    saveLabRun,
    markActiveToday,
    resetProgress,
  };
}
