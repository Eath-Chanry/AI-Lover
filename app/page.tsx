import Link from "next/link";
import { Chip } from "@heroui/react";
import {
  ArrowRight,
  Bot,
  Briefcase,
  CircleCheck,
  Code,
  Compass,
  Cpu,
  Eye,
  FileText,
  FlaskConical,
  GitPullRequest,
  MessagesSquare,
  Workflow,
} from "lucide-react";
import { Logo } from "@/components/logo";

// Landing page (design board 1). Every claim here matches what the app really does today.

const shifts = [
  { icon: FileText, old: "type every line yourself", now: "Direct agents with clear specs", how: 'Write goals, rules and "done when" lists that AI agents can build from.' },
  { icon: Eye, old: "copy answers from forums", now: "Review AI code like a senior", how: "Read diffs, spot bugs and security risks, and explain every change." },
  { icon: FlaskConical, old: "ship and hope it works", now: "Test AI features with evals", how: "Measure prompts with test cases, pass rate, speed and cost before release." },
  { icon: Cpu, old: "one API for everything", now: "Choose models on purpose", how: "Balance on-device privacy, cloud quality and cost for each feature." },
];

const features = [
  { icon: Bot, title: "AI tutor on every lesson", body: "Ask why, not just how. It gives hints first, explains errors in plain words and adapts to your level." },
  { icon: Code, title: "Live code lab", body: "Write Swift, Kotlin, Dart or TypeScript in the browser. Run Flutter and React Native code in a live preview, and get an AI check on every lab." },
  { icon: Compass, title: "Personal roadmap", body: "A skill check builds a path around your goal and weekly time. Change your pace any time and the plan adjusts." },
  { icon: GitPullRequest, title: "Projects + AI code review", body: "Build real apps. Get line-by-line review on structure, performance, accessibility and safety." },
  { icon: FlaskConical, title: "AI feature lab", body: "Test prompts against real cases, track pass rate and cost, and add guardrails before users see a change." },
  { icon: Workflow, title: "Agent studio", body: "Write a spec, let an AI agent build it, then review each change and explain it before you accept." },
  { icon: MessagesSquare, title: "Community & challenges", body: "Weekly build challenges, study partners and a place to show what you built." },
  { icon: Briefcase, title: "Career hub", body: "Portfolio page, certificates, AI mock interviews and a tracker for your job applications." },
];

const paths = [
  { lang: "Swift · SwiftUI", name: "iOS + AI", items: ["SwiftUI layouts and state", "Core ML and Vision on-device", "Streaming chat with cloud AI"], cap: "Smart photo journal" },
  { lang: "Kotlin · Compose", name: "Android + AI", items: ["Jetpack Compose and MVVM", "ML Kit and on-device models", "Streaming AI replies with Flow"], cap: "AI study buddy app" },
  { lang: "Dart · Flutter", name: "Flutter + AI", items: ["Widgets, state and navigation", "On-device ML and the camera", "Streaming AI chat in your UI"], cap: "Cross-platform AI notes" },
  { lang: "TypeScript · Expo", name: "React Native + AI", items: ["Expo, hooks and navigation", "AI APIs and streaming UI", "Directing an AI coding agent"], cap: "Shopping helper app" },
];

const steps = [
  { t: "Take the skill check", d: "Pick your goal, platform and time. Answer a few quick questions (optional)." },
  { t: "Get your roadmap", d: "We plan weekly modules, projects and checkpoints just for you." },
  { t: "Direct AI, prove you understand", d: "Agents write code from your spec. You review, explain and test every change." },
  { t: "Ship and get hired", d: "Publish projects, earn certificates and practise interviews." },
];

const plans = [
  { name: "Free", price: "$0", pop: false, items: ["First module of every path", "20 AI tutor messages a day", "Weekly challenges and community", "Web and mobile app"], cta: "Start free" },
  { name: "Pro", price: "[YOUR PRICE] / mo", pop: true, items: ["All paths and projects", "Unlimited AI tutor and code review", "AI feature lab and certificates", "AI mock interviews"], cta: "Go Pro" },
  { name: "Team / School", price: "[YOUR PRICE] / seat", pop: false, items: ["Everything in Pro", "Class dashboards and progress reports", "Custom tracks and assignments", "SSO and admin controls"], cta: "Talk to us" },
];

const wrap = "mx-auto w-full max-w-[1200px] px-6";
const btn =
  "inline-flex h-11 items-center justify-center gap-2 rounded-full bg-accent px-5 text-[15px] font-medium text-accent-foreground hover:bg-accent-hover";
const btn2 =
  "inline-flex h-11 items-center justify-center gap-2 rounded-full bg-surface px-5 text-[15px] font-medium text-foreground shadow-[var(--shadow-sm)] hover:bg-surface-secondary";
const eyebrow = "text-sm font-semibold text-accent";
const h2 = "text-[32px] font-bold leading-[1.15] tracking-[-0.02em] md:text-[40px]";

export default function Home() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b border-separator bg-surface">
        <div className={`${wrap} flex min-h-[72px] flex-wrap items-center gap-x-6 gap-y-3 py-3`}>
          <Logo />
          <nav aria-label="Main" className="flex flex-[1_1_300px] flex-wrap gap-x-6 gap-y-2 text-sm font-medium">
            <a href="#paths" className="hover:text-accent">Learning paths</a>
            <a href="#features" className="hover:text-accent">AI tutor</a>
            <Link href="/projects" className="hover:text-accent">Projects</Link>
            <Link href="/community" className="hover:text-accent">Community</Link>
            <a href="#pricing" className="hover:text-accent">Pricing</a>
          </nav>
          <div className="flex gap-2">
            <Link href="/dashboard" className={btn2}>Sign in</Link>
            <Link href="/onboarding" className={btn}>Start free</Link>
          </div>
        </div>
      </header>

      <main>
        <section id="top" className={`${wrap} flex flex-wrap items-center gap-12 pb-20 pt-12 md:pt-[72px]`}>
          <div className="flex min-w-0 flex-[1_1_480px] flex-col gap-6">
            <div>
              <Chip color="accent" variant="soft">New · Learn to direct AI coding agents</Chip>
            </div>
            <h1 className="text-[40px] font-bold leading-[1.05] tracking-[-0.03em] md:text-[56px]">
              Become the mobile developer the AI era needs
            </h1>
            <p className="max-w-[540px] text-lg leading-relaxed text-muted md:text-[19px]">
              Learn Swift, Kotlin, Flutter and React Native the way teams build now: write clear specs, direct AI
              agents, review every change, and test the AI features you ship.
            </p>
            <form action="/onboarding" method="get" className="flex max-w-[560px] flex-col gap-2.5">
              <label htmlFor="idea" className="text-[15px] font-semibold">What app would you love to build?</label>
              <div className="flex gap-2 rounded-full bg-surface p-1.5 shadow-[var(--shadow-md)] focus-within:ring-2 focus-within:ring-accent">
                <input
                  id="idea"
                  name="idea"
                  maxLength={200}
                  placeholder="e.g. a Khmer vocabulary app with an AI coach"
                  className="h-12 min-w-0 flex-1 bg-transparent px-4 text-base outline-none"
                />
                <button type="submit" className={`${btn} h-12 px-6 text-base`}>
                  Start <ArrowRight className="size-[18px]" aria-hidden />
                </button>
              </div>
              <span className="text-sm text-muted">
                We turn your idea into a step-by-step plan. Or{" "}
                <Link href="/lessons/1-1" className="font-semibold text-accent hover:text-accent-hover">try a free lesson</Link>
                {" "}— no sign-up.
              </span>
            </form>
            <ul className="flex flex-wrap gap-5 text-sm text-muted">
              {["Free to start", "No setup — code in your browser", "No coding experience needed"].map((t) => (
                <li key={t} className="flex items-center gap-1.5">
                  <CircleCheck className="size-4 text-success-soft-foreground" aria-hidden /> {t}
                </li>
              ))}
            </ul>
          </div>

          {/* An example of the tutor helping in a real lesson (2.2), next to a phone preview. */}
          <div className="flex min-w-0 flex-[1_1_440px] items-end justify-center gap-5">
            <figure className="flex min-w-0 max-w-[360px] flex-[1_1_300px] flex-col gap-3.5 rounded-3xl bg-surface p-5 shadow-lg">
              <figcaption className="sr-only">Example: the AI tutor helping in Lesson 2.2</figcaption>
              <div className="flex items-center gap-2.5">
                <span className="grid size-8 place-items-center rounded-full bg-accent-soft text-accent-soft-foreground">
                  <Bot className="size-[18px]" aria-hidden />
                </span>
                <div className="flex-1">
                  <div className="text-sm font-semibold">AI tutor</div>
                  <div className="text-xs text-muted">Lesson 2.2 · Streaming AI replies</div>
                </div>
                <Chip size="sm" color="success" variant="soft">Hint mode</Chip>
              </div>
              <p className="max-w-[85%] self-end rounded-[16px_16px_4px_16px] bg-accent px-3.5 py-2.5 text-sm leading-normal text-accent-foreground">
                Why does my chat screen freeze while the reply loads?
              </p>
              <p className="max-w-[92%] rounded-[16px_16px_16px_4px] bg-surface-secondary px-3.5 py-2.5 text-sm leading-normal">
                You wait for the full answer before showing anything. Try reading the reply as a stream and add each
                piece as it arrives. Want a hint or the full fix?
              </p>
              <pre className="overflow-x-auto rounded-xl bg-[var(--code-bg)] px-3.5 py-3 font-mono text-xs leading-[1.7] text-[var(--code-fg)]">{`await for (final token in reply) {
  setState(() => text += token);
}`}</pre>
              <div className="flex flex-wrap gap-2">
                <Link href="/lessons/2-2" className="inline-flex h-9 items-center rounded-full bg-surface-secondary px-4 text-sm font-medium hover:bg-default">
                  Give me a hint
                </Link>
                <Link href="/lessons/2-2#lab" className="inline-flex h-9 items-center rounded-full bg-accent px-4 text-sm font-medium text-accent-foreground hover:bg-accent-hover">
                  Run on preview
                </Link>
              </div>
            </figure>
            <div aria-hidden className="hidden h-[340px] w-[168px] shrink-0 rounded-[32px] bg-zinc-900 p-2 shadow-lg sm:block">
              <div className="flex h-full flex-col gap-2 rounded-[26px] bg-surface px-3 pb-3 pt-7">
                <div className="text-xs font-semibold">Chat</div>
                <div className="self-end rounded-[10px] bg-accent px-2 py-1.5 text-[10px] text-accent-foreground">Plan my trip</div>
                <div className="rounded-[10px] bg-surface-secondary px-2 py-1.5 text-[10px] leading-snug">Sure — day 1 starts at the riverside market, then…</div>
                <div className="mt-auto h-7 rounded-full bg-surface-secondary" />
              </div>
            </div>
          </div>
        </section>

        <section className="pb-[88px]">
          <div className={`${wrap} flex flex-col gap-8`}>
            <div className="flex max-w-[720px] flex-col gap-3">
              <span className={eyebrow}>Why AppMind is different</span>
              <h2 className={h2}>AI writes more of the code. You learn to lead it.</h2>
              <p className="text-[17px] leading-relaxed text-muted">
                Typing speed matters less now. Judgement matters more. Every path trains the four skills teams hire for.
              </p>
            </div>
            <div className="flex flex-wrap gap-5">
              {shifts.map(({ icon: Icon, old, now, how }) => (
                <div key={now} className="flex flex-[1_1_260px] flex-col gap-3.5 rounded-3xl bg-surface p-6 shadow-[var(--shadow-sm)]">
                  <span className="grid size-11 place-items-center rounded-[14px] bg-accent text-accent-foreground">
                    <Icon className="size-[22px]" aria-hidden />
                  </span>
                  <span className="text-[13px] text-muted">Before: {old}</span>
                  <h3 className="text-[19px] font-bold leading-snug">{now}</h3>
                  <p className="text-sm leading-relaxed text-muted">{how}</p>
                </div>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-4 rounded-[20px] bg-accent-soft px-6 py-[18px] text-accent-soft-foreground">
              <Eye className="size-[22px] shrink-0" aria-hidden />
              <p className="flex-[1_1_400px] text-[15px] leading-normal">
                <strong>Our rule: AI writes, you own it.</strong> Nothing gets merged until you can explain it. You answer
                questions about every change before you accept it.
              </p>
              <Link href="/build" className="text-[15px] font-semibold text-accent-soft-foreground underline-offset-4 hover:underline">
                See the agent studio
              </Link>
            </div>
          </div>
        </section>

        <section id="features" className="scroll-mt-4 bg-surface py-[88px]">
          <div className={`${wrap} flex flex-col gap-10`}>
            <div className="flex max-w-[680px] flex-col gap-3">
              <span className={eyebrow}>Everything in one place</span>
              <h2 className={h2}>Eight tools that take you from first screen to shipped AI app</h2>
            </div>
            <div className="flex flex-wrap gap-5">
              {features.map(({ icon: Icon, title, body }) => (
                <div key={title} className="flex flex-[1_1_260px] flex-col gap-3 rounded-3xl bg-background p-6">
                  <span className="grid size-11 place-items-center rounded-[14px] bg-accent-soft text-accent-soft-foreground">
                    <Icon className="size-[22px]" aria-hidden />
                  </span>
                  <h3 className="text-lg font-semibold">{title}</h3>
                  <p className="text-sm leading-relaxed text-muted">{body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="paths" className={`${wrap} flex scroll-mt-4 flex-col gap-10 py-[88px]`}>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="flex max-w-[640px] flex-col gap-3">
              <span className={eyebrow}>Learning paths</span>
              <h2 className={h2}>Pick your platform. AI skills are built into every path.</h2>
            </div>
            <Link href="/onboarding" className={btn2}>See a full roadmap</Link>
          </div>
          <div className="flex flex-wrap gap-5">
            {paths.map((p) => (
              <div key={p.name} className="flex flex-[1_1_260px] flex-col gap-3.5 rounded-3xl bg-surface p-6 shadow-[var(--shadow-sm)]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="whitespace-nowrap font-mono text-[13px] text-muted">{p.lang}</span>
                  <Chip size="sm" variant="soft">Beginner friendly</Chip>
                </div>
                <h3 className="text-[22px] font-bold">{p.name}</h3>
                <ul className="list-disc pl-[18px] text-sm leading-[1.8] text-muted">
                  {p.items.map((i) => <li key={i}>{i}</li>)}
                </ul>
                <div className="mt-auto text-[13px] text-muted">
                  Capstone idea: <strong className="text-foreground">{p.cap}</strong>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="bg-surface py-[88px]">
          <div className={`${wrap} flex flex-col gap-10`}>
            <h2 className={`${h2} text-center`}>How it works</h2>
            <ol className="flex flex-wrap gap-5">
              {steps.map((s, i) => (
                <li key={s.t} className="flex flex-[1_1_240px] flex-col gap-2.5">
                  <span className="grid size-10 place-items-center rounded-full bg-accent font-bold text-accent-foreground">{i + 1}</span>
                  <h3 className="text-lg font-semibold">{s.t}</h3>
                  <p className="text-sm leading-relaxed text-muted">{s.d}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section id="pricing" className={`${wrap} flex scroll-mt-4 flex-col gap-10 py-[88px]`}>
          <h2 className={`${h2} text-center`}>Simple plans</h2>
          <div className="flex flex-wrap gap-5">
            {plans.map((pl) => (
              <div
                key={pl.name}
                className={`flex flex-[1_1_300px] flex-col gap-4 rounded-3xl bg-surface p-7 ${pl.pop ? "ring-2 ring-accent" : "shadow-[var(--shadow-sm)]"}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xl font-semibold">{pl.name}</h3>
                  {pl.pop && <Chip size="sm" color="accent" variant="primary">Most popular</Chip>}
                </div>
                <div className="text-[32px] font-bold">{pl.price}</div>
                <ul className="list-disc pl-[18px] text-sm leading-[1.9] text-muted">
                  {pl.items.map((i) => <li key={i}>{i}</li>)}
                </ul>
                <Link href="/onboarding" className={`${btn} mt-auto`}>{pl.cta}</Link>
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer className="bg-zinc-900 pb-10 pt-16 text-zinc-200">
        <div className={`${wrap} flex flex-col gap-10`}>
          <div className="flex flex-wrap items-center justify-between gap-6">
            <h2 className="max-w-[560px] text-[32px] font-bold tracking-[-0.02em] text-white">Your first AI-powered app is one lesson away.</h2>
            <Link href="/onboarding" className={`${btn} h-[52px] px-7`}>Start learning free</Link>
          </div>
          <div className="flex flex-wrap gap-8 border-t border-zinc-700 pt-6 text-sm text-zinc-400">
            <span>© 2026 AppMind Academy</span>
            <a href="#paths" className="hover:text-white">Paths</a>
            <a href="#pricing" className="hover:text-white">For teams</a>
            <span>Khmer · English</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
