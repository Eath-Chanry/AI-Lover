// Demo-mode code checks: simple, honest pattern rules that read the learner's code
// against each "done when" item. Used by /api/code-check when there is no AI key.
// Nothing is compiled or run; the rules only look for the pieces a working answer needs.
// Shared by client and server (no "use client").

import type { Platform } from "./profile";

export type CheckResult = { check: string; pass: boolean; note: string };

/**
 * One rule for one "done when" item.
 * Patterns run on the code with comments removed (so "// TODO: Button("Stop")" does not count),
 * unless `raw` is true (use raw for text files such as a README, a spec or a config).
 */
export type Rule = {
  /** Every pattern must match. */
  all?: RegExp[];
  /** At least one pattern must match. */
  any?: RegExp[];
  /** No pattern may match. */
  none?: RegExp[];
  /** Extra test for things a regex can't say (counting, comparing numbers…). */
  test?: (code: string) => boolean;
  /** Match against the code with comments kept. */
  raw?: boolean;
  /** Short note when the rule passes, e.g. "Found a Stop button that calls stop()". */
  pass: string;
  /** Short, friendly hint when it fails, e.g. "Show a Stop button while streaming". */
  fail: string;
};

/** Rules for one "done when" item: one for every platform ("all"), or per platform (wins over "all"). */
export type CheckRules = Partial<Record<Platform | "all", Rule>>;

/** Removes // line comments and /* block comments *\/, leaving strings alone. */
export function stripComments(code: string): string {
  let out = "";
  let i = 0;
  let quote: string | null = null;
  while (i < code.length) {
    const c = code[i];
    const n = code[i + 1];
    if (quote) {
      out += c;
      if (c === "\\") {
        out += n ?? "";
        i += 2;
        continue;
      }
      if (c === quote || (c === "\n" && quote !== "`")) quote = null;
      i++;
      continue;
    }
    if (c === "/" && n === "/") {
      while (i < code.length && code[i] !== "\n") i++;
      continue;
    }
    if (c === "/" && n === "*") {
      i += 2;
      while (i < code.length && !(code[i] === "*" && code[i + 1] === "/")) i++;
      i += 2;
      continue;
    }
    if (c === '"' || c === "'" || c === "`") quote = c;
    out += c;
    i++;
  }
  // JSX comments leave "{}" behind; harmless.
  return out;
}

function ruleFor(rules: CheckRules | undefined, platform: Platform): Rule | undefined {
  return rules?.[platform] ?? rules?.all;
}

function passes(rule: Rule, raw: string, clean: string): boolean {
  const text = rule.raw ? raw : clean;
  if (rule.all && !rule.all.every((r) => r.test(text))) return false;
  if (rule.any && !rule.any.some((r) => r.test(text))) return false;
  if (rule.none && rule.none.some((r) => r.test(text))) return false;
  if (rule.test && !rule.test(text)) return false;
  return true;
}

/**
 * Runs the rules for each check. When the code is still the unchanged starter, every item fails
 * with a note saying so. Checks without a rule are reported as "can't tell from the code".
 */
export function runRules(
  checks: string[],
  rules: CheckRules[] | undefined,
  platform: Platform,
  code: string,
  starter?: string,
): CheckResult[] {
  const unchanged = starter !== undefined && code.trim() === starter.trim();
  const clean = stripComments(code);
  return checks.map((check, i) => {
    if (unchanged) return { check, pass: false, note: "This is still the starter code. Make your change first." };
    const rule = ruleFor(rules?.[i], platform);
    if (!rule) return { check, pass: false, note: "Can't tell this from the code alone. Try it in your editor, then tick it yourself." };
    const ok = passes(rule, code, clean);
    return { check, pass: ok, note: ok ? rule.pass : rule.fail };
  });
}

/** One-line summary for the console. */
export function summarize(results: CheckResult[], code: string): string {
  const passed = results.filter((r) => r.pass).length;
  const todo = /\bTODO\b/.test(code) ? " There are still TODO notes in your code." : "";
  if (passed === results.length) return `All ${results.length} checks look done. Nice work!${todo}`;
  if (passed === 0) return `0 of ${results.length} checks look done yet. Start with the first one.${todo}`;
  return `${passed} of ${results.length} checks look done. Next: ${results.find((r) => !r.pass)?.check}.${todo}`;
}
