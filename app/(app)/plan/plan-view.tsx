"use client";

// My plan (design board 7): the personal roadmap with a 4-phase stepper, the lessons of a phase,
// an AI re-plan card (real pace logic), weekly time with real finish dates, and certificate progress.

import { useState } from "react";
import Link from "next/link";
import { Button, buttonVariants, Chip, Label, ProgressBar, Spinner } from "@heroui/react";
import { Check, CirclePlay, Circle, FolderCode, Lock, RefreshCw, RotateCcw } from "lucide-react";
import { fieldClass, NeedsProfile } from "@/components/ui";
import { certificates } from "@/lib/achievements";
import { useActivity } from "@/lib/activity";
import { lessonNumber, MODULES, nextLesson, paceLabel, planWeeks, scheduledWeek } from "@/lib/curriculum";
import { buildPlan, GOALS, PLATFORMS, type AiLevel, type Goal, type Hours, type Platform, type Profile } from "@/lib/profile";
import { lessonProgress, lessonStarted, useKnownLessons, useProgress } from "@/lib/progress";
import { useProjects } from "@/lib/projects";
import { finishDate, missedDaysThisWeek, pace, replanSuggestion, shortDate, useReplan } from "@/lib/review-plan";
import { useProfile } from "@/lib/use-profile";
import { useXp } from "@/lib/xp";

const HOURS: { h: Hours; t: string; d: string }[] = [
  { h: 2, t: "2 hours", d: "Casual" },
  { h: 5, t: "5 hours", d: "Steady · recommended" },
  { h: 10, t: "10 hours", d: "Serious" },
  { h: 20, t: "20+ hours", d: "Bootcamp pace" },
];
const LEVELS: { id: AiLevel; t: string }[] = [
  { id: "new", t: "New to AI" },
  { id: "some", t: "I chat with AI" },
  { id: "built", t: "I built with AI" },
];

const card = "flex flex-col gap-3.5 rounded-3xl bg-surface p-5 shadow-[var(--shadow-xs)]";

export function PlanView() {
  const [profile, setProfile, profileLoaded] = useProfile();
  const { progress, loaded, doneCount, total, isDone } = useProgress();
  const known = useKnownLessons();
  const activity = useActivity();
  const { projects } = useProjects();
  const xp = useXp();
  const { replan, moveBack, resetShift, keep, keptToday } = useReplan();
  const [editing, setEditing] = useState(false);
  const [saved, setSaved] = useState("");
  const [shownPhase, setShownPhase] = useState<number | null>(null);
  const [hours, setHours] = useState<number | null>(null);

  if (!profileLoaded || !loaded) return <main className="flex flex-1 items-center justify-center"><Spinner /></main>;
  if (!profile) return <NeedsProfile />;

  const platform = PLATFORMS[profile.platform];
  const plan = buildPlan(profile);
  const p = pace(profile, doneCount, replan.shift);
  const next = nextLesson(progress.completed);
  const currentPhase = next ? next.module : 4;
  const phase = shownPhase ?? currentPhase;
  const mod = MODULES[phase - 1];
  const created = new Date(profile.createdAt);
  const goalText = GOALS[profile.goal].title;
  const missed = missedDaysThisWeek(activity.week, progress.activeDays, profile.createdAt);
  const suggestion = replanSuggestion({ profile, progress, doneCount, shift: replan.shift, missedDays: missed });
  const slider = hours ?? profile.hours;
  const alt = slider + 3 <= 20 ? slider + 3 : slider - 3;
  const finishAt = finishDate(slider, doneCount);
  const finishAlt = finishDate(alt, doneCount);
  const path = certificates(progress, profile.platform, projects, xp.events).find((c) => c.kind === "path")!;
  const latestProject = [...projects].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0];

  /** First week of a phase, moved back when the learner moved the plan (only for phases not finished). */
  const phaseLabel = (n: number, weeks: string, finished: boolean) => {
    if (!replan.shift || finished) return weeks;
    return weeks.replace(/\d+/g, (w) => String(Number(w) + replan.shift));
  };

  function saveProfile(next: Profile, message: string) {
    setProfile(next);
    setSaved(message);
  }

  return (
    <main className="flex min-w-0 flex-1 flex-col gap-6 px-5 pb-10 pt-6 md:px-8">
      <div className="flex flex-wrap items-end gap-4">
        <div className="flex min-w-0 flex-[1_1_360px] flex-col gap-1.5">
          <span className="text-[13px] text-muted">
            Built for you on {shortDate(created, created.getFullYear() !== new Date().getFullYear())} · goal: {goalText.charAt(0).toLowerCase() + goalText.slice(1)}
          </span>
          <h1 className="text-[28px] font-bold tracking-[-0.02em]">
            {platform.name} + AI · {p.totalWeeks}-week roadmap
          </h1>
        </div>
        <Button
          variant="secondary"
          onPress={() => {
            setEditing((e) => !e);
            setSaved("");
          }}
          aria-expanded={editing}
          aria-controls="edit-plan"
        >
          {editing ? "Close" : "Change goal"}
        </Button>
        {next ? (
          <Link href={`/lessons/${next.id}`} className={buttonVariants()}>
            Continue week {p.week}
          </Link>
        ) : (
          <Link href="/projects" className={buttonVariants()}>Ship your capstone</Link>
        )}
      </div>

      {saved && !editing && (
        <p role="status" className="rounded-2xl bg-success-soft px-4 py-3 text-sm text-success-soft-foreground">{saved}</p>
      )}

      {editing && (
        <div className="flex flex-col gap-2">
          <EditPlan
            profile={profile}
            onCancel={() => setEditing(false)}
            onSave={(n) => {
              saveProfile(n, "Your plan is updated. Your lesson progress is kept.");
              setEditing(false);
            }}
          />
          <Link href="/onboarding" className="flex min-h-9 items-center gap-1.5 self-start text-sm text-muted hover:text-foreground">
            <RotateCcw className="size-4" aria-hidden />
            Start over with new questions
          </Link>
        </div>
      )}

      <ol aria-label="Roadmap phases" className="grid grid-cols-[repeat(auto-fit,minmax(170px,1fr))] gap-3">
        {plan.map((ph) => {
          const m = MODULES[ph.n - 1];
          const done = m.lessons.filter((l) => isDone(l.id)).length;
          const finished = done === m.lessons.length;
          const here = ph.n === currentPhase && !finished;
          const pct = Math.round(m.lessons.reduce((s, l) => s + lessonProgress(progress, l), 0) / m.lessons.length);
          const prevDone = ph.n === 1 || MODULES[ph.n - 2].lessons.every((l) => isDone(l.id));
          const weeks = phaseLabel(ph.n, ph.weeks, finished);
          const status = finished ? "Done" : here ? `You are here · ${pct}%` : prevDone ? `Ready · ${done}/${m.lessons.length} lessons` : `Starts week ${weeks.match(/\d+/)?.[0] ?? ""}`;
          const selected = phase === ph.n;
          return (
            <li key={ph.n}>
              <button
                type="button"
                onClick={() => setShownPhase(ph.n)}
                aria-pressed={selected}
                aria-current={here ? "step" : undefined}
                className={`flex h-full w-full flex-col gap-1.5 rounded-[20px] p-4 text-left shadow-[var(--shadow-xs)] ${
                  here ? "bg-accent text-accent-foreground" : "bg-surface text-foreground hover:bg-surface-secondary"
                } ${selected ? "ring-2 ring-accent ring-offset-2 ring-offset-background" : ""}`}
              >
                <span className="text-xs font-semibold opacity-85">{weeks}</span>
                <span className="text-base font-bold">{ph.title}</span>
                <span className="flex items-center gap-1 text-[13px] opacity-85">
                  {finished && <Check className="size-3.5" aria-hidden />}
                  {!finished && !here && !prevDone && <Lock className="size-3.5" aria-hidden />}
                  {status}
                </span>
              </button>
            </li>
          );
        })}
      </ol>

      <div className="flex flex-wrap items-start gap-5">
        <section aria-labelledby="phase-title" className={`${card} min-w-0 flex-[2_1_480px] gap-0`}>
          <h2 id="phase-title" className="mb-3 text-lg font-semibold">Phase {phase} · {plan[phase - 1].title}</h2>
          <ol>
            {mod.lessons.map((l) => {
              const done = isDone(l.id);
              const now = !done && (next?.id === l.id || lessonStarted(progress, l.id));
              const score = progress.quizScores[l.id];
              const state = done
                ? { icon: Check, dot: "bg-success text-[#18181B]", tag: "Done", color: "success" as const }
                : now
                  ? { icon: CirclePlay, dot: "bg-accent text-white", tag: "In progress", color: "accent" as const }
                  : { icon: Circle, dot: "bg-surface-secondary text-muted", tag: "Up next", color: "default" as const };
              const inLesson = lessonProgress(progress, l);
              return (
                <li key={l.id} className="flex gap-4">
                  <div className="flex w-8 shrink-0 flex-col items-center">
                    <span className={`grid size-8 place-items-center rounded-full ${state.dot}`}>
                      <state.icon className="size-4" aria-hidden />
                    </span>
                    <span className="min-h-4 w-0.5 flex-1 bg-separator" aria-hidden />
                  </div>
                  <Link href={`/lessons/${l.id}`} className="-mt-1 flex flex-1 flex-wrap items-center gap-x-3 gap-y-2 rounded-xl pb-[18px] pt-1 hover:opacity-80">
                    <div className="min-w-0 flex-[1_1_260px]">
                      <div className="text-[15px] font-semibold">Lesson {lessonNumber(l.id)} · {l.title}</div>
                      <div className="text-[13px] text-muted">
                        {done
                          ? `Quiz ${score ?? "–"}%`
                          : now
                            ? `${inLesson}% done`
                            : `${l.minutes} min`}{" "}
                        · week {scheduledWeek(l.id, profile.hours) + (done ? 0 : replan.shift)}
                        {known.includes(l.id) && !done ? " · you know this — skim it" : ""}
                      </div>
                    </div>
                    <Chip size="sm" variant="soft" color={state.color}>
                      <Chip.Label>{state.tag}</Chip.Label>
                    </Chip>
                  </Link>
                </li>
              );
            })}
            {phase === 4 && (
              <li className="flex gap-4">
                <div className="flex w-8 shrink-0 flex-col items-center">
                  <span className="grid size-8 place-items-center rounded-full bg-warning-soft text-warning-soft-foreground">
                    <FolderCode className="size-4" aria-hidden />
                  </span>
                </div>
                <Link href={latestProject ? `/projects/${latestProject.id}` : "/build"} className="-mt-1 flex flex-1 flex-wrap items-center gap-x-3 gap-y-2 pt-1 hover:opacity-80">
                  <div className="min-w-0 flex-[1_1_260px]">
                    <div className="text-[15px] font-semibold">Project: {latestProject ? latestProject.name : "your capstone AI app"}</div>
                    <div className="text-[13px] text-muted">
                      {latestProject ? `Status: ${latestProject.status} · reviewed by AI in Project Studio` : "Plan it with Build with AI, then ship it to testers"}
                    </div>
                  </div>
                  <Chip size="sm" variant="soft" color="warning"><Chip.Label>Project</Chip.Label></Chip>
                </Link>
              </li>
            )}
          </ol>
        </section>

        <aside className="flex min-w-0 flex-[1_1_300px] flex-col gap-5">
          <section className={card} aria-labelledby="replan-title">
            <div className="flex items-center gap-2">
              <RefreshCw className="size-5 text-accent" aria-hidden />
              <h2 id="replan-title" className="text-base font-semibold">AI re-plan</h2>
            </div>
            <p className="text-sm leading-relaxed text-muted">
              {keptToday && (suggestion.kind === "behind" || suggestion.kind === "ahead")
                ? "Okay, keeping your plan as it is. I'll check your pace again tomorrow."
                : suggestion.text}
            </p>
            {!keptToday && (suggestion.kind === "behind" || suggestion.kind === "ahead") && (
              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  onPress={() => {
                    if (suggestion.kind === "behind") {
                      moveBack(suggestion.weeks);
                      setSaved(`Moved the rest of your plan back ${suggestion.weeks} week${suggestion.weeks === 1 ? "" : "s"}.`);
                    } else {
                      saveProfile({ ...profile, hours: suggestion.hours as Hours }, `Your plan now uses ${suggestion.hours} hours a week.`);
                    }
                  }}
                >
                  Apply
                </Button>
                <Button size="sm" variant="ghost" onPress={keep}>Keep as is</Button>
              </div>
            )}
            {replan.shift > 0 && (
              <p className="text-xs text-muted">
                Your plan was moved back {replan.shift} week{replan.shift === 1 ? "" : "s"}.{" "}
                <button type="button" onClick={resetShift} className="font-medium text-accent hover:underline">Undo</button>
              </p>
            )}
          </section>

          <section className={card} aria-labelledby="time-title">
            <h2 id="time-title" className="text-base font-semibold">Weekly time</h2>
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between text-sm">
                <label htmlFor="hours" className="font-medium">Hours per week</label>
                <span className="font-semibold">{slider} h</span>
              </div>
              <input
                id="hours"
                type="range"
                min={2}
                max={20}
                step={1}
                value={slider}
                onChange={(e) => setHours(Number(e.target.value))}
                aria-valuetext={`${slider} hours a week`}
                className="h-11 w-full cursor-pointer accent-[var(--accent)]"
              />
            </div>
            <span className="text-[13px] leading-normal text-muted">
              {finishAt && finishAlt
                ? `At ${slider} h/week you finish on ${shortDate(finishAt, true)}. At ${alt} h, ${shortDate(finishAlt, true)}.`
                : `You finished all ${total} lessons. Spend your time on your capstone.`}{" "}
              {paceLabel(slider)}.
            </span>
            {slider !== profile.hours && (
              <div className="flex flex-wrap gap-2">
                <Button size="sm" onPress={() => { saveProfile({ ...profile, hours: slider as Hours }, `Your plan now uses ${slider} hours a week (${planWeeks(slider)} weeks in total).`); setHours(null); }}>
                  Save {slider} h a week
                </Button>
                <Button size="sm" variant="ghost" onPress={() => setHours(null)}>Cancel</Button>
              </div>
            )}
          </section>

          <section className={card} aria-labelledby="cert-title">
            <h2 id="cert-title" className="text-base font-semibold">Certificate</h2>
            <ProgressBar value={path.percent}>
              <Label className="text-sm">{path.title}</Label>
              <ProgressBar.Output />
              <ProgressBar.Track>
                <ProgressBar.Fill />
              </ProgressBar.Track>
            </ProgressBar>
            <span className="text-[13px] text-muted">
              {path.earned ? (
                <>Earned! <Link href="/career" className="text-accent">See it in Jobs & interviews</Link></>
              ) : (
                `Needs: ${path.needs.join(", ")}.`
              )}
            </span>
          </section>
        </aside>
      </div>
    </main>
  );
}

function Choice({ selected, onPress, children }: { selected: boolean; onPress: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onPress}
      className={`flex min-h-11 items-center rounded-2xl border px-3.5 py-2 text-left text-sm ${
        selected ? "border-accent bg-accent-soft font-medium text-accent" : "border-separator hover:bg-default/40"
      }`}
    >
      {children}
    </button>
  );
}

function EditPlan({ profile, onSave, onCancel }: { profile: Profile; onSave: (p: Profile) => void; onCancel: () => void }) {
  const [goal, setGoal] = useState<Goal>(profile.goal);
  const [platform, setPlatform] = useState<Platform>(profile.platform);
  const [aiLevel, setAiLevel] = useState<AiLevel>(profile.aiLevel);
  const [hours, setHours] = useState<Hours>(profile.hours);
  const [idea, setIdea] = useState(profile.idea ?? "");

  return (
    <form
      id="edit-plan"
      aria-label="Edit my plan"
      className="flex flex-col gap-5 rounded-3xl bg-surface p-5 shadow-sm"
      onSubmit={(e) => {
        e.preventDefault();
        onSave({ ...profile, goal, platform, aiLevel, hours, idea: idea.trim() || undefined });
      }}
    >
      <h2 className="font-semibold">Edit my plan</h2>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm font-semibold">What do you want to do?</legend>
        <div className="flex flex-wrap gap-2">
          {(Object.keys(GOALS) as Goal[]).map((g) => (
            <Choice key={g} selected={goal === g} onPress={() => setGoal(g)}>{GOALS[g].title}</Choice>
          ))}
        </div>
      </fieldset>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm font-semibold">Platform</legend>
        <div className="flex flex-wrap gap-2">
          {(Object.keys(PLATFORMS) as Platform[]).map((p) => (
            <Choice key={p} selected={platform === p} onPress={() => setPlatform(p)}>
              {PLATFORMS[p].name} <span className="ml-1.5 font-mono text-xs text-muted">{PLATFORMS[p].lang}</span>
            </Choice>
          ))}
        </div>
      </fieldset>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm font-semibold">Your AI experience</legend>
        <div className="flex flex-wrap gap-2">
          {LEVELS.map((l) => (
            <Choice key={l.id} selected={aiLevel === l.id} onPress={() => setAiLevel(l.id)}>{l.t}</Choice>
          ))}
        </div>
      </fieldset>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm font-semibold">Time each week</legend>
        <div className="flex flex-wrap gap-2">
          {HOURS.map((t) => (
            <Choice key={t.h} selected={hours === t.h} onPress={() => setHours(t.h)}>
              {t.t} <span className="ml-1.5 text-xs text-muted">{t.d}</span>
            </Choice>
          ))}
        </div>
        <p className="text-sm text-muted">
          About {planWeeks(hours)} weeks in total · {paceLabel(hours)}
        </p>
      </fieldset>

      <div className="flex flex-col gap-2">
        <label htmlFor="plan-idea" className="text-sm font-semibold">Your app idea (optional)</label>
        <input
          id="plan-idea"
          value={idea}
          onChange={(e) => setIdea(e.target.value)}
          maxLength={200}
          placeholder="e.g. An app that explains my electricity bill"
          className={fieldClass}
        />
      </div>

      <div className="flex flex-wrap gap-2">
        <Button type="submit">Save my plan</Button>
        <Button variant="tertiary" onPress={onCancel}>Cancel</Button>
      </div>
    </form>
  );
}
