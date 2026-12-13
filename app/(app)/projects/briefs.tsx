"use client";

// "More project briefs": ready-made project ideas. Picking one creates a project with a spec
// for the AI agent and starter files, then opens the agent studio.

import { useRouter } from "next/navigation";
import { BookOpen, Camera, ChefHat, ChevronRight, Heart, Languages, Map, Mic, Wallet } from "lucide-react";
import { BRIEFS, projectFromBrief, useProjects, type BriefIcon } from "@/lib/projects";
import { useProfile } from "@/lib/use-profile";

const ICONS: Record<BriefIcon, typeof Camera> = { camera: Camera, book: BookOpen, mic: Mic, map: Map, heart: Heart, languages: Languages, wallet: Wallet, chef: ChefHat };

export function BriefList({ limit, exclude }: { limit?: number; exclude?: string }) {
  const router = useRouter();
  const { add } = useProjects();
  const [profile] = useProfile();
  const list = BRIEFS.filter((b) => b.name !== exclude).slice(0, limit ?? BRIEFS.length);

  function start(key: string) {
    const brief = BRIEFS.find((b) => b.key === key);
    if (!brief) return;
    const p = add(projectFromBrief(brief, profile?.platform ?? "flutter"));
    router.push(`/build?project=${encodeURIComponent(p.id)}`);
  }

  return (
    <ul className="flex flex-col gap-1">
      {list.map((b) => {
        const Icon = ICONS[b.icon];
        return (
          <li key={b.key}>
            <button
              type="button"
              onClick={() => start(b.key)}
              title={b.idea}
              className="group flex w-full items-center gap-3 rounded-2xl p-1.5 text-left hover:bg-surface-secondary"
            >
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent-soft-foreground">
                <Icon className="size-5" aria-hidden />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold">{b.name}</span>
                <span className="block text-[13px] text-muted">{b.learn} · {b.level}</span>
              </span>
              <ChevronRight className="size-4 shrink-0 text-muted opacity-0 transition group-hover:opacity-100" aria-hidden />
              <span className="sr-only">Start this project</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
