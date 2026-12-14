"use client";

// "Code lab": the project's files in a simple editor. Opened from the project page
// ("Open in code lab", "Try it myself" jumps to a file and line).

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { buttonVariants } from "@heroui/react";
import { Bot, FileCode, FilePlus, Trash2 } from "lucide-react";
import { useTutor } from "@/components/tutor";
import { PLATFORMS } from "@/lib/profile";
import { useProjects, type Project } from "@/lib/projects";
import { card, ErrorBox } from "./shared";

const LH = 20; // px per line (text-[13px] leading-5)

export function CodeLab({ project, initialFile, initialLine }: { project: Project; initialFile?: string; initialLine?: number }) {
  const { update } = useProjects();
  const tutor = useTutor();
  const files = [...project.files].sort((a, b) => a.path.localeCompare(b.path));
  const [path, setPath] = useState(() => (initialFile && project.files.some((f) => f.path === initialFile) ? initialFile : files[0]?.path ?? ""));
  const file = project.files.find((f) => f.path === path);
  const [text, setText] = useState(file?.content ?? "");
  const [line, setLine] = useState<number | null>(initialFile === path && initialLine ? initialLine : null);
  const [adding, setAdding] = useState(false);
  const [newPath, setNewPath] = useState("");
  const [error, setError] = useState("");
  const scroller = useRef<HTMLDivElement>(null);
  const area = useRef<HTMLTextAreaElement>(null);

  // Switch file: load its content.
  useEffect(() => {
    setText(project.files.find((f) => f.path === path)?.content ?? "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path]);

  // Save a moment after typing stops.
  useEffect(() => {
    if (!file || text === file.content) return;
    const t = setTimeout(() => update(project.id, (p) => ({ files: p.files.map((f) => (f.path === path ? { ...f, content: text } : f)) })), 400);
    return () => clearTimeout(t);
  }, [text, file, path, project.id, update]);

  // Jump to the requested line.
  useLayoutEffect(() => {
    if (!line || !area.current || !scroller.current) return;
    const lines = text.split("\n");
    const start = lines.slice(0, line - 1).reduce((s, l) => s + l.length + 1, 0);
    scroller.current.scrollTop = Math.max(0, (line - 4) * LH);
    area.current.focus({ preventScroll: true });
    area.current.setSelectionRange(start, start + (lines[line - 1]?.length ?? 0));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [line, path]);

  const count = Math.max(1, text.split("\n").length);

  function addFile(e: React.FormEvent) {
    e.preventDefault();
    const p = newPath.trim().replace(/^\.?\/+/, "");
    if (!p || p.includes("..") || !/^[\w.\-/ ]+$/.test(p)) return setError("Use a simple path like lib/screens/settings.dart (letters, numbers, - _ . /).");
    if (project.files.some((f) => f.path === p)) return setError("A file with that path already exists.");
    update(project.id, (pr) => ({ files: [...pr.files, { path: p, content: "" }] }));
    setPath(p);
    setNewPath("");
    setAdding(false);
    setError("");
  }

  function deleteFile() {
    if (!file || !window.confirm(`Delete ${file.path}? You can't undo this.`)) return;
    update(project.id, (p) => ({ files: p.files.filter((f) => f.path !== file.path) }));
    setPath(files.find((f) => f.path !== file.path)?.path ?? "");
  }

  return (
    <div className="flex flex-wrap items-start gap-4">
      <nav aria-label="Files" className={`${card} flex-[1_1_220px] gap-2 md:max-w-xs`}>
        <h2 className="text-base font-semibold">Files ({files.length})</h2>
        <ul className="flex flex-col gap-0.5">
          {files.map((f) => (
            <li key={f.path}>
              <button
                type="button"
                aria-current={f.path === path ? "true" : undefined}
                onClick={() => {
                  setPath(f.path);
                  setLine(null);
                }}
                className={`flex min-h-9 w-full items-center gap-2 rounded-xl px-2.5 text-left font-mono text-xs ${f.path === path ? "bg-accent-soft text-accent-soft-foreground" : "hover:bg-surface-secondary"}`}
              >
                <FileCode className="size-4 shrink-0" aria-hidden />
                <span className="min-w-0 break-all">{f.path}</span>
              </button>
            </li>
          ))}
        </ul>
        {adding ? (
          <form onSubmit={addFile} className="flex flex-col gap-2">
            <label htmlFor="new-file" className="text-sm font-medium">New file path</label>
            <input id="new-file" autoFocus value={newPath} maxLength={160} onChange={(e) => setNewPath(e.target.value)} placeholder="README.md" className="w-full rounded-xl border border-separator bg-background px-3 py-2 font-mono text-xs outline-none focus:border-accent" />
            <div className="flex gap-2">
              <button type="submit" className={buttonVariants({ size: "sm", variant: "primary" })}>Add</button>
              <button type="button" onClick={() => setAdding(false)} className={buttonVariants({ size: "sm", variant: "ghost" })}>Cancel</button>
            </div>
          </form>
        ) : (
          <button type="button" onClick={() => setAdding(true)} className={buttonVariants({ size: "sm", variant: "outline" })}>
            <FilePlus className="size-4" aria-hidden /> New file
          </button>
        )}
        {error && <ErrorBox>{error}</ErrorBox>}
      </nav>

      <section className={`${card} flex-[3_1_480px]`} aria-label="Editor">
        {file ? (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="min-w-[min(100%,14rem)] flex-1 break-all font-mono text-sm font-semibold">{file.path}</h2>
              <button
                type="button"
                onClick={() =>
                  tutor.open({
                    question: line ? `Help me fix line ${line} of ${file.path} myself. Give me a hint, not the full answer.` : `Explain what ${file.path} does, simply.`,
                    context: `Project: ${project.name} (${PLATFORMS[project.platform].name})\nFile: ${file.path}\n\n${text.slice(0, 6000)}`,
                  })
                }
                className={buttonVariants({ size: "sm", variant: "tertiary" })}
              >
                <Bot className="size-4" aria-hidden /> Ask the tutor
              </button>
              <button type="button" onClick={deleteFile} className={buttonVariants({ size: "sm", variant: "danger-soft" })}>
                <Trash2 className="size-4" aria-hidden /> Delete
              </button>
            </div>
            {line && <p className="text-sm text-muted">Line {line} is selected. Try the fix yourself, then run the AI review again on the project page.</p>}
            <div ref={scroller} className="max-h-[70vh] overflow-auto rounded-2xl bg-[var(--code-bg)] text-[var(--code-fg)]">
              <div className="relative flex min-w-max py-3 font-mono text-[13px] leading-5">
                {line && <div aria-hidden className="pointer-events-none absolute inset-x-0 bg-[rgba(255,184,28,0.18)]" style={{ top: 12 + (line - 1) * LH, height: LH }} />}
                <pre aria-hidden className="m-0 select-none px-3 text-right text-[var(--code-muted)]">
                  {Array.from({ length: count }, (_, i) => `${i + 1}\n`).join("")}
                </pre>
                <label htmlFor="code-editor" className="sr-only">Code of {file.path}</label>
                <textarea
                  id="code-editor"
                  ref={area}
                  value={text}
                  spellCheck={false}
                  wrap="off"
                  onChange={(e) => setText(e.target.value)}
                  style={{ height: count * LH + 4 }}
                  className="relative min-w-[320px] flex-1 resize-none overflow-hidden whitespace-pre bg-transparent pr-4 font-mono text-[13px] leading-5 text-[var(--code-fg)] outline-none"
                />
              </div>
            </div>
            <p className="text-xs text-muted">Saved in this browser as you type.</p>
          </>
        ) : (
          <p className="text-sm text-muted">This project has no files yet. Add one, or let the AI agent write them.</p>
        )}
      </section>
    </div>
  );
}
