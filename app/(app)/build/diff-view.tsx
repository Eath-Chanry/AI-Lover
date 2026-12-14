"use client";

// Shows a file change as a line diff: green = added, red = removed (design boards 8, 11 and 13).

import { useMemo, useState } from "react";
import { compactDiff, diffLines, diffStats, type DiffLine, type DiffRow } from "@/lib/diff";

export const ADD_BG = "bg-[rgba(23,201,100,0.16)]";
export const DEL_BG = "bg-[rgba(255,56,60,0.16)]";

export function useDiff(before: string | null, after: string | null) {
  return useMemo(() => {
    const lines = diffLines(before, after);
    return { lines, ...diffStats(lines) };
  }, [before, after]);
}

function Row({ row, small }: { row: DiffRow; small?: boolean }) {
  const pad = small ? "px-3" : "px-3.5";
  if (row.type === "fold") {
    return <span className={`block ${pad} text-[var(--code-muted)]`}>  … {row.count} unchanged line{row.count === 1 ? "" : "s"}</span>;
  }
  const l = row as DiffLine;
  const sign = l.type === "add" ? "+" : l.type === "del" ? "-" : " ";
  return (
    <span className={`block ${pad} ${l.type === "add" ? ADD_BG : l.type === "del" ? DEL_BG : ""}`}>
      <span className="sr-only">{l.type === "add" ? "Added: " : l.type === "del" ? "Removed: " : ""}</span>
      <span aria-hidden>{sign} </span>
      {l.text || " "}
    </span>
  );
}

/** A dark code box with the file name, "+9 −2" and the changed lines (with a few lines around them). */
export function DiffView({
  path,
  before,
  after,
  maxChanged,
  small = false,
  label,
}: {
  path: string;
  before: string | null;
  after: string | null;
  /** On phones: show only this many changed lines, then "… N more lines". */
  maxChanged?: number;
  small?: boolean;
  label?: string;
}) {
  const { lines, added, removed } = useDiff(before, after);
  const [full, setFull] = useState(false);
  const rows = useMemo(() => {
    if (full) return lines as DiffRow[];
    if (maxChanged) return lines.filter((l) => l.type !== "same");
    return compactDiff(lines, 2);
  }, [lines, full, maxChanged]);
  // Long diffs (like a whole new file) start short; "… N more lines" shows the rest.
  const limit = maxChanged ?? 24;
  const shown = !full && rows.length > limit + 2 ? rows.slice(0, maxChanged ?? 18) : rows;
  const hidden = rows.length - shown.length;

  return (
    <div className="overflow-hidden rounded-2xl bg-[var(--code-bg)] text-[var(--code-fg)]">
      <div className={`flex items-center justify-between gap-3 border-b border-[#27272A] ${small ? "px-3 py-2 text-[11px]" : "px-3.5 py-2.5 text-xs"} text-[#A1A1AA]`}>
        <span className="min-w-0 truncate font-mono" title={path}>{label ?? path}</span>
        <span className="shrink-0" aria-label={`${added} lines added, ${removed} removed`}>
          {before === null ? "new file · " : ""}+{added} −{removed}
        </span>
      </div>
      <pre className={`m-0 overflow-x-auto py-2.5 font-mono ${small ? "text-[11.5px] leading-[1.65]" : "text-[12.5px] leading-[1.7]"} whitespace-pre`}>
        {shown.length === 0 ? <span className="block px-3.5 text-[var(--code-muted)]">No changes in this file.</span> : shown.map((r, i) => <Row key={i} row={r} small={small} />)}
        {hidden > 0 && (
          <button type="button" onClick={() => setFull(true)} className={`block w-full text-left ${small ? "px-3" : "px-3.5"} text-[var(--code-muted)] underline-offset-2 hover:underline`}>
            {"  "}… {hidden} more line{hidden === 1 ? "" : "s"}
          </button>
        )}
      </pre>
      {!maxChanged && (
        <div className="border-t border-[#27272A] px-3.5 py-1.5 text-right">
          <button type="button" onClick={() => setFull((f) => !f)} className="text-xs text-[#A1A1AA] hover:text-white">
            {full ? "Show changes only" : "Show whole file"}
          </button>
        </div>
      )}
    </div>
  );
}

/** "Green = added / Red = removed" legend. */
export function DiffLegend({ children }: { children?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap gap-4 text-[13px] text-muted">
      <span className="flex items-center gap-1.5"><span className="size-3 rounded-[3px] bg-[rgba(23,201,100,0.35)]" aria-hidden />Green = added</span>
      <span className="flex items-center gap-1.5"><span className="size-3 rounded-[3px] bg-[rgba(255,56,60,0.35)]" aria-hidden />Red = removed</span>
      {children}
    </div>
  );
}
