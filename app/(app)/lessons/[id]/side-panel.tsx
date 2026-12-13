"use client";

// Right-hand panel of a lesson (design board 6): AI tutor · Phone preview · Models.

import { useCallback, useEffect, useRef, useState } from "react";
import { Chip, Spinner } from "@heroui/react";
import { ArrowUp, Volume2 } from "lucide-react";
import { demoNote } from "@/components/ui";
import { PLATFORMS, type Platform } from "@/lib/profile";
import { speak, useSettings } from "@/lib/settings";
import { useProfile } from "@/lib/use-profile";
import { MODEL_GUIDES, ON_DEVICE_TOOLS } from "./models";
import { PhonePreview } from "./phone-preview";

export type PanelTab = "tutor" | "preview" | "models";
export type TutorMode = "hint" | "explain" | "full";
/** A question sent from elsewhere on the page (e.g. "Explain this error" in the console). */
export type AskRequest = { id: number; message: string; mode?: TutorMode };

type Msg = { role: "user" | "assistant"; content: string; demo?: boolean };

const TABS: { id: PanelTab; label: string }[] = [
  { id: "tutor", label: "AI tutor" },
  { id: "preview", label: "Phone preview" },
  { id: "models", label: "Models" },
];

export function SidePanel({
  tab,
  onTab,
  lessonId,
  lessonTitle,
  module,
  platform,
  code,
  runToken,
  context,
  ask,
  errorLine,
  placeholder,
}: {
  tab: PanelTab;
  onTab: (t: PanelTab) => void;
  lessonId: string;
  lessonTitle: string;
  module: number;
  platform: Platform;
  code: string;
  runToken: number;
  /** Lesson, task, code and console, built fresh for each question. */
  context: () => string;
  ask: AskRequest | null;
  errorLine: string | null;
  placeholder: string;
}) {
  // Snack needs room to show its phone next to the code, so the panel can take a full row.
  const [wide, setWide] = useState(false);
  const isWide = wide && tab === "preview";
  return (
    <section
      aria-label="Help panel"
      className={`flex min-w-0 flex-col gap-3.5 self-stretch rounded-3xl bg-surface p-4 shadow-[var(--shadow-xs)] ${
        isWide ? "basis-full" : "flex-[1_1_280px]"
      }`}
    >
      <div role="tablist" aria-label="Help panel" className="flex gap-1 rounded-full bg-surface-secondary p-1">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            id={`panel-tab-${t.id}`}
            aria-selected={tab === t.id}
            aria-controls={`panel-${t.id}`}
            onClick={() => onTab(t.id)}
            className={`h-9 flex-1 whitespace-nowrap rounded-full px-1.5 text-[13px] ${
              tab === t.id ? "bg-surface font-semibold text-foreground shadow-[var(--shadow-xs)]" : "text-muted hover:text-foreground"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div role="tabpanel" id="panel-tutor" aria-labelledby="panel-tab-tutor" hidden={tab !== "tutor"} className="flex min-h-0 flex-1 flex-col">
        <TutorChat context={context} ask={ask} errorLine={errorLine} placeholder={placeholder} platform={platform} />
      </div>
      {/* Kept mounted while hidden so a running preview survives tab switches. Embeds load only on Run. */}
      <div role="tabpanel" id="panel-preview" aria-labelledby="panel-tab-preview" hidden={tab !== "preview"}>
        <PhonePreview
          key={`${lessonId}:${platform}`}
          lessonId={lessonId}
          title={lessonTitle}
          platform={platform}
          code={code}
          runToken={runToken}
          wide={isWide}
          onWide={setWide}
        />
      </div>
      <div role="tabpanel" id="panel-models" aria-labelledby="panel-tab-models" hidden={tab !== "models"}>
        <ModelsTab module={module} platform={platform} />
      </div>
    </section>
  );
}

function TutorChat({
  context,
  ask,
  errorLine,
  placeholder,
  platform,
}: {
  context: () => string;
  ask: AskRequest | null;
  errorLine: string | null;
  placeholder: string;
  platform: Platform;
}) {
  const [settings] = useSettings();
  const [profile] = useProfile();
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [hint, setHint] = useState(1);
  const listRef = useRef<HTMLDivElement>(null);
  const seen = useRef(0);

  const send = useCallback(
    async (text: string, mode?: TutorMode, label?: string) => {
      const q = text.trim();
      if (!q || busy) return;
      const prior = messages;
      const next = [...prior, { role: "user" as const, content: label ?? q }];
      setMessages(next);
      setInput("");
      setBusy(true);
      setError("");
      try {
        const res = await fetch("/api/tutor", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            message: q,
            history: prior.map(({ role, content }) => ({ role, content })),
            context: context(),
            level: profile?.aiLevel,
            platform: PLATFORMS[platform].name,
            explain: settings.explain,
            language: settings.language,
            ...(mode ? { mode } : {}),
            ...(mode === "hint" ? { hint } : {}),
          }),
        });
        const data = await res.json();
        if (!res.ok) setError(data.error ?? "Something went wrong.");
        else {
          setMessages([...next, { role: "assistant", content: data.reply, demo: Boolean(data.demo) }]);
          if (mode === "hint") setHint((h) => Math.min(3, h + 1));
          if (settings.readAloud) speak(data.reply, settings.language);
        }
      } catch {
        setError("Couldn't reach the tutor. Check your connection.");
      } finally {
        setBusy(false);
      }
    },
    [busy, messages, context, profile, platform, settings, hint],
  );

  // Questions sent from the console ("Explain this error").
  useEffect(() => {
    if (ask && ask.id !== seen.current) {
      seen.current = ask.id;
      send(ask.message, ask.mode);
    }
  }, [ask, send]);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, busy]);

  const quick: { label: string; message: string; mode: TutorMode }[] = [
    { label: hint > 1 ? `Hint ${hint} of 3` : "Give me a hint", message: "Give me a hint for the next step of this task.", mode: "hint" },
    { label: "Show full fix", message: "Show me the full fix for this task, with my code corrected.", mode: "full" },
    ...(errorLine ? [{ label: "Explain this error", message: `Explain this console message and how to fix it: ${errorLine}`, mode: "explain" as const }] : []),
  ];

  return (
    <div className="flex min-h-[320px] flex-1 flex-col gap-2.5">
      <div ref={listRef} aria-live="polite" className="flex max-h-[460px] min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto">
        {messages.length === 0 && !busy && (
          <p className="rounded-2xl rounded-bl bg-surface-secondary px-3 py-2.5 text-sm leading-normal">
            I can see your task, your code and the console. Ask me anything, or take a hint first: you learn more when you find the fix yourself.
          </p>
        )}
        {messages.map((m, i) => (
          <div
            key={i}
            className={
              m.role === "user"
                ? "max-w-[85%] self-end rounded-2xl rounded-br bg-accent px-3 py-2.5 text-sm leading-snug text-accent-foreground"
                : "max-w-[92%] self-start rounded-2xl rounded-bl bg-surface-secondary px-3 py-2.5 text-sm leading-normal"
            }
          >
            <p className="whitespace-pre-wrap">{m.content}</p>
            {m.role === "assistant" && (
              <div className="mt-1 flex items-center gap-2">
                {m.demo && <span className="flex-1 text-xs text-muted">{demoNote}</span>}
                <button
                  type="button"
                  onClick={() => speak(m.content, settings.language)}
                  aria-label="Read this answer aloud"
                  className="ml-auto grid size-8 place-items-center rounded-full text-muted hover:bg-default/60"
                >
                  <Volume2 className="size-4" aria-hidden />
                </button>
              </div>
            )}
          </div>
        ))}
        {busy && (
          <div className="flex items-center gap-2 self-start text-sm text-muted">
            <Spinner size="sm" /> Thinking…
          </div>
        )}
        {error && <p role="alert" className="rounded-2xl bg-danger-soft px-3 py-2.5 text-sm text-danger">{error}</p>}
      </div>

      <div className="flex flex-wrap gap-1.5">
        {quick.map((q) => (
          <button
            key={q.label}
            type="button"
            disabled={busy}
            onClick={() => send(q.message, q.mode, q.label)}
            className="min-h-9 rounded-full border border-separator px-3 text-[13px] font-medium hover:bg-default/60 disabled:opacity-50"
          >
            {q.label}
          </button>
        ))}
      </div>

      <form
        className="mt-auto flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          send(input);
        }}
      >
        <label htmlFor="lesson-ask" className="sr-only">Ask the tutor</label>
        <input
          id="lesson-ask"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          maxLength={2000}
          placeholder={placeholder}
          className="h-11 min-w-0 flex-1 rounded-xl bg-surface-secondary px-3.5 text-sm outline-none focus:ring-2 focus:ring-accent"
        />
        <button
          type="submit"
          aria-label="Send"
          disabled={busy || !input.trim()}
          className="grid size-11 shrink-0 place-items-center rounded-full bg-accent text-accent-foreground disabled:opacity-40"
        >
          <ArrowUp className="size-[18px]" aria-hidden />
        </button>
      </form>
    </div>
  );
}

function ModelsTab({ module, platform }: { module: number; platform: Platform }) {
  const guide = MODEL_GUIDES[module] ?? MODEL_GUIDES[2];
  return (
    <div className="flex flex-col gap-2.5">
      <h3 className="text-sm font-semibold">{guide.title}</h3>
      <p className="text-[13px] leading-normal text-muted">{guide.intro}</p>
      {guide.options.map((m) => (
        <div key={m.name} className="flex flex-col gap-2 rounded-2xl bg-background p-3.5">
          <div className="flex items-center justify-between gap-2">
            <strong className="text-sm">{m.name}</strong>
            <Chip size="sm" variant="soft" color={m.color}>
              <Chip.Label>{m.tag}</Chip.Label>
            </Chip>
          </div>
          <div className="grid grid-cols-3 gap-1.5 text-xs text-muted">
            <span>
              Speed
              <br />
              <strong className="text-[13px] text-foreground">{m.speed}</strong>
            </span>
            <span>
              Cost
              <br />
              <strong className="text-[13px] text-foreground">{m.cost}</strong>
            </span>
            <span>
              Data
              <br />
              <strong className="text-[13px] text-foreground">{m.data}</strong>
            </span>
          </div>
          <p className="text-xs leading-normal text-muted">{m.goodFor}</p>
        </div>
      ))}
      <p className="rounded-2xl bg-accent-soft p-3 text-[13px] leading-normal text-accent-soft-foreground">{guide.pick}</p>
      <p className="text-xs leading-normal text-muted">
        On-device on {PLATFORMS[platform].name}: {ON_DEVICE_TOOLS[platform]} Measure speed and cost on your own phone and with your own prompts; they vary a lot.
      </p>
    </div>
  );
}
