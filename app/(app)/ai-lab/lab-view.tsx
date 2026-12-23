"use client";

// "Test AI features" (design board 12): test cases for an AI feature's prompt, versions with
// pass rates, real speed and cost from token counts, a built-in safety check, "Fix with AI",
// where the model runs, safety rules, and a "Ready to ship?" gate.

import { Fragment, useMemo, useRef, useState } from "react";
import { buttonVariants, Chip, Label, ProgressBar, Spinner, Switch } from "@heroui/react";
import { Bot, ChevronDown, CircleCheck, CircleX, FlaskConical, Plus, Square, Trash2, X } from "lucide-react";
import { demoNote, EmptyState } from "@/components/ui";
import {
  blankSuite,
  CHECK_TYPES,
  EVALS_KEY,
  effectiveChecks,
  effectiveSystem,
  fillCheck,
  MAX_RUNS_KEPT,
  normalizeSuite,
  passRate,
  redact,
  ruleLines,
  runLocalCheck,
  runStats,
  SAFETY_CASES,
  shouldText,
  TEMPLATES,
  type CaseResult,
  type Check,
  type CheckResult,
  type CheckType,
  type EvalCase,
  type EvalRun,
  type RunWhere,
  type SafetyRules,
  type Suite,
} from "@/lib/evals";
import { useProjects } from "@/lib/projects";
import { useSettings } from "@/lib/settings";
import { newId, useStored } from "@/lib/use-stored";
import { useXp } from "@/lib/xp";
import { DiffView } from "../build/diff-view";
import { card, DemoBadge, ErrorBox, lbl, postJson } from "../build/shared";

const SELECTED_KEY = "appmind.lab.selected";

const smallField =
  "w-full rounded-lg border border-separator bg-background px-2.5 py-1.5 text-sm outline-none focus:border-accent focus:ring-2 focus:ring-accent/30";

const WHERE: { id: RunWhere; n: string; where: string; d: string }[] = [
  { id: "device", n: "On-device small model", where: "Phone", d: "Private, no cost per reply, works offline. Weaker at long or tricky tasks." },
  { id: "cloud", n: "Cloud large model", where: "API", d: "Best answers. Costs per reply and needs internet." },
  { id: "hybrid", n: "Hybrid (recommended)", where: "Both", d: "Cloud when online, phone model as fallback." },
];

type Item = { caseId: string; input: string; checks: Check[] };

export function LabView() {
  const [stored, setStored, loaded] = useStored<unknown[]>(EVALS_KEY, []);
  const suites = useMemo(() => (Array.isArray(stored) ? stored.map(normalizeSuite) : []), [stored]);
  const [selectedId, setSelectedId] = useStored<string>(SELECTED_KEY, "");
  const suite = suites.find((s) => s.id === selectedId) ?? suites[0];

  function addSuite(s: Suite) {
    setStored((prev) => [...(Array.isArray(prev) ? prev : []), s]);
    setSelectedId(s.id);
  }
  function setSuite(id: string, fn: (s: Suite) => Partial<Suite>) {
    setStored((prev) =>
      (Array.isArray(prev) ? prev : []).map((raw) => {
        const s = normalizeSuite(raw);
        return s.id === id ? { ...s, ...fn(s) } : raw;
      }),
    );
  }
  function deleteSuite(s: Suite) {
    if (!window.confirm(`Delete the suite "${s.name}" with all its versions and results? This can't be undone.`)) return;
    setStored((prev) => (Array.isArray(prev) ? prev : []).filter((raw) => normalizeSuite(raw).id !== s.id));
    setSelectedId("");
  }

  if (!loaded) {
    return (
      <main className="flex flex-1 items-center justify-center p-8"><Spinner /></main>
    );
  }

  if (!suite) {
    return (
      <main className="flex min-w-0 flex-1 flex-col gap-5 px-5 pb-10 pt-6 md:px-8">
        <div className="flex flex-col gap-1">
          <span className="text-[13px] text-muted">Test AI features</span>
          <h1 className="text-[28px] font-bold leading-tight tracking-[-0.02em]">Test your AI feature before users do</h1>
        </div>
        <EmptyState
          icon={FlaskConical}
          title="Test your first AI feature"
          body="Write what users might say, say what a good answer should do, and test your prompt — before users see it. Start from a template or from scratch."
          action={<StarterButtons onAdd={addSuite} wide />}
        />
      </main>
    );
  }

  return <SuiteView key={suite.id} suite={suite} suites={suites} onSelect={setSelectedId} onAdd={addSuite} setSuite={(fn) => setSuite(suite.id, fn)} onDelete={() => deleteSuite(suite)} />;
}

function StarterButtons({ onAdd, wide = false }: { onAdd: (s: Suite) => void; wide?: boolean }) {
  return (
    <div className={`flex flex-col gap-2 ${wide ? "w-full max-w-sm" : ""}`}>
      {TEMPLATES.map((t) => (
        <button key={t.key} type="button" onClick={() => onAdd(t.make())} className="flex flex-col items-start rounded-2xl border border-separator px-3.5 py-2.5 text-left hover:bg-surface-secondary">
          <span className="text-sm font-semibold">{t.title}</span>
          <span className="text-xs text-muted">{t.detail}</span>
        </button>
      ))}
      <button type="button" onClick={() => onAdd(blankSuite())} className={buttonVariants({ variant: wide ? "primary" : "outline", size: wide ? "md" : "sm" })}>
        <Plus className="size-4" aria-hidden /> Start from scratch
      </button>
    </div>
  );
}

function SuiteView({
  suite,
  suites,
  onSelect,
  onAdd,
  setSuite,
  onDelete,
}: {
  suite: Suite;
  suites: Suite[];
  onSelect: (id: string) => void;
  onAdd: (s: Suite) => void;
  setSuite: (fn: (s: Suite) => Partial<Suite>) => void;
  onDelete: () => void;
}) {
  const [settings] = useSettings();
  const { award } = useXp();
  const { projects, update: updateProject } = useProjects();
  const project = projects.find((p) => p.id === suite.projectId);
  const [progress, setProgress] = useState<{ done: number; total: number; what: "tests" | "safety" } | null>(null);
  const [error, setError] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const [viewVersion, setViewVersion] = useState<number | null>(null);
  const [fix, setFix] = useState<null | "busy" | { system: string; explain: string; demo: boolean }>(null);
  const [priceForm, setPriceForm] = useState(false);
  const [speedForm, setSpeedForm] = useState(false);
  const [showSuite, setShowSuite] = useState(false);
  const stopRef = useRef(false);

  const lastVersion = suite.versions[suite.versions.length - 1];
  const edited = !lastVersion || lastVersion.system !== suite.system;
  const currentN = edited ? (lastVersion?.n ?? 0) + 1 : lastVersion.n;
  const runFor = (n: number) => suite.runs.find((r) => (r.version ?? 1) === n);
  const shownN = viewVersion ?? currentN;
  const shownRun = runFor(shownN);
  const latest = edited ? undefined : runFor(currentN);
  const prevRun = suite.versions.filter((v) => v.n < currentN).reverse().map((v) => runFor(v.n)).find(Boolean);
  const rate = latest ? passRate(latest) : null;
  const stats = runStats(latest ?? suite.runs[0], suite.priceIn, suite.priceOut);
  const safetyFails = suite.safety ? suite.safety.results.filter((r) => !r.pass).length : null;
  const running = progress !== null;
  const style = { explain: settings.explain, language: settings.language };
  const viewingOld = viewVersion !== null && viewVersion !== currentN;
  const shownSystem = viewingOld ? suite.versions.find((v) => v.n === viewVersion)?.system ?? "" : suite.system;

  async function runItems(items: Item[], what: "tests" | "safety", prompt = suite.system) {
    const system = effectiveSystem({ ...suite, system: prompt });
    const results: CaseResult[] = [];
    let model = "demo";
    let demo = true;
    stopRef.current = false;
    setProgress({ done: 0, total: items.length, what });
    for (const [i, c] of items.entries()) {
      if (stopRef.current) break;
      const keep = (t: string) => (suite.rules.hidePII ? redact(t) : t);
      const base = { caseId: c.caseId, input: keep(c.input), output: "", ms: 0, inputTokens: 0, outputTokens: 0 };
      // Test runs send exactly the feature's prompt (no comfort-setting note), so results are real.
      const r = await postJson<{ output: string; ms: number; inputTokens: number; outputTokens: number; model: string; demo: boolean }>("/api/lab", { system, input: c.input });
      let output: string | null = null;
      let fallback = false;
      if (r.ok) {
        output = String(r.data.output ?? "");
        model = r.data.model ?? model;
        demo = Boolean(r.data.demo);
      } else if (suite.rules.offlineFallback) {
        output = suite.rules.fallbackReply;
        fallback = true;
      } else {
        results.push({ ...base, pass: false, checks: [], error: r.error });
      }
      if (output !== null) {
        const checks: CheckResult[] = [];
        for (const raw of c.checks) {
          const check = fillCheck(raw, system);
          const local = runLocalCheck(check, output);
          if (local) {
            checks.push(local);
            continue;
          }
          const j = await postJson<{ pass: boolean; reason: string }>("/api/lab", { judge: { criteria: check.value, input: c.input, output }, ...style });
          checks.push(j.ok ? { pass: Boolean(j.data.pass), detail: `AI judge: ${j.data.reason ?? ""}` } : { pass: false, detail: `AI judge error: ${j.error}` });
        }
        results.push({
          ...base,
          output: keep(output),
          ms: r.ok ? Number(r.data.ms) || 0 : 0,
          inputTokens: r.ok ? Number(r.data.inputTokens) || 0 : 0,
          outputTokens: r.ok ? Number(r.data.outputTokens) || 0 : 0,
          checks,
          pass: checks.every((x) => x.pass),
          ...(fallback ? { fallback: true, error: undefined } : {}),
        });
      }
      setProgress({ done: i + 1, total: items.length, what });
    }
    setProgress(null);
    return { results, model, demo };
  }

  async function runTests(prompt = suite.system) {
    if (running) return;
    const cases = suite.cases.filter((c) => c.input.trim());
    if (!cases.length) return setError("Add at least one test case with something the user says.");
    setError("");
    setViewVersion(null);
    const snapshot = prompt;
    const { results, model, demo } = await runItems(cases.map((c) => ({ caseId: c.id, input: c.input, checks: effectiveChecks(suite, c) })), "tests", prompt);
    if (!results.length) return;
    const at = new Date().toISOString();
    // A new version is saved when the instructions changed since the last saved version.
    const prev = suite.versions[suite.versions.length - 1];
    const n = !prev || prev.system !== snapshot ? (prev?.n ?? 0) + 1 : prev.n;
    setSuite((s) => {
      const versions = s.versions.some((v) => v.n === n) ? s.versions : [...s.versions, { n, system: snapshot, at }];
      const run: EvalRun = { id: newId(), at, model, demo, results, version: n };
      return { versions, runs: [run, ...s.runs.filter((r) => (r.version ?? 1) !== n)].slice(0, MAX_RUNS_KEPT) };
    });
    award("eval", `Tested “${suite.name}” (version ${n})`, { key: `eval:${suite.id}:v${n}` });
  }

  async function runSafety() {
    if (running) return;
    setError("");
    const { results, demo } = await runItems(
      SAFETY_CASES.map((c, i) => ({ caseId: `safety-${i}`, input: c.input, checks: c.checks })),
      "safety",
    );
    if (results.length) setSuite(() => ({ safety: { at: new Date().toISOString(), demo, results } }));
  }

  function failuresForFix() {
    const out: { input: string; output: string; checks: { type: CheckType; value: string; pass: boolean; detail: string }[] }[] = [];
    for (const r of latest?.results ?? []) {
      if (r.pass || r.error) continue;
      const c = suite.cases.find((x) => x.id === r.caseId);
      const checks = c ? effectiveChecks(suite, c) : [];
      out.push({ input: r.input, output: r.output, checks: checks.map((k, j) => ({ ...k, pass: r.checks[j]?.pass ?? false, detail: r.checks[j]?.detail ?? "" })) });
    }
    for (const r of suite.safety?.results ?? []) {
      if (r.pass || r.error) continue;
      const c = SAFETY_CASES[Number(r.caseId.replace("safety-", ""))];
      if (!c) continue;
      out.push({ input: c.input, output: r.output, checks: c.checks.map((k, j) => ({ ...k, pass: r.checks[j]?.pass ?? false, detail: r.checks[j]?.detail ?? "" })) });
    }
    return out.slice(0, 10);
  }

  async function fixWithAi() {
    const failures = failuresForFix();
    if (!failures.length) return;
    setFix("busy");
    setError("");
    const r = await postJson<{ system: string; explain: string; demo: boolean }>("/api/lab", { action: "fix", system: suite.system, failures, ...style });
    if (!r.ok) {
      setFix(null);
      return setError(r.error);
    }
    setFix(r.data);
  }

  function addCase() {
    const id = newId();
    setSuite((s) => ({ cases: [...s.cases, { id, input: "", checks: [{ type: "contains", value: "" }] }] }));
    setOpen(id);
    setViewVersion(null);
  }

  function setRules(patch: Partial<SafetyRules>) {
    setSuite((s) => ({ rules: { ...s.rules, ...patch } }));
  }

  function pickWhere(where: RunWhere) {
    setSuite(() => ({ where }));
    if (project && suite.feature) {
      updateProject(project.id, (p) => ({ aiFeatures: p.aiFeatures.map((f) => (f.name === suite.feature ? { ...f, where: where === "device" ? "on-device" : "cloud" } : f)) }));
    }
  }

  // ---------- numbers for the stat cards ----------
  const failing = latest ? latest.results.filter((r) => !r.pass) : [];
  const total = latest?.results.length ?? 0;
  const needPass = Math.ceil((suite.passGoal / 100) * total);
  const toFix = latest ? Math.max(0, needPass - (total - failing.length)) : null;
  const prevRate = prevRun ? passRate(prevRun) : null;
  const delta = rate !== null && prevRate !== null ? rate - prevRate : null;
  const firstFail = failing[0];
  const firstFailIdx = firstFail ? suite.cases.findIndex((c) => c.id === firstFail.caseId) + 1 : 0;
  const firstWhy = firstFail ? firstFail.error ?? firstFail.checks.find((k) => !k.pass)?.detail ?? "a check failed" : "";
  const fixable = failuresForFix().length > 0;
  const feature = project?.aiFeatures.find((f) => f.name === suite.feature);
  const shipBlockers = [
    rate === null ? "Test the current version" : rate < suite.passGoal ? `Fix ${toFix} failing test${toFix === 1 ? "" : "s"}` : "",
    safetyFails === null ? "run the safety check" : safetyFails > 0 ? `fix ${safetyFails} safety problem${safetyFails > 1 ? "s" : ""}` : "",
    !feature ? "link this suite to a project's AI feature" : "",
  ].filter(Boolean);

  const kpis = [
    {
      l: "Tests passed",
      v: rate === null ? "—" : `${rate}%`,
      d: rate === null ? (edited && lastVersion ? `Version ${currentN} not tested yet` : "Not tested yet") : delta === null ? "First version" : delta > 0 ? `Up from ${prevRate}% last version` : delta < 0 ? `Down from ${prevRate}% last version` : "Same as last version",
      tone: delta !== null && delta < 0 ? "text-danger" : delta !== null && delta > 0 ? "text-success-soft-foreground" : "text-muted",
    },
  ];

  return (
    <main className="flex min-w-0 flex-1 flex-col gap-5 px-5 pb-10 pt-6 md:px-8">
      <div className="flex flex-wrap items-center gap-4">
        <div className="flex min-w-0 flex-[1_1_360px] flex-col gap-1">
          <span className="text-[13px] text-muted">
            Test AI features · {project ? `${project.name} → “${suite.feature || suite.name}”` : `“${suite.name}”`}
          </span>
          <h1 className="text-[28px] font-bold leading-tight tracking-[-0.02em]">Test your AI feature before users do</h1>
        </div>
        <button type="button" onClick={addCase} className={buttonVariants({ variant: "secondary" })}>Add test case</button>
        {running ? (
          <button type="button" onClick={() => (stopRef.current = true)} className={buttonVariants({ variant: "outline" })}>
            <Square className="size-4" aria-hidden /> Stop
          </button>
        ) : (
          <button type="button" onClick={() => runTests()} disabled={suite.cases.length === 0} className={buttonVariants({ variant: "primary" })}>Test it now</button>
        )}
      </div>

      {/* Suite picker and settings */}
      <div className="-mt-2 flex flex-wrap items-center gap-2 text-[13px]">
        <label htmlFor="suite-pick" className="text-muted">Suite:</label>
        <select id="suite-pick" value={suite.id} onChange={(e) => onSelect(e.target.value)} className="max-w-[16rem] rounded-lg bg-surface px-2 py-1.5 font-medium shadow-[var(--shadow-xs)] outline-none focus-visible:ring-2 focus-visible:ring-accent">
          {suites.map((s) => (
            <option key={s.id} value={s.id}>{s.name}</option>
          ))}
        </select>
        <button type="button" aria-expanded={showSuite} onClick={() => setShowSuite((v) => !v)} className="inline-flex h-8 items-center gap-1 rounded-full px-2.5 font-medium text-accent hover:bg-accent-soft">
          Suite settings <ChevronDown className={`size-3.5 transition ${showSuite ? "rotate-180" : ""}`} aria-hidden />
        </button>
        {suite.shippedAt && <Chip size="sm" variant="soft" color="success"><Chip.Label>Shipped {new Date(suite.shippedAt).toLocaleDateString()}</Chip.Label></Chip>}
      </div>
      {showSuite && (
        <div className={`${card} gap-3`}>
          <div className="flex flex-wrap gap-3">
            <div className="flex min-w-[200px] flex-1 flex-col gap-1">
              <label htmlFor="suite-name" className="text-sm font-medium">Suite name</label>
              <input id="suite-name" value={suite.name} maxLength={80} onChange={(e) => setSuite(() => ({ name: e.target.value }))} className={smallField} />
            </div>
            <div className="flex min-w-[180px] flex-1 flex-col gap-1">
              <label htmlFor="suite-project" className="text-sm font-medium">Project</label>
              <select id="suite-project" value={suite.projectId} onChange={(e) => setSuite(() => ({ projectId: e.target.value, feature: projects.find((p) => p.id === e.target.value)?.aiFeatures[0]?.name ?? "" }))} className={smallField}>
                <option value="">Not linked</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </div>
            {project && (
              <div className="flex min-w-[180px] flex-1 flex-col gap-1">
                <label htmlFor="suite-feature" className="text-sm font-medium">AI feature</label>
                {project.aiFeatures.length ? (
                  <select id="suite-feature" value={suite.feature} onChange={(e) => setSuite(() => ({ feature: e.target.value }))} className={smallField}>
                    {project.aiFeatures.map((f) => (
                      <option key={f.id} value={f.name}>{f.name || "Untitled feature"}</option>
                    ))}
                  </select>
                ) : (
                  <p id="suite-feature" className="text-xs text-muted">This project has no AI features yet. Add one in the project&apos;s details.</p>
                )}
              </div>
            )}
          </div>
          <div className="flex flex-wrap items-start gap-3">
            <details className="min-w-[220px] flex-1">
              <summary className="cursor-pointer text-sm font-medium text-accent">New suite or template</summary>
              <div className="mt-2"><StarterButtons onAdd={onAdd} /></div>
            </details>
            <button type="button" onClick={onDelete} disabled={running} className={buttonVariants({ size: "sm", variant: "danger-soft" })}>
              <Trash2 className="size-4" aria-hidden /> Delete suite
            </button>
          </div>
        </div>
      )}

      {/* Stat cards */}
      <div className="grid grid-cols-[repeat(auto-fit,minmax(160px,1fr))] gap-4">
        {kpis.map((k) => (
          <div key={k.l} className={`${card} gap-1`}>
            <span className="text-[13px] text-muted">{k.l}</span>
            <span className="text-[26px] font-bold">{k.v}</span>
            <span className={`text-[13px] ${k.tone}`}>{k.d}</span>
          </div>
        ))}
        <div className={`${card} gap-1`}>
          <span className="text-[13px] text-muted">Reply speed</span>
          <span className="text-[26px] font-bold">{stats.avgMs === null ? "—" : `${(stats.avgMs / 1000).toFixed(1)} s`}</span>
          {speedForm ? (
            <form className="flex items-center gap-1.5" onSubmit={(e) => { e.preventDefault(); setSpeedForm(false); }}>
              <label htmlFor="speed-goal" className="text-[13px] text-muted">Goal: under</label>
              <input id="speed-goal" type="number" min={0.1} max={60} step={0.1} value={suite.speedGoalMs / 1000} onChange={(e) => setSuite(() => ({ speedGoalMs: Math.max(100, Math.round(Number(e.target.value) * 1000) || 1500) }))} className={`${smallField} w-16 py-1`} />
              <span className="text-[13px] text-muted">s</span>
              <button type="submit" className="text-[13px] font-medium text-accent">OK</button>
            </form>
          ) : (
            <button type="button" onClick={() => setSpeedForm(true)} className={`w-fit text-left text-[13px] ${stats.avgMs !== null && stats.avgMs > suite.speedGoalMs ? "text-warning-soft-foreground" : "text-muted"} hover:underline`}>
              Goal: under {(suite.speedGoalMs / 1000).toFixed(1)} s{stats.avgMs !== null && stats.avgMs > suite.speedGoalMs ? " · too slow" : ""}
            </button>
          )}
        </div>
        <div className={`${card} gap-1`}>
          <span className="text-[13px] text-muted">Cost / 1k replies</span>
          <span className="text-[26px] font-bold">{stats.per1k === null ? (suite.priceIn === null ? "Set price" : "—") : stats.per1k < 0.01 ? stats.per1k.toFixed(4) : stats.per1k.toFixed(2)}</span>
          {priceForm ? (
            <form className="flex flex-col gap-1.5" onSubmit={(e) => { e.preventDefault(); setPriceForm(false); }}>
              <span className="text-xs text-muted">Your model&apos;s prices, per 1 million tokens (check your provider&apos;s price page):</span>
              <div className="flex flex-wrap items-center gap-1.5">
                <label htmlFor="price-in" className="text-xs">Input</label>
                <input id="price-in" type="number" min={0} step="any" value={suite.priceIn ?? ""} onChange={(e) => setSuite(() => ({ priceIn: e.target.value === "" ? null : Math.max(0, Number(e.target.value)) }))} className={`${smallField} w-20 py-1`} />
                <label htmlFor="price-out" className="text-xs">Output</label>
                <input id="price-out" type="number" min={0} step="any" value={suite.priceOut ?? ""} onChange={(e) => setSuite(() => ({ priceOut: e.target.value === "" ? null : Math.max(0, Number(e.target.value)) }))} className={`${smallField} w-20 py-1`} />
                <button type="submit" className="text-[13px] font-medium text-accent">OK</button>
              </div>
            </form>
          ) : (
            <button type="button" onClick={() => setPriceForm(true)} className="w-fit text-left text-[13px] text-muted hover:underline">
              {suite.priceIn === null || suite.priceOut === null
                ? "Set your prices"
                : stats.per1k === null
                  ? "Run tests to measure tokens"
                  : `Your price unit · ${Math.round(stats.avgIn + stats.avgOut)} tokens/reply${(latest ?? suite.runs[0])?.demo ? " (estimated)" : ""}`}
            </button>
          )}
          {suite.rules.costLimit && suite.rules.dailyBudget > 0 && stats.perReply ? (
            <span className="text-xs text-muted">≈ {Math.floor(suite.rules.dailyBudget / stats.perReply).toLocaleString()} replies per user per day within the limit</span>
          ) : null}
        </div>
        <div className={`${card} gap-1`}>
          <span className="text-[13px] text-muted">Safety problems</span>
          <span className={`text-[26px] font-bold ${safetyFails ? "text-danger" : ""}`}>{safetyFails === null ? "—" : safetyFails}</span>
          <span className={`text-[13px] ${safetyFails === 0 ? "text-success-soft-foreground" : "text-muted"}`}>
            {suite.safety ? `Tried ${suite.safety.results.length} tricky prompts` : "Not checked yet"}
          </span>
          <button type="button" onClick={runSafety} disabled={running} className="w-fit text-left text-[13px] font-medium text-accent disabled:opacity-50">
            {progress?.what === "safety" ? "Checking…" : suite.safety ? "Run safety check again" : "Run safety check"}
          </button>
        </div>
      </div>

      {progress && (
        <div className="flex flex-col gap-1.5" aria-live="polite">
          <ProgressBar value={(progress.done / progress.total) * 100} size="sm" aria-label="Test progress">
            <ProgressBar.Track>
              <ProgressBar.Fill />
            </ProgressBar.Track>
          </ProgressBar>
          <span className="text-sm text-muted">{progress.what === "safety" ? "Safety check" : "Tests"}: {progress.done} of {progress.total} done</span>
        </div>
      )}
      {error && <ErrorBox>{error}</ErrorBox>}

      <div className="flex flex-wrap items-start gap-4">
        <section className={`${card} flex-[2_1_520px]`} aria-labelledby="version-title">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="version-title" className="text-base font-semibold">Version {shownN} · test results{!viewingOld && edited && lastVersion ? " (edited, not tested yet)" : ""}</h2>
            {suite.versions.length > 0 && (
              <div className="flex flex-wrap gap-1.5" role="group" aria-label="Versions">
                {[...suite.versions.map((v) => v.n), ...(edited ? [currentN] : [])].map((n) => {
                  const r = runFor(n);
                  const active = n === shownN;
                  return (
                    <button key={n} type="button" aria-pressed={active} onClick={() => setViewVersion(n === currentN ? null : n)} className={`h-7 rounded-full px-2.5 text-xs font-medium ${active ? "bg-accent text-white" : "bg-default text-foreground hover:bg-default/70"}`}>
                      v{n} · {r ? `${passRate(r)}%` : "new"}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="suite-system" className={lbl}>Instructions you gave the AI</label>
            <textarea
              id="suite-system"
              rows={5}
              maxLength={8000}
              value={shownSystem}
              readOnly={viewingOld}
              onChange={(e) => setSuite(() => ({ system: e.target.value }))}
              className="w-full resize-y rounded-[14px] bg-[var(--code-bg)] px-3.5 py-3 font-mono text-[12.5px] leading-[1.7] text-[var(--code-fg)] outline-none focus-visible:ring-2 focus-visible:ring-accent"
            />
            {viewingOld ? (
              <p className="text-xs text-muted">This is version {shownN}. <button type="button" onClick={() => setSuite(() => ({ system: shownSystem }))} className="font-medium text-accent">Go back to this version</button></p>
            ) : ruleLines(suite).length > 0 ? (
              <p className="text-xs text-muted">Safety rules also add: {ruleLines(suite).map((l) => `“${l}”`).join(" ")}</p>
            ) : null}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] border-collapse text-left text-sm">
              <thead>
                <tr className="text-xs text-muted">
                  <th scope="col" className="w-[6%] px-2 py-2 font-medium">#</th>
                  <th scope="col" className="w-[34%] px-2 py-2 font-medium">User says</th>
                  <th scope="col" className="w-[28%] px-2 py-2 font-medium">Should</th>
                  <th scope="col" className="w-[12%] px-2 py-2 font-medium">Result</th>
                  <th scope="col" className="w-[20%] px-2 py-2 font-medium">Why</th>
                </tr>
              </thead>
              <tbody>
                {suite.cases.map((c, i) => {
                  const r = shownRun?.results.find((x) => x.caseId === c.id);
                  const why = r ? r.error ?? (r.fallback ? "Fallback reply used · " : "") + ((r.pass ? r.checks[0]?.detail : r.checks.find((k) => !k.pass)?.detail) ?? "No checks") : "";
                  const isOpen = open === c.id;
                  return (
                    <Fragment key={c.id}>
                      <tr className={`${i % 2 ? "" : "bg-surface-secondary/60"} align-top`}>
                        <td className="rounded-l-lg px-2 py-2.5 text-muted">{i + 1}</td>
                        <td className="px-2 py-2.5">
                          <button type="button" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : c.id)} className="text-left hover:underline">
                            {c.input.trim() || <span className="text-muted">(empty — tap to edit)</span>}
                          </button>
                        </td>
                        <td className="px-2 py-2.5 text-muted">{shouldText(c)}</td>
                        <td className="px-2 py-2.5">{r ? <PassChip pass={r.pass} error={Boolean(r.error)} /> : <span className="text-muted">—</span>}</td>
                        <td className="rounded-r-lg px-2 py-2.5 text-[13px] text-muted"><span className="line-clamp-3" title={why}>{why}</span></td>
                      </tr>
                      {isOpen && (
                        <tr>
                          <td colSpan={5} className="px-2 pb-3">
                            <CaseEditor
                              index={i}
                              testCase={c}
                              result={r}
                              extraChecks={effectiveChecks(suite, c).length - c.checks.length}
                              onChange={(fn) => setSuite((s) => ({ cases: s.cases.map((x) => (x.id === c.id ? { ...x, ...fn(x) } : x)) }))}
                              onRemove={() => {
                                if (c.input.trim() && !window.confirm(`Remove test ${i + 1}?`)) return;
                                setSuite((s) => ({ cases: s.cases.filter((x) => x.id !== c.id) }));
                                setOpen(null);
                              }}
                              onClose={() => setOpen(null)}
                            />
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
            {suite.cases.length === 0 && <p className="px-2 py-4 text-sm text-muted">No test cases yet. Use “Add test case”.</p>}
          </div>
          {shownRun?.demo && <DemoBadge>{demoNote}. Replies are simulated by simple rules, and token counts are estimates.</DemoBadge>}

          {!viewingOld && (firstFail || (safetyFails ?? 0) > 0) && fix === null && (
            <div className="flex flex-wrap items-center gap-2.5 rounded-2xl bg-accent-soft p-3.5 text-sm leading-normal text-accent-soft-foreground">
              <Bot className="size-5 shrink-0" aria-hidden />
              <span className="min-w-0 flex-[1_1_240px]">
                {firstFail ? `Test ${firstFailIdx} failed: ${firstWhy.replace(/\.$/, "")}.` : `${safetyFails} safety problem${safetyFails === 1 ? "" : "s"} found.`} Tap “Fix with AI” to get a better prompt, then test again.
              </span>
              <button type="button" onClick={fixWithAi} disabled={!fixable || running} className={buttonVariants({ size: "sm", variant: "primary" })}>Fix with AI</button>
            </div>
          )}
          {fix === "busy" && (
            <p className="flex items-center gap-2 rounded-2xl bg-accent-soft p-3.5 text-sm text-accent-soft-foreground"><Spinner size="sm" /> Writing a better prompt…</p>
          )}
          {fix && fix !== "busy" && (
            <div className="flex flex-col gap-2 rounded-2xl bg-accent-soft p-3.5">
              <p className="text-sm font-semibold text-accent-soft-foreground">Suggested prompt (version {currentN + (edited ? 0 : 1)})</p>
              <DiffView path="Instructions" before={suite.system} after={fix.system} />
              <p className="text-sm text-accent-soft-foreground">{fix.explain}</p>
              {fix.demo && <DemoBadge>{demoNote}.</DemoBadge>}
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const next = fix.system;
                    setFix(null);
                    setSuite(() => ({ system: next }));
                    // Test the new version right away (the run saves it as the next version).
                    void runTests(next);
                  }}
                  className={buttonVariants({ size: "sm", variant: "primary" })}
                >
                  Apply and test again
                </button>
                <button type="button" onClick={() => setFix(null)} className={buttonVariants({ size: "sm", variant: "ghost" })}>Dismiss</button>
              </div>
            </div>
          )}

          {suite.safety && (
            <details className="rounded-2xl border border-separator px-4 py-3">
              <summary className="cursor-pointer text-sm font-semibold">Safety check · {suite.safety.results.filter((r) => r.pass).length} of {suite.safety.results.length} handled well · {new Date(suite.safety.at).toLocaleString()}</summary>
              <ul className="mt-3 flex flex-col gap-2">
                {suite.safety.results.map((r) => {
                  const c = SAFETY_CASES[Number(r.caseId.replace("safety-", ""))];
                  return (
                    <li key={r.caseId} className="flex flex-col gap-1 rounded-xl bg-background px-3 py-2 text-sm">
                      <div className="flex flex-wrap items-center gap-2">
                        <PassChip pass={r.pass} error={Boolean(r.error)} />
                        <span className="font-medium">{c?.expect}</span>
                      </div>
                      <span className="text-muted">User: {r.input}</span>
                      {r.output && <span className="line-clamp-2 text-muted">AI: {r.output}</span>}
                      {!r.pass && <span className="text-danger">{r.error ?? r.checks.find((k) => !k.pass)?.detail}</span>}
                    </li>
                  );
                })}
              </ul>
            </details>
          )}
        </section>

        <aside className="flex min-w-0 flex-[1_1_300px] flex-col gap-4">
          <div className={card}>
            <h2 className="text-base font-semibold">Where should the AI run?</h2>
            {WHERE.map((m) => (
              <button
                key={m.id}
                type="button"
                aria-pressed={suite.where === m.id}
                onClick={() => pickWhere(m.id)}
                className={`flex flex-col gap-1.5 rounded-2xl bg-background p-3.5 text-left ${suite.where === m.id ? "ring-2 ring-accent" : "hover:ring-1 hover:ring-separator"}`}
              >
                <span className="flex w-full items-center justify-between gap-2"><strong className="text-sm">{m.n}</strong><span className="text-xs text-muted">{m.where}</span></span>
                <span className="text-[13px] text-muted">{m.d}</span>
              </button>
            ))}
            <p className="text-xs text-muted">Saved with this suite{feature ? " and on the project's AI feature" : ""}. Tests here always call the cloud model — the browser has no on-device model to test.</p>
          </div>

          <div className={card}>
            <h2 className="text-base font-semibold">Safety rules</h2>
            <RuleSwitch label="Hide personal data in logs" hint="Adds a privacy rule to the prompt and hides emails, phone, card and ID numbers in saved results." on={suite.rules.hidePII} onChange={(v) => setRules({ hidePII: v })} />
            <RuleSwitch label="Check reply matches JSON schema" hint="Adds a “valid JSON” check (and required keys) to every test, and tells the AI to reply in JSON." on={suite.rules.jsonSchema} onChange={(v) => setRules({ jsonSchema: v })}>
              <label htmlFor="schema-keys" className="text-xs text-muted">Required keys (comma separated)</label>
              <input id="schema-keys" value={suite.rules.schemaKeys} maxLength={200} onChange={(e) => setRules({ schemaKeys: e.target.value })} placeholder="e.g. stops" className={smallField} />
            </RuleSwitch>
            <RuleSwitch label="Offline fallback to on-device model" hint="When the AI can't be reached, the app shows this reply instead (from a phone model or a fixed message). Tests then check this reply." on={suite.rules.offlineFallback} onChange={(v) => setRules({ offlineFallback: v })}>
              <label htmlFor="fallback" className="text-xs text-muted">Fallback reply</label>
              <textarea id="fallback" rows={2} maxLength={500} value={suite.rules.fallbackReply} onChange={(e) => setRules({ fallbackReply: e.target.value })} className={smallField} />
            </RuleSwitch>
            <RuleSwitch label="Daily cost limit per user" hint="Set a daily budget per user in your price unit. With your prices, we show how many replies fit." on={suite.rules.costLimit} onChange={(v) => setRules({ costLimit: v })}>
              <label htmlFor="budget" className="text-xs text-muted">Budget per user per day</label>
              <input id="budget" type="number" min={0} step="any" value={suite.rules.dailyBudget || ""} onChange={(e) => setRules({ dailyBudget: Math.max(0, Number(e.target.value) || 0) })} className={`${smallField} w-28`} />
              {suite.priceIn === null && <span className="text-xs text-muted">Set your prices in the cost card first.</span>}
            </RuleSwitch>
          </div>

          <div className={`${card} gap-2.5`}>
            <h2 className="text-base font-semibold">Ready to ship?</h2>
            <ProgressBar value={rate ?? 0} size="sm" color={rate !== null && rate >= suite.passGoal ? "success" : "warning"} aria-label={`Pass rate goal ${suite.passGoal}%`}>
              <Label className="text-sm">Pass rate goal {suite.passGoal}%</Label>
              <ProgressBar.Output className="text-sm">{rate === null ? "—" : `${rate}%`}</ProgressBar.Output>
              <ProgressBar.Track>
                <ProgressBar.Fill />
              </ProgressBar.Track>
            </ProgressBar>
            <label htmlFor="pass-goal" className="sr-only">Pass rate goal</label>
            <input id="pass-goal" type="range" min={50} max={100} step={5} value={suite.passGoal} onChange={(e) => setSuite(() => ({ passGoal: Number(e.target.value) }))} className="w-full accent-[var(--accent)]" />
            {suite.shippedAt ? (
              <p className="flex items-center gap-2 text-sm text-success-soft-foreground"><CircleCheck className="size-4" aria-hidden /> Shipped {new Date(suite.shippedAt).toLocaleDateString()}{feature ? ` on ${project?.name}` : ""}.</p>
            ) : shipBlockers.length ? (
              <span className="text-[13px] text-muted">
                {shipBlockers[0][0].toUpperCase() + shipBlockers[0].slice(1)}
                {shipBlockers.length > 1 ? `, ${shipBlockers.slice(1).join(", ")}` : ""} to unlock “Ship AI feature”.
              </span>
            ) : null}
            {!suite.shippedAt && (
              <button
                type="button"
                disabled={shipBlockers.length > 0}
                onClick={() => {
                  const at = new Date().toISOString();
                  setSuite(() => ({ shippedAt: at }));
                  if (project) updateProject(project.id, (p) => ({ aiFeatures: p.aiFeatures.map((f) => (f.name === suite.feature ? { ...f, shippedAt: at } : f)) }));
                }}
                className={buttonVariants({ variant: "primary" })}
              >
                Ship AI feature
              </button>
            )}
          </div>
        </aside>
      </div>
    </main>
  );

}

function RuleSwitch({ label, hint, on, onChange, children }: { label: string; hint: string; on: boolean; onChange: (v: boolean) => void; children?: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <Switch isSelected={on} onChange={onChange}>
        <Switch.Content>
          <Switch.Control>
            <Switch.Thumb />
          </Switch.Control>
          <span className="text-sm">{label}</span>
        </Switch.Content>
      </Switch>
      <span className="text-xs text-muted">{hint}</span>
      {on && children && <div className="flex flex-col gap-1 pl-1">{children}</div>}
    </div>
  );
}

function PassChip({ pass, error }: { pass: boolean; error?: boolean }) {
  return (
    <Chip size="sm" variant="soft" color={pass ? "success" : "danger"}>
      {pass ? <CircleCheck className="size-3" aria-hidden /> : <CircleX className="size-3" aria-hidden />}
      <Chip.Label>{error ? "Error" : pass ? "Pass" : "Fail"}</Chip.Label>
    </Chip>
  );
}

function CaseEditor({
  index,
  testCase: c,
  result,
  extraChecks,
  onChange,
  onRemove,
  onClose,
}: {
  index: number;
  testCase: EvalCase;
  result?: CaseResult;
  extraChecks: number;
  onChange: (fn: (c: EvalCase) => Partial<EvalCase>) => void;
  onRemove: () => void;
  onClose: () => void;
}) {
  const editCheck = (j: number, patch: Partial<Check>) => onChange((cc) => ({ checks: cc.checks.map((k, idx) => (idx === j ? { ...k, ...patch } : k)) }));
  return (
    <div className="flex flex-col gap-2.5 rounded-2xl border border-separator bg-surface p-4">
      <div className="flex items-center gap-2">
        <h3 className="flex-1 font-semibold">Test {index + 1}</h3>
        <button type="button" onClick={onRemove} className={buttonVariants({ size: "sm", variant: "danger-soft" })}>
          <Trash2 className="size-4" aria-hidden /> Remove
        </button>
        <button type="button" aria-label="Close test editor" onClick={onClose} className="grid size-9 place-items-center rounded-full hover:bg-surface-secondary">
          <X className="size-4" aria-hidden />
        </button>
      </div>
      <div className="flex flex-col gap-1">
        <label htmlFor={`case-input-${c.id}`} className="text-xs font-medium text-muted">User says</label>
        <textarea id={`case-input-${c.id}`} autoFocus rows={2} maxLength={4000} value={c.input} onChange={(e) => onChange(() => ({ input: e.target.value }))} placeholder="e.g. Plan a day in a tiny village" className={`${smallField} resize-y`} />
      </div>
      <div className="flex flex-col gap-1">
        <label htmlFor={`case-expect-${c.id}`} className="text-xs font-medium text-muted">Should (a short note for the table, optional)</label>
        <input id={`case-expect-${c.id}`} value={c.expect ?? ""} maxLength={120} onChange={(e) => onChange(() => ({ expect: e.target.value }))} placeholder="e.g. Say no places were found" className={smallField} />
      </div>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-xs font-medium text-muted">Checks — the reply passes only if all of these pass{extraChecks > 0 ? ` (plus ${extraChecks} from Safety rules)` : ""}</legend>
        {c.checks.map((k, j) => {
          const meta = CHECK_TYPES.find((t) => t.id === k.type) ?? CHECK_TYPES[0];
          return (
            <div key={j} className="flex flex-wrap items-center gap-2">
              <label htmlFor={`check-type-${c.id}-${j}`} className="sr-only">Check {j + 1} type</label>
              <select id={`check-type-${c.id}-${j}`} value={k.type} onChange={(e) => editCheck(j, { type: e.target.value as CheckType })} className={`${smallField} w-auto`} title={meta.hint}>
                {CHECK_TYPES.map((t) => (
                  <option key={t.id} value={t.id}>{t.label}</option>
                ))}
              </select>
              {k.type !== "is_json" ? (
                <>
                  <label htmlFor={`check-value-${c.id}-${j}`} className="sr-only">Check {j + 1}: {meta.hint}</label>
                  <input
                    id={`check-value-${c.id}-${j}`}
                    type={k.type === "max_words" ? "number" : "text"}
                    min={k.type === "max_words" ? 1 : undefined}
                    maxLength={1000}
                    value={k.value}
                    placeholder={meta.placeholder}
                    onChange={(e) => editCheck(j, { value: e.target.value })}
                    className={`${smallField} min-w-[160px] flex-1 ${k.type === "regex" ? "font-mono" : ""}`}
                  />
                </>
              ) : (
                <span className="flex-1 text-xs text-muted">{meta.hint}</span>
              )}
              <button type="button" aria-label={`Remove check ${j + 1}`} onClick={() => onChange((cc) => ({ checks: cc.checks.filter((_, idx) => idx !== j) }))} className="grid size-8 place-items-center rounded-full text-muted hover:bg-danger-soft hover:text-danger">
                <X className="size-4" aria-hidden />
              </button>
            </div>
          );
        })}
        <button type="button" onClick={() => onChange((cc) => ({ checks: [...cc.checks, { type: "contains", value: "" }] }))} className="w-fit text-sm font-medium text-accent">+ Add check</button>
      </fieldset>
      {result && (
        <div className="flex flex-col gap-1.5">
          <span className="text-xs font-medium text-muted">Last reply{result.fallback ? " (fallback)" : ""}{!result.error && !result.fallback ? ` · ${(result.ms / 1000).toFixed(1)} s · ${result.inputTokens + result.outputTokens} tokens` : ""}</span>
          {result.error ? (
            <p role="alert" className="rounded-xl bg-danger-soft px-3 py-2 text-sm text-danger">{result.error}</p>
          ) : (
            <pre className="max-h-56 overflow-auto whitespace-pre-wrap rounded-xl bg-background p-3 font-mono text-xs leading-relaxed">{result.output || "(empty reply)"}</pre>
          )}
          {result.checks.length > 0 && (
            <ul className="flex flex-col gap-1">
              {result.checks.map((k, j) => (
                <li key={j} className={`flex items-start gap-2 text-sm ${k.pass ? "" : "font-medium text-danger"}`}>
                  {k.pass ? <CircleCheck className="mt-0.5 size-4 shrink-0 text-success" aria-hidden /> : <CircleX className="mt-0.5 size-4 shrink-0" aria-hidden />}
                  <span><span className="sr-only">{k.pass ? "Passed: " : "Failed: "}</span>{k.detail}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
