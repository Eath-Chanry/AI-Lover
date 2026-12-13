"use client";

// Applies Comfort settings to the whole site: dark mode, text size and language
// on <html>, plus the optional daily reminder (shown while the app is open in a tab).

import { useEffect } from "react";
import { dayKey } from "@/lib/progress";
import { useSettings } from "@/lib/settings";

const REMINDED_KEY = "appmind.reminded";
const ACTIVITY_KEY = "appmind.activity";

export function SettingsProvider({ children }: { children: React.ReactNode }) {
  const [settings, , loaded] = useSettings();

  useEffect(() => {
    if (!loaded) return;
    const html = document.documentElement;
    html.dataset.theme = settings.dark ? "dark" : "light";
    html.classList.toggle("dark", settings.dark);
    html.dataset.text = settings.textSize;
    html.lang = settings.language;
  }, [loaded, settings.dark, settings.textSize, settings.language]);

  // Daily reminder: once a day after the chosen time, if the learner hasn't studied yet today.
  useEffect(() => {
    if (!loaded || !settings.reminder || typeof Notification === "undefined") return;
    const check = () => {
      if (Notification.permission !== "granted") return;
      const [h, m] = settings.reminderTime.split(":").map(Number);
      const now = new Date();
      if (now.getHours() * 60 + now.getMinutes() < h * 60 + (m || 0)) return;
      const today = dayKey(now);
      if (localStorage.getItem(REMINDED_KEY) === today) return;
      let studied = 0;
      try {
        studied = (JSON.parse(localStorage.getItem(ACTIVITY_KEY) || "{}").seconds ?? {})[today] ?? 0;
      } catch {
        /* ignore */
      }
      if (studied >= 120) return;
      localStorage.setItem(REMINDED_KEY, today);
      new Notification("Time for a short lesson", {
        body: "15 minutes today keeps your streak going. Open AppMind to continue.",
      });
    };
    check();
    const timer = window.setInterval(check, 60_000);
    return () => window.clearInterval(timer);
  }, [loaded, settings.reminder, settings.reminderTime]);

  return <>{children}</>;
}
