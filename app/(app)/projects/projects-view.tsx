"use client";

// My projects: the learner's app projects (styled like design board 8) plus project briefs.

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { buttonVariants, Chip, ProgressBar, Spinner } from "@heroui/react";
import { FileCode, FolderCode, Plus, Sparkles } from "lucide-react";
import { EmptyState } from "@/components/ui";
import { PLATFORMS } from "@/lib/profile";
import { blankProject, doneCriteria, STATUSES, useProjects, type ProjectStatus } from "@/lib/projects";
import { useProfile } from "@/lib/use-profile";
import { card } from "../build/shared";
import { BriefList } from "./briefs";
import { StatusChip } from "./status-chip";

type Filter = "all" | ProjectStatus;

export function ProjectsView() {
  const router = useRouter();
  const { projects, loaded, add } = useProjects();
  const [profile] = useProfile();
  const [filter, setFilter] = useState<Filter>("all");

  function newProject() {
    const p = add(blankProject(profile?.platform ?? "flutter"));
    router.push(`/projects/${p.id}`);
  }

  const sorted = [...projects].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const shown = filter === "all" ? sorted : sorted.filter((p) => p.status === filter);
  const count = (f: Filter) => (f === "all" ? projects.length : projects.filter((p) => p.status === f).length);

  return (
    <main className="flex min-w-0 flex-1 flex-col gap-6 px-5 pb-10 pt-6 md:px-8">
      <div className="flex flex-wrap items-end gap-4">
        <div className="flex min-w-0 flex-[1_1_360px] flex-col gap-1.5">
          <span className="text-[13px] text-muted">Projects · apps you plan, build with AI and publish</span>
          <h1 className="text-[28px] font-bold leading-tight tracking-[-0.02em]">My projects</h1>
        </div>
        <Link href="/build?tab=plan" className={buttonVariants({ variant: "secondary" })}>
          <Sparkles className="size-4" aria-hidden /> Plan one with AI
        </Link>
        <button type="button" onClick={newProject} className={buttonVariants({ variant: "primary" })}>
          <Plus className="size-4" aria-hidden /> New project
        </button>
      </div>

      <div className="flex flex-wrap items-start gap-5">
        <div className="flex min-w-0 flex-[2_1_520px] flex-col gap-4">
          {!loaded ? (
            <div className="flex justify-center py-10"><Spinner /></div>
          ) : projects.length === 0 ? (
            <EmptyState
              icon={FolderCode}
              title="No projects yet"
              body="Plan your own app idea with AI, pick a project brief, or start a blank project. Every project gets starter code the AI agent can build on."
              action={
                <div className="flex flex-wrap justify-center gap-2">
                  <Link href="/build?tab=plan" className={buttonVariants({ variant: "primary" })}><Sparkles className="size-4" aria-hidden /> Plan one with AI</Link>
                  <button type="button" onClick={newProject} className={buttonVariants({ variant: "outline" })}><Plus className="size-4" aria-hidden /> Blank project</button>
                </div>
              }
            />
          ) : (
            <>
              <div role="group" aria-label="Filter by status" className="flex flex-wrap gap-2">
                {(["all", ...STATUSES.map((s) => s.id)] as Filter[]).map((f) => (
                  <button
                    key={f}
                    type="button"
                    aria-pressed={filter === f}
                    onClick={() => setFilter(f)}
                    className={`h-9 rounded-full px-3.5 text-sm font-medium ${filter === f ? "bg-accent text-accent-foreground" : "bg-surface shadow-[var(--shadow-xs)] hover:bg-default/60"}`}
                  >
                    {f === "all" ? "All" : STATUSES.find((s) => s.id === f)?.label} · {count(f)}
                  </button>
                ))}
              </div>
              {shown.length === 0 ? (
                <p className="rounded-3xl border border-dashed border-separator px-6 py-8 text-center text-sm text-muted">No projects with this status.</p>
              ) : (
                <ul className="flex flex-wrap gap-4">
                  {shown.map((p) => {
                    const run = p.run;
                    const crit = run?.spec.doneWhen.length ?? 0;
                    const critDone = doneCriteria(run).size;
                    const tasksDone = p.tasks.filter((t) => t.done).length;
                    const pct = crit ? Math.round((critDone / crit) * 100) : p.tasks.length ? Math.round((tasksDone / p.tasks.length) * 100) : 0;
                    const progressText = crit ? `${critDone} of ${crit} spec items built` : p.tasks.length ? `${tasksDone} of ${p.tasks.length} tasks done` : "Nothing built yet";
                    const scores = p.review ? Object.values(p.review.scores) : [];
                    const avg = scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : null;
                    return (
                      <li key={p.id} className="flex min-w-[260px] flex-[1_1_280px]">
                        <Link href={`/projects/${p.id}`} className={`${card} w-full transition hover:ring-2 hover:ring-accent/40`}>
                          <div className="flex items-start gap-2">
                            <h2 className="min-w-0 flex-1 truncate text-lg font-semibold">{p.name}</h2>
                            {p.published ? <Chip size="sm" variant="soft" color="success"><Chip.Label>Published</Chip.Label></Chip> : <StatusChip status={p.status} />}
                          </div>
                          <p className="line-clamp-2 min-h-10 text-sm text-muted">{p.summary || p.idea || "No description yet."}</p>
                          <div className="flex flex-wrap gap-x-3 gap-y-1 text-[13px] text-muted">
                            <span>{PLATFORMS[p.platform].name} + AI</span>
                            <span className="inline-flex items-center gap-1"><FileCode className="size-3.5" aria-hidden />{p.files.length} files</span>
                            {avg !== null && <span>Review {avg}/100</span>}
                          </div>
                          <ProgressBar value={pct} size="sm" aria-label={`${p.name}: ${progressText}`}>
                            <ProgressBar.Track>
                              <ProgressBar.Fill />
                            </ProgressBar.Track>
                          </ProgressBar>
                          <div className="flex justify-between gap-2 text-xs text-muted">
                            <span>{progressText}</span>
                            <span>Updated {new Date(p.updatedAt).toLocaleDateString(undefined, { month: "short", day: "numeric" })}</span>
                          </div>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              )}
            </>
          )}
        </div>

        <aside id="briefs" className={`${card} min-w-0 flex-[1_1_300px] scroll-mt-6`}>
          <h2 className="text-base font-semibold">Project briefs</h2>
          <p className="text-[13px] text-muted">Pick one to start: you get a spec for the AI agent and starter code for {profile ? PLATFORMS[profile.platform].name : "Flutter"}.</p>
          <BriefList />
        </aside>
      </div>
    </main>
  );
}
