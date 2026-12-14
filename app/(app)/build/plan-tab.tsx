"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Chip, Spinner } from "@heroui/react";
import { Cloud, FolderPlus, ListChecks, RotateCcw, ShieldAlert, Smartphone, Sparkles } from "lucide-react";
import { demoNote, fieldClass, Panel } from "@/components/ui";
import { PLATFORMS, type Platform } from "@/lib/profile";
import { projectFromSpec, useProjects, type BuildSpec } from "@/lib/projects";
import { useProfile } from "@/lib/use-profile";
import { useSettings } from "@/lib/settings";
import { useStored } from "@/lib/use-stored";
import { CopyButton, DemoBadge, ErrorBox, PlatformPicker } from "./shared";

/** The last plan, kept so it isn't lost when the learner leaves the page. */
type Draft = { idea: string; platform: Platform; spec: BuildSpec; name: string; demo: boolean };
const DRAFT_KEY = "appmind.build.draft";

const EXAMPLES = [
  { label: "Plant care", idea: "A plant care app: take a photo of a plant and get care tips from an AI coach" },
  { label: "Study helper", idea: "A study app that summarizes my class notes and makes quiz questions" },
  { label: "Voice diary", idea: "A voice diary that turns what I say into a short daily journal" },
];

export function PlanTab({ onSaved }: { onSaved?: (id: string) => void } = {}) {
  const router = useRouter();
  const [settings] = useSettings();
  const [profile, , profileLoaded] = useProfile();
  const [draft, setDraft, draftLoaded] = useStored<Draft | null>(DRAFT_KEY, null);
  const { add } = useProjects();
  const [idea, setIdea] = useState("");
  const [platform, setPlatform] = useState<Platform | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const started = useRef(false);

  // Fill the form once: from the saved draft, else from the learner's profile.
  useEffect(() => {
    if (started.current || !profileLoaded || !draftLoaded) return;
    started.current = true;
    if (draft) {
      setIdea(draft.idea);
      setPlatform(draft.platform);
    } else {
      setIdea(profile?.idea ?? "");
      setPlatform(profile?.platform ?? null);
    }
  }, [profileLoaded, draftLoaded, draft, profile]);

  async function makePlan(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    if (idea.trim().length < 10) return setError("Please describe your app idea in at least one sentence.");
    if (!platform) return setError("Please pick a platform.");
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/build", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ idea: idea.trim(), platform, explain: settings.explain, language: settings.language }),
      });
      const data = await res.json();
      if (!res.ok) setError(data.error ?? "Something went wrong. Please try again.");
      else setDraft({ idea: idea.trim(), platform, spec: data.spec, name: data.spec.name, demo: Boolean(data.demo) });
    } catch {
      setError("Couldn't reach the server. Check your connection.");
    } finally {
      setBusy(false);
    }
  }

  function save() {
    if (!draft) return;
    const project = add(projectFromSpec(draft.spec, draft.platform, draft.idea, draft.name));
    setDraft(null);
    if (onSaved) onSaved(project.id);
    else router.push(`/projects/${project.id}`);
  }

  if (!profileLoaded || !draftLoaded) {
    return <div className="flex justify-center py-10"><Spinner /></div>;
  }

  return (
    <>
      <Panel>
        <form onSubmit={makePlan} className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <label htmlFor="idea" className="text-sm font-medium">Your app idea</label>
            <textarea
              id="idea"
              rows={3}
              maxLength={1500}
              value={idea}
              onChange={(e) => setIdea(e.target.value)}
              placeholder="Who is it for, and what does it help them do? Example: a plant care app that…"
              className={`${fieldClass} resize-y`}
            />
            <div className="flex flex-wrap gap-2">
              <span className="text-xs text-muted">Need an idea?</span>
              {EXAMPLES.map((ex) => (
                <button
                  key={ex.label}
                  type="button"
                  title={ex.idea}
                  onClick={() => setIdea(ex.idea)}
                  className="rounded-full border border-separator px-3 py-1 text-xs hover:bg-default/60"
                >
                  {ex.label}
                </button>
              ))}
            </div>
          </div>
          <PlatformPicker value={platform} onChange={setPlatform} />
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="submit"
              disabled={busy}
              className="inline-flex h-11 items-center gap-2 rounded-full bg-accent px-5 font-semibold text-accent-foreground disabled:opacity-50"
            >
              {busy ? <Spinner size="sm" color="current" /> : <Sparkles className="size-4" aria-hidden />}
              {busy ? "Planning…" : draft ? "Make a new plan" : "Make my plan"}
            </button>
            <span className="text-sm text-muted">Takes about 10–30 seconds with real AI.</span>
          </div>
          {error && <ErrorBox>{error}</ErrorBox>}
        </form>
      </Panel>

      {draft && <SpecView draft={draft} onRename={(name) => setDraft({ ...draft, name })} onSave={save} onClear={() => setDraft(null)} />}
    </>
  );
}

function SpecView({
  draft,
  onRename,
  onSave,
  onClear,
}: {
  draft: Draft;
  onRename: (name: string) => void;
  onSave: () => void;
  onClear: () => void;
}) {
  const { spec } = draft;
  return (
    <div aria-live="polite" className="flex flex-col gap-5">
      {draft.demo && <DemoBadge>{demoNote}. This plan was made from a template.</DemoBadge>}

      <Panel>
        <div className="flex flex-wrap items-end gap-3">
          <div className="flex min-w-[220px] flex-1 flex-col gap-1.5">
            <label htmlFor="project-name" className="text-sm font-medium">Project name</label>
            <input
              id="project-name"
              value={draft.name}
              maxLength={80}
              onChange={(e) => onRename(e.target.value)}
              className={`${fieldClass} text-lg font-semibold`}
            />
          </div>
          <button
            type="button"
            onClick={onSave}
            disabled={!draft.name.trim()}
            className="inline-flex h-11 items-center gap-2 rounded-full bg-accent px-5 font-semibold text-accent-foreground disabled:opacity-50"
          >
            <FolderPlus className="size-4" aria-hidden /> Save and start building
          </button>
          <button
            type="button"
            onClick={() => window.confirm("Clear this plan? It hasn't been saved as a project.") && onClear()}
            className="inline-flex h-11 items-center gap-2 rounded-full border border-separator px-4 text-sm font-medium hover:bg-default/60"
          >
            <RotateCcw className="size-4" aria-hidden /> Clear
          </button>
        </div>
        <p className="text-[15px] leading-relaxed">{spec.summary}</p>
        <p className="text-xs text-muted">Platform: {PLATFORMS[draft.platform].name} ({PLATFORMS[draft.platform].lang})</p>
      </Panel>

      <div className="flex flex-wrap gap-5">
        <Panel title="Screens" className="min-w-[260px] flex-[1_1_300px]">
          <ol className="flex flex-col gap-2.5">
            {spec.screens.map((s, i) => (
              <li key={i} className="flex gap-3">
                <span className="grid size-7 shrink-0 place-items-center rounded-full bg-default text-sm font-bold text-muted">{i + 1}</span>
                <div>
                  <p className="font-medium">{s.name}</p>
                  <p className="text-sm text-muted">{s.purpose}</p>
                </div>
              </li>
            ))}
          </ol>
        </Panel>
        <Panel title="AI features" className="min-w-[260px] flex-[1_1_340px]">
          {spec.aiFeatures.map((f, i) => (
            <div key={i} className="flex flex-col gap-1 rounded-2xl bg-background p-3.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-medium">{f.name}</span>
                <Chip size="sm" variant="soft" color={f.where === "on-device" ? "success" : "accent"}>
                  {f.where === "on-device" ? <Smartphone className="size-3" aria-hidden /> : <Cloud className="size-3" aria-hidden />}
                  <Chip.Label>{f.where === "on-device" ? "On-device" : "Cloud"}</Chip.Label>
                </Chip>
              </div>
              <p className="text-sm">{f.how}</p>
              <p className="text-sm text-muted">Why: {f.why}</p>
            </div>
          ))}
        </Panel>
      </div>

      <Panel title={<span className="flex items-center gap-2"><ListChecks className="size-5 text-accent" aria-hidden /> Build steps ({spec.tasks.length})</span>}>
        <p className="text-sm text-muted">
          Do these in order. For each step, copy the prompt into your AI coding agent (Claude Code, Cursor, Copilot…), then check the “done when” list yourself.
        </p>
        <ol className="flex flex-col gap-3">
          {spec.tasks.map((t, i) => (
            <li key={i} className="flex flex-col gap-2 rounded-2xl border border-separator p-4">
              <div className="flex flex-wrap items-center gap-3">
                <span className="grid size-7 shrink-0 place-items-center rounded-full bg-accent text-sm font-bold text-accent-foreground">{i + 1}</span>
                <h3 className="min-w-[180px] flex-1 font-semibold">{t.title}</h3>
                <CopyButton text={t.prompt} />
              </div>
              {t.doneWhen.length > 0 && (
                <div className="text-sm">
                  <span className="font-medium">Done when:</span>
                  <ul className="ml-5 list-disc text-muted">
                    {t.doneWhen.map((d, j) => <li key={j}>{d}</li>)}
                  </ul>
                </div>
              )}
              <details className="group">
                <summary className="cursor-pointer text-sm font-medium text-accent">Show the prompt</summary>
                <pre className="mt-2 max-h-80 overflow-auto whitespace-pre-wrap rounded-xl bg-background p-3 font-mono text-xs leading-relaxed">{t.prompt}</pre>
              </details>
            </li>
          ))}
        </ol>
      </Panel>

      {spec.risks.length > 0 && (
        <Panel title={<span className="flex items-center gap-2"><ShieldAlert className="size-5 text-warning" aria-hidden /> Risks to plan for</span>}>
          <ul className="flex flex-col gap-2">
            {spec.risks.map((r, i) => (
              <li key={i} className="rounded-xl bg-background px-3.5 py-2.5 text-sm">{r}</li>
            ))}
          </ul>
        </Panel>
      )}
    </div>
  );
}
