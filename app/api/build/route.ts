// Plan an app with AI: turns an app idea into screens, AI features, ordered tasks
// (each with a prompt the learner can paste into an AI coding agent) and risks.
// Without ANTHROPIC_API_KEY it builds a sensible plan from a template (demo: true).

import { NextResponse } from "next/server";
import { askClaude, clean, extractJson } from "@/lib/ai";
import { aiStyleNote } from "@/lib/ai-style";
import { PLATFORMS, type Platform } from "@/lib/profile";
import type { BuildSpec, Where } from "@/lib/projects";
import { limitAi, readJson, tooLarge } from "@/lib/rate-limit";

const PLATFORM_IDS = Object.keys(PLATFORMS) as Platform[];

const STACK: Record<Platform, { ui: string; vision: string; speech: string; storage: string; test: string; files: string }> = {
  ios: {
    ui: "SwiftUI",
    vision: "Apple's Vision framework (or a small Core ML model)",
    speech: "Apple's Speech framework",
    storage: "SwiftData",
    test: "XCTest / Swift Testing",
    files: "Views/, Models/, Services/",
  },
  android: {
    ui: "Jetpack Compose",
    vision: "Google ML Kit (on-device)",
    speech: "Android SpeechRecognizer",
    storage: "Room",
    test: "JUnit + Compose UI tests",
    files: "ui/, data/, domain/",
  },
  flutter: {
    ui: "Flutter widgets (Material 3)",
    vision: "the google_mlkit packages (on-device)",
    speech: "the speech_to_text package",
    storage: "the drift or hive package",
    test: "flutter_test",
    files: "lib/screens/, lib/models/, lib/services/",
  },
  rn: {
    ui: "React Native with Expo and TypeScript",
    vision: "an on-device ML Kit library for React Native",
    speech: "expo-speech-recognition",
    storage: "expo-sqlite or AsyncStorage",
    test: "Jest + React Native Testing Library",
    files: "app/ (screens), components/, lib/",
  },
};

const SYSTEM = `You are a senior mobile engineer helping a learner plan an AI-powered mobile app they will build with an AI coding agent.
Reply with ONLY one JSON object, no other text, in exactly this shape:
{
  "name": "short app name (2-4 words)",
  "summary": "2-3 plain sentences: who it is for and what it does",
  "screens": [{ "name": "Screen name", "purpose": "one sentence" }],
  "aiFeatures": [{ "name": "feature", "how": "how it works technically, one or two sentences", "where": "on-device" | "cloud", "why": "why on-device or cloud (privacy, cost, speed, quality)" }],
  "tasks": [{ "title": "short task title", "prompt": "a clear spec to paste into an AI coding agent", "doneWhen": ["checkable result", "..."] }],
  "risks": ["privacy, cost or safety risk and how to reduce it"]
}
Rules:
- 3 to 6 screens, 1 to 3 AI features, 6 to 10 tasks in build order, 3 to 5 risks.
- Every task "prompt" must contain these labelled parts on separate lines: "Goal:", "Files/screens:", "Rules:", "Done when:". Use the platform's real tools and language. Keep each prompt under 1200 characters.
- Never put API keys inside the app: cloud AI calls go through the learner's own small server/proxy.
- Include a task for error/empty/offline states and a task for testing the AI feature with a small eval set.
- Use plain, simple English. The learner may be a beginner.`;

const STOP = new Set(
  "a an the and or for to of in on with my your app apps that this is it be can will i want would like which who what where how you me us people users user helps help lets makes tells shows uses scans tracks gives finds build create simple small new".split(" "),
);

/** "Photo understanding" -> "photo understanding", but "AI chat helper" stays as it is. */
function lowerFirst(s: string) {
  return /^[A-Z][a-z]/.test(s) ? s[0].toLowerCase() + s.slice(1) : s;
}

function titleCase(s: string) {
  return s.replace(/\b\w/g, (c) => c.toUpperCase());
}

function nameFromIdea(idea: string) {
  // "A plant care app: ..." -> "Plant Care"; "A study app that ..." -> "Study App"
  const named = idea.match(/^\s*(?:an?|the|my)?\s*([\p{L}\p{N}][\p{L}\p{N} -]{1,28}?)\s+app\b/iu);
  if (named && !STOP.has(named[1].trim().toLowerCase())) {
    const w = named[1].trim().split(/\s+/).slice(-3);
    return titleCase(w.join(" ").toLowerCase()) + (w.length === 1 ? " App" : "");
  }
  const words = idea
    .replace(/[^\p{L}\p{N}\s-]/gu, " ")
    .split(/\s+/)
    .filter((w) => w && !STOP.has(w.toLowerCase()))
    .slice(0, 2);
  return words.length ? titleCase(words.join(" ").toLowerCase()) : "My AI App";
}

function demoSpec(idea: string, platform: Platform): BuildSpec {
  const s = STACK[platform];
  const p = PLATFORMS[platform];
  const t = idea.toLowerCase();
  const name = nameFromIdea(idea);
  const short = idea.length > 140 ? `${idea.slice(0, 137)}…` : idea;

  const features: BuildSpec["aiFeatures"] = [];
  if (/photo|camera|image|picture|scan|receipt|plant|food|label/.test(t)) {
    features.push({
      name: "Photo understanding",
      how: `Read text or find objects in a photo with ${s.vision} before sending anything anywhere.`,
      where: "on-device",
      why: "Photos are private and on-device is free and works offline.",
    });
  }
  if (/voice|speak|speech|talk|audio|listen/.test(t)) {
    features.push({
      name: "Voice input",
      how: `Turn the user's speech into text with ${s.speech}.`,
      where: "on-device",
      why: "Faster, free, and the recording never leaves the phone.",
    });
  }
  if (/chat|coach|tutor|assistant|help|advice|ask|question/.test(t)) {
    features.push({
      name: "AI chat helper",
      how: "Send the user's message plus a short system prompt to a large language model through your own server, and stream the reply.",
      where: "cloud",
      why: "Good conversation needs a large model; the server keeps your API key secret.",
    });
  }
  if (/summar|note|journal|diary|read|article|study|learn/.test(t)) {
    features.push({
      name: "Smart summary",
      how: "Send the user's text to a language model through your server and ask for a short summary in JSON.",
      where: "cloud",
      why: "Summaries need a strong model; send only the text the user chose.",
    });
  }
  if (features.length === 0) {
    features.push({
      name: "Smart suggestions",
      how: "Send a short description of what the user is doing to a language model through your server and show 3 suggestions.",
      where: "cloud",
      why: "A cloud model gives the best quality; the server hides your API key and can limit cost.",
    });
  }
  const aiFeatures = features.slice(0, 3);
  const main = aiFeatures[0];
  const cloud = aiFeatures.find((f) => f.where === "cloud");
  const second = aiFeatures[1];

  const screens: BuildSpec["screens"] = [
    { name: "Welcome", purpose: "Explains the app in one sentence and asks for any permissions it needs." },
    { name: "Home", purpose: "Shows the user's recent items and the main action button." },
    { name: main.name, purpose: `Where the user uses ${lowerFirst(main.name)} and sees the result.` },
    { name: "Details", purpose: "Shows one saved item with everything the AI found or wrote." },
    { name: "Settings", purpose: "Privacy choices, delete my data, and about." },
  ];

  const prompt = (goal: string, files: string, rules: string[], done: string[]) =>
    [
      `Goal: ${goal}`,
      `App: "${name}" — ${short}`,
      `Platform: ${p.name} (${p.lang}), UI with ${s.ui}.`,
      `Files/screens: ${files}`,
      `Rules:\n${rules.map((r) => `- ${r}`).join("\n")}`,
      `Done when:\n${done.map((d) => `- ${d}`).join("\n")}`,
      "Explain what you changed in a short list when you finish. Ask me before adding new libraries.",
    ].join("\n");

  const task = (title: string, goal: string, files: string, rules: string[], doneWhen: string[]) => ({
    title,
    prompt: prompt(goal, files, rules, doneWhen),
    doneWhen,
  });

  const tasks: BuildSpec["tasks"] = [
    task(
      "Set up the project and navigation",
      "Create a new project with empty screens and navigation between them.",
      `${s.files} — screens: ${screens.map((x) => x.name).join(", ")}.`,
      ["Use the latest stable tools for this platform.", "Each screen is its own file with a title only.", "No AI code yet."],
      ["The app builds and runs on a simulator/emulator.", "You can move between all screens."],
    ),
    task(
      "Build the Home screen with fake data",
      "Build the Home screen UI showing a list of items from hard-coded sample data.",
      "Home screen + a small sample-data file.",
      ["Show an empty state when the list is empty.", "Support dark mode and large text.", "Every button has an accessibility label."],
      ["Home shows 5 sample items.", "Empty state shows when sample data is removed."],
    ),
    task(
      "Add the data model and saving",
      `Create the data model for one item and save items on the device with ${s.storage}.`,
      "Models folder + a storage/repository file. Connect it to Home and Details.",
      ["Keep storage code out of the UI files.", "Write 2 unit tests for saving and loading."],
      ["Items stay after closing and reopening the app.", `Unit tests pass with ${s.test}.`],
    ),
    task(
      "Create a safe AI proxy server",
      "Create a tiny server endpoint the app calls instead of calling the AI provider directly.",
      "A separate server folder (for example a serverless function) with one POST endpoint.",
      [
        "The API key lives only on the server in an environment variable — never in the app.",
        "Validate and limit input length. Return clear JSON errors.",
        "Add a simple per-user rate limit to control cost.",
      ],
      ["Calling the endpoint with sample text returns an AI answer.", "Searching the app code for the key finds nothing."],
    ),
    task(
      `Add ${lowerFirst(main.name)}`,
      `${main.how}`,
      `${main.name} screen + a service file for the AI call.`,
      [
        main.where === "cloud" ? "Call only your proxy server, never the AI provider directly." : "Run the model on the device; do not upload the data.",
        "Show a loading state and let the user cancel.",
        "Ask the model for JSON and check it before using it.",
      ],
      ["The feature works on 3 real examples.", "Bad or empty AI output shows a friendly message, not a crash."],
    ),
    ...(second
      ? [
          task(
            `Add ${lowerFirst(second.name)}`,
            second.how,
            `The screen where it is used + a service file.`,
            [second.where === "cloud" ? "Go through your proxy server." : "Keep it on-device.", "Reuse the loading and error UI from the first AI feature."],
            ["It works on 3 real examples.", "It can be turned off in Settings."],
          ),
        ]
      : []),
    task(
      "Handle errors, empty and offline states",
      "Make every screen behave well when there is no internet, no data, or the AI fails.",
      "All screens and the AI service files.",
      ["Show a retry button for network errors.", "Never show raw error text to users.", cloud ? "Time out AI calls after 20 seconds." : "Show progress for slow on-device work."],
      ["Airplane mode does not crash the app.", "Each error shows a clear message and a way forward."],
    ),
    task(
      "Test the AI feature with evals",
      `Write 10 test inputs for ${lowerFirst(main.name)} (normal, tricky, empty, and unsafe ones) with the expected result for each.`,
      "A tests/evals file + a small script or test that runs them.",
      ["Check the output format (valid JSON, length) automatically.", "Include one input that tries to make the AI ignore its rules."],
      ["At least 9 of 10 evals pass.", "You wrote down what to change in the prompt for any that fail."],
    ),
    task(
      "Privacy, settings and polish",
      "Finish Settings: explain what data goes to the cloud, add 'Delete my data', and polish the UI.",
      "Settings screen + any screen with small layout issues.",
      ["Use plain words in the privacy note.", "Test with the largest text size and a screen reader."],
      ["Delete my data removes everything saved.", "The app passes a quick accessibility check."],
    ),
  ];

  const risks = [
    "Privacy: users may enter personal information. Send only what the feature needs, and say clearly what goes to the cloud.",
    cloud
      ? "Cost: every cloud AI call costs money. Limit input size, add a rate limit per user, and cache repeated answers."
      : "Performance: on-device models can be slow on older phones. Test on a cheap device and show progress.",
    "Wrong answers: AI can be confidently wrong. Show results as suggestions the user can edit, and test with evals.",
    "Safety: users may try to make the AI say harmful things. Keep a clear system prompt and test unsafe inputs.",
  ];

  return {
    name,
    summary: `${/^[aeiou]/i.test(p.name) ? "An" : "A"} ${p.name} app for this idea: “${short.replace(/[.!?…]+$/, "")}”. It uses ${aiFeatures.map((f) => `${lowerFirst(f.name)} (${f.where})`).join(" and ")} to help the user.`,
    screens,
    aiFeatures,
    tasks,
    risks,
  };
}

const txt = (v: unknown, max: number) => clean(v, max);
const list = (v: unknown, max: number) => (Array.isArray(v) ? v.slice(0, max) : []);

/** Checks the model's JSON and keeps only well-formed parts. Returns null if it is unusable. */
function normalize(raw: unknown, fallbackName: string): BuildSpec | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const screens = list(r.screens, 8)
    .map((x) => ({ name: txt((x as Record<string, unknown>)?.name, 80), purpose: txt((x as Record<string, unknown>)?.purpose, 300) }))
    .filter((x) => x.name);
  const aiFeatures = list(r.aiFeatures, 4)
    .map((x) => {
      const o = (x ?? {}) as Record<string, unknown>;
      const where: Where = o.where === "on-device" ? "on-device" : "cloud";
      return { name: txt(o.name, 80), how: txt(o.how, 500), where, why: txt(o.why, 400) };
    })
    .filter((x) => x.name);
  const tasks = list(r.tasks, 12)
    .map((x) => {
      const o = (x ?? {}) as Record<string, unknown>;
      return {
        title: txt(o.title, 120),
        prompt: txt(o.prompt, 2500),
        doneWhen: list(o.doneWhen, 8).map((d) => txt(d, 300)).filter(Boolean),
      };
    })
    .filter((x) => x.title && x.prompt);
  const risks = list(r.risks, 8).map((x) => txt(x, 400)).filter(Boolean);
  if (!screens.length || !tasks.length) return null;
  return { name: txt(r.name, 60) || fallbackName, summary: txt(r.summary, 800), screens, aiFeatures, tasks, risks };
}

export async function POST(req: Request) {
  const blocked = tooLarge(req, 200_000) ?? limitAi(req);
  if (blocked) return blocked;
  let body: { idea?: unknown; platform?: unknown; explain?: unknown; language?: unknown };
  try {
    const parsed = await readJson(req, 200_000);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("bad body");
    body = parsed as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
  const idea = clean(body?.idea, 1500);
  if (idea.length < 10) {
    return NextResponse.json({ error: "Please describe your app idea in at least one sentence (10+ characters)." }, { status: 400 });
  }
  const platform = body?.platform as Platform;
  if (!PLATFORM_IDS.includes(platform)) {
    return NextResponse.json({ error: "Please pick a platform." }, { status: 400 });
  }

  const result = await askClaude({
    system: `${SYSTEM}\n${aiStyleNote(clean(body.explain, 20), clean(body.language, 5))}`,
    messages: [
      {
        role: "user",
        content: `Platform: ${PLATFORMS[platform].name} (${PLATFORMS[platform].lang}). Suggested tools: UI ${STACK[platform].ui}, storage ${STACK[platform].storage}, tests ${STACK[platform].test}.\nApp idea:\n${idea}`,
      },
    ],
    maxTokens: 4000,
    temperature: 0.4,
  });

  if (!result) return NextResponse.json({ spec: demoSpec(idea, platform), demo: true });
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: 502 });
  const spec = normalize(extractJson(result.text), nameFromIdea(idea));
  if (!spec) {
    return NextResponse.json({ error: "The AI's answer came back in the wrong shape. Please try again." }, { status: 502 });
  }
  return NextResponse.json({ spec, demo: false });
}
