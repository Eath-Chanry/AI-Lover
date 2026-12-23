"use client";

// Lessons work without a plan. Visitors can pick a language here, and make a plan when they are ready.

import Link from "next/link";
import { useGuestPlatform } from "@/lib/use-profile";
import { PlatformSwitch } from "./[id]/code-block";

export function GuestNote() {
  const [platform, setPlatform] = useGuestPlatform();
  return (
    <section className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl bg-surface px-4 py-3 shadow-[var(--shadow-xs)]">
      <p className="min-w-0 flex-[1_1_240px] text-sm">
        <strong>Every lesson is open.</strong> Pick a language and start. No account needed.
      </p>
      <PlatformSwitch value={platform} onChange={setPlatform} />
      <Link href="/onboarding" className="flex min-h-9 items-center text-sm font-semibold text-accent hover:underline">
        Make my own plan
      </Link>
    </section>
  );
}
