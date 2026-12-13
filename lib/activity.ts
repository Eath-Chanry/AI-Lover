"use client";

// Minutes learned per day: counts time the app is open, visible and in use
// (any click, key or scroll in the last minute). Saved in the browser.

import { useEffect, useMemo } from "react";
import { dayKey } from "./progress";
import { useStored, writeStored } from "./use-stored";

export const ACTIVITY_KEY = "appmind.activity";
type Activity = { seconds: Record<string, number> };

const TICK = 15; // seconds

/** Mount once (in the app layout). Adds time while the learner is active. */
export function useActivityTracker() {
  useEffect(() => {
    let lastInput = Date.now();
    const bump = () => (lastInput = Date.now());
    const events = ["pointerdown", "keydown", "scroll", "wheel", "touchstart"] as const;
    events.forEach((e) => window.addEventListener(e, bump, { passive: true }));
    const timer = window.setInterval(() => {
      if (document.visibilityState !== "visible" || Date.now() - lastInput > 60_000) return;
      let data: Activity = { seconds: {} };
      try {
        data = JSON.parse(localStorage.getItem(ACTIVITY_KEY) || "") as Activity;
      } catch {
        /* first time */
      }
      const k = dayKey();
      const seconds = { ...(data.seconds ?? {}), [k]: (data.seconds?.[k] ?? 0) + TICK };
      // keep ~120 days
      const keys = Object.keys(seconds).sort();
      for (const old of keys.slice(0, Math.max(0, keys.length - 120))) delete seconds[old];
      writeStored(ACTIVITY_KEY, { seconds });
    }, TICK * 1000);
    return () => {
      window.clearInterval(timer);
      events.forEach((e) => window.removeEventListener(e, bump));
    };
  }, []);
}

/** Minutes per day for the current Monday–Sunday week, plus today's minutes. */
export function useActivity() {
  const [data, , loaded] = useStored<Activity>(ACTIVITY_KEY, { seconds: {} });
  return useMemo(() => {
    const now = new Date();
    const monday = new Date(now);
    monday.setDate(now.getDate() - ((now.getDay() + 6) % 7));
    const labels = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
    const week = labels.map((label, i) => {
      const d = new Date(monday);
      d.setDate(monday.getDate() + i);
      const k = dayKey(d);
      return { label, day: k, minutes: Math.round((data.seconds?.[k] ?? 0) / 60), isToday: k === dayKey(now) };
    });
    const today = Math.round((data.seconds?.[dayKey(now)] ?? 0) / 60);
    const weekTotal = week.reduce((s, d) => s + d.minutes, 0);
    return { loaded, week, today, weekTotal, minutesOn: (day: string) => Math.round((data.seconds?.[day] ?? 0) / 60) };
  }, [data, loaded]);
}
