"use client";

// Flashcards with spaced repetition (Leitner boxes), built from lessons the learner finished:
// every quiz question becomes a card, plus one card for the lesson's key idea.
// Box 1 comes back tomorrow, box 2 in 2 days, then 4, 8 and 16 days. "Not yet" sends a card back to box 1.
// Saved in the browser under "appmind.flashcards".

import { useCallback, useMemo } from "react";
import { getLesson, keyIdea, LESSONS, lessonNumber } from "./curriculum";
import { dayKey, type Progress } from "./progress";
import { useStored } from "./use-stored";

export const FLASHCARDS_KEY = "appmind.flashcards";

export type Card = { id: string; lessonId: string; front: string; back: string; kind: "quiz" | "idea" };
type CardState = { box: number; due: string; reviews: number };
export type FlashcardState = { cards: Record<string, CardState>; sessions: string[] };

const EMPTY: FlashcardState = { cards: {}, sessions: [] };
/** Days until a card in box N comes back. */
export const BOX_DAYS = [0, 1, 2, 4, 8, 16];
export const MAX_BOX = 5;

export function addDays(day: string, n: number): string {
  const [y, m, d] = day.split("-").map(Number);
  return dayKey(new Date(y, m - 1, d + n));
}

/** All cards for one lesson. */
export function cardsForLesson(lessonId: string): Card[] {
  const lesson = getLesson(lessonId);
  if (!lesson) return [];
  const idea = keyIdea(lessonId);
  const cards: Card[] = lesson.quiz.map((q, i) => ({
    id: `${lessonId}:q${i}`,
    lessonId,
    kind: "quiz",
    front: q.q,
    back: `${q.options[q.answer]}\n\n${q.why}`,
  }));
  if (idea) {
    cards.unshift({
      id: `${lessonId}:idea`,
      lessonId,
      kind: "idea",
      front: `What is the key idea of Lesson ${lessonNumber(lessonId)}, "${lesson.title}"?`,
      back: idea,
    });
  }
  return cards;
}

/** Cards from every finished lesson, in course order. */
export function allCards(progress: Progress): Card[] {
  return LESSONS.filter((l) => progress.completed.includes(l.id)).flatMap((l) => cardsForLesson(l.id));
}

/** Cards due today or earlier (new cards are due right away). */
export function dueCards(progress: Progress, state: FlashcardState, today = dayKey()): Card[] {
  return allCards(progress).filter((c) => {
    const s = state.cards[c.id];
    return !s || s.due <= today;
  });
}

export function useFlashcards(progress: Progress) {
  const [raw, setRaw, loaded] = useStored<FlashcardState>(FLASHCARDS_KEY, EMPTY);
  const state: FlashcardState = useMemo(() => ({ cards: raw?.cards ?? {}, sessions: raw?.sessions ?? [] }), [raw]);
  const today = dayKey();

  const cards = useMemo(() => allCards(progress), [progress]);
  const due = useMemo(() => dueCards(progress, state, today), [progress, state, today]);

  /** Records an answer: knew it → next box; not yet → back to box 1 (comes back tomorrow). */
  const answer = useCallback(
    (cardId: string, knew: boolean) =>
      setRaw((prev) => {
        const cardsNow = prev?.cards ?? {};
        const current = cardsNow[cardId];
        const box = knew ? Math.min(MAX_BOX, (current?.box ?? 0) + 1) : 1;
        const next: CardState = { box, due: addDays(dayKey(), BOX_DAYS[box]), reviews: (current?.reviews ?? 0) + 1 };
        return { cards: { ...cardsNow, [cardId]: next }, sessions: prev?.sessions ?? [] };
      }),
    [setRaw],
  );

  const finishSession = useCallback(
    () =>
      setRaw((prev) => {
        const sessions = prev?.sessions ?? [];
        const d = dayKey();
        return { cards: prev?.cards ?? {}, sessions: sessions.includes(d) ? sessions : [...sessions, d].slice(-120) };
      }),
    [setRaw],
  );

  const boxOf = useCallback((cardId: string) => state.cards[cardId]?.box ?? 0, [state]);

  return {
    loaded,
    cards,
    due,
    boxOf,
    answer,
    finishSession,
    doneToday: state.sessions.includes(today),
  };
}
