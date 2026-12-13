"use client";

import { useState } from "react";
import { Button, ProgressBar, Spinner } from "@heroui/react";
import { CircleCheck, Circle, PenLine } from "lucide-react";
import { demoNote, fieldClass, Panel } from "@/components/ui";
import { PLATFORMS, type Platform } from "@/lib/profile";
import { useSettings } from "@/lib/settings";
import { useStored } from "@/lib/use-stored";
import { CopyButton, ErrorNote } from "./bits";
import { INTERVIEWS_KEY, type InterviewEntry } from "./mock-interview";

export const PORTFOLIO_KEY = "appmind.portfolio";

type Item = { id: string; title: string; detail: string };

const GROUPS: { name: string; items: Item[] }[] = [
  {
    name: "Projects",
    items: [
      { id: "project-1", title: "First finished app with an AI feature", detail: "Small is fine: one clear problem, solved end to end, running on a real phone." },
      { id: "project-2", title: "Second app with an AI feature", detail: "Show something different: on-device ML, streaming chat, voice, or camera." },
      { id: "project-3", title: "Third project (optional)", detail: "A team project, open-source contribution, or a clone of a real app with your own twist." },
      { id: "tests", title: "Tests in at least one project", detail: "A few unit tests for the logic and one UI test for the main flow." },
      { id: "privacy", title: "Privacy note for your AI features", detail: "One paragraph in the README: what data goes where, and why your API key is safe." },
    ],
  },
  {
    name: "Show it",
    items: [
      { id: "readme", title: "README with screenshots", detail: "What it does, screenshots or a GIF, tech used, how to run it, and what you'd do next." },
      { id: "video", title: "60–90 second demo video", detail: "Screen-record the app and talk through the best feature. Link it at the top of the README." },
      { id: "store", title: "Store listing, TestFlight or APK link", detail: "Anything a recruiter can install. Internal testing or a public TestFlight link counts." },
      { id: "github", title: "Tidy GitHub profile", detail: "Pin your best repos, add a short bio and a profile README." },
    ],
  },
  {
    name: "Apply",
    items: [
      { id: "cv", title: "One-page CV", detail: "Skills, projects with 2–3 strong bullets each, education. Use the bullet writer below." },
      { id: "linkedin", title: "LinkedIn profile updated", detail: "Headline like \"Flutter developer · AI features\", your projects in Featured." },
    ],
  },
];

const ALL = GROUPS.flatMap((g) => g.items);

export function Portfolio({ platform }: { platform: Platform | null }) {
  const [done, setDone, loaded] = useStored<Record<string, boolean>>(PORTFOLIO_KEY, {});
  const [interviews] = useStored<InterviewEntry[]>(INTERVIEWS_KEY, []);
  const [settings] = useSettings();
  const [text, setText] = useState("");
  const [bullets, setBullets] = useState<{ list: string[]; demo: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const strongAnswers = interviews.filter((i) => i.score >= 4).length;
  const practiceDone = strongAnswers >= 5;
  const total = ALL.length + 1;
  const count = ALL.filter((i) => done[i.id]).length + (practiceDone ? 1 : 0);
  const pct = Math.round((count / total) * 100);

  function toggle(id: string) {
    setDone((d) => ({ ...d, [id]: !d[id] }));
  }

  async function write(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    if (text.trim().length < 10) {
      setError("Tell us a bit more about what you built (at least a sentence).");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/interview", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "bullets", text, platform, explain: settings.explain, language: settings.language }),
      });
      const data = await res.json();
      if (!res.ok) setError(data.error ?? "Couldn't write bullets. Please try again.");
      else setBullets({ list: data.bullets ?? [], demo: Boolean(data.demo) });
    } catch {
      setError("Couldn't reach the server. Check your connection.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-wrap items-start gap-5">
      <Panel title="Job-ready checklist" className="min-w-[300px] flex-[1_1_380px]">
        {!loaded ? (
          <Spinner />
        ) : (
          <>
            <ProgressBar value={pct} aria-label="Job-ready checklist progress" size="sm">
              <div className="flex w-full justify-between text-sm">
                <span className="font-medium">{count} of {total} done</span>
                <span className="text-muted">{pct}%</span>
              </div>
              <ProgressBar.Track>
                <ProgressBar.Fill />
              </ProgressBar.Track>
            </ProgressBar>
            {GROUPS.map((g) => (
              <fieldset key={g.name} className="flex flex-col gap-1">
                <legend className="pb-1 text-xs font-semibold uppercase tracking-wide text-muted">{g.name}</legend>
                {g.items.map((item) => (
                  <label key={item.id} className="flex cursor-pointer items-start gap-3 rounded-2xl px-2 py-2 hover:bg-default/40">
                    <input
                      type="checkbox"
                      checked={Boolean(done[item.id])}
                      onChange={() => toggle(item.id)}
                      className="mt-1 size-4 shrink-0 accent-accent"
                    />
                    <span>
                      <span className={`block text-sm font-medium ${done[item.id] ? "text-muted line-through" : ""}`}>{item.title}</span>
                      <span className="block text-xs text-muted">{item.detail}</span>
                    </span>
                  </label>
                ))}
              </fieldset>
            ))}
            <div className="flex items-start gap-3 rounded-2xl px-2 py-2">
              {practiceDone ? (
                <CircleCheck className="mt-0.5 size-4 shrink-0 text-success" aria-hidden />
              ) : (
                <Circle className="mt-0.5 size-4 shrink-0 text-muted" aria-hidden />
              )}
              <span>
                <span className={`block text-sm font-medium ${practiceDone ? "text-muted line-through" : ""}`}>
                  5 mock interview answers scored 4 or more
                </span>
                <span className="block text-xs text-muted">
                  Ticks itself from the mock interview above · you have {Math.min(strongAnswers, 5)} of 5.
                </span>
              </span>
            </div>
          </>
        )}
      </Panel>

      <Panel title="CV bullet writer" className="min-w-[300px] flex-[1_1_380px]">
        <p className="text-sm text-muted">
          Describe something you built in your own words. You'll get 3 CV bullet points: action verb + what you did + impact.
        </p>
        <form onSubmit={write} className="flex flex-col gap-3">
          <label htmlFor="cv-text" className="text-sm font-medium">What did you build?</label>
          <textarea
            id="cv-text"
            rows={5}
            maxLength={2000}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={`e.g. I built a ${platform ? PLATFORMS[platform].name : "Flutter"} recipe app that suggests meals from a photo of your fridge using an AI API. It saves favourites offline.`}
            className={`${fieldClass} resize-y`}
          />
          <div>
            <Button type="submit" isDisabled={busy}>
              {busy ? <Spinner size="sm" color="current" /> : <PenLine className="size-4" aria-hidden />}
              Write my bullets
            </Button>
          </div>
        </form>
        {error && <ErrorNote>{error}</ErrorNote>}
        {bullets && (
          <div aria-live="polite" className="flex flex-col gap-3">
            <ul className="flex flex-col gap-2">
              {bullets.list.map((b) => (
                <li key={b} className="flex items-start gap-3 rounded-2xl bg-background p-3">
                  <span className="mt-2 size-1.5 shrink-0 rounded-full bg-accent" aria-hidden />
                  <span className="flex-1 text-sm leading-relaxed">{b}</span>
                  <CopyButton text={b} />
                </li>
              ))}
            </ul>
            <div className="flex flex-wrap items-center gap-3">
              <CopyButton text={bullets.list.map((b) => `• ${b}`).join("\n")} label="Copy all" />
              <span className="text-xs text-muted">
                Replace every [placeholder] with a real number from your app, or delete it. Never make numbers up.
              </span>
            </div>
            {bullets.demo && <span className="text-xs text-muted">Made from a template using your words · {demoNote}</span>}
          </div>
        )}
      </Panel>
    </div>
  );
}
