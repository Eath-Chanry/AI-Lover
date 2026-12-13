"use client";

// Safety net: if a page crashes, show a friendly message instead of a blank screen.
import Link from "next/link";
import { buttonVariants } from "@heroui/react";

export default function AppError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="flex flex-1 items-center justify-center p-8">
      <div role="alert" className="flex max-w-md flex-col items-center gap-4 rounded-3xl bg-surface p-8 text-center shadow-sm">
        <h1 className="text-2xl font-bold">Something went wrong</h1>
        <p className="text-muted">This page hit a problem. Your saved progress is safe. Try again, or go back home.</p>
        <div className="flex flex-wrap justify-center gap-2">
          <button type="button" onClick={reset} className={buttonVariants()}>Try again</button>
          <Link href="/dashboard" className={buttonVariants({ variant: "secondary" })}>Go home</Link>
        </div>
      </div>
    </main>
  );
}
