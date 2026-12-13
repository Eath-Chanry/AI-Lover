// The learner's choices from onboarding, and the roadmap built from them.
// Saved in the browser for now. Swap for a database (e.g. Supabase) later.

export type Goal = "job" | "app" | "upskill" | "school";
export type Platform = "ios" | "android" | "flutter" | "rn";
export type AiLevel = "new" | "some" | "built";
/** Hours a week: onboarding offers 2, 5, 10 or 20; My plan's slider allows any whole number 2–20. */
export type Hours = number;

export type Profile = {
  goal: Goal;
  platform: Platform;
  aiLevel: AiLevel;
  hours: Hours;
  idea?: string;
  createdAt: string;
};

export const PLATFORMS: Record<Platform, { name: string; lang: string }> = {
  ios: { name: "iOS", lang: "Swift" },
  android: { name: "Android", lang: "Kotlin" },
  flutter: { name: "Flutter", lang: "Dart" },
  rn: { name: "React Native", lang: "TypeScript" },
};

export const GOALS: Record<Goal, { title: string; detail: string }> = {
  job: { title: "Get a mobile dev job", detail: "Portfolio, interviews and job-ready skills" },
  app: { title: "Build my own AI app idea", detail: "From idea to store listing" },
  upskill: { title: "Add AI to apps I already make", detail: "LLMs, on-device ML, agents" },
  school: { title: "Study for class or university", detail: "Structured modules and certificates" },
};

export type Phase = { n: number; title: string; weeks: string };

/** 12 weeks at 5 hours a week; faster or slower with more or less time. */
export function buildPlan(p: Pick<Profile, "platform" | "hours" | "aiLevel">): Phase[] {
  const total = Math.min(24, Math.max(4, Math.round((12 * 5) / p.hours)));
  const share = [0.25, 0.25, 0.25, 0.25];
  const titles = [
    `${PLATFORMS[p.platform].name} foundations`,
    p.aiLevel === "built" ? "Advanced LLM features + agents" : "Calling AI from your app",
    "On-device AI and privacy",
    "Capstone: ship your AI app",
  ];
  let start = 1;
  return titles.map((title, i) => {
    const len = Math.max(1, Math.round(total * share[i]));
    const end = i === titles.length - 1 ? Math.max(start, total) : start + len - 1;
    const phase = { n: i + 1, title, weeks: start === end ? `Week ${start}` : `Weeks ${start}–${end}` };
    start = end + 1;
    return phase;
  });
}

export const PROFILE_KEY = "appmind.profile";
const KEY = PROFILE_KEY;

export function saveProfile(p: Profile) {
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
    // Tell open pages (useProfile) that the profile changed.
    window.dispatchEvent(new CustomEvent("appmind:stored", { detail: KEY }));
  } catch {
    /* storage unavailable: keep going without saving */
  }
}

export function loadProfile(): Profile | null {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Profile) : null;
  } catch {
    return null;
  }
}
