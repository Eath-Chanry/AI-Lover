"use client";

// Small pieces shared by Build with AI, Test AI features and My projects.

import { useEffect, useRef, useState } from "react";
import { Check, Copy } from "lucide-react";
import { PLATFORMS, type Platform } from "@/lib/profile";

const PLATFORM_IDS = Object.keys(PLATFORMS) as Platform[];

async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Older browsers / no permission: fall back to a hidden textarea.
    try {
      const el = document.createElement("textarea");
      el.value = text;
      el.style.position = "fixed";
      el.style.opacity = "0";
      document.body.appendChild(el);
      el.select();
      const ok = document.execCommand("copy");
      el.remove();
      return ok;
    } catch {
      return false;
    }
  }
}

export function CopyButton({ text, label = "Copy prompt", className = "" }: { text: string; label?: string; className?: string }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  return (
    <button
      type="button"
      onClick={async () => {
        setState((await copyText(text)) ? "copied" : "failed");
        clearTimeout(timer.current);
        timer.current = setTimeout(() => setState("idle"), 2000);
      }}
      className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border border-separator px-3.5 text-sm font-medium hover:bg-default/60 ${className}`}
    >
      {state === "copied" ? <Check className="size-4 text-success" aria-hidden /> : <Copy className="size-4" aria-hidden />}
      <span aria-live="polite">{state === "copied" ? "Copied!" : state === "failed" ? "Couldn't copy" : label}</span>
    </button>
  );
}

/** Four big buttons to choose iOS / Android / Flutter / React Native. */
export function PlatformPicker({
  value,
  onChange,
  label = "Platform",
}: {
  value: Platform | null;
  onChange: (p: Platform) => void;
  label?: string;
}) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 text-sm font-medium">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {PLATFORM_IDS.map((p) => (
          <button
            key={p}
            type="button"
            aria-pressed={value === p}
            onClick={() => onChange(p)}
            className={`flex min-w-[120px] flex-1 flex-col items-start rounded-2xl border px-3.5 py-2.5 text-left transition ${
              value === p ? "border-accent bg-accent-soft ring-1 ring-accent" : "border-separator hover:bg-default/40"
            }`}
          >
            <span className="font-mono text-xs text-muted">{PLATFORMS[p].lang}</span>
            <span className="font-semibold">{PLATFORMS[p].name}</span>
          </button>
        ))}
      </div>
    </fieldset>
  );
}

/** A compact native select for platforms (used inside dense forms). */
export function PlatformSelect({
  id,
  value,
  onChange,
  className,
}: {
  id: string;
  value: Platform;
  onChange: (p: Platform) => void;
  className: string;
}) {
  return (
    <select id={id} value={value} onChange={(e) => onChange(e.target.value as Platform)} className={className}>
      {PLATFORM_IDS.map((p) => (
        <option key={p} value={p}>
          {PLATFORMS[p].name} ({PLATFORMS[p].lang})
        </option>
      ))}
    </select>
  );
}

export function ErrorBox({ children }: { children: React.ReactNode }) {
  return <p role="alert" className="rounded-2xl bg-danger-soft px-4 py-3 text-sm text-danger">{children}</p>;
}

export function DemoBadge({ children }: { children: React.ReactNode }) {
  return <p className="rounded-xl bg-warning-soft px-3 py-2 text-xs text-warning-soft-foreground">{children}</p>;
}

/** POSTs JSON and returns { ok, data } or { ok: false, error } with a friendly message. */
export async function postJson<T = Record<string, unknown>>(url: string, body: unknown): Promise<{ ok: true; data: T } | { ok: false; error: string }> {
  try {
    const res = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return { ok: false, error: (data as { error?: string }).error ?? "Something went wrong. Please try again." };
    return { ok: true, data: data as T };
  } catch {
    return { ok: false, error: "Couldn't reach the server. Check your connection." };
  }
}

type SpeechRec = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  start: () => void;
  stop: () => void;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
};

/** Speech-to-text with the browser's Web Speech API, when it is available. */
export function useDictation(onText: (text: string) => void, language: "en" | "km" = "en") {
  const [listening, setListening] = useState(false);
  const [supported, setSupported] = useState(false);
  const rec = useRef<SpeechRec | null>(null);
  const cb = useRef(onText);
  useEffect(() => {
    cb.current = onText;
  });
  useEffect(() => {
    const w = window as unknown as { SpeechRecognition?: new () => SpeechRec; webkitSpeechRecognition?: new () => SpeechRec };
    setSupported(Boolean(w.SpeechRecognition ?? w.webkitSpeechRecognition));
    return () => rec.current?.stop();
  }, []);

  function start() {
    const w = window as unknown as { SpeechRecognition?: new () => SpeechRec; webkitSpeechRecognition?: new () => SpeechRec };
    const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (!Ctor) return;
    const r = new Ctor();
    r.lang = language === "km" ? "km-KH" : "en-US";
    r.interimResults = false;
    r.continuous = false;
    r.onresult = (e) => {
      const text = Array.from(e.results).map((x) => x[0]?.transcript ?? "").join(" ").trim();
      if (text) cb.current(text);
    };
    r.onend = () => setListening(false);
    r.onerror = () => setListening(false);
    rec.current = r;
    setListening(true);
    r.start();
  }

  function stop() {
    rec.current?.stop();
    setListening(false);
  }

  return { supported, listening, start, stop, toggle: () => (listening ? stop() : start()) };
}

/** "just now", "5 min ago", "3 h ago", "2 days ago". */
export function ago(iso: string | undefined, now = Date.now()) {
  if (!iso) return "";
  const s = Math.max(0, Math.round((now - new Date(iso).getTime()) / 1000));
  if (!Number.isFinite(s)) return "";
  if (s < 45) return "just now";
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.round(h / 24);
  return `${d} day${d === 1 ? "" : "s"} ago`;
}

/** The small uppercase labels used on the design boards ("GOAL", "DONE WHEN"…). */
export const lbl = "text-xs font-semibold uppercase tracking-[0.04em] text-muted";
export const card = "flex min-w-0 flex-col gap-3.5 rounded-3xl bg-surface p-5 shadow-[var(--shadow-xs)]";
