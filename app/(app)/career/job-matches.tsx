"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Chip, Spinner } from "@heroui/react";
import { ArrowRight, Briefcase, ChevronDown, CircleCheck, CircleDashed } from "lucide-react";
import { demoNote } from "@/components/ui";
import { getLesson, lessonNumber } from "@/lib/curriculum";
import type { MatchResult } from "@/lib/job-match";
import type { Platform } from "@/lib/profile";
import { useStored } from "@/lib/use-stored";
import { jobMatch } from "./job-analysis";
import { JOBS_KEY, MODES, useJobAnalysis, type Job } from "./job-tracker";

const CARD = "flex flex-col gap-3.5 rounded-3xl bg-surface p-5 shadow-[var(--shadow-xs)]";

function matchColor(p: number): "success" | "warning" | "danger" {
  return p >= 70 ? "success" : p >= 40 ? "warning" : "danger";
}

function where(j: Job) {
  if (j.workMode === "remote") return j.location ? `Remote · ${j.location}` : "Remote";
  return j.location || MODES[j.workMode];
}

export function JobMatches({
  platform,
  onEdit,
}: {
  platform: Platform | null;
  /** Open the tracker form for this job (null = add a new one). */
  onEdit: (id: string | null) => void;
}) {
  const [jobs, , loaded] = useStored<Job[]>(JOBS_KEY, []);
  const { analyze, busy, errors, evidence } = useJobAnalysis(platform);
  const [open, setOpen] = useState<string | null>(null);

  const rows = useMemo(() => {
    const list = jobs
      .filter((j) => j.status !== "rejected")
      .map((j) => ({ j, m: jobMatch(j.requirements, evidence) as MatchResult | null }));
    const rank = (r: (typeof list)[number]) => (r.m?.percent ?? (r.j.description ? -1 : -2));
    return list.sort((a, b) => rank(b) - rank(a));
  }, [jobs, evidence]);

  // The gap that blocks the most saved jobs, and the lesson that teaches it.
  const biggestGap = useMemo(() => {
    const count = new Map<string, { skill: string; lesson: string; n: number }>();
    for (const { m } of rows) {
      for (const g of m?.gaps ?? []) {
        if (!g.lesson) continue;
        const c = count.get(g.id) ?? { skill: g.skill, lesson: g.lesson, n: 0 };
        c.n++;
        count.set(g.id, c);
      }
    }
    return [...count.values()].sort((a, b) => b.n - a.n)[0] ?? null;
  }, [rows]);

  const anyDemo = rows.some((r) => r.j.requirements?.demo);
  const gapLesson = biggestGap ? getLesson(biggestGap.lesson) : undefined;

  return (
    <section aria-labelledby="matches-title" className={CARD}>
      <h2 id="matches-title" className="text-base font-semibold">Job matches</h2>
      {!loaded ? (
        <Spinner />
      ) : rows.length === 0 ? (
        <div className="flex flex-col gap-3">
          <p className="text-sm text-muted">
            Save jobs you find on job sites to your tracker and paste their description. We&apos;ll show how well your
            verified skills match. AppMind doesn&apos;t list jobs itself.
          </p>
          <button
            type="button"
            onClick={() => onEdit(null)}
            className="inline-flex h-10 items-center gap-2 self-start rounded-full border border-separator px-4 text-sm font-medium hover:bg-default/60"
          >
            <Briefcase className="size-4" aria-hidden />
            Add a job
          </button>
        </div>
      ) : (
        <ul className="flex flex-col gap-3">
          {rows.slice(0, 5).map(({ j, m }) => {
            const expanded = open === j.id && m;
            return (
              <li key={j.id} className="flex flex-col gap-2">
                <div className="flex items-center gap-3">
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-surface-secondary" aria-hidden>
                    <Briefcase className="size-[18px]" />
                  </span>
                  <div className="min-w-0 flex-1">
                    {m ? (
                      <button
                        type="button"
                        onClick={() => setOpen(open === j.id ? null : j.id)}
                        aria-expanded={Boolean(expanded)}
                        className="flex max-w-full items-start gap-1 text-left text-sm font-semibold hover:text-accent"
                      >
                        <span>{j.role}</span>
                        <ChevronDown className={`mt-0.5 size-3.5 shrink-0 transition ${expanded ? "rotate-180" : ""}`} aria-hidden />
                      </button>
                    ) : (
                      <div className="text-sm font-semibold">{j.role}</div>
                    )}
                    <div className="text-[13px] text-muted">
                      {j.company} · {where(j)}
                    </div>
                  </div>
                  {busy.has(j.id) ? (
                    <Spinner size="sm" />
                  ) : m ? (
                    m.percent === null ? (
                      <Chip size="sm" variant="soft">
                        <Chip.Label>No skills found</Chip.Label>
                      </Chip>
                    ) : (
                      <Chip size="sm" variant="soft" color={matchColor(m.percent)}>
                        <Chip.Label>{m.percent}% match</Chip.Label>
                      </Chip>
                    )
                  ) : j.description ? (
                    <button type="button" onClick={() => analyze(j.id, j.description!)} className="h-9 shrink-0 rounded-full border border-separator px-3 text-xs font-medium hover:bg-default/60">
                      Check match
                    </button>
                  ) : (
                    <button type="button" onClick={() => onEdit(j.id)} className="h-9 shrink-0 rounded-full border border-separator px-3 text-xs font-medium hover:bg-default/60">
                      Add description
                    </button>
                  )}
                </div>
                {errors[j.id] && <p role="alert" className="text-xs text-danger">{errors[j.id]}</p>}
                {expanded && m && (
                  <div className="ml-[52px] flex flex-col gap-1.5 rounded-2xl bg-background p-3 text-[13px]">
                    {m.have.length > 0 && (
                      <p className="flex items-start gap-1.5">
                        <CircleCheck className="mt-0.5 size-3.5 shrink-0 text-success" aria-hidden />
                        <span><strong>You have:</strong> {m.have.join(", ")}</span>
                      </p>
                    )}
                    {m.gaps.length > 0 && (
                      <div className="flex items-start gap-1.5">
                        <CircleDashed className="mt-0.5 size-3.5 shrink-0 text-warning" aria-hidden />
                        <span>
                          <strong>Gaps:</strong>{" "}
                          {m.gaps.map((g, i) => (
                            <span key={g.id}>
                              {i > 0 && ", "}
                              {g.lesson ? (
                                <Link href={`/lessons/${g.lesson}`} className="text-accent hover:underline">
                                  {g.skill} (Lesson {lessonNumber(g.lesson)})
                                </Link>
                              ) : (
                                g.skill
                              )}
                            </span>
                          ))}
                        </span>
                      </div>
                    )}
                    {m.percent === null && <p className="text-muted">We couldn&apos;t find mobile or AI skills in this description.</p>}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {rows.length > 5 && <p className="text-[13px] text-muted">Showing your top 5 of {rows.length} saved jobs.</p>}
      {biggestGap && gapLesson && (
        <Link
          href={`/lessons/${biggestGap.lesson}`}
          className="flex items-center gap-2 rounded-2xl bg-accent-soft px-3.5 py-2.5 text-sm font-medium text-accent-soft-foreground hover:opacity-90"
        >
          <span className="flex-1">
            Close a gap: {biggestGap.skill} · Lesson {lessonNumber(gapLesson.id)}
          </span>
          <ArrowRight className="size-4 shrink-0" aria-hidden />
        </Link>
      )}
      <span className="text-[13px] text-muted">Match = your verified skills vs the job&apos;s needs. Close a gap to raise it.</span>
      {anyDemo && <span className="text-xs text-muted">Skills found by keywords · {demoNote}</span>}
    </section>
  );
}
