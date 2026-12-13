"use client";

import { useActivityTracker } from "@/lib/activity";

/** Counts minutes learned while the app is open and in use. Renders nothing. */
export function ActivityTracker() {
  useActivityTracker();
  return null;
}
