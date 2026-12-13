"use client";

// XP: points for real learning actions (finishing a lesson, a challenge, accepting
// an agent change you can explain…). Saved in the browser as a small event log.

import { useCallback, useMemo } from "react";
import { dayKey } from "./progress";
import { newId, useStored } from "./use-stored";

export type XpKind =
  | "lesson" // finished a lesson
  | "quiz" // passed a quiz
  | "lab" // finished a code lab check
  | "challenge" // daily or weekly challenge
  | "flashcards" // a flashcard review session
  | "agent" // accepted an agent change you explained
  | "review" // fixed an AI code review finding
  | "eval" // ran tests on an AI feature
  | "interview" // answered a mock interview question
  | "project" // shipped / published a project
  | "community"; // helped someone (posted an answer)

/** Suggested amounts so every page awards the same for the same thing. */
export const XP_FOR: Record<XpKind, number> = {
  lesson: 100,
  quiz: 30,
  lab: 40,
  challenge: 50,
  flashcards: 20,
  agent: 30,
  review: 15,
  eval: 20,
  interview: 20,
  project: 150,
  community: 10,
};

export type XpEvent = { id: string; at: string; day: string; kind: XpKind; xp: number; note: string; key?: string };
type XpLog = { events: XpEvent[] };

export const XP_KEY = "appmind.xp";

/** Monday-based start of the week, as a YYYY-MM-DD day key. */
export function weekStartKey(d = new Date()) {
  const x = new Date(d);
  const dow = (x.getDay() + 6) % 7;
  x.setDate(x.getDate() - dow);
  return dayKey(x);
}

export function useXp() {
  const [log, setLog, loaded] = useStored<XpLog>(XP_KEY, { events: [] });
  const events = log.events ?? [];

  /**
   * Awards XP. Pass a unique `key` (e.g. "lesson:1-2") so the same thing is only rewarded once.
   * Returns false when that key was already rewarded.
   */
  const award = useCallback(
    (kind: XpKind, note: string, opts?: { xp?: number; key?: string }) => {
      let added = false;
      setLog((prev) => {
        const list = prev.events ?? [];
        if (opts?.key && list.some((e) => e.key === opts.key)) return prev;
        added = true;
        const now = new Date();
        const ev: XpEvent = {
          id: newId(),
          at: now.toISOString(),
          day: dayKey(now),
          kind,
          xp: opts?.xp ?? XP_FOR[kind],
          note,
          ...(opts?.key ? { key: opts.key } : {}),
        };
        return { events: [...list, ev].slice(-2000) };
      });
      return added;
    },
    [setLog],
  );

  const hasKey = useCallback((key: string) => events.some((e) => e.key === key), [events]);

  const stats = useMemo(() => {
    const week = weekStartKey();
    const total = events.reduce((s, e) => s + e.xp, 0);
    const thisWeek = events.filter((e) => e.day >= week).reduce((s, e) => s + e.xp, 0);
    const today = events.filter((e) => e.day === dayKey()).reduce((s, e) => s + e.xp, 0);
    return { total, thisWeek, today };
  }, [events]);

  return { events, loaded, award, hasKey, ...stats };
}

export function formatXp(n: number) {
  return n.toLocaleString("en-US");
}
