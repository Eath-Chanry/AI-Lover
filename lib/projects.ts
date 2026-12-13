// The learner's app projects ("My projects"). Saved in the browser for now.
// Types at the top are also used (type-only) by the /api/build route.

import { useCallback, useMemo } from "react";
import type { Platform } from "./profile";
import { starterFiles, type ProjectFile } from "./starter-files";
import { newId, useStored } from "./use-stored";

export type { ProjectFile } from "./starter-files";

export const PROJECTS_KEY = "appmind.projects";

export type ProjectStatus = "idea" | "building" | "testing" | "shipped";

export const STATUSES: { id: ProjectStatus; label: string; color: "default" | "accent" | "warning" | "success" }[] = [
  { id: "idea", label: "Idea", color: "default" },
  { id: "building", label: "Building", color: "accent" },
  { id: "testing", label: "Testing", color: "warning" },
  { id: "shipped", label: "Shipped", color: "success" },
];

export type Where = "on-device" | "cloud";

/** What /api/build returns: an app plan the learner can hand to an AI coding agent. */
export type BuildSpec = {
  name: string;
  summary: string;
  screens: { name: string; purpose: string }[];
  aiFeatures: { name: string; how: string; where: Where; why: string }[];
  tasks: { title: string; prompt: string; doneWhen: string[] }[];
  risks: string[];
};

export type ProjectScreen = { id: string; name: string; purpose: string };
export type ProjectFeature = { id: string; name: string; how: string; where: Where; why: string; shippedAt?: string };
export type ProjectTask = { id: string; title: string; prompt: string; doneWhen: string[]; done: boolean };

/** What the learner tells the AI agent to build (board 11, step 1). */
export type AgentSpec = { goal: string; doneWhen: string[]; rules: string };

/** One file change the agent proposes. `before` is null for a new file. */
export type FileChange = { path: string; before: string | null; after: string };

export type StepStatus = "next" | "ready" | "done" | "rejected" | "undone";

export type AgentStep = {
  id: string;
  title: string;
  why: string;
  /** Indexes of the spec's "done when" items this step completes. */
  covers: number[];
  status: StepStatus;
  changes: FileChange[];
  /** "In plain words" explanation of the change. */
  explain: string;
  /** Test cases the AI wrote for this step (listed, not run here). */
  tests: string[];
  /** A question the agent has for the learner, with choices. */
  question?: { text: string; options: string[]; answer?: string };
  feedback?: string;
  generatedAt?: string;
  demo?: boolean;
  /** The learner's own explanation and the AI's grade of it. */
  explanation?: string;
  check?: { correct: boolean; gap: string };
  acceptedAt?: string;
  /** File contents before the change was accepted, so it can be undone. */
  undo?: { path: string; content: string | null }[];
};

export type AgentRun = { spec: AgentSpec; steps: AgentStep[]; startedAt: string };

export type ReviewCategory = "architecture" | "performance" | "accessibility" | "safety";
export type ProjectFinding = {
  severity: "high" | "medium" | "low";
  category: ReviewCategory;
  path: string;
  line?: number;
  title: string;
  why: string;
  fix: string;
  rule?: string;
};
export type ProjectReview = {
  at: string;
  hash: string;
  summary: string;
  scores: Record<ReviewCategory, number>;
  findings: ProjectFinding[];
  demo: boolean;
};

export type Project = {
  id: string;
  name: string;
  idea: string;
  summary: string;
  platform: Platform;
  status: ProjectStatus;
  repoUrl: string;
  notes: string;
  screens: ProjectScreen[];
  aiFeatures: ProjectFeature[];
  tasks: ProjectTask[];
  risks: string[];
  /** The project's code files (edited in the code lab and by the AI agent). */
  files: ProjectFile[];
  /** Draft spec for the AI agent, and the current agent run. */
  spec: AgentSpec;
  run: AgentRun | null;
  review: ProjectReview | null;
  /** "Ready to publish?" items the learner ticks themselves (things we can't check here). */
  confirmed: string[];
  published: boolean;
  publishedAt: string;
  createdAt: string;
  updatedAt: string;
};

const PLATFORM_IDS: Platform[] = ["ios", "android", "flutter", "rn"];
const STATUS_IDS: ProjectStatus[] = ["idea", "building", "testing", "shipped"];

const str = (v: unknown) => (typeof v === "string" ? v : "");
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const obj = (v: unknown) => (v && typeof v === "object" ? (v as Record<string, unknown>) : {});

const platformOf = (v: unknown): Platform => (PLATFORM_IDS.includes(v as Platform) ? (v as Platform) : "flutter");

export const EMPTY_SPEC: AgentSpec = { goal: "", doneWhen: [], rules: "" };

function normalizeFiles(v: unknown[]): ProjectFile[] {
  const seen = new Set<string>();
  return v
    .map((f) => {
      const o = obj(f);
      return { path: str(o.path).trim(), content: str(o.content) };
    })
    .filter((f) => f.path && !seen.has(f.path) && seen.add(f.path));
}

function normalizeSpec(v: unknown): AgentSpec {
  const o = obj(v);
  return {
    goal: str(o.goal),
    doneWhen: arr(o.doneWhen).filter((d): d is string => typeof d === "string"),
    rules: str(o.rules),
  };
}

const STEP_STATUSES: StepStatus[] = ["next", "ready", "done", "rejected", "undone"];

function normalizeRun(v: unknown): AgentRun | null {
  if (!v || typeof v !== "object") return null;
  const o = obj(v);
  const steps = arr(o.steps).map((x): AgentStep => {
    const s = obj(x);
    const q = obj(s.question);
    const check = obj(s.check);
    return {
      id: str(s.id) || newId(),
      title: str(s.title) || "Step",
      why: str(s.why),
      covers: arr(s.covers).filter((n): n is number => typeof n === "number"),
      status: STEP_STATUSES.includes(s.status as StepStatus) ? (s.status as StepStatus) : "next",
      changes: arr(s.changes)
        .map((c) => {
          const co = obj(c);
          return { path: str(co.path), before: typeof co.before === "string" ? co.before : null, after: str(co.after) };
        })
        .filter((c) => c.path),
      explain: str(s.explain),
      tests: arr(s.tests).filter((t): t is string => typeof t === "string"),
      ...(str(q.text)
        ? { question: { text: str(q.text), options: arr(q.options).filter((t): t is string => typeof t === "string"), ...(str(q.answer) ? { answer: str(q.answer) } : {}) } }
        : {}),
      ...(str(s.feedback) ? { feedback: str(s.feedback) } : {}),
      ...(str(s.generatedAt) ? { generatedAt: str(s.generatedAt) } : {}),
      ...(s.demo === true ? { demo: true } : {}),
      ...(str(s.explanation) ? { explanation: str(s.explanation) } : {}),
      ...(typeof check.correct === "boolean" ? { check: { correct: check.correct, gap: str(check.gap) } } : {}),
      ...(str(s.acceptedAt) ? { acceptedAt: str(s.acceptedAt) } : {}),
      ...(Array.isArray(s.undo)
        ? {
            undo: arr(s.undo).map((u) => {
              const uo = obj(u);
              return { path: str(uo.path), content: typeof uo.content === "string" ? uo.content : null };
            }),
          }
        : {}),
    };
  });
  return { spec: normalizeSpec(o.spec), steps, startedAt: str(o.startedAt) || new Date().toISOString() };
}

function normalizeReview(v: unknown): ProjectReview | null {
  if (!v || typeof v !== "object") return null;
  const o = obj(v);
  const sc = obj(o.scores);
  const num = (x: unknown) => (typeof x === "number" && Number.isFinite(x) ? Math.max(0, Math.min(100, Math.round(x))) : 0);
  return {
    at: str(o.at),
    hash: str(o.hash),
    summary: str(o.summary),
    scores: { architecture: num(sc.architecture), performance: num(sc.performance), accessibility: num(sc.accessibility), safety: num(sc.safety) },
    findings: arr(o.findings).map((x) => {
      const f = obj(x);
      return {
        severity: f.severity === "high" || f.severity === "low" ? f.severity : "medium",
        category: (["architecture", "performance", "accessibility", "safety"] as ReviewCategory[]).includes(f.category as ReviewCategory)
          ? (f.category as ReviewCategory)
          : "architecture",
        path: str(f.path),
        ...(typeof f.line === "number" ? { line: f.line } : {}),
        title: str(f.title),
        why: str(f.why),
        fix: str(f.fix),
        ...(str(f.rule) ? { rule: str(f.rule) } : {}),
      };
    }),
    demo: o.demo === true,
  };
}

/** Makes saved data safe to use, even if it is old or was edited by hand. */
export function normalizeProject(raw: unknown): Project {
  const p = obj(raw);
  const now = new Date().toISOString();
  return {
    id: str(p.id) || newId(),
    name: str(p.name) || "Untitled project",
    idea: str(p.idea),
    summary: str(p.summary),
    platform: platformOf(p.platform),
    status: STATUS_IDS.includes(p.status as ProjectStatus) ? (p.status as ProjectStatus) : "idea",
    repoUrl: str(p.repoUrl),
    notes: str(p.notes),
    screens: arr(p.screens).map((s) => {
      const o = obj(s);
      return { id: str(o.id) || newId(), name: str(o.name), purpose: str(o.purpose) };
    }),
    aiFeatures: arr(p.aiFeatures).map((f) => {
      const o = obj(f);
      return {
        id: str(o.id) || newId(),
        name: str(o.name),
        how: str(o.how),
        where: o.where === "on-device" ? "on-device" : "cloud",
        why: str(o.why),
        ...(str(o.shippedAt) ? { shippedAt: str(o.shippedAt) } : {}),
      };
    }),
    tasks: arr(p.tasks).map((t) => {
      const o = obj(t);
      return {
        id: str(o.id) || newId(),
        title: str(o.title),
        prompt: str(o.prompt),
        doneWhen: arr(o.doneWhen).filter((d): d is string => typeof d === "string"),
        done: o.done === true,
      };
    }),
    risks: arr(p.risks).filter((r): r is string => typeof r === "string"),
    // Older projects had no files: give them the platform's starter files.
    files: Array.isArray(p.files) ? normalizeFiles(p.files) : starterFiles(platformOf(p.platform), str(p.name) || "My AI app"),
    spec: normalizeSpec(p.spec),
    run: normalizeRun(p.run),
    review: normalizeReview(p.review),
    confirmed: arr(p.confirmed).filter((c): c is string => typeof c === "string"),
    published: p.published === true,
    publishedAt: str(p.publishedAt),
    createdAt: str(p.createdAt) || now,
    updatedAt: str(p.updatedAt) || str(p.createdAt) || now,
  };
}

/** Turns an AI plan into a new project (not saved yet). */
export function projectFromSpec(spec: BuildSpec, platform: Platform, idea: string, name?: string): Project {
  const now = new Date().toISOString();
  return {
    id: newId(),
    name: name?.trim() || spec.name || "My AI app",
    idea,
    summary: spec.summary,
    platform,
    status: "idea",
    repoUrl: "",
    notes: "",
    screens: spec.screens.map((s) => ({ id: newId(), ...s })),
    aiFeatures: spec.aiFeatures.map((f) => ({ id: newId(), ...f })),
    tasks: spec.tasks.map((t) => ({ id: newId(), ...t, done: false })),
    risks: [...spec.risks],
    files: starterFiles(platform, name?.trim() || spec.name || "My AI app"),
    spec: specFromTask(spec.tasks[0]),
    run: null,
    review: null,
    confirmed: [],
    published: false,
    publishedAt: "",
    createdAt: now,
    updatedAt: now,
  };
}

/** A first agent spec from a plan task ("Goal:" line of its prompt + its done-when list). */
function specFromTask(task?: { title: string; prompt: string; doneWhen: string[] }): AgentSpec {
  if (!task) return { ...EMPTY_SPEC };
  const goal = task.prompt.match(/Goal:\s*(.+)/i)?.[1]?.trim() || task.title;
  const rules = task.prompt.match(/Rules:\s*([\s\S]*?)(?:\n\s*Done when:|$)/i)?.[1]?.replace(/\s*\n\s*-?\s*/g, " · ").replace(/^[\s·-]+/, "").trim() ?? "";
  return { goal, doneWhen: task.doneWhen.slice(0, 6), rules: rules.slice(0, 400) };
}

/** A new empty project with starter files for its platform. */
export function blankProject(platform: Platform, name = "Untitled project", extra: Partial<Project> = {}): Project {
  return { ...normalizeProject({ name, platform }), ...extra };
}

export function isValidRepoUrl(url: string) {
  if (!url.trim()) return true;
  try {
    const u = new URL(url.trim());
    return (u.protocol === "http:" || u.protocol === "https:") && Boolean(u.hostname);
  } catch {
    return false;
  }
}

/** A short text version of a project, for the AI tutor. */
export function projectContext(p: Project, platformName: string) {
  const done = p.tasks.filter((t) => t.done).length;
  return [
    `Project: ${p.name} (${platformName}, status: ${p.status})`,
    p.idea && `Idea: ${p.idea}`,
    p.summary && `Summary: ${p.summary}`,
    p.screens.length > 0 && `Screens: ${p.screens.map((s) => s.name).join(", ")}`,
    p.aiFeatures.length > 0 && `AI features: ${p.aiFeatures.map((f) => `${f.name} (${f.where})`).join(", ")}`,
    `Tasks (${done}/${p.tasks.length} done):`,
    ...p.tasks.map((t, i) => `${i + 1}. [${t.done ? "x" : " "}] ${t.title}`),
  ]
    .filter(Boolean)
    .join("\n")
    .slice(0, 6000);
}

/** All projects plus helpers to add, change and remove them. */
export function useProjects() {
  const [raw, setRaw, loaded] = useStored<unknown[]>(PROJECTS_KEY, []);
  const projects = useMemo(() => (Array.isArray(raw) ? raw.map(normalizeProject) : []), [raw]);

  const add = useCallback(
    (project: Project) => {
      setRaw((prev) => [project, ...(Array.isArray(prev) ? prev : [])]);
      return project;
    },
    [setRaw],
  );

  const update = useCallback(
    (id: string, patch: Partial<Project> | ((p: Project) => Partial<Project>)) => {
      setRaw((prev) =>
        (Array.isArray(prev) ? prev : []).map((item) => {
          const p = normalizeProject(item);
          if (p.id !== id) return item;
          const change = typeof patch === "function" ? patch(p) : patch;
          return { ...p, ...change, id: p.id, updatedAt: new Date().toISOString() };
        }),
      );
    },
    [setRaw],
  );

  const remove = useCallback(
    (id: string) => setRaw((prev) => (Array.isArray(prev) ? prev : []).filter((item) => normalizeProject(item).id !== id)),
    [setRaw],
  );

  return { projects, loaded, add, update, remove };
}

/** % of accepted agent changes the learner explained correctly (null when none accepted yet). */
export function ownership(run: AgentRun | null) {
  const accepted = (run?.steps ?? []).filter((s) => s.status === "done" && s.changes.length > 0);
  if (!accepted.length) return null;
  return Math.round((accepted.filter((s) => s.check?.correct).length / accepted.length) * 100);
}

/** Which "done when" items are finished: every step that covers the item is accepted. */
export function doneCriteria(run: AgentRun | null) {
  const done = new Set<number>();
  if (!run) return done;
  run.spec.doneWhen.forEach((_, i) => {
    const steps = run.steps.filter((s) => s.covers.includes(i));
    if (steps.length && steps.every((s) => s.status === "done")) done.add(i);
  });
  return done;
}

export type BriefIcon = "camera" | "book" | "mic" | "map" | "heart" | "languages" | "wallet" | "chef";

/** Project briefs the learner can start from ("More project briefs" on the project page). */
export type Brief = {
  key: string;
  icon: BriefIcon;
  name: string;
  learn: string;
  level: "Beginner" | "Intermediate" | "Advanced";
  idea: string;
  spec: AgentSpec;
  features: Omit<ProjectFeature, "id">[];
};

export const BRIEFS: Brief[] = [
  {
    key: "plant-doctor",
    icon: "camera",
    name: "Plant doctor camera",
    learn: "On-device image model",
    level: "Intermediate",
    idea: "Take a photo of a sick plant and get a likely problem and simple care tips, even without internet.",
    spec: {
      goal: "Let a user take a photo of a plant leaf and see the most likely problem with care tips, on the phone.",
      doneWhen: ["A photo can be taken or picked from the gallery", "The top 3 likely problems show with a confidence %", "It works in airplane mode", "A clear message shows when the photo is too dark or blurry"],
      rules: "Run the image model on the device · never upload photos · no new packages without asking",
    },
    features: [{ name: "Leaf problem classifier", how: "A small image model labels the photo on the phone.", where: "on-device", why: "Private, free and works offline." }],
  },
  {
    key: "study-rag",
    icon: "book",
    name: "Study buddy with RAG",
    learn: "Chat over your notes",
    level: "Advanced",
    idea: "Chat with your own class notes: the AI answers only from your notes and shows where it found the answer.",
    spec: {
      goal: "Let a student ask questions about their own notes and get answers that quote the note they came from.",
      doneWhen: ["Notes can be added as text", "Answers show the note title they came from", "When the notes don't have the answer, it says so", "Personal data is not sent in logs"],
      rules: "Call the AI through our own server · never put the API key in the app · answer only from the notes",
    },
    features: [{ name: "Answer from my notes (RAG)", how: "Find the closest notes, then ask a cloud model to answer only from them.", where: "cloud", why: "Needs a large model for good answers; notes are sent only when asked." }],
  },
  {
    key: "voice-expenses",
    icon: "mic",
    name: "Voice expense tracker",
    learn: "Speech + tool calling",
    level: "Intermediate",
    idea: "Say \"lunch 4 dollars\" and the app adds the expense in the right category.",
    spec: {
      goal: "Let a user say an expense out loud and have it saved with amount, category and date.",
      doneWhen: ["Speech turns into text on the phone", "The amount and category are filled in from the text", "The user can fix a wrong category before saving", "A daily total shows on the home screen"],
      rules: "Speech recognition on the device · ask before saving · no new packages without asking",
    },
    features: [{ name: "Expense from speech", how: "On-device speech to text, then a small model or rules pick amount and category.", where: "on-device", why: "Money data stays private and it works offline." }],
  },
  {
    key: "trip-buddy",
    icon: "map",
    name: "AI trip buddy",
    learn: "Offline cache + LLM planning",
    level: "Intermediate",
    idea: "Plan a day of travel with AI and keep the plan for when there is no internet.",
    spec: {
      goal: "Let travellers save a trip plan and open it without internet.",
      doneWhen: ["Saved trips open in airplane mode", "A badge shows \"Offline copy\"", "Changes sync when back online", "A clear message shows when the phone storage is full"],
      rules: "No new packages without asking · no secrets in the app · keep the current state management",
    },
    features: [{ name: "Plan my day", how: "A cloud model makes a day plan as JSON from places the app found.", where: "cloud", why: "Long plans need a large model; the result is cached for offline use." }],
  },
  {
    key: "mood-journal",
    icon: "heart",
    name: "Kind mood journal",
    learn: "Safe AI replies + privacy",
    level: "Beginner",
    idea: "Write a short daily note and get one kind, safe reflection from AI.",
    spec: {
      goal: "Let a user write a short daily note and get one kind reflection sentence back.",
      doneWhen: ["A note can be saved for today", "The reflection is one or two sentences", "Crisis words show a help line instead of an AI reply", "Notes are stored only on the phone"],
      rules: "Never give medical advice · keep notes on the device · reply in plain, kind words",
    },
    features: [{ name: "Daily reflection", how: "A model writes one kind sentence; a safety check runs first.", where: "cloud", why: "Better wording from a large model; only today's note is sent." }],
  },
  {
    key: "menu-translator",
    icon: "languages",
    name: "Menu translator",
    learn: "Text recognition + translation",
    level: "Beginner",
    idea: "Point the camera at a menu and see each dish translated with a short description.",
    spec: {
      goal: "Let a traveller photograph a menu and read each dish in their own language.",
      doneWhen: ["Text is read from the photo on the phone", "Each dish shows a translation", "Allergy words like peanut are highlighted", "It says clearly when no text was found"],
      rules: "Read text on the device · send only the text, never the photo · no new packages without asking",
    },
    features: [{ name: "Menu text reader", how: "On-device text recognition, then translation of the found lines.", where: "on-device", why: "Fast and private; the photo never leaves the phone." }],
  },
  {
    key: "budget-coach",
    icon: "wallet",
    name: "Pocket budget coach",
    learn: "Structured JSON output",
    level: "Intermediate",
    idea: "Paste last week's spending and get 3 simple saving tips as a checklist.",
    spec: {
      goal: "Turn a list of last week's spending into 3 simple saving tips the user can tick off.",
      doneWhen: ["The AI reply is checked against a JSON schema", "Exactly 3 tips show as a checklist", "Bad or empty input shows a friendly message", "No bank details are stored"],
      rules: "Validate every AI reply · never ask for bank details · call the AI through our own server",
    },
    features: [{ name: "Saving tips", how: "A cloud model returns {\"tips\":[…]} which the app validates.", where: "cloud", why: "Needs reasoning over a list; only totals are sent." }],
  },
  {
    key: "recipe-helper",
    icon: "chef",
    name: "Fridge recipe helper",
    learn: "Prompt tests (evals)",
    level: "Beginner",
    idea: "List what is in your fridge and get one simple recipe that uses it.",
    spec: {
      goal: "Let a user type what is in the fridge and get one simple recipe using only those items.",
      doneWhen: ["The recipe uses only listed items plus basics", "Steps are numbered and short", "It says so when no recipe is possible", "10 test inputs pass in the AI feature lab"],
      rules: "Never invent ingredients · keep replies under 150 words · no new packages without asking",
    },
    features: [{ name: "Recipe from my fridge", how: "A cloud model writes one recipe; tests check it uses only listed items.", where: "cloud", why: "Good recipes need a large model; the list is short and not personal." }],
  },
];

/** A new project from a brief: idea, spec for the agent, AI feature and starter files. */
export function projectFromBrief(brief: Brief, platform: Platform): Project {
  return blankProject(platform, brief.name, {
    idea: brief.idea,
    summary: brief.idea,
    spec: { ...brief.spec, doneWhen: [...brief.spec.doneWhen] },
    aiFeatures: brief.features.map((f) => ({ id: newId(), ...f })),
    status: "building",
  });
}
