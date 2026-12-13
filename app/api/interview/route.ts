// Career hub API: mock interview questions, rubric feedback, CV bullet points and job matches.
// With ANTHROPIC_API_KEY set, Claude writes and grades; without it, the question bank and
// rule-based grading in lib/interview-bank.ts give honest demo results (demo: true).

import { NextResponse } from "next/server";
import { createHash } from "node:crypto";
import { askClaude, clean, extractJson } from "@/lib/ai";
import { aiStyleNote } from "@/lib/ai-style";
import { JOB_SKILL_IDS, JOB_SKILLS, matchSkills, skillsInDescription, type LearnerEvidence } from "@/lib/job-match";
import { PLATFORMS, type Platform } from "@/lib/profile";
import {
  clampScore,
  findBankQuestion,
  gradeAnswer,
  isLevel,
  isTopic,
  LEVELS,
  pickBankQuestion,
  rubricTip,
  RUBRIC,
  TOPICS,
  type Rubric,
  type Topic,
} from "@/lib/interview-bank";
import { limitAi, readJson, tooLarge } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

const COACH = `You are an experienced mobile engineering interviewer and coach at AppMind Academy.
You help learners (often beginners and non-native English speakers) practise for mobile developer jobs (iOS/Swift, Android/Kotlin, Flutter/Dart, React Native/TypeScript) in the AI era.
Use plain, friendly English. Be honest and specific. Never invent facts about the learner.
Reply with JSON only, no extra text.`;

/** The coach prompt plus the learner's comfort settings (explain level and language). */
function system(body: Record<string, unknown>) {
  return `${COACH}\n${aiStyleNote(clean(body.explain, 10), clean(body.language, 5))}`;
}

/** Stable id for a question the AI wrote, so XP for answering it is only given once. */
function questionId(q: string) {
  return `ai-${createHash("sha256").update(q.toLowerCase().replace(/\s+/g, " ").trim()).digest("hex").slice(0, 12)}`;
}

function bad(error: string, status = 400) {
  return NextResponse.json({ error }, { status });
}

function isPlatform(v: unknown): v is Platform {
  return typeof v === "string" && Object.prototype.hasOwnProperty.call(PLATFORMS, v);
}

function stringList(v: unknown, maxItems: number, maxLen: number): string[] {
  return Array.isArray(v)
    ? v.map((s) => clean(s, maxLen)).filter(Boolean).slice(0, maxItems)
    : [];
}

// ─── question ─────────────────────────────────────────────────────────────────

async function question(body: Record<string, unknown>) {
  const { platform, topic, level } = body;
  if (!isPlatform(platform)) return bad("Please choose a platform.");
  if (!isTopic(topic)) return bad("Please choose a topic.");
  if (!isLevel(level)) return bad("Please choose a level.");
  const asked = stringList(body.asked, 200, 500);

  const fromBank = () => {
    const { question: q, repeated } = pickBankQuestion(platform, topic, level, asked);
    return {
      id: q.id,
      question: q.question,
      keyPoints: q.keyPoints,
      modelAnswer: q.modelAnswer,
      topic,
      level: q.level,
      repeated,
    };
  };

  const p = PLATFORMS[platform];
  const result = await askClaude({
    system: system(body),
    temperature: 1,
    maxTokens: 900,
    messages: [
      {
        role: "user",
        content: `Write ONE interview question for a ${LEVELS[level].name.toLowerCase()} ${p.name} (${p.lang}) developer role.
Topic: ${TOPICS[topic].name} — ${TOPICS[topic].detail}.
${topic === "behavioural" ? "Make it a behavioural question that a mobile developer could answer with a real story." : `Make it specific to ${p.name} where that matters, and relevant to building apps in the AI era.`}
Do not repeat or closely copy these questions already asked:
${asked.slice(-15).map((q) => `- ${q}`).join("\n") || "- (none yet)"}

Return JSON: {"question": string (one or two sentences), "keyPoints": string[] (3 to 5 short points a strong answer covers), "modelAnswer": string (a strong answer in 70-130 words, plain English)}`,
      },
    ],
  });

  if (!result) return NextResponse.json({ ...fromBank(), demo: true });
  if (!result.ok) return bad(result.error, 502);

  const data = extractJson<{ question?: unknown; keyPoints?: unknown; modelAnswer?: unknown }>(result.text);
  const q = clean(data?.question, 600);
  const keyPoints = stringList(data?.keyPoints, 6, 200);
  const modelAnswer = clean(data?.modelAnswer, 1500);
  // If the AI reply is not usable, a question from the bank is still a good question.
  if (!q || keyPoints.length < 2) return NextResponse.json({ ...fromBank(), demo: false });
  const known = findBankQuestion(q);
  return NextResponse.json({ id: known?.id ?? questionId(q), question: q, keyPoints, modelAnswer, topic, level, repeated: false, demo: false });
}

// ─── feedback ─────────────────────────────────────────────────────────────────

type AiFeedback = { score?: unknown; strengths?: unknown; improve?: unknown; modelAnswer?: unknown; rubric?: unknown; tip?: unknown };

async function feedback(body: Record<string, unknown>) {
  const q = clean(body.question, 1000);
  const answer = clean(body.answer, 6000);
  if (!q) return bad("The question is missing.");
  if (!answer) return bad("Please type your answer first.");
  const topic: Topic | undefined = isTopic(body.topic) ? body.topic : undefined;
  const platform = isPlatform(body.platform) ? PLATFORMS[body.platform] : null;

  // Trust the bank's key points when the question came from it; otherwise use the ones sent.
  const bank = findBankQuestion(q);
  const keyPoints = bank ? bank.keyPoints : stringList(body.keyPoints, 8, 300);
  const sentModel = clean(body.modelAnswer, 2000);
  const modelAnswer = bank?.modelAnswer || sentModel;

  const result = await askClaude({
    system: system(body),
    temperature: 0.3,
    maxTokens: 1200,
    messages: [
      {
        role: "user",
        content: `Grade this interview answer${platform ? ` for a ${platform.name} (${platform.lang}) developer role` : ""}.

Question: ${q}
${keyPoints.length ? `Key points a strong answer covers:\n${keyPoints.map((k) => `- ${k}`).join("\n")}` : ""}

Candidate's answer:
"""
${answer}
"""

Score from 1 (missing the point) to 5 (strong, complete and clear). Be fair to short but correct answers, and honest about wrong statements.
Also rate 4 rubric dimensions from 0 to 100:
- problemSolving: does the answer actually solve the problem, covering the key points in a sensible order?
- technicalDepth: correct, specific tools, APIs and trade-offs (not just buzzwords)?
- clearExplanation: main idea first, clear steps, easy to follow when spoken?
- measuringResults: does it say how success is measured or checked (numbers, before vs after, tests, metrics)? For behavioural questions: a clear result.
Return JSON: {"score": number 1-5, "rubric": {"problemSolving": number, "technicalDepth": number, "clearExplanation": number, "measuringResults": number}, "tip": string (ONE coaching sentence under 35 words: name what was strong, then the single change that would raise the lowest dimension), "strengths": string[] (1-3 specific things done well), "improve": string[] (1-4 specific, actionable fixes; mention anything technically wrong first), "modelAnswer": string (a strong answer in 70-130 words)}`,
      },
    ],
  });

  if (!result) {
    const fallbackModel =
      modelAnswer ||
      "No model answer saved for this question. A strong answer states the main idea in one sentence, explains how it works, names the tools you would use, and gives a short example from an app you built.";
    const fb = gradeAnswer(answer, keyPoints, bank?.match, fallbackModel, topic ?? bank?.topic);
    return NextResponse.json({ ...fb, demo: true });
  }
  if (!result.ok) return bad(result.error, 502);

  const data = extractJson<AiFeedback>(result.text);
  const raw = typeof data?.score === "number" ? data.score : Number(data?.score);
  if (!data || !Number.isFinite(raw)) return bad("The AI reply could not be read. Please try again.", 502);
  // If the AI left out the rubric, fall back to the rule-based one rather than inventing numbers.
  const local = gradeAnswer(answer, keyPoints, bank?.match, modelAnswer, topic ?? bank?.topic);
  const r = data.rubric && typeof data.rubric === "object" ? (data.rubric as Record<string, unknown>) : null;
  const rubric: Rubric = r && RUBRIC.every((d) => Number.isFinite(Number(r[d.id])))
    ? { problemSolving: clampScore(r.problemSolving), technicalDepth: clampScore(r.technicalDepth), clearExplanation: clampScore(r.clearExplanation), measuringResults: clampScore(r.measuringResults) }
    : local.rubric;
  return NextResponse.json({
    rubric,
    tip: clean(data.tip, 400) || rubricTip(rubric, local.missing, topic ?? bank?.topic),
    score: Math.min(5, Math.max(1, Math.round(raw))),
    strengths: stringList(data.strengths, 4, 400),
    improve: stringList(data.improve, 5, 400),
    modelAnswer: clean(data.modelAnswer, 2000) || modelAnswer,
    demo: false,
  });
}

// ─── CV bullets ───────────────────────────────────────────────────────────────

const FEATURES: [RegExp, string][] = [
  [/\b(ai|llm|gpt|chatgpt|claude|gemini|openai|anthropic|chatbot|prompt)\b/, "an LLM-powered AI feature"],
  [/\b(camera|vision|ocr|image|photo|scan)/, "image recognition from the camera"],
  [/\b(voice|speech|audio|transcri)/, "voice input"],
  [/\b(offline|cache|sync)/, "offline support"],
  [/\b(firebase|supabase|backend|server|rest|graphql)/, "a cloud backend"],
  [/\b(login|auth|sign[- ]?in|account)/, "secure sign-in"],
  [/\b(notification|push|reminder)/, "push notifications"],
  [/\b(payment|stripe|subscription|in-app purchase)/, "in-app payments"],
  [/\b(map|location|gps)/, "maps and location"],
  [/\b(on-device|core ml|coreml|ml kit|mlkit|tflite|litert|tensorflow)/, "on-device machine learning"],
];

function lowerFirst(s: string) {
  return s ? s[0].toLowerCase() + s.slice(1) : s;
}

function joinList(items: string[]) {
  return items.length <= 1 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

/** Template bullets built only from the learner's own words, with [placeholders] for numbers. */
function demoBullets(text: string, platform: Platform | null) {
  const p = platform ? PLATFORMS[platform] : null;
  const firstSentence = (text.split(/(?<=[.!?])\s+|\n/)[0] ?? text).trim();
  let what = firstSentence
    .replace(/^(i|we)\s+(have\s+)?(built|made|created|developed|wrote|designed|coded|shipped|launched|am building|am making)\s+/i, "")
    .replace(/^(it'?s|this is|my app is)\s+/i, "")
    .replace(/[.!?]+$/, "")
    .split(/[,;:]\s|\s[-–—]\s/)[0]
    .replace(/\bmy\b/gi, "the user's")
    .trim();
  if (what.length > 140) what = what.slice(0, 140).replace(/\s+\S*$/, "");
  what = lowerFirst(what) || "a mobile app";
  if (/^the user's\b/i.test(what)) what = what.replace(/^the user's/i, "a");
  if (!/^(a|an|the|our)\b/i.test(what)) what = `a ${what}`;
  const lower = text.toLowerCase();
  // Only add the stack when the learner didn't already name a platform or language.
  const namesStack = Object.values(PLATFORMS).some(
    (x) => lower.includes(x.name.toLowerCase()) || new RegExp(`\\b${x.lang.toLowerCase()}\\b`).test(lower),
  );
  const stack = p && !namesStack ? ` in ${p.name} (${p.lang})` : "";
  const features = FEATURES.filter(([re]) => re.test(lower)).map(([, f]) => f).slice(0, 3);

  return [
    `Built ${what}${stack}, taking it from idea to a working app used by [N] people.`,
    features.length
      ? `Integrated ${joinList(features)}, cutting the time users need for [task] by [X%].`
      : `Designed a clear app structure (UI, state and data layers) so new screens could be added in [N] days instead of [N] weeks.`,
    `Improved quality by [writing N automated tests / fixing N bugs from user feedback], raising [crash-free rate / store rating] to [X].`,
  ];
}

async function bullets(body: Record<string, unknown>) {
  const text = clean(body.text, 2000);
  if (text.length < 10) return bad("Tell us a bit more about what you built (at least a sentence).");
  const platform = isPlatform(body.platform) ? body.platform : null;
  const p = platform ? PLATFORMS[platform] : null;

  const result = await askClaude({
    system: system(body),
    temperature: 0.6,
    maxTokens: 700,
    messages: [
      {
        role: "user",
        content: `Turn this description of something a learner built into exactly 3 strong CV bullet points${p ? ` for a ${p.name} (${p.lang}) developer CV` : ""}.
Rules: start each with a strong past-tense action verb; say what was built and how; end with the impact.
Never invent numbers, users, companies or results. Where a number would help, write a placeholder like [X%] or [N users] for the learner to fill in.
Each bullet under 30 words. Only use facts from the description.

Description:
"""
${text}
"""

Return JSON: {"bullets": string[3]}`,
      },
    ],
  });

  if (!result) return NextResponse.json({ bullets: demoBullets(text, platform), demo: true });
  if (!result.ok) return bad(result.error, 502);
  const data = extractJson<{ bullets?: unknown }>(result.text);
  const list = stringList(data?.bullets, 3, 400);
  if (list.length === 0) return bad("The AI reply could not be read. Please try again.", 502);
  return NextResponse.json({ bullets: list, demo: false });
}

// ─── job match ────────────────────────────────────────────────────────────────

function evidence(body: Record<string, unknown>): LearnerEvidence {
  const platform = isPlatform(body.platform) ? body.platform : null;
  const skills = Array.isArray(body.skills)
    ? body.skills
        .slice(0, 20)
        .map((s) => (s && typeof s === "object" ? (s as Record<string, unknown>) : {}))
        .map((s) => ({ id: clean(s.id, 30), value: clampScore(s.value) }))
        .filter((s) => s.id)
    : [];
  const projects = Array.isArray(body.projects)
    ? body.projects
        .slice(0, 50)
        .map((p) => (p && typeof p === "object" ? (p as Record<string, unknown>) : {}))
        .filter((p) => isPlatform(p.platform))
        .map((p) => ({
          platform: p.platform as Platform,
          shipped: p.shipped === true,
          hasRepo: p.hasRepo === true,
          ai: (Array.isArray(p.ai) ? p.ai : []).filter((w): w is "cloud" | "on-device" => w === "cloud" || w === "on-device"),
        }))
    : [];
  return { platform, skills, certificates: stringList(body.certificates, 10, 120), projects };
}

async function match(body: Record<string, unknown>) {
  const description = clean(body.description, 8000);
  if (description.length < 30) return bad("Paste the job description first (at least a few sentences).");
  const ev = evidence(body);

  const result = await askClaude({
    system: system(body),
    temperature: 0,
    maxTokens: 500,
    messages: [
      {
        role: "user",
        content: `Read this job description and list the skills it asks for.
Use these skill ids when they fit: ${JOB_SKILLS.map((s) => `${s.id} (${s.name})`).join(", ")}.
Put up to 4 other important technical skills that don't fit any id in "other" (short names, e.g. "GraphQL", "Bluetooth LE"). Ignore soft skills, degrees and years of experience.

Job description:
"""
${description}
"""

Return JSON: {"skills": string[] (ids from the list), "other": string[]}`,
      },
    ],
  });

  if (!result) {
    const required = skillsInDescription(description);
    return NextResponse.json({ ...matchSkills(required, ev), required, other: [], demo: true });
  }
  if (!result.ok) return bad(result.error, 502);
  const data = extractJson<{ skills?: unknown; other?: unknown }>(result.text);
  if (!data) return bad("The AI reply could not be read. Please try again.", 502);
  const ids = stringList(data.skills, 20, 30).filter((id) => JOB_SKILL_IDS.has(id));
  const known = new Set(JOB_SKILLS.flatMap((s) => [s.name.toLowerCase(), ...s.terms]));
  const other = stringList(data.other, 4, 40).filter((o) => !known.has(o.toLowerCase()));
  return NextResponse.json({ ...matchSkills(ids, ev, other), required: ids, other, demo: false });
}

// ─── entry ────────────────────────────────────────────────────────────────────

export async function POST(req: Request) {
  const blocked = tooLarge(req, 200_000) ?? limitAi(req);
  if (blocked) return blocked;
  let body: Record<string, unknown>;
  try {
    const parsed = await readJson(req, 200_000);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return bad("Invalid request");
    body = parsed as Record<string, unknown>;
  } catch {
    return bad("Invalid request");
  }

  switch (body.action) {
    case "question":
      return question(body);
    case "feedback":
      return feedback(body);
    case "bullets":
      return bullets(body);
    case "match":
      return match(body);
    default:
      return bad("Unknown action. Use question, feedback, bullets or match.");
  }
}
