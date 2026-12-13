"use client";

import { useEffect, useRef, useState } from "react";
import { Button, Spinner } from "@heroui/react";
import { ExternalLink, MessagesSquare, Plus, Trash2 } from "lucide-react";
import { fieldClass } from "@/components/ui";
import type { Group, GroupPlatform, Tag } from "@/lib/community-store";
import { TAG_NAMES } from "./post-card";

const CARD = "flex flex-col gap-3.5 rounded-3xl bg-surface p-5 shadow-[var(--shadow-xs)]";

export type NewGroup = { groupName: string; schedule: string; platform: GroupPlatform; link: string };

function plural(n: number, one: string, many: string) {
  return `${n} ${n === 1 ? one : many}`;
}

export function StudyGroups({
  groups,
  busyId,
  error,
  onCreate,
  onJoin,
  onDelete,
}: {
  groups: Group[] | null;
  busyId: string | null;
  error: string;
  onCreate: (g: NewGroup) => Promise<boolean>;
  onJoin: (id: string, join: boolean) => void;
  onDelete: (g: Group) => void;
}) {
  const [creating, setCreating] = useState(false);

  return (
    <section aria-labelledby="groups-title" className={CARD}>
      <div className="flex items-center justify-between gap-2">
        <h2 id="groups-title" className="text-base font-semibold">Study groups</h2>
        {!creating && (
          <button type="button" onClick={() => setCreating(true)} className="inline-flex h-9 items-center gap-1 rounded-full px-3 text-sm font-medium text-accent hover:bg-accent-soft">
            <Plus className="size-4" aria-hidden />
            New group
          </button>
        )}
      </div>
      {creating && (
        <GroupForm
          onCancel={() => setCreating(false)}
          onCreate={async (g) => {
            const ok = await onCreate(g);
            if (ok) setCreating(false);
            return ok;
          }}
        />
      )}
      {groups === null ? (
        <Spinner size="sm" />
      ) : groups.length === 0 ? (
        !creating && <p className="text-sm text-muted">No study groups yet. Start one and others can join it.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {groups.map((g) => (
            <li key={g.id} className="flex flex-col gap-1.5">
              <div className="flex items-center gap-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent-soft-foreground" aria-hidden>
                  <MessagesSquare className="size-[18px]" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-semibold">{g.name}</div>
                  <div className="text-[13px] text-muted">
                    {plural(g.members, "member", "members")} · {g.schedule}
                    {g.platform !== "any" && ` · ${TAG_NAMES[g.platform as Tag]}`}
                  </div>
                </div>
                <Button
                  size="sm"
                  variant={g.joined ? "secondary" : "outline"}
                  onPress={() => onJoin(g.id, !g.joined)}
                  isDisabled={busyId === g.id}
                  aria-pressed={g.joined}
                  aria-label={`${g.joined ? "Leave" : "Join"} ${g.name}`}
                >
                  {busyId === g.id ? <Spinner size="sm" color="current" /> : g.joined ? "Leave" : "Join"}
                </Button>
              </div>
              {(g.link || g.mine) && (
                <div className="ml-[52px] flex flex-wrap items-center gap-2 text-[13px]">
                  {g.link && (
                    <a href={g.link} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-9 items-center gap-1 font-medium text-accent hover:underline">
                      Open group chat <ExternalLink className="size-3" aria-hidden />
                      <span className="sr-only">(opens in a new tab)</span>
                    </a>
                  )}
                  {g.mine && (
                    <button type="button" onClick={() => onDelete(g)} className="inline-flex min-h-9 items-center gap-1 rounded-full px-2 text-danger hover:bg-danger-soft">
                      <Trash2 className="size-3.5" aria-hidden />
                      Delete group
                    </button>
                  )}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      {error && <p role="alert" className="text-xs text-danger">{error}</p>}
    </section>
  );
}

function GroupForm({ onCreate, onCancel }: { onCreate: (g: NewGroup) => Promise<boolean>; onCancel: () => void }) {
  const [g, setG] = useState<NewGroup>({ groupName: "", schedule: "", platform: "any", link: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const first = useRef<HTMLInputElement>(null);
  useEffect(() => first.current?.focus(), []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    const clean = { ...g, groupName: g.groupName.trim(), schedule: g.schedule.trim(), link: g.link.trim() };
    if (clean.groupName.length < 3) return setError("Please give the group a name (at least 3 characters).");
    if (clean.schedule.length < 2) return setError("Please say when you meet, e.g. \"Mon & Thu · evening\".");
    if (clean.link && !/^https?:\/\/\S+\.\S+/.test(clean.link)) return setError("The chat link must start with https://");
    setError("");
    setBusy(true);
    await onCreate(clean);
    setBusy(false);
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-2.5 rounded-2xl bg-background p-3.5" noValidate>
      <div className="flex flex-col gap-1">
        <label htmlFor="group-name" className="text-sm font-medium">Group name</label>
        <input ref={first} id="group-name" value={g.groupName} maxLength={60} onChange={(e) => setG({ ...g, groupName: e.target.value })} placeholder="e.g. Flutter + AI · evening" className={fieldClass} />
      </div>
      <div className="flex flex-col gap-1">
        <label htmlFor="group-schedule" className="text-sm font-medium">When you meet</label>
        <input id="group-schedule" value={g.schedule} maxLength={60} onChange={(e) => setG({ ...g, schedule: e.target.value })} placeholder="e.g. Mon & Thu · evening" className={fieldClass} />
      </div>
      <div className="flex flex-col gap-1">
        <label htmlFor="group-platform" className="text-sm font-medium">Platform</label>
        <select id="group-platform" value={g.platform} onChange={(e) => setG({ ...g, platform: e.target.value as GroupPlatform })} className={fieldClass}>
          <option value="any">Any platform</option>
          {(Object.keys(TAG_NAMES) as Tag[]).map((t) => (
            <option key={t} value={t}>{TAG_NAMES[t]}</option>
          ))}
        </select>
      </div>
      <div className="flex flex-col gap-1">
        <label htmlFor="group-link" className="text-sm font-medium">Chat link (optional)</label>
        <input id="group-link" type="url" inputMode="url" value={g.link} maxLength={300} onChange={(e) => setG({ ...g, link: e.target.value })} placeholder="https://… (Telegram, Discord, Meet)" aria-describedby="group-link-help" className={fieldClass} />
        <span id="group-link-help" className="text-xs text-muted">Only members see it after they join.</span>
      </div>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" size="sm" isDisabled={busy}>
          {busy && <Spinner size="sm" color="current" />}
          Create group
        </Button>
        <Button size="sm" variant="secondary" onPress={onCancel}>Cancel</Button>
      </div>
    </form>
  );
}
