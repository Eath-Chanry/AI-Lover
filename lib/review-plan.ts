"use client";

// Today's extra plan items (short lesson reviews the AI coach suggests), the coach's suggestion
// itself, and the roadmap re-plan (move lessons back when behind, or speed up when ahead).
// All worked out from real progress. Saved in the browser.

import { useCallback } from "react";
import {
  currentWeek,
  expectedDone,
  getLesson,
  LESSONS,
  lessonNumber,
  planWeeks,
  scheduledWeek,
} from "./curriculum";
import type { Profile } from "./profile";
import { dayKey, type Progress } from "./progress";
import { useStored } from "./use-stored";

// ---------------------------------------------------------------------------
// Today's plan: reviews added by the coach
// ---------------------------------------------------------------------------

export const TODAY_KEY = "appmind.today";
type TodayState = { day: string; reviews: string[]; done: string[] };

/** Short reviews added to today's plan. Starts empty every new day. */
export function useTodayPlan() {
  const [raw, setRaw, loaded] = useStored<TodayState | null>(TODAY_KEY, null);
  const today = dayKey();
  const state = raw && raw.day === today ? raw : { day: today, reviews: [], done: [] };

  const fresh = (prev: TodayState | null): TodayState =>
    prev && prev.day === dayKey() ? prev : { day: dayKey(), reviews: [], done: [] };

  const addReview = useCallback(
    (lessonId: string) =>
      setRaw((prev) => {
        const s = fresh(prev);
        return s.reviews.includes(lessonId) ? s : { ...s, reviews: [...s.reviews, lessonId] };
      }),
    [setRaw],
  );

  const markReviewDone = useCallback(
    (lessonId: string) =>
      setRaw((prev) => {
        const s = fresh(prev);
        return {
          ...s,
          reviews: s.reviews.includes(lessonId) ? s.reviews : [...s.reviews, lessonId],
          done: s.done.includes(lessonId) ? s.done : [...s.done, lessonId],
        };
      }),
    [setRaw],
  );

  return { loaded, reviews: state.reviews, done: state.done, addReview, markReviewDone };
}

// ---------------------------------------------------------------------------
// AI coach
// ---------------------------------------------------------------------------

export const COACH_KEY = "appmind.coach";

/** "Not now" hides the coach's suggestion until tomorrow. */
export function useCoachDismissed() {
  const [raw, setRaw] = useStored<{ dismissed?: string }>(COACH_KEY, {});
  const dismissed = raw?.dismissed === dayKey();
  const dismiss = useCallback(() => setRaw({ dismissed: dayKey() }), [setRaw]);
  return [dismissed, dismiss] as const;
}

export type CoachSuggestion =
  | { kind: "review"; lessonId: string; text: string; minutes: number }
  | { kind: "flashcards"; text: string; count: number }
  | { kind: "lab"; lessonId: string; text: string }
  | { kind: "tip"; text: string };

const TIPS = [
  "Aim for short daily sessions instead of one long one. 20 minutes a day beats 2 hours on Sunday.",
  "Never put an AI key in your app. Every lesson in this phase calls AI through your own server.",
  "Before you send any user data to the cloud, ask: could this run on the phone instead?",
  "Pick one AI feature and finish it well. A small, polished app beats a big, half-done one.",
];

/**
 * A real suggestion from the learner's data, most useful first:
 * 1) a finished lesson with a weak quiz score (below 80%) → add a short review,
 * 2) a lesson whose last code check had failing items,
 * 3) flashcards waiting,
 * 4) otherwise a tip for the current phase.
 */
export function coachSuggestion(opts: {
  progress: Progress;
  dueCards: number;
  reviewsToday: string[];
  nextModule: number;
}): CoachSuggestion {
  const { progress, dueCards, reviewsToday, nextModule } = opts;
  const weak = LESSONS.filter(
    (l) => progress.completed.includes(l.id) && (progress.quizScores[l.id] ?? 100) < 80 && !reviewsToday.includes(l.id),
  ).sort((a, b) => (progress.quizScores[a.id] ?? 0) - (progress.quizScores[b.id] ?? 0))[0];
  if (weak) {
    const score = progress.quizScores[weak.id];
    const later = weak.module < 4 ? ` will make Module ${Math.min(4, Math.max(weak.module + 1, nextModule))} easier` : " will help your capstone";
    return {
      kind: "review",
      lessonId: weak.id,
      minutes: 6,
      text: `Your quiz score in Lesson ${lessonNumber(weak.id)} (${weak.title}) was ${score}%. A 6-minute review of its key idea and questions now${later}.`,
    };
  }

  const runs = progress.labRuns ?? {};
  const failing = LESSONS.find((l) => {
    const run = runs[l.id];
    return run && run.passed.length < l.lab.checks.length && !progress.completed.includes(l.id);
  });
  if (failing) {
    const run = runs[failing.id];
    const left = failing.lab.checks.length - run.passed.length;
    return {
      kind: "lab",
      lessonId: failing.id,
      text: `Your last code check in Lesson ${lessonNumber(failing.id)} had ${left} item${left === 1 ? "" : "s"} still open: "${
        failing.lab.checks.find((_, i) => !run.passed.includes(i)) ?? ""
      }". Fix that one next, then run the check again.`,
    };
  }

  if (dueCards >= 5) {
    return {
      kind: "flashcards",
      count: dueCards,
      text: `${dueCards} flashcards from your finished lessons are due. A 5-minute review today helps you remember them for weeks.`,
    };
  }

  return coachTip(nextModule);
}

/** A plain tip for the learner's current phase (used when there is nothing to suggest, or after "Not now"). */
export function coachTip(nextModule: number): CoachSuggestion {
  return { kind: "tip", text: TIPS[Math.max(0, Math.min(3, (nextModule || 4) - 1))] };
}

// ---------------------------------------------------------------------------
// Roadmap pace and re-plan
// ---------------------------------------------------------------------------

export const REPLAN_KEY = "appmind.replan";
/** shift: weeks the remaining schedule was moved back. dismissed: day "Keep as is" was pressed. */
export type Replan = { shift: number; dismissed?: string };

export function useReplan() {
  const [raw, setRaw, loaded] = useStored<Replan>(REPLAN_KEY, { shift: 0 });
  const replan: Replan = { shift: Math.max(0, Math.floor(raw?.shift ?? 0)), dismissed: raw?.dismissed };
  const moveBack = useCallback(
    (weeks: number) => setRaw((prev) => ({ shift: Math.max(0, (prev?.shift ?? 0) + weeks) })),
    [setRaw],
  );
  const resetShift = useCallback(() => setRaw({ shift: 0 }), [setRaw]);
  const keep = useCallback(() => setRaw((prev) => ({ shift: prev?.shift ?? 0, dismissed: dayKey() })), [setRaw]);
  return { loaded, replan, moveBack, resetShift, keep, keptToday: replan.dismissed === dayKey() };
}

export type Pace = {
  /** Week of the plan the learner is in (after any moved-back weeks). */
  week: number;
  /** Total weeks, including moved-back weeks. */
  totalWeeks: number;
  /** Lessons that should be done by the end of last week. */
  expected: number;
  /** Lessons behind (0 when on track). */
  behind: number;
  /** Lessons ahead of this week's plan (0 when not ahead). */
  ahead: number;
};

export function pace(profile: Pick<Profile, "createdAt" | "hours">, doneCount: number, shift = 0, now = new Date()): Pace {
  const total = planWeeks(profile.hours);
  // currentWeek caps at the plan length; recount without the cap so a shift works near the end.
  const start = new Date(profile.createdAt).getTime();
  const uncapped = Number.isFinite(start) ? Math.floor((now.getTime() - start) / (7 * 86_400_000)) + 1 : currentWeek(profile, now);
  const week = Math.max(1, Math.min(total, uncapped - shift));
  const expected = expectedDone(week - 1, profile.hours);
  return {
    week,
    totalWeeks: total + shift,
    expected,
    behind: Math.max(0, expected - doneCount),
    ahead: Math.max(0, doneCount - expectedDone(week, profile.hours)),
  };
}

/** When the learner finishes the remaining lessons at this many hours a week, starting today. */
export function finishDate(hours: number, doneCount: number, now = new Date()): Date | null {
  const remaining = LESSONS.length - doneCount;
  if (remaining <= 0) return null;
  const weeks = (remaining * planWeeks(hours)) / LESSONS.length;
  const d = new Date(now);
  d.setDate(d.getDate() + Math.max(1, Math.ceil(weeks * 7)));
  return d;
}

export function shortDate(d: Date, withYear = false) {
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", ...(withYear ? { year: "numeric" } : {}) });
}

export type ReplanSuggestion =
  | { kind: "behind"; text: string; weeks: number; lessonId: string }
  | { kind: "ahead"; text: string; hours: number }
  | { kind: "missed"; text: string }
  | { kind: "ok"; text: string };

/**
 * Behind → move the overdue lesson (and everything after it) back just enough weeks to be on track.
 * Ahead by 2+ lessons → suggest more hours a week, if the learner would still be on track.
 * Missed 2+ days this week → a gentle note. Otherwise: on track.
 */
export function replanSuggestion(opts: {
  profile: Pick<Profile, "createdAt" | "hours">;
  progress: Progress;
  doneCount: number;
  shift: number;
  missedDays: number;
  now?: Date;
}): ReplanSuggestion {
  const { profile, progress, doneCount, shift, missedDays, now = new Date() } = opts;
  const p = pace(profile, doneCount, shift, now);
  const hours = profile.hours;
  if (p.behind > 0) {
    let weeks = 1;
    while (weeks < 12 && expectedDone(p.week - 1 - weeks, hours) > doneCount) weeks++;
    const overdue = LESSONS.find((l) => !progress.completed.includes(l.id) && scheduledWeek(l.id, hours) < p.week) ?? LESSONS[doneCount];
    const lesson = getLesson(overdue.id)!;
    const missed = missedDays >= 2 ? `You missed ${missedDays} days this week and are` : "You are";
    const target = scheduledWeek(overdue.id, hours) + shift + weeks;
    return {
      kind: "behind",
      weeks,
      lessonId: overdue.id,
      text: `${missed} ${p.behind} lesson${p.behind === 1 ? "" : "s"} behind. Move "${lesson.title}" to week ${target} and push the rest of the plan back ${weeks} week${weeks === 1 ? "" : "s"}? Your roadmap becomes ${p.totalWeeks + weeks} weeks.`,
    };
  }
  if (p.ahead >= 2) {
    const options = [20, 15, 12, 10, 8, 6].filter((h) => h > hours);
    const faster = options.find((h) => expectedDone(p.week - 1, h) <= doneCount);
    if (faster) {
      return {
        kind: "ahead",
        hours: faster,
        text: `You are ${p.ahead} lessons ahead of plan. Plan for ${faster} h a week to finish sooner? You'd still be on track today.`,
      };
    }
  }
  if (missedDays >= 2) {
    return { kind: "missed", text: `You missed ${missedDays} days this week but you're still on track. 20 minutes a day keeps it that way.` };
  }
  return { kind: "ok", text: "You're on track. Nothing to change right now. I'll suggest a change here if you fall behind." };
}

/** Days this week (before today) with no learning at all, from minutes tracked and active days. */
export function missedDaysThisWeek(week: { day: string; minutes: number; isToday: boolean }[], activeDays: string[], createdAt: string) {
  const today = dayKey();
  const start = dayKey(new Date(createdAt));
  return week.filter((d) => d.day < today && d.day >= start && d.minutes === 0 && !activeDays.includes(d.day)).length;
}
