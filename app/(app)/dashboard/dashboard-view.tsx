"use client";

// Home (design boards 5 and 3): one responsive page. Phones (< md) get the mobile home layout,
// wider screens the learner dashboard. Everything comes from the learner's real data.

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Button, Label, ProgressBar, Spinner } from "@heroui/react";
import {
  ArrowUp,
  Bell,
  BellDot,
  Bot,
  ChevronRight,
  Circle,
  CircleCheck,
  CirclePlay,
  Clock,
  Code,
  Compass,
  Copy,
  Diamond,
  Ear,
  Flame,
  RotateCcw,
  Trophy,
  Workflow,
} from "lucide-react";
import { Avatar } from "@/components/avatar";
import { NeedsProfile } from "@/components/ui";
import { useTutor } from "@/components/tutor";
import { challengeOfWeek } from "@/app/(app)/community/challenges";
import { skillLevels } from "@/lib/achievements";
import { useActivity } from "@/lib/activity";
import { getLesson, lessonMinutes, lessonNumber, lessonTopic, moduleOf, nextLesson } from "@/lib/curriculum";
import { challengeForDay } from "@/lib/daily-challenge";
import { useFlashcards } from "@/lib/flashcards";
import { greetingKey, useT } from "@/lib/i18n";
import { PLATFORMS } from "@/lib/profile";
import { dayKey, lessonProgress, lessonStarted, useKnownLessons, useProgress } from "@/lib/progress";
import { useProjects } from "@/lib/projects";
import { coachSuggestion, coachTip, pace, useCoachDismissed, useReplan, useTodayPlan, type CoachSuggestion } from "@/lib/review-plan";
import { firstName, useName, useSettings } from "@/lib/settings";
import { useProfile } from "@/lib/use-profile";
import { useStored } from "@/lib/use-stored";
import { formatXp, useXp, weekStartKey, XP_FOR } from "@/lib/xp";

type PlanItem = { key: string; icon: typeof Circle; color: string; t: string; m: string; minutes: number; done: boolean; href: string };

const card = "flex flex-col gap-3.5 rounded-3xl bg-surface p-5 shadow-[var(--shadow-xs)]";

export function DashboardView() {
  const [profile, , profileLoaded] = useProfile();
  const { progress, loaded: progressLoaded, percent, streak, doneCount, total } = useProgress();
  const known = useKnownLessons();
  const xp = useXp();
  const activity = useActivity();
  const { projects } = useProjects();
  const flash = useFlashcards(progress);
  const todayPlan = useTodayPlan();
  const [coachHidden, dismissCoach] = useCoachDismissed();
  const { replan } = useReplan();
  const [name] = useName();
  const [settings] = useSettings();
  const t = useT();
  const tutor = useTutor();
  // Simple view is on by default, like the design. Remembered on this device.
  const [simple, setSimple] = useStored<boolean>("appmind.home.simple", true);

  const today = dayKey();
  const lessonsToday = useMemo(
    () => xp.events.filter((e) => e.day === today && e.key?.startsWith("lesson:")).map((e) => e.key!.slice(7)),
    [xp.events, today],
  );

  if (!profileLoaded || !progressLoaded) return <main className="flex flex-1 items-center justify-center"><Spinner /></main>;
  if (!profile) return <NeedsProfile />;

  const platform = PLATFORMS[profile.platform].name;
  const next = nextLesson(progress.completed);
  const nextMod = next ? moduleOf(next.id)! : null;
  const p = pace(profile, doneCount, replan.shift);
  const first = firstName(name);
  const inLesson = next ? lessonProgress(progress, next) : 0;
  const started = next ? lessonStarted(progress, next.id) : false;
  const mins = next ? lessonMinutes(next) : { read: 0, lab: 0 };
  const daily = challengeForDay(today);
  const dailyDone = xp.hasKey(`daily:${today}`);
  const community = challengeOfWeek().challenge;
  const latestProject = [...projects].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0];

  // Today's plan: coach reviews, lessons finished today, the next lesson, the daily challenge, flashcards.
  const items: PlanItem[] = [];
  for (const id of todayPlan.reviews) {
    const l = getLesson(id);
    if (!l) continue;
    const done = todayPlan.done.includes(id);
    items.push({ key: `review-${id}`, icon: done ? CircleCheck : RotateCcw, color: done ? "text-success-soft-foreground" : "text-accent", t: `Review: ${l.title}`, m: done ? "Done" : "6 min", minutes: 6, done, href: `/flashcards?lesson=${id}` });
  }
  for (const id of lessonsToday) {
    const l = getLesson(id);
    if (!l) continue;
    items.push({ key: `done-${id}`, icon: CircleCheck, color: "text-success-soft-foreground", t: `Lesson ${lessonNumber(id)} + code lab`, m: "Done", minutes: l.minutes, done: true, href: `/lessons/${id}` });
  }
  if (next) {
    items.push({ key: "next", icon: CirclePlay, color: "text-accent", t: `Lesson ${lessonNumber(next.id)} + code lab`, m: `${next.minutes} min`, minutes: next.minutes, done: false, href: `/lessons/${next.id}${started ? "#lab" : ""}` });
  }
  items.push({ key: "daily", icon: dailyDone ? CircleCheck : Clock, color: dailyDone ? "text-success-soft-foreground" : "text-warning-soft-foreground", t: "Daily challenge", m: dailyDone ? "Done" : `${daily.minutes} min`, minutes: daily.minutes, done: dailyDone, href: "/challenge" });
  if (flash.cards.length > 0) {
    const fdone = flash.due.length === 0;
    items.push({ key: "cards", icon: fdone ? CircleCheck : Circle, color: fdone ? "text-success-soft-foreground" : "text-muted", t: `Flashcards: ${flash.due.length} due`, m: fdone ? "Done" : "5 min", minutes: 5, done: fdone, href: "/flashcards" });
  }
  const planMinutes = items.reduce((s, i) => s + i.minutes, 0);

  const coach = coachHidden
    ? coachTip(next?.module ?? 0)
    : coachSuggestion({ progress, dueCards: flash.due.length, reviewsToday: todayPlan.reviews, nextModule: next?.module ?? 0 });
  const askContext = next
    ? `Learner's next lesson: ${lessonNumber(next.id)} ${next.title} (${next.summary}). Platform: ${platform}. ${doneCount} of ${total} lessons done.`
    : `The learner finished all ${total} lessons and is building their capstone app on ${platform}.`;

  const lessonsThisWeek = xp.events.filter((e) => e.day >= weekStartKey() && e.key?.startsWith("lesson:")).length;
  const shipped = projects.filter((x) => x.status === "shipped" || x.published).length;
  const nextProject = projects.find((x) => x.status === "building" || x.status === "testing") ?? projects.find((x) => x.status === "idea");
  const stats = [
    { l: "Lessons done", v: String(doneCount), d: lessonsThisWeek ? `+${lessonsThisWeek} this week` : `${total - doneCount} to go`, warn: false },
    { l: "XP", v: formatXp(xp.total), d: `+${formatXp(xp.thisWeek)} this week`, warn: false },
    { l: "Projects shipped", v: String(shipped), d: nextProject ? `Next: ${nextProject.name}` : "Start one in Build with AI", warn: false },
    {
      l: "Roadmap",
      v: `${percent}%`,
      d: doneCount === total ? "All lessons done" : p.behind ? `${p.behind} lesson${p.behind === 1 ? "" : "s"} behind` : `On track for week ${p.totalWeeks}`,
      warn: p.behind > 0,
    },
  ];

  const goal = Math.round((profile.hours * 60) / 7);

  function coachAction(c: CoachSuggestion) {
    if (c.kind === "review") return { label: `Add ${c.minutes}-min review`, mobile: "Add review to today", onPress: () => todayPlan.addReview(c.lessonId) };
    if (c.kind === "lab") return { label: "Open the code lab", mobile: "Open the code lab", href: `/lessons/${c.lessonId}#lab` };
    if (c.kind === "flashcards") return { label: "Review flashcards", mobile: "Review flashcards", href: "/flashcards" };
    return null;
  }
  const action = coachAction(coach);

  const nextCard = next ? (
    <>
      <span className="text-[13px] opacity-90">Your next step · about {next.minutes} min</span>
      <h2 className="text-[26px] font-bold leading-tight tracking-[-0.02em]">
        Lesson {lessonNumber(next.id)} · {next.title}
      </h2>
      <div className="flex flex-wrap gap-4 text-sm">
        <span>Reading · {mins.read} min</span>
        <span>Code lab · {mins.lab} min</span>
        <span>Quiz · {next.quiz.length} questions</span>
        {known.includes(next.id) && <span className="font-semibold">You know this — skim it</span>}
      </div>
    </>
  ) : (
    <>
      <span className="text-[13px] opacity-90">All {total} lessons done</span>
      <h2 className="text-[26px] font-bold leading-tight tracking-[-0.02em]">Time to ship your capstone app</h2>
      <p className="text-sm">Use your spec and README from Module 4, and send a build to testers.</p>
    </>
  );

  return (
    <>
      {/* ---------------- Phone layout (board 3) ---------------- */}
      <main className="flex min-w-0 flex-1 flex-col gap-4 px-5 pb-6 pt-6 md:hidden">
        <div className="flex items-center gap-3">
          <Avatar name={name || "You"} size="md" />
          <div className="min-w-0 flex-1">
            <div className="text-[13px] text-muted">{t(greetingKey())}</div>
            {first ? (
              <h1 className="truncate text-lg font-bold">{first}</h1>
            ) : (
              <Link href="/settings" className="text-lg font-bold text-accent">Add your name</Link>
            )}
          </div>
          <Link
            href="/settings"
            aria-label={flash.due.length || !dailyDone ? "Reminders: you have things to do today" : "Reminders"}
            className="grid size-11 place-items-center rounded-full bg-surface text-foreground shadow-[var(--shadow-sm)]"
          >
            {flash.due.length || !dailyDone ? <BellDot className="size-5" aria-hidden /> : <Bell className="size-5" aria-hidden />}
          </Link>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <Tile icon={Flame} color="text-warning-soft-foreground" value={`${streak} ${streak === 1 ? "day" : "days"}`} label="Streak" />
          <Tile icon={Diamond} color="text-accent" value={formatXp(xp.total)} label="XP" />
          <Tile icon={Compass} color="text-success-soft-foreground" value={`${percent}%`} label="Roadmap" />
        </div>

        <section className="flex flex-col gap-3 rounded-3xl bg-accent p-[18px] text-accent-foreground">
          {next && nextMod ? (
            <>
              <div className="flex justify-between gap-2 text-xs opacity-90">
                <span>{started ? "Continue" : "Start"} · {platform} + AI</span>
                <span>Module {nextMod.n} · Lesson {nextMod.lessons.findIndex((l) => l.id === next.id) + 1}</span>
              </div>
              <h2 className="text-xl font-bold leading-tight">{next.title}</h2>
              <InLessonBar value={inLesson} label={`${inLesson}% of this lesson done`} thin />
              <div className="flex items-center justify-between gap-2">
                <span className="text-[13px]">{Math.max(1, Math.round(next.minutes * (1 - inLesson / 100)))} min left</span>
                <Link href={`/lessons/${next.id}`} className="flex h-10 items-center rounded-full bg-white px-[18px] text-sm font-semibold text-accent-soft-foreground">
                  {started ? "Resume" : "Start"}
                </Link>
              </div>
            </>
          ) : (
            <>
              <span className="text-xs opacity-90">All lessons done</span>
              <h2 className="text-xl font-bold leading-tight">Ship your capstone app</h2>
              <Link href="/plan" className="flex h-10 items-center self-start rounded-full bg-white px-[18px] text-sm font-semibold text-accent-soft-foreground">View roadmap</Link>
            </>
          )}
        </section>

        <nav aria-label="Quick actions" className="grid grid-cols-4 gap-2">
          <QuickAction icon={Bot} label="Ask tutor" onPress={() => tutor.open({ context: askContext })} />
          <QuickAction icon={Code} label="Code lab" href={next ? `/lessons/${next.id}#lab` : "/lessons"} />
          <QuickAction icon={Copy} label="Flashcards" href="/flashcards" badge={flash.due.length || undefined} />
          <QuickAction icon={Workflow} label="Agent" href="/build" />
        </nav>

        <Link href="/challenge" className="flex items-center gap-3 rounded-[20px] bg-surface p-4">
          <span className="grid size-11 shrink-0 place-items-center rounded-[14px] bg-warning-soft text-warning-soft-foreground">
            {dailyDone ? <CircleCheck className="size-[22px]" aria-hidden /> : <Clock className="size-[22px]" aria-hidden />}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[15px] font-semibold">Daily challenge</span>
            <span className="block text-[13px] text-muted">
              {daily.title} · {dailyDone ? "Done today" : `${daily.minutes} min · +${XP_FOR.challenge} XP`}
            </span>
          </span>
          <ChevronRight className="size-[18px] shrink-0 text-muted" aria-hidden />
        </Link>

        <section className="flex flex-col gap-2 rounded-[20px] bg-surface p-4">
          <div className="flex items-center gap-2">
            <Bot className="size-[18px] text-accent" aria-hidden />
            <h2 className="text-sm font-semibold">{coach.kind === "tip" ? "AI coach tip" : "AI coach noticed"}</h2>
          </div>
          <p className="text-sm leading-normal text-muted">{coach.text}</p>
          {action && (
            <div className="flex flex-wrap gap-2">
              {action.href ? (
                <Link href={action.href} className="flex h-9 items-center rounded-full bg-surface-secondary px-4 text-sm font-medium">{action.mobile}</Link>
              ) : (
                <Button size="sm" variant="tertiary" onPress={action.onPress}>{action.mobile}</Button>
              )}
              <Button size="sm" variant="ghost" onPress={dismissCoach}>Not now</Button>
            </div>
          )}
        </section>
      </main>

      {/* ---------------- Desktop / tablet layout (board 5) ---------------- */}
      <main className="hidden min-w-0 flex-1 flex-col gap-6 px-8 pb-10 pt-6 md:flex">
        <div className="flex flex-wrap items-center gap-4">
          <div className="min-w-0 flex-[1_1_320px]">
            <h1 className="text-[28px] font-bold tracking-[-0.02em]">{first ? `Welcome back, ${first}` : "Welcome back"}</h1>
            <p className="text-[15px] text-muted">
              Week {p.week} of {p.totalWeeks} · {platform} + AI path
              {!first && (
                <>
                  {" · "}
                  <Link href="/settings" className="text-accent">Add your name</Link>
                </>
              )}
            </p>
          </div>
          <button
            type="button"
            aria-pressed={simple}
            onClick={() => setSimple(!simple)}
            className="flex h-11 items-center gap-2.5 rounded-full bg-surface pl-4 pr-2 text-sm font-medium shadow-[var(--shadow-xs)]"
          >
            Simple view
            <span className={`flex h-6 w-10 items-center rounded-full p-0.5 ${simple ? "justify-end bg-accent" : "justify-start bg-surface-tertiary"}`}>
              <span className="size-5 rounded-full bg-white shadow-[var(--shadow-sm)]" />
            </span>
          </button>
          <span className="flex h-7 items-center gap-1 rounded-full bg-warning-soft px-3 text-sm font-medium text-warning-soft-foreground">
            <Flame className="size-3.5" aria-hidden />
            {streak > 0 ? `${streak}-day streak` : "Start a streak today"}
          </span>
          <Avatar name={name || "You"} size="md" online />
        </div>

        <AskBox
          language={settings.language}
          suggestions={[
            "What should I do next?",
            ...(next ? [`Explain ${lessonTopic(next.id)} simply`] : []),
            "Help me fix an error",
          ]}
          project={latestProject ? { name: latestProject.name, href: `/projects/${latestProject.id}` } : null}
          onAsk={(q) => tutor.open({ question: q, context: askContext })}
        />

        <div className="flex flex-wrap gap-5">
          <section className="flex min-w-0 flex-[2_1_460px] flex-col gap-3.5 rounded-3xl bg-accent p-6 text-accent-foreground">
            {nextCard}
            {next && <InLessonBar value={inLesson} label={`${inLesson}% of this lesson done: reading, lab checks and quiz`} />}
            <div className="flex flex-wrap gap-2.5">
              <Link
                href={next ? `/lessons/${next.id}` : "/lessons/4-3"}
                className="flex h-11 items-center rounded-full bg-white px-[22px] text-[15px] font-semibold text-accent-soft-foreground"
              >
                {next ? (started ? "Resume lesson" : "Start lesson") : "Review the capstone lesson"}
              </Link>
              <Link href="/plan" className="flex h-11 items-center rounded-full bg-white/15 px-[22px] text-[15px] font-medium text-white hover:bg-white/25">
                View roadmap
              </Link>
            </div>
          </section>

          <section className={`${card} min-w-0 flex-[1_1_280px]`}>
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold">Today&apos;s plan</h2>
              <span className="text-[13px] text-muted">{planMinutes} min</span>
            </div>
            <ul className="flex flex-col gap-1">
              {items.map((i) => (
                <li key={i.key}>
                  <Link href={i.href} className="-mx-2 flex min-h-11 items-center gap-3 rounded-xl px-2 hover:bg-surface-secondary">
                    <i.icon className={`size-5 shrink-0 ${i.color}`} aria-hidden />
                    <span className={`flex-1 text-sm font-medium ${i.done ? "text-muted" : ""}`}>
                      {i.t}
                      {i.done && <span className="sr-only"> (done)</span>}
                    </span>
                    <span className="text-[13px] text-muted">{i.m}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        </div>

        {!simple && (
          <div className="grid grid-cols-[repeat(auto-fit,minmax(180px,1fr))] gap-5">
            {stats.map((s) => (
              <div key={s.l} className={`${card} gap-1.5`}>
                <span className="text-[13px] text-muted">{s.l}</span>
                <span className="text-[28px] font-bold">{s.v}</span>
                <span className={`truncate text-[13px] ${s.warn ? "text-warning-soft-foreground" : "text-success-soft-foreground"}`}>{s.d}</span>
              </div>
            ))}
          </div>
        )}

        <div className="flex flex-wrap gap-5">
          {!simple && (
            <>
              <section className={`${card} min-w-0 flex-[1_1_320px]`}>
                <h2 className="text-base font-semibold">This week</h2>
                <WeekChart week={activity.week} goal={goal} />
                <span className="text-[13px] text-muted">Minutes learned per day · goal {goal} min ({profile.hours} h a week)</span>
              </section>
              <section className={`${card} min-w-0 flex-[1_1_280px]`}>
                <h2 className="text-base font-semibold">Skill levels</h2>
                {skillLevels(progress, profile.platform).map((k) => (
                  <ProgressBar key={k.id} value={k.value} size="sm" color={k.value < 30 ? "warning" : "accent"}>
                    <Label className="text-sm">{k.name}</Label>
                    <ProgressBar.Output />
                    <ProgressBar.Track>
                      <ProgressBar.Fill />
                    </ProgressBar.Track>
                  </ProgressBar>
                ))}
                <span className="text-xs text-muted">From your finished lessons and quiz scores.</span>
              </section>
            </>
          )}
          <section className={`${card} min-w-0 flex-[1_1_280px]`}>
            <div className="flex items-center gap-2">
              <Bot className="size-5 text-accent" aria-hidden />
              <h2 className="text-base font-semibold">AI coach</h2>
            </div>
            <p className="text-sm leading-relaxed text-muted">{coach.text}</p>
            {action && (
              <div className="flex flex-wrap gap-2">
                {action.href ? (
                  <Link href={action.href} className="flex h-9 items-center rounded-full bg-accent px-4 text-sm font-medium text-accent-foreground hover:bg-accent-hover">
                    {action.label}
                  </Link>
                ) : (
                  <Button size="sm" onPress={action.onPress}>{action.label}</Button>
                )}
                <Button size="sm" variant="ghost" onPress={dismissCoach}>Not now</Button>
              </div>
            )}
            <div className="flex items-center gap-2.5 border-t border-separator pt-3">
              <Trophy className="size-5 shrink-0" aria-hidden />
              <div className="min-w-0 flex-1">
                <div className="text-sm font-medium">This week: {community.title}</div>
                <div className="text-[13px] text-muted">Community challenge · share what you build</div>
              </div>
              <Link href="/community" className="flex h-8 items-center rounded-full border border-separator px-3 text-sm font-medium hover:bg-surface-secondary">
                Open
              </Link>
            </div>
          </section>
        </div>
      </main>
    </>
  );
}

function Tile({ icon: Icon, color, value, label }: { icon: typeof Flame; color: string; value: string; label: string }) {
  return (
    <div className="flex flex-col gap-0.5 rounded-2xl bg-surface p-3">
      <Icon className={`size-[18px] ${color}`} aria-hidden />
      <span className="text-lg font-bold">{value}</span>
      <span className="text-xs text-muted">{label}</span>
    </div>
  );
}

function QuickAction({ icon: Icon, label, href, onPress, badge }: { icon: typeof Bot; label: string; href?: string; onPress?: () => void; badge?: number }) {
  const inner = (
    <>
      <span className="relative grid size-[52px] place-items-center rounded-2xl bg-surface text-accent shadow-[var(--shadow-sm)]">
        <Icon className="size-[22px]" aria-hidden />
        {badge ? (
          <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-accent px-1 text-[11px] font-semibold text-accent-foreground">
            {badge}
            <span className="sr-only"> due</span>
          </span>
        ) : null}
      </span>
      {label}
    </>
  );
  const cls = "flex flex-col items-center gap-1.5 text-xs font-medium text-foreground";
  return href ? (
    <Link href={href} className={cls}>{inner}</Link>
  ) : (
    <button type="button" onClick={onPress} className={cls}>{inner}</button>
  );
}

function InLessonBar({ value, label, thin = false }: { value: number; label: string; thin?: boolean }) {
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuenow={value}
      aria-valuemin={0}
      aria-valuemax={100}
      className={`${thin ? "h-1.5" : "h-2"} rounded-full bg-white/30`}
    >
      <div className="h-full rounded-full bg-white" style={{ width: `${Math.max(value, 0)}%` }} />
    </div>
  );
}

function WeekChart({ week, goal }: { week: { label: string; minutes: number; isToday: boolean }[]; goal: number }) {
  const max = Math.max(goal * 1.3, ...week.map((d) => d.minutes), 1);
  return (
    <div className="flex h-[140px] items-end gap-3" role="list" aria-label="Minutes learned per day this week">
      {week.map((d) => (
        <div key={d.label} role="listitem" aria-label={`${d.label}: ${d.minutes} min${d.isToday ? " (today)" : ""}`} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5">
          <div
            className={`w-full max-w-7 rounded-lg ${d.minutes >= goal ? "bg-accent" : "bg-accent-soft"}`}
            style={{ height: `${Math.max(4, Math.round((d.minutes / max) * 116))}px` }}
            title={`${d.minutes} min`}
          />
          <span className={`text-xs ${d.isToday ? "font-semibold text-foreground" : "text-muted"}`}>{d.label}</span>
        </div>
      ))}
    </div>
  );
}

type SpeechRec = {
  lang: string;
  interimResults: boolean;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
  start: () => void;
  stop: () => void;
};

function AskBox({
  suggestions,
  project,
  onAsk,
  language,
}: {
  suggestions: string[];
  project: { name: string; href: string } | null;
  onAsk: (q: string) => void;
  language: string;
}) {
  const [q, setQ] = useState("");
  const [canSpeak, setCanSpeak] = useState(false);
  const [listening, setListening] = useState(false);
  const rec = useRef<SpeechRec | null>(null);

  useEffect(() => {
    const w = window as unknown as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown };
    setCanSpeak(Boolean(w.SpeechRecognition || w.webkitSpeechRecognition));
    return () => rec.current?.stop();
  }, []);

  function speak() {
    if (listening) {
      rec.current?.stop();
      return;
    }
    const w = window as unknown as { SpeechRecognition?: new () => SpeechRec; webkitSpeechRecognition?: new () => SpeechRec };
    const SR = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (!SR) return;
    const r = new SR();
    r.lang = language === "km" ? "km-KH" : "en-US";
    r.interimResults = true;
    r.onresult = (e) => setQ(Array.from(e.results).map((res) => res[0].transcript).join(" "));
    r.onend = () => setListening(false);
    r.onerror = () => setListening(false);
    rec.current = r;
    setListening(true);
    r.start();
  }

  function send(text: string) {
    const t = text.trim();
    if (!t) return;
    onAsk(t.slice(0, 2000));
    setQ("");
  }

  const chip = "flex h-8 items-center rounded-full border border-separator px-3 text-sm hover:bg-surface-secondary";
  return (
    <section aria-label="Ask AI" className="flex flex-col gap-3 rounded-3xl bg-surface p-3.5 shadow-[var(--shadow-sm)]">
      <form
        className="flex items-center gap-2.5"
        onSubmit={(e) => {
          e.preventDefault();
          send(q);
        }}
      >
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent-soft-foreground">
          <Bot className="size-5" aria-hidden />
        </span>
        <label htmlFor="ask-input" className="sr-only">Ask AI anything</label>
        <input
          id="ask-input"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          maxLength={2000}
          placeholder={listening ? "Listening…" : "Ask anything, or say what you want to do…"}
          className="h-11 min-w-0 flex-1 bg-transparent text-base outline-none"
        />
        {canSpeak && (
          <button
            type="button"
            onClick={speak}
            aria-label={listening ? "Stop listening" : "Speak your question"}
            aria-pressed={listening}
            className={`grid size-11 shrink-0 place-items-center rounded-full ${listening ? "bg-danger-soft text-danger" : "bg-surface-secondary text-foreground"}`}
          >
            <Ear className="size-5" aria-hidden />
          </button>
        )}
        <button type="submit" aria-label="Send" disabled={!q.trim()} className="grid size-11 shrink-0 place-items-center rounded-full bg-accent text-white disabled:opacity-50">
          <ArrowUp className="size-5" aria-hidden />
        </button>
      </form>
      <div className="flex flex-wrap gap-2 pl-0 md:pl-[50px]">
        {suggestions.map((s) => (
          <button key={s} type="button" onClick={() => send(s)} className={chip}>{s}</button>
        ))}
        {project && (
          <Link href={project.href} className={chip}>Open my {project.name} project</Link>
        )}
      </div>
    </section>
  );
}
