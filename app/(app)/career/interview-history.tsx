"use client";

import { useMemo, useState } from "react";
import { ProgressBar, Spinner } from "@heroui/react";
import { MessageSquareText, Trash2 } from "lucide-react";
import { EmptyState, Panel } from "@/components/ui";
import { TOPICS, type Topic } from "@/lib/interview-bank";
import { LEVELS } from "@/lib/interview-bank";
import { PLATFORMS } from "@/lib/profile";
import { useStored } from "@/lib/use-stored";
import { formatDate } from "./bits";
import {
  averageRubric,
  clock,
  INTERVIEWS_KEY,
  RubricBars,
  SESSIONS_KEY,
  topicName,
  type InterviewEntry,
  type SessionSummary,
} from "./mock-interview";

export function InterviewHistory() {
  const [history, setHistory, loaded] = useStored<InterviewEntry[]>(INTERVIEWS_KEY, []);
  const [sessions, setSessions] = useStored<SessionSummary[]>(SESSIONS_KEY, []);
  const [showAll, setShowAll] = useState(false);

  const averages = useMemo(() => {
    const by = new Map<Topic, { sum: number; n: number }>();
    for (const e of history) {
      const a = by.get(e.topic) ?? { sum: 0, n: 0 };
      a.sum += e.score;
      a.n += 1;
      by.set(e.topic, a);
    }
    return (Object.keys(TOPICS) as Topic[])
      .filter((t) => by.has(t))
      .map((t) => ({ topic: t, avg: by.get(t)!.sum / by.get(t)!.n, n: by.get(t)!.n }));
  }, [history]);

  const rubrics = useMemo(() => history.flatMap((h) => (h.rubric ? [h.rubric] : [])), [history]);

  function removeEntry(id: string) {
    if (window.confirm("Delete this answer from your history?")) setHistory((h) => h.filter((x) => x.id !== id));
  }

  function clearHistory() {
    if (window.confirm("Delete your whole interview history (answers and past interviews)? This can't be undone.")) {
      setHistory([]);
      setSessions([]);
    }
  }

  if (!loaded) return <Spinner />;
  if (history.length === 0) {
    return (
      <EmptyState
        icon={MessageSquareText}
        title="No answers yet"
        body="Start a mock interview above. Your answers, scores and averages are saved in this browser."
      />
    );
  }

  const shown = showAll ? history : history.slice(0, 8);

  return (
    <div className="flex flex-wrap items-start gap-5">
      <div className="flex min-w-[280px] flex-[1_1_300px] flex-col gap-5">
        {rubrics.length > 0 && (
          <Panel title="Your rubric averages">
            <p className="text-sm text-muted">From {rubrics.length} scored {rubrics.length === 1 ? "answer" : "answers"}.</p>
            <RubricBars rubric={averageRubric(rubrics)} label="Average " />
          </Panel>
        )}
        <Panel title="Average score by topic">
          {averages.map(({ topic: t, avg, n }) => (
            <ProgressBar key={t} value={(avg / 5) * 100} aria-label={`${TOPICS[t].name} average`} size="sm">
              <div className="flex w-full justify-between gap-2 text-sm">
                <span className="font-medium">{TOPICS[t].name}</span>
                <span className="text-muted">
                  {avg.toFixed(1)}/5 · {n} {n === 1 ? "answer" : "answers"}
                </span>
              </div>
              <ProgressBar.Track>
                <ProgressBar.Fill />
              </ProgressBar.Track>
            </ProgressBar>
          ))}
        </Panel>
        {sessions.length > 0 && (
          <Panel title="Past interviews">
            <ul className="flex flex-col divide-y divide-separator">
              {sessions.slice(0, 10).map((s) => (
                <li key={s.id} className="flex flex-wrap items-center gap-x-3 gap-y-0.5 py-2.5 text-sm">
                  <span className="flex-1 font-medium">
                    {LEVELS[s.level]?.name} {PLATFORMS[s.platform]?.name} · {topicName(s.topic)}
                  </span>
                  <span className="font-semibold">{s.score.toFixed(1)}/5</span>
                  <span className="w-full text-xs text-muted">
                    {formatDate(s.date)} · {s.answered} {s.answered === 1 ? "question" : "questions"}
                  </span>
                </li>
              ))}
            </ul>
          </Panel>
        )}
      </div>

      <Panel
        title="Your answers"
        className="min-w-[300px] flex-[2_1_460px]"
        action={
          <button type="button" onClick={clearHistory} className="h-9 rounded-full px-3 text-sm text-danger hover:bg-danger-soft">
            Clear all
          </button>
        }
      >
        <ul className="flex flex-col divide-y divide-separator">
          {shown.map((e) => (
            <li key={e.id} className="flex flex-wrap items-start gap-3 py-3">
              <div className="min-w-[200px] flex-1">
                <p className="text-sm font-medium">{e.question}</p>
                <p className="mt-0.5 text-xs text-muted">
                  {TOPICS[e.topic]?.name ?? e.topic} · {PLATFORMS[e.platform]?.name} · {formatDate(e.date)}
                  {typeof e.seconds === "number" && ` · ${clock(e.seconds)}`}
                  {e.spoken && " · spoken"}
                </p>
              </div>
              <span className="text-sm font-semibold">{e.score}/5</span>
              <button
                type="button"
                onClick={() => removeEntry(e.id)}
                aria-label={`Delete answer to: ${e.question}`}
                className="grid size-9 place-items-center rounded-full text-muted hover:bg-danger-soft hover:text-danger"
              >
                <Trash2 className="size-4" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
        {history.length > 8 && (
          <button type="button" onClick={() => setShowAll((s) => !s)} className="self-start text-sm font-semibold text-accent">
            {showAll ? "Show less" : `Show all ${history.length}`}
          </button>
        )}
      </Panel>
    </div>
  );
}
