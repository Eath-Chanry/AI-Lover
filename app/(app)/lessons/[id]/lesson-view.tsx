"use client";

// One lesson (design board 6): steps 1 Read · 2 Code lab · 3 Quiz, "Check my code",
// a dark editor with a console, and a help panel (AI tutor · Phone preview · Models).

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Button, Spinner } from "@heroui/react";
import { ArrowLeft, ArrowRight, Check, Info, Sparkles } from "lucide-react";
import {
  getLesson,
  keyIdea,
  LESSONS,
  lessonIndex,
  lessonMinutes,
  lessonNumber,
  moduleOf,
} from "@/lib/curriculum";
import { PLATFORMS, type Platform } from "@/lib/profile";
import { codeKey, useKnownLessons, useProgress } from "@/lib/progress";
import { useSettings } from "@/lib/settings";
import { useGuestPlatform, useProfile } from "@/lib/use-profile";
import { useXp, XP_FOR } from "@/lib/xp";
import { GuestNote } from "../guest-note";
import { CodeBlock, CopyButton, PlatformSwitch } from "./code-block";
import { CodeEditor, fileNameFor, TaskCard, type ConsoleLine } from "./code-lab";
import { InShort } from "./in-short";
import { hasPreview } from "./phone-preview";
import { Quiz } from "./quiz";
import { SidePanel, type AskRequest, type PanelTab } from "./side-panel";

type Step = "read" | "lab" | "quiz";
type CheckResult = { check: string; pass: boolean; note: string };

const SPECIAL_FILES: Record<string, Partial<Record<Platform, string>>> = {
  "4-1": { ios: "SPEC.md", android: "SPEC.md", flutter: "SPEC.md", rn: "SPEC.md" },
  "4-2": { ios: "Info.plist", android: "build.gradle.kts", flutter: "pubspec.yaml", rn: "app.json" },
  "4-3": { ios: "README.md", android: "README.md", flutter: "README.md", rn: "README.md" },
};

export function LessonView({ id }: { id: string }) {
  const [profile, , profileLoaded] = useProfile();
  const { progress, loaded, isDone, saveCode, resetCode, toggleCheck, markRead, saveLabRun } = useProgress();
  const known = useKnownLessons();
  const [guest] = useGuestPlatform();
  const [settings] = useSettings();
  const { award } = useXp();
  const [picked, setPicked] = useState<Platform | null>(null);
  const [step, setStep] = useState<Step | null>(null);
  const [tab, setTab] = useState<PanelTab>("tutor");
  const [consoleLines, setConsoleLines] = useState<ConsoleLine[]>([]);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState("");
  const [runToken, setRunToken] = useState(0);
  const [ask, setAsk] = useState<AskRequest | null>(null);
  const topRef = useRef<HTMLDivElement>(null);

  const lesson = getLesson(id);
  const platform: Platform = picked ?? profile?.platform ?? guest;
  const starter = lesson?.lab.starter[platform] ?? "";
  const code = progress.code[codeKey(id, platform)] ?? starter;

  // First step: from the link (#read, #lab, #quiz), else where the learner left off.
  useEffect(() => {
    if (!loaded || step || !lesson) return;
    const hash = typeof window !== "undefined" ? window.location.hash.slice(1) : "";
    if (hash === "lab" || hash === "quiz" || hash === "read") return setStep(hash);
    const readAll = (progress.read?.[id]?.length ?? 0) >= lesson.sections.length;
    const labAll = (progress.checks[id]?.length ?? 0) >= lesson.lab.checks.length;
    setStep(progress.completed.includes(id) || !readAll ? "read" : labAll ? "quiz" : "lab");
  }, [loaded, step, lesson, progress, id]);

  // Show the last saved check result when the lab opens.
  useEffect(() => {
    const run = progress.labRuns?.[id];
    if (run && lesson && consoleLines.length === 0) {
      setConsoleLines([
        { kind: "info", text: `Last check ${new Date(run.at).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })}: ${run.passed.length} of ${lesson.lab.checks.length} passed.` },
      ]);
    }
    // only on first load of this lesson
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, loaded]);

  const buildContext = useCallback(() => {
    if (!lesson) return "";
    const ticked = progress.checks[id] ?? [];
    return [
      `Lesson ${lessonNumber(id)}: ${lesson.title}`,
      `Summary: ${lesson.summary}`,
      `Key idea: ${keyIdea(id)}`,
      `Code lab task: ${lesson.lab.task}`,
      `"Done when" checklist: ${lesson.lab.checks.map((c, i) => `${ticked.includes(i) ? "[x]" : "[ ]"} ${c}`).join("; ")}`,
      `Learner's platform: ${PLATFORMS[platform].name} (${PLATFORMS[platform].lang})`,
      "",
      "The learner's current code:",
      code.slice(0, 6000),
      consoleLines.length ? `\nLast console output:\n${consoleLines.map((l) => l.text).join("\n")}` : "",
    ].join("\n");
  }, [lesson, progress.checks, id, platform, code, consoleLines]);

  if (!profileLoaded || !loaded || !step) return <main className="flex flex-1 items-center justify-center"><Spinner /></main>;
  if (!lesson) return null; // the server page already 404s unknown ids

  const mod = moduleOf(lesson.id)!;
  const index = lessonIndex(lesson.id);
  const prev = LESSONS[index - 1] ?? null;
  const next = LESSONS[index + 1] ?? null;
  const done = isDone(lesson.id);
  const num = lessonNumber(lesson.id);
  const inModule = mod.lessons.findIndex((l) => l.id === lesson.id) + 1;
  const ticked = progress.checks[lesson.id] ?? [];
  const readCount = progress.read?.[lesson.id]?.length ?? 0;
  const { read: readMin } = lessonMinutes(lesson);
  const tip = lesson.tips?.[platform];
  const isKnown = known.includes(lesson.id) && !done;
  const errorLine = consoleLines.find((l) => l.kind === "warn" || l.kind === "error")?.text ?? null;

  const stepDone: Record<Step, boolean> = {
    read: done || readCount >= lesson.sections.length,
    lab: done || ticked.length >= lesson.lab.checks.length,
    quiz: done,
  };

  function go(s: Step) {
    setStep(s);
    history.replaceState(null, "", `#${s}`);
    topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  async function checkCode() {
    if (checking || !lesson) return;
    setStep("lab");
    setChecking(true);
    setError("");
    setConsoleLines([{ kind: "info", text: "Reading your code against the checklist…" }]);
    try {
      const res = await fetch("/api/code-check", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          lessonId: lesson.id,
          checks: lesson.lab.checks,
          code,
          platform,
          explain: settings.explain,
          language: settings.language,
        }),
      });
      const data = (await res.json()) as { results?: CheckResult[]; summary?: string; demo?: boolean; error?: string };
      if (!res.ok || !data.results) {
        setError(data.error ?? "Couldn't check your code. Please try again.");
        setConsoleLines([]);
        return;
      }
      const passed = data.results.map((r, i) => (r.pass ? i : -1)).filter((i) => i >= 0);
      saveLabRun(lesson.id, passed);
      const lines: ConsoleLine[] = data.results.map((r) => ({ kind: r.pass ? "ok" : "warn", text: `${r.check} · ${r.note}` }));
      lines.push({ kind: "info", text: data.summary ?? "" });
      if (passed.length === lesson.lab.checks.length) {
        const added = award("lab", `Code lab ${num} passed`, { key: `lab:${lesson.id}` });
        if (added) lines.push({ kind: "ok", text: `Lab complete · +${XP_FOR.lab} XP` });
      }
      lines.push({
        kind: "info",
        text: data.demo
          ? "Quick check: simple rules looked for patterns in your code. They are right about 4 times in 5, so if you are sure an item is done, tick it yourself. Nothing was compiled or run."
          : "Claude read your code. Nothing was compiled or run.",
      });
      setConsoleLines(lines);
    } catch {
      setError("Couldn't reach the code checker. Check your connection.");
      setConsoleLines([]);
    } finally {
      setChecking(false);
    }
  }

  function run() {
    if (hasPreview(lesson!.id, platform)) {
      setTab("preview");
      setRunToken((t) => t + 1);
      setConsoleLines((l) => [
        ...l.filter((x) => !x.text.startsWith("Opening")),
        { kind: "info", text: platform === "flutter" ? "Opening your code in DartPad (Phone preview). Press Run inside it." : "Opening your code in Expo Snack (Phone preview)…" },
      ]);
    } else {
      const where = platform === "ios" ? "Xcode" : platform === "android" ? "Android Studio" : "your editor";
      setConsoleLines((l) => [
        ...l.filter((x) => !x.text.startsWith("Can't run")),
        {
          kind: "info",
          text:
            platform === "ios" || platform === "android"
              ? `Can't run ${PLATFORMS[platform].lang} in the browser. Copy your code into ${where} to run it. "Check my code" reads it here.`
              : `Can't run this lab here: it has no screen. Run it in ${where}, or use "Check my code".`,
        },
      ]);
    }
  }

  const steps: { id: Step; n: number; label: string }[] = [
    { id: "read", n: 1, label: "Read" },
    { id: "lab", n: 2, label: "Code lab" },
    { id: "quiz", n: 3, label: "Quiz" },
  ];

  const panel = (
    <SidePanel
      tab={tab}
      onTab={setTab}
      lessonId={lesson.id}
      lessonTitle={lesson.title}
      module={mod.n}
      platform={platform}
      code={code}
      runToken={runToken}
      context={buildContext}
      ask={ask}
      errorLine={errorLine}
      placeholder={step === "quiz" ? "Ask about a question…" : step === "read" ? "Ask about this lesson…" : "Ask about your code…"}
    />
  );

  return (
    <main className="flex min-w-0 flex-1 flex-col gap-4 px-4 pb-8 pt-5 md:px-6">
      <div ref={topRef} className="flex scroll-mt-4 flex-wrap items-center gap-4">
        <div className="min-w-0 flex-[1_1_360px]">
          <p className="text-[13px] text-muted">
            <Link href="/lessons" className="hover:text-foreground">{PLATFORMS[profile?.platform ?? guest].name} + AI</Link> · Module {mod.n} · Lesson {inModule}
          </p>
          <h1 className="text-2xl font-bold tracking-[-0.02em]">{lesson.title}</h1>
        </div>
        <div role="tablist" aria-label="Lesson steps" className="flex gap-1 rounded-full bg-surface p-1 shadow-[var(--shadow-xs)]">
          {steps.map((s) => {
            const active = step === s.id;
            return (
              <button
                key={s.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => go(s.id)}
                className={`flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-medium ${
                  active
                    ? "bg-accent text-accent-foreground"
                    : stepDone[s.id]
                      ? "bg-success-soft text-success-soft-foreground"
                      : "text-muted hover:text-foreground"
                }`}
              >
                {stepDone[s.id] && !active ? <Check className="size-3.5" aria-label="done" /> : <span aria-hidden>{s.n}</span>}
                {s.label}
              </button>
            );
          })}
        </div>
        <Button onPress={checkCode} isDisabled={checking}>
          {checking ? <Spinner size="sm" color="current" /> : null}
          Check my code
        </Button>
      </div>

      {!profile && <GuestNote />}
      {isKnown && (
        <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-success-soft px-4 py-3 text-sm text-success-soft-foreground">
          <Sparkles className="size-4 shrink-0" aria-hidden />
          <p className="min-w-[200px] flex-1">
            <strong>You know this — skim it.</strong> You got this right in your skill check. Skim the reading, then pass the quiz to mark it complete.
          </p>
          {step !== "quiz" && (
            <Button size="sm" variant="secondary" onPress={() => go("quiz")}>Go to the quiz</Button>
          )}
        </div>
      )}
      {error && <p role="alert" className="rounded-2xl bg-danger-soft px-4 py-3 text-sm text-danger">{error}</p>}

      {step === "read" && (
        <div className="flex flex-wrap items-stretch gap-4">
          <Reading lessonId={lesson.id} onSeen={(i) => markRead(lesson.id, i)}>
            <InShort lessonId={lesson.id} />
            {lesson.sections.map((s, i) => (
              <section key={i} data-section={i} className="flex flex-col gap-2.5">
                {s.heading && <h2 className="text-lg font-semibold">{s.heading}</h2>}
                {s.paragraphs?.map((p, j) => <p key={j} className="text-[15px] leading-relaxed">{p}</p>)}
                {s.bullets && (
                  <ul className="flex list-disc flex-col gap-1.5 pl-5 text-[15px] leading-relaxed marker:text-accent">
                    {s.bullets.map((b, j) => <li key={j}>{b}</li>)}
                  </ul>
                )}
              </section>
            ))}
            {tip && (
              <aside className="flex gap-3 rounded-2xl bg-accent-soft px-4 py-3 text-sm leading-relaxed text-accent-soft-foreground">
                <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
                <p><strong>{PLATFORMS[platform].name} tip: </strong>{tip}</p>
              </aside>
            )}
            {lesson.code && (
              <section id="example" aria-labelledby="example-title" className="flex flex-col gap-3">
                <div className="flex flex-wrap items-center gap-3">
                  <h2 id="example-title" className="flex-1 text-lg font-semibold">Code example</h2>
                  <PlatformSwitch value={platform} onChange={setPicked} />
                </div>
                <CodeBlock code={lesson.code[platform]} label={`${PLATFORMS[platform].lang} example`} />
                <div className="flex justify-end"><CopyButton text={lesson.code[platform]} /></div>
              </section>
            )}
            <div className="flex flex-wrap items-center gap-3 border-t border-separator pt-4">
              <span className="flex-1 text-sm text-muted">
                {readCount}/{lesson.sections.length} sections read · about {readMin} min
              </span>
              <Button onPress={() => go("lab")}>
                Next: Code lab
                <ArrowRight className="size-4" aria-hidden />
              </Button>
            </div>
          </Reading>
          {panel}
        </div>
      )}

      {step === "lab" && (
        <div className="flex flex-wrap items-stretch gap-4">
          <TaskCard
            task={lesson.lab.task}
            checks={lesson.lab.checks}
            ticked={ticked}
            onToggle={(i) => toggleCheck(lesson.id, i)}
            keyIdea={keyIdea(lesson.id)}
            hint={lesson.lab.hint}
          >
            <button type="button" onClick={() => go("read")} className="min-h-9 self-start text-sm font-medium text-accent hover:underline">
              Re-read the concept ({readMin} min)
            </button>
            {stepDone.lab && !done && (
              <Button size="sm" onPress={() => go("quiz")}>
                Next: Quiz
                <ArrowRight className="size-4" aria-hidden />
              </Button>
            )}
          </TaskCard>
          <CodeEditor
            code={code}
            starter={starter}
            platform={platform}
            fileName={fileNameFor(starter, platform, SPECIAL_FILES[lesson.id]?.[platform])}
            onChange={(t) => saveCode(lesson.id, platform, t)}
            onReset={() => resetCode(lesson.id, platform)}
            onPlatformChange={(p) => {
              setPicked(p);
              setConsoleLines([]);
            }}
            consoleLines={consoleLines}
            onRun={run}
            onExplain={
              errorLine
                ? () => {
                    setTab("tutor");
                    setAsk({ id: Date.now(), message: `Explain this console message and how to fix it: ${errorLine}`, mode: "explain" });
                  }
                : undefined
            }
            busy={checking}
          />
          {panel}
        </div>
      )}

      {step === "quiz" && (
        <div className="flex flex-wrap items-stretch gap-4">
          <Quiz key={`quiz-${lesson.id}`} lesson={lesson} next={next} />
          {panel}
        </div>
      )}

      <nav aria-label="Lesson navigation" className="flex flex-wrap justify-between gap-3">
        {prev ? (
          <Link href={`/lessons/${prev.id}`} className="flex min-w-[200px] flex-1 items-center gap-3 rounded-2xl bg-surface p-4 shadow-[var(--shadow-xs)] hover:bg-surface-secondary">
            <ArrowLeft className="size-5 shrink-0 text-muted" aria-hidden />
            <span>
              <span className="block text-xs text-muted">Previous</span>
              <span className="block font-medium">{lessonNumber(prev.id)} {prev.title}</span>
            </span>
          </Link>
        ) : <span />}
        {next && (
          <Link href={`/lessons/${next.id}`} className="flex min-w-[200px] flex-1 items-center justify-end gap-3 rounded-2xl bg-surface p-4 text-right shadow-[var(--shadow-xs)] hover:bg-surface-secondary">
            <span>
              <span className="block text-xs text-muted">Next</span>
              <span className="block font-medium">{lessonNumber(next.id)} {next.title}</span>
            </span>
            <ArrowRight className="size-5 shrink-0 text-muted" aria-hidden />
          </Link>
        )}
      </nav>
    </main>
  );
}

/** The reading card. Marks each section as read once most of it has been on screen. */
function Reading({ lessonId, onSeen, children }: { lessonId: string; onSeen: (i: number) => void; children: React.ReactNode }) {
  const ref = useRef<HTMLElement>(null);
  const onSeenRef = useRef(onSeen);
  onSeenRef.current = onSeen;

  useEffect(() => {
    const root = ref.current;
    if (!root || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          const tall = e.boundingClientRect.height > window.innerHeight * 0.7;
          if (e.isIntersecting && (e.intersectionRatio >= 0.6 || (tall && e.intersectionRatio >= 0.3))) {
            onSeenRef.current(Number((e.target as HTMLElement).dataset.section));
            io.unobserve(e.target);
          }
        }
      },
      { threshold: [0.3, 0.6, 1] },
    );
    root.querySelectorAll("[data-section]").forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [lessonId]);

  return (
    <article
      ref={ref}
      id="reading"
      aria-label="Lesson reading"
      className="flex min-w-0 flex-[2_1_480px] flex-col gap-5 self-start rounded-3xl bg-surface p-5 shadow-[var(--shadow-xs)] md:p-6"
    >
      {children}
    </article>
  );
}
