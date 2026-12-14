"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Chip, Spinner } from "@heroui/react";
import { Bot, CircleCheck, FolderCode, HelpCircle, SearchCode } from "lucide-react";
import { demoNote, fieldClass, Panel } from "@/components/ui";
import { useTutor } from "@/components/tutor";
import { PLATFORMS, type Platform } from "@/lib/profile";
import { useProjects } from "@/lib/projects";
import { useSettings } from "@/lib/settings";
import { useProfile } from "@/lib/use-profile";
import { DemoBadge, ErrorBox, PlatformSelect } from "./shared";

type Severity = "high" | "medium" | "low";
type Finding = { severity: Severity; line?: number; issue: string; fix: string };
type Review = { summary: string; findings: Finding[]; questions: string[]; demo: boolean; code: string };

const MAX = 20000;

const SEVERITY: Record<Severity, { label: string; color: "danger" | "warning" | "default" }> = {
  high: { label: "Fix first", color: "danger" },
  medium: { label: "Should fix", color: "warning" },
  low: { label: "Nice to fix", color: "default" },
};

/** Example code with typical AI-agent mistakes, so learners can try the review right away. */
const SAMPLES: Record<Platform, string> = {
  ios: `import SwiftUI

let apiKey = "sk-demo-NOT-A-REAL-KEY-0000"

struct TipsView: View {
    @State var tips = ""
    let plantName: String

    var body: some View {
        Text(tips).task { await load() }
    }

    func load() async {
        // TODO: handle errors
        let url = URL(string: "https://api.example.com/tips?plant=\\(plantName)")!
        let (data, _) = try! await URLSession.shared.data(from: url)
        print(String(data: data, encoding: .utf8)!)
        tips = String(data: data, encoding: .utf8)!
    }
}`,
  android: `class TipsViewModel : ViewModel() {
    private val apiKey = "sk-demo-NOT-A-REAL-KEY-0000"
    var tips by mutableStateOf("")

    fun load(plant: String?) {
        viewModelScope.launch {
            try {
                val res = client.get("https://api.example.com/tips?plant=" + plant!!)
                println(res)
                tips = res.body!!.string()
            } catch (e: Exception) {}
        }
    }
}`,
  flutter: `import 'package:http/http.dart' as http;
import 'dart:convert';

const apiKey = "sk-demo-NOT-A-REAL-KEY-0000";

Future<String> loadTips(String? plant) async {
  // TODO: show loading
  final res = await http.get(Uri.parse('http://api.example.com/tips?plant=$plant'));
  print(res.body);
  final data = jsonDecode(res.body);
  return data['tips']!;
}`,
  rn: `const API_KEY = "sk-demo-NOT-A-REAL-KEY-0000";

export async function loadTips(plant: string) {
  // TODO: retry
  const res = await fetch("https://api.example.com/tips?plant=" + plant, {
    headers: { Authorization: API_KEY },
  });
  console.log(res);
  const data = JSON.parse(await res.text());
  return data.tips;
}`,
};

/** Shows `code` in backticks as inline code. */
function Rich({ text }: { text: string }) {
  return (
    <>
      {text.split("`").map((part, i) =>
        i % 2 ? <code key={i} className="rounded bg-default px-1 py-0.5 font-mono text-[0.9em]">{part}</code> : part,
      )}
    </>
  );
}

export function ReviewTab({ projectId }: { projectId?: string }) {
  const tutor = useTutor();
  const [settings] = useSettings();
  const [profile, , profileLoaded] = useProfile();
  const { projects, loaded: projectsLoaded } = useProjects();
  const project = projectId ? projects.find((p) => p.id === projectId) : undefined;

  const [code, setCode] = useState("");
  const [goal, setGoal] = useState("");
  const [platform, setPlatform] = useState<Platform>("flutter");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [review, setReview] = useState<Review | null>(null);
  const started = useRef(false);

  // Default the platform (and goal) from the project or the learner's profile, once.
  useEffect(() => {
    if (started.current || !profileLoaded || !projectsLoaded) return;
    started.current = true;
    if (project) {
      setPlatform(project.platform);
      setGoal(project.idea || project.summary);
    } else if (profile) {
      setPlatform(profile.platform);
    }
  }, [profileLoaded, projectsLoaded, project, profile]);

  async function run(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    if (!code.trim()) return setError("Please paste some code first.");
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/review", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ code, goal: goal.trim(), platform, explain: settings.explain, language: settings.language }),
      });
      const data = await res.json();
      if (!res.ok) setError(data.error ?? "Something went wrong. Please try again.");
      else setReview({ summary: data.summary, findings: data.findings ?? [], questions: data.questions ?? [], demo: Boolean(data.demo), code });
    } catch {
      setError("Couldn't reach the server. Check your connection.");
    } finally {
      setBusy(false);
    }
  }

  if (!profileLoaded || !projectsLoaded) return <div className="flex justify-center py-10"><Spinner /></div>;

  const codeLines = review?.code.split("\n") ?? [];
  const counts = (s: Severity) => review?.findings.filter((f) => f.severity === s).length ?? 0;

  return (
    <>
      {project && (
        <p className="flex flex-wrap items-center gap-2 rounded-2xl bg-accent-soft px-4 py-3 text-sm text-accent">
          <FolderCode className="size-4" aria-hidden />
          Reviewing code for <Link href={`/projects/${project.id}`} className="font-semibold underline">{project.name}</Link>
        </p>
      )}

      <Panel>
        <form onSubmit={run} className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label htmlFor="code" className="text-sm font-medium">Code the AI wrote</label>
              <button
                type="button"
                onClick={() => {
                  setCode(SAMPLES[platform]);
                  setReview(null);
                }}
                className="text-sm font-medium text-accent"
              >
                Try an example ({PLATFORMS[platform].lang})
              </button>
            </div>
            <textarea
              id="code"
              rows={12}
              value={code}
              onChange={(e) => setCode(e.target.value)}
              spellCheck={false}
              placeholder="Paste one file or function here…"
              className={`${fieldClass} resize-y font-mono text-[13px] leading-relaxed`}
            />
            <span className={`text-xs ${code.length > MAX ? "text-danger" : "text-muted"}`}>
              {code.length.toLocaleString("en-US")} / {MAX.toLocaleString("en-US")} characters
            </span>
          </div>
          <div className="flex flex-wrap gap-4">
            <div className="flex min-w-[240px] flex-[2_1_320px] flex-col gap-1.5">
              <label htmlFor="goal" className="text-sm font-medium">What should it do? <span className="font-normal text-muted">(optional)</span></label>
              <input
                id="goal"
                value={goal}
                maxLength={1000}
                onChange={(e) => setGoal(e.target.value)}
                placeholder="e.g. Load care tips for a plant and show them"
                className={fieldClass}
              />
            </div>
            <div className="flex min-w-[180px] flex-[1_1_200px] flex-col gap-1.5">
              <label htmlFor="review-platform" className="text-sm font-medium">Platform</label>
              <PlatformSelect id="review-platform" value={platform} onChange={setPlatform} className={fieldClass} />
            </div>
          </div>
          <div>
            <button
              type="submit"
              disabled={busy || code.length > MAX}
              className="inline-flex h-11 items-center gap-2 rounded-full bg-accent px-5 font-semibold text-accent-foreground disabled:opacity-50"
            >
              {busy ? <Spinner size="sm" color="current" /> : <SearchCode className="size-4" aria-hidden />}
              {busy ? "Reviewing…" : "Review my code"}
            </button>
          </div>
          {error && <ErrorBox>{error}</ErrorBox>}
        </form>
      </Panel>

      {review && (
        <div aria-live="polite" className="flex flex-col gap-5">
          {review.demo && <DemoBadge>{demoNote}. These are automatic checks for common mistakes.</DemoBadge>}
          <Panel title="Review">
            <p className="text-[15px] leading-relaxed">{review.summary}</p>
            <div className="flex flex-wrap gap-2">
              {(["high", "medium", "low"] as Severity[]).map((s) => (
                <Chip key={s} size="sm" variant="soft" color={SEVERITY[s].color}>
                  <Chip.Label>{counts(s)} · {SEVERITY[s].label}</Chip.Label>
                </Chip>
              ))}
            </div>
            {review.findings.length === 0 ? (
              <p className="flex items-center gap-2 rounded-2xl bg-background px-4 py-3 text-sm">
                <CircleCheck className="size-4 text-success" aria-hidden /> No problems found.
              </p>
            ) : (
              <ol className="flex flex-col gap-3">
                {review.findings.map((f, i) => (
                  <li key={i} className="flex flex-col gap-2 rounded-2xl border border-separator p-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <Chip size="sm" variant="soft" color={SEVERITY[f.severity].color}>
                        <Chip.Label>{SEVERITY[f.severity].label}</Chip.Label>
                      </Chip>
                      {f.line ? <span className="font-mono text-xs text-muted">Line {f.line}</span> : null}
                    </div>
                    {f.line && codeLines[f.line - 1]?.trim() ? (
                      <pre className="overflow-x-auto rounded-lg bg-background px-3 py-2 font-mono text-xs">
                        <span className="select-none text-muted">{f.line} │ </span>
                        {codeLines[f.line - 1].trim()}
                      </pre>
                    ) : null}
                    <p className="text-[15px]"><Rich text={f.issue} /></p>
                    <p className="text-sm"><span className="font-semibold text-success">Fix: </span><Rich text={f.fix} /></p>
                  </li>
                ))}
              </ol>
            )}
            <div>
              <button
                type="button"
                onClick={() =>
                  tutor.open({
                    question: "Help me understand and fix the most important problem in this review.",
                    context: `Code review\nGoal: ${goal || "(not given)"}\nFindings:\n${review.findings
                      .map((f) => `- [${f.severity}] line ${f.line ?? "?"}: ${f.issue}`)
                      .join("\n")}\n\nCode:\n${review.code.slice(0, 5000)}`,
                  })
                }
                className="inline-flex h-10 items-center gap-2 rounded-full border border-separator px-4 text-sm font-medium hover:bg-default/60"
              >
                <Bot className="size-4" aria-hidden /> Ask the tutor to help me fix it
              </button>
            </div>
          </Panel>

          {review.questions.length > 0 && (
            <Panel title={<span className="flex items-center gap-2"><HelpCircle className="size-5 text-accent" aria-hidden /> Check yourself</span>}>
              <p className="text-sm text-muted">A senior developer only ships code they can explain. Can you answer these?</p>
              <ul className="flex flex-col gap-2">
                {review.questions.map((q, i) => (
                  <li key={i} className="rounded-xl bg-background px-3.5 py-2.5 text-sm">{q}</li>
                ))}
              </ul>
            </Panel>
          )}
        </div>
      )}
    </>
  );
}
