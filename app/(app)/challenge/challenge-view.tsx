"use client";

// Daily challenge: one ~10-minute task a day (lib/daily-challenge.ts), the same for everyone,
// checked with /api/code-check. Finishing it gives +50 XP once per day.

import { useState } from "react";
import Link from "next/link";
import { Button, Chip, Spinner } from "@heroui/react";
import { Bot, CircleCheck, Clock } from "lucide-react";
import { NeedsProfile } from "@/components/ui";
import { useTutor } from "@/components/tutor";
import { challengeForDay } from "@/lib/daily-challenge";
import { PLATFORMS, type Platform } from "@/lib/profile";
import { dayKey } from "@/lib/progress";
import { useSettings } from "@/lib/settings";
import { useProfile } from "@/lib/use-profile";
import { useStored } from "@/lib/use-stored";
import { useXp, XP_FOR } from "@/lib/xp";
import { CodeEditor, fileNameFor, TaskCard, type ConsoleLine } from "../lessons/[id]/code-lab";
import { PhonePreview } from "../lessons/[id]/phone-preview";

export const CHALLENGE_KEY = "appmind.challenge";
/** Today's work only: code per platform and ticked checks. Starts fresh each day. */
type ChallengeState = { day: string; id: string; code: Partial<Record<Platform, string>>; ticked: number[] };

type CheckResult = { check: string; pass: boolean; note: string };

export function ChallengeView() {
  const [profile, , profileLoaded] = useProfile();
  const [settings] = useSettings();
  const { award, hasKey, loaded: xpLoaded } = useXp();
  const tutor = useTutor();
  const today = dayKey();
  const challenge = challengeForDay(today);
  const [raw, setRaw, loaded] = useStored<ChallengeState | null>(CHALLENGE_KEY, null);
  const [picked, setPicked] = useState<Platform | null>(null);
  const [consoleLines, setConsoleLines] = useState<ConsoleLine[]>([]);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState("");
  const [runToken, setRunToken] = useState(0);
  const [wide, setWide] = useState(false);

  if (!profileLoaded || !loaded || !xpLoaded) return <main className="flex flex-1 items-center justify-center"><Spinner /></main>;
  if (!profile) return <NeedsProfile />;

  const state: ChallengeState = raw && raw.day === today && raw.id === challenge.id ? raw : { day: today, id: challenge.id, code: {}, ticked: [] };
  const platform = picked ?? profile.platform;
  const starter = challenge.starter[platform];
  const code = state.code[platform] ?? starter;
  const done = hasKey(`daily:${today}`);
  const previewable =
    platform === "flutter" ? /extends\s+(StatelessWidget|StatefulWidget)/.test(starter) : platform === "rn" ? /<\w+[\s/>]/.test(starter) : false;

  const save = (patch: Partial<ChallengeState>) => setRaw({ ...state, ...patch });

  async function check() {
    if (checking) return;
    setChecking(true);
    setError("");
    setConsoleLines([{ kind: "info", text: "Reading your code against the checklist…" }]);
    try {
      const res = await fetch("/api/code-check", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          challengeId: challenge.id,
          task: challenge.task,
          checks: challenge.checks,
          code,
          platform,
          explain: settings.explain,
          language: settings.language,
        }),
      });
      const data = (await res.json()) as { results?: CheckResult[]; summary?: string; demo?: boolean; error?: string };
      if (!res.ok || !data.results) {
        setError(data.error ?? "Couldn't check your code. Please try again.");
        setConsoleLines([]);
        return;
      }
      const passed = data.results.map((r, i) => (r.pass ? i : -1)).filter((i) => i >= 0);
      save({ ticked: Array.from(new Set([...state.ticked, ...passed])).sort() });
      const lines: ConsoleLine[] = data.results.map((r) => ({ kind: r.pass ? "ok" : "warn", text: `${r.check} · ${r.note}` }));
      lines.push({ kind: "info", text: data.summary ?? "" });
      if (passed.length === challenge.checks.length) {
        const added = award("challenge", `Daily challenge: ${challenge.title}`, { key: `daily:${today}` });
        lines.push({ kind: "ok", text: added ? `Challenge complete · +${XP_FOR.challenge} XP` : "Challenge complete (XP already given today)" });
      }
      lines.push({
        kind: "info",
        text: data.demo ? "Quick check: simple rules looked for patterns in your code. They can be wrong, so if you are sure an item is done, tick it yourself. Nothing was compiled or run." : "Claude read your code. Nothing was compiled or run.",
      });
      setConsoleLines(lines);
    } catch {
      setError("Couldn't reach the code checker. Check your connection.");
      setConsoleLines([]);
    } finally {
      setChecking(false);
    }
  }

  const errorLine = consoleLines.find((l) => l.kind === "warn")?.text ?? null;
  const context = () =>
    [
      `Daily challenge: ${challenge.title}`,
      `Task: ${challenge.task}`,
      `Done when: ${challenge.checks.join("; ")}`,
      `Platform: ${PLATFORMS[platform].name} (${PLATFORMS[platform].lang})`,
      "",
      "The learner's code:",
      code.slice(0, 6000),
      consoleLines.length ? `\nConsole:\n${consoleLines.map((l) => l.text).join("\n")}` : "",
    ].join("\n");

  return (
    <main className="flex min-w-0 flex-1 flex-col gap-4 px-4 pb-8 pt-5 md:px-6">
      <div className="flex flex-wrap items-center gap-4">
        <div className="min-w-0 flex-[1_1_360px]">
          <p className="text-[13px] text-muted">
            Daily challenge · {new Date().toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" })} · a new one every day
          </p>
          <h1 className="text-2xl font-bold tracking-[-0.02em]">{challenge.title}</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Chip size="sm" variant="soft">
            <Clock className="size-3.5" aria-hidden />
            <Chip.Label>{challenge.minutes} min</Chip.Label>
          </Chip>
          <Chip size="sm" variant="soft" color="accent"><Chip.Label>{challenge.topic}</Chip.Label></Chip>
          <Chip size="sm" variant="soft" color={done ? "success" : "warning"}>
            {done && <CircleCheck className="size-3.5" aria-hidden />}
            <Chip.Label>{done ? "Done today" : `+${XP_FOR.challenge} XP`}</Chip.Label>
          </Chip>
        </div>
        <Button onPress={check} isDisabled={checking}>
          {checking ? <Spinner size="sm" color="current" /> : null}
          Check my code
        </Button>
      </div>

      {error && <p role="alert" className="rounded-2xl bg-danger-soft px-4 py-3 text-sm text-danger">{error}</p>}

      <div className="flex flex-wrap items-stretch gap-4">
        <TaskCard
          task={challenge.task}
          checks={challenge.checks}
          ticked={state.ticked}
          onToggle={(i) => save({ ticked: state.ticked.includes(i) ? state.ticked.filter((x) => x !== i) : [...state.ticked, i].sort() })}
          hint={challenge.hint}
        >
          <Link href="/dashboard" className="min-h-9 self-start text-sm font-medium text-accent hover:underline">Back to Home</Link>
        </TaskCard>
        <CodeEditor
          code={code}
          starter={starter}
          platform={platform}
          fileName={fileNameFor(starter, platform)}
          onChange={(t) => save({ code: { ...state.code, [platform]: t } })}
          onReset={() => {
            const c = { ...state.code };
            delete c[platform];
            save({ code: c });
          }}
          onPlatformChange={(p) => {
            setPicked(p);
            setConsoleLines([]);
          }}
          consoleLines={consoleLines}
          onRun={() => {
            if (previewable) setRunToken((t) => t + 1);
            else
              setConsoleLines((l) => [
                ...l,
                { kind: "info", text: `This code can't run in the browser. Try it in your editor, or press "Check my code".` },
              ]);
          }}
          onExplain={errorLine ? () => tutor.open({ question: `Explain this and how to fix it: ${errorLine}`, context: context() }) : undefined}
          busy={checking}
        />
        <section
          aria-label="Help"
          className={`flex min-w-0 flex-col gap-3.5 self-start rounded-3xl bg-surface p-4 shadow-[var(--shadow-xs)] ${wide ? "basis-full" : "flex-[1_1_280px]"}`}
        >
          <h2 className="text-base font-semibold">Try it</h2>
          <PhonePreview
            key={platform}
            lessonId={null}
            title={challenge.title}
            platform={platform}
            code={code}
            runToken={runToken}
            previewable={previewable}
            wide={wide}
            onWide={setWide}
          />
          <Button variant="secondary" onPress={() => tutor.open({ context: context() })}>
            <Bot className="size-4" aria-hidden />
            Ask the tutor about this
          </Button>
        </section>
      </div>
    </main>
  );
}
