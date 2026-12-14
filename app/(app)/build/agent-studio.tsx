"use client";

// Agent studio (design board 11; phone review = board 13): the learner writes a spec, the AI agent
// changes the project's real files one small step at a time, and the learner checks every change.

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { buttonVariants, Chip, Label, ProgressBar, Spinner } from "@heroui/react";
import {
  Bot,
  ChevronLeft,
  Circle,
  CircleAlert,
  CircleCheck,
  CirclePlay,
  CircleSlash,
  Ear,
  Eye,
  FileCode,
  FileText,
  FlaskConical,
  Lightbulb,
  MessageCircleMore,
  Mic,
  Plus,
  RotateCcw,
  Volume2,
  X,
} from "lucide-react";
import { demoNote } from "@/components/ui";
import { useTutor } from "@/components/tutor";
import { diffLines, diffStats, diffText } from "@/lib/diff";
import { PLATFORMS } from "@/lib/profile";
import {
  doneCriteria,
  ownership,
  useProjects,
  type AgentSpec,
  type AgentStep,
  type Project,
} from "@/lib/projects";
import { speak, useSettings } from "@/lib/settings";
import { newId } from "@/lib/use-stored";
import { useXp } from "@/lib/xp";
import { DiffLegend, DiffView } from "./diff-view";
import { ago, card, DemoBadge, ErrorBox, lbl, postJson, useDictation } from "./shared";

export type AgentMode = "learn" | "fast";

type Score = { score: number; tip: string; parts: { label: string; points: number; max: number }[]; demo: boolean };
type StepReply = {
  changes: { path: string; content: string }[];
  explain: string;
  tests: string[];
  question?: { text: string; options: string[] };
  demo: boolean;
};
type ReviewInfo = { highs: number; total: number; demo: boolean } | "busy" | "error";

/** Changes touching these always wait for the learner to explain them, even in Quick mode. */
const SENSITIVE = /password|token|secret|api[_-]?key|payment|\bpay\b|credit card|card number|\bauth|login|delete|database|encrypt|permission/i;

const TIPS = [
  { icon: FileText, t: "Say it clearly first", d: "A clear goal and a short “done when” list get better results from AI." },
  { icon: Eye, t: "Read every change", d: "Ask why. Undo anything you cannot explain yet." },
  { icon: FlaskConical, t: "Let tests catch mistakes", d: "Ask the AI to write tests first, then the code that passes them." },
];

const field =
  "w-full rounded-xl border-0 bg-surface-secondary px-3 py-2.5 text-sm leading-relaxed text-foreground outline-none focus-visible:ring-2 focus-visible:ring-accent";

function cleanSpec(s: AgentSpec): AgentSpec {
  return { goal: s.goal.trim(), doneWhen: s.doneWhen.map((d) => d.trim()).filter(Boolean).slice(0, 8), rules: s.rules.trim() };
}

function scoreColor(n: number): "success" | "warning" | "danger" {
  return n >= 85 ? "success" : n >= 60 ? "warning" : "danger";
}

function stepDiffText(step: AgentStep) {
  return step.changes.map((c) => `--- ${c.path}\n${diffText(diffLines(c.before, c.after), 3000)}`).join("\n").slice(0, 7000);
}

function stepStats(step: AgentStep) {
  return step.changes.reduce(
    (acc, c) => {
      const s = diffStats(diffLines(c.before, c.after));
      return { added: acc.added + s.added, removed: acc.removed + s.removed };
    },
    { added: 0, removed: 0 },
  );
}

const isSensitive = (step: AgentStep) => SENSITIVE.test(step.changes.map((c) => `${c.path}\n${diffText(diffLines(c.before, c.after), 4000)}`).join("\n"));

export function AgentStudio({ project, mode }: { project: Project; mode: AgentMode }) {
  const { update } = useProjects();
  const [settings] = useSettings();
  const tutor = useTutor();
  const { award } = useXp();
  const style = { explain: settings.explain, language: settings.language };
  const run = project.run;
  const steps = run?.steps ?? [];
  const current = steps.find((s) => s.status === "next" || s.status === "ready");

  const [spec, setSpec] = useState<AgentSpec>(() => ({ ...(run?.spec ?? project.spec), doneWhen: [...(run?.spec ?? project.spec).doneWhen] }));
  const [score, setScore] = useState<Score | null>(null);
  const [scoring, setScoring] = useState(false);
  const [wizard, setWizard] = useState<null | { what: string; checks: string; rules: string }>(null);
  const [busy, setBusy] = useState<null | "plan" | "step" | "check">(null);
  const [error, setError] = useState("");
  const [viewId, setViewId] = useState<string | null>(null);
  const [explanation, setExplanation] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);
  const [checkNote, setCheckNote] = useState("");
  const [reviews, setReviews] = useState<Record<string, ReviewInfo>>({});
  const [now, setNow] = useState(() => Date.now());
  const genRef = useRef<string | null>(null);
  const scoreReq = useRef(0);

  const viewed = steps.find((s) => s.id === viewId) ?? current ?? [...steps].reverse().find((s) => s.status === "done" && s.changes.length);
  const own = ownership(run);
  const criteriaDone = doneCriteria(run);
  const shownSpec = run ? run.spec : spec;

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(t);
  }, []);

  // Save the draft spec (only while no agent run is going).
  useEffect(() => {
    if (run) return;
    const t = setTimeout(() => {
      if (JSON.stringify(spec) !== JSON.stringify(project.spec)) update(project.id, { spec });
    }, 500);
    return () => clearTimeout(t);
  }, [spec, run, project.id, project.spec, update]);

  // Clarity score: asked again a moment after the learner stops typing.
  useEffect(() => {
    const s = cleanSpec(shownSpec);
    if (s.goal.split(/\s+/).filter(Boolean).length < 3) {
      setScore(null);
      return;
    }
    const id = ++scoreReq.current;
    const t = setTimeout(async () => {
      setScoring(true);
      const r = await postJson<Score>("/api/agent", { action: "score", spec: s, platform: project.platform, ...style });
      if (id !== scoreReq.current) return;
      setScoring(false);
      if (r.ok) setScore(r.data);
    }, 900);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [JSON.stringify(shownSpec), project.platform, settings.explain, settings.language]);

  // New step to look at: clear the explanation box.
  useEffect(() => {
    setExplanation(viewed?.explanation ?? "");
    setCheckNote("");
    setFeedback(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewed?.id, viewed?.generatedAt]);

  // The agent writes the next step as soon as it is its turn.
  useEffect(() => {
    if (!run || !current || current.status !== "next" || busy || error) return;
    if (genRef.current === current.id) return;
    genRef.current = current.id;
    void generate(current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [run, current?.id, current?.status, busy, error]);

  // AI review of the changed files (reuses /api/review).
  const reviewKey = viewed && viewed.changes.length ? `${viewed.id}:${viewed.generatedAt ?? ""}` : "";
  useEffect(() => {
    if (!viewed || !reviewKey || reviews[reviewKey]) return;
    setReviews((r) => ({ ...r, [reviewKey]: "busy" }));
    void postJson<{ findings: { severity: string }[]; demo: boolean }>("/api/review", {
      files: viewed.changes.map((c) => ({ path: c.path, content: c.after })),
      platform: project.platform,
      ...style,
    }).then((r) =>
      setReviews((prev) => ({
        ...prev,
        [reviewKey]: r.ok ? { highs: r.data.findings.filter((f) => f.severity === "high").length, total: r.data.findings.length, demo: r.data.demo } : "error",
      })),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reviewKey]);

  function updateStep(id: string, patch: Partial<AgentStep>) {
    update(project.id, (p) => ({ run: p.run && { ...p.run, steps: p.run.steps.map((s) => (s.id === id ? { ...s, ...patch } : s)) } }));
  }

  async function start() {
    const s = cleanSpec(spec);
    if (s.goal.length < 5) return setError("Write the goal first: one sentence about what the user can do.");
    setBusy("plan");
    setError("");
    const r = await postJson<{ steps: { title: string; why: string; covers: number[] }[]; demo: boolean }>("/api/agent", {
      action: "plan",
      spec: s,
      platform: project.platform,
      appName: project.name,
      files: project.files.map((f) => f.path),
      ...style,
    });
    setBusy(null);
    if (!r.ok) return setError(r.error);
    const at = new Date().toISOString();
    const planned: AgentStep[] = [
      { id: newId(), title: "Read project and spec", why: `Read ${project.files.length} files and your spec.`, covers: [], status: "done", changes: [], explain: "", tests: [], acceptedAt: at, ...(r.data.demo ? { demo: true } : {}) },
      ...r.data.steps.map((st): AgentStep => ({ id: newId(), title: st.title, why: st.why, covers: st.covers, status: "next", changes: [], explain: "", tests: [] })),
    ];
    genRef.current = null;
    setViewId(null);
    update(project.id, (p) => ({ spec: s, run: { spec: s, steps: planned, startedAt: at }, status: p.status === "idea" ? "building" : p.status }));
  }

  async function generate(step: AgentStep, change?: string) {
    if (!run) return;
    setBusy("step");
    setError("");
    const index = steps.findIndex((s) => s.id === step.id);
    const decisions = steps.filter((s) => s.question?.answer).map((s) => `${s.question?.text} → ${s.question?.answer}`);
    const r = await postJson<StepReply>("/api/agent", {
      action: "step",
      spec: run.spec,
      platform: project.platform,
      appName: project.name,
      step: { title: step.title, why: step.why, covers: step.covers, index, total: steps.length - 1 },
      files: project.files,
      feedback: change ?? "",
      decisions,
      ...style,
    });
    setBusy(null);
    if (!r.ok) return setError(r.error);
    const at = new Date().toISOString();
    update(project.id, (p) => {
      const content = new Map(p.files.map((f) => [f.path, f.content]));
      const changes = r.data.changes
        .map((c) => ({ path: c.path, before: content.get(c.path) ?? null, after: c.content }))
        .filter((c) => c.before !== c.after)
        // Changes to existing files first: they show what really changed.
        .sort((a, b) => Number(a.before === null) - Number(b.before === null));
      return {
        run: p.run && {
          ...p.run,
          steps: p.run.steps.map((s) =>
            s.id === step.id
              ? {
                  id: s.id,
                  title: s.title,
                  why: s.why,
                  covers: s.covers,
                  status: "ready" as const,
                  changes,
                  explain: r.data.explain,
                  tests: r.data.tests,
                  ...(r.data.question ? { question: r.data.question } : {}),
                  ...(change ? { feedback: change } : {}),
                  generatedAt: at,
                  ...(r.data.demo ? { demo: true } : {}),
                }
              : s,
          ),
        },
      };
    });
  }

  async function check(step: AgentStep, text: string) {
    if (text.trim().length < 3) return setError("Write (or say) what the change does first.");
    setBusy("check");
    setError("");
    const r = await postJson<{ correct: boolean; gap: string; feedback: string; demo: boolean }>("/api/agent", {
      action: "check",
      explanation: text.trim(),
      step: { title: step.title, explain: step.explain },
      diff: stepDiffText(step),
      ...style,
    });
    setBusy(null);
    if (!r.ok) return setError(r.error);
    setCheckNote(r.data.feedback);
    updateStep(step.id, { explanation: text.trim(), check: { correct: r.data.correct, gap: r.data.gap } });
  }

  function accept(step: AgentStep) {
    const at = new Date().toISOString();
    update(project.id, (p) => {
      const files = [...p.files];
      const undo = step.changes.map((c) => ({ path: c.path, content: files.find((f) => f.path === c.path)?.content ?? null }));
      for (const c of step.changes) {
        const i = files.findIndex((f) => f.path === c.path);
        if (i >= 0) files[i] = { path: c.path, content: c.after };
        else files.push({ path: c.path, content: c.after });
      }
      return { files, run: p.run && { ...p.run, steps: p.run.steps.map((s) => (s.id === step.id ? { ...s, status: "done" as const, acceptedAt: at, undo } : s)) } };
    });
    if (step.check?.correct && step.changes.length) {
      award("agent", `Accepted and explained “${step.title}” (${project.name})`, { key: `agent:${project.id}:${step.id}` });
    }
    genRef.current = null;
    setViewId(null);
  }

  function reject(step: AgentStep) {
    updateStep(step.id, { status: "rejected", changes: [] });
    genRef.current = null;
    setViewId(null);
  }

  function retry(step: AgentStep) {
    updateStep(step.id, { status: "next", changes: [] });
    genRef.current = null;
    setViewId(null);
  }

  function undoAccepted(step: AgentStep) {
    const later = steps.filter(
      (s) => s.id !== step.id && s.status === "done" && (s.acceptedAt ?? "") > (step.acceptedAt ?? "") && s.changes.some((c) => step.changes.some((d) => d.path === c.path)),
    );
    const msg = later.length
      ? `Undo “${step.title}”? Later steps also changed these files, so their changes in these files will be undone too.`
      : `Undo “${step.title}”? Your files go back to how they were before this change.`;
    if (!window.confirm(msg)) return;
    update(project.id, (p) => {
      let files = [...p.files];
      for (const u of step.undo ?? []) {
        if (u.content === null) files = files.filter((f) => f.path !== u.path);
        else {
          const i = files.findIndex((f) => f.path === u.path);
          if (i >= 0) files[i] = { path: u.path, content: u.content };
          else files.push({ path: u.path, content: u.content });
        }
      }
      return { files, run: p.run && { ...p.run, steps: p.run.steps.map((s) => (s.id === step.id ? { ...s, status: "undone" as const } : s)) } };
    });
  }

  function startOver() {
    if (run && steps.some((s) => s.status === "ready" || s.status === "next")) {
      if (!window.confirm("Edit the spec and start over? Steps not accepted yet are dropped. Changes you accepted stay in your files.")) return;
    }
    setSpec({ ...shownSpec, doneWhen: [...shownSpec.doneWhen] });
    update(project.id, { run: null });
    genRef.current = null;
    setViewId(null);
  }

  const explainSimply = (step: AgentStep) =>
    tutor.open({
      question: "Explain this change simply: what does it do, and why might the AI have done it this way?",
      context: `Project: ${project.name} (${PLATFORMS[project.platform].name})\nStep: ${step.title}\nAgent's summary: ${step.explain}\n\nChange:\n${stepDiffText(step)}`,
    });

  const quizMe = (step: AgentStep) =>
    tutor.open({
      question: "Quiz me: ask me one short question about this change, then check my answer.",
      context: `Step: ${step.title}\nAgent's summary: ${step.explain}\n\nChange:\n${stepDiffText(step)}`,
    });

  const position = current ? steps.indexOf(current) + 1 : steps.length;
  const allDone = run && !current;
  const statusText = !run
    ? "Waiting for your spec"
    : busy === "step"
      ? `Step ${position} of ${steps.length} · the AI is writing code…`
      : current?.status === "ready"
        ? `Step ${position} of ${steps.length} · waiting for you`
        : allDone
          ? `All ${steps.length} steps finished`
          : `Step ${position} of ${steps.length}`;
  const review = reviewKey ? reviews[reviewKey] : undefined;
  const needsExplain = (s: AgentStep) => mode === "learn" || isSensitive(s);
  const anyDemo = steps.some((s) => s.demo) || score?.demo;

  // ---------- pieces ----------

  const scoreChip = score ? (
    <Chip size="sm" variant="soft" color={scoreColor(score.score)}>
      <Chip.Label>Clear: {score.score}/100</Chip.Label>
    </Chip>
  ) : scoring ? (
    <Spinner size="sm" />
  ) : null;

  const specCard = (
    <section className={`${card} flex-[1_1_270px]`} aria-labelledby="agent-step1">
      <div className="flex items-center justify-between gap-2">
        <h2 id="agent-step1" className="text-base font-semibold">1 · Tell the AI what to build</h2>
        {scoreChip}
      </div>

      {run ? (
        <>
          <div className="flex flex-col gap-1">
            <span className={lbl}>Goal</span>
            <p className="text-sm leading-normal">{run.spec.goal}</p>
          </div>
          {run.spec.doneWhen.length > 0 && (
            <div className="flex flex-col gap-1.5">
              <span className={lbl}>Done when</span>
              <ul className="flex flex-col gap-1.5">
                {run.spec.doneWhen.map((d, i) => (
                  <li key={i} className="flex gap-2 text-sm leading-snug">
                    {criteriaDone.has(i) ? (
                      <CircleCheck className="mt-px size-4 shrink-0 text-success-soft-foreground" aria-label="Done" />
                    ) : (
                      <Circle className="mt-px size-4 shrink-0 text-muted" aria-label="Not done yet" />
                    )}
                    {d}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {run.spec.rules && (
            <div className="flex flex-col gap-1">
              <span className={lbl}>Rules for the AI</span>
              <p className="text-sm leading-normal">{run.spec.rules}</p>
            </div>
          )}
        </>
      ) : wizard ? (
        <QuickQuestions
          value={wizard}
          onChange={setWizard}
          onCancel={() => setWizard(null)}
          onDone={() => {
            const what = wizard.what.trim().replace(/[.]$/, "");
            setSpec({
              goal: what ? (/^(let|help|make|show|allow)\b/i.test(what) ? `${what[0].toUpperCase()}${what.slice(1)}.` : `Let users ${what[0].toLowerCase()}${what.slice(1)}.`) : spec.goal,
              doneWhen: wizard.checks.split("\n").map((l) => l.replace(/^[-*•\d.)\s]+/, "").trim()).filter(Boolean).slice(0, 8),
              rules: wizard.rules.trim(),
            });
            setWizard(null);
          }}
        />
      ) : (
        <>
          <button
            type="button"
            onClick={() => setWizard({ what: "", checks: "", rules: spec.rules || "No new packages without asking · no secrets in the app" })}
            className="flex min-h-12 items-center gap-2.5 rounded-[14px] bg-accent-soft px-3.5 text-left text-sm font-semibold text-accent-soft-foreground hover:bg-accent-soft-hover"
          >
            <MessageCircleMore className="size-[18px] shrink-0" aria-hidden />
            Not sure how? Answer 3 quick questions
          </button>
          <div className="flex flex-col gap-1">
            <label htmlFor="spec-goal" className={lbl}>Goal</label>
            <textarea
              id="spec-goal"
              rows={2}
              maxLength={600}
              value={spec.goal}
              onChange={(e) => setSpec((s) => ({ ...s, goal: e.target.value }))}
              placeholder="e.g. Let travellers save a trip plan and open it without internet."
              className={`${field} resize-y`}
            />
          </div>
          <fieldset className="flex flex-col gap-1.5">
            <legend className={`${lbl} mb-1.5`}>Done when</legend>
            {spec.doneWhen.map((d, i) => (
              <div key={i} className="flex items-center gap-1.5">
                <Circle className="size-4 shrink-0 text-muted" aria-hidden />
                <label htmlFor={`spec-done-${i}`} className="sr-only">Done when item {i + 1}</label>
                <input
                  id={`spec-done-${i}`}
                  value={d}
                  maxLength={200}
                  onChange={(e) => setSpec((s) => ({ ...s, doneWhen: s.doneWhen.map((x, j) => (j === i ? e.target.value : x)) }))}
                  className={`${field} py-2`}
                />
                <button
                  type="button"
                  aria-label={`Remove item ${i + 1}`}
                  onClick={() => setSpec((s) => ({ ...s, doneWhen: s.doneWhen.filter((_, j) => j !== i) }))}
                  className="grid size-9 shrink-0 place-items-center rounded-full text-muted hover:bg-danger-soft hover:text-danger"
                >
                  <X className="size-4" aria-hidden />
                </button>
              </div>
            ))}
            {spec.doneWhen.length < 8 && (
              <button
                type="button"
                onClick={() => setSpec((s) => ({ ...s, doneWhen: [...s.doneWhen, ""] }))}
                className="inline-flex h-9 w-fit items-center gap-1.5 rounded-full px-2 text-sm font-medium text-accent hover:bg-accent-soft"
              >
                <Plus className="size-4" aria-hidden /> Add something you can check
              </button>
            )}
          </fieldset>
          <div className="flex flex-col gap-1">
            <label htmlFor="spec-rules" className={lbl}>Rules for the AI</label>
            <textarea
              id="spec-rules"
              rows={2}
              maxLength={600}
              value={spec.rules}
              onChange={(e) => setSpec((s) => ({ ...s, rules: e.target.value }))}
              placeholder="e.g. No new packages without asking · no secrets in the app"
              className={`${field} resize-y`}
            />
          </div>
        </>
      )}

      {score?.tip && !wizard && (
        <p className="flex items-start gap-2 rounded-[14px] bg-warning-soft p-3 text-[13px] leading-normal text-warning-soft-foreground" aria-live="polite">
          <Lightbulb className="size-[18px] shrink-0" aria-hidden />
          <span>Tip: {score.tip}</span>
        </p>
      )}
      {score?.demo && score.parts.length > 0 && !run && !wizard && (
        <details className="text-xs text-muted">
          <summary className="cursor-pointer">How the demo scores this</summary>
          <ul className="mt-1.5 flex flex-col gap-0.5">
            {score.parts.map((p) => (
              <li key={p.label} className="flex justify-between gap-2"><span>{p.label}</span><span>{p.points}/{p.max}</span></li>
            ))}
          </ul>
        </details>
      )}

      {!wizard &&
        (run ? (
          <button type="button" onClick={startOver} className={buttonVariants({ variant: "outline" })}>
            <RotateCcw className="size-4" aria-hidden /> {allDone ? "Plan the next change" : "Edit spec and start over"}
          </button>
        ) : (
          <button type="button" onClick={start} disabled={busy === "plan"} className={buttonVariants({ variant: "primary" })}>
            {busy === "plan" && <Spinner size="sm" color="current" />}
            {busy === "plan" ? "Planning steps…" : "Start building"}
          </button>
        ))}
    </section>
  );

  const stepList = (
    <ol className="flex flex-col gap-1" aria-label="Agent steps">
      {steps.map((s) => {
        const isCurrent = s.id === current?.id;
        const meta =
          s.status === "done"
            ? { icon: <CircleCheck className="size-[18px] text-success-soft-foreground" aria-hidden />, label: "Done" }
            : s.status === "ready"
              ? { icon: <CirclePlay className="size-[18px] text-accent" aria-hidden />, label: "Needs approval" }
              : s.status === "rejected"
                ? { icon: <CircleSlash className="size-[18px] text-muted" aria-hidden />, label: "Rejected" }
                : s.status === "undone"
                  ? { icon: <RotateCcw className="size-[18px] text-muted" aria-hidden />, label: "Undone" }
                  : isCurrent && busy === "step"
                    ? { icon: <Spinner size="sm" />, label: "Writing…" }
                    : { icon: <Circle className="size-[18px] text-muted" aria-hidden />, label: "Next" };
        const selected = viewed?.id === s.id;
        return (
          <li key={s.id}>
            <button
              type="button"
              aria-current={selected ? "step" : undefined}
              onClick={() => setViewId(s.id)}
              className={`flex min-h-9 w-full items-center gap-2.5 rounded-xl px-1.5 text-left text-sm ${selected ? "bg-accent-soft/60" : "hover:bg-surface-secondary"}`}
            >
              <span className="flex shrink-0">{meta.icon}</span>
              <span className={`min-w-0 flex-1 ${s.status === "ready" || (isCurrent && s.status === "next") ? "font-semibold" : ""}`}>{s.title}</span>
              <span className="shrink-0 text-[13px] text-muted">{meta.label}</span>
            </button>
          </li>
        );
      })}
    </ol>
  );

  const changeActions = (s: AgentStep) => (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => explainSimply(s)} className={buttonVariants({ size: "sm", variant: "tertiary" })}>Explain simply</button>
        {s.status === "ready" && (
          <>
            <button type="button" aria-expanded={feedback !== null} onClick={() => setFeedback(feedback === null ? "" : null)} className={buttonVariants({ size: "sm", variant: "outline" })}>
              Ask for a change
            </button>
            <button type="button" onClick={() => reject(s)} className={buttonVariants({ size: "sm", variant: "danger-soft" })}>Undo this</button>
          </>
        )}
        {s.status === "done" && s.changes.length > 0 && (
          <button type="button" onClick={() => undoAccepted(s)} className={buttonVariants({ size: "sm", variant: "danger-soft" })}>Undo accepted change</button>
        )}
      </div>
      {feedback !== null && s.status === "ready" && (
        <form
          className="flex flex-col gap-2 rounded-2xl bg-surface-secondary p-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (feedback.trim().length < 3) return;
            void generate(s, feedback.trim());
            setFeedback(null);
          }}
        >
          <label htmlFor="agent-feedback" className="text-sm font-medium">What should the AI change?</label>
          <textarea id="agent-feedback" rows={2} maxLength={600} value={feedback} onChange={(e) => setFeedback(e.target.value)} placeholder="e.g. Use a clearer name for the function" className={`${field} bg-surface`} />
          <div className="flex gap-2">
            <button type="submit" disabled={feedback.trim().length < 3 || busy !== null} className={buttonVariants({ size: "sm", variant: "primary" })}>Send to the AI</button>
            <button type="button" onClick={() => setFeedback(null)} className={buttonVariants({ size: "sm", variant: "ghost" })}>Cancel</button>
          </div>
        </form>
      )}
    </div>
  );

  const changeCard = (
    <section className={`${card} flex-[2_1_360px]`} aria-labelledby="agent-step2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="agent-step2" className="text-base font-semibold">2 · See what the AI changed</h2>
        <span className="text-[13px] text-muted" aria-live="polite">{statusText}</span>
      </div>
      {!run ? (
        <p className="rounded-2xl border border-dashed border-separator px-4 py-8 text-center text-sm text-muted">
          Write your spec and press <strong>Start building</strong>. The AI splits it into small steps and changes your project&apos;s files one step at a time — you check each change here.
        </p>
      ) : (
        <>
          {stepList}
          {viewed && viewed.changes.length > 0 ? (
            <>
              {viewed.changes.map((c) => (
                <DiffView key={c.path} path={c.path} before={c.before} after={viewed.status === "undone" ? c.before ?? "" : c.after} />
              ))}
              <DiffLegend>{viewed.explain && <span>In plain words: {viewed.explain}</span>}</DiffLegend>
              {viewed.question && (
                <div className="flex flex-col gap-2 rounded-2xl bg-warning-soft p-3 text-sm">
                  <p className="flex items-center gap-2 font-medium text-warning-soft-foreground">
                    <CircleAlert className="size-[18px] shrink-0" aria-hidden /> The agent asks: {viewed.question.text}
                  </p>
                  <div role="group" aria-label={viewed.question.text} className="flex flex-wrap gap-2">
                    {viewed.question.options.map((o) => (
                      <button
                        key={o}
                        type="button"
                        aria-pressed={viewed.question?.answer === o}
                        disabled={viewed.status !== "ready"}
                        onClick={() => updateStep(viewed.id, { question: viewed.question && { ...viewed.question, answer: o } })}
                        className={`min-h-9 rounded-full border px-3.5 text-[13px] font-medium ${viewed.question?.answer === o ? "border-accent bg-accent text-white" : "border-separator bg-surface"}`}
                      >
                        {o}
                      </button>
                    ))}
                  </div>
                  <span className="text-xs text-muted">Your answer is sent to the agent for the next steps.</span>
                </div>
              )}
              {changeActions(viewed)}
            </>
          ) : viewed?.status === "ready" ? (
            <p className="rounded-2xl bg-surface-secondary px-4 py-3 text-sm">
              The AI found nothing to change for this step. {viewed.explain}
              <span className="mt-2 flex gap-2">
                <button type="button" onClick={() => accept(viewed)} className={buttonVariants({ size: "sm", variant: "primary" })}>Mark as done</button>
              </span>
            </p>
          ) : viewed?.status === "rejected" ? (
            <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-surface-secondary px-4 py-3 text-sm">
              <span className="flex-1">You rejected this step. Nothing in your files changed.</span>
              <button type="button" onClick={() => retry(viewed)} className={buttonVariants({ size: "sm", variant: "outline" })}>Try this step again</button>
            </div>
          ) : busy === "step" ? (
            <div className="flex items-center gap-3 rounded-2xl bg-surface-secondary px-4 py-6 text-sm text-muted">
              <Spinner size="sm" /> The AI is writing the code for “{current?.title}”…
            </div>
          ) : allDone ? (
            <div className="flex flex-col gap-3 rounded-2xl bg-success-soft px-4 py-4 text-sm text-success-soft-foreground">
              <p className="font-semibold">All steps are finished.</p>
              <p>Accepted changes are saved in your project&apos;s files. Check them in the code view, then run an AI code review of the whole project.</p>
              <div className="flex flex-wrap gap-2">
                <Link href={`/build?tab=code&project=${encodeURIComponent(project.id)}`} className={buttonVariants({ size: "sm", variant: "secondary" })}>Open the code</Link>
                <Link href={`/projects/${project.id}`} className={buttonVariants({ size: "sm", variant: "secondary" })}>Review the project</Link>
              </div>
            </div>
          ) : null}
          {viewed?.demo && <DemoBadge>{demoNote}. The demo agent writes a small, honest template from your spec — not a full feature.</DemoBadge>}
        </>
      )}
    </section>
  );

  const explainBox = (s: AgentStep, idPrefix: string) => (
    <ExplainBox
      idPrefix={idPrefix}
      step={s}
      value={explanation}
      onChange={setExplanation}
      busy={busy === "check"}
      note={checkNote}
      onCheck={() => check(s, explanation)}
      language={settings.language}
    />
  );

  const checkCard = (
    <section className={`${card} flex-[1_1_270px]`} aria-labelledby="agent-step3">
      {viewed && viewed.status === "ready" && !needsExplain(viewed) ? (
        <>
          <h2 id="agent-step3" className="text-base font-semibold">3 · Quick check</h2>
          <p className="text-sm leading-relaxed text-muted">
            Small changes are accepted without the explain step. Anything touching data, payments or security still waits for you to explain it.
          </p>
          <button type="button" onClick={() => accept(viewed)} className={buttonVariants({ variant: "primary" })}>Accept change</button>
          <p className="text-xs text-muted">Quick accepts don&apos;t earn XP and count as “not explained” in the ownership meter.</p>
        </>
      ) : (
        <>
          <h2 id="agent-step3" className="text-base font-semibold">3 · Check you understand</h2>
          {viewed && (viewed.status === "ready" || viewed.status === "done") && viewed.changes.length > 0 ? (
            <>
              {mode === "fast" && viewed.status === "ready" && (
                <p className="rounded-xl bg-warning-soft px-3 py-2 text-[13px] text-warning-soft-foreground">This change touches sensitive code, so it waits for you to explain it.</p>
              )}
              {explainBox(viewed, "desk")}
              {viewed.status === "ready" ? (
                <button
                  type="button"
                  onClick={() => accept(viewed)}
                  disabled={!viewed.check}
                  className={buttonVariants({ variant: "primary" })}
                >
                  {viewed.check?.correct ? "Accept change · +30 XP" : "Accept change"}
                </button>
              ) : (
                <p className="text-sm text-muted">Accepted {ago(viewed.acceptedAt, now)}.</p>
              )}
              {viewed.status === "ready" && !viewed.check && <p className="text-xs text-muted">Check your explanation first. A correct one earns 30 XP.</p>}
            </>
          ) : (
            <p className="text-sm leading-relaxed text-muted">
              When the AI has made a change, say in one or two sentences what it does. Short and simple is fine — you can also say it out loud.
            </p>
          )}
        </>
      )}

      <div className="flex flex-col gap-2.5 border-t border-separator pt-3.5">
        <span className={lbl}>Checks</span>
        <div className="flex justify-between gap-3 text-sm">
          <span>Tests</span>
          <strong className="text-right">{viewed?.tests.length ? `${viewed.tests.length} written · not run here` : "—"}</strong>
        </div>
        {viewed && viewed.tests.length > 0 && (
          <details className="text-[13px] text-muted">
            <summary className="cursor-pointer">Tests the AI wrote for this step</summary>
            <ul className="ml-4 mt-1 list-disc">
              {viewed.tests.map((t, i) => <li key={i}>{t}</li>)}
            </ul>
            <p className="mt-1">We can&apos;t run tests in the browser. Run them in your IDE or with the test step.</p>
          </details>
        )}
        <div className="flex justify-between gap-3 text-sm">
          <span>AI review</span>
          <strong className={review && typeof review === "object" && review.highs ? "text-danger" : ""}>
            {!review ? "—" : review === "busy" ? "Checking…" : review === "error" ? "Couldn't check" : review.highs ? `${review.highs} high issue${review.highs > 1 ? "s" : ""}` : "No high issues"}
          </strong>
        </div>
        <ProgressBar value={own ?? 0} size="sm" color="success" aria-label="Code you can explain">
          <Label className="text-sm">Code you can explain</Label>
          <ProgressBar.Output className="text-sm">{own === null ? "—" : `${own}%`}</ProgressBar.Output>
          <ProgressBar.Track>
            <ProgressBar.Fill />
          </ProgressBar.Track>
        </ProgressBar>
        <span className="text-[13px] text-muted">Ownership meter: we track understanding, not who typed it.</span>
      </div>
    </section>
  );

  const ready = current?.status === "ready" ? current : undefined;

  return (
    <>
      {error && (
        <div className="flex flex-wrap items-center gap-3">
          <ErrorBox>{error}</ErrorBox>
          {run && current?.status === "next" && (
            <button type="button" onClick={() => { setError(""); genRef.current = null; }} className={buttonVariants({ size: "sm", variant: "outline" })}>
              Try again
            </button>
          )}
        </div>
      )}
      {anyDemo && !run && <DemoBadge>{demoNote}. The clarity score uses simple, visible rules.</DemoBadge>}

      {ready && (
        <MobileReview
          project={project}
          step={ready}
          steps={steps}
          criteriaDone={criteriaDone.size}
          criteriaTotal={run?.spec.doneWhen.length ?? 0}
          mode={mode}
          explainBox={needsExplain(ready) ? explainBox(ready, "phone") : null}
          canApprove={!needsExplain(ready) || Boolean(ready.check)}
          busy={busy !== null}
          onAnswer={(a) => updateStep(ready.id, { question: ready.question && { ...ready.question, answer: a } })}
          onApprove={() => accept(ready)}
          onChange={(text) => void generate(ready, text)}
          onReject={() => reject(ready)}
          onQuiz={() => quizMe(ready)}
          onDictate={(t) => setExplanation((e) => (e ? `${e} ${t}` : t))}
          language={settings.language}
        />
      )}

      <div className={`flex-wrap items-stretch gap-4 ${ready ? "hidden md:flex" : "flex"}`}>
        {specCard}
        {changeCard}
        {checkCard}
      </div>

      <div className={`flex-wrap gap-4 ${ready ? "hidden md:flex" : "flex"}`}>
        {TIPS.map(({ icon: Icon, t, d }) => (
          <div key={t} className="flex min-w-0 flex-[1_1_260px] items-start gap-3 rounded-[20px] bg-surface p-4 shadow-[var(--shadow-xs)]">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent-soft-foreground">
              <Icon className="size-5" aria-hidden />
            </span>
            <div>
              <p className="text-sm font-semibold">{t}</p>
              <p className="text-[13px] leading-normal text-muted">{d}</p>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}

function ExplainBox({
  idPrefix,
  step,
  value,
  onChange,
  busy,
  note,
  onCheck,
  language,
}: {
  idPrefix: string;
  step: AgentStep;
  value: string;
  onChange: (v: string) => void;
  busy: boolean;
  note: string;
  onCheck: () => void;
  language: "en" | "km";
}) {
  const dict = useDictation((t) => onChange(value ? `${value} ${t}` : t), language);
  const id = `${idPrefix}-why`;
  return (
    <>
      <p className="text-sm leading-relaxed text-muted">In one or two sentences, say what the change does. Short and simple is fine — you can also say it out loud.</p>
      <label htmlFor={id} className={lbl}>Your explanation</label>
      <div className="relative">
        <textarea
          id={id}
          rows={4}
          maxLength={1500}
          value={value}
          readOnly={step.status === "done"}
          onChange={(e) => onChange(e.target.value)}
          placeholder="It adds… so that…"
          className={`${field} resize-none pr-12`}
        />
        {dict.supported && step.status !== "done" && (
          <button
            type="button"
            onClick={dict.toggle}
            aria-pressed={dict.listening}
            aria-label={dict.listening ? "Stop listening" : "Say it out loud"}
            className={`absolute bottom-2 right-2 grid size-9 place-items-center rounded-full ${dict.listening ? "bg-danger text-white" : "bg-surface text-foreground shadow-[var(--shadow-xs)]"}`}
          >
            <Mic className="size-4" aria-hidden />
          </button>
        )}
      </div>
      {step.check ? (
        <p className={`flex items-start gap-2 text-sm font-medium ${step.check.correct ? "text-success-soft-foreground" : "text-warning-soft-foreground"}`} aria-live="polite">
          {step.check.correct ? <CircleCheck className="mt-px size-[18px] shrink-0" aria-hidden /> : <CircleAlert className="mt-px size-[18px] shrink-0" aria-hidden />}
          <span>
            {step.check.correct ? "Correct." : "Not quite yet."}
            {step.check.gap ? ` One gap: ${step.check.gap}` : step.check.correct ? " Nicely explained." : ""}
            {note && <span className="block font-normal text-muted">{note}</span>}
          </span>
        </p>
      ) : null}
      {step.status === "ready" && (
        <button type="button" onClick={onCheck} disabled={busy || value.trim().length < 3} className={buttonVariants({ variant: step.check ? "outline" : "secondary" })}>
          {busy && <Spinner size="sm" color="current" />}
          {step.check ? "Check again" : "Check my answer"}
        </button>
      )}
    </>
  );
}

function QuickQuestions({
  value,
  onChange,
  onDone,
  onCancel,
}: {
  value: { what: string; checks: string; rules: string };
  onChange: (v: { what: string; checks: string; rules: string }) => void;
  onDone: () => void;
  onCancel: () => void;
}) {
  const RULES = ["No new packages without asking", "No secrets in the app", "Keep the current folder structure", "Show a friendly message for errors"];
  const has = (r: string) => value.rules.toLowerCase().includes(r.toLowerCase());
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (value.what.trim().length >= 5) onDone();
      }}
    >
      <div className="flex flex-col gap-1">
        <label htmlFor="q-what" className="text-sm font-semibold">1. What should the user be able to do?</label>
        <input id="q-what" autoFocus value={value.what} maxLength={300} onChange={(e) => onChange({ ...value, what: e.target.value })} placeholder="e.g. save a trip plan and open it without internet" className={field} />
      </div>
      <div className="flex flex-col gap-1">
        <label htmlFor="q-checks" className="text-sm font-semibold">2. How will you know it works?</label>
        <span id="q-checks-hint" className="text-xs text-muted">2–4 things you could check by hand, one per line. Include what happens when something goes wrong.</span>
        <textarea
          id="q-checks"
          aria-describedby="q-checks-hint"
          rows={4}
          value={value.checks}
          onChange={(e) => onChange({ ...value, checks: e.target.value })}
          placeholder={"Saved trips open in airplane mode\nA badge shows \"Offline copy\"\nA message shows when the phone is full"}
          className={`${field} resize-y`}
        />
      </div>
      <fieldset className="flex flex-col gap-1.5">
        <legend className="mb-1 text-sm font-semibold">3. What must the AI not do?</legend>
        <div className="flex flex-wrap gap-1.5">
          {RULES.map((r) => (
            <button
              key={r}
              type="button"
              aria-pressed={has(r)}
              onClick={() =>
                onChange({
                  ...value,
                  rules: has(r)
                    ? value.rules.split(" · ").filter((x) => x.toLowerCase() !== r.toLowerCase()).join(" · ")
                    : [value.rules.trim(), r].filter(Boolean).join(" · "),
                })
              }
              className={`min-h-9 rounded-full border px-3 text-xs font-medium ${has(r) ? "border-accent bg-accent-soft text-accent-soft-foreground" : "border-separator hover:bg-surface-secondary"}`}
            >
              {r}
            </button>
          ))}
        </div>
        <label htmlFor="q-rules" className="sr-only">Rules for the AI</label>
        <input id="q-rules" value={value.rules} maxLength={600} onChange={(e) => onChange({ ...value, rules: e.target.value })} className={field} />
      </fieldset>
      <div className="flex gap-2">
        <button type="submit" disabled={value.what.trim().length < 5} className={buttonVariants({ variant: "primary" })}>Fill my spec</button>
        <button type="button" onClick={onCancel} className={buttonVariants({ variant: "ghost" })}>Cancel</button>
      </div>
    </form>
  );
}

/** Phone layout for reviewing the agent's work (design board 13). */
function MobileReview({
  project,
  step,
  steps,
  criteriaDone,
  criteriaTotal,
  mode,
  explainBox,
  canApprove,
  busy,
  onAnswer,
  onApprove,
  onChange,
  onReject,
  onQuiz,
  onDictate,
  language,
}: {
  project: Project;
  step: AgentStep;
  steps: AgentStep[];
  criteriaDone: number;
  criteriaTotal: number;
  mode: AgentMode;
  explainBox: React.ReactNode;
  canApprove: boolean;
  busy: boolean;
  onAnswer: (a: string) => void;
  onApprove: () => void;
  onChange: (text: string) => void;
  onReject: () => void;
  onQuiz: () => void;
  onDictate: (t: string) => void;
  language: "en" | "km";
}) {
  const [asking, setAsking] = useState(false);
  const [text, setText] = useState("");
  const [showAll, setShowAll] = useState(false);
  const stats = useMemo(() => stepStats(step), [step]);
  const dict = useDictation(onDictate, language);
  const first = step.changes[0];
  const index = steps.indexOf(step) + 1;
  const explainer = [step.explain, step.why].filter(Boolean).join(" ");

  return (
    <div className="flex flex-col gap-3.5 md:hidden">
      <div className="flex items-center gap-2.5">
        <Link href={`/projects/${project.id}`} aria-label="Back to project" className="grid size-11 shrink-0 place-items-center rounded-full bg-surface shadow-[var(--shadow-sm)]">
          <ChevronLeft className="size-5" aria-hidden />
        </Link>
        <div className="min-w-0 flex-1">
          <p className="text-base font-bold">Agent finished</p>
          <p className="truncate text-xs text-muted">Step {index} of {steps.length} · ready {ago(step.generatedAt)}</p>
        </div>
        <Chip size="sm" variant="soft" color={step.tests.length ? "success" : "default"}>
          <Chip.Label>{step.tests.length ? `${step.tests.length} tests written` : "No tests"}</Chip.Label>
        </Chip>
      </div>

      <div className="flex flex-col gap-2.5 rounded-[20px] bg-surface p-4 shadow-[var(--shadow-xs)]">
        <p className="text-[17px] font-bold leading-snug">{step.title}</p>
        {criteriaTotal > 0 && (
          <p className="flex items-center gap-2.5 text-sm"><CircleCheck className="size-[18px] text-success-soft-foreground" aria-hidden />{criteriaDone} of {criteriaTotal} spec items done</p>
        )}
        <p className="flex items-center gap-2.5 text-sm"><FileCode className="size-[18px] text-muted" aria-hidden />{step.changes.length} file{step.changes.length === 1 ? "" : "s"} · +{stats.added} −{stats.removed} lines</p>
        {step.question && !step.question.answer && (
          <p className="flex items-center gap-2.5 text-sm"><CircleAlert className="size-[18px] shrink-0 text-warning-soft-foreground" aria-hidden />1 question for you: {step.question.text}</p>
        )}
      </div>

      {first &&
        (showAll ? (
          step.changes.map((c) => <DiffView key={c.path} path={c.path} before={c.before} after={c.after} small label={c.path.split("/").pop()} />)
        ) : (
          <div>
            <DiffView path={first.path} before={first.before} after={first.after} small maxChanged={4} label={first.path.split("/").pop()} />
            {step.changes.length > 1 && (
              <button type="button" onClick={() => setShowAll(true)} className="mt-1 min-h-11 text-sm font-medium text-accent">
                Show all {step.changes.length} files
              </button>
            )}
          </div>
        ))}

      <div className="flex flex-col gap-2 rounded-2xl bg-accent-soft p-3.5 text-accent-soft-foreground">
        <p className="flex items-center gap-2 text-sm font-semibold"><Bot className="size-[18px]" aria-hidden />60-second explainer</p>
        <p className="text-sm leading-normal">{explainer || "The agent didn't add an explanation for this step."}</p>
        <div className="flex gap-2">
          <button type="button" onClick={() => speak(explainer, language)} className={buttonVariants({ size: "sm", variant: "tertiary" })}>
            <Volume2 className="size-4" aria-hidden /> Listen
          </button>
          <button type="button" onClick={onQuiz} className={buttonVariants({ size: "sm", variant: "tertiary" })}>Quiz me</button>
        </div>
      </div>

      {step.question && (
        <div className="flex flex-col gap-2">
          <p className="text-sm font-medium">{step.question.text}</p>
          <div role="group" aria-label={step.question.text} className="flex flex-wrap gap-2">
            {step.question.options.map((o) => (
              <button
                key={o}
                type="button"
                aria-pressed={step.question?.answer === o}
                onClick={() => onAnswer(o)}
                className={`min-h-11 rounded-full border px-4 text-sm font-medium ${step.question?.answer === o ? "border-accent bg-accent-soft text-accent-soft-foreground" : "border-separator bg-surface"}`}
              >
                {o}
              </button>
            ))}
          </div>
          <p className="text-xs text-muted">Your answer is sent to the agent for the next steps.</p>
        </div>
      )}

      {explainBox && <div className="flex flex-col gap-2 rounded-[20px] bg-surface p-4 shadow-[var(--shadow-xs)]">{explainBox}</div>}

      {asking && (
        <form
          className="flex flex-col gap-2 rounded-[20px] bg-surface p-4 shadow-[var(--shadow-xs)]"
          onSubmit={(e) => {
            e.preventDefault();
            if (text.trim().length < 3) return;
            onChange(text.trim());
            setText("");
            setAsking(false);
          }}
        >
          <label htmlFor="phone-change" className="text-sm font-medium">What should the AI change?</label>
          <textarea id="phone-change" rows={2} maxLength={600} value={text} onChange={(e) => setText(e.target.value)} className={field} />
          <div className="flex gap-2">
            <button type="submit" disabled={text.trim().length < 3} className={buttonVariants({ size: "sm", variant: "primary" })}>Send to the AI</button>
            <button type="button" onClick={onReject} className={buttonVariants({ size: "sm", variant: "danger-soft" })}>Reject this step</button>
          </div>
        </form>
      )}

      <div className="-mx-5 flex flex-col gap-2.5 border-t border-separator bg-surface px-5 pb-4 pt-3">
        <div className="flex gap-2">
          {dict.supported && explainBox ? (
            <button
              type="button"
              onClick={dict.toggle}
              aria-pressed={dict.listening}
              aria-label={dict.listening ? "Stop listening" : "Explain by voice"}
              className={`grid size-[52px] shrink-0 place-items-center rounded-full ${dict.listening ? "bg-danger text-white" : "bg-surface-secondary"}`}
            >
              <Ear className="size-[22px]" aria-hidden />
            </button>
          ) : null}
          <button type="button" onClick={() => setAsking((a) => !a)} aria-expanded={asking} className="h-[52px] flex-1 rounded-full bg-surface-secondary text-[15px] font-semibold">
            Ask for changes
          </button>
          <button type="button" onClick={onApprove} disabled={!canApprove || busy} className="h-[52px] flex-1 rounded-full bg-accent text-[15px] font-semibold text-white disabled:opacity-50">
            Approve
          </button>
        </div>
        <span className="text-center text-xs text-muted">
          {canApprove
            ? `Approving applies the change to your project files. You can undo it any time from the step list.${mode === "learn" && step.check?.correct ? " +30 XP" : ""}`
            : "Explain the change first (type or use the ear button), then approve."}
        </span>
      </div>
    </div>
  );
}
