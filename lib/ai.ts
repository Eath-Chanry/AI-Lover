// Server-only helper for calling Claude. Import it only from route handlers in app/api.
// Returns null when no ANTHROPIC_API_KEY is set, so each route can fall back to a demo reply.

export type ChatMessage = { role: "user" | "assistant"; content: string };

export type AskOptions = {
  system: string;
  messages: ChatMessage[];
  maxTokens?: number;
  temperature?: number;
};

export type AskResult =
  | { ok: true; text: string; ms: number; inputTokens: number; outputTokens: number }
  | { ok: false; error: string };

export function hasAiKey() {
  return Boolean(process.env.ANTHROPIC_API_KEY);
}

export function aiModel() {
  return process.env.ANTHROPIC_MODEL || "claude-sonnet-5-5";
}

/** Calls Claude. Returns null when there is no API key (demo mode). */
export async function askClaude(opts: AskOptions): Promise<AskResult | null> {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) return null;
  const started = Date.now();
  try {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      // Don't let a stuck request hold the server forever.
      signal: AbortSignal.timeout(60_000),
      headers: {
        "content-type": "application/json",
        "x-api-key": key,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: aiModel(),
        max_tokens: opts.maxTokens ?? 800,
        ...(opts.temperature !== undefined ? { temperature: opts.temperature } : {}),
        system: opts.system,
        messages: opts.messages,
      }),
    });
    if (!res.ok) return { ok: false, error: "The AI is busy right now. Please try again in a moment." };
    const data = (await res.json()) as {
      content?: { type: string; text?: string }[];
      usage?: { input_tokens?: number; output_tokens?: number };
    };
    const text = (data.content ?? [])
      .filter((c) => c.type === "text")
      .map((c) => c.text)
      .join("\n")
      .trim();
    return {
      ok: true,
      text,
      ms: Date.now() - started,
      inputTokens: data.usage?.input_tokens ?? 0,
      outputTokens: data.usage?.output_tokens ?? 0,
    };
  } catch {
    return { ok: false, error: "Couldn't reach the AI. Check your internet connection." };
  }
}

/** Pulls the first JSON object or array out of a model reply (it may be wrapped in ```json fences). */
export function extractJson<T>(text: string): T | null {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  const body = fenced ? fenced[1] : text;
  const start = body.search(/[[{]/);
  if (start < 0) return null;
  const open = body[start];
  const close = open === "{" ? "}" : "]";
  const end = body.lastIndexOf(close);
  if (end <= start) return null;
  try {
    return JSON.parse(body.slice(start, end + 1)) as T;
  } catch {
    return null;
  }
}

/** Trims and limits a string coming from the browser. */
export function clean(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}
