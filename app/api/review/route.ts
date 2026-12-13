// Review AI-written code like a senior engineer.
//  POST { code, goal?, platform? }               -> { summary, findings, questions, demo }   (one pasted file)
//  POST { files: [{ path, content }], platform? } -> { summary, scores, findings, demo }     (a whole project)
//  POST { fix: { path, content, finding } }      -> { content, explain, demo }             ("Show fix")
// All accept { explain, language } (comfort settings).
// With ANTHROPIC_API_KEY: Claude reviews it. Without: real heuristic checks run here (demo: true),
// so learners still get useful feedback offline.

import { NextResponse } from "next/server";
import { askClaude, clean, extractJson } from "@/lib/ai";
import { aiStyleNote } from "@/lib/ai-style";
import { PLATFORMS, type Platform } from "@/lib/profile";
import { limitAi, readJson, tooLarge } from "@/lib/rate-limit";

type Severity = "high" | "medium" | "low";
type Category = "architecture" | "performance" | "accessibility" | "safety";
type Finding = { severity: Severity; line?: number; issue: string; fix: string; rule?: string };
type Review = { summary: string; findings: Finding[]; questions: string[] };
type Lang = "swift" | "kotlin" | "dart" | "ts" | "unknown";

const MAX_CODE = 20000;
const RANK: Record<Severity, number> = { high: 0, medium: 1, low: 2 };

const SYSTEM = `You are a senior mobile engineer reviewing code that an AI coding agent wrote for a learner.
Reply with ONLY one JSON object, no other text:
{
  "summary": "2-3 plain sentences: what the code does and its overall quality",
  "findings": [{ "severity": "high" | "medium" | "low", "line": number or null, "issue": "what is wrong and why it matters", "fix": "a short, concrete fix" }],
  "questions": ["3-5 'Can you explain…' questions the learner should be able to answer about this code before shipping it"]
}
Rules:
- Most important problems first. Max 12 findings. Use line numbers from the code as given (first line is 1).
- High = security, data loss, crashes, leaked secrets. Medium = missing error handling, bugs in edge cases, hard-to-maintain code. Low = style, leftover logs, small cleanups.
- Check especially: secrets in code, force unwraps / !! / unchecked nulls, missing error handling around network and AI calls, AI output used without validation, prompt injection, empty catch blocks, very long functions, accessibility.
- If the learner said what the code should do, check whether it really does that.
- Plain, simple English. The learner may be a beginner.`;

function detectLang(code: string, platform?: Platform): Lang {
  if (/\bimport\s+(SwiftUI|UIKit|Foundation)\b|\bfunc\s+\w+\s*\(|\bguard\s+let\b|\bif\s+let\b/.test(code)) return "swift";
  if (/\bfun\s+\w+\s*\(|\bval\s+\w+\s*[:=]|@Composable|\bimport\s+(android|kotlinx?)\./.test(code)) return "kotlin";
  if (/\bimport\s+['"]package:|\bWidget\s+build\s*\(|\bfinal\s+\w+\s*=|\bvoid\s+main\s*\(/.test(code)) return "dart";
  if (/\bconst\s+\w+\s*=|\bfunction\s+\w+|=>\s*[{(]|\binterface\s+\w+|from\s+['"]react/.test(code)) return "ts";
  return platform === "ios" ? "swift" : platform === "android" ? "kotlin" : platform === "flutter" ? "dart" : platform === "rn" ? "ts" : "unknown";
}

/** Blanks out the content of strings and comments so checks don't match inside them (keeps line numbers). */
function stripStringsAndComments(line: string) {
  return line
    .replace(/"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|`(?:[^`\\]|\\.)*`/g, (m) => m[0] + " ".repeat(Math.max(0, m.length - 2)) + m[0])
    .replace(/\/\/.*$/, "");
}

function heuristicReview(code: string, goal: string, platform?: Platform): Review {
  const lang = detectLang(code, platform);
  const lines = code.split("\n");
  const findings: Finding[] = [];
  const add = (f: Finding) => findings.push(f);
  const seen = new Set<string>();
  /** Adds at most `limit` findings of one kind, so one repeated problem doesn't fill the list. */
  const addOnce = (kind: string, limit: number, f: Finding) => {
    const n = [...seen].filter((k) => k.startsWith(`${kind}:`)).length;
    if (n >= limit) return;
    seen.add(`${kind}:${f.line ?? n}`);
    add(f);
  };

  // 1. Hard-coded secrets
  const secretAssign = /\b(api[_-]?key|apikey|secret|client[_-]?secret|access[_-]?token|auth[_-]?token|token|password|passwd)\b\s*[:=]\s*["'`][^"'`\s]{8,}["'`]/i;
  const secretShape = /\b(sk-[A-Za-z0-9_-]{16,}|sk-ant-[A-Za-z0-9_-]{10,}|AIza[0-9A-Za-z_-]{30,}|ghp_[A-Za-z0-9]{30,}|AKIA[0-9A-Z]{16}|xox[bp]-[A-Za-z0-9-]{10,})/;
  lines.forEach((l, i) => {
    if (secretAssign.test(l) || secretShape.test(l)) {
      addOnce("secret", 3, {
        rule: "secret",
        severity: "high",
        line: i + 1,
        issue: "A secret (API key, token or password) is written in the code. Anyone can pull it out of the app and use it — and you pay the bill.",
        fix: "Delete it and rotate (replace) the key now. Keep keys on your own server in an environment variable and have the app call your server.",
      });
    }
  });

  // 2. Force unwraps / null assertions
  lines.forEach((raw, i) => {
    const l = stripStringsAndComments(raw);
    if (lang === "kotlin" && /!!/.test(l)) {
      addOnce("bang", 4, {
        rule: "bang",
        severity: "medium",
        line: i + 1,
        issue: "`!!` forces a value that might be null. If it is null, the app crashes with a NullPointerException.",
        fix: "Use `?.`, `?:` (elvis) with a default, or `requireNotNull(x) { \"why\" }` with a clear message.",
      });
    }
    if (lang === "swift") {
      if (/\btry!|\bas!/.test(l)) {
        addOnce("bang", 4, {
          rule: "force-try",
          severity: "high",
          line: i + 1,
          issue: "`try!` / `as!` crashes the app if the call throws or the cast fails.",
          fix: "Use `do { try … } catch { … }` or `try?`, and `as?` with `guard let`.",
        });
      } else if (/[\w)\]]!(?!=)/.test(l)) {
        addOnce("bang", 4, {
          rule: "bang",
          severity: "medium",
          line: i + 1,
          issue: "Force unwrap (`!`): if the value is nil the app crashes.",
          fix: "Use `guard let value = … else { return }` or `if let`, or give a default with `??`.",
        });
      }
    }
    if (lang === "dart" && /[\w)\]]!(?!=)[.\s;,)]/.test(l)) {
      addOnce("bang", 4, {
        rule: "bang",
        severity: "medium",
        line: i + 1,
        issue: "The null-check operator `!` throws an error at runtime if the value is null.",
        fix: "Check for null first (`if (x != null)`), or use `??` with a default value.",
      });
    }
  });

  // 3. Empty catch blocks (may span lines)
  const emptyCatch = /catch\s*(\([^)]*\))?\s*\{\s*\}|catchError\s*\(\s*\([^)]*\)\s*(=>\s*null|\{\s*\})|\.catch\s*\(\s*\(\s*\w*\s*\)\s*=>\s*\{\s*\}\s*\)|catch\s*\{\s*\/\/[^\n]*\n\s*\}/g;
  for (const m of code.matchAll(emptyCatch)) {
    const line = code.slice(0, m.index ?? 0).split("\n").length;
    addOnce("catch", 3, {
      rule: "catch",
      severity: "medium",
      line,
      issue: "Empty catch block: the error is silently ignored, so the user sees nothing and you can't debug it.",
      fix: "Show the user a friendly message, log the error, and decide whether to retry or stop.",
    });
  }

  // 4. Leftover debug logs
  const logRe =
    lang === "swift" ? /^\s*(print|debugPrint|dump|NSLog)\s*\(/ :
    lang === "kotlin" ? /^\s*(println|print|Log\.[dv])\s*\(/ :
    lang === "dart" ? /^\s*(print|debugPrint)\s*\(/ :
    /^\s*console\.(log|debug)\s*\(/;
  const logLines = lines.map((l, i) => (logRe.test(l) ? i + 1 : 0)).filter(Boolean);
  if (logLines.length) {
    add({
      rule: "log",
      severity: "low",
      line: logLines[0],
      issue: `Debug logging left in the code (${logLines.length} place${logLines.length > 1 ? "s" : ""}${logLines.length > 1 ? `: lines ${logLines.slice(0, 6).join(", ")}` : ""}). Logs can leak user data and slow the app.`,
      fix: "Remove them, or use a proper logger that is turned off in release builds. Never log personal data or AI prompts.",
    });
  }

  // 5. Network/AI calls without error handling
  const netRe = /\bfetch\s*\(|axios\.|URLSession|\.dataTask\(|\bhttp\.(get|post)\s*\(|\bdio\.|\bDio\(|HttpClient|OkHttpClient|Retrofit|\.execute\(\)|\bhttpClient\.|ktor|openai|anthropic|\/v1\/messages|\/v1\/chat/i;
  const handlesErrors = /\bcatch\b|\.catch\s*\(|catchError|onError|\bResult<|\bResult\.|runCatching|\bdo\s*\{|\.failure|try\s*\?|\bthrows\b|response\.ok|res\.ok|statusCode|isSuccessful/.test(code);
  const netLine = lines.findIndex((l) => netRe.test(l));
  if (netLine >= 0 && !handlesErrors) {
    add({
      rule: "net",
      severity: "high",
      line: netLine + 1,
      issue: "Network/AI call with no error handling. When the internet is slow or the server fails, the app may crash or hang with no message.",
      fix: "Wrap the call in try/catch (or do/catch), check the HTTP status, add a timeout, and show a retry button.",
    });
  }

  // 6. AI output parsed without checks
  const parseIdx = lines.findIndex((l) => /JSON\.parse\(|jsonDecode\(|JSONDecoder\(\)\.decode|Json\.decodeFromString|fromJson\(/.test(l));
  if (parseIdx >= 0 && !/\bcatch\b|try\s*\?|runCatching|\.catch\s*\(/.test(code)) {
    add({
      rule: "json",
      severity: "medium",
      line: parseIdx + 1,
      issue: "JSON is parsed without handling bad data. AI models sometimes return broken or unexpected JSON.",
      fix: "Parse inside try/catch, check required fields exist, and show a friendly message if they don't.",
    });
  }

  // 7. Plain http:// URLs
  lines.forEach((l, i) => {
    if (/["'`]http:\/\/(?!localhost|127\.0\.0\.1|10\.0\.2\.2)/.test(l)) {
      addOnce("http", 2, {
        rule: "http",
        severity: "medium",
        line: i + 1,
        issue: "Plain http:// URL: data is sent without encryption, and iOS/Android block it by default.",
        fix: "Use https://.",
      });
    }
  });

  // 8. Very long functions (brace counting from each function start)
  const fnStart =
    /^\s*(?:@\w+\s+)*(?:(?:public|private|internal|fileprivate|open|static|override|async|export|default|suspend|final|protected)\s+)*(?:func|fun|function)\s+\w+|^\s*(?:export\s+)?const\s+\w+\s*=\s*(?:async\s*)?\([^)]*\)\s*(?::\s*[^=]+)?=>\s*\{|^\s*(?:Future<[^>]*>|void|Widget|String|int|bool|double|[A-Z]\w*)\s+\w+\s*\([^;]*\)\s*(?:async\s*)?\{/;
  let longCount = 0;
  for (let i = 0; i < lines.length && longCount < 2; i++) {
    if (!fnStart.test(lines[i])) continue;
    let depth = 0;
    let opened = false;
    let end = -1;
    // Bounded scan so a crafted paste can't make this slow: the body must open within
    // 3 lines, and we look at most 400 lines ahead (that's already "too long").
    const stop = Math.min(lines.length, i + 400);
    for (let j = i; j < stop; j++) {
      for (const ch of stripStringsAndComments(lines[j])) {
        if (ch === "{") { depth++; opened = true; }
        else if (ch === "}") depth--;
      }
      if (opened && depth <= 0) { end = j; break; }
      if (!opened && j - i >= 3) break;
    }
    if (opened && end < 0) end = stop - 1;
    const length = (end < 0 ? lines.length - 1 : end) - i + 1;
    if (opened && length > 50) {
      longCount++;
      const nameMatch = lines[i].match(/(?:func|fun|function|const)\s+(\w+)|(\w+)\s*\(/);
      const fnName = nameMatch?.[1] ?? nameMatch?.[2] ?? "this function";
      add({
        rule: "long",
        severity: "medium",
        line: i + 1,
        issue: `\`${fnName}\` is ${length} lines long. Long functions are hard to read, test and review — AI agents often write them.`,
        fix: "Split it into small functions that each do one thing (for example: load data, transform it, show it).",
      });
      i = end < 0 ? lines.length : end;
    }
  }

  // 9. TODO / FIXME
  const todoLines = lines.map((l, i) => (/\b(TODO|FIXME|HACK|XXX)\b/.test(l) ? i + 1 : 0)).filter(Boolean);
  if (todoLines.length) {
    add({
      rule: "todo",
      severity: "low",
      line: todoLines[0],
      issue: `Unfinished work marked TODO/FIXME (${todoLines.length} place${todoLines.length > 1 ? "s" : ""}). The agent may have skipped part of the task.`,
      fix: "Finish each TODO or ask the agent to complete it, then remove the comment.",
    });
  }

  // 10. User text pasted straight into an AI prompt
  const promptConcat = lines.findIndex((l) => /(prompt|system|instruction)\w*\s*[:=+].*(\$\{|\\\(|\$\w|\+\s*\w*(input|text|message|query))/i.test(l));
  if (promptConcat >= 0) {
    add({
      rule: "prompt",
      severity: "low",
      line: promptConcat + 1,
      issue: "User text is pasted straight into the AI prompt. Users could write instructions that change what the AI does (prompt injection).",
      fix: "Keep your rules in the system prompt, put user text in the user message, and limit its length. Test with an input like \"ignore your rules\".",
    });
  }

  // 11. Accessibility: buttons and images without a label, very small text
  const near = (i: number, n: number) => lines.slice(i, i + n).join("\n");
  lines.forEach((l, i) => {
    const unlabeled =
      (lang === "dart" && /\bIconButton\s*\(/.test(l) && !/tooltip\s*:|semanticLabel/.test(near(i, 8))) ||
      (lang === "kotlin" && /contentDescription\s*=\s*null/.test(l)) ||
      (lang === "swift" && /Image\s*\(\s*systemName:/.test(l) && /Button/.test(near(Math.max(0, i - 3), 4)) && !/accessibilityLabel|Label\s*\(/.test(near(Math.max(0, i - 3), 8))) ||
      (lang === "ts" && /<(Pressable|TouchableOpacity|TouchableHighlight)\b/.test(l) && !/accessibilityLabel|aria-label/.test(near(i, 4)));
    if (unlabeled) {
      addOnce("a11y-icon", 3, {
        rule: "a11y-icon",
        severity: "low",
        line: i + 1,
        issue: "This button has no label. Screen readers only say \"button\", so blind users don't know what it does.",
        fix: lang === "dart" ? "Add `tooltip: \"Send message\"` (or a Semantics label)." : lang === "kotlin" ? "Give `contentDescription` a short text like \"Send message\"." : lang === "swift" ? "Add `.accessibilityLabel(\"Send message\")`." : "Add `accessibilityLabel=\"Send message\"`.",
      });
    }
    const noAlt =
      (lang === "dart" && /\bImage\.(asset|network|file|memory)\s*\(/.test(l) && !/semanticLabel/.test(near(i, 5))) ||
      (lang === "ts" && /<Image\b/.test(l) && !/accessibilityLabel|alt=/.test(near(i, 4)));
    if (noAlt) {
      addOnce("a11y-image", 2, {
        rule: "a11y-image",
        severity: "low",
        line: i + 1,
        issue: "Image without a description. Screen readers skip it or read the file name.",
        fix: lang === "dart" ? "Add `semanticLabel: \"what the picture shows\"`." : "Add `accessibilityLabel=\"what the picture shows\"`.",
      });
    }
    const size = l.match(/fontSize\s*[:=]\s*(\d+(?:\.\d+)?)|\.system\(size:\s*(\d+)/);
    if (size && Number(size[1] ?? size[2]) < 12) {
      addOnce("a11y-font", 2, {
        rule: "a11y-font",
        severity: "low",
        line: i + 1,
        issue: `Text size ${size[1] ?? size[2]} is very small and hard to read for many people.`,
        fix: "Use at least 12–14, and use the platform's text styles so the user's font size setting works.",
      });
    }
  });

  // 12. Performance: long lists built all at once, slow work on the main thread
  const listIdx = lines.findIndex(
    (l, i) =>
      (lang === "dart" && /\bListView\s*\(\s*$|\bListView\s*\((?!.*builder)/.test(l) && /\.map\s*\(|for\s*\(/.test(near(i, 10))) ||
      (lang === "ts" && /<ScrollView\b/.test(l) && /\.map\s*\(/.test(near(i, 12))) ||
      (lang === "kotlin" && /verticalScroll/.test(l) && /forEach|for\s*\(/.test(near(i, 10))) ||
      (lang === "swift" && /\bScrollView\b/.test(l) && /ForEach/.test(near(i, 6)) && !/Lazy[VH]Stack/.test(near(i, 6))),
  );
  if (listIdx >= 0) {
    add({
      rule: "perf-list",
      severity: "medium",
      line: listIdx + 1,
      issue: "This list builds every item at once. With many items (or a streaming AI reply) the screen gets slow and janky.",
      fix: lang === "dart" ? "Use `ListView.builder` so only visible items are built." : lang === "ts" ? "Use `FlatList` instead of `ScrollView` + `map`." : lang === "kotlin" ? "Use `LazyColumn` with `items(...)`." : "Use `LazyVStack` inside the `ScrollView`.",
    });
  }
  const syncIdx = lines.findIndex((l) => /readAsStringSync|readAsBytesSync|writeAsStringSync|Thread\.sleep|runBlocking|\bsleep\(\d/.test(stripStringsAndComments(l)));
  if (syncIdx >= 0) {
    add({
      rule: "perf-sync",
      severity: "medium",
      line: syncIdx + 1,
      issue: "Slow work runs on the main thread, so the app freezes while it waits.",
      fix: "Use the async version (await / coroutines) and show a loading state.",
    });
  }

  findings.sort((a, b) => RANK[a.severity] - RANK[b.severity] || (a.line ?? 0) - (b.line ?? 0));

  const highs = findings.filter((f) => f.severity === "high").length;
  const langName = { swift: "Swift", kotlin: "Kotlin", dart: "Dart", ts: "TypeScript/JavaScript", unknown: "code" }[lang];
  const summary = findings.length
    ? `Checked ${lines.length} lines of ${langName}. Found ${findings.length} thing${findings.length > 1 ? "s" : ""} to look at${highs ? `, including ${highs} important one${highs > 1 ? "s" : ""} to fix before shipping` : ""}. These are automatic checks — a real review also checks the logic.`
    : `Checked ${lines.length} lines of ${langName}. The automatic checks found no common problems. That's a good sign, but still read the code and answer the questions below.`;

  const questions: string[] = [];
  if (goal) questions.push(`Can you show where the code does this: "${goal.slice(0, 120)}"? Which part would you test first?`);
  questions.push("Can you explain, in your own words, what each function does?");
  if (netLine >= 0) questions.push("Can you explain what happens when the network is off or the server returns an error?");
  if (findings.some((f) => f.issue.includes("nil") || f.issue.includes("null"))) questions.push("Can you explain which values can be empty (nil/null) here, and what the app does then?");
  questions.push("Can you explain what the user sees while this code is loading or working?");
  if (questions.length < 4) questions.push("Can you explain how you would test this code?");

  return { summary, findings: findings.slice(0, 15), questions: questions.slice(0, 5) };
}

function normalize(raw: unknown): Review | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  if (!Array.isArray(r.findings)) return null;
  const findings: Finding[] = r.findings
    .slice(0, 15)
    .map((x) => {
      const o = (x ?? {}) as Record<string, unknown>;
      const severity: Severity = o.severity === "high" || o.severity === "low" ? o.severity : "medium";
      const line = typeof o.line === "number" && o.line > 0 ? Math.round(o.line) : undefined;
      return { severity, line, issue: clean(o.issue, 600), fix: clean(o.fix, 600) };
    })
    .filter((f) => f.issue);
  findings.sort((a, b) => RANK[a.severity] - RANK[b.severity] || (a.line ?? 0) - (b.line ?? 0));
  const questions = Array.isArray(r.questions) ? r.questions.slice(0, 6).map((q) => clean(q, 300)).filter(Boolean) : [];
  return { summary: clean(r.summary, 800), findings, questions };
}

// ---------- Whole-project review (project page, board 8) ----------

type FileIn = { path: string; content: string };
type ProjectFinding = { severity: Severity; category: Category; path: string; line?: number; title: string; why: string; fix: string; rule?: string };

const RULES: Record<string, { title: string; category: Category }> = {
  secret: { title: "A secret key is written in the code", category: "safety" },
  bang: { title: "This can crash when a value is empty", category: "architecture" },
  "force-try": { title: "try! / as! can crash the app", category: "architecture" },
  catch: { title: "Errors are silently ignored", category: "architecture" },
  log: { title: "Debug logs left in the code", category: "safety" },
  net: { title: "Network or AI call without error handling", category: "architecture" },
  json: { title: "AI reply is used without checking it", category: "safety" },
  http: { title: "Data is sent without encryption (http://)", category: "safety" },
  long: { title: "A very long function", category: "architecture" },
  todo: { title: "Unfinished work (TODO) left by the agent", category: "architecture" },
  prompt: { title: "User text goes straight into the AI prompt", category: "safety" },
  "a11y-icon": { title: "Button has no label for screen readers", category: "accessibility" },
  "a11y-image": { title: "Image has no description", category: "accessibility" },
  "a11y-font": { title: "Text is very small", category: "accessibility" },
  "perf-list": { title: "Long list builds every item at once", category: "performance" },
  "perf-sync": { title: "Slow work blocks the screen", category: "performance" },
};

const CATEGORIES: Category[] = ["architecture", "performance", "accessibility", "safety"];
const PENALTY: Record<Severity, number> = { high: 30, medium: 12, low: 5 };
const MAX_PROJECT = 80000;

function platformForPath(path: string): Platform | undefined {
  if (/\.swift$/i.test(path)) return "ios";
  if (/\.kts?$/i.test(path)) return "android";
  if (/\.dart$/i.test(path)) return "flutter";
  if (/\.(tsx?|jsx?)$/i.test(path)) return "rn";
  return undefined;
}

function scoresFor(findings: { severity: Severity; category: Category }[]) {
  const out = {} as Record<Category, number>;
  for (const c of CATEGORIES) {
    out[c] = Math.max(0, 100 - findings.filter((f) => f.category === c).reduce((s, f) => s + PENALTY[f.severity], 0));
  }
  return out;
}

function heuristicProjectReview(files: FileIn[]) {
  const findings: ProjectFinding[] = [];
  for (const f of files) {
    const plat = platformForPath(f.path);
    const r = heuristicReview(f.content, "", plat);
    for (const x of r.findings) {
      // Config and text files: only secrets and plain-http links matter.
      if (!plat && x.rule !== "secret" && x.rule !== "http") continue;
      const meta = RULES[x.rule ?? ""] ?? { title: "Something to check", category: "architecture" as Category };
      findings.push({ severity: x.severity, category: meta.category, path: f.path, line: x.line, title: meta.title, why: x.issue, fix: x.fix, rule: x.rule });
    }
  }
  findings.sort((a, b) => RANK[a.severity] - RANK[b.severity] || a.path.localeCompare(b.path) || (a.line ?? 0) - (b.line ?? 0));
  const lines = files.reduce((s, f) => s + f.content.split("\n").length, 0);
  const highs = findings.filter((f) => f.severity === "high").length;
  const summary = findings.length
    ? `Checked ${files.length} files (${lines} lines). Found ${findings.length} thing${findings.length > 1 ? "s" : ""} to look at${highs ? `, ${highs} of them important` : ""}. Automatic checks only — they can't judge your app's logic.`
    : `Checked ${files.length} files (${lines} lines). The automatic checks found no common problems. They can't judge your app's logic, so still read the code.`;
  return { summary, scores: scoresFor(findings), findings: findings.slice(0, 30) };
}

const PROJECT_SYSTEM = `You are a senior mobile engineer reviewing a learner's whole app project (files written with an AI coding agent).
Reply with ONLY one JSON object:
{
  "summary": "2-3 plain sentences about overall quality",
  "scores": { "architecture": 0-100, "performance": 0-100, "accessibility": 0-100, "safety": 0-100 },
  "findings": [{ "severity": "high"|"medium"|"low", "category": "architecture"|"performance"|"accessibility"|"safety", "path": "file path as given", "line": number or null, "title": "short title (max 60 chars)", "why": "why it matters, 1-2 sentences", "fix": "a short concrete fix" }]
}
"safety" means AI safety and privacy: secrets in the app, personal data in logs, unchecked AI output, prompt injection.
Most important first, max 12 findings. Use the line numbers shown. Plain, simple English.`;

function normalizeProjectReview(raw: unknown, paths: Set<string>) {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  if (!Array.isArray(r.findings)) return null;
  const findings: ProjectFinding[] = r.findings
    .slice(0, 20)
    .map((x) => {
      const o = (x ?? {}) as Record<string, unknown>;
      const severity: Severity = o.severity === "high" || o.severity === "low" ? o.severity : "medium";
      const category = CATEGORIES.includes(o.category as Category) ? (o.category as Category) : "architecture";
      const path = clean(o.path, 200);
      return {
        severity,
        category,
        path: paths.has(path) ? path : "",
        line: typeof o.line === "number" && o.line > 0 ? Math.round(o.line) : undefined,
        title: clean(o.title, 120),
        why: clean(o.why, 600),
        fix: clean(o.fix, 600),
      };
    })
    .filter((f) => f.title);
  findings.sort((a, b) => RANK[a.severity] - RANK[b.severity]);
  const sc = (r.scores ?? {}) as Record<string, unknown>;
  const fallback = scoresFor(findings);
  const scores = {} as Record<Category, number>;
  for (const c of CATEGORIES) scores[c] = typeof sc[c] === "number" ? Math.max(0, Math.min(100, Math.round(sc[c] as number))) : fallback[c];
  return { summary: clean(r.summary, 800), scores, findings };
}

// ---------- "Show fix" for one finding ----------

/** A real small edit for the simple rules; otherwise a clear note above the line. */
function demoFix(content: string, line: number | undefined, rule: string | undefined, fix: string, path: string) {
  const lines = content.split("\n");
  const i = line && line > 0 && line <= lines.length ? line - 1 : -1;
  const comment = /\.(ya?ml|py|toml|sh)$/i.test(path) ? "#" : "//";
  const indent = i >= 0 ? (lines[i].match(/^\s*/)?.[0] ?? "") : "";
  let explain = "";
  if (i >= 0) {
    const l = lines[i];
    switch (rule) {
      case "secret":
        lines[i] = `${indent}${comment} Secret removed: the app now calls your own server, which keeps the key safe.`;
        explain = "Removes the secret from the app. Also replace (rotate) that key, because it was already exposed.";
        break;
      case "log":
        lines.splice(i, 1);
        explain = "Removes the debug log so user data isn't printed.";
        break;
      case "http":
        lines[i] = l.replace(/http:\/\//g, "https://");
        explain = "Uses https:// so the data is encrypted.";
        break;
      case "force-try":
        lines[i] = l.replace(/try!/g, "try?").replace(/as!/g, "as?");
        explain = "Uses try? / as? so a failure gives nil instead of a crash. Handle the nil case next.";
        break;
      case "bang":
        if (/!!\./.test(l) || /[\w)\]]!\./.test(l)) {
          lines[i] = l.replace(/!!\./g, "?.").replace(/([\w)\]])!\./g, "$1?.");
          explain = "Uses ?. so an empty value no longer crashes the app.";
        }
        break;
      case "a11y-icon":
        if (/IconButton\s*\(/.test(l)) {
          lines.splice(i + 1, 0, `${indent}  tooltip: "Describe what this button does",`);
          explain = "Adds a tooltip, which Flutter also reads to screen readers. Change the words to fit the button.";
        } else if (/contentDescription\s*=\s*null/.test(l)) {
          lines[i] = l.replace(/contentDescription\s*=\s*null/, 'contentDescription = "Describe what this does"');
          explain = "Gives the icon a description for TalkBack. Change the words to fit.";
        } else if (/<(Pressable|TouchableOpacity|TouchableHighlight)\b/.test(l)) {
          lines[i] = l.replace(/<(Pressable|TouchableOpacity|TouchableHighlight)\b/, '<$1 accessibilityLabel="Describe what this does"');
          explain = "Adds an accessibility label. Change the words to fit the button.";
        }
        break;
      case "a11y-image":
        if (/Image\.(asset|network|file|memory)\s*\(/.test(l)) {
          lines[i] = l.replace(/(Image\.(?:asset|network|file|memory)\s*\()/, '$1semanticLabel: "What the picture shows", ');
          explain = "Adds a description screen readers can read.";
        }
        break;
    }
    if (!explain) {
      lines.splice(i, 0, `${indent}${comment} Fix: ${fix.replace(/`/g, "")}`);
      explain = "Demo fix: adds a note on the exact line with what to change. With an API key, the AI rewrites the code itself.";
    }
  } else {
    lines.unshift(`${comment} Fix: ${fix.replace(/`/g, "")}`);
    explain = "Demo fix: adds a note at the top of the file with what to change.";
  }
  return { content: lines.join("\n"), explain };
}

const FIX_SYSTEM = `You fix ONE problem in a learner's code file. Change as little as possible. Keep everything else exactly the same.
Reply with ONLY JSON: {"content": "the FULL fixed file", "explain": "one plain sentence: what you changed and why"}`;

export async function POST(req: Request) {
  const blocked = tooLarge(req, 2_000_000) ?? limitAi(req);
  if (blocked) return blocked;
  let body: { code?: unknown; goal?: unknown; platform?: unknown; files?: unknown; fix?: unknown; explain?: unknown; language?: unknown };
  try {
    const parsed = await readJson(req, 2_000_000);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("bad body");
    body = parsed as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
  if (!body || typeof body !== "object") return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  const style = aiStyleNote(clean(body.explain, 20), clean(body.language, 5));
  const platform = (Object.keys(PLATFORMS) as Platform[]).includes(body.platform as Platform) ? (body.platform as Platform) : undefined;

  // --- Show a fix for one finding ---
  if (body.fix !== undefined) {
    const f = (body.fix ?? {}) as Record<string, unknown>;
    const path = clean(f.path, 200);
    const content = typeof f.content === "string" ? f.content.replace(/\r\n/g, "\n") : null;
    const finding = (f.finding ?? {}) as Record<string, unknown>;
    if (!path || content === null) return NextResponse.json({ error: "Missing the file to fix." }, { status: 400 });
    if (content.length > MAX_CODE) return NextResponse.json({ error: "That file is too long to fix here." }, { status: 400 });
    const line = typeof finding.line === "number" ? Math.round(finding.line) : undefined;
    const title = clean(finding.title, 200);
    const why = clean(finding.why, 600);
    const fixText = clean(finding.fix, 600);
    const result = await askClaude({
      system: `${FIX_SYSTEM}\n${style}`,
      messages: [{ role: "user", content: `File: ${path}\nProblem${line ? ` (line ${line})` : ""}: ${title}\n${why}\nSuggested fix: ${fixText}\n\nFile content:\n${content}` }],
      maxTokens: 6000,
      temperature: 0,
    });
    if (!result) return NextResponse.json({ ...demoFix(content, line, clean(finding.rule, 40) || undefined, fixText || title, path), demo: true });
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: 502 });
    const v = extractJson<{ content?: unknown; explain?: unknown }>(result.text);
    if (!v || typeof v.content !== "string" || !v.content.trim()) {
      return NextResponse.json({ error: "The AI's fix came back in the wrong shape. Please try again." }, { status: 502 });
    }
    return NextResponse.json({ content: v.content.slice(0, MAX_CODE), explain: clean(v.explain, 400), demo: false });
  }

  // --- Review all of a project's files ---
  if (body.files !== undefined) {
    if (!Array.isArray(body.files) || body.files.length === 0) return NextResponse.json({ error: "This project has no files to review yet." }, { status: 400 });
    if (body.files.length > 40) return NextResponse.json({ error: "Too many files to review at once (max 40)." }, { status: 400 });
    const files: FileIn[] = body.files
      .map((x) => {
        const o = (x ?? {}) as Record<string, unknown>;
        return { path: clean(o.path, 200), content: typeof o.content === "string" ? o.content.replace(/\r\n/g, "\n") : "" };
      })
      .filter((f) => f.path);
    const total = files.reduce((s, f) => s + f.content.length, 0);
    if (total > MAX_PROJECT) return NextResponse.json({ error: `The project is too big to review at once (max ${MAX_PROJECT.toLocaleString("en-US")} characters).` }, { status: 400 });
    const result = await askClaude({
      system: `${PROJECT_SYSTEM}\n${style}`,
      messages: [
        {
          role: "user",
          content: [
            platform ? `Platform: ${PLATFORMS[platform].name} (${PLATFORMS[platform].lang})` : "",
            clean(body.goal, 1000) ? `What the app should do: ${clean(body.goal, 1000)}` : "",
            ...files.map((f) => `--- ${f.path}\n${f.content.split("\n").map((l, i) => `${String(i + 1).padStart(4)}| ${l}`).join("\n")}`),
          ].filter(Boolean).join("\n\n"),
        },
      ],
      maxTokens: 3000,
      temperature: 0.2,
    });
    if (!result) return NextResponse.json({ ...heuristicProjectReview(files), demo: true });
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: 502 });
    const review = normalizeProjectReview(extractJson(result.text), new Set(files.map((f) => f.path)));
    if (!review) return NextResponse.json({ error: "The AI's review came back in the wrong shape. Please try again." }, { status: 502 });
    return NextResponse.json({ ...review, demo: false });
  }

  // --- Review pasted code ---
  if (typeof body.code !== "string" || !body.code.trim()) {
    return NextResponse.json({ error: "Please paste some code to review." }, { status: 400 });
  }
  if (body.code.length > MAX_CODE) {
    return NextResponse.json({ error: `That's too much code at once. Paste up to ${MAX_CODE.toLocaleString("en-US")} characters (one file or function).` }, { status: 400 });
  }
  const code = body.code.replace(/\r\n/g, "\n");
  const goal = clean(body.goal, 1000);

  const numbered = code
    .split("\n")
    .map((l, i) => `${String(i + 1).padStart(4)}| ${l}`)
    .join("\n");
  const result = await askClaude({
    system: `${SYSTEM}\n${style}`,
    messages: [
      {
        role: "user",
        content: [
          platform ? `Platform: ${PLATFORMS[platform].name} (${PLATFORMS[platform].lang})` : "",
          goal ? `What the code should do: ${goal}` : "",
          `Code (line numbers added before the | sign):\n${numbered}`,
        ].filter(Boolean).join("\n\n"),
      },
    ],
    maxTokens: 2500,
    temperature: 0.2,
  });

  if (!result) return NextResponse.json({ ...heuristicReview(code, goal, platform), demo: true });
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: 502 });
  const review = normalize(extractJson(result.text));
  if (!review) {
    return NextResponse.json({ error: "The AI's review came back in the wrong shape. Please try again." }, { status: 502 });
  }
  return NextResponse.json({ ...review, demo: false });
}
