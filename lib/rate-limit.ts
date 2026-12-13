// Limits for the server routes, so one visitor (or a bot) can't run up the AI bill
// or flood the server. Kept in memory: resets on restart and is per server instance.
// For a big public site, swap the Map for a shared store (e.g. Redis / Upstash) — see SECURITY.md.

import { NextResponse } from "next/server";

const buckets = new Map<string, number[]>();
const MAX_KEYS = 20_000;

const num = (v: string | undefined, fallback: number) => {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? n : fallback;
};

/** AI calls per visitor. Override in .env.local. */
const PER_MINUTE = num(process.env.AI_RATE_LIMIT_PER_MINUTE, 20);
const PER_DAY = num(process.env.AI_RATE_LIMIT_PER_DAY, 200);
/** AI calls for the whole site per day: the backstop, because visitor addresses can be faked. */
const GLOBAL_PER_DAY = num(process.env.AI_GLOBAL_LIMIT_PER_DAY, 2000);
/** How many proxies in front of the app add to X-Forwarded-For (Vercel / one nginx = 1). */
const TRUSTED_PROXIES = Math.floor(num(process.env.TRUSTED_PROXY_COUNT, 1));

/**
 * Best guess at the visitor's address. Uses the X-Forwarded-For entry added by the
 * trusted proxy (counted from the right), since entries further left can be faked.
 * IPv6 addresses are grouped by their /64 network, which one person usually controls.
 */
export function clientKey(req: Request) {
  const list = (req.headers.get("x-forwarded-for") ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  let ip = list.length ? list[Math.max(0, list.length - TRUSTED_PROXIES)] : req.headers.get("x-real-ip")?.trim() || "local";
  if (ip.includes(":") && !ip.includes(".")) ip = ip.split(":").slice(0, 4).join(":") + "::/64";
  return ip.slice(0, 64);
}

/** Records one hit; returns how many seconds to wait if over a limit, else 0. */
export function hit(key: string, perMinute: number, perDay: number): number {
  const now = Date.now();
  const hits = (buckets.get(key) ?? []).filter((t) => now - t < 86_400_000);
  const lastMinute = hits.filter((t) => now - t < 60_000);
  let wait = 0;
  if (lastMinute.length >= perMinute) wait = Math.max(1, Math.ceil((lastMinute[0] + 60_000 - now) / 1000));
  else if (hits.length >= perDay) wait = Math.max(60, Math.ceil((hits[0] + 86_400_000 - now) / 1000));
  else hits.push(now);
  // Re-insert so the Map's order stays "least recently used first".
  buckets.delete(key);
  buckets.set(key, hits);
  // Hard cap on memory: drop the least recently used keys.
  while (buckets.size > MAX_KEYS) {
    const oldest = buckets.keys().next().value;
    if (oldest === undefined) break;
    buckets.delete(oldest);
  }
  return wait;
}

const tooQuick = (wait: number) =>
  NextResponse.json(
    { error: `You're sending requests too quickly. Please wait ${wait < 120 ? `${wait} seconds` : "a while"} and try again.` },
    { status: 429, headers: { "retry-after": String(wait) } },
  );

/**
 * Call at the top of every route that can reach the AI:
 *   const limited = limitAi(req); if (limited) return limited;
 */
export function limitAi(req: Request): NextResponse | null {
  const wait = hit(`ai:${clientKey(req)}`, PER_MINUTE, PER_DAY);
  if (wait) return tooQuick(wait);
  // Only real AI calls count toward the site-wide budget.
  if (process.env.ANTHROPIC_API_KEY && hit("ai:global", Number.MAX_SAFE_INTEGER, GLOBAL_PER_DAY)) {
    return NextResponse.json(
      { error: "The AI has reached today's limit for this site. Please try again tomorrow." },
      { status: 429, headers: { "retry-after": "3600" } },
    );
  }
  return null;
}

/** Rejects request bodies bigger than `maxBytes` from their Content-Length (fast path). */
export function tooLarge(req: Request, maxBytes: number): NextResponse | null {
  const raw = req.headers.get("content-length");
  const len = raw === null ? 0 : Number(raw);
  if (!Number.isFinite(len) || len > maxBytes) {
    return NextResponse.json({ error: "That's too much to send at once." }, { status: 413 });
  }
  return null;
}

/**
 * Reads and parses a JSON body, stopping as soon as it passes `maxBytes`
 * (so a body without Content-Length can't fill the server's memory). Throws on bad or big input.
 */
export async function readJson(req: Request, maxBytes: number): Promise<unknown> {
  if (!req.body) throw new Error("empty");
  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > maxBytes) {
      await reader.cancel().catch(() => {});
      throw new Error("too large");
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const c of chunks) {
    bytes.set(c, offset);
    offset += c.byteLength;
  }
  return JSON.parse(new TextDecoder().decode(bytes));
}
