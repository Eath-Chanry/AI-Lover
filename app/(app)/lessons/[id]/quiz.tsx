"use client";

import { useState } from "react";
import Link from "next/link";
import { Button, buttonVariants } from "@heroui/react";
import { ArrowRight, CircleCheck, CircleX, PartyPopper } from "lucide-react";
import { lessonNumber, passMark, type Lesson } from "@/lib/curriculum";
import { useProgress } from "@/lib/progress";
import { useXp, XP_FOR } from "@/lib/xp";

export function Quiz({ lesson, next }: { lesson: Lesson; next: Lesson | null }) {
  const { isDone, completeLesson, progress } = useProgress();
  const { award } = useXp();
  const [answers, setAnswers] = useState<(number | null)[]>(() => lesson.quiz.map(() => null));
  const [checked, setChecked] = useState(false);

  const total = lesson.quiz.length;
  const need = passMark(total);
  const correct = lesson.quiz.filter((q, i) => answers[i] === q.answer).length;
  const passed = checked && correct >= need;
  const allAnswered = answers.every((a) => a !== null);
  const done = isDone(lesson.id);
  const best = progress.quizScores[lesson.id];

  function retry() {
    setAnswers(lesson.quiz.map(() => null));
    setChecked(false);
  }

  return (
    <section id="quiz" aria-labelledby="quiz-title" className="flex min-w-0 flex-[2_1_480px] scroll-mt-6 flex-col gap-4 self-start rounded-3xl bg-surface p-5 shadow-[var(--shadow-xs)] md:p-6">
      <div className="flex flex-wrap items-center gap-2">
        <h2 id="quiz-title" className="flex-1 text-lg font-semibold">Quick quiz</h2>
        <span className="text-sm text-muted">
          Get {need} of {total} right to finish{best !== undefined ? ` · best score ${best}%` : ""}
        </span>
      </div>

      <form
        className="flex flex-col gap-5"
        onSubmit={(e) => {
          e.preventDefault();
          if (allAnswered) setChecked(true);
        }}
      >
        {lesson.quiz.map((q, qi) => {
          const name = `q-${lesson.id}-${qi}`;
          const right = answers[qi] === q.answer;
          return (
            <fieldset key={name} className="flex flex-col gap-2">
              <legend className="mb-2 font-medium">
                {qi + 1}. {q.q}
              </legend>
              {q.options.map((opt, oi) => {
                const id = `${name}-${oi}`;
                const picked = answers[qi] === oi;
                const showRight = checked && oi === q.answer;
                const showWrong = checked && picked && !right;
                return (
                  <label
                    key={id}
                    htmlFor={id}
                    className={`flex cursor-pointer items-center gap-3 rounded-2xl border px-4 py-3 text-[15px] ${
                      showRight
                        ? "border-success bg-success-soft"
                        : showWrong
                          ? "border-danger bg-danger-soft"
                          : picked
                            ? "border-accent bg-accent-soft"
                            : "border-separator hover:bg-default/40"
                    } ${checked ? "cursor-default" : ""}`}
                  >
                    <input
                      id={id}
                      type="radio"
                      name={name}
                      checked={picked}
                      disabled={checked}
                      onChange={() => setAnswers((a) => a.map((v, i) => (i === qi ? oi : v)))}
                      className="size-4 shrink-0 accent-[var(--accent)]"
                    />
                    <span className="flex-1">{opt}</span>
                    {showRight && <CircleCheck className="size-5 shrink-0 text-success" aria-label="Correct answer" />}
                    {showWrong && <CircleX className="size-5 shrink-0 text-danger" aria-label="Your answer, not correct" />}
                  </label>
                );
              })}
              {checked && (
                <p className={`rounded-2xl px-4 py-2.5 text-sm ${right ? "bg-success-soft" : "bg-background"}`}>
                  <strong className={right ? "text-success" : "text-danger"}>{right ? "Right! " : "Not quite. "}</strong>
                  {q.why}
                </p>
              )}
            </fieldset>
          );
        })}

        {!checked && (
          <div className="flex flex-wrap items-center gap-3">
            <Button type="submit" isDisabled={!allAnswered}>Check answers</Button>
            {!allAnswered && <span className="text-sm text-muted">Answer every question first.</span>}
          </div>
        )}
      </form>

      {checked && (
        <div
          role="status"
          className={`flex flex-col gap-3 rounded-2xl p-4 ${passed ? "bg-success-soft" : "bg-warning-soft"}`}
        >
          <p className="font-semibold">
            You got {correct} of {total} right.{" "}
            {passed ? "You passed!" : `You need ${need} to pass. Read the explanations and try again.`}
          </p>
          <div className="flex flex-wrap gap-2">
            {passed && !done && (
              <Button
                onPress={() => {
                  const num = lessonNumber(lesson.id);
                  completeLesson(lesson.id, Math.round((correct / total) * 100));
                  award("quiz", `Passed the quiz for lesson ${num}`, { key: `quiz:${lesson.id}` });
                  award("lesson", `Finished lesson ${num}`, { key: `lesson:${lesson.id}` });
                }}
              >
                <CircleCheck className="size-4" aria-hidden />
                Mark lesson complete · +{XP_FOR.lesson + XP_FOR.quiz} XP
              </Button>
            )}
            <Button variant="secondary" onPress={retry}>
              Try again
            </Button>
          </div>
        </div>
      )}

      {done && (
        <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-accent-soft p-4">
          <PartyPopper className="size-5 text-accent" aria-hidden />
          <p className="min-w-[200px] flex-1 font-medium">
            Lesson {lessonNumber(lesson.id)} is complete.{next ? "" : " That was the last lesson. Amazing work!"}
          </p>
          {next ? (
            <Link href={`/lessons/${next.id}`} className={buttonVariants()}>
              Next lesson
              <ArrowRight className="size-4" aria-hidden />
            </Link>
          ) : (
            <Link href="/plan" className={buttonVariants()}>See my plan</Link>
          )}
        </div>
      )}
    </section>
  );
}
