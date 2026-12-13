"use client";

// Career hub (design board 9): AI mock interview, profile, job matches,
// and below them the interview history, job tracker and portfolio tools.

import { useEffect, useRef, useState } from "react";
import { Button, Spinner } from "@heroui/react";
import { Briefcase, FileUser, History } from "lucide-react";
import { Page, PageHeader } from "@/components/ui";
import { useProfile } from "@/lib/use-profile";
import type { Platform } from "@/lib/profile";
import { InterviewHistory } from "./interview-history";
import { JobMatches } from "./job-matches";
import { JobTracker } from "./job-tracker";
import { MockInterview } from "./mock-interview";
import { Portfolio } from "./portfolio";
import { ProfileCard } from "./profile-card";

const TABS = [
  { id: "history", label: "Interview history", icon: History },
  { id: "jobs", label: "Job tracker", icon: Briefcase },
  { id: "portfolio", label: "Portfolio & CV", icon: FileUser },
] as const;
type TabId = (typeof TABS)[number]["id"];

function isTab(v: string): v is TabId {
  return TABS.some((t) => t.id === v);
}

export function CareerView() {
  const [profile, , loaded] = useProfile();
  const [platform, setPlatform] = useState<Platform | null>(null);
  const [tab, setTab] = useState<TabId>("history");
  const [editingProfile, setEditingProfile] = useState(false);
  const [editRequest, setEditRequest] = useState<{ id: string | null; n: number } | null>(null);
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const tabsRef = useRef<HTMLDivElement>(null);

  // Start with the learner's platform from their plan, if they have one.
  useEffect(() => {
    if (loaded && profile && !platform) setPlatform(profile.platform);
  }, [loaded, profile, platform]);

  // Remember the open tab in the URL hash (#jobs) so links and reloads land on it.
  useEffect(() => {
    const fromHash = (scroll: boolean) => {
      const h = window.location.hash.slice(1);
      if (isTab(h)) {
        setTab(h);
        if (scroll) setTimeout(() => tabsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 30);
      }
    };
    fromHash(false);
    const onHash = () => fromHash(true);
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  function choose(id: TabId, focus = false) {
    setTab(id);
    history.replaceState(null, "", `#${id}`);
    if (focus) tabRefs.current[id]?.focus();
  }

  function onKey(e: React.KeyboardEvent) {
    const i = TABS.findIndex((t) => t.id === tab);
    if (e.key === "ArrowRight") choose(TABS[(i + 1) % TABS.length].id, true);
    else if (e.key === "ArrowLeft") choose(TABS[(i - 1 + TABS.length) % TABS.length].id, true);
    else return;
    e.preventDefault();
  }

  function editJob(id: string | null) {
    choose("jobs");
    setEditRequest((r) => ({ id, n: (r?.n ?? 0) + 1 }));
    setTimeout(() => tabsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
  }

  function editPortfolio() {
    setEditingProfile(true);
    setTimeout(() => document.getElementById("profile")?.scrollIntoView({ behavior: "smooth", block: "start" }), 30);
  }

  if (!loaded) {
    return (
      <main className="flex flex-1 items-center justify-center">
        <Spinner />
      </main>
    );
  }

  return (
    <Page>
      <PageHeader
        title="Career hub"
        subtitle="Practise, prove your skills and find mobile + AI roles"
        actions={
          <Button variant="secondary" onPress={editPortfolio}>
            Edit portfolio
          </Button>
        }
      />

      <div className="flex flex-wrap items-start gap-5">
        <MockInterview platform={platform} onPlatform={setPlatform} className="min-w-0 flex-[2_1_520px]" />
        <aside className="flex min-w-0 flex-[1_1_300px] flex-col gap-5">
          <ProfileCard platform={platform} editing={editingProfile} onEditing={setEditingProfile} />
          <JobMatches platform={platform} onEdit={editJob} />
        </aside>
      </div>

      <div ref={tabsRef} className="flex scroll-mt-6 flex-col gap-5">
        <div
          role="tablist"
          aria-label="More career tools"
          onKeyDown={onKey}
          className="flex flex-wrap gap-2 rounded-3xl bg-surface p-1.5 shadow-[var(--shadow-xs)] sm:w-fit"
        >
          {TABS.map(({ id, label, icon: Icon }) => {
            const active = tab === id;
            return (
              <button
                key={id}
                ref={(el) => {
                  tabRefs.current[id] = el;
                }}
                id={`tab-${id}`}
                role="tab"
                type="button"
                aria-selected={active}
                aria-controls={`panel-${id}`}
                tabIndex={active ? 0 : -1}
                onClick={() => choose(id)}
                className={`flex h-11 flex-1 items-center justify-center gap-2 rounded-full px-4 text-sm font-medium transition sm:flex-none ${
                  active ? "bg-accent text-accent-foreground" : "hover:bg-default/60"
                }`}
              >
                <Icon className="size-4" aria-hidden />
                {label}
              </button>
            );
          })}
        </div>

        <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`} className="flex flex-col gap-5">
          {tab === "history" && <InterviewHistory />}
          {tab === "jobs" && <JobTracker platform={platform} editRequest={editRequest} />}
          {tab === "portfolio" && <Portfolio platform={platform} />}
        </div>
      </div>
    </Page>
  );
}
