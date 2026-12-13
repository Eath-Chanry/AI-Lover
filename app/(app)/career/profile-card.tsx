"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Button, Chip, Spinner } from "@heroui/react";
import { ExternalLink, FolderCode, GraduationCap, Link2 } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { fieldClass } from "@/components/ui";
import { PLATFORMS, type Platform } from "@/lib/profile";
import { useName } from "@/lib/settings";
import { useStored } from "@/lib/use-stored";
import { useLearner } from "./learner";

/** The learner's own portfolio link (GitHub, personal site…). */
export const PORTFOLIO_LINK_KEY = "appmind.career.link";

const CARD = "flex flex-col gap-3.5 rounded-3xl bg-surface p-5 shadow-[var(--shadow-xs)]";

function validLink(v: string) {
  try {
    const u = new URL(v);
    return (u.protocol === "http:" || u.protocol === "https:") && u.hostname.includes(".");
  } catch {
    return false;
  }
}

function shortLink(v: string) {
  return v.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");
}

function monthYear(iso?: string) {
  if (!iso) return "";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString("en-US", { month: "short", year: "numeric" });
}

export function ProfileCard({
  platform,
  editing,
  onEditing,
}: {
  platform: Platform | null;
  editing: boolean;
  onEditing: (v: boolean) => void;
}) {
  const [name, setName] = useName();
  const [link, setLink, linkLoaded] = useStored<string>(PORTFOLIO_LINK_KEY, "");
  const { skills, certs, published, loaded } = useLearner(platform);

  const verified = skills.filter((s) => s.value >= 40);
  const earned = certs.filter((c) => c.earned);
  const nextCert = earned.length
    ? null
    : certs.filter((c) => c.kind === "module").sort((a, b) => b.percent - a.percent)[0] ?? null;

  return (
    <section id="profile" aria-label="Your profile" className={`${CARD} scroll-mt-6`}>
      {editing ? (
        <EditForm
          name={name}
          link={link}
          onCancel={() => onEditing(false)}
          onSave={(n, l) => {
            setName(n);
            setLink(l);
            onEditing(false);
          }}
        />
      ) : (
        <>
          <div className="flex items-center gap-3">
            <Avatar name={name || "?"} size="lg" />
            <div className="min-w-0">
              <div className="truncate text-base font-bold">{name || "Your name"}</div>
              {!linkLoaded ? null : link ? (
                <a href={link} target="_blank" rel="noopener noreferrer" className="inline-flex max-w-full items-center gap-1 text-[13px] text-accent hover:underline">
                  <span className="truncate">{shortLink(link)}</span>
                  <ExternalLink className="size-3 shrink-0" aria-hidden />
                  <span className="sr-only">(opens in a new tab)</span>
                </a>
              ) : (
                <button type="button" onClick={() => onEditing(true)} className="inline-flex items-center gap-1 text-[13px] text-muted hover:text-accent">
                  <Link2 className="size-3.5" aria-hidden />
                  Add your portfolio link
                </button>
              )}
            </div>
          </div>

          {!loaded ? (
            <Spinner size="sm" />
          ) : (
            <>
              <div className="flex flex-wrap gap-1.5" aria-label="Skills">
                {platform && (
                  <Chip size="sm" variant="soft">
                    <Chip.Label>{PLATFORMS[platform].name}</Chip.Label>
                  </Chip>
                )}
                {verified.map((s) => (
                  <Chip key={s.id} size="sm" variant="soft" color="accent">
                    <Chip.Label>{s.name}</Chip.Label>
                  </Chip>
                ))}
              </div>
              {verified.length === 0 && (
                <p className="text-[13px] text-muted">Pass lessons to add verified skills here (40% or more in a skill).</p>
              )}

              <div className="flex flex-col gap-3 border-t border-separator pt-3">
                {earned.slice(0, 3).map((c) => (
                  <div key={c.id} className="flex items-center gap-2.5">
                    <GraduationCap className="size-5 shrink-0 text-success-soft-foreground" aria-hidden />
                    <div className="flex-1">
                      <div className="text-sm font-medium">{c.title}</div>
                      <div className="text-[13px] text-muted">Certificate{c.earnedAt ? ` · ${monthYear(c.earnedAt)}` : ""}</div>
                    </div>
                  </div>
                ))}
                {earned.length > 3 && <p className="text-[13px] text-muted">+{earned.length - 3} more certificates</p>}
                {nextCert && (
                  <div className="flex items-center gap-2.5">
                    <GraduationCap className="size-5 shrink-0 text-muted" aria-hidden />
                    <div className="flex-1">
                      <div className="text-sm font-medium">{nextCert.title}</div>
                      <div className="text-[13px] text-muted">
                        No certificate yet · {nextCert.percent}% · {nextCert.needs[0] ?? ""}
                      </div>
                    </div>
                  </div>
                )}
                {published.slice(0, 3).map((p) => (
                  <Link key={p.id} href={`/projects/${p.id}`} className="flex items-center gap-2.5 rounded-xl hover:bg-default/40">
                    <FolderCode className="size-5 shrink-0 text-accent" aria-hidden />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-medium">{p.name}</div>
                      <div className="text-[13px] text-muted">
                        Published project{p.publishedAt ? ` · ${monthYear(p.publishedAt)}` : ""}
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            </>
          )}
        </>
      )}
    </section>
  );
}

function EditForm({
  name,
  link,
  onSave,
  onCancel,
}: {
  name: string;
  link: string;
  onSave: (name: string, link: string) => void;
  onCancel: () => void;
}) {
  const [n, setN] = useState(name);
  const [l, setL] = useState(link);
  const [error, setError] = useState("");
  const first = useRef<HTMLInputElement>(null);
  useEffect(() => first.current?.focus(), []);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const nn = n.trim().replace(/\s+/g, " ");
    let ll = l.trim();
    if (nn.length < 2) return setError("Please enter your name (at least 2 characters).");
    if (ll && !/^https?:\/\//i.test(ll)) ll = `https://${ll}`;
    if (ll && !validLink(ll)) return setError("That link doesn't look right. Try something like github.com/yourname.");
    setError("");
    onSave(nn.slice(0, 40), ll.slice(0, 300));
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-3" noValidate>
      <h2 className="text-base font-semibold">Edit portfolio</h2>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="pf-name" className="text-sm font-medium">Your name</label>
        <input ref={first} id="pf-name" value={n} maxLength={40} autoComplete="name" onChange={(e) => setN(e.target.value)} className={fieldClass} />
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="pf-link" className="text-sm font-medium">Portfolio link</label>
        <input id="pf-link" type="url" inputMode="url" value={l} maxLength={300} onChange={(e) => setL(e.target.value)} placeholder="github.com/yourname or your website" aria-describedby="pf-link-help" className={fieldClass} />
        <span id="pf-link-help" className="text-xs text-muted">
          Your own GitHub or website. AppMind doesn&apos;t host public portfolio pages yet, so this is the link you share.
        </span>
      </div>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <Button type="submit">Save</Button>
        <Button variant="secondary" onPress={onCancel}>Cancel</Button>
      </div>
    </form>
  );
}
