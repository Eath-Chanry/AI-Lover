"use client";

// Project studio (design board 8): AI code review of the project's files with scores and
// findings, a "Ready to publish?" checklist, more project briefs, and the editable details.

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { buttonVariants, Chip, Spinner } from "@heroui/react";
import { Bot, ChevronLeft, Circle, CircleCheck, FolderX, Square, SquareCheck, Trash2 } from "lucide-react";
import { demoNote, EmptyState } from "@/components/ui";
import { useTutor } from "@/components/tutor";
import { planWeeks } from "@/lib/curriculum";
import { filesHash } from "@/lib/diff";
import { PLATFORMS } from "@/lib/profile";
import { projectContext, STATUSES, useProjects, type Project, type ProjectFinding, type ProjectReview } from "@/lib/projects";
import { useSettings } from "@/lib/settings";
import { useProfile } from "@/lib/use-profile";
import { writeStored } from "@/lib/use-stored";
import { useXp } from "@/lib/xp";
import { DiffView } from "../../build/diff-view";
import { ago, card, DemoBadge, ErrorBox, postJson } from "../../build/shared";
import { BriefList } from "../briefs";
import { ScoreRing } from "../score-ring";
import { DetailsPanel, FeaturesPanel, RisksPanel, ScreensPanel, TasksPanel } from "./project-details";

/** Read by the Community page to open "New post" prefilled (see report). */
export const COMMUNITY_PREFILL_KEY = "appmind.community.prefill";

const SEVERITY = {
  high: { label: "High", color: "danger" as const },
  medium: { label: "Medium", color: "warning" as const },
  low: { label: "Low", color: "accent" as const },
};

const CATEGORY_LABEL = {
  architecture: "Architecture",
  performance: "Performance",
  accessibility: "Accessibility",
  safety: "AI safety & privacy",
};

const IDE: Record<Project["platform"], string> = { ios: "Xcode", android: "Android Studio", flutter: "VS Code or Android Studio", rn: "VS Code (Expo)" };

const isTestFile = (path: string) => /(^|\/)(test|tests|__tests__)\/|Tests?\.(swift|kt)$|_test\.dart$|\.test\.[jt]sx?$/.test(path);
const readme = (p: Project) => p.files.find((f) => /^readme(\.md)?$/i.test(f.path.split("/").pop() ?? ""));
const words = (t: string) => t.split(/\s+/).filter(Boolean).length;

function readmeTemplate(p: Project) {
  const platform = PLATFORMS[p.platform];
  return `# ${p.name}

${p.summary || p.idea || "One or two sentences: who the app is for and what it helps them do."}

## What it does
${(p.screens.length ? p.screens.map((s) => `- **${s.name}**: ${s.purpose}`) : ["- Write the main things a user can do."]).join("\n")}

## AI features
${(p.aiFeatures.length ? p.aiFeatures.map((f) => `- **${f.name}** (${f.where === "on-device" ? "on the phone" : "cloud"}): ${f.how}`) : ["- Describe each AI feature and where it runs."]).join("\n")}

## How to run
1. Open the project in ${IDE[p.platform]} (${platform.name}, ${platform.lang}).
2. Run it on a simulator or your phone.

## Demo
Add a screenshot or a short GIF of the app here.
`;
}

function privacyTemplate(p: Project) {
  return `# Privacy note

${p.name} uses AI. Here is what happens with your data:

${(p.aiFeatures.length ? p.aiFeatures : [{ name: "AI feature", where: "cloud" as const }])
  .map((f) => `## ${f.name}\n- Runs: ${f.where === "on-device" ? "on your phone. Your data does not leave the device." : "in the cloud, through our own server."}\n- Data sent: (write exactly what is sent)\n- Kept for: (how long, and how to delete it)`)
  .join("\n\n")}

API keys are never stored inside the app. We don't sell your data.
`;
}

export function ProjectDetail({ id }: { id: string }) {
  const router = useRouter();
  const tutor = useTutor();
  const [settings] = useSettings();
  const [profile] = useProfile();
  const { award } = useXp();
  const { projects, loaded, update, remove } = useProjects();
  const project = projects.find((p) => p.id === id);
  const hash = useMemo(() => (project ? filesHash(project.files) : ""), [project]);
  const [reviewing, setReviewing] = useState(false);
  const [error, setError] = useState("");

  if (!loaded) {
    return <main className="flex flex-1 items-center justify-center"><Spinner /></main>;
  }

  if (!project) {
    return (
      <main className="flex min-w-0 flex-1 flex-col gap-6 px-5 py-6 md:px-8">
        <BackLink />
        <EmptyState
          icon={FolderX}
          title="Project not found"
          body="It may have been deleted, or it was saved in a different browser."
          action={<Link href="/projects" className={buttonVariants({ variant: "primary" })}>Go to My projects</Link>}
        />
      </main>
    );
  }

  const p = project;
  const set = (patch: Partial<Project> | ((x: Project) => Partial<Project>)) => update(id, patch);
  const platform = PLATFORMS[p.platform];
  const review = p.review;
  const fresh = Boolean(review && review.hash === hash);

  async function runReview() {
    setReviewing(true);
    setError("");
    const r = await postJson<Omit<ProjectReview, "at" | "hash">>("/api/review", {
      files: p.files,
      goal: p.idea || p.summary,
      platform: p.platform,
      explain: settings.explain,
      language: settings.language,
    });
    setReviewing(false);
    if (!r.ok) return setError(r.error);
    set({ review: { ...r.data, at: new Date().toISOString(), hash } });
  }

  function askCommunity() {
    writeStored(COMMUNITY_PREFILL_KEY, {
      category: "show",
      title: `Please review my app: ${p.name}`.slice(0, 120),
      body: [
        p.summary || p.idea,
        `Platform: ${platform.name} (${platform.lang}).`,
        p.aiFeatures.length ? `AI features: ${p.aiFeatures.map((f) => f.name).join(", ")}.` : "",
        review ? `The automatic AI review found ${review.findings.length} thing(s) to look at.` : "",
        "What I'd like feedback on: ",
      ]
        .filter(Boolean)
        .join("\n"),
    });
    router.push("/community?compose=show");
  }

  const dueWeek = profile ? planWeeks(profile.hours) : null;

  return (
    <main className="flex min-w-0 flex-1 flex-col gap-6 px-5 pb-10 pt-6 md:px-8">
      <div className="flex flex-wrap items-end gap-4">
        <div className="flex min-w-0 flex-[1_1_360px] flex-col gap-1.5">
          <BackLink />
          <span className="text-[13px] text-muted">
            Project · {platform.name} + AI{dueWeek ? ` · due week ${dueWeek}` : ""}
            {p.published && ` · published ${new Date(p.publishedAt).toLocaleDateString()}`}
          </span>
          <h1 className="text-[28px] font-bold leading-tight tracking-[-0.02em]">{p.name}</h1>
        </div>
        <Link href={`/build?tab=code&project=${encodeURIComponent(p.id)}`} className={buttonVariants({ variant: "secondary" })}>Open in code lab</Link>
        <button type="button" onClick={askCommunity} className={buttonVariants({ variant: "primary" })} title="Opens a new “Show your app” post in Community">
          Ask the community for a review
        </button>
      </div>

      <div className="flex flex-wrap items-start gap-5">
        <section className={`${card} flex-[2_1_520px]`} aria-labelledby="review-title">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="review-title" className="text-lg font-semibold">AI code review</h2>
            <span className="text-[13px] text-muted">
              {review ? `Snapshot ${review.hash} · reviewed ${ago(review.at)}` : `Snapshot ${hash} · not reviewed yet`}
            </span>
          </div>

          {!review ? (
            <div className="flex flex-col items-start gap-3 rounded-2xl bg-background p-4">
              <p className="text-sm">
                Check the project&apos;s {p.files.length} files for architecture, performance, accessibility and AI safety problems — the kind AI agents often make.
              </p>
              <button type="button" onClick={runReview} disabled={reviewing || !p.files.length} className={buttonVariants({ variant: "primary" })}>
                {reviewing && <Spinner size="sm" color="current" />}
                {reviewing ? "Reviewing…" : "Review my code"}
              </button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-[repeat(auto-fit,minmax(130px,1fr))] gap-3">
                {(Object.keys(CATEGORY_LABEL) as (keyof typeof CATEGORY_LABEL)[]).map((k) => (
                  <ScoreRing key={k} value={review.scores[k]} label={CATEGORY_LABEL[k]} />
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <p className="min-w-0 flex-1 text-muted">{review.summary}</p>
                <button type="button" onClick={runReview} disabled={reviewing} className={buttonVariants({ size: "sm", variant: fresh ? "outline" : "primary" })}>
                  {reviewing && <Spinner size="sm" color="current" />}
                  {fresh ? "Review again" : "Files changed · review again"}
                </button>
              </div>
              {review.demo && <DemoBadge>{demoNote}. Scores come from automatic checks (100 minus points per problem found).</DemoBadge>}
              {review.findings.length === 0 ? (
                <p className="flex items-center gap-2 rounded-2xl bg-success-soft px-4 py-3 text-sm text-success-soft-foreground">
                  <CircleCheck className="size-4" aria-hidden /> No problems found by the automatic checks.
                </p>
              ) : (
                <ul className="flex flex-col gap-3.5">
                  {review.findings.map((f, i) => (
                    <FindingCard key={`${f.path}:${f.line}:${i}`} project={p} finding={f} onFixed={(content) => {
                      set((x) => ({ files: x.files.map((file) => (file.path === f.path ? { ...file, content } : file)) }));
                      award("review", `Fixed “${f.title}” in ${p.name}`, { key: `review:${p.id}:${f.path}:${f.rule ?? f.title}` });
                    }} />
                  ))}
                </ul>
              )}
            </>
          )}
          {error && <ErrorBox>{error}</ErrorBox>}
        </section>

        <aside className="flex min-w-0 flex-[1_1_300px] flex-col gap-5">
          <PublishCard project={p} hash={hash} set={set} onPublished={() => award("project", `Published ${p.name} to your portfolio`, { key: `project:${p.id}:published` })} />
          <div className={card}>
            <h2 className="text-base font-semibold">More project briefs</h2>
            <BriefList limit={3} exclude={p.name} />
            <Link href="/projects#briefs" className="text-sm font-medium text-accent">See all briefs</Link>
          </div>
        </aside>
      </div>

      <details className="group rounded-3xl bg-surface shadow-[var(--shadow-xs)]">
        <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 px-5 font-semibold">
          Project details, tasks and notes
          <span className="text-sm font-normal text-muted group-open:hidden">Idea, repo link, tasks, screens, AI features, risks</span>
        </summary>
        <div className="flex flex-col gap-5 px-5 pb-5">
          <div className="flex flex-wrap items-center gap-3">
            <label htmlFor="p-name" className="text-sm font-medium">Name</label>
            <input
              id="p-name"
              value={p.name}
              maxLength={80}
              onChange={(e) => set({ name: e.target.value })}
              onBlur={(e) => !e.target.value.trim() && set({ name: "Untitled project" })}
              className="min-w-[200px] flex-1 rounded-xl border border-separator bg-background px-3 py-2 font-semibold outline-none focus:border-accent"
            />
            <button type="button" onClick={() => tutor.open({ context: projectContext(p, `${platform.name} (${platform.lang})`) })} className={buttonVariants({ size: "sm", variant: "tertiary" })}>
              <Bot className="size-4" aria-hidden /> Ask tutor about this project
            </button>
            <button
              type="button"
              onClick={() => {
                if (!window.confirm(`Delete "${p.name}"? This can't be undone.`)) return;
                remove(id);
                router.push("/projects");
              }}
              className={buttonVariants({ size: "sm", variant: "danger-soft" })}
            >
              <Trash2 className="size-4" aria-hidden /> Delete project
            </button>
          </div>
          <div role="group" aria-label="Project status" className="flex flex-wrap items-center gap-2">
            <span className="mr-1 text-sm font-medium">Status:</span>
            {STATUSES.map((s) => (
              <button
                key={s.id}
                type="button"
                aria-pressed={p.status === s.id}
                onClick={() => set({ status: s.id })}
                className={`h-9 rounded-full px-3.5 text-sm font-medium ${p.status === s.id ? "bg-accent text-accent-foreground" : "bg-background hover:bg-default/60"}`}
              >
                {s.label}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-start gap-5">
            <DetailsPanel project={p} set={set} />
            <TasksPanel project={p} set={set} />
          </div>
          <div className="flex flex-wrap items-start gap-5">
            <ScreensPanel project={p} set={set} />
            <FeaturesPanel project={p} set={set} />
          </div>
          <RisksPanel project={p} set={set} />
          <p className="text-xs text-muted">
            Created {new Date(p.createdAt).toLocaleDateString()} · Last change {new Date(p.updatedAt).toLocaleString()} · Saved in this browser
          </p>
        </div>
      </details>
    </main>
  );
}

function BackLink() {
  return (
    <Link href="/projects" className="inline-flex w-fit items-center gap-1 text-sm font-medium text-accent">
      <ChevronLeft className="size-4" aria-hidden /> My projects
    </Link>
  );
}

function FindingCard({ project, finding: f, onFixed }: { project: Project; finding: ProjectFinding; onFixed: (content: string) => void }) {
  const tutor = useTutor();
  const [settings] = useSettings();
  const [fix, setFix] = useState<null | "busy" | { content: string; explain: string; demo: boolean; before: string }>(null);
  const [error, setError] = useState("");
  const [applied, setApplied] = useState(false);
  const file = project.files.find((x) => x.path === f.path);
  const loc = f.path ? `${f.path}${f.line ? `:${f.line}` : ""}` : "";

  async function showFix() {
    if (!file) return setError("That file isn't in the project any more.");
    setFix("busy");
    setError("");
    const r = await postJson<{ content: string; explain: string; demo: boolean }>("/api/review", {
      fix: { path: file.path, content: file.content, finding: f },
      platform: project.platform,
      explain: settings.explain,
      language: settings.language,
    });
    if (!r.ok) {
      setFix(null);
      return setError(r.error);
    }
    setFix({ ...r.data, before: file.content });
  }

  return (
    <li className="flex flex-col gap-2 rounded-2xl border border-separator px-4 py-3.5">
      <div className="flex flex-wrap items-center gap-2">
        <Chip size="sm" variant="soft" color={SEVERITY[f.severity].color}>
          <Chip.Label>{SEVERITY[f.severity].label}</Chip.Label>
        </Chip>
        {loc && <span className="font-mono text-xs text-muted">{loc}</span>}
        <span className="text-xs text-muted">· {CATEGORY_LABEL[f.category]}</span>
      </div>
      <p className="text-[15px] font-semibold">{f.title}</p>
      <p className="text-sm leading-relaxed text-muted">{f.why}</p>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() =>
            tutor.open({
              question: `Explain why this is a problem, simply: "${f.title}". Then give me a hint to fix it myself.`,
              context: `Project: ${project.name} (${PLATFORMS[project.platform].name})\nFinding (${f.severity}) at ${loc}: ${f.title}\n${f.why}\nSuggested fix: ${f.fix}\n\n${file ? `${file.path}:\n${file.content.slice(0, 5000)}` : ""}`,
            })
          }
          className={buttonVariants({ size: "sm", variant: "tertiary" })}
        >
          Explain why
        </button>
        {file && (
          <Link
            href={`/build?tab=code&project=${encodeURIComponent(project.id)}&file=${encodeURIComponent(file.path)}${f.line ? `&line=${f.line}` : ""}`}
            className={buttonVariants({ size: "sm", variant: "outline" })}
          >
            Try it myself
          </Link>
        )}
        {file && !applied && (
          <button type="button" onClick={() => (fix && fix !== "busy" ? setFix(null) : showFix())} disabled={fix === "busy"} className={buttonVariants({ size: "sm", variant: "ghost" })}>
            {fix === "busy" ? <Spinner size="sm" /> : null}
            {fix && fix !== "busy" ? "Hide fix" : "Show fix"}
          </button>
        )}
        {applied && <span className="inline-flex items-center gap-1.5 text-sm text-success-soft-foreground"><CircleCheck className="size-4" aria-hidden />Fix applied · review again to confirm</span>}
      </div>
      {fix && fix !== "busy" && !applied && (
        <div className="flex flex-col gap-2">
          <DiffView path={f.path} before={fix.before} after={fix.content} />
          <p className="text-sm">{fix.explain}</p>
          {fix.demo && <DemoBadge>{demoNote}.</DemoBadge>}
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                if (file && file.content !== fix.before && !window.confirm("The file changed since this fix was made. Apply it anyway? Your newer edits in this file will be replaced.")) return;
                onFixed(fix.content);
                setApplied(true);
              }}
              className={buttonVariants({ size: "sm", variant: "primary" })}
            >
              Apply fix
            </button>
            <button type="button" onClick={() => setFix(null)} className={buttonVariants({ size: "sm", variant: "ghost" })}>Close</button>
          </div>
        </div>
      )}
      {f.fix && !fix && <p className="text-sm"><span className="font-semibold text-success-soft-foreground">Fix: </span>{f.fix.replace(/`/g, "")}</p>}
      {error && <ErrorBox>{error}</ErrorBox>}
    </li>
  );
}

function PublishCard({ project: p, hash, set, onPublished }: { project: Project; hash: string; set: (patch: Partial<Project> | ((x: Project) => Partial<Project>)) => void; onPublished: () => void }) {
  const rd = readme(p);
  const privacy = p.files.find((f) => /^privacy(\.md)?$/i.test(f.path.split("/").pop() ?? "")) ?? (rd && /^#+\s*privacy/im.test(rd.content) ? rd : undefined);
  const tests = p.files.filter((f) => isTestFile(f.path)).length;
  const fresh = p.review && p.review.hash === hash;
  const highs = p.review?.findings.filter((f) => f.severity === "high").length ?? 0;
  const toggle = (key: string) => set((x) => ({ confirmed: x.confirmed.includes(key) ? x.confirmed.filter((c) => c !== key) : [...x.confirmed, key] }));
  const addFile = (path: string, content: string) => set((x) => ({ files: x.files.some((f) => f.path === path) ? x.files : [...x.files, { path, content }] }));

  const items: { key: string; ok: boolean; text: string; hint?: string; tick?: boolean; action?: React.ReactNode }[] = [
    { key: "builds", ok: p.confirmed.includes("builds"), text: "App builds and runs on a phone or simulator", hint: "We can't build apps here — tick this when you've tried it.", tick: true },
    {
      key: "tests",
      ok: tests > 0,
      text: tests ? `Tests in the project (${tests} file${tests > 1 ? "s" : ""}, not run here)` : "Tests in the project",
      action: !tests ? <Link href={`/build?project=${encodeURIComponent(p.id)}`} className="text-[13px] font-medium text-accent">Ask the agent to write tests</Link> : undefined,
    },
    {
      key: "review",
      ok: Boolean(fresh && highs === 0),
      text: "No high-severity review issues",
      hint: !p.review ? "Run the AI code review first." : !fresh ? "Files changed since the last review — review again." : highs ? `${highs} high issue${highs > 1 ? "s" : ""} to fix.` : undefined,
    },
    {
      key: "readme",
      ok: Boolean(rd && words(rd.content) >= 30),
      text: "README with what it does and how to run it",
      action: !rd ? <button type="button" onClick={() => addFile("README.md", readmeTemplate(p))} className="w-fit text-left text-[13px] font-medium text-accent">Add a README to edit</button> : words(rd.content) < 30 ? <span className="text-[13px] text-muted">Write a bit more (30+ words).</span> : undefined,
    },
    {
      key: "privacy",
      ok: Boolean(privacy),
      text: "Privacy note for AI features",
      action: !privacy ? <button type="button" onClick={() => addFile("PRIVACY.md", privacyTemplate(p))} className="w-fit text-left text-[13px] font-medium text-accent">Add a privacy note to edit</button> : undefined,
    },
  ];
  const ready = items.every((i) => i.ok);

  return (
    <div className={card}>
      <h2 className="text-base font-semibold">Ready to publish?</h2>
      <ul className="flex flex-col gap-2.5">
        {items.map((i) => (
          <li key={i.key} className="flex gap-2.5 text-sm">
            {i.tick ? (
              <button type="button" role="checkbox" aria-checked={i.ok} onClick={() => toggle(i.key)} aria-label={i.text} className={`mt-px flex shrink-0 ${i.ok ? "text-success-soft-foreground" : "text-muted"}`}>
                {i.ok ? <SquareCheck className="size-[18px]" aria-hidden /> : <Square className="size-[18px]" aria-hidden />}
              </button>
            ) : i.ok ? (
              <CircleCheck className="mt-px size-[18px] shrink-0 text-success-soft-foreground" aria-label="Done" />
            ) : (
              <Circle className="mt-px size-[18px] shrink-0 text-muted" aria-label="Not done" />
            )}
            <span className="flex min-w-0 flex-col gap-0.5">
              <span>{i.text}</span>
              {!i.ok && i.hint && <span className="text-[13px] text-muted">{i.hint}</span>}
              {i.action}
            </span>
          </li>
        ))}
      </ul>
      {p.published ? (
        <div className="flex flex-wrap items-center gap-2">
          <Chip color="success" variant="soft"><Chip.Label>In your portfolio since {new Date(p.publishedAt).toLocaleDateString()}</Chip.Label></Chip>
          <button type="button" onClick={() => set({ published: false, publishedAt: "" })} className="text-sm font-medium text-muted hover:text-foreground">Unpublish</button>
        </div>
      ) : (
        <>
          <button
            type="button"
            disabled={!ready}
            onClick={() => {
              set((x) => ({ published: true, publishedAt: new Date().toISOString(), status: "shipped" as const, confirmed: x.confirmed }));
              onPublished();
            }}
            className={buttonVariants({ variant: "primary" })}
          >
            Publish to portfolio
          </button>
          {!ready && <span className="text-[13px] text-muted">Finish the {items.filter((i) => !i.ok).length} open item{items.filter((i) => !i.ok).length > 1 ? "s" : ""} to publish. Published projects show in Jobs &amp; interviews.</span>}
        </>
      )}
    </div>
  );
}
