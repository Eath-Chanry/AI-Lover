"use client";

// All lessons, in the same design language as Home and My plan (no board of its own).

import Link from "next/link";
import { Chip, ProgressBar, Spinner } from "@heroui/react";
import { Check, Circle, CirclePlay, Copy, Clock, PartyPopper, Sparkles } from "lucide-react";
import { GuestNote } from "./guest-note";
import { lessonMinutes, lessonNumber, MODULES, moduleTitle, nextLesson } from "@/lib/curriculum";
import { PLATFORMS } from "@/lib/profile";
import { lessonProgress, lessonStarted, useKnownLessons, useProgress } from "@/lib/progress";
import { useGuestPlatform, useProfile } from "@/lib/use-profile";

export function LessonsView() {
  const [profile, , profileLoaded] = useProfile();
  const { progress, loaded, doneCount, total, percent, isDone } = useProgress();
  const known = useKnownLessons();
  const [guest] = useGuestPlatform();

  if (!profileLoaded || !loaded) return <main className="flex flex-1 items-center justify-center"><Spinner /></main>;

  const next = nextLesson(progress.completed);
  const platform = PLATFORMS[profile?.platform ?? guest];
  const started = next ? lessonStarted(progress, next.id) : false;
  const inLesson = next ? lessonProgress(progress, next) : 0;

  return (
    <main className="flex min-w-0 flex-1 flex-col gap-6 px-5 pb-10 pt-6 md:px-8">
      <div className="flex flex-wrap items-end gap-4">
        <div className="flex min-w-0 flex-[1_1_320px] flex-col gap-1.5">
          <span className="text-[13px] text-muted">
            {total} lessons in {MODULES.length} modules · code in {platform.name} ({platform.lang})
          </span>
          <h1 className="text-[28px] font-bold tracking-[-0.02em]">Lessons</h1>
        </div>
        <Link href="/flashcards" className="flex h-10 items-center gap-2 rounded-full bg-surface px-4 text-sm font-medium shadow-[var(--shadow-xs)] hover:bg-surface-secondary">
          <Copy className="size-4" aria-hidden />
          Flashcards
        </Link>
        <Chip color={percent === 100 ? "success" : "accent"} variant="soft">
          <Chip.Label>{doneCount} of {total} done · {percent}%</Chip.Label>
        </Chip>
      </div>

      {!profile && <GuestNote />}

      {next ? (
        <section className="flex flex-col gap-3.5 rounded-3xl bg-accent p-6 text-accent-foreground">
          <span className="text-[13px] opacity-90">
            {started ? "Continue where you left off" : "Start here"} · about {next.minutes} min
          </span>
          <h2 className="text-[26px] font-bold leading-tight tracking-[-0.02em]">
            Lesson {lessonNumber(next.id)} · {next.title}
          </h2>
          <p className="max-w-2xl text-sm opacity-90">{next.summary}</p>
          <div className="flex flex-wrap gap-4 text-sm">
            <span>Reading · {lessonMinutes(next).read} min</span>
            <span>Code lab · {lessonMinutes(next).lab} min</span>
            <span>Quiz · {next.quiz.length} questions</span>
          </div>
          <div
            role="progressbar"
            aria-label={`${inLesson}% of this lesson done`}
            aria-valuenow={inLesson}
            aria-valuemin={0}
            aria-valuemax={100}
            className="h-2 rounded-full bg-white/30"
          >
            <div className="h-full rounded-full bg-white" style={{ width: `${inLesson}%` }} />
          </div>
          <div>
            <Link href={`/lessons/${next.id}`} className="inline-flex h-11 items-center rounded-full bg-white px-[22px] text-[15px] font-semibold text-accent-soft-foreground">
              {started ? "Resume lesson" : "Start lesson"}
            </Link>
          </div>
        </section>
      ) : (
        <section className="flex flex-wrap items-center gap-4 rounded-3xl bg-success-soft p-6 text-success-soft-foreground">
          <PartyPopper className="size-6" aria-hidden />
          <div className="min-w-[220px] flex-1">
            <h2 className="text-xl font-bold">You finished every lesson!</h2>
            <p className="text-sm">Now ship your capstone app, and come back to review any lesson.</p>
          </div>
          <Link href="/plan" className="flex h-11 items-center rounded-full bg-surface px-5 text-sm font-semibold text-foreground">See my plan</Link>
        </section>
      )}

      <div className="flex flex-col gap-5">
        {MODULES.map((m) => {
          const done = m.lessons.filter((l) => isDone(l.id)).length;
          return (
            <section key={m.n} aria-labelledby={`module-${m.n}`} className="flex flex-col gap-3 rounded-3xl bg-surface p-5 shadow-[var(--shadow-xs)]">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                <div className="min-w-[220px] flex-1">
                  <h2 id={`module-${m.n}`} className="text-lg font-semibold">
                    Module {m.n} · {moduleTitle(m.n, profile)}
                  </h2>
                  <p className="text-[13px] text-muted">{m.blurb}</p>
                </div>
                <ProgressBar
                  value={(done / m.lessons.length) * 100}
                  aria-label={`Module ${m.n}: ${done} of ${m.lessons.length} lessons done`}
                  size="sm"
                  color={done === m.lessons.length ? "success" : "accent"}
                  className="w-32"
                >
                  <ProgressBar.Track>
                    <ProgressBar.Fill />
                  </ProgressBar.Track>
                </ProgressBar>
                <span className="text-[13px] text-muted">{done}/{m.lessons.length}</span>
              </div>

              <ol className="flex flex-col">
                {m.lessons.map((l, i) => {
                  const complete = isDone(l.id);
                  const now = !complete && (next?.id === l.id || lessonStarted(progress, l.id));
                  const knows = known.includes(l.id) && !complete;
                  const score = progress.quizScores[l.id];
                  const dot = complete ? "bg-success text-[#18181B]" : now ? "bg-accent text-white" : "bg-surface-secondary text-muted";
                  const Icon = complete ? Check : now ? CirclePlay : Circle;
                  return (
                    <li key={l.id} className="flex gap-4">
                      <div className="flex w-8 shrink-0 flex-col items-center">
                        <span className={`grid size-8 place-items-center rounded-full ${dot}`}>
                          <Icon className="size-4" aria-hidden />
                        </span>
                        {i < m.lessons.length - 1 && <span className="min-h-4 w-0.5 flex-1 bg-separator" aria-hidden />}
                      </div>
                      <Link href={`/lessons/${l.id}`} className="-mt-1 flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1.5 rounded-xl px-2 pb-4 pt-1 hover:bg-surface-secondary">
                        <span className="min-w-0 flex-[1_1_240px]">
                          <span className="block text-[15px] font-semibold">
                            {lessonNumber(l.id)} · {l.title}
                          </span>
                          <span className="block text-[13px] text-muted">{l.summary}</span>
                        </span>
                        {knows && (
                          <Chip size="sm" variant="soft" color="success">
                            <Sparkles className="size-3" aria-hidden />
                            <Chip.Label>You know this — skim it</Chip.Label>
                          </Chip>
                        )}
                        <Chip size="sm" variant="soft" color={complete ? "success" : now ? "accent" : "default"}>
                          <Chip.Label>{complete ? (score !== undefined ? `Done · quiz ${score}%` : "Done") : now ? "In progress" : "Up next"}</Chip.Label>
                        </Chip>
                        <span className="flex shrink-0 items-center gap-1 text-[13px] text-muted">
                          <Clock className="size-3.5" aria-hidden />
                          {l.minutes} min
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ol>
            </section>
          );
        })}
      </div>
    </main>
  );
}
