// The AI agent in "Build with AI" (design board 11): the learner writes a spec, the agent
// plans small steps, writes the code for each step, and grades the learner's explanation.
//  POST { action: "score", spec, platform }                         -> { score, tip, parts, demo }
//  POST { action: "plan",  spec, platform, appName, files: paths }  -> { steps: [{ title, why, covers }], demo }
//  POST { action: "step",  spec, platform, appName, step, files, feedback?, decisions? }
//                                                                    -> { changes: [{ path, content }], explain, tests, question?, demo }
//  POST { action: "check", explanation, step: { title, explain }, diff } -> { correct, gap, feedback, demo }
// Every request may send { explain, language } (comfort settings). Without ANTHROPIC_API_KEY the
// agent runs a transparent, rule-based demo so the whole loop still works (demo: true).

import { NextResponse } from "next/server";
import { askClaude, clean, extractJson } from "@/lib/ai";
import { aiStyleNote } from "@/lib/ai-style";
import { PLATFORMS, type Platform } from "@/lib/profile";
import { camel, LAYOUT, PLACEHOLDER, type ProjectFile } from "@/lib/starter-files";
import { limitAi, readJson, tooLarge } from "@/lib/rate-limit";

type Spec = { goal: string; doneWhen: string[]; rules: string };
type StepIn = { title: string; why: string; covers: number[]; index: number; total: number };

const PLATFORM_IDS = Object.keys(PLATFORMS) as Platform[];
const MAX_FILES = 40;
const MAX_FILE = 30000;
const MAX_TOTAL = 120000;

const bad = (error: string, status = 400) => NextResponse.json({ error }, { status });
const obj = (v: unknown) => (v && typeof v === "object" ? (v as Record<string, unknown>) : {});

function readSpec(v: unknown): Spec {
  const o = obj(v);
  return {
    goal: clean(o.goal, 600),
    doneWhen: (Array.isArray(o.doneWhen) ? o.doneWhen : []).map((d) => clean(d, 200)).filter(Boolean).slice(0, 8),
    rules: clean(o.rules, 600),
  };
}

function safePath(p: unknown) {
  const s = typeof p === "string" ? p.trim().replace(/^\.?\/+/, "") : "";
  if (!s || s.length > 160 || s.includes("..") || !/^[\w.\-/ ]+$/.test(s)) return "";
  return s;
}

function readFiles(v: unknown): ProjectFile[] | string {
  if (!Array.isArray(v)) return [];
  if (v.length > MAX_FILES) return `Too many files (max ${MAX_FILES}).`;
  let total = 0;
  const out: ProjectFile[] = [];
  for (const f of v) {
    const o = obj(f);
    const path = safePath(o.path);
    if (!path || typeof o.content !== "string") continue;
    if (o.content.length > MAX_FILE) return `The file ${path} is too long for the agent (max ${MAX_FILE.toLocaleString("en-US")} characters).`;
    total += o.content.length;
    out.push({ path, content: o.content.replace(/\r\n/g, "\n") });
  }
  if (total > MAX_TOTAL) return "The project is too big to send to the agent at once.";
  return out;
}

const specText = (s: Spec) =>
  [`Goal: ${s.goal || "(none)"}`, `Done when:\n${s.doneWhen.map((d, i) => `${i}. ${d}`).join("\n") || "(none)"}`, `Rules for the AI: ${s.rules || "(none)"}`].join("\n");

// ---------- score ----------

const VAGUE = ["nice", "good", "better", "great", "etc", "stuff", "things", "somehow", "fast", "easy", "modern", "beautiful", "user-friendly", "cool", "properly", "intuitive", "seamless", "nicely"];
const EDGE = /no internet|error|fail|empty|full|invalid|wrong|denied|permission|timeout|too (dark|long|big|blurry)|blurry|no (answer|result|text|data)|not found|says so|crisis/i;

function demoScore(spec: Spec) {
  const words = spec.goal.split(/\s+/).filter(Boolean).length;
  const ruleCount = spec.rules.split(/[·;,\n]| and /).map((r) => r.trim()).filter((r) => r.length > 3).length;
  const all = [spec.goal, ...spec.doneWhen].join(" ");
  const vague = VAGUE.filter((w) => new RegExp(`\\b${w.replace("-", "\\-")}\\b`, "i").test(all));
  const parts = [
    { label: "Goal is one clear sentence (8+ words)", points: Math.min(25, words >= 8 ? 25 : words * 3), max: 25 },
    { label: "“Done when” items you can check (3+)", points: Math.min(30, spec.doneWhen.length * 10), max: 30 },
    { label: "Rules for the AI (2+)", points: ruleCount >= 2 ? 15 : ruleCount === 1 ? 8 : 0, max: 15 },
    { label: "Says what happens when things go wrong", points: EDGE.test(all) ? 20 : 0, max: 20 },
    { label: "No vague words", points: Math.max(0, 10 - vague.length * 5), max: 10 },
  ];
  const score = parts.reduce((s, p) => s + p.points, 0);
  const topic = `${spec.goal} ${spec.doneWhen.join(" ")}`;
  let tip: string;
  if (words < 4) tip = "Start with one sentence: who does what, and why.";
  else if (spec.doneWhen.length < 3) tip = "Add another “done when” item you can check by hand, like “A message shows when there is no internet”.";
  else if (!EDGE.test(all))
    tip = /save|offline|storage|cache|photo|download|store/i.test(topic)
      ? "Say what should happen when the phone is full. If you leave it out, the AI has to guess."
      : /ai|chat|cloud|api|server|sync|online/i.test(topic)
        ? "Say what should happen when there is no internet. If you leave it out, the AI has to guess."
        : "Say what should happen when something goes wrong, like empty input or an error.";
  else if (vague.length) tip = `Replace vague words like “${vague[0]}” with something you can check.`;
  else if (ruleCount < 2) tip = "Add a rule for the AI, for example “No new packages without asking”.";
  else tip = "Clear spec. Keep each change small so you can check every step.";
  return { score, tip, parts };
}

const SCORE_SYSTEM = `You rate how clear a learner's spec is for an AI coding agent that will build a mobile app feature.
Score 0-100: a clear goal sentence, checkable "done when" items, rules for the AI, what happens in edge cases (offline, empty, errors, full storage), no vague words.
Reply with ONLY JSON: {"score": number, "tip": "ONE short, concrete tip that would most improve the spec, e.g. 'Say what should happen when the phone is full.'"}`;

// ---------- plan ----------

const STOP = new Set("a an the and or of to in on at for with from by is are be can it its this that when then than as into out up my your their our user users app".split(" "));

/** A short function name from an item: "Saved trips open in airplane mode" -> "savedTripsOpen". */
function fnName(text: string) {
  const words = text
    .replace(/[^A-Za-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w && !STOP.has(w.toLowerCase()) && /^[A-Za-z]/.test(w))
    .slice(0, 3);
  return camel(words.join(" ") || "newFeature");
}

const shortTitle = (t: string, max = 52) => (t.length > max ? `${t.slice(0, max - 1).trimEnd()}…` : t);

function demoPlan(spec: Spec) {
  const items = spec.doneWhen.slice(0, 4);
  const steps: { title: string; why: string; covers: number[] }[] = items.map((item, i) => ({
    title: shortTitle(item),
    why: `Adds the code for “${item}”, one small change you can check.`,
    covers: [i],
  }));
  if (steps.length < 2) {
    const base = spec.goal || "the main feature";
    if (!steps.length) steps.push({ title: shortTitle(`Main feature: ${base}`), why: "Adds the core of your goal as one small function.", covers: [] });
    steps.push({ title: "Friendly message for empty input and errors", why: "So the app never crashes or shows a blank screen.", covers: [] });
  }
  steps.push({ title: "Write tests for the done-when list", why: "Tests catch mistakes when you or the AI change the code later.", covers: [] });
  return steps.slice(0, 6);
}

const PLAN_SYSTEM = `You are an AI coding agent planning work for a learner's mobile app. Split the spec into 3 to 6 small steps in build order.
Each step changes at most 3 files and can be checked by the learner. The last step writes tests for the "done when" items.
Reply with ONLY JSON: {"steps":[{"title":"short step title (max 50 chars)","why":"one plain sentence","covers":[indexes of the done-when items this step completes]}]}`;

// ---------- step ----------

function questionFor(spec: Spec) {
  const t = `${spec.goal} ${spec.doneWhen.join(" ")}`;
  if (/save|offline|cache|store|history|keep|notes|journal/i.test(t))
    return { text: "How long should saved data be kept?", options: ["Keep 30 days", "Keep until deleted", "Ask me each time"] };
  if (/photo|camera|image|picture/i.test(t))
    return { text: "Where should photos be processed?", options: ["Only on the phone", "Cloud if the phone is too slow", "Ask the user each time"] };
  if (/ai|chat|reply|answer|model/i.test(t))
    return { text: "What should the app show while the AI is thinking?", options: ["A spinner", "Words as they arrive", "A short tip"] };
  return { text: "What should happen when something goes wrong?", options: ["Show a friendly message", "Retry once, then a message", "Ask me each time"] };
}

/** Adds the feature to the home screen: import, remove placeholder, one new line in the list. */
function addToHome(platform: Platform, home: ProjectFile, fn: string, featurePath: string) {
  const L = LAYOUT[platform];
  let lines = home.content.split("\n");
  const imp = L.importLine(fn, home.path, featurePath);
  if (imp && !lines.includes(imp)) {
    let last = -1;
    lines.forEach((l, i) => {
      if (/^import\b/.test(l)) last = i;
    });
    if (last >= 0) lines.splice(last + 1, 0, imp);
    else lines.unshift(imp, "");
  }
  const use = L.useLine(fn, "sample");
  if (lines.some((l) => l.trim() === use)) return lines.join("\n");
  const open = lines.findIndex((l) => L.listOpen.test(l));
  if (open < 0) return [...lines, "", `// Show ${fn}: ${use}`].join("\n");
  let close = lines.findIndex((l, i) => i > open && L.listClose.test(l));
  if (close < 0) close = open + 1;
  const indentOf = (s: string) => s.match(/^\s*/)?.[0] ?? "";
  const childIndent = close > open + 1 ? indentOf(lines[open + 1]) : `${indentOf(lines[open])}  `;
  lines.splice(close, 0, `${childIndent}${use}`);
  lines = lines.filter((l) => !l.includes(PLACEHOLDER));
  return lines.join("\n");
}

function demoStep(spec: Spec, platform: Platform, appName: string, step: StepIn, files: ProjectFile[], feedback: string, decisions: string[]) {
  const L = LAYOUT[platform];
  const byPath = new Map(files.map((f) => [f.path, f.content]));
  const notes = [
    ...(spec.rules ? [`Rules followed: ${spec.rules.slice(0, 160)}`] : []),
    ...decisions.map((d) => `Decision: ${d.slice(0, 160)}`),
    ...(feedback ? [`Changed after your feedback: ${feedback.slice(0, 200)}`] : []),
  ];
  const changes: { path: string; content: string }[] = [];

  if (/test/i.test(step.title) && !step.covers.length) {
    const items = spec.doneWhen.length ? spec.doneWhen.slice(0, 4) : [spec.goal || step.title];
    const tests = items.map((item) => ({ fn: fnName(item), item })).filter((t) => byPath.has(L.featurePath(files, t.fn)));
    const list = tests.length ? tests : [{ fn: fnName(items[0]), item: items[0] }];
    const path = L.testPath(files, appName);
    changes.push({ path, content: L.testFile({ tests: list, app: appName }) });
    return {
      changes,
      explain: `It adds ${list.length * 2} tests in ${path.split("/").pop()}: each feature is checked once with a normal input and once with empty input.${feedback ? " It also follows your feedback." : ""}`,
      tests: list.flatMap((t) => [`${t.fn}("sample") returns ok`, `${t.fn}("  ") returns a friendly message, not a crash`]),
    };
  }

  const item = step.covers.length ? spec.doneWhen[step.covers[0]] ?? step.title : step.title.replace(/^Main feature:\s*/i, "");
  const fn = fnName(item);
  const featurePath = L.featurePath(files, fn);
  changes.push({ path: featurePath, content: L.featureFile({ fn, item, goal: spec.goal, notes }) });
  const homePath = L.home(files);
  const home = homePath ? files.find((f) => f.path === homePath) : undefined;
  if (home) changes.push({ path: home.path, content: addToHome(platform, home, fn, featurePath) });

  return {
    changes,
    explain: `It adds ${fn}(), which checks one input and gives back a friendly message instead of crashing${home ? ", and shows the result on the home screen" : ""}.${feedback ? " It also follows your feedback." : ""}`,
    tests: [`${fn}("sample") returns ok`, `${fn}("  ") returns a friendly message, not a crash`, `By hand on a phone: ${item}`],
    ...(step.index === 1 ? { question: questionFor(spec) } : {}),
  };
}

const STEP_SYSTEM = (platform: Platform) => `You are an AI coding agent writing code for a learner's ${PLATFORMS[platform].name} (${PLATFORMS[platform].lang}) app, one small step at a time.
Do ONLY the given step. Change at most 3 files. Keep the change small and readable. Follow the learner's rules.
Never put API keys or secrets in the app. Handle errors and empty states. No new packages unless the rules allow it.
Reply with ONLY JSON:
{
  "changes": [{"path": "relative/file/path", "content": "the FULL new content of the file"}],
  "explain": "1-2 plain sentences: what the change does, for a beginner",
  "tests": ["3-5 short test cases for this step (the learner will run them; you don't run them)"],
  "question": {"text": "one decision you need from the learner, if any", "options": ["2-3 short choices"]} or null
}`;

// ---------- check ----------

const CHECK_SYSTEM = `A learner explains, in their own words, a code change an AI agent made. Decide if the explanation is basically correct (not perfect).
Reply with ONLY JSON: {"correct": true or false, "gap": "ONE short thing they missed, as a question (e.g. 'What if the cache is stale?'), or '' if nothing important", "feedback": "one short, kind sentence"}`;

const KEY_STOP = new Set("the and that this with from into your have will just then them they what when which there their about adds add added it's its for not but can does uses use used one code change file function returns return result".split(" "));

function keyWords(text: string) {
  return new Set(
    text
      .replace(/([a-z])([A-Z])/g, "$1 $2")
      .toLowerCase()
      .split(/[^a-z]+/)
      .filter((w) => w.length > 3 && !KEY_STOP.has(w))
      .map((w) => w.slice(0, 5)),
  );
}

function demoCheck(explanation: string, step: { title: string; explain: string }, diff: string) {
  const words = explanation.split(/\s+/).filter(Boolean).length;
  const theirs = keyWords(explanation);
  const ours = keyWords(`${step.title} ${step.explain} ${diff.split("\n").filter((l) => l.startsWith("+")).join(" ")}`);
  const overlap = [...theirs].filter((w) => ours.has(w));
  const correct = words >= 6 && overlap.length >= 2;
  const e = explanation.toLowerCase();
  const gap = !correct
    ? "Which function was added, and what does it give back?"
    : /empty|blank|nothing|no input/.test(e)
      ? /test/.test(e) || /test/i.test(step.title)
        ? ""
        : "How would you test it?"
      : "What happens when the input is empty?";
  const feedback = correct
    ? `Good: you named the key parts (${overlap.slice(0, 3).join(", ")}…).`
    : words < 6
      ? "Try one or two full sentences: what it adds and what it does."
      : "Not quite yet. Look at the green lines: what new function is there and what does it do?";
  return { correct, gap, feedback };
}

// ---------- route ----------

export async function POST(req: Request) {
  const blocked = tooLarge(req, 2_000_000) ?? limitAi(req);
  if (blocked) return blocked;
  let body: Record<string, unknown>;
  try {
    body = obj(await readJson(req, 2_000_000));
  } catch {
    return bad("Invalid request.");
  }
  const action = body.action;
  const style = aiStyleNote(clean(body.explain, 20), clean(body.language, 5));

  if (action === "check") {
    const explanation = clean(body.explanation, 1500);
    if (explanation.length < 3) return bad("Please write (or say) what the change does first.");
    const st = obj(body.step);
    const step = { title: clean(st.title, 200), explain: clean(st.explain, 800) };
    const diff = clean(body.diff, 8000);
    const result = await askClaude({
      system: `${CHECK_SYSTEM}\n${style}`,
      messages: [{ role: "user", content: `Step: ${step.title}\nAgent's own summary: ${step.explain}\n\nThe change (+ added, - removed):\n${diff}\n\nLearner's explanation:\n${explanation}` }],
      maxTokens: 300,
      temperature: 0,
    });
    if (!result) return NextResponse.json({ ...demoCheck(explanation, step, diff), demo: true });
    if (!result.ok) return bad(result.error, 502);
    const v = extractJson<{ correct?: unknown; gap?: unknown; feedback?: unknown }>(result.text);
    if (!v || typeof v.correct !== "boolean") return bad("The AI's grade came back in the wrong shape. Please try again.", 502);
    return NextResponse.json({ correct: v.correct, gap: clean(v.gap, 300), feedback: clean(v.feedback, 300), demo: false });
  }

  const platform = body.platform as Platform;
  if (!PLATFORM_IDS.includes(platform)) return bad("Please pick a platform.");
  const spec = readSpec(body.spec);

  if (action === "score") {
    if (!spec.goal && !spec.doneWhen.length) return bad("Write a goal first.");
    const result = await askClaude({
      system: `${SCORE_SYSTEM}\n${style}`,
      messages: [{ role: "user", content: `Platform: ${PLATFORMS[platform].name}\n${specText(spec)}` }],
      maxTokens: 200,
      temperature: 0,
    });
    if (!result) return NextResponse.json({ ...demoScore(spec), demo: true });
    if (!result.ok) return bad(result.error, 502);
    const v = extractJson<{ score?: unknown; tip?: unknown }>(result.text);
    if (!v || typeof v.score !== "number") return bad("The AI's score came back in the wrong shape. Please try again.", 502);
    return NextResponse.json({ score: Math.max(0, Math.min(100, Math.round(v.score))), tip: clean(v.tip, 300), parts: [], demo: false });
  }

  const appName = clean(body.appName, 80) || "My AI app";

  if (action === "plan") {
    if (spec.goal.length < 5) return bad("Please write the goal first (one sentence).");
    const paths = (Array.isArray(body.files) ? body.files : []).map(safePath).filter(Boolean).slice(0, MAX_FILES);
    const result = await askClaude({
      system: `${PLAN_SYSTEM}\n${style}`,
      messages: [{ role: "user", content: `App: ${appName} (${PLATFORMS[platform].name}, ${PLATFORMS[platform].lang})\nFiles: ${paths.join(", ") || "(none)"}\n\n${specText(spec)}` }],
      maxTokens: 900,
      temperature: 0.2,
    });
    if (!result) return NextResponse.json({ steps: demoPlan(spec), demo: true });
    if (!result.ok) return bad(result.error, 502);
    const v = extractJson<{ steps?: unknown }>(result.text);
    const steps = (Array.isArray(v?.steps) ? v.steps : [])
      .slice(0, 6)
      .map((s) => {
        const o = obj(s);
        return {
          title: shortTitle(clean(o.title, 120), 60),
          why: clean(o.why, 300),
          covers: (Array.isArray(o.covers) ? o.covers : []).filter((n): n is number => Number.isInteger(n) && n >= 0 && n < spec.doneWhen.length),
        };
      })
      .filter((s) => s.title);
    if (steps.length < 2) return bad("The AI's plan came back in the wrong shape. Please try again.", 502);
    return NextResponse.json({ steps, demo: false });
  }

  if (action === "step") {
    const st = obj(body.step);
    const step: StepIn = {
      title: clean(st.title, 200),
      why: clean(st.why, 400),
      covers: (Array.isArray(st.covers) ? st.covers : []).filter((n): n is number => Number.isInteger(n) && n >= 0 && n < spec.doneWhen.length),
      index: Number.isInteger(st.index) ? Number(st.index) : 1,
      total: Number.isInteger(st.total) ? Number(st.total) : 1,
    };
    if (!step.title) return bad("Missing the step to build.");
    const files = readFiles(body.files);
    if (typeof files === "string") return bad(files);
    const feedback = clean(body.feedback, 600);
    const decisions = (Array.isArray(body.decisions) ? body.decisions : []).map((d) => clean(d, 200)).filter(Boolean).slice(0, 5);

    const result = await askClaude({
      system: `${STEP_SYSTEM(platform)}\n${style}`,
      messages: [
        {
          role: "user",
          content: [
            `App: ${appName}`,
            specText(spec),
            decisions.length ? `Learner's decisions so far:\n- ${decisions.join("\n- ")}` : "",
            `Step ${step.index} of ${step.total}: ${step.title}\nWhy: ${step.why}`,
            feedback ? `The learner asked for this change to your last attempt at this step: ${feedback}` : "",
            `Project files:\n${files.map((f) => `--- ${f.path}\n${f.content}`).join("\n\n").slice(0, 60000)}`,
          ]
            .filter(Boolean)
            .join("\n\n"),
        },
      ],
      maxTokens: 6000,
      temperature: 0.2,
    });
    if (!result) return NextResponse.json({ ...demoStep(spec, platform, appName, step, files, feedback, decisions), demo: true });
    if (!result.ok) return bad(result.error, 502);
    const v = obj(extractJson(result.text));
    const changes = (Array.isArray(v.changes) ? v.changes : [])
      .slice(0, 4)
      .map((c) => {
        const o = obj(c);
        return { path: safePath(o.path), content: typeof o.content === "string" ? o.content.slice(0, MAX_FILE) : "" };
      })
      .filter((c) => c.path && c.content);
    if (!changes.length) return bad("The AI's change came back in the wrong shape. Please try again.", 502);
    const q = obj(v.question);
    const options = (Array.isArray(q.options) ? q.options : []).map((o) => clean(o, 60)).filter(Boolean).slice(0, 3);
    return NextResponse.json({
      changes,
      explain: clean(v.explain, 600),
      tests: (Array.isArray(v.tests) ? v.tests : []).map((t) => clean(t, 200)).filter(Boolean).slice(0, 6),
      ...(clean(q.text, 200) && options.length >= 2 ? { question: { text: clean(q.text, 200), options } } : {}),
      demo: false,
    });
  }

  return bad("Unknown action.");
}
