"use client";

import Link from "next/link";
import { buttonVariants, Chip, ProgressBar, Spinner } from "@heroui/react";
import { ArrowRight, CircleCheck, Circle, Clock, PartyPopper } from "lucide-react";
import { NeedsProfile, Page, PageHeader } from "@/components/ui";
import { lessonNumber, MODULES, moduleTitle, nextLesson } from "@/lib/curriculum";
import { PLATFORMS } from "@/lib/profile";
import { useProfile } from "@/lib/use-profile";
import { useProgress } from "@/lib/progress";

export function LessonsView() {
  const [profile, , profileLoaded] = useProfile();
  const { progress, loaded, doneCount, total, percent, isDone } = useProgress();

  if (!profileLoaded || !loaded) return <main className="flex flex-1 items-center justify-center"><Spinner /></main>;
  if (!profile) return <NeedsProfile />;

  const next = nextLesson(progress.completed);
  const platform = PLATFORMS[profile.platform];
  const started = doneCount > 0;

  return (
    <Page>
      <PageHeader
        title="Lessons"
        subtitle={`${total} lessons in ${MODULES.length} modules · code shown in ${platform.name} (${platform.lang})`}
        actions={
          <Chip color={percent === 100 ? "success" : "accent"} variant="soft">
            <Chip.Label>{doneCount} of {total} done</Chip.Label>
          </Chip>
        }
      />

      {next ? (
        <section className="flex flex-col gap-3 rounded-3xl bg-accent p-6 text-accent-foreground">
          <span className="text-sm opacity-90">
            {started ? "Continue where you left off" : "Start here"} · about {next.minutes} min
          </span>
          <h2 className="text-2xl font-bold leading-tight tracking-tight">
            Lesson {lessonNumber(next.id)} · {next.title}
          </h2>
          <p className="max-w-2xl text-sm opacity-90">{next.summary}</p>
          <div>
            <Link href={`/lessons/${next.id}`} className={buttonVariants({ variant: "secondary" })}>
              {started ? "Continue" : "Start lesson"}
              <ArrowRight className="size-4" aria-hidden />
            </Link>
          </div>
        </section>
      ) : (
        <section className="flex flex-wrap items-center gap-4 rounded-3xl bg-success-soft p-6">
          <span className="grid size-12 place-items-center rounded-2xl bg-surface text-success">
            <PartyPopper className="size-6" aria-hidden />
          </span>
          <div className="min-w-[220px] flex-1">
            <h2 className="text-xl font-bold">You finished every lesson!</h2>
            <p className="text-sm text-muted">Great work. Now ship your capstone app, and come back to review any lesson.</p>
          </div>
          <Link href="/plan" className={buttonVariants({ variant: "secondary" })}>See my plan</Link>
        </section>
      )}

      <div className="flex flex-col gap-5">
        {MODULES.map((m) => {
          const done = m.lessons.filter((l) => isDone(l.id)).length;
          return (
            <section
              key={m.n}
              aria-labelledby={`module-${m.n}`}
              className="flex flex-col gap-4 rounded-3xl bg-surface p-5 shadow-sm"
            >
              <div className="flex flex-wrap items-start gap-4">
                <span
                  className={`grid size-10 shrink-0 place-items-center rounded-2xl text-lg font-bold ${
                    done === m.lessons.length ? "bg-success-soft text-success" : "bg-accent-soft text-accent"
                  }`}
                  aria-hidden
                >
                  {m.n}
                </span>
                <div className="min-w-[200px] flex-1">
                  <h2 id={`module-${m.n}`} className="text-lg font-semibold">
                    Module {m.n} · {moduleTitle(m.n, profile)}
                  </h2>
                  <p className="text-sm text-muted">{m.blurb}</p>
                </div>
                <ProgressBar
                  value={(done / m.lessons.length) * 100}
                  aria-label={`Module ${m.n}: ${done} of ${m.lessons.length} lessons done`}
                  size="sm"
                  className="w-40 self-center"
                >
                  <ProgressBar.Track>
                    <ProgressBar.Fill />
                  </ProgressBar.Track>
                </ProgressBar>
                <span className="self-center text-sm text-muted">{done}/{m.lessons.length}</span>
              </div>

              <ol className="flex flex-col gap-1">
                {m.lessons.map((l) => {
                  const complete = isDone(l.id);
                  const recommended = next?.id === l.id;
                  const score = progress.quizScores[l.id];
                  return (
                    <li key={l.id}>
                      <Link
                        href={`/lessons/${l.id}`}
                        className={`flex items-center gap-3 rounded-2xl px-3 py-3 hover:bg-default/60 ${
                          recommended ? "bg-accent-soft ring-1 ring-accent/40" : ""
                        }`}
                      >
                        {complete ? (
                          <CircleCheck className="size-5 shrink-0 text-success" aria-label="Done" />
                        ) : (
                          <Circle className={`size-5 shrink-0 ${recommended ? "text-accent" : "text-muted"}`} aria-label="Not done yet" />
                        )}
                        <span className="w-8 shrink-0 font-mono text-sm text-muted">{lessonNumber(l.id)}</span>
                        <span className="min-w-0 flex-1">
                          <span className="block font-medium">{l.title}</span>
                          <span className="block truncate text-sm text-muted">{l.summary}</span>
                        </span>
                        {recommended && (
                          <Chip size="sm" color="accent" variant="primary">
                            <Chip.Label>Next</Chip.Label>
                          </Chip>
                        )}
                        {complete && score !== undefined && (
                          <span className="hidden text-xs text-muted sm:inline">Quiz {score}%</span>
                        )}
                        <span className="flex shrink-0 items-center gap-1 text-sm text-muted">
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
    </Page>
  );
}
