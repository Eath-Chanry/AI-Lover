// Community API. Everything is shared by everyone using this server (see lib/community-store.ts).
// GET  /api/community?category=questions  (header x-member-token: this browser's random token)
//      → { posts, challenge, leaderboard, groups, aiAvailable }
// POST { action: "create" | "reply" | "like" | "delete"
//        | "challenge" | "leaderboard" | "group-create" | "group-join" | "group-delete", ... }
// Leaderboard XP is self-reported by each browser (from its own XP log), not checked by the server.

import { NextResponse } from "next/server";
import { challengeWeekId } from "@/app/(app)/community/challenges";
import { askClaude, clean, hasAiKey } from "@/lib/ai";
import { aiStyleNote } from "@/lib/ai-style";
import {
  addReply,
  CATEGORIES,
  CommunityFullError,
  createGroup,
  createPost,
  deleteGroup,
  deletePost,
  getCommunity,
  isCategory,
  isMemberToken,
  isTag,
  like,
  LIMITS,
  setBoardEntry,
  setChallengeJoined,
  setGroupJoined,
  type GroupPlatform,
  type StoreError,
} from "@/lib/community-store";
import { clientKey, hit, limitAi, readJson, tooLarge } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

const NO_STORE = { "cache-control": "no-store" };

const TUTOR = `You are AppMind AI, the tutor at AppMind Academy, answering a question on the learners' community board.
Learners build mobile apps (iOS/Swift, Android/Kotlin, Flutter/Dart, React Native/TypeScript) in the AI era. Many are beginners and non-native English speakers.
Rules:
- Use plain, friendly words. Short paragraphs. Explain any technical term the first time.
- Teach: give the key idea first, then a short example or next step. Keep code short.
- Under 220 words. Plain text, no markdown headings.
- End by inviting other learners to add their experience.
- If the post is not about learning or building apps, gently say so.
- Never ask for or repeat passwords, API keys or personal data.`;

function json(data: unknown, status = 200) {
  return NextResponse.json(data, { status, headers: NO_STORE });
}

function bad(error: string, status = 400) {
  return json({ error }, status);
}

function storeError(e: StoreError, what: "post" | "group" = "post") {
  if (what === "group") {
    if (e === "not_found") return bad("That study group was not found. It may have been deleted.", 404);
    if (e === "forbidden") return bad("Only the person who created a group can delete it.", 403);
    return bad("There are too many study groups or members right now. Join an existing group instead.", 409);
  }
  if (e === "not_found") return bad("That post was not found. It may have been deleted.", 404);
  if (e === "forbidden") return bad("You can only delete your own posts.", 403);
  return bad("This post has too many replies. Start a new post instead.", 409);
}

function reservedName(name: string) {
  // Normalise look-alike and invisible characters so "AppMind AI" can't be faked.
  const plain = name.normalize("NFKC").replace(/[\p{Cf}\p{M}]/gu, "").toLowerCase().replace(/[^a-z0-9]/g, "");
  return plain.includes("appmind");
}

function validLink(v: string) {
  try {
    const u = new URL(v);
    return u.protocol === "https:" && u.hostname.includes(".");
  } catch {
    return false;
  }
}

// Per-visitor limits on writes so one person or bot can't flood the board (see lib/rate-limit.ts).
function tooMany(req: Request, bucket: string, perMinute: number, perDay: number) {
  return hit(`community:${bucket}:${clientKey(req)}`, perMinute, perDay) > 0;
}

function demoAiReply(title: string, body: string) {
  const t = `${title} ${body}`.toLowerCase();
  let tip =
    "Break the problem into one small step you can test in a few minutes. Write down what you expected and what actually happened — that alone often shows the bug.";
  if (/error|crash|exception|bug|fail/.test(t))
    tip = "Start with the very first line of the error: it usually names the file and line. Copy the full error text into your post, plus the 5–10 lines of code around it, so others can help quickly.";
  else if (/api key|apikey|secret|token/.test(t))
    tip = "Never put an AI API key inside the app — anyone can pull it out. Call your own small backend (for example a serverless function) that keeps the key and forwards the request.";
  else if (/stream|chat|llm|claude|gpt|gemini|prompt/.test(t))
    tip = "For AI chat, stream the answer and add each new piece of text to the last message, so the screen never looks frozen. Keep the API key on a server, and show a clear error with a Retry button.";
  else if (/state|setstate|viewmodel|redux|provider|riverpod|observable/.test(t))
    tip = "Keep one owner for each piece of data (one source of truth). The screen reads from it, and user actions go back to it. Most 'my screen doesn't update' bugs come from two copies of the same data.";
  else if (/job|interview|cv|resume|portfolio/.test(t))
    tip = "Two or three small, finished apps with a clear README, screenshots and an AI feature beat ten half-done ones. Practise answering out loud with the mock interview on the Jobs & interviews page.";
  else if (/learn|start|begin|roadmap|which/.test(t))
    tip = "Pick one platform and build one tiny app end to end this week. Finishing something small teaches more than reading about everything.";
  return `${tip}\n\n(This is a demo answer from AppMind AI. Real AI answers appear when the site owner adds an API key.) Others: please share what worked for you!`;
}

export async function GET(req: Request) {
  const cat = new URL(req.url).searchParams.get("category");
  if (cat && !isCategory(cat)) return bad("Unknown category.");
  const token = req.headers.get("x-member-token");
  try {
    const data = await getCommunity(isMemberToken(token) ? token : null, challengeWeekId(), cat && isCategory(cat) ? cat : undefined);
    return json({ ...data, aiAvailable: hasAiKey() });
  } catch {
    return bad("Couldn't load the community right now. Please try again.", 500);
  }
}

export async function POST(req: Request) {
  const tooBig = tooLarge(req, 64_000);
  if (tooBig) return tooBig;
  let body: Record<string, unknown>;
  try {
    const parsed = await readJson(req, 64_000);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return bad("Invalid request");
    body = parsed as Record<string, unknown>;
  } catch {
    return bad("Invalid request");
  }

  const action = body.action;
  const light = action === "like" || action === "delete" || action === "leaderboard" || action === "challenge" || action === "group-join";
  const posting = action === "create" || action === "group-create";
  if (posting && tooMany(req, "post", 5, 60)) return bad("You're posting very fast. Please wait a minute and try again.", 429);
  if (!posting && !light && tooMany(req, "write", 20, 400)) return bad("You're posting very fast. Please wait a minute and try again.", 429);
  if (light && tooMany(req, "light", 60, 2000)) return bad("Too many requests. Please wait a minute.", 429);
  const member = isMemberToken(body.memberToken) ? body.memberToken : null;

  try {
    if (action === "create") {
      const name = clean(body.name, LIMITS.name);
      const title = clean(body.title, LIMITS.title);
      const text = clean(body.body, LIMITS.body);
      if (!name) return bad("Please set your display name first.");
      if (title.length < 3) return bad("Please write a title (at least 3 characters).");
      if (text.length < 3) return bad("Please write a message (at least 3 characters).");
      if (!isCategory(body.category)) return bad(`Category must be one of: ${Object.values(CATEGORIES).join(", ")}.`);
      if (reservedName(name)) return bad("Please choose a different display name.");
      const tags = Array.from(new Set((Array.isArray(body.tags) ? body.tags : []).filter(isTag))).slice(0, LIMITS.tags);

      let aiReply: { body: string; demo: boolean } | undefined;
      let aiError: string | undefined;
      if (body.askAi === true && body.category === "questions") {
        // AI answers count against the same per-visitor AI limit as every other AI route.
        const limited = limitAi(req);
        if (limited) return limited;
        const result = await askClaude({
          system: `${TUTOR}\n${aiStyleNote(clean(body.explain, 10), clean(body.language, 5))}`,
          maxTokens: 600,
          messages: [{ role: "user", content: `Community question from ${name}.\nTitle: ${title}\n\n${text}` }],
        });
        if (!result) aiReply = { body: demoAiReply(title, text), demo: true };
        else if (result.ok && result.text) aiReply = { body: result.text.slice(0, LIMITS.body), demo: false };
        else aiError = result.ok ? "The AI had no answer this time." : result.error;
      }

      const { post, ownerToken } = await createPost({ name, title, body: text, category: body.category, tags, aiReply });
      return json({ post, ownerToken, ...(aiError ? { aiError: `Your post is up, but the AI answer failed: ${aiError}` } : {}) }, 201);
    }

    if (action === "reply") {
      const postId = clean(body.postId, 40);
      const name = clean(body.name, LIMITS.name);
      const text = clean(body.body, LIMITS.body);
      if (!postId) return bad("Which post are you replying to?");
      if (!name) return bad("Please set your display name first.");
      if (reservedName(name)) return bad("Please choose a different display name.");
      if (text.length < 1) return bad("Please write a reply.");
      const r = await addReply(postId, name, text);
      return typeof r === "string" ? storeError(r) : json(r);
    }

    if (action === "like") {
      const postId = clean(body.postId, 40);
      const replyId = clean(body.replyId, 40) || undefined;
      if (!postId) return bad("Which post do you want to like?");
      const r = await like(postId, replyId, body.undo === true);
      return typeof r === "string" ? storeError(r) : json({ post: r });
    }

    if (action === "delete") {
      const postId = clean(body.postId, 40);
      const ownerToken = clean(body.ownerToken, 100);
      if (!postId || !ownerToken) return bad("You can only delete your own posts.", 403);
      const r = await deletePost(postId, ownerToken);
      return r === true ? json({ ok: true }) : storeError(r);
    }

    if (action === "challenge") {
      if (!member) return bad("Please reload the page and try again.", 403);
      const name = clean(body.name, LIMITS.name);
      const join = body.join !== false;
      if (join && !name) return bad("Please set your display name first.");
      if (reservedName(name)) return bad("Please choose a different display name.");
      return json({ challenge: await setChallengeJoined(member, name, challengeWeekId(), join) });
    }

    if (action === "leaderboard") {
      if (!member) return bad("Please reload the page and try again.", 403);
      if (body.show === false) return json({ leaderboard: await setBoardEntry(member, "", null) });
      const name = clean(body.name, LIMITS.name);
      if (!name) return bad("Please set your display name first.");
      if (reservedName(name)) return bad("Please choose a different display name.");
      const xp = Number(body.xp);
      if (!Number.isInteger(xp) || xp < 0 || xp > LIMITS.xp) return bad("XP must be a whole number.");
      return json({ leaderboard: await setBoardEntry(member, name, xp) });
    }

    if (action === "group-create") {
      if (!member) return bad("Please reload the page and try again.", 403);
      const name = clean(body.groupName, LIMITS.groupName);
      const schedule = clean(body.schedule, LIMITS.schedule);
      const link = clean(body.link, LIMITS.link);
      const platform: GroupPlatform = isTag(body.platform) ? body.platform : "any";
      if (name.length < 3) return bad("Please give the group a name (at least 3 characters).");
      if (schedule.length < 2) return bad("Please say when the group meets, e.g. \"Mon & Thu · evening\".");
      if (link && !validLink(link)) return bad("The chat link must start with https://");
      const r = await createGroup(member, { name, schedule, platform, link });
      return typeof r === "string" ? storeError(r, "group") : json({ group: r }, 201);
    }

    if (action === "group-join") {
      if (!member) return bad("Please reload the page and try again.", 403);
      const groupId = clean(body.groupId, 40);
      if (!groupId) return bad("Which group?");
      const r = await setGroupJoined(member, groupId, body.join !== false);
      return typeof r === "string" ? storeError(r, "group") : json({ group: r });
    }

    if (action === "group-delete") {
      if (!member) return bad("Only the person who created a group can delete it.", 403);
      const groupId = clean(body.groupId, 40);
      if (!groupId) return bad("Which group?");
      const r = await deleteGroup(member, groupId);
      return r === true ? json({ ok: true }) : storeError(r, "group");
    }

    return bad("Unknown action.");
  } catch (e) {
    if (e instanceof CommunityFullError) return bad(e.message, 507);
    return bad("Couldn't save right now. Please try again.", 500);
  }
}
