// AI tutor endpoint. Runs on the server so the API key never ships inside the app.
// Set ANTHROPIC_API_KEY in .env.local to get real answers; without it, demo replies are used.
//
// POST { message, history?, context?, level?, platform?, explain?, language?, mode?, hint?, image? }
//   mode: "hint" | "explain" | "full" (optional — older callers send no mode and get a plain answer)
//   hint: which hint to give in hint mode (1–3)
//   image: { mediaType, data } — a screenshot as base64 (PNG, JPEG, GIF or WebP, up to 3 MB so the request fits hosting limits)
// → { reply, demo, quickCheck?, hintIndex? }
//
// GET → { demo } so the panel can show where the AI runs before the first question.

import { NextResponse } from "next/server";
import { aiModel, askClaude, clean, extractJson, hasAiKey, type ChatMessage } from "@/lib/ai";
import { aiStyleNote } from "@/lib/ai-style";
import { limitAi, readJson, tooLarge } from "@/lib/rate-limit";

type Mode = "hint" | "explain" | "full";
type QuickCheck = { question: string; options: string[]; answer: number };

type Body = {
  message?: string;
  history?: ChatMessage[];
  level?: "new" | "some" | "built";
  platform?: string;
  /** What the learner is looking at: a lesson, a piece of code, a project. */
  context?: string;
  explain?: string;
  language?: string;
  mode?: string;
  hint?: number;
  image?: { mediaType?: string; data?: string };
};

const IMAGE_TYPES = ["image/png", "image/jpeg", "image/gif", "image/webp"];
/** 3 MB of image is about 4.2 million base64 characters (hosts like Vercel cap requests at 4.5 MB). */
const MAX_IMAGE_B64 = Math.ceil((3 * 1024 * 1024 * 4) / 3) + 8;

const SYSTEM = `You are the AppMind Academy tutor for people learning mobile development (iOS, Android, Flutter, React Native) in the AI era.
Rules:
- Use plain, friendly words. Short paragraphs. Explain any technical term the first time.
- Teach, don't just answer: give a hint or the key idea first, then offer the full solution.
- Keep code examples short and in the learner's platform language.
- When reviewing code: say what works, then list the most important problems first, each with a short fix.
- If the learner shares a screenshot or error log, read it carefully and point to the exact line or message that matters.
- If the question is not about learning or building apps, gently bring it back.
- Never ask for passwords, API keys or personal data.`;

function modeRule(mode: Mode, hint: number): string {
  if (mode === "hint") {
    return `Answer style: HINT MODE. Give only hint ${hint} of 3 — one small step, never the full solution. Start the reply with "Hint ${hint} of 3:". ${
      hint === 1 ? "Point the learner where to look." : hint === 2 ? "Be a bit more specific than the first hint." : "Give the last, most specific hint; a one-line code fragment is fine."
    } End with one short guiding question. If the message is not a problem to solve (for example a general question), just answer briefly without hint numbering and set "isHint" to false.`;
  }
  if (mode === "full") {
    return "Answer style: FULL CODE. Give the complete working solution as one code block in the learner's platform language, then 2–4 short lines explaining the key parts.";
  }
  return "Answer style: EXPLAIN. Explain the concept first in simple words (an everyday comparison helps), then show how it applies to the learner's code or question with a short example. Don't dump a full solution.";
}

const JSON_RULE = `Reply with ONLY a JSON object, no other text:
{"reply": string, "isHint": boolean, "quickCheck": {"question": string, "options": [string, string, string], "answer": number} | null}
- "reply" is your answer for the learner. Markdown code blocks inside it are fine (escape newlines and quotes properly).
- "quickCheck" is one short multiple-choice question (2–4 options, "answer" is the 0-based index of the right option) that checks the learner understood what you just explained. Use null if it doesn't fit (small talk, or a hint that shouldn't give the answer away).`;

// ---------------------------------------------------------------------------
// Demo replies (no API key): deterministic, useful, and they respect the mode.

type DemoTopic = {
  match: RegExp;
  hints: [string, string, string];
  explain: string;
  full: string;
  check: QuickCheck;
};

const TOPICS: DemoTopic[] = [
  {
    match: /stream|token|freez|long repl|slow/,
    hints: [
      "Look at where you show the reply. Do you wait for the whole answer before anything appears on screen?",
      "Read the answer as a stream: each small piece (a token) arrives on its own. Add each piece to the text you show, instead of waiting for the end.",
      "Update the screen on the main (UI) thread for each piece, e.g. `reply += piece` inside your state update. Keep the network work off the main thread.",
    ],
    explain:
      "A stream is like a water pipe: the answer arrives a little at a time instead of all at once. If you wait for the whole answer, the screen looks frozen. If you add each piece as it arrives, the learner sees words appear right away.\n\nIn your app: start the request in the background, and every time a piece arrives, add it to the reply text on the main (UI) thread.",
    full:
      "```dart\nfinal buffer = StringBuffer();\nawait for (final piece in api.streamReply(prompt)) {\n  buffer.write(piece);\n  setState(() => reply = buffer.toString()); // runs on the UI thread\n}\n```\n\n• `await for` reads each piece as it arrives.\n• `setState` redraws the text after every piece, so the screen never freezes.\n• Use the same idea on other platforms: collect a Flow (Kotlin), `for await` (Swift / TypeScript).",
    check: {
      question: "Which thread should update the text on screen?",
      options: ["Any thread is fine", "The main (UI) thread", "A new thread for each word"],
      answer: 1,
    },
  },
  {
    match: /state|setstate|usestate|@state|remember|rebuild|update the screen/,
    hints: [
      "Find the value that changes when the user taps or types. Where is it stored?",
      "That value is your state. The screen only redraws when state changes through the platform's state tool, not a plain variable.",
      "Store it with the state tool (`@State`, `remember { mutableStateOf() }`, `setState`, or `useState`) and change it there.",
    ],
    explain:
      "State is the app's short-term memory: the values that can change while the screen is open, like the text in a box or a counter. When state changes, the screen redraws to show the new value.\n\nA plain variable changes quietly and the screen doesn't know. Put changing values in state so the screen updates.",
    full:
      "```tsx\nimport { useState } from 'react';\nimport { Button, Text, View } from 'react-native';\n\nexport function Counter() {\n  const [count, setCount] = useState(0);\n  return (\n    <View>\n      <Text>Tapped {count} times</Text>\n      <Button title=\"Tap me\" onPress={() => setCount(count + 1)} />\n    </View>\n  );\n}\n```\n\n• `useState(0)` creates the state with a start value.\n• `setCount` changes it and redraws the screen.",
    check: {
      question: "What happens when state changes?",
      options: ["Nothing until the app restarts", "The screen redraws with the new value", "The value is saved to the server"],
      answer: 1,
    },
  },
  {
    match: /api|key|server|request|fetch|http|call an ai/,
    hints: [
      "Check where your API key lives. Can someone who downloads the app find it?",
      "Anything inside the app can be read by others. The key should stay on a server you control.",
      "Send the question to your own small server; the server adds the key and calls the AI, then returns the answer.",
    ],
    explain:
      "An API is like a waiter: your app asks for something and the waiter brings it back from the kitchen. The API key is your restaurant pass — if you put it inside the app, anyone can copy it.\n\nSo the app talks to your own small server, and only the server holds the key and calls the AI.",
    full:
      "```ts\n// app: call your own server, never the AI directly\nconst res = await fetch('https://your-server.example/api/ask', {\n  method: 'POST',\n  headers: { 'content-type': 'application/json' },\n  body: JSON.stringify({ question }),\n});\nif (!res.ok) throw new Error('The AI is busy. Try again.');\nconst { answer } = await res.json();\n```\n\n• The key lives only on the server (in an environment variable).\n• Always handle a failed request with a friendly message.",
    check: {
      question: "Where should your AI API key live?",
      options: ["Inside the app code", "On your own server", "In a comment in the code"],
      answer: 1,
    },
  },
  {
    match: /error|crash|bug|fix|exception|null|undefined|fail/,
    hints: [
      "Read the very first line of the error: it usually names the file and the line where things went wrong.",
      "Go to that line. Which value on it could be empty (null) or missing at that moment?",
      "Guard that value: check it before you use it, or give it a safe default, then run again.",
    ],
    explain:
      "An error message is a map, not a punishment. The first line says what went wrong; the lines below show the path the app took to get there (the stack trace). Start at the first line that points to your own file.\n\nMost beginner crashes come from using a value that is empty (null) or not loaded yet.",
    full:
      "```kotlin\nval name = user?.name ?: \"friend\"   // safe default if user or name is null\nText(\"Hello, $name\")\n```\n\n• `?.` only reads `name` when `user` exists.\n• `?:` gives a default instead of crashing.\n• The same idea: `user?.name ?? 'friend'` in Dart, Swift and TypeScript.",
    check: {
      question: "Where should you look first in an error message?",
      options: ["The last line", "The first line that points to your own file", "The time it happened"],
      answer: 1,
    },
  },
];

function demoReply(message: string, context: string, mode: Mode | undefined, hint: number, hasImage: boolean, history: ChatMessage[]) {
  const m = message.toLowerCase();
  const seen = hasImage ? "I can't read screenshots in demo mode, but here's how to approach it.\n\n" : "";

  // Older callers (no mode): keep the short, friendly answers they expect.
  if (!mode) {
    if (m.includes("review") || context.toLowerCase().includes("code")) {
      return { reply: "Demo review (add an API key for a real one):\n\n• What works: your code is short and readable.\n• Check first: are all names clear about what they hold?\n• Then: what happens if the data is empty or the network fails? Add one line that handles that case.\n\nTry fixing one thing, then ask me again." };
    }
    if (m.includes("next")) {
      return { reply: "Your next step is the first unfinished lesson in Lessons. It takes about 15 minutes. After that, try this week's challenge in Community to lock it in." };
    }
    const t = TOPICS.find((x) => x.match.test(m));
    if (t) return { reply: t.explain };
    return { reply: "Good question! (Demo mode: add your ANTHROPIC_API_KEY to .env.local for real answers.) In short: break the problem into one small step, try it, and I'll give you a hint whenever you get stuck." };
  }

  // Follow-ups ("Next hint", "Explain like I'm new") continue the topic of the earlier question.
  const earlier = history.filter((h) => h.role === "user").reverse().map((h) => h.content.toLowerCase());
  const topic =
    [m, ...earlier, context.toLowerCase().split("\n")[0] ?? ""].reduce<DemoTopic | undefined>(
      (found, text) => found ?? TOPICS.find((x) => x.match.test(text)),
      undefined,
    );

  if (/\breview\b/.test(m)) {
    const review =
      mode === "full"
        ? "Demo review (add an API key for a real one):\n\n• What works: your code is short and readable.\n• Fix 1: handle the empty or failed case — show a friendly message instead of crashing.\n• Fix 2: give names that say what they hold (`replyText`, not `t`).\n• Fix 3: keep any API key on a server, never in the app."
        : "Demo review (add an API key for a real one):\n\n• What works: your code is short and readable.\n• Check first: are all names clear about what they hold?\n• Then: what happens if the data is empty or the network fails?";
    return { reply: seen + review, quickCheck: TOPICS[3].check };
  }

  if (!topic) {
    if (/learn next|what should i|next lesson|next step/.test(m)) {
      return { reply: "Your next step is the first unfinished lesson in Lessons — about 15 minutes. After that, try this week's challenge in Community to lock it in." };
    }
    if (mode === "hint") {
      return {
        reply: `${seen}Hint ${hint} of 3: ${["Break the problem into the smallest step you can test on its own.", "Try that one step and look closely at what actually happens versus what you expected.", "Change just one thing, run again, and compare. Tell me what you see and I'll help with the next step."][hint - 1]}\n\nWhat is the smallest step you could try first?`,
        hintIndex: hint,
      };
    }
    return {
      reply: `${seen}Good question! (Demo mode: add ANTHROPIC_API_KEY to .env.local for real answers.) Try asking about streaming replies, state, calling an AI API, or an error message — or paste your code and I'll walk through it.`,
    };
  }

  if (mode === "hint") {
    return { reply: `${seen}Hint ${hint} of 3: ${topic.hints[hint - 1]}`, hintIndex: hint, quickCheck: hint === 3 ? topic.check : undefined };
  }
  if (mode === "full") return { reply: seen + topic.full, quickCheck: topic.check };
  return { reply: seen + topic.explain, quickCheck: topic.check };
}

// ---------------------------------------------------------------------------
// Claude call with an image block (askClaude only sends text messages).

type Block = { type: "text"; text: string } | { type: "image"; source: { type: "base64"; media_type: string; data: string } };

async function askWithImage(system: string, history: ChatMessage[], text: string, image: { mediaType: string; data: string }, maxTokens: number) {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) return null;
  const content: Block[] = [
    { type: "image", source: { type: "base64", media_type: image.mediaType, data: image.data } },
    { type: "text", text },
  ];
  try {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "content-type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01" },
      signal: AbortSignal.timeout(60_000),
      body: JSON.stringify({ model: aiModel(), max_tokens: maxTokens, system, messages: [...history, { role: "user", content }] }),
    });
    if (!res.ok) return { ok: false as const, error: "The AI couldn't read that image right now. Please try again." };
    const data = (await res.json()) as { content?: { type: string; text?: string }[] };
    const out = (data.content ?? []).filter((c) => c.type === "text").map((c) => c.text).join("\n").trim();
    return { ok: true as const, text: out };
  } catch {
    return { ok: false as const, error: "Couldn't reach the AI. Check your internet connection." };
  }
}

function cleanQuickCheck(q: unknown): QuickCheck | undefined {
  if (!q || typeof q !== "object") return undefined;
  const c = q as { question?: unknown; options?: unknown; answer?: unknown };
  const question = clean(c.question, 300);
  const options = Array.isArray(c.options) ? c.options.map((o) => clean(o, 200)).filter(Boolean).slice(0, 4) : [];
  const answer = typeof c.answer === "number" ? Math.floor(c.answer) : -1;
  if (!question || options.length < 2 || answer < 0 || answer >= options.length) return undefined;
  return { question, options, answer };
}

export async function GET() {
  return NextResponse.json({ demo: !hasAiKey() });
}

export async function POST(req: Request) {
  const blocked = tooLarge(req, 4_400_000) ?? limitAi(req);
  if (blocked) return blocked;
  let body: Body;
  try {
    const parsed = await readJson(req, 4_400_000);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("bad body");
    body = parsed as Body;
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const message = clean(body.message, 8000);
  if (!message) return NextResponse.json({ error: "Please type a question." }, { status: 400 });
  const context = clean(body.context, 8000);
  const mode: Mode | undefined = body.mode === "hint" || body.mode === "explain" || body.mode === "full" ? body.mode : undefined;
  const hint = Math.min(3, Math.max(1, Math.floor(Number(body.hint) || 1)));

  let image: { mediaType: string; data: string } | undefined;
  if (body.image) {
    const mediaType = clean(body.image.mediaType, 40).toLowerCase();
    const data = typeof body.image.data === "string" ? body.image.data.replace(/^data:[^,]*,/, "") : "";
    if (!IMAGE_TYPES.includes(mediaType)) {
      return NextResponse.json({ error: "Please attach a PNG, JPEG, GIF or WebP image." }, { status: 400 });
    }
    if (!data || data.length > MAX_IMAGE_B64 || !/^[A-Za-z0-9+/=\s]+$/.test(data.slice(0, 2000))) {
      return NextResponse.json({ error: "That image is too big or unreadable. Please use one under 3 MB." }, { status: 400 });
    }
    image = { mediaType, data: data.replace(/\s/g, "") };
  }

  const history: ChatMessage[] = Array.isArray(body.history)
    ? body.history
        .filter((m) => (m?.role === "user" || m?.role === "assistant") && typeof m.content === "string" && m.content.trim())
        .slice(-10)
        .map((m) => ({ role: m.role, content: m.content.slice(0, 4000) }))
    : [];
  // The API needs the conversation to start with the learner and alternate roles.
  while (history.length && history[0].role !== "user") history.shift();
  while (history.length && history[history.length - 1].role === "user") history.pop();

  const levelNote =
    body.level === "new" ? "The learner is new to AI and coding: keep it very simple." :
    body.level === "built" ? "The learner has built with AI before: you can be more technical." :
    "The learner has used AI chat tools.";

  const system = [
    SYSTEM,
    levelNote,
    aiStyleNote(body.explain, body.language),
    `Learner's platform: ${clean(body.platform, 40) || "not chosen yet"}.`,
    context ? `What the learner is looking at right now:\n${context}` : "",
    mode ? modeRule(mode, hint) : "",
    mode ? JSON_RULE : "",
  ].filter(Boolean).join("\n");

  const maxTokens = mode === "full" ? 1400 : 900;
  const result = image
    ? await askWithImage(system, history, message, image, maxTokens)
    : await askClaude({ system, messages: [...history, { role: "user", content: message }], maxTokens });

  if (!result) {
    const demo = demoReply(message, context, mode, hint, Boolean(image), history);
    return NextResponse.json({ ...demo, demo: true });
  }
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: 502 });

  const fallback = "Sorry, I couldn't come up with an answer. Try asking another way?";
  if (!mode) return NextResponse.json({ reply: result.text || fallback, demo: false });

  const parsed = extractJson<{ reply?: unknown; isHint?: unknown; quickCheck?: unknown }>(result.text);
  const reply = parsed && typeof parsed.reply === "string" && parsed.reply.trim() ? parsed.reply.trim() : result.text || fallback;
  const isHint = mode === "hint" && (parsed ? parsed.isHint !== false : /^hint \d of 3/i.test(reply));
  return NextResponse.json({
    reply,
    demo: false,
    ...(parsed ? { quickCheck: cleanQuickCheck(parsed.quickCheck) } : {}),
    ...(isHint ? { hintIndex: hint } : {}),
  });
}
