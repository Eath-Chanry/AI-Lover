"use client";

// Community (design board 10): weekly challenge, filtered posts, opt-in leaderboard and study groups.
// Everything shown comes from the server (data/community.json); nothing is sample data.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Button, Spinner, Switch } from "@heroui/react";
import { MessagesSquare, PenSquare, RefreshCw, Search, ShieldAlert, X } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { EmptyState, fieldClass, Page, PageHeader } from "@/components/ui";
import type { Category, ChallengeState, Group, Leaderboard, Post, Tag } from "@/lib/community-store";
import { useName, useSettings } from "@/lib/settings";
import { useStored } from "@/lib/use-stored";
import { useXp } from "@/lib/xp";
import { BOARD_KEY, call, isReservedName, LIKED_KEY, OWNED_KEY, useMemberToken } from "./api";
import { ChallengeCard } from "./challenge-card";
import { challengeOfWeek, challengeWeekId } from "./challenges";
import { LeaderboardCard } from "./leaderboard-card";
import { CATEGORY_NAMES, LIMITS, PostRow, TAG_NAMES } from "./post-card";
import { StudyGroups, type NewGroup } from "./study-groups";

const REFRESH_MS = 20_000;
const CARD = "flex flex-col gap-3.5 rounded-3xl bg-surface p-5 shadow-[var(--shadow-xs)]";

type Filter = "all" | Tag | Category;
const FILTERS: { id: Filter; label: string }[] = [
  { id: "all", label: "All" },
  ...(Object.keys(TAG_NAMES) as Tag[]).map((t) => ({ id: t as Filter, label: TAG_NAMES[t] })),
  { id: "show", label: "Showcase" },
  { id: "questions", label: "Questions" },
  { id: "challenge", label: "Weekly challenge" },
  { id: "study", label: "Study groups" },
];
const CATEGORY_IDS = new Set<string>(Object.keys(CATEGORY_NAMES));

type Draft = { title: string; body: string; category: Category; tags: Tag[]; askAi: boolean };
const EMPTY_DRAFT: Draft = { title: "", body: "", category: "questions", tags: [], askAi: true };

type Community = {
  posts: Post[];
  challenge: ChallengeState;
  leaderboard: Leaderboard;
  groups: Group[];
  aiAvailable: boolean;
};

export function CommunityView() {
  const [name, setName] = useName();
  const [owned, setOwned, ownedLoaded] = useStored<Record<string, string>>(OWNED_KEY, {});
  const [liked, setLiked, likedLoaded] = useStored<string[]>(LIKED_KEY, []);
  const [optedIn, setOptedIn, boardLoaded] = useStored<boolean>(BOARD_KEY, false);
  const member = useMemberToken();
  const [settings] = useSettings();
  const xp = useXp();

  const [data, setData] = useState<Community | null>(null);
  const [loadError, setLoadError] = useState("");
  const [refreshing, setRefreshing] = useState(false);

  const [filter, setFilter] = useState<Filter>("all");
  const [search, setSearch] = useState("");
  const [expanded, setExpanded] = useState<Set<string>>(new Set());

  const [nameDraft, setNameDraft] = useState("");
  const [editingName, setEditingName] = useState(false);
  const [nameError, setNameError] = useState("");

  const [composing, setComposing] = useState(false);
  const [draft, setDraft] = useState<Draft>(EMPTY_DRAFT);
  const [posting, setPosting] = useState(false);
  const [formError, setFormError] = useState("");

  const [actionError, setActionError] = useState("");
  const [notice, setNotice] = useState("");
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [challengeBusy, setChallengeBusy] = useState(false);
  const [boardBusy, setBoardBusy] = useState(false);
  const [boardError, setBoardError] = useState("");
  const [groupBusy, setGroupBusy] = useState<string | null>(null);
  const [groupError, setGroupError] = useState("");

  const nameInput = useRef<HTMLInputElement>(null);
  const formRef = useRef<HTMLDivElement>(null);
  const titleInput = useRef<HTMLInputElement>(null);
  const lastSent = useRef("");

  const week = useMemo(() => challengeOfWeek(), []);
  const likedKeys = useMemo(() => new Set(liked), [liked]);
  const ready = ownedLoaded && likedLoaded && boardLoaded && Boolean(member);
  const posts = data?.posts ?? null;

  const load = useCallback(
    async (manual = false) => {
      if (!member) return;
      if (manual) setRefreshing(true);
      try {
        const res = await fetch("/api/community", { cache: "no-store", headers: { "x-member-token": member } });
        const json = await res.json();
        if (!res.ok) throw new Error(json.error);
        setData(json as Community);
        setLoadError("");
      } catch {
        setLoadError("Couldn't load the community. Check your connection and try Refresh.");
      } finally {
        if (manual) setRefreshing(false);
      }
    },
    [member],
  );

  // First load, then refresh every ~20 s while the tab is visible.
  useEffect(() => {
    if (!member) return;
    load();
    const t = setInterval(() => {
      if (document.visibilityState === "visible") load();
    }, REFRESH_MS);
    const onVisible = () => document.visibilityState === "visible" && load();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [load, member]);

  // Keep this browser's leaderboard row up to date while opted in (name or this week's XP changed).
  useEffect(() => {
    if (!ready || !optedIn || !xp.loaded || !name.trim() || !data) return;
    const sig = `${data.leaderboard.week}|${name.trim()}|${xp.thisWeek}`;
    if (sig === lastSent.current) return;
    lastSent.current = sig;
    call<{ leaderboard: Leaderboard }>({ action: "leaderboard", memberToken: member, name: name.trim(), xp: xp.thisWeek }).then((r) => {
      if (r.ok) setData((d) => (d ? { ...d, leaderboard: r.data.leaderboard } : d));
      else {
        lastSent.current = "";
        setBoardError(r.error);
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only the week matters from `data`
  }, [ready, optedIn, xp.loaded, xp.thisWeek, name, member, Boolean(data), data?.leaderboard.week]);

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: posts?.length ?? 0 };
    for (const p of posts ?? []) {
      c[p.category] = (c[p.category] ?? 0) + 1;
      for (const t of p.tags) c[t] = (c[t] ?? 0) + 1;
    }
    return c;
  }, [posts]);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (posts ?? []).filter(
      (p) =>
        (filter === "all" || (CATEGORY_IDS.has(filter) ? p.category === filter : p.tags.includes(filter as Tag))) &&
        (!q ||
          p.title.toLowerCase().includes(q) ||
          p.body.toLowerCase().includes(q) ||
          p.name.toLowerCase().includes(q) ||
          p.replies.some((r) => r.body.toLowerCase().includes(q))),
    );
  }, [posts, filter, search]);

  function replacePost(post: Post) {
    setData((d) => (d ? { ...d, posts: d.posts.map((p) => (p.id === post.id ? post : p)) } : d));
  }

  function needName(): boolean {
    if (name.trim()) return false;
    setNameDraft("");
    setEditingName(true);
    setNameError("Choose a display name first. Others will see it next to your posts.");
    setTimeout(() => {
      nameInput.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      nameInput.current?.focus({ preventScroll: true });
    }, 30);
    return true;
  }

  function saveName(e: React.FormEvent) {
    e.preventDefault();
    const n = nameDraft.trim().replace(/\s+/g, " ").slice(0, LIMITS.name);
    if (n.length < 2) return setNameError("Please use at least 2 characters.");
    if (isReservedName(n)) return setNameError("That name is reserved. Please choose another one.");
    setName(n);
    setEditingName(false);
    setNameError("");
  }

  // "Ask the community for a review" on a project page saves a draft and links here.
  useEffect(() => {
    const KEY = "appmind.community.prefill";
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return;
      localStorage.removeItem(KEY);
      const p = JSON.parse(raw) as { title?: unknown; body?: unknown };
      openComposer({
        category: "show",
        title: typeof p.title === "string" ? p.title.slice(0, 120) : "",
        body: typeof p.body === "string" ? p.body.slice(0, 4000) : "",
      });
    } catch {
      /* ignore a bad draft */
    }
    // run once on page load
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function openComposer(preset?: Partial<Draft>) {
    setDraft({ ...EMPTY_DRAFT, ...preset });
    setFormError("");
    setComposing(true);
    setTimeout(() => {
      formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      titleInput.current?.focus({ preventScroll: true });
    }, 30);
  }

  function toggleTag(t: Tag) {
    setDraft((d) =>
      d.tags.includes(t) ? { ...d, tags: d.tags.filter((x) => x !== t) } : d.tags.length >= LIMITS.tags ? d : { ...d, tags: [...d.tags, t] },
    );
  }

  async function submitPost(e: React.FormEvent) {
    e.preventDefault();
    if (posting) return;
    if (needName()) return;
    const title = draft.title.trim();
    const body = draft.body.trim();
    if (title.length < 3) return setFormError("Please write a title (at least 3 characters).");
    if (body.length < 3) return setFormError("Please write a message (at least 3 characters).");
    setPosting(true);
    setFormError("");
    const r = await call<{ post: Post; ownerToken: string; aiError?: string }>({
      action: "create",
      name,
      title,
      body,
      category: draft.category,
      tags: draft.tags,
      askAi: draft.category === "questions" && draft.askAi,
      explain: settings.explain,
      language: settings.language,
    });
    setPosting(false);
    if (!r.ok) return setFormError(r.error);
    const { post, ownerToken, aiError } = r.data;
    setOwned((o) => ({ ...o, [post.id]: ownerToken }));
    setData((d) => (d ? { ...d, posts: [post, ...d.posts.filter((p) => p.id !== post.id)] } : d));
    setExpanded((s) => new Set(s).add(post.id));
    if (post.category === "challenge") {
      xp.award("challenge", `Shared your weekly challenge result: ${week.challenge.title}`, { key: `community-challenge:${challengeWeekId()}` });
    }
    setComposing(false);
    setDraft(EMPTY_DRAFT);
    setFilter("all");
    setSearch("");
    setNotice(aiError ?? "Your post is live.");
    setActionError("");
  }

  async function reply(post: Post, text: string) {
    if (needName()) return false;
    setActionError("");
    const r = await call<{ post: Post; replyId: string }>({ action: "reply", postId: post.id, name, body: text.trim() });
    if (!r.ok) {
      setActionError(r.error);
      if (r.error.includes("not found")) load();
      return false;
    }
    replacePost(r.data.post);
    // Helping someone else earns community XP (once per reply).
    if (!owned[post.id]) xp.award("community", `Replied to "${post.title.slice(0, 60)}"`, { key: `community:reply:${r.data.replyId}` });
    return true;
  }

  async function like(postId: string, replyId?: string) {
    const key = replyId ? `${postId}:${replyId}` : postId;
    if (busyKey) return;
    const undo = likedKeys.has(key);
    setBusyKey(key);
    setActionError("");
    const r = await call<{ post: Post }>({ action: "like", postId, replyId, undo });
    setBusyKey(null);
    if (!r.ok) return setActionError(r.error);
    replacePost(r.data.post);
    setLiked((l) => (undo ? l.filter((k) => k !== key) : [...l.filter((k) => k !== key), key].slice(-2000)));
  }

  async function remove(post: Post) {
    const token = owned[post.id];
    if (!token) return;
    if (!window.confirm(`Delete your post "${post.title}" and all its replies? This can't be undone.`)) return;
    setActionError("");
    const r = await call<{ ok: true }>({ action: "delete", postId: post.id, ownerToken: token });
    if (!r.ok && !r.error.includes("not found")) return setActionError(r.error);
    setData((d) => (d ? { ...d, posts: d.posts.filter((p) => p.id !== post.id) } : d));
    setOwned((o) => {
      const next = { ...o };
      delete next[post.id];
      return next;
    });
    setNotice("Your post was deleted.");
  }

  async function setJoined(join: boolean) {
    if (join && needName()) return;
    setChallengeBusy(true);
    setActionError("");
    const r = await call<{ challenge: ChallengeState }>({ action: "challenge", memberToken: member, name, join });
    setChallengeBusy(false);
    if (!r.ok) return setActionError(r.error);
    setData((d) => (d ? { ...d, challenge: r.data.challenge } : d));
    if (join) setNotice("You joined this week's challenge. Build it, then share your result here.");
  }

  async function changeOptIn(v: boolean) {
    setBoardError("");
    if (v && needName()) return;
    setBoardBusy(true);
    if (!v) {
      const r = await call<{ leaderboard: Leaderboard }>({ action: "leaderboard", memberToken: member, show: false });
      setBoardBusy(false);
      if (!r.ok) return setBoardError(r.error);
      lastSent.current = "";
      setOptedIn(false);
      setData((d) => (d ? { ...d, leaderboard: r.data.leaderboard } : d));
      return;
    }
    setBoardBusy(false);
    lastSent.current = "";
    setOptedIn(true); // the effect above sends name + XP
  }

  async function createGroup(g: NewGroup) {
    setGroupError("");
    const r = await call<{ group: Group }>({ action: "group-create", memberToken: member, ...g });
    if (!r.ok) {
      setGroupError(r.error);
      return false;
    }
    setData((d) => (d ? { ...d, groups: [r.data.group, ...d.groups] } : d));
    return true;
  }

  async function joinGroup(id: string, join: boolean) {
    setGroupBusy(id);
    setGroupError("");
    const r = await call<{ group: Group }>({ action: "group-join", memberToken: member, groupId: id, join });
    setGroupBusy(null);
    if (!r.ok) {
      setGroupError(r.error);
      if (r.error.includes("not found")) load();
      return;
    }
    setData((d) => (d ? { ...d, groups: d.groups.map((x) => (x.id === id ? r.data.group : x)) } : d));
  }

  async function deleteGroup(g: Group) {
    if (!window.confirm(`Delete the study group "${g.name}"? Members will no longer see it. This can't be undone.`)) return;
    setGroupError("");
    const r = await call<{ ok: true }>({ action: "group-delete", memberToken: member, groupId: g.id });
    if (!r.ok && !r.error.includes("not found")) return setGroupError(r.error);
    setData((d) => (d ? { ...d, groups: d.groups.filter((x) => x.id !== g.id) } : d));
  }

  function toggle(id: string) {
    setExpanded((s) => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  if (!ready) {
    return (
      <main className="flex flex-1 items-center justify-center">
        <Spinner />
      </main>
    );
  }

  const showNameForm = !name || editingName;

  return (
    <Page>
      <PageHeader
        title="Community"
        subtitle="Ask, share what you built, and learn faster together"
        actions={
          <Button onPress={() => (composing && draft.category === "questions" ? setComposing(false) : openComposer())}>
            {composing ? <X className="size-4" aria-hidden /> : <PenSquare className="size-4" aria-hidden />}
            {composing ? "Close" : "Ask a question"}
          </Button>
        }
      />

      {/* Who you are + the public-posts note */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl bg-surface-secondary px-4 py-2.5 text-sm">
        <span className="flex min-w-[240px] flex-[1_1_320px] items-start gap-2 text-muted">
          <ShieldAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
          Posts are public to everyone using this site. Don&apos;t share personal data, passwords or API keys.
        </span>
        {showNameForm ? (
          <form onSubmit={saveName} className="flex flex-wrap items-center gap-2" noValidate>
            <label htmlFor="display-name" className="text-sm font-medium">Display name</label>
            <input
              ref={nameInput}
              id="display-name"
              value={nameDraft}
              maxLength={LIMITS.name}
              onChange={(e) => setNameDraft(e.target.value)}
              placeholder="e.g. Dara"
              autoComplete="nickname"
              className={`${fieldClass} h-10 w-44 py-1.5`}
            />
            <Button type="submit" size="sm">Save</Button>
            {name && (
              <Button size="sm" variant="ghost" onPress={() => setEditingName(false)}>Cancel</Button>
            )}
            {nameError && <p role="alert" className="w-full text-sm text-danger">{nameError}</p>}
          </form>
        ) : (
          <span className="flex items-center gap-2">
            <Avatar name={name} size="sm" />
            <span>
              Posting as <strong>{name}</strong>
            </span>
            <button
              type="button"
              onClick={() => {
                setNameDraft(name);
                setNameError("");
                setEditingName(true);
                setTimeout(() => nameInput.current?.focus(), 30);
              }}
              className="min-h-9 rounded-full px-2 text-accent hover:underline"
            >
              Change
            </button>
          </span>
        )}
      </div>

      <div ref={formRef} className={composing ? "scroll-mt-6" : "hidden"}>
        {composing && (
          <section aria-labelledby="new-post-title" className={CARD}>
            <h2 id="new-post-title" className="font-semibold">New post</h2>
            <form onSubmit={submitPost} className="flex flex-col gap-3" noValidate>
              <div className="flex flex-col gap-2">
                <span id="new-cat-label" className="text-sm font-medium">Type</span>
                <div role="group" aria-labelledby="new-cat-label" className="flex flex-wrap gap-2">
                  {(Object.keys(CATEGORY_NAMES) as Category[]).map((c) => (
                    <button
                      key={c}
                      type="button"
                      aria-pressed={draft.category === c}
                      onClick={() => setDraft((d) => ({ ...d, category: c }))}
                      className={`h-10 rounded-full px-4 text-sm font-medium ${draft.category === c ? "bg-accent text-accent-foreground" : "bg-default hover:bg-default/70"}`}
                    >
                      {CATEGORY_NAMES[c]}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex flex-col gap-2">
                <span id="new-tag-label" className="text-sm font-medium">
                  Platform or topic <span className="font-normal text-muted">(up to {LIMITS.tags}, optional)</span>
                </span>
                <div role="group" aria-labelledby="new-tag-label" className="flex flex-wrap gap-2">
                  {(Object.keys(TAG_NAMES) as Tag[]).map((t) => (
                    <button
                      key={t}
                      type="button"
                      aria-pressed={draft.tags.includes(t)}
                      onClick={() => toggleTag(t)}
                      className={`h-10 rounded-full px-4 text-sm font-medium ${draft.tags.includes(t) ? "bg-accent-soft text-accent-soft-foreground ring-1 ring-accent" : "bg-default hover:bg-default/70"}`}
                    >
                      {TAG_NAMES[t]}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="new-title" className="text-sm font-medium">Title</label>
                <input
                  ref={titleInput}
                  id="new-title"
                  value={draft.title}
                  maxLength={LIMITS.title}
                  onChange={(e) => setDraft((d) => ({ ...d, title: e.target.value }))}
                  placeholder={draft.category === "questions" ? "e.g. How do I stop my Flutter chat screen from freezing?" : "A short, clear title"}
                  className={fieldClass}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="new-body" className="text-sm font-medium">Message</label>
                <textarea
                  id="new-body"
                  rows={6}
                  value={draft.body}
                  maxLength={LIMITS.body}
                  onChange={(e) => setDraft((d) => ({ ...d, body: e.target.value }))}
                  placeholder={
                    draft.category === "questions"
                      ? "What are you trying to do? What did you try? Paste the error message and a few lines of code."
                      : draft.category === "challenge"
                        ? "What did you build? What was hard? Add a link to a video or repo if you have one."
                        : draft.category === "study"
                          ? "Which platform, time zone and how many hours a week? What do you want to study together?"
                          : "What does your app do? What are you proud of? What feedback do you want?"
                  }
                  className={`${fieldClass} resize-y`}
                />
                <span className="self-end text-xs text-muted">{draft.body.length}/{LIMITS.body}</span>
              </div>
              {draft.category === "questions" && (
                <div className="flex flex-col gap-1">
                  <Switch isSelected={draft.askAi} onChange={(v: boolean) => setDraft((d) => ({ ...d, askAi: v }))}>
                    <Switch.Content>
                      <Switch.Control>
                        <Switch.Thumb />
                      </Switch.Control>
                      Get an AI answer too
                    </Switch.Content>
                  </Switch>
                  <span className="text-xs text-muted">
                    {data?.aiAvailable
                      ? "AppMind AI adds the first reply. Other learners can still answer."
                      : "This site has no AI key yet, so you'll get a short demo answer."}
                  </span>
                </div>
              )}
              {!name && <p className="text-sm text-warning-soft-foreground">Set your display name above before posting.</p>}
              {formError && <p role="alert" className="rounded-2xl bg-danger-soft px-4 py-3 text-sm text-danger">{formError}</p>}
              <div className="flex flex-wrap gap-2">
                <Button type="submit" isDisabled={posting}>
                  {posting && <Spinner size="sm" color="current" />}
                  {posting && draft.category === "questions" && draft.askAi ? "Posting and asking AI…" : "Post"}
                </Button>
                <Button variant="secondary" onPress={() => setComposing(false)}>Cancel</Button>
              </div>
            </form>
          </section>
        )}
      </div>

      <ChallengeCard
        challenge={week.challenge}
        state={data?.challenge ?? null}
        busy={challengeBusy}
        onJoin={() => setJoined(true)}
        onLeave={() => setJoined(false)}
        onShare={() =>
          openComposer({
            category: "challenge",
            title: `Weekly challenge: ${week.challenge.title}`.slice(0, LIMITS.title),
            body: "",
            askAi: false,
          })
        }
      />

      {notice && (
        <p role="status" className="flex items-center justify-between gap-3 rounded-2xl bg-success-soft px-4 py-2 text-sm text-success-soft-foreground">
          {notice}
          <button type="button" onClick={() => setNotice("")} aria-label="Dismiss" className="grid size-9 place-items-center rounded-full hover:bg-default/60">
            <X className="size-4" aria-hidden />
          </button>
        </p>
      )}
      {actionError && <p role="alert" className="rounded-2xl bg-danger-soft px-4 py-3 text-sm text-danger">{actionError}</p>}

      <div className="flex flex-wrap items-start gap-5">
        <section aria-label="Posts" className={`${CARD} min-w-0 flex-[2_1_480px]`}>
          <div className="flex flex-wrap items-center gap-2">
            <div role="group" aria-label="Filter posts" className="flex flex-1 flex-wrap gap-2">
              {FILTERS.filter((f) => f.id === "all" || f.id === "show" || !CATEGORY_IDS.has(f.id) || (counts[f.id] ?? 0) > 0).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  aria-pressed={filter === f.id}
                  onClick={() => setFilter(f.id)}
                  className={`h-9 rounded-full px-3.5 text-sm font-medium transition ${
                    filter === f.id ? "bg-accent text-accent-foreground" : "bg-default text-foreground hover:bg-default/70"
                  }`}
                >
                  {f.label}
                  {counts[f.id] ? <span className="ml-1 opacity-70">{counts[f.id]}</span> : null}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => load(true)}
              disabled={refreshing}
              aria-label="Refresh posts"
              className="grid size-11 place-items-center rounded-full text-muted hover:bg-default/60"
            >
              <RefreshCw className={`size-4 ${refreshing ? "animate-spin" : ""}`} aria-hidden />
            </button>
          </div>
          <div className="relative">
            <label htmlFor="community-search" className="sr-only">Search posts</label>
            <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
            <input
              id="community-search"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search posts"
              className={`${fieldClass} pl-10`}
            />
          </div>

          {loadError && <p role="alert" className="rounded-2xl bg-danger-soft px-4 py-3 text-sm text-danger">{loadError}</p>}

          {posts === null ? (
            !loadError && (
              <div className="flex justify-center py-10">
                <Spinner />
              </div>
            )
          ) : posts.length === 0 ? (
            <EmptyState
              icon={MessagesSquare}
              title="No posts yet"
              body="Be the first! Ask a question, show an app you're building, or share your weekly challenge result."
              action={!composing ? <Button onPress={() => openComposer()}>Write the first post</Button> : undefined}
            />
          ) : visible.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted">No posts match this filter or search yet.</p>
          ) : (
            <div className="flex flex-col gap-3.5">
              {visible.map((p) => (
                <PostRow
                  key={p.id}
                  post={p}
                  expanded={expanded.has(p.id)}
                  onToggle={() => toggle(p.id)}
                  likedKeys={likedKeys}
                  onLike={like}
                  owned={Boolean(owned[p.id])}
                  onDelete={() => remove(p)}
                  onReply={(text) => reply(p, text)}
                  busyKey={busyKey}
                />
              ))}
            </div>
          )}
        </section>

        <aside className="flex min-w-0 flex-[1_1_300px] flex-col gap-5">
          <LeaderboardCard board={data?.leaderboard ?? null} optedIn={optedIn} onOptIn={changeOptIn} busy={boardBusy} error={boardError} />
          <StudyGroups
            groups={data?.groups ?? null}
            busyId={groupBusy}
            error={groupError}
            onCreate={createGroup}
            onJoin={joinGroup}
            onDelete={deleteGroup}
          />
        </aside>
      </div>
    </Page>
  );
}
