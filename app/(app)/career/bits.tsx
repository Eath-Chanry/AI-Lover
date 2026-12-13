"use client";

// Small pieces shared by the three career tabs.

import { useEffect, useRef, useState } from "react";
import { Check, Copy } from "lucide-react";
import { PLATFORMS, type Platform } from "@/lib/profile";

export function Pill({
  selected,
  onPress,
  children,
  label,
}: {
  selected: boolean;
  onPress: () => void;
  children: React.ReactNode;
  label?: string;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      aria-label={label}
      onClick={onPress}
      className={`h-10 rounded-full px-4 text-sm font-medium transition ${
        selected ? "bg-accent text-accent-foreground" : "bg-default hover:bg-default/70"
      }`}
    >
      {children}
    </button>
  );
}

export function PlatformPicker({
  value,
  onChange,
}: {
  value: Platform | null;
  onChange: (p: Platform) => void;
}) {
  return (
    <div role="group" aria-label="Your platform" className="flex flex-wrap items-center gap-2">
      <span className="text-sm text-muted">{value ? "Platform:" : "Pick your platform:"}</span>
      {(Object.keys(PLATFORMS) as Platform[]).map((p) => (
        <Pill key={p} selected={value === p} onPress={() => onChange(p)}>
          {PLATFORMS[p].name}
        </Pill>
      ))}
    </div>
  );
}

export function CopyButton({ text, label = "Copy" }: { text: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Older browsers: fall back to a hidden textarea.
      const ta = document.createElement("textarea");
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
    }
    setCopied(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), 1500);
  }

  return (
    <button
      type="button"
      onClick={copy}
      className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border border-separator px-3 text-sm hover:bg-default/60"
    >
      {copied ? <Check className="size-4 text-success" aria-hidden /> : <Copy className="size-4" aria-hidden />}
      <span aria-live="polite">{copied ? "Copied" : label}</span>
    </button>
  );
}

export function ErrorNote({ children }: { children: React.ReactNode }) {
  return <p role="alert" className="rounded-2xl bg-danger-soft px-4 py-3 text-sm text-danger">{children}</p>;
}

export function formatDate(iso: string) {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
}
