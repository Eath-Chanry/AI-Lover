"use client";

// Everything the Career hub knows about the learner, worked out from real progress:
// skill levels, certificates, published projects, and the evidence sent for job matches.

import { useMemo } from "react";
import { certificates, skillLevels, type Certificate, type Skill } from "@/lib/achievements";
import type { LearnerEvidence } from "@/lib/job-match";
import type { Platform } from "@/lib/profile";
import { useProgress } from "@/lib/progress";
import { useProjects, type Project } from "@/lib/projects";
import { useXp } from "@/lib/xp";

/** Another page adds `published` / `publishedAt` to projects; read them if they are there. */
export type MaybePublished = Project & { published?: boolean; publishedAt?: string };

export function useLearner(platform: Platform | null) {
  const { progress, loaded: progressLoaded } = useProgress();
  const { projects, loaded: projectsLoaded } = useProjects();
  const { events, loaded: xpLoaded } = useXp();

  return useMemo(() => {
    const list = projects as MaybePublished[];
    const skills: Skill[] = platform ? skillLevels(progress, platform) : [];
    const certs: Certificate[] = platform ? certificates(progress, platform, list, events) : [];
    const published = list.filter((p) => p.published === true);
    const evidence: LearnerEvidence = {
      platform,
      skills: skills.map((s) => ({ id: s.id, value: s.value })),
      certificates: certs.filter((c) => c.earned).map((c) => c.title),
      projects: list.map((p) => ({
        platform: p.platform,
        shipped: p.status === "shipped" || p.published === true,
        hasRepo: Boolean(p.repoUrl.trim()),
        ai: Array.from(new Set(p.aiFeatures.map((f) => f.where))),
      })),
    };
    return {
      loaded: progressLoaded && projectsLoaded && xpLoaded,
      skills,
      certs,
      published,
      evidence,
    };
  }, [platform, progress, projects, events, progressLoaded, projectsLoaded, xpLoaded]);
}
