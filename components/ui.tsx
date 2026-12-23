// Small shared building blocks so every page looks the same.

import Link from "next/link";
import { buttonVariants } from "@heroui/react";
import { SampleButton } from "./sample-button";

export function Page({ children, wide = false }: { children: React.ReactNode; wide?: boolean }) {
  return (
    <main className={`flex min-w-0 flex-1 flex-col gap-6 px-5 py-6 md:px-8 ${wide ? "" : "max-w-6xl"}`}>
      {children}
    </main>
  );
}

export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end gap-4">
      <div className="min-w-[240px] flex-1">
        <h1 className="text-3xl font-bold tracking-tight">{title}</h1>
        {subtitle && <p className="mt-1 text-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Panel({
  title,
  action,
  children,
  className = "",
}: {
  title?: React.ReactNode;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={`flex flex-col gap-3.5 rounded-3xl bg-surface p-5 shadow-sm ${className}`}>
      {(title || action) && (
        <div className="flex items-center justify-between gap-3">
          {title && <h2 className="font-semibold">{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  body,
  action,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  body: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-3xl border border-dashed border-separator px-6 py-10 text-center">
      <span className="grid size-12 place-items-center rounded-2xl bg-accent-soft text-accent">
        <Icon className="size-6" />
      </span>
      <h3 className="font-semibold">{title}</h3>
      <p className="max-w-sm text-sm text-muted">{body}</p>
      {action}
    </div>
  );
}

/** Shown on pages that need the learner's plan before they make sense. */
export function NeedsProfile() {
  return (
    <main className="flex flex-1 items-center justify-center p-8">
      <div className="flex max-w-md flex-col items-center gap-4 rounded-3xl bg-surface p-8 text-center shadow-sm">
        <h1 className="text-2xl font-bold">Let&apos;s make your plan first</h1>
        <p className="text-muted">Answer 3 quick questions and we&apos;ll build a learning plan just for you.</p>
        <Link href="/onboarding" className={buttonVariants({ size: "lg" })}>Start now</Link>
        <SampleButton className="min-h-9 text-sm font-semibold text-accent hover:underline">
          Just looking? Open it with a sample learner
        </SampleButton>
      </div>
    </main>
  );
}

export const fieldClass =
  "w-full rounded-xl border border-separator bg-background px-3.5 py-2.5 text-[15px] outline-none focus:border-accent focus:ring-2 focus:ring-accent/30";

export const demoNote = "Demo answer · add ANTHROPIC_API_KEY to .env.local for real AI";
