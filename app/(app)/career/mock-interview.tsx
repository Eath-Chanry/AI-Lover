"use client";

// AI mock interview (design board 9): a session of 6 questions with a timer per question,
// typed or spoken answers, and a 4-part rubric after each answer.

import { useCallback, useEffect, useRef, useState } from "react";
import { Button, Chip, Label, ProgressBar, Spinner } from "@heroui/react";
import { ArrowRight, Bot, CircleCheck, CircleDashed, Lightbulb, Mic, Play, RotateCcw, Square, Volume2 } from "lucide-react";
import { demoNote, fieldClass } from "@/components/ui";
import { useTutor } from "@/components/tutor";
import { LEVELS, RUBRIC, rubricTip, TOPICS, type Level, type Rubric, type Topic } from "@/lib/interview-bank";
import { PLATFORMS, type Platform } from "@/lib/profile";
import { speak, stopSpeaking, useSettings } from "@/lib/settings";
import { newId, useStored } from "@/lib/use-stored";
import { useXp } from "@/lib/xp";
import { ErrorNote, Pill, PlatformPicker } from "./bits";
import { useDictation } from "./use-dictation";

export type InterviewEntry = {
  id: string;
  question: string;
  answer: string;
  score: number;
  date: string;
  topic: Topic;
  level: Level;
  platform: Platform;
  keyPoints: string[];
  modelAnswer: string;
  rubric?: Rubric;
  seconds?: number;
  sessionId?: string;
  questionId?: string;
  spoken?: boolean;
};

export const INTERVIEWS_KEY = "appmind.interviews";
export const SESSION_KEY = "appmind.interview.session";
export const SESSIONS_KEY = "appmind.interview.sessions";
export const SESSION_LENGTH = 6;
const MAX_HISTORY = 200;

export type SessionTopic = Topic | "mixed";
/** "Mixed" asks one question from each topic, like a real first-round interview. */
const MIXED: Topic[] = ["fundamentals", "architecture", "networking", "ondevice", "testing", "behavioural"];

type QFeedback = {
  score: number;
  rubric: Rubric;
  tip: string;
  strengths: string[];
  improve: string[];
  modelAnswer: string;
  demo: boolean;
};

type SessionQuestion = {
  id: string;
  question: string;
  keyPoints: string[];
  modelAnswer: string;
  topic: Topic;
  level: Level;
  demo: boolean;
  repeated: boolean;
  /** ms since epoch when the question was shown (or retried). */
  startedAt: number;
  seconds?: number;
  answer?: string;
  spoken?: boolean;
  feedback?: QFeedback;
};

type Session = {
  id: string;
  platform: Platform;
  level: Level;
  topic: SessionTopic;
  startedAt: string;
  questions: SessionQuestion[];
  finished: boolean;
};

export type SessionSummary = {
  id: string;
  date: string;
  platform: Platform;
  level: Level;
  topic: SessionTopic;
  answered: number;
  /** average 1–5 */
  score: number;
  rubric: Rubric;
};

export function topicName(t: SessionTopic) {
  return t === "mixed" ? "Mixed topics" : TOPICS[t]?.name ?? t;
}

export function clock(seconds: number) {
  const s = Math.max(0, Math.min(59 * 60 + 59, Math.floor(seconds)));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

export function averageRubric(list: Rubric[]): Rubric {
  const out = { problemSolving: 0, technicalDepth: 0, clearExplanation: 0, measuringResults: 0 };
  if (!list.length) return out;
  for (const r of RUBRIC) out[r.id] = Math.round(list.reduce((s, x) => s + (x[r.id] ?? 0), 0) / list.length);
  return out;
}

export function barColor(v: number): "success" | "accent" | "warning" {
  return v >= 80 ? "success" : v >= 50 ? "accent" : "warning";
}

export function RubricBars({ rubric, label = "" }: { rubric: Rubric; label?: string }) {
  return (
    <div className="grid gap-3.5 [grid-template-columns:repeat(auto-fit,minmax(150px,1fr))]">
      {RUBRIC.map((r) => (
        <ProgressBar key={r.id} value={rubric[r.id]} size="sm" color={barColor(rubric[r.id])} aria-label={`${label}${r.name}`}>
          <Label className="text-[13px]">{r.name}</Label>
          <ProgressBar.Output className="text-[13px]" />
          <ProgressBar.Track>
            <ProgressBar.Fill />
          </ProgressBar.Track>
        </ProgressBar>
      ))}
    </div>
  );
}

const CARD = "flex flex-col gap-3.5 rounded-3xl bg-surface p-5 shadow-[var(--shadow-xs)]";

export function MockInterview({
  platform,
  onPlatform,
  className = "",
}: {
  platform: Platform | null;
  onPlatform: (p: Platform) => void;
  className?: string;
}) {
  const [session, setSession, sessionLoaded] = useStored<Session | null>(SESSION_KEY, null);
  const [history, setHistory] = useStored<InterviewEntry[]>(INTERVIEWS_KEY, []);
  const [sessions, setSessions] = useStored<SessionSummary[]>(SESSIONS_KEY, []);
  const [settings] = useSettings();
  const { award } = useXp();
  const tutor = useTutor();

  const [topic, setTopic] = useState<SessionTopic>("mixed");
  const [level, setLevel] = useState<Level>("junior");
  const [answer, setAnswer] = useState("");
  const [spoken, setSpoken] = useState(false);
  const [hints, setHints] = useState(0);
  const [busy, setBusy] = useState<"question" | "feedback" | null>(null);
  const [error, setError] = useState("");
  const [showModel, setShowModel] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const answerRef = useRef<HTMLTextAreaElement>(null);

  const onText = useCallback((t: string) => {
    if (!t) return;
    setAnswer((a) => (a.trim() ? `${a.trimEnd()} ${t}` : t).slice(0, 6000));
    setSpoken(true);
  }, []);
  const dictation = useDictation(onText);

  const current = session && !session.finished ? session.questions.at(-1) ?? null : null;
  const qNumber = session?.questions.length ?? 0;
  const ticking = Boolean(current && !current.feedback);

  // Timer for the question on screen.
  useEffect(() => {
    if (!ticking) return;
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [ticking, current?.startedAt]);

  // Stop talking when leaving the page.
  useEffect(() => () => stopSpeaking(), []);
  useEffect(() => {
    if (!speaking) return;
    const t = setInterval(() => {
      if (!window.speechSynthesis?.speaking) setSpeaking(false);
    }, 400);
    return () => clearInterval(t);
  }, [speaking]);

  const style = { explain: settings.explain, language: settings.language };

  async function fetchQuestion(base: Session) {
    const t: Topic = base.topic === "mixed" ? MIXED[base.questions.length % MIXED.length] : base.topic;
    setBusy("question");
    setError("");
    try {
      const asked = Array.from(
        new Set([
          ...history.filter((h) => h.topic === t && h.platform === base.platform).map((h) => h.question),
          ...base.questions.map((q) => q.question),
        ]),
      ).slice(-200);
      const res = await fetch("/api/interview", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "question", platform: base.platform, topic: t, level: base.level, asked, ...style }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Couldn't get a question. Please try again.");
        return;
      }
      const q: SessionQuestion = {
        id: String(data.id ?? newId()),
        question: data.question,
        keyPoints: Array.isArray(data.keyPoints) ? data.keyPoints : [],
        modelAnswer: data.modelAnswer ?? "",
        topic: t,
        level: data.level ?? base.level,
        demo: Boolean(data.demo),
        repeated: Boolean(data.repeated),
        startedAt: Date.now(),
      };
      setSession((s) => (s && s.id === base.id ? { ...s, questions: [...s.questions, q] } : s));
      setAnswer("");
      setSpoken(false);
      setHints(0);
      setShowModel(false);
      setTimeout(() => answerRef.current?.focus({ preventScroll: true }), 50);
    } catch {
      setError("Couldn't reach the server. Check your connection.");
    } finally {
      setBusy(null);
    }
  }

  function start() {
    if (!platform || busy) return;
    stopSpeaking();
    const s: Session = {
      id: newId(),
      platform,
      level,
      topic,
      startedAt: new Date().toISOString(),
      questions: [],
      finished: false,
    };
    setSession(s);
    fetchQuestion(s);
  }

  async function check(e: React.FormEvent) {
    e.preventDefault();
    if (!session || !current || busy) return;
    const text = answer.trim();
    if (!text) {
      setError("Type or say your answer first. Even a short try is fine.");
      return;
    }
    dictation.stop();
    setBusy("feedback");
    setError("");
    const seconds = Math.round((Date.now() - current.startedAt) / 1000);
    try {
      const res = await fetch("/api/interview", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          action: "feedback",
          question: current.question,
          answer: text,
          keyPoints: current.keyPoints,
          modelAnswer: current.modelAnswer,
          topic: current.topic,
          platform: session.platform,
          ...style,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Couldn't check your answer. Please try again.");
        return;
      }
      const fb: QFeedback = {
        score: Number(data.score) || 1,
        rubric: data.rubric,
        tip: data.tip ?? "",
        strengths: data.strengths ?? [],
        improve: data.improve ?? [],
        modelAnswer: data.modelAnswer || current.modelAnswer,
        demo: Boolean(data.demo),
      };
      const sid = session.id;
      const qid = current.id;
      setSession((s) =>
        s && s.id === sid
          ? {
              ...s,
              questions: s.questions.map((q, i) =>
                i === s.questions.length - 1 && q.id === qid ? { ...q, answer: text, spoken, seconds, feedback: fb } : q,
              ),
            }
          : s,
      );
      const entry: InterviewEntry = {
        id: newId(),
        question: current.question,
        answer: text,
        score: fb.score,
        date: new Date().toISOString(),
        topic: current.topic,
        level: current.level,
        platform: session.platform,
        keyPoints: current.keyPoints,
        modelAnswer: fb.modelAnswer,
        rubric: fb.rubric,
        seconds,
        sessionId: sid,
        questionId: qid,
        spoken,
      };
      // A retried answer replaces the earlier one from this session.
      setHistory((h) => [entry, ...h.filter((x) => !(x.sessionId === sid && x.questionId === qid))].slice(0, MAX_HISTORY));
      award("interview", `Answered an interview question: ${current.question.slice(0, 80)}`, { key: `interview:${qid}` });
    } catch {
      setError("Couldn't reach the server. Check your connection.");
    } finally {
      setBusy(null);
    }
  }

  function finish(s: Session) {
    const answered = s.questions.filter((q) => q.feedback);
    if (answered.length) {
      const summary: SessionSummary = {
        id: s.id,
        date: new Date().toISOString(),
        platform: s.platform,
        level: s.level,
        topic: s.topic,
        answered: answered.length,
        score: Math.round((answered.reduce((t, q) => t + q.feedback!.score, 0) / answered.length) * 10) / 10,
        rubric: averageRubric(answered.map((q) => q.feedback!.rubric)),
      };
      setSessions((list) => [summary, ...list.filter((x) => x.id !== s.id)].slice(0, 50));
      setSession({ ...s, questions: answered, finished: true });
    } else {
      setSession(null);
    }
  }

  function next() {
    if (!session || busy) return;
    stopSpeaking();
    setSpeaking(false);
    if (session.questions.length >= SESSION_LENGTH) finish(session);
    else fetchQuestion(session);
  }

  function retry() {
    if (!session || !current) return;
    stopSpeaking();
    setSpeaking(false);
    const qid = current.id;
    setSession((s) =>
      s
        ? {
            ...s,
            questions: s.questions.map((q, i) =>
              i === s.questions.length - 1 && q.id === qid
                ? { ...q, feedback: undefined, seconds: undefined, answer: undefined, spoken: undefined, startedAt: Date.now() }
                : q,
            ),
          }
        : s,
    );
    setAnswer("");
    setSpoken(false);
    setHints(0);
    setShowModel(false);
    setError("");
    setTimeout(() => answerRef.current?.focus(), 50);
  }

  function endEarly() {
    if (!session) return;
    const answered = session.questions.filter((q) => q.feedback).length;
    const msg = answered
      ? `End the interview now? You'll see results for the ${answered} ${answered === 1 ? "question" : "questions"} you answered.`
      : "End this interview? Nothing has been answered yet, so it won't be saved.";
    if (!window.confirm(msg)) return;
    dictation.stop();
    stopSpeaking();
    finish(session);
  }

  function hearModel(text: string) {
    if (speaking) {
      stopSpeaking();
      setSpeaking(false);
      return;
    }
    setShowModel(true);
    if (speak(text, settings.language)) setSpeaking(true);
  }

  const title = session
    ? `${LEVELS[session.level].name} ${PLATFORMS[session.platform].name} developer`
    : platform
      ? `${LEVELS[level].name} ${PLATFORMS[platform].name} developer`
      : "pick your platform";

  const elapsed = current ? (current.feedback ? current.seconds ?? 0 : (now - current.startedAt) / 1000) : 0;
  const maxHints = current ? Math.max(0, current.keyPoints.length - 1) : 0;
  const fb = current?.feedback;

  let chip: React.ReactNode = null;
  if (session?.finished) {
    chip = (
      <Chip variant="soft" color="success">
        <Chip.Label>Finished · {session.questions.length} of {SESSION_LENGTH}</Chip.Label>
      </Chip>
    );
  } else if (current) {
    chip = (
      <Chip variant="soft" color="warning">
        <Chip.Label className="tabular-nums">
          Question {qNumber} of {SESSION_LENGTH} · {clock(elapsed)}
        </Chip.Label>
      </Chip>
    );
  }

  return (
    <section aria-labelledby="interview-title" className={`${CARD} ${className}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <Bot className="size-[22px] shrink-0 text-accent" aria-hidden />
          <h2 id="interview-title" className="text-lg font-semibold">AI mock interview · {title}</h2>
        </div>
        {chip}
      </div>

      {!sessionLoaded ? (
        <Spinner />
      ) : !session ? (
        // ─── Setup ───────────────────────────────────────────────────────────────
        <div className="flex flex-col gap-4">
          <p className="text-sm text-muted">
            {SESSION_LENGTH} questions, like a real first-round interview. Type or speak each answer, then get a score on 4
            skills and one tip to improve.
          </p>
          <PlatformPicker value={platform} onChange={onPlatform} />
          <div className="flex flex-col gap-2">
            <span id="topic-label" className="text-sm font-medium">Topic</span>
            <div role="group" aria-labelledby="topic-label" className="flex flex-wrap gap-2">
              {(["mixed", ...Object.keys(TOPICS)] as SessionTopic[]).map((t) => (
                <Pill key={t} selected={topic === t} onPress={() => setTopic(t)}>
                  {t === "mixed" ? "Mixed (one of each)" : TOPICS[t].name}
                </Pill>
              ))}
            </div>
            <p className="text-sm text-muted">
              {topic === "mixed" ? "One question from each topic: fundamentals, architecture, AI APIs, on-device ML, testing and a behavioural one." : TOPICS[topic].detail}
            </p>
          </div>
          <div className="flex flex-wrap items-end gap-4">
            <div className="flex flex-col gap-2">
              <span id="level-label" className="text-sm font-medium">Level</span>
              <div role="group" aria-labelledby="level-label" className="flex flex-wrap gap-2">
                {(Object.keys(LEVELS) as Level[]).map((l) => (
                  <Pill key={l} selected={level === l} onPress={() => setLevel(l)}>
                    {LEVELS[l].name}
                  </Pill>
                ))}
              </div>
            </div>
            <Button onPress={start} isDisabled={!platform || busy !== null} className="ml-auto">
              {busy === "question" ? <Spinner size="sm" color="current" /> : <Play className="size-4" aria-hidden />}
              Start interview
            </Button>
          </div>
          {!platform && <p className="text-sm text-warning-soft-foreground">Pick your platform first.</p>}
          {sessions[0] && (
            <p className="text-sm text-muted">
              Last interview: {sessions[0].score.toFixed(1)}/5 average on {sessions[0].answered}{" "}
              {sessions[0].answered === 1 ? "question" : "questions"} ·{" "}
              <a href="#history" className="font-medium text-accent hover:underline">See history</a>
            </p>
          )}
        </div>
      ) : session.finished ? (
        // ─── Summary ─────────────────────────────────────────────────────────────
        <SessionResult session={session} onNew={() => setSession(null)} />
      ) : !current ? (
        <div className="flex items-center gap-3 py-6 text-sm text-muted">
          {busy === "question" ? (
            <>
              <Spinner size="sm" /> Getting your first question…
            </>
          ) : (
            <>
              <Button size="sm" onPress={() => fetchQuestion(session)}>Get the first question</Button>
              <Button size="sm" variant="ghost" onPress={() => setSession(null)}>Cancel</Button>
            </>
          )}
        </div>
      ) : (
        // ─── Question ────────────────────────────────────────────────────────────
        <>
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
            <span className="rounded-full bg-accent-soft px-2.5 py-1 font-medium text-accent-soft-foreground">{TOPICS[current.topic].name}</span>
            {current.demo && <span>Question from our built-in bank</span>}
          </div>
          <blockquote className="rounded-2xl bg-background p-[18px] text-[17px] font-medium leading-normal">
            &ldquo;{current.question}&rdquo;
          </blockquote>
          {current.repeated && (
            <p className="text-sm text-muted">You&apos;ve practised every question in this topic, so this one is a repeat. Great work!</p>
          )}

          {!fb ? (
            <form onSubmit={check} className="flex flex-col gap-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label htmlFor="answer" className="text-[13px] font-semibold">
                  Your answer{spoken ? " · transcribed" : ""}
                </label>
                {dictation.supported && (
                  <button
                    type="button"
                    aria-pressed={dictation.listening}
                    onClick={() => (dictation.listening ? dictation.stop() : dictation.start())}
                    className={`inline-flex h-11 items-center gap-2 rounded-full px-4 text-sm font-medium transition ${
                      dictation.listening ? "bg-danger-soft text-danger-soft-foreground" : "bg-default hover:bg-default/70"
                    }`}
                  >
                    {dictation.listening ? <Square className="size-4" aria-hidden /> : <Mic className="size-4" aria-hidden />}
                    {dictation.listening ? "Stop listening" : "Speak your answer"}
                  </button>
                )}
              </div>
              <textarea
                ref={answerRef}
                id="answer"
                value={answer}
                onChange={(e) => setAnswer(e.target.value)}
                rows={6}
                maxLength={6000}
                placeholder="Answer as if you were talking to the interviewer: the main idea first, then the steps, then how you'd check it worked."
                className={`${fieldClass} resize-y`}
              />
              {dictation.listening && (
                <p className="text-sm text-muted" aria-live="polite">
                  Listening… {dictation.interim && <em>{dictation.interim}</em>}
                </p>
              )}
              {dictation.error && <p role="alert" className="text-sm text-danger">{dictation.error}</p>}
              {hints > 0 && (
                <div className="flex flex-col gap-1.5 rounded-2xl bg-warning-soft px-4 py-3 text-sm text-warning-soft-foreground">
                  <span className="font-medium">Hints: a strong answer mentions…</span>
                  <ul className="list-disc pl-5">
                    {current.keyPoints.slice(0, hints).map((k) => (
                      <li key={k}>{k}</li>
                    ))}
                  </ul>
                </div>
              )}
              <div className="flex flex-wrap items-center gap-2">
                <Button type="submit" isDisabled={busy !== null}>
                  {busy === "feedback" ? <Spinner size="sm" color="current" /> : <CircleCheck className="size-4" aria-hidden />}
                  Check my answer
                </Button>
                <Button variant="secondary" onPress={() => setHints((h) => Math.min(maxHints, h + 1))} isDisabled={hints >= maxHints}>
                  <Lightbulb className="size-4" aria-hidden />
                  {hints === 0 ? "Get a hint" : hints >= maxHints ? "No more hints" : "Another hint"}
                </Button>
                <Button
                  variant="ghost"
                  onPress={() =>
                    tutor.open({
                      question: "Can you help me understand this interview question? Give me the key idea, not the full answer.",
                      context: `Mock interview question (${PLATFORMS[session.platform].name}, ${TOPICS[current.topic].name}): ${current.question}`,
                    })
                  }
                >
                  <Bot className="size-4" aria-hidden />
                  Ask the tutor
                </Button>
                <button type="button" onClick={endEarly} className="ml-auto h-11 rounded-full px-3 text-sm text-muted hover:bg-default/60">
                  End interview
                </button>
              </div>
            </form>
          ) : (
            <div aria-live="polite" className="flex flex-col gap-3.5">
              <div className="flex flex-col gap-1.5">
                <span className="text-[13px] font-semibold">Your answer{current.spoken ? " · transcribed" : ""}</span>
                <p className="whitespace-pre-line text-sm leading-relaxed text-muted">{current.answer}</p>
              </div>
              <RubricBars rubric={fb.rubric} />
              <div className="flex items-start gap-2.5 rounded-2xl bg-accent-soft p-3.5 text-sm leading-relaxed text-accent-soft-foreground">
                <Lightbulb className="size-5 shrink-0" aria-hidden />
                <span>{fb.tip}</span>
              </div>
              {showModel && fb.modelAnswer && (
                <div className="flex flex-col gap-1.5 rounded-2xl bg-background p-4">
                  <h3 className="text-sm font-semibold">Model answer</h3>
                  <p className="whitespace-pre-line text-[15px] leading-relaxed">{fb.modelAnswer}</p>
                </div>
              )}
              {(fb.strengths.length > 0 || fb.improve.length > 0) && (
                <details className="group rounded-2xl bg-background px-4 py-3 text-sm">
                  <summary className="cursor-pointer font-medium">More feedback · {fb.score}/5 overall</summary>
                  <div className="mt-3 flex flex-wrap gap-4">
                    {fb.strengths.length > 0 && (
                      <ul className="flex min-w-[220px] flex-1 flex-col gap-1.5">
                        {fb.strengths.map((s) => (
                          <li key={s} className="flex gap-2">
                            <CircleCheck className="mt-0.5 size-4 shrink-0 text-success" aria-hidden />
                            <span>{s}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                    {fb.improve.length > 0 && (
                      <ul className="flex min-w-[220px] flex-1 flex-col gap-1.5">
                        {fb.improve.map((s) => (
                          <li key={s} className="flex gap-2">
                            <CircleDashed className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
                            <span>{s}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </details>
              )}
              <div className="flex flex-wrap gap-2">
                <Button onPress={next} isDisabled={busy !== null}>
                  {busy === "question" ? <Spinner size="sm" color="current" /> : <ArrowRight className="size-4" aria-hidden />}
                  {qNumber >= SESSION_LENGTH ? "See your results" : "Next question"}
                </Button>
                <Button variant="secondary" onPress={retry} isDisabled={busy !== null}>
                  <RotateCcw className="size-4" aria-hidden />
                  Retry answer
                </Button>
                <Button variant="ghost" onPress={() => hearModel(fb.modelAnswer)} aria-pressed={speaking}>
                  {speaking ? <Square className="size-4" aria-hidden /> : <Volume2 className="size-4" aria-hidden />}
                  {speaking ? "Stop" : "Hear a model answer"}
                </Button>
                {qNumber < SESSION_LENGTH && (
                  <button type="button" onClick={endEarly} className="ml-auto h-11 rounded-full px-3 text-sm text-muted hover:bg-default/60">
                    End interview
                  </button>
                )}
              </div>
              {fb.demo && <span className="text-xs text-muted">Scored by rules (key points, technical words, structure, numbers) · {demoNote}</span>}
            </div>
          )}
        </>
      )}

      {error && <ErrorNote>{error}</ErrorNote>}
    </section>
  );
}

function SessionResult({ session, onNew }: { session: Session; onNew: () => void }) {
  const answered = session.questions.filter((q) => q.feedback);
  const rubric = averageRubric(answered.map((q) => q.feedback!.rubric));
  const avg = answered.length ? answered.reduce((t, q) => t + q.feedback!.score, 0) / answered.length : 0;
  const totalSec = answered.reduce((t, q) => t + (q.seconds ?? 0), 0);
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span className="text-2xl font-bold">{avg.toFixed(1)}/5</span>
        <span className="text-sm text-muted">
          average on {answered.length} {answered.length === 1 ? "question" : "questions"} · {clock(totalSec)} in total ·{" "}
          {topicName(session.topic)}
        </span>
      </div>
      <RubricBars rubric={rubric} label="Average " />
      <div className="flex items-start gap-2.5 rounded-2xl bg-accent-soft p-3.5 text-sm leading-relaxed text-accent-soft-foreground">
        <Lightbulb className="size-5 shrink-0" aria-hidden />
        <span>{rubricTip(rubric, [], session.topic === "mixed" ? undefined : session.topic)}</span>
      </div>
      <ol className="flex flex-col divide-y divide-separator">
        {answered.map((q, i) => (
          <li key={q.id} className="flex flex-wrap items-start gap-3 py-2.5">
            <span className="w-5 text-sm font-bold text-muted">{i + 1}</span>
            <span className="min-w-[200px] flex-1 text-sm">{q.question}</span>
            <span className="text-sm font-semibold">{q.feedback!.score}/5</span>
            <span className="w-12 text-right text-sm tabular-nums text-muted">{clock(q.seconds ?? 0)}</span>
          </li>
        ))}
      </ol>
      <div className="flex flex-wrap gap-2">
        <Button onPress={onNew}>
          <Play className="size-4" aria-hidden />
          Start a new interview
        </Button>
        <a href="#history" className="inline-flex h-10 items-center rounded-full px-4 text-sm font-medium hover:bg-default/60">
          See all your history
        </a>
      </div>
    </div>
  );
}
