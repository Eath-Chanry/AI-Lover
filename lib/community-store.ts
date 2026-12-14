// Server-only storage for the community page. Import it only from route handlers in app/api.
// Everything lives in data/community.json so everyone using this server sees the same board:
// posts, weekly challenge participants, the opt-in weekly XP leaderboard and study groups.
// Writes are queued one at a time in this process and saved atomically (temp file + rename).
// Swap for a real database when you run more than one server.
//
// People are identified per browser by a random "member token" the browser keeps; only its
// SHA-256 hash is stored, and hashes are never sent back.

import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { mkdir, readFile, rename, writeFile, unlink } from "node:fs/promises";
import path from "node:path";

export const CATEGORIES = {
  questions: "Questions",
  show: "Showcase",
  study: "Study groups",
  challenge: "Weekly challenge",
} as const;
export type Category = keyof typeof CATEGORIES;

/** Platform / topic tags chosen when posting (and used as filter chips). */
export const TAGS = {
  flutter: "Flutter",
  swiftui: "SwiftUI",
  compose: "Jetpack Compose",
  rn: "React Native",
  ondevice: "On-device ML",
} as const;
export type Tag = keyof typeof TAGS;

export const LIMITS = {
  name: 40,
  title: 120,
  body: 4000,
  posts: 1000,
  repliesPerPost: 300,
  tags: 3,
  groupName: 60,
  schedule: 60,
  link: 300,
  groups: 200,
  membersPerGroup: 1000,
  xp: 1_000_000,
  /** Weekly challenge participants and leaderboard rows kept per week. */
  challengeMembers: 5000,
  boardEntries: 5000,
  /** The whole data file. Writes that would make it bigger are refused. */
  fileBytes: 8_000_000,
} as const;

/** Thrown when the community data file is full (see LIMITS.fileBytes). */
export class CommunityFullError extends Error {
  constructor() {
    super("The community board is full right now. Please try again later.");
  }
}

export type Reply = {
  id: string;
  name: string;
  body: string;
  createdAt: string;
  likes: number;
  /** Written by AppMind AI, not a person. */
  ai?: boolean;
  /** AI reply made in demo mode (no API key). */
  demo?: boolean;
};

export type Post = {
  id: string;
  name: string;
  title: string;
  body: string;
  category: Category;
  tags: Tag[];
  createdAt: string;
  likes: number;
  replies: Reply[];
};

export type GroupPlatform = Tag | "any";

export type Group = {
  id: string;
  name: string;
  schedule: string;
  platform: GroupPlatform;
  createdAt: string;
  members: number;
  joined: boolean;
  /** Created by this browser (can delete it). */
  mine: boolean;
  /** Chat or meeting link, only shown to members. */
  link?: string;
};

export type ChallengeState = { week: string; count: number; joined: boolean };

export type BoardRow = { rank: number; name: string; xp: number; you: boolean };
export type Leaderboard = { week: string; total: number; top: BoardRow[]; me: BoardRow | null };

type StoredPost = Post & { ownerHash: string };
type StoredGroup = Omit<Group, "members" | "joined" | "mine" | "link"> & { link: string; ownerHash: string; members: string[] };
type BoardEntry = { name: string; xp: number; updatedAt: string };

type Data = {
  posts: StoredPost[];
  /** Weekly challenge participants per ISO week ("2026-W50"), keyed by member hash. */
  challenges: Record<string, Record<string, { name: string; joinedAt: string }>>;
  /** This week's opt-in XP board ("week" = Monday, YYYY-MM-DD), keyed by member hash. */
  leaderboard: { week: string; entries: Record<string, BoardEntry> };
  groups: StoredGroup[];
};

// Where community data is saved. Serverless hosts (like Vercel) only allow writing to /tmp,
// which is wiped from time to time: fine for a demo; use a database for real use (see README).
const DIR =
  process.env.COMMUNITY_DATA_DIR ||
  (process.env.VERCEL ? path.join("/tmp", "appmind-data") : path.join(process.cwd(), "data"));
const FILE = path.join(DIR, "community.json");

export function isCategory(v: unknown): v is Category {
  return typeof v === "string" && Object.prototype.hasOwnProperty.call(CATEGORIES, v);
}

export function isTag(v: unknown): v is Tag {
  return typeof v === "string" && Object.prototype.hasOwnProperty.call(TAGS, v);
}

/** A browser's member token: random, URL-safe, 24–100 characters. */
export function isMemberToken(v: unknown): v is string {
  return typeof v === "string" && /^[A-Za-z0-9_-]{24,100}$/.test(v);
}

function id() {
  return randomBytes(9).toString("base64url");
}

function hash(token: string) {
  return createHash("sha256").update(token).digest();
}

function hashHex(token: string) {
  return hash(token).toString("hex");
}

function sameHash(storedHex: string, token: string) {
  const expected = Buffer.from(storedHex, "hex");
  const given = hash(token);
  return expected.length === given.length && timingSafeEqual(expected, given);
}

/** Monday of this week (server time), YYYY-MM-DD. The leaderboard resets every Monday. */
export function boardWeek(d = new Date()) {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7));
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`;
}

function toPublic({ ownerHash: _drop, ...post }: StoredPost): Post {
  void _drop;
  return post;
}

const obj = (v: unknown) => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const str = (v: unknown) => (typeof v === "string" ? v : "");

/** Fills in fields older files don't have (the first version only had `posts`). */
function normalize(raw: unknown): Data {
  const d = obj(raw);
  const posts = (Array.isArray(d.posts) ? d.posts : [])
    .filter((p) => p && typeof p === "object" && typeof (p as StoredPost).id === "string")
    .map((p) => {
      const post = p as StoredPost;
      return {
        ...post,
        category: isCategory(post.category) ? post.category : "questions",
        tags: (Array.isArray(post.tags) ? post.tags : []).filter(isTag).slice(0, LIMITS.tags),
        likes: Number.isFinite(post.likes) ? post.likes : 0,
        replies: Array.isArray(post.replies) ? post.replies : [],
      };
    });
  const challenges: Data["challenges"] = {};
  for (const [week, members] of Object.entries(obj(d.challenges))) challenges[week] = obj(members) as Data["challenges"][string];
  const lb = obj(d.leaderboard);
  const groups = (Array.isArray(d.groups) ? d.groups : [])
    .map((g) => obj(g))
    .filter((g) => str(g.id) && str(g.name) && str(g.ownerHash))
    .map((g) => ({
      id: str(g.id),
      name: str(g.name),
      schedule: str(g.schedule),
      platform: (isTag(g.platform) ? g.platform : "any") as GroupPlatform,
      link: str(g.link),
      createdAt: str(g.createdAt) || new Date().toISOString(),
      ownerHash: str(g.ownerHash),
      members: (Array.isArray(g.members) ? g.members : []).filter((m): m is string => typeof m === "string"),
    }));
  return {
    posts,
    challenges,
    leaderboard: { week: str(lb.week), entries: obj(lb.entries) as Data["leaderboard"]["entries"] },
    groups,
  };
}

async function load(): Promise<Data> {
  let raw: string;
  try {
    raw = await readFile(FILE, "utf8");
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return normalize({});
    throw e;
  }
  try {
    return normalize(JSON.parse(raw));
  } catch {
    // Keep a copy of a broken file instead of silently losing it, then start fresh.
    await rename(FILE, `${FILE}.broken-${Date.now()}`).catch(() => {});
    return normalize({});
  }
}

async function save(data: Data) {
  await mkdir(DIR, { recursive: true });
  const tmp = `${FILE}.${process.pid}.${id()}.tmp`;
  try {
    const text = JSON.stringify(data);
    if (text.length > LIMITS.fileBytes) throw new CommunityFullError();
    await writeFile(tmp, text, "utf8");
    await rename(tmp, FILE);
  } catch (e) {
    await unlink(tmp).catch(() => {});
    throw e;
  }
}

// One queue per server process (kept on globalThis so dev hot-reloads share it).
const g = globalThis as unknown as { __appmindCommunityQueue?: Promise<unknown> };

/** Runs read → change → write one at a time so concurrent requests can't overwrite each other. */
function mutate<T>(change: (data: Data) => T): Promise<T> {
  const run = async () => {
    const data = await load();
    const result = change(data);
    await save(data);
    return result;
  };
  const next = (g.__appmindCommunityQueue ?? Promise.resolve()).then(run, run);
  g.__appmindCommunityQueue = next.catch(() => {});
  return next;
}

async function read(): Promise<Data> {
  // Wait for queued writes so a read right after a change includes it.
  await g.__appmindCommunityQueue;
  return load();
}

// ─── Reading everything for the page ─────────────────────────────────────────

function publicGroup(gr: StoredGroup, me: string | null): Group {
  const joined = Boolean(me && gr.members.includes(me));
  return {
    id: gr.id,
    name: gr.name,
    schedule: gr.schedule,
    platform: gr.platform,
    createdAt: gr.createdAt,
    members: gr.members.length,
    joined,
    mine: Boolean(me && gr.ownerHash === me),
    ...(joined && gr.link ? { link: gr.link } : {}),
  };
}

function board(data: Data, me: string | null): Leaderboard {
  const week = boardWeek();
  const entries = data.leaderboard.week === week ? Object.entries(data.leaderboard.entries) : [];
  const ranked = entries
    .sort(([, a], [, b]) => b.xp - a.xp || a.updatedAt.localeCompare(b.updatedAt))
    .map(([h, e], i) => ({ rank: i + 1, name: e.name, xp: e.xp, you: h === me }));
  return { week, total: ranked.length, top: ranked.slice(0, 3), me: ranked.find((r) => r.you) ?? null };
}

export async function getCommunity(memberToken: string | null, challengeWeek: string, category?: Category) {
  const data = await read();
  const me = memberToken ? hashHex(memberToken) : null;
  const members = data.challenges[challengeWeek] ?? {};
  return {
    posts: data.posts
      .filter((p) => !category || p.category === category)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map(toPublic),
    challenge: { week: challengeWeek, count: Object.keys(members).length, joined: Boolean(me && members[me]) } as ChallengeState,
    leaderboard: board(data, me),
    groups: data.groups
      .map((gr) => publicGroup(gr, me))
      .sort((a, b) => b.members - a.members || b.createdAt.localeCompare(a.createdAt)),
  };
}

// ─── Posts ───────────────────────────────────────────────────────────────────

export async function createPost(input: {
  name: string;
  title: string;
  body: string;
  category: Category;
  tags: Tag[];
  aiReply?: { body: string; demo: boolean };
}): Promise<{ post: Post; ownerToken: string }> {
  const ownerToken = randomBytes(24).toString("base64url");
  const now = new Date().toISOString();
  const post: StoredPost = {
    id: id(),
    name: input.name,
    title: input.title,
    body: input.body,
    category: input.category,
    tags: input.tags,
    createdAt: now,
    likes: 0,
    replies: input.aiReply
      ? [{ id: id(), name: "AppMind AI", body: input.aiReply.body, createdAt: now, likes: 0, ai: true, ...(input.aiReply.demo ? { demo: true } : {}) }]
      : [],
    ownerHash: hashHex(ownerToken),
  };
  await mutate((data) => {
    data.posts.push(post);
    if (data.posts.length > LIMITS.posts) {
      data.posts.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
      data.posts.splice(0, data.posts.length - LIMITS.posts);
    }
  });
  return { post: toPublic(post), ownerToken };
}

export type StoreError = "not_found" | "full" | "forbidden";

export async function addReply(postId: string, name: string, body: string): Promise<{ post: Post; replyId: string } | StoreError> {
  return mutate((data) => {
    const post = data.posts.find((p) => p.id === postId);
    if (!post) return "not_found" as const;
    if (post.replies.length >= LIMITS.repliesPerPost) return "full" as const;
    const replyId = id();
    post.replies.push({ id: replyId, name, body, createdAt: new Date().toISOString(), likes: 0 });
    return { post: toPublic(post), replyId };
  });
}

export async function like(postId: string, replyId: string | undefined, undo: boolean): Promise<Post | StoreError> {
  return mutate((data) => {
    const post = data.posts.find((p) => p.id === postId);
    if (!post) return "not_found" as const;
    const target = replyId ? post.replies.find((r) => r.id === replyId) : post;
    if (!target) return "not_found" as const;
    target.likes = Math.max(0, target.likes + (undo ? -1 : 1));
    return toPublic(post);
  });
}

export async function deletePost(postId: string, ownerToken: string): Promise<true | StoreError> {
  return mutate((data) => {
    const i = data.posts.findIndex((p) => p.id === postId);
    if (i < 0) return "not_found" as const;
    if (!sameHash(data.posts[i].ownerHash, ownerToken)) return "forbidden" as const;
    data.posts.splice(i, 1);
    return true as const;
  });
}

// ─── Weekly challenge ────────────────────────────────────────────────────────

export async function setChallengeJoined(memberToken: string, name: string, week: string, join: boolean): Promise<ChallengeState> {
  const me = hashHex(memberToken);
  return mutate((data) => {
    // Keep only the last few weeks.
    const weeks = Object.keys(data.challenges).sort();
    for (const w of weeks.slice(0, Math.max(0, weeks.length - 4))) if (w !== week) delete data.challenges[w];
    const members = (data.challenges[week] ??= {});
    if (join && !members[me] && Object.keys(members).length < LIMITS.challengeMembers)
      members[me] = { name, joinedAt: new Date().toISOString() };
    else delete members[me];
    return { week, count: Object.keys(members).length, joined: Boolean(members[me]) };
  });
}

// ─── Leaderboard (opt-in, self-reported) ─────────────────────────────────────

/** Adds or updates this browser's row (xp = this week's XP), or removes it when xp is null. */
export async function setBoardEntry(memberToken: string, name: string, xp: number | null): Promise<Leaderboard> {
  const me = hashHex(memberToken);
  return mutate((data) => {
    const week = boardWeek();
    if (data.leaderboard.week !== week) data.leaderboard = { week, entries: {} };
    if (xp === null) delete data.leaderboard.entries[me];
    else if (data.leaderboard.entries[me] || Object.keys(data.leaderboard.entries).length < LIMITS.boardEntries)
      data.leaderboard.entries[me] = { name, xp, updatedAt: new Date().toISOString() };
    return board(data, me);
  });
}

// ─── Study groups ────────────────────────────────────────────────────────────

export async function createGroup(
  memberToken: string,
  input: { name: string; schedule: string; platform: GroupPlatform; link: string },
): Promise<Group | StoreError> {
  const me = hashHex(memberToken);
  return mutate((data) => {
    if (data.groups.length >= LIMITS.groups) return "full" as const;
    const gr: StoredGroup = { id: id(), ...input, createdAt: new Date().toISOString(), ownerHash: me, members: [me] };
    data.groups.push(gr);
    return publicGroup(gr, me);
  });
}

export async function setGroupJoined(memberToken: string, groupId: string, join: boolean): Promise<Group | StoreError> {
  const me = hashHex(memberToken);
  return mutate((data) => {
    const gr = data.groups.find((x) => x.id === groupId);
    if (!gr) return "not_found" as const;
    if (join && !gr.members.includes(me)) {
      if (gr.members.length >= LIMITS.membersPerGroup) return "full" as const;
      gr.members.push(me);
    }
    if (!join) gr.members = gr.members.filter((m) => m !== me);
    return publicGroup(gr, me);
  });
}

export async function deleteGroup(memberToken: string, groupId: string): Promise<true | StoreError> {
  return mutate((data) => {
    const i = data.groups.findIndex((x) => x.id === groupId);
    if (i < 0) return "not_found" as const;
    if (!sameHash(data.groups[i].ownerHash, memberToken)) return "forbidden" as const;
    data.groups.splice(i, 1);
    return true as const;
  });
}
