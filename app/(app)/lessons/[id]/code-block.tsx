"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { PLATFORMS, type Platform } from "@/lib/profile";

const ORDER: Platform[] = ["ios", "android", "flutter", "rn"];

/** Small segmented control to pick which platform's code to show. */
export function PlatformSwitch({ value, onChange, dark = false }: { value: Platform; onChange: (p: Platform) => void; dark?: boolean }) {
  return (
    <div role="group" aria-label="Show code for" className={`flex flex-wrap gap-1 rounded-full p-1 ${dark ? "bg-[#27272A]" : "bg-default"}`}>
      {ORDER.map((p) => (
        <button
          key={p}
          type="button"
          aria-pressed={value === p}
          onClick={() => onChange(p)}
          className={`h-8 rounded-full px-3 text-sm font-medium ${
            dark
              ? value === p
                ? "bg-[var(--code-fg)] text-[var(--code-bg)]"
                : "text-[#A1A1AA] hover:text-[var(--code-fg)]"
              : value === p
                ? "bg-surface text-foreground shadow-sm"
                : "text-muted hover:text-foreground"
          }`}
        >
          {PLATFORMS[p].lang}
        </button>
      ))}
    </div>
  );
}

export function CopyButton({ text, label = "Copy code" }: { text: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        } catch {
          /* clipboard blocked: nothing to do */
        }
      }}
      className="flex h-8 items-center gap-1.5 rounded-full px-3 text-sm text-muted hover:bg-default/60 hover:text-foreground"
    >
      {copied ? <Check className="size-4 text-success" aria-hidden /> : <Copy className="size-4" aria-hidden />}
      <span aria-live="polite">{copied ? "Copied" : label}</span>
    </button>
  );
}

/** Read-only code example. */
export function CodeBlock({ code, label }: { code: string; label: string }) {
  return (
    <pre
      aria-label={label}
      tabIndex={0}
      className="max-h-[520px] overflow-auto rounded-2xl bg-background p-4 font-mono text-[13px] leading-relaxed"
    >
      <code>{code}</code>
    </pre>
  );
}
