"use client";

// The editable details of a project (idea, repo, notes, tasks, screens, AI features, risks).
// Shown in the collapsible "Project details" section of the project page.

import { useState } from "react";
import { ProgressBar } from "@heroui/react";
import { ChevronDown, ExternalLink, Plus, Trash2, X } from "lucide-react";
import { fieldClass, Panel } from "@/components/ui";
import { isValidRepoUrl, type Project, type ProjectFeature, type ProjectScreen, type ProjectTask } from "@/lib/projects";
import { newId } from "@/lib/use-stored";
import { CopyButton, PlatformSelect } from "../../build/shared";

const smallField =
  "w-full rounded-lg border border-separator bg-background px-2.5 py-1.5 text-sm outline-none focus:border-accent focus:ring-2 focus:ring-accent/30";

function IconButton({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className="grid size-9 shrink-0 place-items-center rounded-full text-muted hover:bg-danger-soft hover:text-danger"
    >
      {children}
    </button>
  );
}

export type Setter = (patch: Partial<Project> | ((p: Project) => Partial<Project>)) => void;

export function DetailsPanel({ project, set }: { project: Project; set: Setter }) {
  const urlOk = isValidRepoUrl(project.repoUrl);
  // Only complain after the learner leaves the field, not while they are typing.
  const [checkUrl, setCheckUrl] = useState(() => !urlOk);
  const showUrlError = !urlOk && checkUrl;
  return (
    <Panel title="About this app" className="min-w-[280px] flex-[1_1_340px]">
      <div className="flex flex-col gap-1.5">
        <label htmlFor="p-idea" className="text-sm font-medium">Idea</label>
        <textarea id="p-idea" rows={2} maxLength={1500} value={project.idea} onChange={(e) => set({ idea: e.target.value })} className={`${fieldClass} resize-y`} />
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="p-summary" className="text-sm font-medium">Summary</label>
        <textarea id="p-summary" rows={3} maxLength={1500} value={project.summary} onChange={(e) => set({ summary: e.target.value })} className={`${fieldClass} resize-y`} placeholder="Who is it for and what does it do?" />
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="p-platform" className="text-sm font-medium">Platform</label>
        <PlatformSelect id="p-platform" value={project.platform} onChange={(platform) => set({ platform })} className={fieldClass} />
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="p-repo" className="text-sm font-medium">Code repository URL</label>
        <div className="flex items-center gap-2">
          <input
            id="p-repo"
            type="url"
            inputMode="url"
            maxLength={300}
            value={project.repoUrl}
            onChange={(e) => {
              set({ repoUrl: e.target.value });
              setCheckUrl(false);
            }}
            onBlur={() => setCheckUrl(true)}
            placeholder="https://github.com/you/your-app"
            aria-invalid={showUrlError}
            aria-describedby={showUrlError ? "p-repo-error" : undefined}
            className={`${fieldClass} ${showUrlError ? "border-danger focus:border-danger" : ""}`}
          />
          {urlOk && project.repoUrl.trim() && (
            <a
              href={project.repoUrl.trim()}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Open repository in a new tab"
              className="grid size-10 shrink-0 place-items-center rounded-full border border-separator hover:bg-default/60"
            >
              <ExternalLink className="size-4" aria-hidden />
            </a>
          )}
        </div>
        {showUrlError && (
          <p id="p-repo-error" role="alert" className="text-xs text-danger">
            Please enter a full link that starts with http:// or https://
          </p>
        )}
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="p-notes" className="text-sm font-medium">Notes</label>
        <textarea id="p-notes" rows={4} maxLength={5000} value={project.notes} onChange={(e) => set({ notes: e.target.value })} className={`${fieldClass} resize-y`} placeholder="Decisions, links, things to remember…" />
      </div>
    </Panel>
  );
}

export function TasksPanel({ project, set }: { project: Project; set: Setter }) {
  const [open, setOpen] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [prompt, setPrompt] = useState("");
  const [doneWhen, setDoneWhen] = useState("");
  const [adding, setAdding] = useState(false);

  const done = project.tasks.filter((t) => t.done).length;
  const pct = project.tasks.length ? Math.round((done / project.tasks.length) * 100) : 0;
  const editTask = (taskId: string, patch: Partial<ProjectTask>) =>
    set((p) => ({ tasks: p.tasks.map((t) => (t.id === taskId ? { ...t, ...patch } : t)) }));

  function addTask(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    const task: ProjectTask = {
      id: newId(),
      title: title.trim(),
      prompt: prompt.trim(),
      doneWhen: doneWhen.split("\n").map((d) => d.trim()).filter(Boolean),
      done: false,
    };
    set((p) => ({ tasks: [...p.tasks, task] }));
    setTitle("");
    setPrompt("");
    setDoneWhen("");
    setAdding(false);
  }

  return (
    <Panel title="Tasks" className="min-w-[300px] flex-[2_1_460px]">
      <div className="flex flex-col gap-1.5">
        <ProgressBar value={pct} size="sm" aria-label="Tasks done">
          <ProgressBar.Track>
            <ProgressBar.Fill />
          </ProgressBar.Track>
        </ProgressBar>
        <span className="text-sm text-muted">
          {project.tasks.length ? `${done} of ${project.tasks.length} done (${pct}%)` : "No tasks yet. Add one below, or plan the app with AI."}
        </span>
      </div>

      <ol className="flex flex-col gap-2">
        {project.tasks.map((t, i) => {
          const isOpen = open === t.id;
          return (
            <li key={t.id} className="flex flex-col gap-2 rounded-2xl border border-separator p-3">
              <div className="flex items-center gap-2.5">
                <input
                  id={`task-${t.id}`}
                  type="checkbox"
                  checked={t.done}
                  onChange={(e) => editTask(t.id, { done: e.target.checked })}
                  className="size-5 shrink-0 accent-[var(--accent)]"
                />
                <label htmlFor={`task-${t.id}`} className={`min-w-0 flex-1 text-[15px] ${t.done ? "text-muted line-through" : "font-medium"}`}>
                  <span className="text-muted">{i + 1}. </span>
                  {t.title || "Untitled task"}
                </label>
                {t.prompt && <CopyButton text={t.prompt} className="hidden sm:inline-flex" />}
                <button
                  type="button"
                  aria-expanded={isOpen}
                  aria-label={isOpen ? "Hide task details" : "Show task details"}
                  onClick={() => setOpen(isOpen ? null : t.id)}
                  className="grid size-9 shrink-0 place-items-center rounded-full hover:bg-default/60"
                >
                  <ChevronDown className={`size-4 transition ${isOpen ? "rotate-180" : ""}`} aria-hidden />
                </button>
              </div>
              {isOpen && (
                <div className="flex flex-col gap-2.5 pl-1">
                  <div className="flex flex-col gap-1">
                    <label htmlFor={`task-title-${t.id}`} className="text-xs font-medium text-muted">Title</label>
                    <input id={`task-title-${t.id}`} value={t.title} maxLength={120} onChange={(e) => editTask(t.id, { title: e.target.value })} className={smallField} />
                  </div>
                  <div className="flex flex-col gap-1">
                    <label htmlFor={`task-prompt-${t.id}`} className="text-xs font-medium text-muted">Prompt for your AI coding agent</label>
                    <textarea
                      id={`task-prompt-${t.id}`}
                      rows={6}
                      maxLength={4000}
                      value={t.prompt}
                      onChange={(e) => editTask(t.id, { prompt: e.target.value })}
                      className={`${smallField} resize-y font-mono text-xs leading-relaxed`}
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <label htmlFor={`task-done-${t.id}`} className="text-xs font-medium text-muted">Done when (one per line)</label>
                    <textarea
                      id={`task-done-${t.id}`}
                      rows={3}
                      value={t.doneWhen.join("\n")}
                      onChange={(e) => editTask(t.id, { doneWhen: e.target.value.split("\n") })}
                      onBlur={(e) => editTask(t.id, { doneWhen: e.target.value.split("\n").map((d) => d.trim()).filter(Boolean) })}
                      className={`${smallField} resize-y`}
                    />
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {t.prompt && <CopyButton text={t.prompt} />}
                    <button
                      type="button"
                      onClick={() => window.confirm(`Remove the task "${t.title || "Untitled task"}"?`) && set((p) => ({ tasks: p.tasks.filter((x) => x.id !== t.id) }))}
                      className="inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-sm font-medium text-danger hover:bg-danger-soft"
                    >
                      <Trash2 className="size-4" aria-hidden /> Remove task
                    </button>
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ol>

      {adding ? (
        <form onSubmit={addTask} className="flex flex-col gap-2 rounded-2xl bg-background p-3">
          <label htmlFor="new-task-title" className="text-sm font-medium">New task</label>
          <input id="new-task-title" autoFocus value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Add a dark mode switch" className={fieldClass} />
          <label htmlFor="new-task-prompt" className="text-sm font-medium">Prompt for the AI agent <span className="font-normal text-muted">(optional)</span></label>
          <textarea
            id="new-task-prompt"
            rows={4}
            maxLength={4000}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder={"Goal:\nFiles/screens:\nRules:\nDone when:"}
            className={`${fieldClass} resize-y font-mono text-xs`}
          />
          <label htmlFor="new-task-done" className="text-sm font-medium">Done when <span className="font-normal text-muted">(one per line, optional)</span></label>
          <textarea id="new-task-done" rows={2} value={doneWhen} onChange={(e) => setDoneWhen(e.target.value)} className={`${fieldClass} resize-y`} />
          <div className="flex gap-2">
            <button type="submit" disabled={!title.trim()} className="inline-flex h-10 items-center rounded-full bg-accent px-4 text-sm font-semibold text-accent-foreground disabled:opacity-50">
              Add task
            </button>
            <button type="button" onClick={() => setAdding(false)} className="inline-flex h-10 items-center rounded-full px-4 text-sm font-medium hover:bg-default/60">
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <button type="button" onClick={() => setAdding(true)} className="inline-flex h-10 w-fit items-center gap-2 rounded-full border border-separator px-4 text-sm font-medium hover:bg-default/60">
          <Plus className="size-4" aria-hidden /> Add task
        </button>
      )}
    </Panel>
  );
}

export function ScreensPanel({ project, set }: { project: Project; set: Setter }) {
  const edit = (sid: string, patch: Partial<ProjectScreen>) =>
    set((p) => ({ screens: p.screens.map((s) => (s.id === sid ? { ...s, ...patch } : s)) }));
  return (
    <Panel title={`Screens (${project.screens.length})`} className="min-w-[280px] flex-[1_1_340px]">
      {project.screens.length === 0 && <p className="text-sm text-muted">No screens yet.</p>}
      <ul className="flex flex-col gap-2">
        {project.screens.map((s, i) => (
          <li key={s.id} className="flex items-start gap-2 rounded-2xl bg-background p-2.5">
            <div className="flex min-w-0 flex-1 flex-col gap-1.5">
              <label htmlFor={`screen-name-${s.id}`} className="sr-only">Screen {i + 1} name</label>
              <input id={`screen-name-${s.id}`} value={s.name} maxLength={80} placeholder="Screen name" onChange={(e) => edit(s.id, { name: e.target.value })} className={`${smallField} font-medium`} />
              <label htmlFor={`screen-purpose-${s.id}`} className="sr-only">Screen {i + 1} purpose</label>
              <input id={`screen-purpose-${s.id}`} value={s.purpose} maxLength={300} placeholder="What it is for" onChange={(e) => edit(s.id, { purpose: e.target.value })} className={smallField} />
            </div>
            <IconButton
              label={`Remove screen ${s.name || i + 1}`}
              onClick={() => (!s.name && !s.purpose) || window.confirm(`Remove the screen "${s.name || "Untitled"}"?`) ? set((p) => ({ screens: p.screens.filter((x) => x.id !== s.id) })) : undefined}
            >
              <X className="size-4" aria-hidden />
            </IconButton>
          </li>
        ))}
      </ul>
      <button
        type="button"
        onClick={() => set((p) => ({ screens: [...p.screens, { id: newId(), name: "", purpose: "" }] }))}
        className="inline-flex h-10 w-fit items-center gap-2 rounded-full border border-separator px-4 text-sm font-medium hover:bg-default/60"
      >
        <Plus className="size-4" aria-hidden /> Add screen
      </button>
    </Panel>
  );
}

export function FeaturesPanel({ project, set }: { project: Project; set: Setter }) {
  const edit = (fid: string, patch: Partial<ProjectFeature>) =>
    set((p) => ({ aiFeatures: p.aiFeatures.map((f) => (f.id === fid ? { ...f, ...patch } : f)) }));
  return (
    <Panel title={`AI features (${project.aiFeatures.length})`} className="min-w-[280px] flex-[1_1_380px]">
      {project.aiFeatures.length === 0 && <p className="text-sm text-muted">No AI features yet.</p>}
      <ul className="flex flex-col gap-2">
        {project.aiFeatures.map((f, i) => (
          <li key={f.id} className="flex items-start gap-2 rounded-2xl bg-background p-2.5">
            <div className="flex min-w-0 flex-1 flex-col gap-1.5">
              <div className="flex flex-wrap gap-1.5">
                <label htmlFor={`f-name-${f.id}`} className="sr-only">AI feature {i + 1} name</label>
                <input id={`f-name-${f.id}`} value={f.name} maxLength={80} placeholder="Feature name" onChange={(e) => edit(f.id, { name: e.target.value })} className={`${smallField} min-w-[140px] flex-1 font-medium`} />
                <label htmlFor={`f-where-${f.id}`} className="sr-only">Where it runs</label>
                <select id={`f-where-${f.id}`} value={f.where} onChange={(e) => edit(f.id, { where: e.target.value === "on-device" ? "on-device" : "cloud" })} className={`${smallField} w-auto`}>
                  <option value="on-device">On-device</option>
                  <option value="cloud">Cloud</option>
                </select>
              </div>
              <label htmlFor={`f-how-${f.id}`} className="sr-only">How it works</label>
              <input id={`f-how-${f.id}`} value={f.how} maxLength={500} placeholder="How it works" onChange={(e) => edit(f.id, { how: e.target.value })} className={smallField} />
              <label htmlFor={`f-why-${f.id}`} className="sr-only">Why there</label>
              <input id={`f-why-${f.id}`} value={f.why} maxLength={400} placeholder="Why on-device or cloud?" onChange={(e) => edit(f.id, { why: e.target.value })} className={smallField} />
            </div>
            <IconButton
              label={`Remove AI feature ${f.name || i + 1}`}
              onClick={() => (!f.name && !f.how && !f.why) || window.confirm(`Remove the AI feature "${f.name || "Untitled"}"?`) ? set((p) => ({ aiFeatures: p.aiFeatures.filter((x) => x.id !== f.id) })) : undefined}
            >
              <X className="size-4" aria-hidden />
            </IconButton>
          </li>
        ))}
      </ul>
      <button
        type="button"
        onClick={() => set((p) => ({ aiFeatures: [...p.aiFeatures, { id: newId(), name: "", how: "", where: "cloud", why: "" }] }))}
        className="inline-flex h-10 w-fit items-center gap-2 rounded-full border border-separator px-4 text-sm font-medium hover:bg-default/60"
      >
        <Plus className="size-4" aria-hidden /> Add AI feature
      </button>
    </Panel>
  );
}

export function RisksPanel({ project, set }: { project: Project; set: Setter }) {
  const [text, setText] = useState("");
  return (
    <Panel title="Risks to plan for" className="md:max-w-3xl">
      <p className="text-sm text-muted">Privacy, cost and safety things to handle before you ship.</p>
      {project.risks.length > 0 && (
        <ul className="flex flex-col gap-2">
          {project.risks.map((r, i) => (
            <li key={i} className="flex items-start gap-2 rounded-xl bg-background px-3.5 py-2">
              <span className="flex-1 py-1 text-sm">{r}</span>
              <IconButton
                label={`Remove risk ${i + 1}`}
                onClick={() => window.confirm("Remove this risk?") && set((p) => ({ risks: p.risks.filter((_, j) => j !== i) }))}
              >
                <X className="size-4" aria-hidden />
              </IconButton>
            </li>
          ))}
        </ul>
      )}
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (!text.trim()) return;
          set((p) => ({ risks: [...p.risks, text.trim().slice(0, 400)] }));
          setText("");
        }}
      >
        <label htmlFor="new-risk" className="sr-only">New risk</label>
        <input id="new-risk" value={text} maxLength={400} onChange={(e) => setText(e.target.value)} placeholder="e.g. Users might upload photos of other people" className={fieldClass} />
        <button type="submit" disabled={!text.trim()} className="inline-flex h-11 shrink-0 items-center gap-1.5 rounded-full border border-separator px-4 text-sm font-medium hover:bg-default/60 disabled:opacity-50">
          <Plus className="size-4" aria-hidden /> Add
        </button>
      </form>
    </Panel>
  );
}
