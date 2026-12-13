"use client";

import { useState } from "react";
import { Button, Chip, Spinner } from "@heroui/react";
import { ArrowBigUp, Bot, MessageCircle, Trash2 } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { demoNote, fieldClass } from "@/components/ui";
import type { Category, Post, Reply, Tag } from "@/lib/community-store";

export const CATEGORY_NAMES: Record<Category, string> = {
  questions: "Question",
  show: "Showcase",
  study: "Study group",
  challenge: "Weekly challenge",
};

export const TAG_NAMES: Record<Tag, string> = {
  flutter: "Flutter",
  swiftui: "SwiftUI",
  compose: "Jetpack Compose",
  rn: "React Native",
  ondevice: "On-device ML",
};

export const LIMITS = { name: 40, title: 120, body: 4000, tags: 3 } as const;

export function timeAgo(iso: string, now = Date.now()) {
  const s = Math.max(0, Math.round((now - new Date(iso).getTime()) / 1000));
  if (s < 60) return "just now";
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.round(h / 24);
  if (d < 7) return d === 1 ? "yesterday" : `${d} days ago`;
  return new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
}

/** The status chip from the design: who answered, or what kind of post it is. */
export function postStatus(post: Post): { label: string; color: "success" | "warning" | "accent" | "default" } {
  if (post.category === "show") return { label: "Showcase", color: "accent" };
  if (post.category === "challenge") return { label: "Weekly challenge", color: "accent" };
  if (post.category === "study") return { label: "Study group", color: "default" };
  const ai = post.replies.some((r) => r.ai);
  const people = new Set(post.replies.filter((r) => !r.ai && r.name !== post.name).map((r) => r.name.toLowerCase())).size;
  const who = `${people} ${people === 1 ? "person" : "people"}`;
  if (ai && people) return { label: `Answered by AI + ${who}`, color: "success" };
  if (ai) return { label: "Answered by AI", color: "success" };
  if (people) return { label: `Answered by ${who}`, color: "success" };
  return { label: "Needs answer", color: "warning" };
}

function plural(n: number, one: string, many: string) {
  return `${n} ${n === 1 ? one : many}`;
}

function UpvoteButton({ count, voted, onPress, label, busy }: { count: number; voted: boolean; onPress: () => void; label: string; busy: boolean }) {
  return (
    <button
      type="button"
      onClick={onPress}
      disabled={busy}
      aria-pressed={voted}
      aria-label={`${voted ? "Remove upvote from" : "Upvote"} ${label} (${plural(count, "upvote", "upvotes")})`}
      className={`inline-flex h-11 items-center gap-1.5 rounded-full px-3 text-sm transition disabled:opacity-60 ${
        voted ? "bg-accent-soft text-accent-soft-foreground" : "hover:bg-default/60"
      }`}
    >
      <ArrowBigUp className={`size-5 ${voted ? "fill-current" : ""}`} aria-hidden />
      {count}
    </button>
  );
}

function ReplyItem({ reply, voted, onVote, busy }: { reply: Reply; voted: boolean; onVote: () => void; busy: boolean }) {
  return (
    <li className={`flex flex-col gap-1.5 rounded-2xl p-3.5 ${reply.ai ? "bg-accent-soft" : "bg-background"}`}>
      <div className="flex flex-wrap items-center gap-2 text-sm">
        {reply.ai ? <Bot className="size-4 text-accent-soft-foreground" aria-hidden /> : <Avatar name={reply.name} size="sm" />}
        <span className={`font-semibold ${reply.ai ? "text-accent-soft-foreground" : ""}`}>{reply.name}</span>
        {reply.ai && <span className="rounded-full bg-accent px-2 py-0.5 text-[11px] font-semibold text-accent-foreground">AI</span>}
        <span className="text-xs text-muted">{timeAgo(reply.createdAt)}</span>
      </div>
      <p className="whitespace-pre-line break-words text-[15px] leading-relaxed">{reply.body}</p>
      {reply.ai && reply.demo && <span className="text-xs text-muted">{demoNote}</span>}
      <div>
        <UpvoteButton count={reply.likes} voted={voted} onPress={onVote} busy={busy} label={`reply by ${reply.name}`} />
      </div>
    </li>
  );
}

export function PostRow({
  post,
  expanded,
  onToggle,
  likedKeys,
  onLike,
  owned,
  onDelete,
  onReply,
  busyKey,
}: {
  post: Post;
  expanded: boolean;
  onToggle: () => void;
  likedKeys: Set<string>;
  onLike: (postId: string, replyId?: string) => void;
  owned: boolean;
  onDelete: () => void;
  onReply: (text: string) => Promise<boolean>;
  busyKey: string | null;
}) {
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const bodyId = `post-body-${post.id}`;
  const status = postStatus(post);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (!draft.trim() || sending) return;
    setSending(true);
    const ok = await onReply(draft);
    setSending(false);
    if (ok) setDraft("");
  }

  return (
    <article className="flex gap-3 border-t border-separator pt-3.5">
      <Avatar name={post.name} size="md" />
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <div className="text-[13px] text-muted">
          {post.name}
          {owned && " (you)"} · <time dateTime={post.createdAt}>{timeAgo(post.createdAt)}</time>
        </div>
        <h3 className="text-[15px] font-semibold leading-snug">
          <button type="button" onClick={onToggle} aria-expanded={expanded} aria-controls={bodyId} className="text-left hover:text-accent">
            {post.title}
          </button>
        </h3>
        <p
          id={bodyId}
          className={`whitespace-pre-line break-words text-sm leading-relaxed ${expanded ? "" : "line-clamp-2 text-muted"}`}
        >
          {post.body}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <Chip size="sm" variant="soft" color={status.color}>
            <Chip.Label>{status.label}</Chip.Label>
          </Chip>
          {post.tags.map((t) => (
            <Chip key={t} size="sm" variant="soft">
              <Chip.Label>{TAG_NAMES[t]}</Chip.Label>
            </Chip>
          ))}
          <button
            type="button"
            onClick={onToggle}
            aria-expanded={expanded}
            aria-controls={bodyId}
            className="inline-flex min-h-9 items-center rounded-full px-1 text-[13px] text-muted hover:text-foreground hover:underline"
          >
            {plural(post.likes, "upvote", "upvotes")} · {plural(post.replies.length, "reply", "replies")}
          </button>
        </div>

        {expanded && (
        <div className="flex flex-wrap items-center gap-1">
          <UpvoteButton
            count={post.likes}
            voted={likedKeys.has(post.id)}
            onPress={() => onLike(post.id)}
            busy={busyKey === post.id}
            label={`post "${post.title}"`}
          />
          <button
            type="button"
            onClick={onToggle}
            aria-expanded={expanded}
            aria-controls={bodyId}
            className="inline-flex h-11 items-center gap-1.5 rounded-full px-3 text-sm hover:bg-default/60"
          >
            <MessageCircle className="size-4" aria-hidden />
            Hide replies
          </button>
          {owned && (
            <button
              type="button"
              onClick={onDelete}
              className="ml-auto inline-flex h-11 items-center gap-1.5 rounded-full px-3 text-sm text-danger hover:bg-danger-soft"
            >
              <Trash2 className="size-4" aria-hidden />
              Delete
            </button>
          )}
        </div>
        )}

        {expanded && (
          <div className="flex flex-col gap-3 pb-1">
            {post.replies.length > 0 ? (
              <ul className="flex flex-col gap-2" aria-label="Replies">
                {post.replies.map((r) => (
                  <ReplyItem
                    key={r.id}
                    reply={r}
                    voted={likedKeys.has(`${post.id}:${r.id}`)}
                    busy={busyKey === `${post.id}:${r.id}`}
                    onVote={() => onLike(post.id, r.id)}
                  />
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted">No replies yet. Be the first to help!</p>
            )}
            <form onSubmit={send} className="flex flex-col gap-2">
              <label htmlFor={`reply-${post.id}`} className="text-sm font-medium">Your reply</label>
              <textarea
                id={`reply-${post.id}`}
                rows={3}
                maxLength={LIMITS.body}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="Be kind and specific. Share what worked for you."
                className={`${fieldClass} resize-y`}
              />
              <div>
                <Button type="submit" size="sm" isDisabled={sending || !draft.trim()}>
                  {sending && <Spinner size="sm" color="current" />}
                  Reply
                </Button>
              </div>
            </form>
          </div>
        )}
      </div>
    </article>
  );
}
