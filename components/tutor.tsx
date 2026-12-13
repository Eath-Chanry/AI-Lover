"use client";

// The AI tutor panel (design board 4). Any page can open it with useTutor().open(...),
// optionally with a first question and some context (the lesson or code on screen).
// Phones: a full-screen sheet. Desktop: a panel on the right.
//
// Features: Hint / Explain / Full code modes, step-by-step hints ("Hint 1 of 3"), a Quick check
// question after explanations, "Explain like I'm new", screenshot or error-log attachments,
// Save to notes (+ a Saved notes view), read aloud and voice input.

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { Chip, Spinner } from "@heroui/react";
import {
  ArrowUp,
  Check,
  ChevronLeft,
  CirclePlus,
  FileWarning,
  ImageIcon,
  KeyRound,
  Mic,
  NotebookPen,
  RotateCcw,
  Trash2,
  Volume2,
  X,
} from "lucide-react";
import { useT } from "@/lib/i18n";
import { useNotes } from "@/lib/notes";
import { PLATFORMS } from "@/lib/profile";
import { speak, stopSpeaking, useSettings, type ExplainLevel } from "@/lib/settings";
import { useProfile } from "@/lib/use-profile";
import { demoNote } from "./ui";

type Mode = "hint" | "explain" | "full";
type QuickCheck = { question: string; options: string[]; answer: number };
type Attached = { dataUrl: string; mediaType: string; name: string };
type Msg = {
  id: string;
  role: "user" | "assistant";
  /** What was sent to the AI (user) or the answer (assistant). */
  content: string;
  /** What the learner sees in their bubble, if different from content. */
  display?: string;
  image?: string;
  log?: string;
  demo?: boolean;
  quickCheck?: QuickCheck;
  picked?: number;
  hintIndex?: number;
  noteId?: string;
  /** For answers: the question it answered (for notes). */
  question?: string;
};
type OpenOptions = { question?: string; context?: string };
type TutorApi = { open: (opts?: OpenOptions) => void; close: () => void };

const TutorContext = createContext<TutorApi>({ open: () => {}, close: () => {} });

export function useTutor() {
  return useContext(TutorContext);
}

const IMAGE_TYPES = ["image/png", "image/jpeg", "image/gif", "image/webp"];
const MAX_IMAGE_BYTES = 3 * 1024 * 1024;
const MAX_LOG = 4000;
const MODES: { id: Mode; key: "tutor.hint" | "tutor.explain" | "tutor.full" }[] = [
  { id: "hint", key: "tutor.hint" },
  { id: "explain", key: "tutor.explain" },
  { id: "full", key: "tutor.full" },
];
const SUGGESTIONS = ["What should I learn next?", "Explain state in simple words", "Why does my chat screen freeze while the reply loads?"];
const CONTEXT_SUGGESTIONS = ["Explain the key idea of this simply", "Give me a hint for the code lab", "What mistakes do beginners make here?"];

let idCounter = 0;
const mid = () => `m${Date.now().toString(36)}${(idCounter++).toString(36)}`;

/** "Lesson 2.2: Streaming…" → "Lesson 2.2 · Streaming…" (first line of the context). */
export function contextLabel(ctx: string) {
  const first = ctx.split("\n")[0]?.trim() ?? "";
  const label = first.replace(/^([^:]{1,60}):\s+/, "$1 · ");
  return label.length > 80 ? `${label.slice(0, 79)}…` : label;
}

// --- Minimal Web Speech API types (not in TypeScript's DOM lib everywhere) ---
type Recognition = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onend: (() => void) | null;
  onerror: ((e: { error?: string }) => void) | null;
  start: () => void;
  stop: () => void;
};
type RecognitionCtor = new () => Recognition;
function getRecognition(): RecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

/** Renders an answer: ``` code blocks ``` in the dark code style, `inline code` and **bold**. */
function RichText({ text }: { text: string }) {
  const parts = text.split(/```[\w+-]*\n?([\s\S]*?)```/g);
  return (
    <>
      {parts.map((part, i) =>
        i % 2 === 1 ? (
          <pre
            key={i}
            className="overflow-x-auto rounded-[10px] bg-[var(--code-bg)] px-3 py-2.5 font-mono text-xs leading-relaxed text-[var(--code-fg)]"
          >
            {part.replace(/\n$/, "")}
          </pre>
        ) : part.trim() ? (
          <p key={i} className="whitespace-pre-wrap">
            {part
              .replace(/^\n+|\n+$/g, "")
              .split(/(`[^`\n]+`|\*\*[^*\n]+\*\*)/g)
              .map((s, j) =>
                s.startsWith("`") && s.endsWith("`") && s.length > 2 ? (
                  <code key={j} className="rounded bg-surface-secondary px-1 py-0.5 font-mono text-[0.85em]">
                    {s.slice(1, -1)}
                  </code>
                ) : s.startsWith("**") && s.endsWith("**") && s.length > 4 ? (
                  <strong key={j}>{s.slice(2, -2)}</strong>
                ) : (
                  s
                ),
              )}
          </p>
        ) : null,
      )}
    </>
  );
}

const iconBtn =
  "grid size-11 shrink-0 place-items-center rounded-full bg-surface-secondary text-foreground hover:bg-default disabled:opacity-40";
const chipBtn =
  "inline-flex min-h-11 items-center gap-1.5 rounded-full border border-separator bg-surface px-4 text-sm font-medium text-foreground hover:bg-surface-secondary disabled:opacity-60";

export function TutorProvider({ children }: { children: React.ReactNode }) {
  const t = useT();
  const [settings] = useSettings();
  const [profile] = useProfile();
  const { notes, add: addNote, remove: removeNote } = useNotes();

  const [isOpen, setIsOpen] = useState(false);
  const [view, setView] = useState<"chat" | "notes">("chat");
  const [messages, setMessages] = useState<Msg[]>([]);
  const [context, setContext] = useState("");
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [mode, setMode] = useState<Mode>("hint");
  const [aiStatus, setAiStatus] = useState<"unknown" | "cloud" | "demo">("unknown");
  const [menuOpen, setMenuOpen] = useState(false);
  const [image, setImage] = useState<Attached | null>(null);
  const [logOpen, setLogOpen] = useState(false);
  const [log, setLog] = useState("");
  const [listening, setListening] = useState(false);
  const [canListen, setCanListen] = useState(false);

  const dialogRef = useRef<HTMLElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const returnFocus = useRef<HTMLElement | null>(null);
  const recognition = useRef<Recognition | null>(null);
  const messagesRef = useRef<Msg[]>([]);
  messagesRef.current = messages;
  const contextRef = useRef("");
  contextRef.current = context;

  useEffect(() => setCanListen(Boolean(getRecognition())), []);

  const send = useCallback(
    async (opts: {
      text: string;
      display?: string;
      ctx: string;
      prior: Msg[];
      mode: Mode;
      hint?: number;
      explain?: ExplainLevel;
      image?: Attached | null;
      log?: string;
    }) => {
      const logText = opts.log?.trim().slice(0, MAX_LOG) ?? "";
      let q = opts.text.trim();
      if (!q && opts.image) q = "Here is a screenshot of my problem. What's wrong?";
      if (!q && logText) q = "Here is my error log. What's wrong?";
      if (!q) return;
      const content = logText ? `${q}\n\nError log:\n\`\`\`\n${logText}\n\`\`\`` : q;
      const userMsg: Msg = {
        id: mid(),
        role: "user",
        content: opts.image ? `${content}\n(I attached a screenshot.)` : content,
        display: opts.display ?? q,
        image: opts.image?.dataUrl,
        log: logText || undefined,
      };
      const next = [...opts.prior, userMsg];
      setMessages(next);
      setInput("");
      setImage(null);
      setLog("");
      setLogOpen(false);
      setBusy(true);
      setError("");
      stopSpeaking();
      try {
        const res = await fetch("/api/tutor", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            message: content,
            history: opts.prior.map(({ role, content: c }) => ({ role, content: c })),
            context: opts.ctx,
            level: profile?.aiLevel,
            platform: profile ? `${PLATFORMS[profile.platform].name} (${PLATFORMS[profile.platform].lang})` : undefined,
            explain: opts.explain ?? settings.explain,
            language: settings.language,
            mode: opts.mode,
            hint: opts.mode === "hint" ? (opts.hint ?? 1) : undefined,
            image: opts.image ? { mediaType: opts.image.mediaType, data: opts.image.dataUrl } : undefined,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          setError(data.error ?? "Something went wrong.");
          return;
        }
        setAiStatus(data.demo ? "demo" : "cloud");
        const answer: Msg = {
          id: mid(),
          role: "assistant",
          content: String(data.reply ?? ""),
          demo: Boolean(data.demo),
          quickCheck: data.quickCheck,
          hintIndex: typeof data.hintIndex === "number" ? data.hintIndex : undefined,
          // Follow-ups ("Next hint"…) keep the learner's original question for notes.
          question: opts.display ? ([...opts.prior].reverse().find((m) => m.role === "assistant")?.question ?? userMsg.display) : userMsg.display,
        };
        setMessages([...next, answer]);
        if (settings.readAloud) speak(answer.content, settings.language);
      } catch {
        setError("Couldn't reach the tutor. Check your connection.");
      } finally {
        setBusy(false);
      }
    },
    [profile, settings.explain, settings.language, settings.readAloud],
  );

  const open = useCallback(
    (opts?: OpenOptions) => {
      if (!isOpen && typeof document !== "undefined") returnFocus.current = document.activeElement as HTMLElement | null;
      setIsOpen(true);
      setView("chat");
      if (opts?.context !== undefined) setContext(opts.context);
      if (opts?.question) {
        // A new question with new context starts a fresh chat.
        const prior = opts.context !== undefined ? [] : messagesRef.current;
        send({ text: opts.question, ctx: opts.context ?? contextRef.current, prior, mode });
        setTimeout(() => dialogRef.current?.focus(), 50);
      } else {
        setTimeout(() => inputRef.current?.focus(), 50);
      }
    },
    [isOpen, mode, send],
  );

  const close = useCallback(() => {
    setIsOpen(false);
    setMenuOpen(false);
    stopSpeaking();
    recognition.current?.stop();
    setTimeout(() => returnFocus.current?.focus?.(), 0);
  }, []);

  // Where the AI runs: ask the server once (it knows whether an API key is set).
  useEffect(() => {
    if (!isOpen || aiStatus !== "unknown") return;
    fetch("/api/tutor")
      .then((r) => r.json())
      .then((d) => setAiStatus(d.demo ? "demo" : "cloud"))
      .catch(() => {});
  }, [isOpen, aiStatus]);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, busy]);

  // Escape closes; Tab stays inside the panel (focus trap).
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (menuOpen) setMenuOpen(false);
        else close();
        return;
      }
      if (e.key !== "Tab" || !dialogRef.current) return;
      const items = Array.from(
        dialogRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), input:not([disabled]):not([type="file"]), textarea:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((el) => el.offsetParent !== null);
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      if (e.shiftKey && (active === first || active === dialogRef.current)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && active === last) {
        e.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen, menuOpen, close]);

  function pickImage(file: File | undefined) {
    if (!file) return;
    if (!IMAGE_TYPES.includes(file.type)) {
      setError("Please choose a PNG, JPEG, GIF or WebP image.");
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setError("That image is bigger than 3 MB. Try a smaller screenshot.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setError("");
      setImage({ dataUrl: String(reader.result), mediaType: file.type, name: file.name });
    };
    reader.onerror = () => setError("Couldn't read that image. Try another one.");
    reader.readAsDataURL(file);
  }

  function toggleVoice() {
    if (listening) {
      recognition.current?.stop();
      return;
    }
    const Ctor = getRecognition();
    if (!Ctor) return;
    const r = new Ctor();
    r.lang = settings.language === "km" ? "km-KH" : "en-US";
    r.interimResults = false;
    r.continuous = false;
    r.onresult = (e) => {
      const said = Array.from(e.results)
        .map((res) => res[0]?.transcript ?? "")
        .join(" ")
        .trim();
      if (said) setInput((prev) => (prev ? `${prev} ${said}` : said));
    };
    r.onerror = (e) => {
      if (e.error === "not-allowed" || e.error === "service-not-allowed") setError("Microphone access is blocked. Allow it in your browser to speak your question.");
    };
    r.onend = () => {
      setListening(false);
      inputRef.current?.focus();
    };
    recognition.current = r;
    try {
      r.start();
      setListening(true);
    } catch {
      setListening(false);
    }
  }

  function submit() {
    if (busy) return;
    if (!input.trim() && !image && !log.trim()) return;
    send({ text: input, ctx: context, prior: messages, mode, hint: 1, image, log: logOpen ? log : "" });
  }

  function pickAnswer(id: string, index: number) {
    setMessages((ms) => ms.map((m) => (m.id === id && m.picked === undefined ? { ...m, picked: index } : m)));
  }

  function saveNote(m: Msg) {
    if (m.noteId) return;
    const noteId = addNote({ text: m.content, question: m.question, where: context ? contextLabel(context) : undefined });
    setMessages((ms) => ms.map((x) => (x.id === m.id ? { ...x, noteId } : x)));
  }

  const lastAnswer = [...messages].reverse().find((m) => m.role === "assistant");
  const lastIsAnswer = messages[messages.length - 1]?.role === "assistant";
  const savedIds = new Set(notes.map((n) => n.id));

  return (
    <TutorContext.Provider value={{ open, close }}>
      {children}
      {isOpen && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div aria-hidden onClick={close} className="absolute inset-0 hidden bg-black/25 md:block" />
          <aside
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="tutor-title"
            tabIndex={-1}
            className="relative flex h-dvh w-full flex-col bg-background text-foreground outline-none md:max-w-md md:shadow-2xl"
          >
            {/* Header */}
            <header className="flex flex-col gap-3 border-b border-separator bg-surface px-4 pb-3 pt-[max(env(safe-area-inset-top),12px)]">
              <div className="flex items-center gap-2.5">
                <button type="button" aria-label={t("tutor.close")} onClick={close} className={iconBtn}>
                  <ChevronLeft className="size-5 md:hidden" aria-hidden />
                  <X className="hidden size-5 md:block" aria-hidden />
                </button>
                <div className="min-w-0 flex-1">
                  <h2 id="tutor-title" className="text-base font-bold">
                    {view === "notes" ? t("tutor.notes") : t("tutor.title")}
                  </h2>
                  <p className="text-xs text-muted">{t("tutor.subtitle")}</p>
                </div>
                {aiStatus !== "unknown" && (
                  <Chip
                    size="sm"
                    variant="soft"
                    color={aiStatus === "cloud" ? "success" : "warning"}
                    title={aiStatus === "cloud" ? "Answers come from Claude in the cloud" : "No API key set: answers are built-in demo replies"}
                  >
                    {aiStatus === "cloud" ? t("tutor.cloud") : t("tutor.demo")}
                  </Chip>
                )}
                <button
                  type="button"
                  aria-label={t("tutor.notes")}
                  aria-pressed={view === "notes"}
                  title={t("tutor.notes")}
                  onClick={() => setView((v) => (v === "notes" ? "chat" : "notes"))}
                  className={`grid size-11 shrink-0 place-items-center rounded-full ${view === "notes" ? "bg-accent-soft text-accent-soft-foreground" : "hover:bg-surface-secondary"}`}
                >
                  <NotebookPen className="size-5" aria-hidden />
                </button>
                <button
                  type="button"
                  aria-label={t("tutor.newChat")}
                  title={t("tutor.newChat")}
                  onClick={() => {
                    setMessages([]);
                    setContext("");
                    setError("");
                    setView("chat");
                    stopSpeaking();
                  }}
                  className="grid size-11 shrink-0 place-items-center rounded-full hover:bg-surface-secondary"
                >
                  <RotateCcw className="size-[18px]" aria-hidden />
                </button>
              </div>
              {view === "chat" && (
                <div role="group" aria-label={t("tutor.mode")} className="grid grid-cols-3 gap-1 rounded-full bg-surface-secondary p-1">
                  {MODES.map(({ id, key }) => (
                    <button
                      key={id}
                      type="button"
                      aria-pressed={mode === id}
                      onClick={() => setMode(id)}
                      className={`h-9 rounded-full text-[13px] ${
                        mode === id ? "bg-surface font-semibold text-foreground shadow-[var(--shadow-sm)]" : "text-muted hover:text-foreground"
                      }`}
                    >
                      {t(key)}
                    </button>
                  ))}
                </div>
              )}
            </header>

            {view === "notes" ? (
              <div className="flex flex-1 flex-col gap-3 overflow-y-auto p-4">
                {notes.length === 0 ? (
                  <div className="flex flex-col items-center gap-2 rounded-3xl border border-dashed border-separator px-6 py-10 text-center">
                    <NotebookPen className="size-6 text-accent" aria-hidden />
                    <p className="font-semibold">No saved notes yet</p>
                    <p className="text-sm text-muted">Tap “{t("tutor.saveNote")}” under any answer to keep it here.</p>
                  </div>
                ) : (
                  notes.map((n) => (
                    <article key={n.id} className="flex flex-col gap-2 rounded-[18px] bg-surface p-3.5 text-[15px] leading-relaxed shadow-[var(--shadow-xs)]">
                      <div className="text-xs text-muted">
                        {new Date(n.createdAt).toLocaleDateString()}
                        {n.where ? ` · ${n.where}` : ""}
                      </div>
                      {n.question && <p className="text-sm font-semibold">{n.question}</p>}
                      <RichText text={n.text} />
                      <div className="flex gap-1">
                        <button type="button" onClick={() => speak(n.text, settings.language)} className="inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 text-sm text-muted hover:bg-surface-secondary hover:text-foreground">
                          <Volume2 className="size-4" aria-hidden /> {t("tutor.readAloud")}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (window.confirm("Delete this note?")) removeNote(n.id);
                          }}
                          className="inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 text-sm text-danger hover:bg-danger-soft"
                        >
                          <Trash2 className="size-4" aria-hidden /> Delete
                        </button>
                      </div>
                    </article>
                  ))
                )}
              </div>
            ) : (
              <div ref={listRef} className="flex flex-1 flex-col gap-3 overflow-y-auto p-4">
                <p className="self-center text-center text-xs text-muted">
                  {context ? contextLabel(context) : "General help · open the tutor from a lesson to share it"}
                </p>

                {messages.length === 0 && !busy && (
                  <div className="flex flex-col gap-2 text-sm">
                    <p className="text-muted">Ask anything about your lessons, your code or your app idea. You can attach a screenshot or an error log with +.</p>
                    {(context ? CONTEXT_SUGGESTIONS : SUGGESTIONS).map((q) => (
                      <button
                        key={q}
                        type="button"
                        onClick={() => send({ text: q, ctx: context, prior: [], mode })}
                        className="min-h-11 rounded-xl bg-surface px-3.5 py-2.5 text-left shadow-[var(--shadow-xs)] hover:bg-surface-secondary"
                      >
                        {q}
                      </button>
                    ))}
                  </div>
                )}

                <div aria-live="polite" className="flex flex-col gap-3">
                  {messages.map((m) =>
                    m.role === "user" ? (
                      <div key={m.id} className="flex max-w-[80%] flex-col items-end gap-1.5 self-end">
                        {m.image && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={m.image} alt="Your screenshot" className="max-h-40 w-[180px] rounded-[14px] bg-surface-tertiary object-cover" />
                        )}
                        {m.log && (
                          <div className="w-[220px] max-w-full rounded-[14px] bg-surface-tertiary px-3 py-2">
                            <span className="text-xs font-semibold text-muted">Error log</span>
                            <pre className="mt-1 line-clamp-4 whitespace-pre-wrap break-all font-mono text-[11px] leading-snug text-muted">{m.log}</pre>
                          </div>
                        )}
                        <p className="whitespace-pre-wrap rounded-[18px_18px_4px_18px] bg-accent px-3.5 py-2.5 text-[15px] leading-snug text-accent-foreground">
                          {m.display ?? m.content}
                        </p>
                      </div>
                    ) : (
                      <div key={m.id} className="flex max-w-[88%] flex-col gap-2 self-start">
                        <div className="flex flex-col gap-2.5 rounded-[18px_18px_18px_4px] bg-surface px-3.5 py-3 text-[15px] leading-normal shadow-[var(--shadow-xs)]">
                          <RichText text={m.content} />
                          <div className="-mb-1.5 -ml-2 flex flex-wrap items-center gap-1">
                            <button
                              type="button"
                              onClick={() => speak(m.content, settings.language)}
                              aria-label={t("tutor.readAloud")}
                              title={t("tutor.readAloud")}
                              className="grid size-9 place-items-center rounded-full text-muted hover:bg-surface-secondary hover:text-foreground"
                            >
                              <Volume2 className="size-4" aria-hidden />
                            </button>
                            {m.demo && <span className="text-xs text-muted">{demoNote}</span>}
                          </div>
                        </div>
                        {m.quickCheck && (
                          <div className="flex flex-col gap-2 rounded-[18px] bg-surface p-3.5 shadow-[var(--shadow-xs)]" role="group" aria-label={t("tutor.quickCheck")}>
                            <span className="text-[13px] font-semibold text-accent-soft-foreground">{t("tutor.quickCheck")}</span>
                            <p className="text-sm">{m.quickCheck.question}</p>
                            {m.quickCheck.options.map((o, i) => {
                              const picked = m.picked !== undefined;
                              const right = i === m.quickCheck!.answer;
                              const chosen = m.picked === i;
                              const cls = !picked
                                ? "bg-surface-secondary hover:bg-default"
                                : right
                                  ? "bg-success-soft font-semibold text-success-soft-foreground"
                                  : chosen
                                    ? "bg-danger-soft text-danger-soft-foreground"
                                    : "bg-surface-secondary opacity-70";
                              return (
                                <button
                                  key={i}
                                  type="button"
                                  disabled={picked}
                                  aria-pressed={chosen}
                                  onClick={() => pickAnswer(m.id, i)}
                                  className={`flex min-h-11 items-center gap-2 rounded-xl px-3 py-2 text-left text-sm ${cls}`}
                                >
                                  <span className="flex-1">
                                    {String.fromCharCode(65 + i)} · {o}
                                  </span>
                                  {picked && right && <Check className="size-4" aria-hidden />}
                                </button>
                              );
                            })}
                            {m.picked !== undefined && (
                              <p className="text-sm font-medium" role="status">
                                {m.picked === m.quickCheck.answer ? "Correct — nice work!" : `Not quite. The answer is ${String.fromCharCode(65 + m.quickCheck.answer)}.`}
                              </p>
                            )}
                          </div>
                        )}
                      </div>
                    ),
                  )}
                </div>

                {lastIsAnswer && lastAnswer && !busy && (
                  <div className="flex flex-wrap gap-2">
                    {lastAnswer.hintIndex !== undefined && lastAnswer.hintIndex < 3 && (
                      <button
                        type="button"
                        className={chipBtn}
                        onClick={() =>
                          send({ text: "Next hint, please.", display: t("tutor.nextHint"), ctx: context, prior: messages, mode: "hint", hint: lastAnswer.hintIndex! + 1 })
                        }
                      >
                        {t("tutor.nextHint")}
                      </button>
                    )}
                    {lastAnswer.hintIndex !== undefined && (
                      <button
                        type="button"
                        className={chipBtn}
                        onClick={() => send({ text: "Show me the full code, please.", display: t("tutor.showFull"), ctx: context, prior: messages, mode: "full" })}
                      >
                        {t("tutor.showFull")}
                      </button>
                    )}
                    <button
                      type="button"
                      className={chipBtn}
                      onClick={() =>
                        send({
                          text: "Please explain that again like I'm new to coding.",
                          display: t("tutor.simpler"),
                          ctx: context,
                          prior: messages,
                          mode: "explain",
                          explain: "simple",
                        })
                      }
                    >
                      {t("tutor.simpler")}
                    </button>
                    <button type="button" className={chipBtn} disabled={Boolean(lastAnswer.noteId && savedIds.has(lastAnswer.noteId))} onClick={() => saveNote(lastAnswer)}>
                      {lastAnswer.noteId && savedIds.has(lastAnswer.noteId) ? (
                        <>
                          <Check className="size-4" aria-hidden /> {t("tutor.savedNote")}
                        </>
                      ) : (
                        t("tutor.saveNote")
                      )}
                    </button>
                  </div>
                )}

                {busy && (
                  <div className="flex items-center gap-2 self-start text-sm text-muted" role="status">
                    <Spinner size="sm" /> {t("tutor.thinking")}
                  </div>
                )}
                {error && (
                  <p role="alert" className="rounded-2xl bg-danger-soft px-4 py-3 text-sm text-danger-soft-foreground">
                    {error}
                  </p>
                )}
              </div>
            )}

            {/* Composer */}
            {view === "chat" && (
              <form
                className="relative flex flex-col gap-2 border-t border-separator bg-surface px-3 pb-[max(env(safe-area-inset-bottom),12px)] pt-2.5"
                onSubmit={(e) => {
                  e.preventDefault();
                  submit();
                }}
              >
                {(image || logOpen) && (
                  <div className="flex flex-col gap-2">
                    {image && (
                      <div className="flex items-center gap-2.5 rounded-2xl bg-surface-secondary p-2">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={image.dataUrl} alt="" className="size-12 rounded-lg object-cover" />
                        <span className="min-w-0 flex-1 truncate text-sm">{image.name}</span>
                        <button type="button" aria-label="Remove screenshot" onClick={() => setImage(null)} className="grid size-11 place-items-center rounded-full hover:bg-default">
                          <X className="size-4" aria-hidden />
                        </button>
                      </div>
                    )}
                    {logOpen && (
                      <div className="flex flex-col gap-1">
                        <div className="flex items-center justify-between">
                          <label htmlFor="tutor-log" className="text-xs font-semibold text-muted">
                            Error log (paste it here)
                          </label>
                          <button
                            type="button"
                            onClick={() => {
                              setLogOpen(false);
                              setLog("");
                            }}
                            className="min-h-9 px-2 text-xs font-medium text-muted hover:text-foreground"
                          >
                            Remove
                          </button>
                        </div>
                        <textarea
                          id="tutor-log"
                          rows={3}
                          maxLength={MAX_LOG}
                          value={log}
                          onChange={(e) => setLog(e.target.value)}
                          placeholder="e.g. Exception: setState() called after dispose()…"
                          className="max-h-40 rounded-2xl bg-surface-secondary px-3.5 py-2.5 font-mono text-xs outline-none focus:ring-2 focus:ring-accent"
                        />
                      </div>
                    )}
                  </div>
                )}

                {menuOpen && (
                  <div role="menu" aria-label={t("tutor.attach")} className="absolute bottom-full left-3 mb-2 flex w-60 flex-col rounded-2xl bg-surface p-1.5 shadow-[var(--shadow-md)] ring-1 ring-separator">
                    <button
                      type="button"
                      role="menuitem"
                      autoFocus
                      onClick={() => {
                        setMenuOpen(false);
                        fileRef.current?.click();
                      }}
                      className="flex min-h-11 items-center gap-2.5 rounded-xl px-3 text-left text-sm hover:bg-surface-secondary"
                    >
                      <ImageIcon className="size-4" aria-hidden /> Screenshot (image, max 3 MB)
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMenuOpen(false);
                        setLogOpen(true);
                        setTimeout(() => document.getElementById("tutor-log")?.focus(), 30);
                      }}
                      className="flex min-h-11 items-center gap-2.5 rounded-xl px-3 text-left text-sm hover:bg-surface-secondary"
                    >
                      <FileWarning className="size-4" aria-hidden /> Paste an error log
                    </button>
                  </div>
                )}
                <input
                  ref={fileRef}
                  type="file"
                  accept={IMAGE_TYPES.join(",")}
                  className="hidden"
                  tabIndex={-1}
                  aria-hidden
                  onChange={(e) => {
                    pickImage(e.target.files?.[0]);
                    e.target.value = "";
                  }}
                />

                <div className="flex items-end gap-2">
                  <button
                    type="button"
                    aria-label={t("tutor.attach")}
                    aria-haspopup="menu"
                    aria-expanded={menuOpen}
                    title={t("tutor.attach")}
                    onClick={() => setMenuOpen((o) => !o)}
                    className={iconBtn}
                  >
                    <CirclePlus className="size-5" aria-hidden />
                  </button>
                  <label htmlFor="tutor-input" className="sr-only">
                    {t("tutor.message")}
                  </label>
                  <textarea
                    id="tutor-input"
                    ref={inputRef}
                    rows={1}
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.shiftKey) {
                        e.preventDefault();
                        submit();
                      }
                    }}
                    placeholder={listening ? "Listening…" : t("tutor.placeholder")}
                    className="max-h-32 min-h-11 min-w-0 flex-1 resize-none rounded-3xl bg-surface-secondary px-4 py-[11px] text-[15px] leading-snug outline-none focus:ring-2 focus:ring-accent"
                  />
                  {canListen && (
                    <button
                      type="button"
                      aria-label={t("tutor.voice")}
                      aria-pressed={listening}
                      title={t("tutor.voice")}
                      onClick={toggleVoice}
                      className={listening ? "grid size-11 shrink-0 place-items-center rounded-full bg-danger text-danger-foreground" : iconBtn}
                    >
                      <Mic className="size-5" aria-hidden />
                    </button>
                  )}
                  <button
                    type="submit"
                    aria-label={t("tutor.send")}
                    disabled={busy || (!input.trim() && !image && !log.trim())}
                    className="grid size-11 shrink-0 place-items-center rounded-full bg-accent text-accent-foreground disabled:opacity-40"
                  >
                    <ArrowUp className="size-5" aria-hidden />
                  </button>
                </div>
                {aiStatus === "cloud" && image && (
                  <p className="flex items-center gap-1.5 text-xs text-muted">
                    <KeyRound className="size-3.5" aria-hidden /> Your screenshot is sent to Claude to answer this question.
                  </p>
                )}
              </form>
            )}
          </aside>
        </div>
      )}
    </TutorContext.Provider>
  );
}
