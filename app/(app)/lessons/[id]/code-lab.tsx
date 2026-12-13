"use client";

// Code lab pieces (design board 6), shared by lessons and the daily challenge:
// the "Your task" card with its "done when" checklist, and the dark code editor with a console.

import { useLayoutEffect, useRef, useState } from "react";
import { Button } from "@heroui/react";
import { CircleCheck, Circle, Lightbulb, Play, RotateCcw } from "lucide-react";
import { PLATFORMS, type Platform } from "@/lib/profile";
import { CopyButton, PlatformSwitch } from "./code-block";

export type ConsoleLine = { kind: "ok" | "warn" | "info" | "error"; text: string };

/** A sensible file name for the code, e.g. "stream_screen.dart" or "StreamScreen.swift". */
export function fileNameFor(code: string, platform: Platform, special?: string): string {
  if (special) return special;
  const name =
    code.match(/struct\s+([A-Z]\w*)\s*:\s*View/)?.[1] ??
    code.match(/class\s+([A-Z]\w*)\s+extends\s+(?:StatelessWidget|StatefulWidget)/)?.[1] ??
    code.match(/@Composable\s+fun\s+([A-Z]\w*)/)?.[1] ??
    code.match(/export\s+(?:default\s+)?function\s+([A-Z]\w*)/)?.[1] ??
    code.match(/(?:func|fun|function)\s+([a-zA-Z]\w*)/)?.[1] ??
    "Main";
  const pascal = name[0].toUpperCase() + name.slice(1);
  switch (platform) {
    case "ios":
      return `${pascal}.swift`;
    case "android":
      return `${pascal}.kt`;
    case "flutter":
      return `${pascal.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase()}.dart`;
    case "rn":
      return `${pascal}.tsx`;
  }
}

export function TaskCard({
  task,
  checks,
  ticked,
  onToggle,
  keyIdea,
  hint,
  children,
}: {
  task: string;
  checks: string[];
  ticked: number[];
  onToggle: (i: number) => void;
  keyIdea?: string;
  hint: string;
  /** Extra links at the bottom (e.g. "Re-read the concept"). */
  children?: React.ReactNode;
}) {
  const [showHint, setShowHint] = useState(false);
  return (
    <section
      aria-labelledby="task-title"
      className="flex min-w-0 flex-[1_1_240px] flex-col gap-3 self-start rounded-3xl bg-surface p-5 shadow-[var(--shadow-xs)]"
    >
      <h2 id="task-title" className="text-base font-semibold">Your task</h2>
      <p className="text-sm leading-relaxed text-muted">{task}</p>
      <div className="flex flex-col gap-1" role="group" aria-label={`Done when (${ticked.length} of ${checks.length})`}>
        <span className="text-xs font-semibold text-muted">Done when… {ticked.length}/{checks.length}</span>
        {checks.map((c, i) => {
          const on = ticked.includes(i);
          return (
            <button
              key={i}
              type="button"
              aria-pressed={on}
              onClick={() => onToggle(i)}
              className="-mx-1.5 flex min-h-9 items-start gap-2 rounded-lg px-1.5 py-1 text-left text-sm leading-normal hover:bg-default/50"
            >
              {on ? (
                <CircleCheck className="mt-0.5 size-[18px] shrink-0 text-success-soft-foreground" aria-hidden />
              ) : (
                <Circle className="mt-0.5 size-[18px] shrink-0 text-muted" aria-hidden />
              )}
              <span>{c}</span>
            </button>
          );
        })}
        <span className="text-xs text-muted">&quot;Check my code&quot; ticks what passes. You can also tick items yourself.</span>
      </div>
      {keyIdea && (
        <div className="rounded-2xl bg-accent-soft p-3.5 text-[13px] leading-normal text-accent-soft-foreground">
          <strong>Key idea.</strong> {keyIdea}
        </div>
      )}
      <button
        type="button"
        onClick={() => setShowHint((s) => !s)}
        aria-expanded={showHint}
        className="flex min-h-9 items-center gap-1.5 self-start text-sm font-medium text-accent"
      >
        <Lightbulb className="size-4" aria-hidden />
        {showHint ? "Hide hint" : "Show hint"}
      </button>
      {showHint && <p className="rounded-2xl bg-warning-soft px-3.5 py-3 text-[13px] leading-normal text-warning-soft-foreground">{hint}</p>}
      {children}
    </section>
  );
}

const LINE_PX = 22; // 13px font × ~1.7 line height

export function CodeEditor({
  code,
  starter,
  platform,
  fileName,
  onChange,
  onReset,
  onPlatformChange,
  consoleLines,
  onRun,
  runLabel = "Run",
  onExplain,
  busy,
}: {
  code: string;
  starter: string;
  platform: Platform;
  fileName: string;
  onChange: (text: string) => void;
  onReset: () => void;
  onPlatformChange?: (p: Platform) => void;
  consoleLines: ConsoleLine[];
  onRun: () => void;
  runLabel?: string;
  /** Shown when the console has a problem line to explain. */
  onExplain?: () => void;
  busy?: boolean;
}) {
  const [file, setFile] = useState<"main" | "starter">("main");
  const editorRef = useRef<HTMLTextAreaElement>(null);
  const escaped = useRef(false);
  const pendingCursor = useRef<number | null>(null);
  const shown = file === "main" ? code : starter;
  const lines = shown.split("\n").length;
  const changed = code !== starter;

  useLayoutEffect(() => {
    const el = editorRef.current;
    if (el && pendingCursor.current !== null) {
      el.selectionStart = el.selectionEnd = pendingCursor.current;
      pendingCursor.current = null;
    }
  });

  function onKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    // Esc then Tab leaves the editor, so keyboard users are never trapped.
    if (e.key === "Escape") {
      escaped.current = true;
      return;
    }
    if (e.key === "Tab" && !escaped.current && !e.shiftKey && !e.metaKey && !e.ctrlKey && !e.altKey && file === "main") {
      e.preventDefault();
      const el = e.currentTarget;
      const { selectionStart: start, selectionEnd: end } = el;
      pendingCursor.current = start + 2;
      onChange(code.slice(0, start) + "  " + code.slice(end));
    }
    escaped.current = false;
  }

  function reset() {
    if (changed && !window.confirm("Replace your code with the starter code? Your changes will be lost.")) return;
    onReset();
    setFile("main");
    editorRef.current?.focus();
  }

  const tabCls = (on: boolean) =>
    `h-8 rounded-lg px-3 text-[13px] ${on ? "bg-[#27272A] text-[var(--code-fg)]" : "text-[#A1A1AA] hover:text-[var(--code-fg)]"}`;

  return (
    <section
      aria-label="Code editor"
      className="flex min-w-0 flex-[2_1_380px] flex-col self-start overflow-hidden rounded-3xl bg-[var(--code-bg)] text-[var(--code-fg)] shadow-[var(--shadow-xs)]"
    >
      <div className="flex flex-wrap items-center gap-1 border-b border-[#27272A] px-3 py-2.5">
        <div role="tablist" aria-label="Files" className="flex min-w-0 flex-wrap gap-1">
          <button type="button" role="tab" aria-selected={file === "main"} onClick={() => setFile("main")} className={tabCls(file === "main")}>
            {fileName}
          </button>
          <button type="button" role="tab" aria-selected={file === "starter"} onClick={() => setFile("starter")} className={tabCls(file === "starter")}>
            starter (read-only)
          </button>
        </div>
        <span className="ml-auto text-xs text-[#A1A1AA]" aria-live="polite">{changed ? "Autosaved" : "Starter code"}</span>
      </div>
      {onPlatformChange && (
        <div className="flex flex-wrap items-center gap-2 border-b border-[#27272A] px-3 py-2 text-xs text-[#A1A1AA]">
          <span>Language</span>
          <PlatformSwitch value={platform} onChange={onPlatformChange} dark />
        </div>
      )}

      <div className="flex max-h-[520px] min-h-[260px] overflow-auto">
        <pre
          aria-hidden
          className="sticky left-0 shrink-0 select-none bg-[var(--code-bg)] py-4 pl-4 pr-3 text-right font-mono text-[13px] text-[var(--code-muted)]"
          style={{ lineHeight: `${LINE_PX}px` }}
        >
          {Array.from({ length: lines }, (_, i) => i + 1).join("\n")}
        </pre>
        <label htmlFor="code-editor" className="sr-only">
          {file === "main" ? `Your ${PLATFORMS[platform].lang} code, saved automatically` : "Starter code, read-only"}
        </label>
        <textarea
          id="code-editor"
          ref={editorRef}
          value={shown}
          readOnly={file === "starter"}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={onKeyDown}
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
          wrap="off"
          aria-describedby="code-editor-help"
          style={{ height: lines * LINE_PX + 34, lineHeight: `${LINE_PX}px` }}
          className="min-w-0 flex-1 resize-none overflow-x-auto overflow-y-hidden bg-transparent py-4 pr-4 font-mono text-[13px] text-[var(--code-fg)] caret-white outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent"
        />
      </div>
      <p id="code-editor-help" className="sr-only">Tab adds 2 spaces. Press Esc, then Tab, to leave the editor.</p>

      <div className="flex flex-col gap-1.5 border-t border-[#27272A] px-4 py-3 font-mono text-xs" aria-live="polite">
        <span className="text-[#A1A1AA]">Console</span>
        {consoleLines.length === 0 ? (
          <span className="text-[var(--code-muted)]">Press &quot;Check my code&quot; and the AI reads your code against the checklist. Nothing is compiled.</span>
        ) : (
          consoleLines.map((l, i) => (
            <span
              key={i}
              className={
                l.kind === "ok" ? "text-[#86EFAC]" : l.kind === "warn" ? "text-[#FCD34D]" : l.kind === "error" ? "text-[#FCA5A5]" : "text-[#A1A1AA]"
              }
            >
              {l.kind === "ok" ? "✓ " : l.kind === "warn" ? "! " : l.kind === "error" ? "✗ " : ""}
              {l.text}
            </span>
          ))
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2 px-4 pb-4">
        <Button size="sm" onPress={onRun} isDisabled={busy}>
          <Play className="size-4" aria-hidden />
          {runLabel}
        </Button>
        {onExplain && (
          <Button size="sm" variant="secondary" onPress={onExplain}>
            Explain this error
          </Button>
        )}
        <button
          type="button"
          onClick={reset}
          className="flex h-8 items-center gap-1.5 rounded-full px-3 text-sm text-[#A1A1AA] hover:bg-[#27272A] hover:text-[var(--code-fg)]"
        >
          <RotateCcw className="size-4" aria-hidden />
          Reset
        </button>
        <span className="ml-auto text-[#A1A1AA] [&_button:hover]:bg-[#27272A] [&_button:hover]:text-[var(--code-fg)] [&_button]:text-[#A1A1AA]">
          <CopyButton text={code} />
        </span>
      </div>
    </section>
  );
}
