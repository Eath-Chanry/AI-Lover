"use client";

// Flashcards with spaced repetition (lib/flashcards.ts). Plain mode reviews what is due today;
// ?lesson=<id> reviews every card of one lesson (the AI coach's "6-min review").

import { useState } from "react";
import Link from "next/link";
import { Button, buttonVariants, Spinner } from "@heroui/react";
import { ArrowLeft, Check, Copy, PartyPopper, RotateCcw, X } from "lucide-react";
import { EmptyState, NeedsProfile, Page, PageHeader } from "@/components/ui";
import { getLesson, lessonNumber } from "@/lib/curriculum";
import { BOX_DAYS, cardsForLesson, MAX_BOX, useFlashcards, type Card } from "@/lib/flashcards";
import { dayKey, useProgress } from "@/lib/progress";
import { useTodayPlan } from "@/lib/review-plan";
import { useProfile } from "@/lib/use-profile";
import { useXp, XP_FOR } from "@/lib/xp";

const SESSION_MAX = 20;

export function FlashcardsView({ lessonId }: { lessonId: string | null }) {
  const [profile, , profileLoaded] = useProfile();
  const { progress, loaded } = useProgress();
  const flash = useFlashcards(progress);
  const today = useTodayPlan();
  const { award } = useXp();
  const [queue, setQueue] = useState<Card[] | null>(null);
  const [pos, setPos] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [knew, setKnew] = useState(0);
  const [retried, setRetried] = useState<string[]>([]);
  const [finished, setFinished] = useState<{ knew: number; total: number; xp: boolean } | null>(null);

  if (!profileLoaded || !loaded || !flash.loaded) return <main className="flex flex-1 items-center justify-center"><Spinner /></main>;
  if (!profile) return <NeedsProfile />;

  const review = lessonId ? getLesson(lessonId) : undefined;
  const pool = review ? cardsForLesson(review.id) : flash.due.slice(0, SESSION_MAX);
  const boxes = Array.from({ length: MAX_BOX }, (_, i) => flash.cards.filter((c) => flash.boxOf(c.id) === i + 1).length);
  const fresh = flash.cards.filter((c) => flash.boxOf(c.id) === 0).length;

  function start() {
    setQueue(pool);
    setPos(0);
    setFlipped(false);
    setKnew(0);
    setRetried([]);
    setFinished(null);
  }

  function answer(ok: boolean) {
    if (!queue) return;
    const card = queue[pos];
    // A card shown again at the end of the session doesn't move boxes twice.
    if (!retried.includes(card.id)) flash.answer(card.id, ok);
    let q = queue;
    if (!ok && !retried.includes(card.id)) {
      q = [...queue, card];
      setRetried((r) => [...r, card.id]);
      setQueue(q);
    }
    const nextKnew = knew + (ok && !retried.includes(card.id) ? 1 : 0);
    setKnew(nextKnew);
    setFlipped(false);
    if (pos + 1 >= q.length) {
      flash.finishSession();
      if (review) today.markReviewDone(review.id);
      const xp = award("flashcards", review ? `Reviewed lesson ${lessonNumber(review.id)}` : "Flashcard review", { key: `flashcards:${dayKey()}` });
      setFinished({ knew: nextKnew, total: new Set(q.map((c) => c.id)).size, xp });
      setQueue(null);
    } else {
      setPos(pos + 1);
    }
  }

  const header = (
    <PageHeader
      title={review ? `Review: ${review.title}` : "Flashcards"}
      subtitle={
        review
          ? `Lesson ${lessonNumber(review.id)} · ${pool.length} cards · about 6 min`
          : flash.cards.length
            ? `${flash.due.length} due today · ${flash.cards.length} cards from your finished lessons`
            : "Cards come from lessons you finish"
      }
      actions={
        review ? (
          <Link href="/flashcards" className={buttonVariants({ variant: "secondary" })}>All flashcards</Link>
        ) : (
          <Link href="/dashboard" className={buttonVariants({ variant: "ghost" })}>
            <ArrowLeft className="size-4" aria-hidden />
            Home
          </Link>
        )
      }
    />
  );

  if (queue && queue[pos]) {
    const card = queue[pos];
    return (
      <Page>
        {header}
        <div className="mx-auto flex w-full max-w-xl flex-col gap-4">
          <div className="flex items-center gap-3 text-sm text-muted">
            <span>Card {pos + 1} of {queue.length}</span>
            <div className="h-2 flex-1 rounded-full bg-surface-tertiary" aria-hidden>
              <div className="h-full rounded-full bg-accent" style={{ width: `${(pos / queue.length) * 100}%` }} />
            </div>
            <span>Lesson {lessonNumber(card.lessonId)}</span>
          </div>
          <button
            type="button"
            onClick={() => setFlipped((f) => !f)}
            aria-label={flipped ? "Show the question" : "Show the answer"}
            className="group relative h-[320px] w-full [perspective:1200px]"
          >
            <span
              className={`absolute inset-0 rounded-3xl transition-transform duration-500 [transform-style:preserve-3d] motion-reduce:transition-none ${
                flipped ? "[transform:rotateY(180deg)]" : ""
              }`}
            >
              <span className="absolute inset-0 flex flex-col items-center justify-center gap-4 rounded-3xl bg-surface p-8 text-center shadow-[var(--shadow-sm)] [backface-visibility:hidden]">
                <span className="text-xs font-semibold uppercase tracking-wide text-muted">{card.kind === "idea" ? "Key idea" : "Question"}</span>
                <span className="text-xl font-semibold leading-snug">{card.front}</span>
                <span className="text-sm text-accent">Tap to see the answer</span>
              </span>
              <span className="absolute inset-0 flex flex-col items-center justify-center gap-3 overflow-y-auto rounded-3xl bg-accent-soft p-8 text-center text-accent-soft-foreground [backface-visibility:hidden] [transform:rotateY(180deg)]">
                <span className="text-xs font-semibold uppercase tracking-wide">Answer</span>
                <span className="whitespace-pre-line text-[17px] leading-relaxed">{card.back}</span>
              </span>
            </span>
          </button>
          <p aria-live="polite" className="sr-only">{flipped ? `Answer: ${card.back}` : ""}</p>
          <div className="grid grid-cols-2 gap-3">
            <Button size="lg" variant="secondary" className="w-full" onPress={() => answer(false)} isDisabled={!flipped}>
              <X className="size-4" aria-hidden />
              Not yet
            </Button>
            <Button size="lg" className="w-full" onPress={() => answer(true)} isDisabled={!flipped}>
              <Check className="size-4" aria-hidden />
              I knew it
            </Button>
          </div>
          <p className="text-center text-xs text-muted">
            {flipped ? "Be honest: \"Not yet\" brings the card back tomorrow." : "Think of the answer first, then tap the card."}
          </p>
        </div>
      </Page>
    );
  }

  return (
    <Page>
      {header}

      {finished && (
        <section role="status" className="flex flex-wrap items-center gap-4 rounded-3xl bg-success-soft p-5 text-success-soft-foreground">
          <PartyPopper className="size-6" aria-hidden />
          <p className="min-w-[200px] flex-1 font-medium">
            Session done: you knew {finished.knew} of {finished.total} cards.
            {finished.xp ? ` +${XP_FOR.flashcards} XP.` : " (Flashcard XP is given once a day.)"}
          </p>
          <Link href="/dashboard" className={buttonVariants({ variant: "secondary" })}>Back to Home</Link>
        </section>
      )}

      {!review && flash.cards.length === 0 ? (
        <EmptyState
          icon={Copy}
          title="No flashcards yet"
          body="Finish your first lesson and its quiz questions and key idea become flashcards here."
          action={<Link href="/lessons" className={buttonVariants()}>Go to lessons</Link>}
        />
      ) : (
        <div className="flex flex-wrap gap-5">
          <section className="flex min-w-0 flex-[2_1_360px] flex-col gap-4 rounded-3xl bg-surface p-6 shadow-[var(--shadow-xs)]">
            <h2 className="text-lg font-semibold">{review ? "Review this lesson" : pool.length ? "Ready for today" : "All done for today"}</h2>
            <p className="text-sm leading-relaxed text-muted">
              {review
                ? "Every card from this lesson: its key idea and its quiz questions. Cards you miss come back tomorrow."
                : pool.length
                  ? `${pool.length} card${pool.length === 1 ? "" : "s"} to review${flash.due.length > SESSION_MAX ? ` (the first ${SESSION_MAX} of ${flash.due.length})` : ""}. Read the question, think of the answer, then flip.`
                  : "Nothing is due. Come back tomorrow, or review one lesson below."}
            </p>
            {pool.length > 0 && (
              <div>
                <Button size="lg" onPress={start}>
                  {finished ? <RotateCcw className="size-4" aria-hidden /> : null}
                  {finished ? "Review again" : "Start"}
                </Button>
              </div>
            )}
          </section>
          <section className="flex min-w-0 flex-[1_1_280px] flex-col gap-3 rounded-3xl bg-surface p-6 shadow-[var(--shadow-xs)]">
            <h2 className="text-base font-semibold">Your boxes</h2>
            <p className="text-xs text-muted">Each right answer moves a card up a box, so you see it less often.</p>
            <ul className="flex flex-col gap-2 text-sm">
              <li className="flex justify-between"><span>New</span><span className="text-muted">{fresh}</span></li>
              {boxes.map((n, i) => (
                <li key={i} className="flex justify-between">
                  <span>Box {i + 1} · every {BOX_DAYS[i + 1]} day{BOX_DAYS[i + 1] === 1 ? "" : "s"}</span>
                  <span className="text-muted">{n}</span>
                </li>
              ))}
            </ul>
          </section>
        </div>
      )}

      {!review && flash.cards.length > 0 && (
        <section className="flex flex-col gap-2 rounded-3xl bg-surface p-5 shadow-[var(--shadow-xs)]">
          <h2 className="text-base font-semibold">Review one lesson</h2>
          <div className="flex flex-wrap gap-2">
            {progress.completed
              .map((id) => getLesson(id))
              .filter((l): l is NonNullable<typeof l> => !!l)
              .map((l) => (
                <Link key={l.id} href={`/flashcards?lesson=${l.id}`} className="flex min-h-10 items-center rounded-full border border-separator px-3.5 text-sm hover:bg-surface-secondary">
                  {lessonNumber(l.id)} {l.title}
                </Link>
              ))}
          </div>
        </section>
      )}
    </Page>
  );
}
