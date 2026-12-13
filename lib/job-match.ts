// Job match for the Career hub: which skills a job description asks for, and which of them the
// learner has actually shown in AppMind (lessons passed, projects shipped). Shared by the browser
// (types, lesson links) and /api/interview (action "match"). No job data source: the learner pastes
// the description of a job they saved in their own tracker.

import type { Platform } from "./profile";

/** Skill ids from lib/achievements.ts skillLevels(). */
export type SkillLevelId = "ui" | "state" | "llm" | "ondevice" | "testing";

export type JobSkill = {
  id: string;
  name: string;
  /** Lowercase words or phrases that show a description asks for this skill. */
  terms: string[];
  /** The lesson that teaches it, if AppMind has one. */
  lesson?: string;
  /** Learner skill (skillLevels ≥ 40) that verifies it. */
  verifiedBy?: SkillLevelId;
  /** Platform skills only count when it is the learner's platform. */
  platform?: Platform;
};

export const JOB_SKILLS: JobSkill[] = [
  { id: "ios", name: "Swift & SwiftUI", terms: ["swift", "swiftui", "uikit", "ios", "xcode", "objective-c"], lesson: "1-1", verifiedBy: "ui", platform: "ios" },
  { id: "android", name: "Kotlin & Jetpack Compose", terms: ["kotlin", "jetpack compose", "compose", "android", "android studio"], lesson: "1-1", verifiedBy: "ui", platform: "android" },
  { id: "flutter", name: "Dart & Flutter", terms: ["flutter", "dart"], lesson: "1-1", verifiedBy: "ui", platform: "flutter" },
  { id: "rn", name: "React Native & TypeScript", terms: ["react native", "react-native", "typescript", "expo", "javascript"], lesson: "1-1", verifiedBy: "ui", platform: "rn" },
  { id: "state", name: "State management", terms: ["state management", "bloc", "riverpod", "redux", "mvvm", "viewmodel", "mobx", "zustand", "stateflow", "app architecture"], lesson: "1-2", verifiedBy: "state" },
  { id: "navigation", name: "Lists & navigation", terms: ["navigation", "recyclerview", "lazycolumn", "listview", "routing", "deep link"], lesson: "1-3", verifiedBy: "ui" },
  { id: "api", name: "REST APIs & networking", terms: ["rest api", "restful", "api", "apis", "http", "json", "graphql", "networking", "retrofit", "dio", "alamofire", "urlsession", "backend"], lesson: "2-1", verifiedBy: "llm" },
  { id: "llm", name: "LLM / AI APIs", terms: ["llm", "llms", "openai", "gpt", "chatgpt", "gemini", "claude", "anthropic", "generative ai", "genai", "gen ai", "ai api", "chatbot", "ai feature", "ai-powered", "artificial intelligence"], lesson: "2-1", verifiedBy: "llm" },
  { id: "streaming", name: "Streaming & real-time UI", terms: ["streaming", "websocket", "websockets", "real-time", "realtime", "server-sent"], lesson: "2-2", verifiedBy: "llm" },
  { id: "prompting", name: "Prompting & structured output", terms: ["prompt", "prompting", "prompts", "structured output", "function calling", "tool calling", "rag", "embeddings", "vector"], lesson: "2-3", verifiedBy: "llm" },
  { id: "ondevice", name: "On-device ML", terms: ["on-device", "on device", "core ml", "coreml", "ml kit", "mlkit", "tensorflow lite", "tflite", "litert", "machine learning", "onnx", "mediapipe", "computer vision"], lesson: "3-1", verifiedBy: "ondevice" },
  { id: "privacy", name: "Privacy & security", terms: ["privacy", "security", "secure", "gdpr", "encryption", "keychain", "keystore", "owasp"], lesson: "3-2", verifiedBy: "ondevice" },
  { id: "testing", name: "Testing", terms: ["test", "tests", "testing", "unit test", "ui test", "xctest", "junit", "espresso", "jest", "detox", "integration test", "tdd"], lesson: "3-3", verifiedBy: "testing" },
  { id: "ai-tools", name: "AI coding tools & code review", terms: ["copilot", "cursor", "ai coding", "code review", "coding agent", "ai-assisted"], lesson: "4-1", verifiedBy: "testing" },
  { id: "release", name: "App Store / Play release & CI", terms: ["app store", "play store", "google play", "testflight", "release", "publishing", "ci/cd", "ci", "fastlane", "github actions", "deployment"], lesson: "4-2", verifiedBy: "testing" },
  { id: "git", name: "Git & GitHub", terms: ["git", "github", "gitlab", "version control", "bitbucket"] },
  { id: "firebase", name: "Firebase / Supabase", terms: ["firebase", "firestore", "supabase", "cloud functions"] },
];

export const JOB_SKILL_IDS = new Set(JOB_SKILLS.map((s) => s.id));

/** What the browser sends about the learner. Everything comes from real progress. */
export type LearnerEvidence = {
  platform: Platform | null;
  /** skillLevels() output: id + 0–100. */
  skills: { id: string; value: number }[];
  /** Earned certificate titles. */
  certificates: string[];
  projects: { platform: Platform; shipped: boolean; hasRepo: boolean; ai: ("cloud" | "on-device")[] }[];
};

export type MatchGap = { id: string; skill: string; lesson?: string };
export type MatchResult = { percent: number | null; have: string[]; gaps: MatchGap[] };

function hit(text: string, term: string) {
  const esc = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(?:^|[^a-z0-9])${esc}(?![a-z0-9])`).test(text);
}

/** Skill ids a job description asks for (keyword match). */
export function skillsInDescription(description: string): string[] {
  const t = description.toLowerCase().replace(/[‘’]/g, "'");
  return JOB_SKILLS.filter((s) => s.terms.some((term) => hit(t, term))).map((s) => s.id);
}

/** True when the learner has shown this skill in AppMind (not just claimed it). */
export function hasSkill(skill: JobSkill, ev: LearnerEvidence): boolean {
  const level = (id?: string) => ev.skills.find((s) => s.id === id)?.value ?? 0;
  const shipped = ev.projects.filter((p) => p.shipped);
  if (skill.platform) {
    const learned = ev.platform === skill.platform && level("ui") >= 40;
    return learned || shipped.some((p) => p.platform === skill.platform);
  }
  if (skill.id === "git") return ev.projects.some((p) => p.hasRepo);
  if (skill.verifiedBy && level(skill.verifiedBy) >= 40) return true;
  if (skill.id === "llm" || skill.id === "api") return shipped.some((p) => p.ai.includes("cloud"));
  if (skill.id === "ondevice") return shipped.some((p) => p.ai.includes("on-device"));
  return false;
}

/** Compares the skills a job asks for with the learner's verified skills. */
export function matchSkills(required: string[], ev: LearnerEvidence, other: string[] = []): MatchResult {
  const ids = Array.from(new Set(required)).filter((id) => JOB_SKILL_IDS.has(id));
  const defs = ids.map((id) => JOB_SKILLS.find((s) => s.id === id)!);
  // A job for one platform often lists other platforms as "nice to have"; only count the
  // learner's own platform, unless the job asks for platforms the learner doesn't use at all.
  const platformDefs = defs.filter((d) => d.platform);
  const keep = platformDefs.some((d) => d.platform === ev.platform)
    ? defs.filter((d) => !d.platform || d.platform === ev.platform)
    : defs;
  const have: string[] = [];
  const gaps: MatchGap[] = [];
  for (const d of keep) {
    if (hasSkill(d, ev)) have.push(d.name);
    else gaps.push({ id: d.id, skill: d.name, ...(d.lesson ? { lesson: d.lesson } : {}) });
  }
  for (const o of other) gaps.push({ id: `other:${o.toLowerCase()}`, skill: o });
  const total = have.length + gaps.length;
  // Gaps a lesson can close come first: the first one is what "Close a gap" links to.
  gaps.sort((a, b) => Number(Boolean(b.lesson)) - Number(Boolean(a.lesson)));
  return { percent: total ? Math.round((have.length / total) * 100) : null, have, gaps };
}
