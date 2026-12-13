// A small line diff (longest common subsequence), used to show what the AI changed:
// green = added lines, red = removed lines. Runs in the browser; no extra packages.

export type DiffLine = { type: "same" | "add" | "del"; text: string; oldNo?: number; newNo?: number };

/** Lines of text; an empty or missing file has no lines. */
export function splitLines(text: string | null | undefined) {
  if (!text) return [];
  return text.replace(/\r\n/g, "\n").split("\n");
}

/** Line-by-line diff from `before` to `after`. */
export function diffLines(before: string | null | undefined, after: string | null | undefined): DiffLine[] {
  const a = splitLines(before);
  const b = splitLines(after);

  // Skip the common start and end so the LCS table stays small.
  let start = 0;
  while (start < a.length && start < b.length && a[start] === b[start]) start++;
  let endA = a.length;
  let endB = b.length;
  while (endA > start && endB > start && a[endA - 1] === b[endB - 1]) {
    endA--;
    endB--;
  }

  const out: DiffLine[] = [];
  for (let i = 0; i < start; i++) out.push({ type: "same", text: a[i], oldNo: i + 1, newNo: i + 1 });

  const midA = a.slice(start, endA);
  const midB = b.slice(start, endB);
  const n = midA.length;
  const m = midB.length;

  if (n * m > 4_000_000) {
    // Very big change: show it as "all removed, then all added" instead of freezing the page.
    midA.forEach((text, i) => out.push({ type: "del", text, oldNo: start + i + 1 }));
    midB.forEach((text, j) => out.push({ type: "add", text, newNo: start + j + 1 }));
  } else {
    // lcs[i][j] = LCS length of midA[i..] and midB[j..]
    const lcs: Uint32Array[] = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1));
    for (let i = n - 1; i >= 0; i--) {
      for (let j = m - 1; j >= 0; j--) {
        lcs[i][j] = midA[i] === midB[j] ? lcs[i + 1][j + 1] + 1 : Math.max(lcs[i + 1][j], lcs[i][j + 1]);
      }
    }
    let i = 0;
    let j = 0;
    while (i < n || j < m) {
      if (i < n && j < m && midA[i] === midB[j]) {
        out.push({ type: "same", text: midA[i], oldNo: start + i + 1, newNo: start + j + 1 });
        i++;
        j++;
      } else if (i < n && (j >= m || lcs[i + 1][j] >= lcs[i][j + 1])) {
        // Removed lines come before added ones, like in git.
        out.push({ type: "del", text: midA[i], oldNo: start + i + 1 });
        i++;
      } else {
        out.push({ type: "add", text: midB[j], newNo: start + j + 1 });
        j++;
      }
    }
  }

  const tailOffsetA = endA;
  const tailOffsetB = endB;
  for (let k = 0; k < a.length - endA; k++) {
    out.push({ type: "same", text: a[tailOffsetA + k], oldNo: tailOffsetA + k + 1, newNo: tailOffsetB + k + 1 });
  }
  return out;
}

export function diffStats(lines: DiffLine[]) {
  let added = 0;
  let removed = 0;
  for (const l of lines) {
    if (l.type === "add") added++;
    else if (l.type === "del") removed++;
  }
  return { added, removed };
}

/** A diff row for display: a line, or a fold that hides `count` unchanged lines. */
export type DiffRow = DiffLine | { type: "fold"; count: number };

/** Keeps only changed lines plus `context` unchanged lines around them. */
export function compactDiff(lines: DiffLine[], context = 2): DiffRow[] {
  const keep = new Array(lines.length).fill(false);
  lines.forEach((l, i) => {
    if (l.type === "same") return;
    for (let k = Math.max(0, i - context); k <= Math.min(lines.length - 1, i + context); k++) keep[k] = true;
  });
  const rows: DiffRow[] = [];
  let hidden = 0;
  lines.forEach((l, i) => {
    if (keep[i]) {
      if (hidden) rows.push({ type: "fold", count: hidden });
      hidden = 0;
      rows.push(l);
    } else hidden++;
  });
  if (hidden && rows.length) rows.push({ type: "fold", count: hidden });
  return rows;
}

/** A plain-text version of the diff ("+ line" / "- line"), for the AI and the tutor. */
export function diffText(lines: DiffLine[], max = 6000) {
  return lines
    .filter((l) => l.type !== "same")
    .map((l) => `${l.type === "add" ? "+" : "-"} ${l.text}`)
    .join("\n")
    .slice(0, max);
}

/** A short, stable fingerprint of some files (like a commit id), e.g. "a3f9e1". */
export function filesHash(files: { path: string; content: string }[]) {
  let h = 0x811c9dc5;
  const text = [...files]
    .sort((x, y) => x.path.localeCompare(y.path))
    .map((f) => `${f.path}\n${f.content}`)
    .join("\u0000");
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, "0").slice(0, 6);
}
