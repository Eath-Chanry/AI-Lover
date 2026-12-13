"use client";

import { useEffect, useRef, useState } from "react";
import { Button, Spinner } from "@heroui/react";
import { Briefcase, CalendarClock, ExternalLink, MapPin, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { EmptyState, fieldClass, Panel } from "@/components/ui";
import { PLATFORMS, type Platform } from "@/lib/profile";
import { useSettings } from "@/lib/settings";
import { newId, useStored } from "@/lib/use-stored";
import { ErrorNote, formatDate } from "./bits";
import { jobMatch, readRequirements, type JobRequirements } from "./job-analysis";
import { useLearner } from "./learner";

export const STATUSES = {
  saved: { name: "Saved", dot: "bg-muted" },
  applied: { name: "Applied", dot: "bg-accent" },
  interview: { name: "Interview", dot: "bg-warning" },
  offer: { name: "Offer", dot: "bg-success" },
  rejected: { name: "Rejected", dot: "bg-danger" },
} as const;
export type JobStatus = keyof typeof STATUSES;

export const MODES = { onsite: "On-site", hybrid: "Hybrid", remote: "Remote" } as const;
type WorkMode = keyof typeof MODES;

export type Job = {
  id: string;
  company: string;
  role: string;
  link: string;
  location: string;
  workMode: WorkMode;
  status: JobStatus;
  nextStep: string;
  /** yyyy-mm-dd or "" */
  nextDate: string;
  notes: string;
  /** The job post text the learner pasted, used for the skill match. */
  description?: string;
  /** Skills the description asks for (read once per description). */
  requirements?: JobRequirements;
  createdAt: string;
  updatedAt: string;
};

export const JOBS_KEY = "appmind.jobs";

type Draft = Omit<Job, "id" | "createdAt" | "updatedAt" | "requirements"> & { description: string };
const EMPTY: Draft = {
  description: "",
  company: "",
  role: "",
  link: "",
  location: "",
  workMode: "onsite",
  status: "saved",
  nextStep: "",
  nextDate: "",
  notes: "",
};

const SEARCH_ROLE: Record<Platform, { query: string; wellfound: string }> = {
  ios: { query: "iOS developer", wellfound: "ios-developer" },
  android: { query: "Android developer", wellfound: "android-developer" },
  flutter: { query: "Flutter developer", wellfound: "flutter-developer" },
  rn: { query: "React Native developer", wellfound: "react-native" },
};

function validLink(v: string) {
  if (!v) return true;
  try {
    const u = new URL(v);
    return u.protocol === "http:" || u.protocol === "https:";
  } catch {
    return false;
  }
}

function today() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function FindJobs({ platform }: { platform: Platform | null }) {
  const [where, setWhere] = useState("");
  if (!platform) {
    return (
      <Panel title="Find jobs">
        <p className="text-sm text-muted">Pick your platform at the top to get job search links.</p>
      </Panel>
    );
  }
  const { query, wellfound } = SEARCH_ROLE[platform];
  const q = encodeURIComponent(query);
  const l = encodeURIComponent(where.trim());
  const links = [
    { name: "LinkedIn Jobs", href: `https://www.linkedin.com/jobs/search/?keywords=${q}${l ? `&location=${l}` : ""}` },
    { name: "Indeed", href: `https://www.indeed.com/jobs?q=${q}${l ? `&l=${l}` : ""}` },
    { name: "Wellfound (startups)", href: `https://wellfound.com/role/${wellfound}` },
  ];
  return (
    <Panel title="Find jobs">
      <p className="text-sm text-muted">
        Search real listings on job sites for <strong>{query}</strong>. When you find one you like, add it to your board below.
      </p>
      <div className="flex flex-wrap items-end gap-3">
        <div className="flex min-w-[200px] flex-1 flex-col gap-1.5">
          <label htmlFor="job-where" className="text-sm font-medium">City or country (optional)</label>
          <input
            id="job-where"
            value={where}
            onChange={(e) => setWhere(e.target.value.slice(0, 60))}
            placeholder="e.g. Berlin, Remote, Singapore"
            className={fieldClass}
          />
        </div>
        <div className="flex flex-wrap gap-2">
          {links.map((link) => (
            <a
              key={link.name}
              href={link.href}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-11 items-center gap-2 rounded-full border border-separator px-4 text-sm font-medium hover:bg-default/60"
            >
              <Search className="size-4" aria-hidden />
              {link.name}
              <ExternalLink className="size-3.5 text-muted" aria-hidden />
              <span className="sr-only">(opens in a new tab)</span>
            </a>
          ))}
        </div>
      </div>
      <p className="text-xs text-muted">Wellfound shows its own role page and ignores the location here.</p>
    </Panel>
  );
}

function JobForm({
  initial,
  onSave,
  onCancel,
  editing,
}: {
  initial: Draft;
  onSave: (d: Draft) => void;
  onCancel: () => void;
  editing: boolean;
}) {
  const [d, setD] = useState<Draft>(initial);
  const [error, setError] = useState("");
  const first = useRef<HTMLInputElement>(null);
  useEffect(() => first.current?.focus(), []);
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((x) => ({ ...x, [k]: v }));

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const clean: Draft = {
      ...d,
      company: d.company.trim(),
      role: d.role.trim(),
      link: d.link.trim(),
      location: d.location.trim(),
      nextStep: d.nextStep.trim(),
      notes: d.notes.trim(),
      description: d.description.trim(),
    };
    if (!clean.company || !clean.role) return setError("Please add the company and the role.");
    if (!validLink(clean.link)) return setError("The link must start with http:// or https://");
    if (clean.description && clean.description.length < 30)
      return setError("The job description is very short. Paste the full post (skills and requirements), or leave it empty.");
    setError("");
    onSave(clean);
  }

  return (
    <Panel title={editing ? "Edit application" : "Add an application"}>
      <form onSubmit={submit} className="flex flex-col gap-3" noValidate>
        <div className="flex flex-wrap gap-3">
          <div className="flex min-w-[200px] flex-1 flex-col gap-1.5">
            <label htmlFor="job-company" className="text-sm font-medium">Company *</label>
            <input ref={first} id="job-company" required value={d.company} maxLength={80} onChange={(e) => set("company", e.target.value)} className={fieldClass} />
          </div>
          <div className="flex min-w-[200px] flex-1 flex-col gap-1.5">
            <label htmlFor="job-role" className="text-sm font-medium">Role *</label>
            <input id="job-role" required value={d.role} maxLength={80} onChange={(e) => set("role", e.target.value)} placeholder="e.g. Junior Flutter Developer" className={fieldClass} />
          </div>
        </div>
        <div className="flex flex-wrap gap-3">
          <div className="flex min-w-[240px] flex-[2_1_300px] flex-col gap-1.5">
            <label htmlFor="job-link" className="text-sm font-medium">Link to the job post</label>
            <input id="job-link" type="url" inputMode="url" value={d.link} maxLength={500} onChange={(e) => set("link", e.target.value)} placeholder="https://…" className={fieldClass} />
          </div>
          <div className="flex min-w-[160px] flex-1 flex-col gap-1.5">
            <label htmlFor="job-location" className="text-sm font-medium">Location</label>
            <input id="job-location" value={d.location} maxLength={80} onChange={(e) => set("location", e.target.value)} className={fieldClass} />
          </div>
          <div className="flex min-w-[140px] flex-1 flex-col gap-1.5">
            <label htmlFor="job-mode" className="text-sm font-medium">Work type</label>
            <select id="job-mode" value={d.workMode} onChange={(e) => set("workMode", e.target.value as WorkMode)} className={fieldClass}>
              {(Object.keys(MODES) as WorkMode[]).map((m) => (
                <option key={m} value={m}>{MODES[m]}</option>
              ))}
            </select>
          </div>
        </div>
        <div className="flex flex-wrap gap-3">
          <div className="flex min-w-[140px] flex-1 flex-col gap-1.5">
            <label htmlFor="job-status" className="text-sm font-medium">Status</label>
            <select id="job-status" value={d.status} onChange={(e) => set("status", e.target.value as JobStatus)} className={fieldClass}>
              {(Object.keys(STATUSES) as JobStatus[]).map((s) => (
                <option key={s} value={s}>{STATUSES[s].name}</option>
              ))}
            </select>
          </div>
          <div className="flex min-w-[220px] flex-[2_1_260px] flex-col gap-1.5">
            <label htmlFor="job-next" className="text-sm font-medium">Next step</label>
            <input id="job-next" value={d.nextStep} maxLength={120} onChange={(e) => set("nextStep", e.target.value)} placeholder="e.g. Send follow-up email" className={fieldClass} />
          </div>
          <div className="flex min-w-[160px] flex-1 flex-col gap-1.5">
            <label htmlFor="job-date" className="text-sm font-medium">Next step date</label>
            <input id="job-date" type="date" value={d.nextDate} onChange={(e) => set("nextDate", e.target.value)} className={fieldClass} />
          </div>
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="job-description" className="text-sm font-medium">Job description</label>
          <span id="job-description-help" className="text-xs text-muted">
            Paste the requirements from the job post to see how well your verified skills match. Optional.
          </span>
          <textarea id="job-description" aria-describedby="job-description-help" rows={5} value={d.description} maxLength={8000} onChange={(e) => set("description", e.target.value)} placeholder="e.g. You know Dart and Flutter, state management (Riverpod or BLoC), REST APIs and Firebase…" className={`${fieldClass} resize-y`} />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="job-notes" className="text-sm font-medium">Notes</label>
          <textarea id="job-notes" rows={3} value={d.notes} maxLength={1000} onChange={(e) => set("notes", e.target.value)} placeholder="Contact person, salary range, what they asked…" className={`${fieldClass} resize-y`} />
        </div>
        {error && <ErrorNote>{error}</ErrorNote>}
        <div className="flex flex-wrap gap-2">
          <Button type="submit">{editing ? "Save changes" : "Add to board"}</Button>
          <Button variant="secondary" onPress={onCancel}>Cancel</Button>
        </div>
      </form>
    </Panel>
  );
}

/** Reads the skills a job asks for, when its description is new or changed. */
export function useJobAnalysis(platform: Platform | null) {
  const [, setJobs] = useStored<Job[]>(JOBS_KEY, []);
  const [settings] = useSettings();
  const { evidence } = useLearner(platform);
  const [busy, setBusy] = useState<Set<string>>(new Set());
  const [errors, setErrors] = useState<Record<string, string>>({});

  async function analyze(id: string, description: string) {
    if (!description || busy.has(id)) return;
    setBusy((b) => new Set(b).add(id));
    setErrors((e) => ({ ...e, [id]: "" }));
    const r = await readRequirements(description, evidence, { explain: settings.explain, language: settings.language });
    setBusy((b) => {
      const n = new Set(b);
      n.delete(id);
      return n;
    });
    if (!r.ok) return setErrors((e) => ({ ...e, [id]: r.error }));
    setJobs((list) => list.map((j) => (j.id === id && (j.description ?? "") === description ? { ...j, requirements: r.value } : j)));
  }

  return { analyze, busy, errors, evidence };
}

export function JobTracker({
  platform,
  editRequest,
}: {
  platform: Platform | null;
  /** Ask the tracker to open the edit form for a job (from Job matches). */
  editRequest?: { id: string | null; n: number } | null;
}) {
  const [jobs, setJobs, loaded] = useStored<Job[]>(JOBS_KEY, []);
  const [form, setForm] = useState<{ id: string | null } | null>(null);
  const { analyze, busy, errors, evidence } = useJobAnalysis(platform);
  const now = today();

  useEffect(() => {
    if (editRequest) setForm({ id: editRequest.id });
  }, [editRequest]);

  function save(d: Draft) {
    const stamp = new Date().toISOString();
    let id = form?.id ?? null;
    if (id) {
      const target = id;
      setJobs((list) =>
        list.map((j) =>
          j.id === target
            ? { ...j, ...d, requirements: j.requirements?.source === d.description ? j.requirements : undefined, updatedAt: stamp }
            : j,
        ),
      );
    } else {
      id = newId();
      const created = id;
      setJobs((list) => [{ ...d, id: created, createdAt: stamp, updatedAt: stamp }, ...list]);
    }
    const before = jobs.find((j) => j.id === id);
    if (d.description && before?.requirements?.source !== d.description) analyze(id, d.description);
    setForm(null);
  }

  function move(id: string, status: JobStatus) {
    setJobs((list) => list.map((j) => (j.id === id ? { ...j, status, updatedAt: new Date().toISOString() } : j)));
  }

  function remove(j: Job) {
    if (window.confirm(`Delete ${j.role} at ${j.company}? This can't be undone.`)) {
      setJobs((list) => list.filter((x) => x.id !== j.id));
      if (form?.id === j.id) setForm(null);
    }
  }

  const editingJob = form?.id ? jobs.find((j) => j.id === form.id) : undefined;
  const counts = (Object.keys(STATUSES) as JobStatus[]).map((s) => ({ s, n: jobs.filter((j) => j.status === s).length }));

  return (
    <>
      <FindJobs platform={platform} />

      <div className="flex flex-wrap items-center gap-3">
        <h2 className="mr-auto text-lg font-semibold">
          Your applications {loaded && jobs.length > 0 && <span className="text-muted">({jobs.length})</span>}
        </h2>
        {!form && (
          <Button onPress={() => setForm({ id: null })}>
            <Plus className="size-4" aria-hidden />
            Add a job
          </Button>
        )}
      </div>

      {form && (
        <JobForm
          key={form.id ?? "new"}
          editing={Boolean(form.id)}
          initial={editingJob ? { ...EMPTY, ...editingJob } : EMPTY}
          onSave={save}
          onCancel={() => setForm(null)}
        />
      )}

      {!loaded ? (
        <Spinner />
      ) : jobs.length === 0 ? (
        !form && (
          <EmptyState
            icon={Briefcase}
            title="No applications yet"
            body="Save jobs you like, then move them from Saved to Applied, Interview and Offer. Everything stays in this browser."
            action={<Button onPress={() => setForm({ id: null })}>Add your first job</Button>}
          />
        )
      ) : (
        <>
          <ul aria-label="Applications per status" className="flex flex-wrap gap-2">
            {counts.map(({ s, n }) => (
              <li key={s} className="flex items-center gap-2 rounded-full bg-surface px-3.5 py-1.5 text-sm shadow-sm">
                <span className={`size-2.5 rounded-full ${STATUSES[s].dot}`} aria-hidden />
                {STATUSES[s].name} <strong>{n}</strong>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap gap-4">
            {(Object.keys(STATUSES) as JobStatus[]).map((s) => {
              const col = jobs.filter((j) => j.status === s);
              return (
                <section
                  key={s}
                  aria-label={`${STATUSES[s].name} (${col.length})`}
                  className="flex min-w-[230px] flex-[1_1_230px] flex-col gap-3 rounded-3xl bg-default/40 p-3"
                >
                  <h3 className="flex items-center gap-2 px-1 text-sm font-semibold">
                    <span className={`size-2.5 rounded-full ${STATUSES[s].dot}`} aria-hidden />
                    {STATUSES[s].name}
                    <span className="ml-auto text-muted">{col.length}</span>
                  </h3>
                  {col.length === 0 && <p className="px-1 pb-2 text-xs text-muted">Nothing here yet</p>}
                  {col.map((j) => {
                    const overdue = j.nextDate && j.nextDate < now && s !== "rejected" && s !== "offer";
                    return (
                      <article key={j.id} className="flex flex-col gap-2 rounded-2xl bg-surface p-3.5 shadow-sm">
                        <div>
                          <h4 className="font-semibold leading-snug">{j.role}</h4>
                          <p className="text-sm text-muted">{j.company}</p>
                        </div>
                        {(j.location || j.workMode) && (
                          <p className="flex items-center gap-1.5 text-xs text-muted">
                            <MapPin className="size-3.5" aria-hidden />
                            {[j.location, MODES[j.workMode]].filter(Boolean).join(" · ")}
                          </p>
                        )}
                        {(j.nextStep || j.nextDate) && (
                          <p className={`flex items-start gap-1.5 text-xs ${overdue ? "text-danger" : ""}`}>
                            <CalendarClock className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                            <span>
                              {j.nextStep || "Next step"}
                              {j.nextDate && ` · ${formatDate(`${j.nextDate}T12:00:00`)}`}
                              {overdue && " (overdue)"}
                            </span>
                          </p>
                        )}
                        {j.notes && <p className="line-clamp-3 whitespace-pre-line text-xs text-muted">{j.notes}</p>}
                        {(() => {
                          const m = jobMatch(j.requirements, evidence);
                          if (busy.has(j.id)) return <p className="text-xs text-muted">Reading the job description…</p>;
                          if (errors[j.id]) return <p role="alert" className="text-xs text-danger">{errors[j.id]}</p>;
                          if (!m) return j.description ? null : <p className="text-xs text-muted">Add the job description to see your match.</p>;
                          return (
                            <p className="text-xs font-semibold">
                              {m.percent === null ? "No mobile skills found in the description" : `${m.percent}% match`}
                            </p>
                          );
                        })()}
                        {j.link && validLink(j.link) && (
                          <a href={j.link} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs font-semibold text-accent hover:underline">
                            Open job post <ExternalLink className="size-3" aria-hidden />
                            <span className="sr-only">(opens in a new tab)</span>
                          </a>
                        )}
                        <div className="flex items-center gap-1.5 pt-1">
                          <label htmlFor={`move-${j.id}`} className="sr-only">Move {j.role} at {j.company} to</label>
                          <select
                            id={`move-${j.id}`}
                            value={j.status}
                            onChange={(e) => move(j.id, e.target.value as JobStatus)}
                            className="h-9 min-w-0 flex-1 rounded-full border border-separator bg-background px-2.5 text-xs"
                          >
                            {(Object.keys(STATUSES) as JobStatus[]).map((o) => (
                              <option key={o} value={o}>{o === s ? `${STATUSES[o].name} (now)` : `Move to ${STATUSES[o].name}`}</option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={() => setForm({ id: j.id })}
                            aria-label={`Edit ${j.role} at ${j.company}`}
                            className="grid size-9 place-items-center rounded-full hover:bg-default/60"
                          >
                            <Pencil className="size-4" aria-hidden />
                          </button>
                          <button
                            type="button"
                            onClick={() => remove(j)}
                            aria-label={`Delete ${j.role} at ${j.company}`}
                            className="grid size-9 place-items-center rounded-full text-muted hover:bg-danger-soft hover:text-danger"
                          >
                            <Trash2 className="size-4" aria-hidden />
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </section>
              );
            })}
          </div>
        </>
      )}
    </>
  );
}
