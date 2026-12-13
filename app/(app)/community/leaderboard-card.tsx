"use client";

import { Switch } from "@heroui/react";
import { Avatar } from "@/components/avatar";
import type { BoardRow, Leaderboard } from "@/lib/community-store";
import { formatXp } from "@/lib/xp";

const CARD = "flex flex-col gap-3.5 rounded-3xl bg-surface p-5 shadow-[var(--shadow-xs)]";

function Row({ row }: { row: BoardRow }) {
  return (
    <li className={`flex items-center gap-3 rounded-xl px-2 py-1.5 ${row.you ? "bg-accent-soft" : ""}`}>
      <span className="w-5 text-sm font-bold text-muted">{row.rank}</span>
      <Avatar name={row.name} size="sm" />
      <span className="min-w-0 flex-1 truncate text-sm font-medium">
        {row.name}
        {row.you && " (you)"}
      </span>
      <span className="text-sm font-semibold">{formatXp(row.xp)}</span>
    </li>
  );
}

/** Opt-in weekly XP board. Each browser reports its own XP for this week. */
export function LeaderboardCard({
  board,
  optedIn,
  onOptIn,
  busy,
  error,
}: {
  board: Leaderboard | null;
  optedIn: boolean;
  onOptIn: (v: boolean) => void;
  busy: boolean;
  error: string;
}) {
  const showMe = board?.me && board.me.rank > 3 ? board.me : null;
  return (
    <section aria-labelledby="board-title" className={CARD}>
      <div className="flex items-center justify-between gap-2">
        <h2 id="board-title" className="text-base font-semibold">Leaderboard</h2>
        <span className="text-[13px] text-muted">This week · XP</span>
      </div>
      {board && board.total > 0 ? (
        <ol className="flex flex-col gap-1" aria-label="Top learners this week">
          {board.top.map((r) => (
            <Row key={r.rank} row={r} />
          ))}
          {showMe && (
            <>
              {showMe.rank > 4 && <li className="px-2 text-xs text-muted" aria-hidden>···</li>}
              <Row row={showMe} />
            </>
          )}
        </ol>
      ) : (
        <p className="text-sm text-muted">{board ? "Nobody is on this week's board yet. Turn it on below to be the first." : "Loading…"}</p>
      )}
      <div className="flex flex-col gap-1 border-t border-separator pt-3">
        <Switch isSelected={optedIn} onChange={(v: boolean) => onOptIn(v)} isDisabled={busy}>
          <Switch.Content>
            <Switch.Control>
              <Switch.Thumb />
            </Switch.Control>
            <span className="text-sm">Show me on the leaderboard</span>
          </Switch.Content>
        </Switch>
        <span className="text-xs text-muted">
          Shares your display name and this week&apos;s XP from this browser. XP is self-reported and the board resets every Monday.
        </span>
        {error && <p role="alert" className="text-xs text-danger">{error}</p>}
      </div>
    </section>
  );
}
