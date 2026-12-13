"use client";

// Comfort settings (design board 14): how the AI explains, text size, language,
// read-aloud, a daily reminder and dark mode. Saved in the browser.

import { useCallback } from "react";
import { useStored } from "./use-stored";

export type ExplainLevel = "simple" | "normal" | "expert";
export type TextSize = "sm" | "md" | "lg";
export type Language = "en" | "km";

export type Settings = {
  explain: ExplainLevel;
  textSize: TextSize;
  language: Language;
  readAloud: boolean;
  reminder: boolean;
  /** "HH:MM", local time */
  reminderTime: string;
  dark: boolean;
};

export const SETTINGS_KEY = "appmind.settings";
/** The learner's display name. Shared with Community (same key). */
export const NAME_KEY = "appmind.name";

export const DEFAULT_SETTINGS: Settings = {
  explain: "simple",
  textSize: "md",
  language: "en",
  readAloud: false,
  reminder: false,
  reminderTime: "19:00",
  dark: false,
};

export function useSettings() {
  const [stored, setStored, loaded] = useStored<Partial<Settings>>(SETTINGS_KEY, DEFAULT_SETTINGS);
  const settings: Settings = { ...DEFAULT_SETTINGS, ...stored };
  const update = useCallback(
    (patch: Partial<Settings>) => setStored((prev) => ({ ...DEFAULT_SETTINGS, ...prev, ...patch })),
    [setStored],
  );
  return [settings, update, loaded] as const;
}

/** The learner's name ("" if not set yet). */
export function useName() {
  return useStored<string>(NAME_KEY, "");
}

export function firstName(name: string) {
  return name.trim().split(/\s+/)[0] ?? "";
}

export function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "?";
  return ((parts[0][0] ?? "") + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
}

/** Speaks text with the browser's built-in voice (no network). */
export function speak(text: string, language: Language = "en") {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return false;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text.replace(/```[\s\S]*?```/g, " (code) "));
  u.lang = language === "km" ? "km-KH" : "en-US";
  window.speechSynthesis.speak(u);
  return true;
}

export function stopSpeaking() {
  if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
}

export { aiStyleNote } from "./ai-style";
