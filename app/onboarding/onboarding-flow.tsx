"use client";

// Onboarding (design board 2): goal → platform + AI experience → weekly time → (optional)
// 5 quick questions → your roadmap. Saves the profile, the skill-check result and the
// learner's first name in this browser.

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ProgressBar } from "@heroui/react";
import { Brain, Briefcase, Check, ChevronLeft, CircleCheck, GraduationCap, Lightbulb } from "lucide-react";
import { fieldClass } from "@/components/ui";
import {
  buildPlan,
  GOALS,
  PLATFORMS,
  saveProfile,
  type AiLevel,
  type Goal,
  type Hours,
  type Platform,
} from "@/lib/profile";
import { useName } from "@/lib/settings";
import { writeStored } from "@/lib/use-stored";

const goalIcons: Record<Goal, typeof Brain> = { job: Briefcase, app: Lightbulb, upskill: Brain, school: GraduationCap };
const times: { h: Hours; t: string; d: string }[] = [
  { h: 2, t: "2 hours", d: "Casual · about 20 min a day" },
  { h: 5, t: "5 hours", d: "Steady · recommended" },
  { h: 10, t: "10 hours", d: "Serious · job-ready faster" },
  { h: 20, t: "20+ hours", d: "Bootcamp pace" },
];
const levels: { id: AiLevel; t: string }[] = [
  { id: "new", t: "New to AI" },
  { id: "some", t: "I chat with AI" },
  { id: "built", t: "I built with AI" },
];

/** Five no-code questions, each about one early lesson. A right answer means "you can skim it". */
const CHECK: { lesson: string; q: string; options: string[]; answer: number }[] = [
  { lesson: "1-1", q: "On a phone screen, what does a layout do?", options: ["Decides where text, pictures and buttons go", "Keeps the user's password safe", "Makes the app download faster"], answer: 0 },
  { lesson: "1-2", q: "In an app, what is “state”?", options: ["The country the user lives in", "Values that can change while the screen is open, like typed text", "The app's icon and name"], answer: 1 },
  { lesson: "1-3", q: "What does navigation do in an app?", options: ["Moves the user from one screen to another", "Shows a map", "Sorts a list from A to Z"], answer: 0 },
  { lesson: "2-1", q: "Where should the key for an AI service live?", options: ["Inside the app's code", "On your own server, never in the app", "In the app store description"], answer: 1 },
  { lesson: "2-2", q: "Why show an AI reply word by word (streaming)?", options: ["It makes answers more correct", "The screen feels alive instead of frozen while the answer is written", "It's the only way to call an AI"], answer: 1 },
];
const SKILLCHECK_KEY = "appmind.skillcheck";
type SkillCheck = { known: string[]; score: number; total: number; takenAt: string };

type Step = 1 | 2 | 3 | "check" | 4;

const optionBase =
  "flex w-full items-center gap-3 rounded-2xl bg-surface px-4 py-3 text-left text-foreground transition focus-visible:outline-2 focus-visible:outline-accent";
const ring = (on: boolean) => (on ? "ring-2 ring-accent" : "shadow-[var(--shadow-sm)] hover:bg-surface-secondary");
const cta =
  "flex h-[52px] w-full items-center justify-center rounded-full bg-accent text-base font-semibold text-accent-foreground hover:bg-accent-hover";
const h1 = "text-[28px] font-bold leading-[1.2] tracking-[-0.02em]";
const lead = "text-[15px] leading-normal text-muted";

export function OnboardingFlow({ idea }: { idea: string }) {
  const router = useRouter();
  const [, setName] = useName();
  const [step, setStep] = useState<Step>(1);
  const [goal, setGoal] = useState<Goal>(idea ? "app" : "job");
  const [platform, setPlatform] = useState<Platform>("flutter");
  const [aiLevel, setAiLevel] = useState<AiLevel>("some");
  const [hours, setHours] = useState<Hours>(5);
  const [answers, setAnswers] = useState<(number | null)[]>(CHECK.map(() => null));
  const [checked, setChecked] = useState(false);
  const [first, setFirst] = useState("");

  const plan = buildPlan({ platform, hours, aiLevel });
  const order: Step[] = [1, 2, 3, "check", 4];
  const idx = order.indexOf(step);
  const shown = step === "check" ? 3 : step; // the quick questions are part of step 3
  const pct = step === "check" ? 87 : (step as number) * 25;
  const next = () => setStep(order[Math.min(order.length - 1, idx + 1)]);
  const back = () => (idx === 0 ? router.push("/") : setStep(order[idx - 1]));

  const known = checked ? CHECK.filter((c, i) => answers[i] === c.answer).map((c) => c.lesson) : [];
  const score = known.length;

  function finishCheck(skip: boolean) {
    if (!skip) {
      setChecked(true);
      const result: SkillCheck = {
        known: CHECK.filter((c, i) => answers[i] === c.answer).map((c) => c.lesson),
        score: CHECK.filter((c, i) => answers[i] === c.answer).length,
        total: CHECK.length,
        takenAt: new Date().toISOString(),
      };
      writeStored(SKILLCHECK_KEY, result);
    }
    setStep(4);
  }

  function finish() {
    saveProfile({ goal, platform, aiLevel, hours, idea: idea || undefined, createdAt: new Date().toISOString() });
    const n = first.trim().slice(0, 40);
    if (n) setName(n);
    router.push("/dashboard");
  }

  const answeredAll = answers.every((a) => a !== null);
  const nums = known.map((id) => id.replace("-", ".")); // "1-2" → "1.2", as lessons show it
  const knownList = nums.length > 1 ? `${nums.slice(0, -1).join(", ")} and ${nums[nums.length - 1]}` : nums[0];

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-5 px-5 pb-7 pt-14">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={back}
          aria-label="Back"
          className="grid size-11 shrink-0 place-items-center rounded-full bg-surface text-foreground shadow-[var(--shadow-sm)]"
        >
          <ChevronLeft className="size-5" aria-hidden />
        </button>
        <ProgressBar aria-label={`Step ${shown} of 4`} value={pct} size="sm" className="flex-1">
          <ProgressBar.Track>
            <ProgressBar.Fill />
          </ProgressBar.Track>
        </ProgressBar>
        <span className="w-9 text-right text-[13px] text-muted">{shown}/4</span>
      </div>

      {idea && step !== 4 && (
        <p className="rounded-2xl bg-accent-soft px-4 py-3 text-sm text-accent-soft-foreground">
          Your idea: <strong>{idea}</strong>
        </p>
      )}

      {step === 1 && (
        <section className="flex flex-col gap-5">
          <header className="flex flex-col gap-2">
            <h1 className={h1}>What do you want to build?</h1>
            <p className={lead}>We use this to shape your roadmap and projects.</p>
          </header>
          <div className="flex flex-col gap-2.5">
            {(Object.keys(GOALS) as Goal[]).map((g) => {
              const Icon = goalIcons[g];
              return (
                <button key={g} type="button" aria-pressed={goal === g} onClick={() => setGoal(g)} className={`${optionBase} min-h-16 ${ring(goal === g)}`}>
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent-soft-foreground">
                    <Icon className="size-5" aria-hidden />
                  </span>
                  <span className="flex-1">
                    <span className="block text-base font-semibold">{GOALS[g].title}</span>
                    <span className="block text-[13px] text-muted">{GOALS[g].detail}</span>
                  </span>
                </button>
              );
            })}
            <button type="button" onClick={next} className="h-11 text-sm font-semibold text-accent">
              Not sure? Choose for me
            </button>
          </div>
        </section>
      )}

      {step === 2 && (
        <section className="flex flex-col gap-5">
          <header className="flex flex-col gap-2">
            <h1 className={h1}>Pick your platform</h1>
            <p className={lead}>Not sure? We picked Flutter for you — one app for Android and iPhone.</p>
          </header>
          <div className="grid grid-cols-2 gap-2.5">
            {(Object.keys(PLATFORMS) as Platform[]).map((p) => (
              <button
                key={p}
                type="button"
                aria-pressed={platform === p}
                onClick={() => setPlatform(p)}
                className={`${optionBase} min-h-28 flex-col items-start justify-center gap-1 ${ring(platform === p)}`}
              >
                <span className="font-mono text-xs text-muted">{PLATFORMS[p].lang}</span>
                <span className="text-[17px] font-semibold">{PLATFORMS[p].name}</span>
              </button>
            ))}
          </div>
          <div className="flex flex-col gap-2.5 rounded-2xl bg-surface p-4">
            <span id="ai-level" className="text-[15px] font-semibold">Have you used AI before?</span>
            <div role="group" aria-labelledby="ai-level" className="flex flex-wrap gap-2">
              {levels.map((l) => (
                <button
                  key={l.id}
                  type="button"
                  aria-pressed={aiLevel === l.id}
                  onClick={() => setAiLevel(l.id)}
                  className={`h-10 rounded-full px-4 text-sm ${aiLevel === l.id ? "bg-accent text-accent-foreground" : "bg-surface-secondary text-foreground"}`}
                >
                  {l.t}
                </button>
              ))}
            </div>
          </div>
        </section>
      )}

      {step === 3 && (
        <section className="flex flex-col gap-5">
          <header className="flex flex-col gap-2">
            <h1 className={h1}>How much time each week?</h1>
            <p className={lead}>Small and steady wins. You can change this any time.</p>
          </header>
          <div className="flex flex-col gap-2.5">
            {times.map((t) => (
              <button key={t.h} type="button" aria-pressed={hours === t.h} onClick={() => setHours(t.h)} className={`${optionBase} min-h-16 ${ring(hours === t.h)}`}>
                <span className="flex-1">
                  <span className="block text-base font-semibold">{t.t}</span>
                  <span className="block text-[13px] text-muted">{t.d}</span>
                </span>
              </button>
            ))}
          </div>
          <div className="flex items-start gap-2.5 rounded-2xl bg-accent-soft p-3.5 text-sm leading-normal text-accent-soft-foreground">
            <Lightbulb className="size-5 shrink-0" aria-hidden />
            <span>Next: 5 quick questions (optional) so you can skip what you already know. No coding needed to start.</span>
          </div>
        </section>
      )}

      {step === "check" && (
        <section className="flex flex-col gap-5">
          <header className="flex flex-col gap-2">
            <h1 className={h1}>5 quick questions</h1>
            <p className={lead}>Optional. Pick the answer that sounds right — it&apos;s fine to guess. No coding needed.</p>
          </header>
          <ol className="flex flex-col gap-3">
            {CHECK.map((c, i) => (
              <li key={c.lesson} className="flex flex-col gap-2 rounded-[20px] bg-surface p-4 shadow-[var(--shadow-sm)]">
                <span id={`q${i}`} className="text-[15px] font-semibold">
                  {i + 1}. {c.q}
                </span>
                <div role="group" aria-labelledby={`q${i}`} className="flex flex-col gap-1.5">
                  {c.options.map((o, j) => {
                    const on = answers[i] === j;
                    return (
                      <button
                        key={j}
                        type="button"
                        aria-pressed={on}
                        onClick={() => setAnswers((a) => a.map((x, k) => (k === i ? j : x)))}
                        className={`flex min-h-11 items-center gap-2 rounded-xl px-3 py-2 text-left text-sm ${on ? "bg-accent-soft font-semibold text-accent-soft-foreground" : "bg-surface-secondary"}`}
                      >
                        <span className="flex-1">{o}</span>
                        {on && <Check className="size-4" aria-hidden />}
                      </button>
                    );
                  })}
                </div>
              </li>
            ))}
          </ol>
        </section>
      )}

      {step === 4 && (
        <section className="flex flex-col gap-5">
          <header className="flex flex-col items-center gap-3 pt-2 text-center">
            <span className="grid size-[72px] place-items-center rounded-full bg-success-soft text-success-soft-foreground">
              <CircleCheck className="size-9" aria-hidden />
            </span>
            <h1 className="text-[26px] font-bold leading-[1.2] tracking-[-0.02em]">Your roadmap is ready</h1>
            <p className={lead}>
              {PLATFORMS[platform].name} + AI path, paced for {hours === 20 ? "20+" : hours} hours a week.
              {checked &&
                (score > 0
                  ? ` You already know ${score} of ${CHECK.length} basics, so you can skim lesson${score > 1 ? "s" : ""} ${knownList}.`
                  : " The quick questions showed where to start: right at the beginning.")}
            </p>
          </header>
          <ol className="flex flex-col gap-3 rounded-[20px] bg-surface p-4 shadow-[var(--shadow-sm)]">
            {plan.map((ph) => (
              <li key={ph.n} className="flex items-center gap-3">
                <span className="grid size-7 shrink-0 place-items-center rounded-full bg-accent-soft text-[13px] font-bold text-accent-soft-foreground">{ph.n}</span>
                <span className="flex-1 text-sm font-medium">{ph.title}</span>
                <span className="text-xs text-muted">{ph.weeks}</span>
              </li>
            ))}
          </ol>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="first-name" className="text-[15px] font-semibold">
              What should we call you? <span className="font-normal text-muted">(optional)</span>
            </label>
            <input
              id="first-name"
              value={first}
              maxLength={40}
              autoComplete="given-name"
              placeholder="Your first name"
              onChange={(e) => setFirst(e.target.value)}
              className={fieldClass}
            />
          </div>
        </section>
      )}

      <div className="mt-auto flex flex-col gap-2.5">
        {step === "check" ? (
          <>
            <button type="button" className={`${cta} disabled:opacity-50`} disabled={!answeredAll} onClick={() => finishCheck(false)}>
              {answeredAll ? "See my roadmap" : `Answer all 5 (${answers.filter((a) => a !== null).length}/5)`}
            </button>
            <button type="button" onClick={() => finishCheck(true)} className="h-11 text-sm font-semibold text-accent">
              Skip the questions
            </button>
          </>
        ) : step !== 4 ? (
          <button type="button" className={cta} onClick={next}>
            Continue
          </button>
        ) : (
          <button type="button" className={cta} onClick={finish}>
            Start week 1
          </button>
        )}
        <span className="text-center text-[13px] text-muted">
          Already learning?{" "}
          <Link href="/dashboard" className="text-accent">
            Open the app
          </Link>
        </span>
      </div>
    </main>
  );
}
