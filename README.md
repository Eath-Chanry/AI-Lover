# AppMind Academy

**Live demo: [ailover-eta.vercel.app](https://ailover-eta.vercel.app)** (AI features run in demo mode with sample answers)

Learn mobile development for the AI era. AppMind teaches iOS (Swift), Android (Kotlin), Flutter (Dart) and React Native (TypeScript) the way teams build now: tell AI agents what to build, review every change, and test the AI features you ship.

**Short on time?** Open [About the project](https://ailover-eta.vercel.app/about): a 5-minute tour with a sample learner, the learning ideas behind the app, and an experiment on how accurate its code grader is.

Built with **Next.js 16**, **React 19**, **HeroUI v3** (Tailwind CSS v4) and **lucide-react** icons. AI features use **Claude** (Anthropic API) and also work without a key in demo mode.

## Quick start

You need **Node.js 20.9 or newer** ([nodejs.org](https://nodejs.org)).

```bash
git clone https://github.com/Eath-Chanry/AI-Lover.git
cd AI-Lover
npm install
npm run dev
```

Open http://localhost:3000. That's it: everything works in **demo mode** (sample AI answers) without any setup.

### Turn on real AI answers (optional)

1. Get an API key from [console.anthropic.com](https://console.anthropic.com).
2. Copy the example settings file:
   ```bash
   cp .env.example .env.local
   ```
3. Open `.env.local` and paste your key after `ANTHROPIC_API_KEY=`.
4. Stop and restart `npm run dev`.

Your key stays on the server. It is never sent to the browser, and `.env.local` is ignored by git so it can't be committed by accident.

### Useful commands

| Command | What it does |
|---|---|
| `npm run dev` | Start the app for development at http://localhost:3000 |
| `npm run typecheck` | Check the TypeScript code for errors |
| `npm test` | Run the tests |
| `npm run research:grader` | Repeat the code grader experiment |
| `npm run build` | Build the app for production |
| `npm start` | Run the production build |

## What's inside

| Page | Path | What it does |
|---|---|---|
| Landing page | `/` | "What app would you love to build?" box, learning paths, how it works |
| About the project | `/about` | Tour, learning ideas, experiment results, limits |
| Onboarding | `/onboarding` | 4 quick steps (goal, platform, AI level, weekly time) and an optional skill check |
| Home | `/dashboard` | Next lesson, today's plan, streak, XP, minutes learned, skill levels, AI coach |
| My plan | `/plan` | Week-by-week roadmap, pace, re-plan, finish date, certificate progress |
| Lessons | `/lessons`, `/lessons/[id]` | 12 lessons, open without a plan: a short summary with key words in English and Khmer, reading, code editor, code checks, phone preview, quiz |
| Flashcards and daily challenge | `/flashcards`, `/challenge` | Spaced repetition from finished lessons; a 10-minute task each day |
| Build with AI | `/build` | Agent studio: write a spec, review each AI change as a diff, explain it, accept it |
| Test AI features | `/ai-lab` | Test a prompt with cases, versions, speed, cost, safety checks and a ship gate |
| My projects | `/projects`, `/projects/[id]` | Project files, AI code review scores, publish checklist, project briefs |
| Career hub | `/career` | AI mock interviews, profile and certificates, job tracker with skill match, CV bullets |
| Community | `/community` | Posts, replies, weekly challenge, opt-in XP leaderboard, study groups |
| Comfort settings | `/settings` | How AI explains, text size, English / ខ្មែរ Khmer, read aloud, reminder, dark mode |
| AI tutor | "Ask AI for help" on every page | Hint / Explain / Full code modes, screenshots, saved notes, read aloud |

## Research: can simple rules grade code?

Without an AI key, the app checks code labs with hand-written text patterns. An experiment on 96 code submissions (400 checklist items) measured how good they are:

- They judged **81.3%** of items correctly. Always answering "done" would score 80.5%.
- They missed **41%** of real mistakes (32 of 78).

So simple rules are a weak grader, and the app now tells learners that. AI agents wrote the submissions and labels, and people have not checked them yet. The method, data and limits are in [research/grader](research/grader).

## How it was made

The author set the goals and design direction. An AI coding agent (Claude Code) wrote most of the code, the lesson text and the test submissions.

## Where data is saved

- **Learner data** (profile, progress, XP, projects, tests, interviews, job tracker, notes, settings) is saved **in the browser** (`localStorage`). It stays on that device and doesn't sync between devices. There are no accounts yet.
- **Community data** (posts, replies, challenge participants, leaderboard, study groups) is saved on the server in `data/community.json`. This folder is created automatically and is not committed to git.
  - Hosts with a read-only or temporary file system (for example Vercel) can't keep this file. Before deploying there, move community storage to a database such as Supabase or Postgres (all of it is in `lib/community-store.ts`).

## Deploying

The app runs anywhere Next.js runs (`npm run build` then `npm start`). The easiest free option is **Vercel**:

1. Sign in at [vercel.com](https://vercel.com) with GitHub.
2. Choose **Add New → Project**, pick this repository, and press **Deploy**. No settings are needed.
3. You get a public link like `https://your-project.vercel.app`. Every push to `main` updates it.

**Safest setup for a demo:** don't add `ANTHROPIC_API_KEY`. Every AI feature then runs in demo mode with sample answers, so nobody can use up your Claude credit.

**To use real AI answers**, add `ANTHROPIC_API_KEY` under **Settings → Environment Variables** in Vercel and redeploy. First:

- Set a monthly spending limit on your Anthropic account.
- Set `AI_GLOBAL_LIMIT_PER_DAY` to what you can afford (for example `200`).
- Read [SECURITY.md](SECURITY.md).

On Vercel, community posts are saved in temporary storage and can disappear when the server restarts. That's fine for a demo; use a database for real use.

## Project layout

```
app/
  page.tsx                 Landing page
  onboarding/              Onboarding flow
  (app)/                   Pages with the sidebar, AI tutor and phone tab bar
    dashboard/ plan/ lessons/ flashcards/ challenge/
    build/ ai-lab/ projects/ career/ community/ settings/
  api/                     Server routes: tutor, build, agent, review, lab,
                           code-check, interview, community
components/                Sidebar, AI tutor panel, shared UI
lib/
  ai.ts                    Calls Claude (server only)
  rate-limit.ts            Per-visitor limits for the AI routes
  curriculum.ts            Lesson content
  profile.ts, progress.ts  Learner profile, plan and progress
  xp.ts, activity.ts       XP and minutes learned
  settings.ts, i18n.ts     Comfort settings and English/Khmer text
  community-store.ts       Community data on the server
  lab-rules.ts             The free code grader's rules
  sample.ts                The sample learner
research/grader/           The grader experiment: data, script, results
tests/                     Automated tests (also run on every push)
```

## Contributing

Issues and pull requests are welcome. Please run `npm run typecheck` and `npm test` before opening a pull request, and never commit API keys or `.env.local`.
