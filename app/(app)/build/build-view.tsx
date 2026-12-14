"use client";

// "Build with AI" (design board 11): agent studio for a project, plus the code lab,
// "Plan a new app" (idea -> plan -> project) and "Review pasted code".

import { useEffect, useState } from "react";
import Link from "next/link";
import { buttonVariants, Spinner } from "@heroui/react";
import { ClipboardCheck, Code2, FolderPlus, Lightbulb, Workflow } from "lucide-react";
import { EmptyState } from "@/components/ui";
import { blankProject, useProjects } from "@/lib/projects";
import { useProfile } from "@/lib/use-profile";
import { useStored } from "@/lib/use-stored";
import { AgentStudio, type AgentMode } from "./agent-studio";
import { CodeLab } from "./code-lab";
import { PlanTab } from "./plan-tab";
import { ReviewTab } from "./review-tab";

export type BuildTab = "agent" | "code" | "plan" | "review";

const TABS: { id: BuildTab; label: string; icon: typeof Workflow; title: string }[] = [
  { id: "agent", label: "Agent", icon: Workflow, title: "Tell the AI what to build, then check its work" },
  { id: "code", label: "Code", icon: Code2, title: "Your project's code" },
  { id: "plan", label: "Plan a new app", icon: Lightbulb, title: "Plan a new app with AI" },
  { id: "review", label: "Review pasted code", icon: ClipboardCheck, title: "Review code an AI wrote" },
];

const PROJECT_KEY = "appmind.build.project";
const MODE_KEY = "appmind.build.mode";

export function BuildView({ initialTab, projectId, file, line }: { initialTab: BuildTab; projectId?: string; file?: string; line?: number }) {
  const [tab, setTab] = useState<BuildTab>(initialTab);
  const { projects, loaded, add } = useProjects();
  const [profile] = useProfile();
  const [savedId, setSavedId, savedLoaded] = useStored<string>(PROJECT_KEY, "");
  const [mode, setMode] = useStored<AgentMode>(MODE_KEY, "learn");
  const [chosen, setChosen] = useState<string | undefined>(projectId);

  const sorted = [...projects].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const project = projects.find((p) => p.id === chosen) ?? projects.find((p) => p.id === savedId) ?? sorted[0];

  // Remember the project for next time.
  useEffect(() => {
    if (savedLoaded && project && project.id !== savedId) setSavedId(project.id);
  }, [savedLoaded, project, savedId, setSavedId]);

  function go(next: BuildTab, id = project?.id) {
    setTab(next);
    // Keep the URL in step so refresh and sharing keep the same view (no navigation).
    const url = new URL(window.location.href);
    if (next === "agent") url.searchParams.delete("tab");
    else url.searchParams.set("tab", next);
    if (id && (next === "agent" || next === "code")) url.searchParams.set("project", id);
    url.searchParams.delete("file");
    url.searchParams.delete("line");
    window.history.replaceState(null, "", url);
  }

  function pick(value: string) {
    if (value === "__plan") return go("plan");
    if (value === "__blank") {
      const p = add(blankProject(profile?.platform ?? "flutter", "Untitled project", { status: "building" }));
      setChosen(p.id);
      return go("agent", p.id);
    }
    setChosen(value);
    const url = new URL(window.location.href);
    url.searchParams.set("project", value);
    window.history.replaceState(null, "", url);
  }

  const meta = TABS.find((t) => t.id === tab) ?? TABS[0];
  const usesProject = tab === "agent" || tab === "code";
  // On phones, reviewing a finished step gets the whole screen (design board 13).
  const reviewing = tab === "agent" && Boolean(project?.run?.steps.some((s) => s.status === "ready"));

  return (
    <main className="flex min-w-0 flex-1 flex-col gap-5 px-5 pb-10 pt-6 md:px-8">
      <div className={`${reviewing ? "hidden md:flex" : "flex"} flex-wrap items-center gap-4`}>
        <div className="flex min-w-0 flex-[1_1_360px] flex-col gap-1">
          <div className="flex flex-wrap items-center gap-1 text-[13px] text-muted">
            <span>Build with AI</span>
            {usesProject && project && (
              <>
                <span aria-hidden>·</span>
                <label htmlFor="build-project">Project:</label>
                <select
                  id="build-project"
                  value={project.id}
                  onChange={(e) => pick(e.target.value)}
                  className="max-w-[16rem] truncate rounded-lg bg-transparent py-1 pr-1 font-medium text-foreground outline-none hover:bg-surface focus-visible:ring-2 focus-visible:ring-accent"
                >
                  {sorted.map((p) => (
                    <option key={p.id} value={p.id}>{p.name}</option>
                  ))}
                  <option value="__plan">+ Plan a new app</option>
                  <option value="__blank">+ Blank project</option>
                </select>
                <Link href={`/projects/${project.id}`} className="ml-1 font-medium text-accent">Open project</Link>
              </>
            )}
          </div>
          <h1 className="text-[28px] font-bold leading-tight tracking-[-0.02em]">{meta.title}</h1>
        </div>
        {tab === "agent" && project && (
          <div role="radiogroup" aria-label="Agent mode" className="flex gap-1 rounded-full bg-surface p-1 shadow-[var(--shadow-xs)]">
            {(
              [
                { id: "learn", t: "Guided" },
                { id: "fast", t: "Quick" },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                role="radio"
                aria-checked={mode === m.id}
                onClick={() => setMode(m.id)}
                className={`h-9 rounded-full px-3.5 text-[13px] font-semibold ${mode === m.id ? "bg-accent text-white" : "text-muted hover:text-foreground"}`}
              >
                {m.t}
              </button>
            ))}
          </div>
        )}
      </div>

      <nav aria-label="Build tools" className={`-mt-1 ${reviewing ? "hidden md:flex" : "flex"} flex-wrap gap-1.5`}>
        {TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            aria-current={tab === id ? "page" : undefined}
            onClick={() => go(id)}
            className={`inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-[13px] font-medium ${
              tab === id ? "bg-foreground text-background" : "text-muted hover:bg-surface hover:text-foreground"
            }`}
          >
            <Icon className="size-4" aria-hidden />
            {label}
          </button>
        ))}
      </nav>

      {usesProject && !loaded ? (
        <div className="flex justify-center py-10"><Spinner /></div>
      ) : usesProject && !project ? (
        <EmptyState
          icon={FolderPlus}
          title="Start with a project"
          body="The AI agent changes real files in a project. Plan an app from your idea, pick a ready-made brief, or start with a blank project."
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <button type="button" onClick={() => go("plan")} className={buttonVariants({ variant: "primary" })}>Plan a new app</button>
              <Link href="/projects#briefs" className={buttonVariants({ variant: "secondary" })}>Pick a project brief</Link>
              <button type="button" onClick={() => pick("__blank")} className={buttonVariants({ variant: "outline" })}>Blank project</button>
            </div>
          }
        />
      ) : tab === "agent" && project ? (
        <AgentStudio key={project.id} project={project} mode={mode} />
      ) : tab === "code" && project ? (
        <CodeLab key={`${project.id}:${file ?? ""}:${line ?? ""}`} project={project} initialFile={file} initialLine={line} />
      ) : tab === "plan" ? (
        <div className="flex max-w-5xl flex-col gap-5">
          <p className="-mt-2 text-sm text-muted">Turn your idea into screens, AI features and build steps. Save it as a project, then let the agent build it step by step.</p>
          <PlanTab onSaved={(id) => { setChosen(id); go("agent", id); }} />
        </div>
      ) : (
        <div className="flex max-w-5xl flex-col gap-5">
          <p className="-mt-2 text-sm text-muted">Paste code an AI agent wrote. Find problems before they reach your users.</p>
          <ReviewTab projectId={project?.id} />
        </div>
      )}
    </main>
  );
}
