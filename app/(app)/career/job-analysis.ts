"use client";

// Reads a pasted job description once (AI or keyword rules on the server) and keeps the list of
// skills it asks for. The match itself is worked out in the browser from the learner's current
// progress, so it rises as soon as they finish a lesson — no need to ask again.

import { matchSkills, type LearnerEvidence, type MatchResult } from "@/lib/job-match";

export type JobRequirements = {
  /** Skill ids from lib/job-match JOB_SKILLS. */
  required: string[];
  /** Other skills the AI found that AppMind can't verify. */
  other: string[];
  /** The description these were read from (to know when to read it again). */
  source: string;
  at: string;
  demo: boolean;
};

export async function readRequirements(
  description: string,
  evidence: LearnerEvidence,
  style: { explain: string; language: string },
): Promise<{ ok: true; value: JobRequirements } | { ok: false; error: string }> {
  try {
    const res = await fetch("/api/interview", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: "match", description, ...evidence, ...style }),
    });
    const data = await res.json();
    if (!res.ok) return { ok: false, error: data.error ?? "Couldn't read the job description. Please try again." };
    return {
      ok: true,
      value: {
        required: Array.isArray(data.required) ? data.required : [],
        other: Array.isArray(data.other) ? data.other : [],
        source: description,
        at: new Date().toISOString(),
        demo: Boolean(data.demo),
      },
    };
  } catch {
    return { ok: false, error: "Couldn't reach the server. Check your connection." };
  }
}

export function jobMatch(req: JobRequirements | undefined, evidence: LearnerEvidence): MatchResult | null {
  if (!req) return null;
  return matchSkills(req.required, evidence, req.other);
}
