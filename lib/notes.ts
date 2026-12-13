"use client";

// Tutor answers the learner saved with "Save to notes". Kept in this browser.

import { useCallback } from "react";
import { newId, useStored } from "./use-stored";

export type Note = {
  id: string;
  /** The saved tutor answer. */
  text: string;
  /** The question it answered (short). */
  question?: string;
  /** Where it came from, e.g. "Lesson 2.2 · Streaming AI replies into the UI". */
  where?: string;
  createdAt: string;
};

export const NOTES_KEY = "appmind.notes";
const MAX_NOTES = 200;

export function useNotes() {
  const [notes, setNotes, loaded] = useStored<Note[]>(NOTES_KEY, []);

  const add = useCallback(
    (note: Omit<Note, "id" | "createdAt">) => {
      const n: Note = { ...note, text: note.text.slice(0, 8000), id: newId(), createdAt: new Date().toISOString() };
      setNotes((prev) => [n, ...prev].slice(0, MAX_NOTES));
      return n.id;
    },
    [setNotes],
  );

  const remove = useCallback((id: string) => setNotes((prev) => prev.filter((n) => n.id !== id)), [setNotes]);

  return { notes, add, remove, loaded };
}
