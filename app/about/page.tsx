import type { Metadata } from "next";
import Link from "next/link";
import { ArrowDown, ArrowRight, ExternalLink } from "lucide-react";
import { Logo } from "@/components/logo";
import { SampleButton } from "@/components/sample-button";
import results from "@/research/grader/results.json";

// For teachers, reviewers and anyone who wants to know why AppMind exists, how it works and
// how well it works. All numbers come from research/grader/results.json.

export const metadata: Metadata = {
  title: "About the project · AppMind Academy",
  description: "Why AppMind Academy exists, how it teaches, how accurate its code grader is, and what is still unknown.",
};

const REPO = "https://github.com/Eath-Chanry/AI-Lover";
const r = results.rules;
const pct = (x: number) => `${Math.round(x * 100)}%`;
const pct1 = (x: number) => `${(x * 100).toFixed(1)}%`;

const wrap = "mx-auto w-full max-w-[960px] px-6";
const btn = "inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-accent px-5 text-[15px] font-medium text-accent-foreground hover:bg-accent-hover";
const btn2 = "inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-surface px-5 text-[15px] font-medium text-foreground shadow-[var(--shadow-sm)] hover:bg-surface-secondary";
const h2 = "text-[26px] font-bold leading-tight tracking-[-0.02em] md:text-[32px]";
const body = "max-w-[680px] text-base leading-relaxed text-muted";

const tour = [
  { to: "/dashboard", title: "Home", what: "This learner scored 67% on the state quiz, so the coach suggests a short review of that lesson." },
  { to: "/lessons/2-2#read", title: "A lesson", what: "Start with the key idea and four key words. Press ខ្មែរ to see them in Khmer." },
  { to: "/lessons/2-2#lab", title: "The code lab", what: "This learner is almost done. Press “Check my code” and the grader finds the missing piece." },
  { to: "/ai-lab", title: "Test AI features", what: "Run a prompt against example cases and read the pass rate, the way AI teams measure quality." },
  { to: "/build", title: "Build with AI", what: "An agent writes code in small steps. You explain each change before you can accept it." },
];

const ideas = [
  { idea: "Help in small steps", source: "Wood, Bruner & Ross, 1976", app: "The tutor starts with a hint. The full answer comes only when the learner asks for it." },
  { idea: "Explain it yourself", source: "Chi et al., 1994", app: "In the agent studio, learners answer a question about a change before they accept it." },
  { idea: "Recall beats re-reading", source: "Roediger & Karpicke, 2006", app: "Every lesson ends with a quiz, and quiz questions become flashcards." },
  { idea: "Spread practice over time", source: "Cepeda et al., 2006", app: "Flashcards come back after 1, 2, 4, 8 and 16 days, and sooner when the answer was wrong." },
];

const PLATFORM_NAMES: Record<string, string> = { ios: "iOS (Swift)", android: "Android (Kotlin)", flutter: "Flutter (Dart)", rn: "React Native (TypeScript)" };

export default function AboutPage() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b border-separator bg-surface">
        <div className={`${wrap} flex min-h-[72px] flex-wrap items-center justify-between gap-3 py-3`}>
          <Logo />
          <SampleButton className={btn}>Open the app</SampleButton>
        </div>
      </header>

      <main className={`${wrap} flex flex-col gap-16 pb-20 pt-12 md:gap-20 md:pt-16`}>
        <section className="flex flex-col gap-5">
          <h1 className="max-w-[760px] text-[36px] font-bold leading-[1.1] tracking-[-0.03em] md:text-[48px]">
            Teaching people to understand the code AI writes
          </h1>
          <p className="max-w-[680px] text-lg leading-relaxed text-muted">
            AppMind Academy is a web app for learning mobile development when AI can already write much of the code. It
            asks one question: how can AI help a beginner without doing the learning for them?
          </p>
          <div className="flex flex-wrap gap-3">
            <a href="#tour" className={btn}>Take the 5-minute tour <ArrowDown className="size-4" aria-hidden /></a>
            <a href={REPO} className={btn2}>Read the code <ExternalLink className="size-4" aria-hidden /></a>
          </div>
        </section>

        <section id="tour" className="flex scroll-mt-6 flex-col gap-5">
          <h2 className={h2}>See it in five minutes</h2>
          <p className={body}>
            Each link opens the app with a sample learner, so there is nothing to sign up for or fill in. The learner&apos;s
            progress is made up. This public site has no AI key, so AI answers are simulated and marked “demo”.
          </p>
          <ol className="flex flex-col divide-y divide-separator overflow-hidden rounded-3xl bg-surface shadow-[var(--shadow-sm)]">
            {tour.map((s, i) => (
              <li key={s.to}>
                <SampleButton to={s.to} className="flex w-full items-center gap-4 px-5 py-4 text-left hover:bg-surface-secondary">
                  <span className="grid size-9 shrink-0 place-items-center rounded-full bg-accent-soft text-sm font-bold text-accent-soft-foreground">{i + 1}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">{s.title}</span>
                    <span className="block text-sm leading-relaxed text-muted">{s.what}</span>
                  </span>
                  <ArrowRight className="size-5 shrink-0 text-muted" aria-hidden />
                </SampleButton>
              </li>
            ))}
          </ol>
          <p className="text-sm text-muted">
            AI answers on this site are samples (demo mode) unless an API key is set, so visitors can&apos;t run up costs.
          </p>
        </section>

        <section className="flex flex-col gap-5">
          <h2 className={h2}>The problem</h2>
          <p className={body}>
            A beginner can now paste a task into an AI tool and get working code in seconds. That is useful at work, but
            it lets learners skip the thinking that builds skill. Many also study from English material that is hard to
            follow in a second language, which is common in Cambodia.
          </p>
          <p className={body}>
            AppMind keeps the AI but changes its role. It gives hints before answers, checks work against a clear list,
            and asks learners to explain changes. Lessons use plain English, with key words explained in Khmer.
          </p>
        </section>

        <section className="flex flex-col gap-5">
          <h2 className={h2}>Ideas from learning research</h2>
          <p className={body}>
            These well-known findings shaped the design. They explain why each feature exists. They don&apos;t prove that
            this app improves learning, which has not been tested yet.
          </p>
          <dl className="grid gap-x-10 gap-y-7 md:grid-cols-2">
            {ideas.map((x) => (
              <div key={x.idea} className="flex flex-col gap-1">
                <dt className="font-semibold">{x.idea}</dt>
                <dd className="text-[15px] leading-relaxed">{x.app}</dd>
                <dd className="text-sm text-muted">{x.source}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="flex flex-col gap-5">
          <h2 className={h2}>How it works</h2>
          <div className="flex flex-col items-stretch gap-2 md:flex-row md:items-center">
            <Box title="Browser" text="Lessons, editor, flashcards and plan. Progress stays on the learner's device." />
            <Arrow />
            <Box title="Next.js server" text="Checks every request, limits how often it can be sent, and keeps the API key secret." />
            <Arrow />
            <Box title="Two graders" text="Claude reads the code when a key is set. Otherwise, hand-written rules check it for free." />
          </div>
          <p className={body}>
            There are 12 lessons, each written for four platforms. Learner code is read but never run on the server, which
            keeps the server safe but means a grader can miss code that doesn&apos;t work.
          </p>
        </section>

        <section id="results" className="flex scroll-mt-6 flex-col gap-6">
          <h2 className={h2}>Experiment: can simple rules grade code?</h2>
          <p className={body}>
            Feedback only helps if it is right. The app&apos;s free grader looks for text patterns and uses no AI. This
            experiment compared it with the right answers for {r.submissions} code submissions ({r.items} checklist items):
            one correct and one flawed answer for each of the 12 labs, on four platforms.
          </p>
          <p className="max-w-[680px] text-xl font-semibold leading-snug">
            Short answer: no. It was right {pct1(r.accuracy)} of the time, but always answering “done” would score{" "}
            {pct1(r.baselineAccuracy)}.
          </p>

          <dl className="grid gap-3 sm:grid-cols-3">
            <Stat value={pct(r.accuracy)} label="of checklist items judged correctly" note={`95% interval ${pct(r.accuracy95[0])}–${pct(r.accuracy95[1])}. Cohen's kappa ${r.kappa.toFixed(2)}.`} />
            <Stat value={pct(r.falseFailRate)} label="of finished items marked “not done”" note={`${r.falseFail} of ${r.done}. This frustrates learners who got it right.`} />
            <Stat value={pct(r.falsePassRate)} label="of real mistakes marked “done”" note={`${r.falsePass} of ${r.notDone}. This teaches the wrong thing, so it matters most.`} />
          </dl>

          <div className="overflow-x-auto rounded-3xl bg-surface p-2 shadow-[var(--shadow-sm)]">
            <table className="w-full text-left text-sm sm:text-[15px]">
              <caption className="sr-only">Rule-based grader results per platform</caption>
              <thead className="text-[13px] text-muted sm:text-sm">
                <tr>
                  <th scope="col" className="px-2 py-3 sm:px-4 font-medium">Platform</th>
                  <th scope="col" className="px-2 py-3 sm:px-4 text-right font-medium">Judged correctly</th>
                  <th scope="col" className="px-2 py-3 sm:px-4 text-right font-medium">Finished, marked not done</th>
                  <th scope="col" className="px-2 py-3 sm:px-4 text-right font-medium">Mistakes missed</th>
                </tr>
              </thead>
              <tbody className="tabular-nums">
                {Object.entries(r.byPlatform).map(([p, v]) => (
                  <tr key={p} className="border-t border-separator">
                    <th scope="row" className="px-2 py-3 sm:px-4 font-medium">{PLATFORM_NAMES[p]}</th>
                    <td className="px-2 py-3 sm:px-4 text-right">{pct(v.accuracy)}</td>
                    <td className="px-2 py-3 sm:px-4 text-right">{v.falseFail} of {v.done}</td>
                    <td className="px-2 py-3 sm:px-4 text-right">{v.falsePass} of {v.notDone}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="grid gap-x-10 gap-y-7 md:grid-cols-2">
            <div className="flex flex-col gap-2">
              <h3 className="text-lg font-semibold">Why it goes wrong</h3>
              <p className="text-[15px] leading-relaxed text-muted">
                It rejects correct code written in another style. A learner who picks the names{" "}
                <code className="font-mono text-foreground">_busy</code> and{" "}
                <code className="font-mono text-foreground">_answer</code> instead of{" "}
                <code className="font-mono text-foreground">_loading</code> and{" "}
                <code className="font-mono text-foreground">_reply</code> fails three items.
              </p>
              <p className="text-[15px] leading-relaxed text-muted">
                It accepts code that has the right pieces in the wrong order, such as clearing a text field before saving
                its text. It also can&apos;t tell a vague sentence from a clear one.
              </p>
            </div>
            <div className="flex flex-col gap-2">
              <h3 className="text-lg font-semibold">What changed because of it</h3>
              <p className="text-[15px] leading-relaxed text-muted">
                The app now tells learners that this check is rough and lets them tick an item themselves. The rules were
                not adjusted to this test set, because that would make the score look better than it is.
              </p>
              <p className="text-[15px] leading-relaxed text-muted">
                The same script can score Claude on the same submissions.{" "}
                {results.ai ? "Its results are in the data file." : "That run has not been done yet."}
              </p>
            </div>
          </div>

          <div className="flex max-w-[680px] flex-col gap-2 border-t border-separator pt-5">
            <h3 className="text-lg font-semibold">Limits of this experiment</h3>
            <ul className="flex list-disc flex-col gap-1.5 pl-5 text-[15px] leading-relaxed text-muted marker:text-accent">
              <li>AI agents wrote the submissions and the right answers, without seeing the grader&apos;s rules. People have not checked the labels yet.</li>
              <li>Real beginners make other kinds of mistakes, and half of these submissions were flawed on purpose.</li>
              <li>One item (“you ran the tests and they pass”) was left out before scoring, because code can&apos;t show it.</li>
              <li>The set is small, so differences between platforms may be chance.</li>
            </ul>
            <a href={`${REPO}/tree/main/research/grader`} className="mt-1 inline-flex min-h-9 items-center gap-1.5 self-start text-[15px] font-semibold text-accent hover:underline">
              See the method, data and every wrong judgement <ExternalLink className="size-4" aria-hidden />
            </a>
          </div>
        </section>

        <section className="flex flex-col gap-5">
          <h2 className={h2}>Questions to study next</h2>
          <ol className="flex max-w-[680px] list-decimal flex-col gap-3 pl-5 text-base leading-relaxed marker:font-semibold marker:text-accent">
            <li>Does Claude grade the same submissions better than the rules, and is the gain worth the cost and delay?</li>
            <li>Can a small model on the phone grade code well enough to work offline?</li>
            <li>Do learners who get hints first remember more a week later than learners who get full answers?</li>
            <li>Do Khmer explanations of key words help Khmer-speaking beginners finish more lessons?</li>
          </ol>
        </section>

        <section className="flex flex-col gap-5">
          <h2 className={h2}>How it was made</h2>
          <p className={body}>
            AppMind Academy is a personal project by Chanry Eath, a mobile developer from Cambodia. The
            author set the goals and design direction, and used an AI coding agent (Claude Code) to write most of the code,
            the lesson text and the test submissions. The commit history shows this. It is also the way of working the app teaches: AI writes, and a
            person stays responsible for understanding it.
          </p>
          <div className="flex flex-wrap gap-3">
            <SampleButton className={btn}>Open the app</SampleButton>
            <a href={REPO} className={btn2}>Read the code <ExternalLink className="size-4" aria-hidden /></a>
          </div>
        </section>
      </main>

      <footer className="border-t border-separator py-8 text-sm text-muted">
        <div className={`${wrap} flex flex-wrap gap-6`}>
          <span>© 2026 AppMind Academy</span>
          <Link href="/" className="hover:text-foreground">Home page</Link>
          <a href={`${REPO}/tree/main/research/grader`} className="hover:text-foreground">Experiment data and method</a>
        </div>
      </footer>
    </div>
  );
}

function Box({ title, text }: { title: string; text: string }) {
  return (
    <div className="flex flex-1 flex-col gap-1.5 rounded-2xl bg-surface p-5 shadow-[var(--shadow-xs)] md:self-stretch">
      <h3 className="font-semibold">{title}</h3>
      <p className="text-sm leading-relaxed text-muted">{text}</p>
    </div>
  );
}

function Arrow() {
  return <ArrowRight className="size-5 shrink-0 rotate-90 self-center text-muted md:rotate-0" aria-hidden />;
}

function Stat({ value, label, note }: { value: string; label: string; note: string }) {
  return (
    <div className="flex flex-col gap-1 rounded-3xl bg-surface p-5 shadow-[var(--shadow-sm)]">
      <dt className="order-2 font-medium leading-snug">{label}</dt>
      <dd className="order-1 text-[40px] font-bold leading-none tracking-[-0.03em] tabular-nums">{value}</dd>
      <dd className="order-3 pt-1 text-sm leading-relaxed text-muted">{note}</dd>
    </div>
  );
}
