// Demo-mode rules for every lab: one entry per "done when" item, in the same order as lesson.lab.checks.
// Used by /api/code-check through runRules() when there is no AI key.
// The rules only read the code. They never compile or run it, so every note stays honest about that.

import { stripComments, type CheckRules } from "./code-check";

/* ---------- small helpers ---------- */

/** Number of matches of `re` in `text`. */
function count(text: string, re: RegExp): number {
  const flags = re.flags.includes("g") ? re.flags : re.flags + "g";
  return (text.match(new RegExp(re.source, flags)) ?? []).length;
}

/** Text from the first match of `start` to the end (or "" when there is no match). */
function after(text: string, start: RegExp): string {
  const i = text.search(start);
  return i < 0 ? "" : text.slice(i);
}

/** Text from the first match of `start` up to the next match of `end` (or the end of the text). */
function between(text: string, start: RegExp, end: RegExp): string {
  const rest = after(text, start);
  if (!rest) return "";
  const j = rest.slice(1).search(end);
  return j < 0 ? rest : rest.slice(0, j + 1);
}

/** True when every pattern matches, in this order. */
function inOrder(text: string, ...res: RegExp[]): boolean {
  let last = -1;
  for (const re of res) {
    const i = text.search(re);
    if (i < 0 || i < last) return false;
    last = i;
  }
  return true;
}

/** Contents of every "..." and '...' string literal. */
function literals(text: string): string[] {
  return [...text.matchAll(/"((?:[^"\\\n]|\\.)*)"|'((?:[^'\\\n]|\\.)*)'/g)].map((m) => m[1] ?? m[2] ?? "");
}

/** First string literal with a space in it (a real message) after the first match of `re`. */
function messageAfter(text: string, re: RegExp): string | null {
  const rest = after(text, re);
  return literals(rest).find((s) => /\s/.test(s.trim())) ?? null;
}

/** Name of the last match of `re` (group 1) before the first match of `target`. */
function lastBefore(text: string, target: RegExp, re: RegExp): string | null {
  const i = text.search(target);
  if (i < 0) return null;
  const found = [...text.slice(0, i).matchAll(new RegExp(re.source, "g"))];
  return found.length ? found[found.length - 1][1] : null;
}

/** Removes "TODO…" up to the end of each line (for text files, where the TODO notes are not code comments). */
function noTodo(text: string): string {
  return text.replace(/TODO.*$/gm, "");
}

/** Lines under a markdown heading (## Heading …) up to the next heading, or null when the heading is missing. */
function mdSection(text: string, heading: RegExp): string | null {
  const lines = text.split(/\r?\n/);
  const start = lines.findIndex((l) => /^#{1,3}\s/.test(l) && heading.test(l.replace(/^#{1,3}\s*/, "")));
  if (start < 0) return null;
  const out: string[] = [];
  for (const l of lines.slice(start + 1)) {
    if (/^#{1,3}\s/.test(l)) break;
    out.push(l);
  }
  return out.join("\n");
}

/** A section that exists, has real content and no TODO left. */
function filled(section: string | null): section is string {
  return section !== null && section.trim().length > 0 && !/TODO/.test(section);
}

/** Bullet items in a markdown section ("- x" or "- [ ] x"). */
function bullets(section: string): string[] {
  return section
    .split("\n")
    .map((l) => l.match(/^\s*[-*]\s*(?:\[[ xX]?\]\s*)?(.*\S)\s*$/)?.[1] ?? "")
    .filter((s) => s.length > 0);
}

const words = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;

/* ---------- 2-1: API keys ---------- */

const NO_KEYS: RegExp[] = [
  /\bsk-[A-Za-z0-9_-]{10,}/,
  /api[_-]?key\s*[:=]/i,
  /\bBearer\s+[A-Za-z0-9._-]{8,}/,
  /AIza[0-9A-Za-z_-]{20,}/,
  /x-api-key/i,
  /api\.openai\.com|api\.anthropic\.com|generativelanguage\.googleapis\.com/i,
];

/* ---------- 2-3: error messages ---------- */

const TECH_WORDS = /\b\d{3}\b|exception|status|https?\b|json|\bnull\b|\bnil\b|stack|timeout|\\\(|\$\{?\w/i;

function friendlySection(code: string): string {
  return between(code, /friendlyMessage/, /shouldRetry/);
}

function friendlyMessagesOk(code: string): boolean {
  const all = literals(friendlySection(code));
  const messages = all.filter((s) => /\s/.test(s.trim()));
  if (all.some((s) => s.trim() === "")) return false;
  return messages.length >= 3 && messages.every((m) => m.length <= 120 && !TECH_WORDS.test(m));
}

function rateLimitDiffers(code: string): boolean {
  const sec = friendlySection(code);
  const a = messageAfter(sec, /429/);
  const b = messageAfter(sec, /\b5\d\d\b/);
  return !!a && !!b && a !== b;
}

function retrySection(code: string): string {
  return after(code, /shouldRetry/);
}

const BLANKET_SERVER_TRUE = /server\w{0,40}['"]?(?:\([^)]*\))?\s*(?:->|=>|:)\s*(?:return\s+)?true\b/i;

function retryRulesOk(code: string): boolean {
  const sec = retrySection(code);
  const fiveHundreds = /\b500\b[\s\S]*?\b(599|600)\b/.test(sec) || /~?\/\s*100\s*==\s*5\b/.test(sec);
  return (
    /timed_?out/i.test(sec) &&
    /\b429\b/.test(sec) &&
    fiveHundreds &&
    !/badOutput['"]?(?:\(\))?\s*(?:->|=>|:)\s*(?:return\s+)?true\b/i.test(sec) &&
    !BLANKET_SERVER_TRUE.test(sec)
  );
}

function noRetryFor4xx(code: string): boolean {
  const sec = retrySection(code);
  return (
    /\b429\b/.test(sec) &&
    !BLANKET_SERVER_TRUE.test(sec) &&
    !/>=?\s*(?:4[0-2]\d|3\d\d)\b/.test(sec) &&
    !/\b4\d\d\s*(?:\.\.\.?|\.\.<|until)/.test(sec)
  );
}

/* ---------- 3-1: chooseEngine ---------- */

type EngineValue = { at: number; cloud: boolean };

function engineBody(code: string): string {
  return after(code, /chooseEngine/);
}

function engineValues(body: string): EngineValue[] {
  return [...body.matchAll(/(?<![\w])(?:Engine)?\.?['"]?(on_?device|cloud)\b/gi)].map((m) => ({
    at: m.index ?? 0,
    cloud: m[1].toLowerCase() === "cloud",
  }));
}

/** For each match of `re`, the next engine value after it: "cloud", "device" or null. */
function leadsTo(body: string, re: RegExp): { at: number; to: "cloud" | "device" | null }[] {
  const values = engineValues(body);
  return [...body.matchAll(new RegExp(re.source, re.flags.includes("g") ? re.flags : re.flags + "g"))].map((m) => {
    const at = m.index ?? 0;
    const next = values.find((v) => v.at >= at + m[0].length);
    return { at, to: next ? (next.cloud ? "cloud" : "device") : null };
  });
}

function firstCloud(body: string): number {
  return engineValues(body).find((v) => v.cloud)?.at ?? Infinity;
}

/** A "guard" (negative check → on-device, before any cloud) or a "gate" (positive check → cloud). */
function engineRule(code: string, guard: RegExp, gate: RegExp): boolean {
  const body = engineBody(code);
  const cloudAt = firstCloud(body);
  const guarded = leadsTo(body, guard).some((g) => g.to === "device" && g.at < cloudAt);
  const gated = leadsTo(body, gate).some((g) => g.to === "cloud");
  return guarded || gated;
}

const offlineOk = (code: string) =>
  engineRule(
    code,
    /!\s*(?:request\.)?isOnline\b|isOnline\s*==\s*false|guard\s+(?:request\.)?isOnline\b/,
    /(?<!!\s*(?:request\.)?)\bisOnline\b(?!\s*==\s*false)/,
  );

const privateOk = (code: string) =>
  engineRule(
    code,
    /(?<!!\s*(?:request\.)?)\bcontainsPrivateData\b(?!\s*==\s*false)|guard\s+!\s*(?:request\.)?containsPrivateData\b/,
    /!\s*(?:request\.)?containsPrivateData\b|containsPrivateData\s*==\s*false/,
  );

function cloudOnlyWhenAllowed(code: string): boolean {
  const body = engineBody(code);
  if (firstCloud(body) === Infinity) return false;
  if (!/[.'"]chat\b/i.test(body) || !/[.'"]write\b/i.test(body)) return false;
  return engineRule(
    code,
    /!\s*(?:request\.)?userAllowsCloud\b|userAllowsCloud\s*==\s*false|guard\s+(?:request\.)?userAllowsCloud\b/,
    /(?<!!\s*(?:request\.)?)\buserAllowsCloud\b(?!\s*==\s*false)/,
  );
}

function defaultOnDevice(code: string): boolean {
  const values = engineValues(engineBody(code));
  return values.length > 0 && !values[values.length - 1].cloud;
}

/* ---------- 3-2: consent ---------- */

/** Both buttons exist and look alike (same button type), or are given the same width. */
function sameButtons(code: string, buttonRe: RegExp): boolean {
  const allow = /["'>]\s*Allow\s*["'<]/;
  const notNow = /["'>]\s*Not now\s*["'<]/i;
  if (!allow.test(code) || !notNow.test(code)) return false;
  const a = lastBefore(code, allow, buttonRe);
  const b = lastBefore(code, notNow, buttonRe);
  if (!a || !b) return false;
  return a === b || /weight\(|fillMaxWidth|Expanded|double\.infinity|minimumSize|flex\s*:\s*1/.test(code);
}

/* ---------- 3-3: tests ---------- */

const TEST_COUNT: Record<"ios" | "android" | "flutter" | "rn", RegExp> = {
  ios: /@Test\b|func\s+test\w+\s*\(/,
  android: /@Test\b/,
  flutter: /\btest(?:Widgets)?\s*\(\s*['"]/,
  rn: /\b(?:test|it)\s*\(\s*['"`]/,
};

const NULL_EXPECT: Record<"ios" | "android" | "flutter" | "rn", RegExp> = {
  ios: /==\s*nil|XCTAssertNil\(/,
  android: /assertNull\(|==\s*null/,
  flutter: /\bisNull\b|equals\(\s*null\s*\)/,
  rn: /toBeNull\(\)|toBeUndefined\(\)|toBe\(\s*null\s*\)|toBeFalsy\(\)/,
};

const EMPTY_LIST = /\\?["']tasks\\?["']\s*:\s*\[\s*\]/;
const ZERO_MINUTES = /\\?["']minutes\\?["']\s*:\s*0\b/;
const BAD_TEST_NAME = /func\s+test\d*\s*\(|fun\s+test\d*\s*\(|\b(?:test|it)\s*\(\s*['"`]test\s*\d*['"`]/i;

function hasExtraField(code: string): boolean {
  const keys = [...code.matchAll(/\\?["'](\w+)\\?["']\s*:/g)].map((m) => m[1]);
  return keys.some((k) => !["tasks", "title", "minutes"].includes(k));
}

function testsComplete(p: "ios" | "android" | "flutter" | "rn") {
  return (raw: string) => !/TODO/.test(raw) && count(stripComments(raw), TEST_COUNT[p]) >= 5;
}

/* ---------- 4-2: release settings ---------- */

const PLACEHOLDER_ID = /\b(?:example|yourname|yourapp|myapp|my_app|my_ai_app|company)\b/i;
const idOk = (id: string | undefined | null) =>
  !!id && /^[a-z][a-z0-9_]*(?:\.[a-z0-9_-]+)+$/i.test(id) && !PLACEHOLDER_ID.test(id);

function idsIn(text: string): string[] {
  const re =
    /(?:bundle\s*id(?:entifier)?|CFBundleIdentifier|PRODUCT_BUNDLE_IDENTIFIER|applicationId|app\s*id|package)(?:<\/key>)?\s*[:=]?\s*(?:<string>)?\s*["']?([A-Za-z][\w-]*(?:\.[\w-]+)+)/gi;
  return [...text.matchAll(re)].map((m) => m[1]);
}

/** A plain-words camera message: a few words, and it says what the user gets. */
function messageOk(m: string | undefined | null): boolean {
  if (!m) return false;
  const t = m.trim();
  return t.length >= 20 && words(t) >= 4 && /\b(?:so|to|lets?|helps?|can|for)\b/i.test(t) && !/TODO/.test(t);
}

const VERSION_100 = /(?:\bVersion|CFBundleShortVersionString|MARKETING_VERSION)(?:<\/key>)?\s*[:=]?\s*(?:<string>)?\s*["']?1\.0\.0\b/i;
const BUILD_1 = /(?:\bBuild(?:\s*number)?|CFBundleVersion|CURRENT_PROJECT_VERSION)(?:<\/key>)?\s*[:=]?\s*(?:<string>)?\s*["']?1\b(?![.\d])/i;

/* ---------- 4-1 / 4-3: text checks ---------- */

function goalOk(raw: string): boolean {
  const sec = mdSection(raw, /^Goal\b/i);
  if (!filled(sec)) return false;
  const text = sec.split("\n").map((l) => l.trim()).filter(Boolean).join(" ").replace(/^["']|["']$/g, "");
  const sentences = text.split(/[.!?](?:\s|$)/).filter((s) => s.trim().length > 0);
  return text.length >= 15 && text.length <= 250 && words(text) >= 5 && sentences.length === 1;
}

function doneWhenOk(raw: string): boolean {
  const sec = mdSection(raw, /^Done when/i);
  if (!filled(sec)) return false;
  const items = bullets(sec);
  const vague = /^(?:it\s+)?(?:works|is good|looks good|is fast|is better|is done|done)(?:\s+well)?\.?$/i;
  return items.length >= 3 && items.every((i) => words(i) >= 3 && !vague.test(i));
}

function readmeIntroOk(raw: string): boolean {
  const lines = raw.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const title = lines[0] ?? "";
  const intro = lines.find((l) => !l.startsWith("#")) ?? "";
  return (
    /^#\s*\S/.test(title) &&
    !/TODO/.test(title) &&
    !/TODO/.test(intro) &&
    words(intro) >= 6 &&
    /\b(?:for|helps?|lets?)\b/i.test(intro)
  );
}

/* ---------- the rules ---------- */

/** Demo-mode rules per lesson id; index i matches lesson.lab.checks[i]. */
export const LAB_RULES: Record<string, CheckRules[]> = {
  /* 1-1 Welcome screen */
  "1-1": [
    // Title, subtitle and button appear top to bottom
    {
      ios: {
        all: [/VStack/, /Button/],
        test: (c) => inOrder(c, /"AppMind"/, /Learn mobile/i, /Get started/i),
        pass: "Found a VStack with the title, subtitle and button in order.",
        fail: "Put \"AppMind\", \"Learn mobile + AI\" and a \"Get started\" Button inside one VStack, in that order.",
      },
      android: {
        all: [/Column\s*\(/, /\w{0,40}Button\s*\(/],
        test: (c) => inOrder(c, /"AppMind"/, /Learn mobile/i, /Get started/i),
        pass: "Found a Column with the title, subtitle and button in order.",
        fail: "Put \"AppMind\", \"Learn mobile + AI\" and a \"Get started\" Button inside one Column, in that order.",
      },
      flutter: {
        all: [/Column\s*\(/, /\w{0,40}Button\s*\(/],
        test: (c) => inOrder(c, /['"]AppMind['"]/, /Learn mobile/i, /Get started/i),
        pass: "Found a Column with the title, subtitle and button in order.",
        fail: "Put 'AppMind', 'Learn mobile + AI' and a 'Get started' button in one Column's children, in that order.",
      },
      rn: {
        all: [/<View\b/, /<(?:Pressable|TouchableOpacity|TouchableHighlight|Button)\b/],
        test: (c) => inOrder(c, /AppMind/, /Learn mobile/i, /Get started/i),
        pass: "Found a View with the title, subtitle and button in order.",
        fail: "Put the \"AppMind\" title, the \"Learn mobile + AI\" subtitle and a \"Get started\" Pressable inside one View, in that order.",
      },
    },
    // There is even space between the pieces and padding around the edges
    {
      ios: {
        all: [/VStack\s*\([^)]*spacing\s*:\s*\d+/, /\.padding\(/],
        pass: "The VStack has spacing and there is .padding() around it.",
        fail: "Give the VStack spacing (VStack(spacing: 12)) and add .padding() around it.",
      },
      android: {
        any: [/spacedBy\(/, /Spacer\(/],
        all: [/padding\(/],
        pass: "The Column has even spacing and padding.",
        fail: "Add Modifier.padding(24.dp) and verticalArrangement = Arrangement.spacedBy(12.dp) to the Column.",
      },
      flutter: {
        all: [/SizedBox\(\s*height\s*:|\bspacing\s*:/, /Padding\(|padding\s*:/],
        pass: "There is space between the pieces and padding around them.",
        fail: "Wrap the Column in Padding(padding: EdgeInsets.all(24)) and put SizedBox(height: 12) between the pieces.",
      },
      rn: {
        all: [/\bgap\s*:|rowGap\s*:|margin(?:Top|Bottom|Vertical)\s*:/, /padding(?:Horizontal|Vertical)?\s*:/],
        pass: "The container has a gap between the pieces and padding.",
        fail: "Give the container style padding: 24 and gap: 12.",
      },
    },
    // The title uses a large bold system text style (not a fixed pixel size)
    {
      ios: {
        all: [/\.font\(\s*\.(?:largeTitle|title)\b/, /\.bold\(\)|\.fontWeight\(\s*\.(?:bold|heavy|black|semibold)\s*\)/],
        none: [/\.system\(\s*size\s*:/],
        pass: "The title uses a large system style and is bold.",
        fail: "Style the title with .font(.largeTitle) and .bold(), not a fixed size.",
      },
      android: {
        all: [/typography\.(?:display|headline|title)(?:Large|Medium|Small)/, /FontWeight\.(?:Bold|ExtraBold|Black|SemiBold)/],
        none: [/fontSize\s*=\s*\d+(?:\.\d+)?\.sp/],
        pass: "The title uses a MaterialTheme typography style and is bold.",
        fail: "Style the title with MaterialTheme.typography.headlineLarge and FontWeight.Bold, not a fixed sp size.",
      },
      flutter: {
        all: [/textTheme\.(?:display|headline|title)(?:Large|Medium|Small)/, /FontWeight\.(?:bold|w[6-9]00)/],
        none: [/fontSize\s*:\s*\d/],
        pass: "The title uses a textTheme style and is bold.",
        fail: "Style the title with Theme.of(context).textTheme.headlineLarge and FontWeight.bold, not a fixed fontSize.",
      },
      rn: {
        all: [/fontSize\s*:\s*(?:2[4-9]|[3-9]\d)\b/, /fontWeight\s*:\s*['"](?:bold|[6-9]00)['"]/],
        none: [/allowFontScaling\s*=\s*\{\s*false/],
        pass: "The title is large and bold, and it still grows with the user's text size.",
        fail: "Make the title big (fontSize around 34) and fontWeight 'bold', and don't turn off font scaling.",
      },
    },
    // The button is big enough to tap easily and has a clear label
    {
      ios: {
        all: [/Button/, /Get started/],
        any: [/\.buttonStyle\(\s*\.(?:borderedProminent|bordered)\s*\)/, /\.controlSize\(\s*\.(?:large|extraLarge)\s*\)/, /\.frame\([^)]*(?:minHeight|height|maxWidth)\s*:/],
        pass: "The \"Get started\" button has a bordered style, so it is easy to tap.",
        fail: "Give the \"Get started\" button .buttonStyle(.borderedProminent) so it has a big tap area.",
      },
      android: {
        all: [/\b(?:Button|FilledButton|ElevatedButton|OutlinedButton|FilledTonalButton)\s*\(/, /"Get started"/],
        pass: "Found a Material \"Get started\" button (it has a 48dp touch area).",
        fail: "Add Button(onClick = { }) { Text(\"Get started\") }.",
      },
      flutter: {
        all: [/\b(?:Filled|Elevated|Outlined)Button(?:\.\w+)?\s*\(/, /['"]Get started['"]/],
        pass: "Found a Material \"Get started\" button with a clear label.",
        fail: "Add FilledButton(onPressed: () {}, child: Text('Get started')).",
      },
      rn: {
        all: [/<(?:Pressable|TouchableOpacity|TouchableHighlight|Button)\b/, /Get started/],
        any: [/<Button\b[^>]*title=/, /(?:minHeight|height|padding(?:Vertical)?)\s*:\s*(?:1[2-9]|[2-9]\d)\b/],
        pass: "Found a \"Get started\" button with room to tap.",
        fail: "Add a Pressable \"Get started\" button with padding (or minHeight: 48) so it is easy to tap.",
      },
    },
  ],

  /* 1-2 Prompt box */
  "1-2": [
    // The counter updates on every key press
    {
      ios: {
        all: [/Text\([^\n]*text\.count/],
        pass: "A Text shows text.count, so it updates as you type.",
        fail: "Show the counter with Text(\"\\(text.count) / \\(limit)\").",
      },
      android: {
        all: [/Text\([^\n]*text\.length/],
        pass: "A Text shows text.length, so it updates as you type.",
        fail: "Show the counter with Text(\"${text.length} / $limit\").",
      },
      flutter: {
        all: [/Text\([^\n]*(?:_text|_controller\.text|text)\.length/],
        pass: "A Text shows the length, and setState runs on every change.",
        fail: "Show the counter with Text('${_text.length} / $_limit').",
      },
      rn: {
        all: [/text\.length\s*\}/],
        pass: "The counter shows text.length, so it updates as you type.",
        fail: "Show the counter with <Text>{text.length} / {LIMIT}</Text>.",
      },
    },
    // Send is disabled for empty or spaces-only text
    {
      ios: {
        all: [/trimmingCharacters\s*\(|\.trimmed\b|allSatisfy\s*[({][^)}]*isWhitespace/, /\.disabled\(/],
        pass: "canSend trims spaces, and the button uses .disabled.",
        fail: "Trim the text (trimmingCharacters(in: .whitespacesAndNewlines)) in canSend and add .disabled(!canSend).",
      },
      android: {
        all: [/isNotBlank\(\)|isBlank\(\)|trim\(\)\.isNotEmpty\(\)|trim\(\)\.isEmpty\(\)/, /enabled\s*=/],
        pass: "canSend uses isNotBlank(), and the button has enabled = canSend.",
        fail: "Use text.isNotBlank() in canSend and pass enabled = canSend to the Button.",
      },
      flutter: {
        all: [/\.trim\(\)\.is(?:Not)?Empty/, /onPressed\s*:[^\n]*\bnull\b/],
        pass: "_canSend trims the text, and onPressed is null when you can't send.",
        fail: "Use _text.trim().isNotEmpty in _canSend and set onPressed: _canSend ? _send : null.",
      },
      rn: {
        all: [/\.trim\(\)/, /disabled\s*=\s*\{/],
        pass: "canSend trims the text, and the button has disabled={!canSend}.",
        fail: "Use text.trim() in canSend and pass disabled={!canSend} to the Send button.",
      },
    },
    // Send is disabled and the counter turns red above 200 characters
    {
      ios: {
        all: [/count\s*(?:<=|<|>|>=)\s*(?:limit|20[01])\b/, /\.red\b/],
        pass: "canSend checks the limit and the counter turns red when over.",
        fail: "Check text.count <= limit in canSend and make the counter .red when it is over.",
      },
      android: {
        all: [/length\s*(?:<=|<|>|>=)\s*(?:limit|20[01])\b/, /colorScheme\.error|Color\.Red/],
        pass: "canSend checks the limit and the counter uses the error colour when over.",
        fail: "Check text.length <= limit in canSend and colour the counter with MaterialTheme.colorScheme.error when over.",
      },
      flutter: {
        all: [/length\s*(?:<=|<|>|>=)\s*(?:_limit|20[01])\b/, /Colors\.red|colorScheme\.error/],
        pass: "_canSend checks the limit and the counter turns red when over.",
        fail: "Check _text.length <= _limit in _canSend and make the counter Colors.red when over.",
      },
      rn: {
        all: [/length\s*(?:<=|<|>|>=)\s*(?:LIMIT|20[01])\b/, /\bred\b|crimson|#(?:f00|ff0000|d32f2f|b00020)\b/i],
        pass: "canSend checks the limit and the counter turns red when over.",
        fail: "Check text.length <= LIMIT in canSend and give the counter color: 'red' when over.",
      },
    },
    // After Send, the field is empty and "You sent: …" shows the text
    {
      ios: {
        all: [/lastSent\s*=\s*text\b/, /You sent/],
        any: [/(?<!var\s+)\btext\s*=\s*""/, /text\.removeAll\(\)/],
        pass: "Send saves the text to lastSent, clears the field and shows \"You sent\".",
        fail: "In the Send action set lastSent = text, then text = \"\", and show \"You sent: \\(lastSent)\".",
      },
      android: {
        all: [/lastSent\s*=\s*text\b/, /\btext\s*=\s*""/, /You sent/],
        pass: "Send saves the text to lastSent, clears the field and shows \"You sent\".",
        fail: "In onClick set lastSent = text, then text = \"\", and show \"You sent: $lastSent\".",
      },
      flutter: {
        all: [/_lastSent\s*=\s*_?(?:text|controller\.text)\b/, /_controller\.clear\(\)|_controller\.text\s*=\s*''/, /You sent/],
        pass: "_send saves the text, clears the controller and shows \"You sent\".",
        fail: "In _send, set _lastSent = _text, call _controller.clear(), and show 'You sent: $_lastSent'.",
      },
      rn: {
        all: [/setLastSent\(\s*text\s*\)/, /setText\(\s*(?:''|""|``)\s*\)/, /You sent/],
        pass: "Send saves the text, clears the field and shows \"You sent\".",
        fail: "In onPress call setLastSent(text), then setText(''), and show \"You sent: {lastSent}\".",
      },
    },
  ],

  /* 1-3 Lesson list */
  "1-3": [
    // All 3 lessons show in a scrolling list with their minutes
    {
      ios: {
        all: [/\bList\s*\(\s*lessons|ForEach\s*\(\s*lessons/, /\.minutes\b/],
        pass: "A List shows every lesson with its minutes.",
        fail: "Use List(lessons) { lesson in … } and show \"\\(lesson.minutes) min\" in each row.",
      },
      android: {
        all: [/LazyColumn/, /\bitems\s*\(\s*(?:items\s*=\s*)?lessons/, /\.minutes\b/],
        pass: "A LazyColumn shows every lesson with its minutes.",
        fail: "Use LazyColumn { items(lessons) { … } } and show \"${it.minutes} min\" in each row.",
      },
      flutter: {
        all: [/ListView(?:\.builder|\.separated)?\s*\(/, /(?<!this)\.minutes\b/],
        pass: "A ListView shows every lesson with its minutes.",
        fail: "Use ListView.builder with itemCount: lessons.length and show '${lesson.minutes} min' in each ListTile.",
      },
      rn: {
        any: [/<FlatList\b[\s\S]*?data\s*=\s*\{\s*lessons/, /<ScrollView\b[\s\S]*?lessons\.map\(/],
        all: [/\.minutes\b|\{\s*minutes\s*\}/],
        pass: "A FlatList shows every lesson with its minutes.",
        fail: "Use <FlatList data={lessons} … /> and show {item.minutes} min in each row.",
      },
    },
    // Done lessons show a check mark
    {
      ios: {
        all: [/\.done\b/, /checkmark|✓|✔/],
        pass: "Rows show a checkmark when the lesson is done.",
        fail: "Show Image(systemName: \"checkmark\") when lesson.done is true.",
      },
      android: {
        all: [/\.done\b/, /Icons\.\w+\.(?:Check\w{0,40}|Done\w{0,40}|TaskAlt)|✓|✔/],
        pass: "Rows show a check icon when the lesson is done.",
        fail: "Show Icon(Icons.Default.Check, …) when it.done is true.",
      },
      flutter: {
        all: [/(?<!this)\.done\b/, /Icons\.(?:check\w{0,40}|done\w{0,40}|task_alt)|✓|✔/],
        pass: "Rows show a check icon when the lesson is done.",
        fail: "Add trailing: lesson.done ? const Icon(Icons.check) : null to the ListTile.",
      },
      rn: {
        all: [/\.done\b|\bdone\s*(?:\?|&&)/, /✓|✔|check/i],
        pass: "Rows show a check mark when the lesson is done.",
        fail: "Show \"✓\" in the row when item.done is true.",
      },
    },
    // Each item has a stable id (not the array index)
    {
      ios: {
        any: [/(?:List|ForEach)\s*\(\s*lessons\s*\)/, /(?:List|ForEach)\s*\(\s*lessons\s*,\s*id\s*:\s*\\\.id\b/],
        none: [/\.indices\b/, /\.enumerated\(\)/],
        pass: "The list uses each lesson's id (LessonItem is Identifiable).",
        fail: "Pass the lessons straight to List(lessons): LessonItem is Identifiable, so it uses the id. Don't loop over indices.",
      },
      android: {
        all: [/key\s*=\s*\{\s*(?:\w+\s*->\s*)?\w+\.id\s*\}/],
        none: [/itemsIndexed/, /key\s*=\s*\{\s*index\b/],
        pass: "items() uses key = { it.id }.",
        fail: "Give items() a stable key: items(lessons, key = { it.id }).",
      },
      flutter: {
        all: [/(?:Value|Object)Key\s*\(\s*\w+\.id\s*\)/],
        none: [/(?:Value|Object)Key\s*\(\s*(?:index|i)\s*\)/],
        pass: "Each row has a ValueKey made from the lesson id.",
        fail: "Give each ListTile key: ValueKey(lesson.id), not the index.",
      },
      rn: {
        any: [/keyExtractor\s*=\s*\{[^}]*\.id\b/, /\bkey\s*=\s*\{\s*\w+\.id\s*\}/],
        none: [/keyExtractor\s*=\s*\{[^}]*\bindex\b/, /\bkey\s*=\s*\{\s*(?:i|index|idx)\s*\}/],
        pass: "The list uses keyExtractor with the lesson id.",
        fail: "Add keyExtractor={(l) => l.id} to the FlatList. Don't use the index.",
      },
    },
    // Tapping a row opens the detail screen, and back returns to the list
    {
      ios: {
        all: [/Navigation(?:Stack|View|SplitView)/, /NavigationLink/, /LessonDetailView\s*\(\s*lesson\s*:/, /"Start"/],
        pass: "Rows are NavigationLinks inside a NavigationStack, so back works. Tap through it in the preview to be sure.",
        fail: "Wrap the list in a NavigationStack, make rows NavigationLinks to LessonDetailView(lesson:), and add a \"Start\" button there.",
      },
      android: {
        all: [/\bnav\w{0,40}\.navigate\s*\(/, /arguments|toRoute/, /"Start"/],
        pass: "Rows navigate to the detail route, which reads the id. Back works through NavHost. Try it on a device to be sure.",
        fail: "Make each row clickable { nav.navigate(\"lesson/${it.id}\") } and read the id in the detail route to show a \"Start\" Button.",
      },
      flutter: {
        all: [/Navigator\.(?:of\(context\)\.)?push|context\.(?:push|go)\s*\(/, /LessonDetailScreen\s*\(\s*lesson\s*:/, /['"]Start['"]/, /onTap\s*:/],
        pass: "onTap pushes LessonDetailScreen, so back pops it. Tap through it in the app to be sure.",
        fail: "In onTap, call Navigator.push with LessonDetailScreen(lesson: lesson), and add a 'Start' button on the detail screen.",
      },
      rn: {
        all: [/<Link\b|router\.push\s*\(|navigation\.navigate\s*\(/, /useLocalSearchParams|route\.params/, /["'>]\s*Start\s*["'<]/],
        pass: "Rows link to /lesson/[id], which reads the id. Back works through the stack. Try it in the app to be sure.",
        fail: "Wrap each row in <Link href={`/lesson/${item.id}`} asChild>, and in [id].tsx read the id with useLocalSearchParams and show a \"Start\" button.",
      },
    },
  ],

  /* 2-1 Ask AI */
  "2-1": [
    // The button is disabled while loading and when the question is empty
    {
      ios: {
        all: [/\.disabled\(/, /isLoading\s*\|\||\|\|\s*isLoading|isLoading\s*&&|!isLoading/, /question[^\n]*\.isEmpty|question\.trimmingCharacters/],
        pass: "The Ask button is disabled while loading or when the question is empty.",
        fail: "Add .disabled(isLoading || question.trimmingCharacters(in: .whitespaces).isEmpty) to the Ask button.",
      },
      android: {
        all: [/enabled\s*=/, /!\s*isLoading|isLoading\s*==\s*false/, /question\.(?:isNotBlank|isBlank|isNotEmpty|isEmpty)\(\)|question\.trim\(\)\.is(?:Not)?Empty\(\)/],
        pass: "The Ask button is only enabled when not loading and the question is not blank.",
        fail: "Add enabled = !isLoading && question.isNotBlank() to the Button.",
      },
      flutter: {
        all: [/onPressed\s*:[^\n]*\bnull\b/, /_loading\s*(?:\|\||\?)|!_loading/, /\.text\.(?:trim\(\)\.)?is(?:Not)?Empty|_question\.(?:trim\(\)\.)?is(?:Not)?Empty/],
        pass: "onPressed is null while loading or when the question is empty.",
        fail: "Set onPressed: _loading || _controller.text.trim().isEmpty ? null : _ask.",
      },
      rn: {
        all: [/disabled\s*=\s*\{[^}]*loading/, /disabled\s*=\s*\{[^}]*(?:trim\(\)|question\s*===?\s*''|!question\b)/],
        pass: "The Ask button is disabled while loading or when the question is empty.",
        fail: "Add disabled={loading || !question.trim()} to the Ask button.",
      },
    },
    // A spinner shows while waiting
    {
      ios: {
        all: [/ProgressView\s*\(/, /if\s+isLoading\b|isLoading\s*\?/],
        pass: "A ProgressView shows while isLoading is true.",
        fail: "Add if isLoading { ProgressView() } under the button.",
      },
      android: {
        all: [/(?:Circular|Linear)ProgressIndicator\s*\(/, /if\s*\(\s*isLoading\s*\)/],
        pass: "A progress indicator shows while isLoading is true.",
        fail: "Add if (isLoading) CircularProgressIndicator() under the button.",
      },
      flutter: {
        all: [/(?:Circular|Linear)ProgressIndicator\s*\(/, /if\s*\(\s*_loading\s*\)|_loading\s*\?/],
        pass: "A progress indicator shows while _loading is true.",
        fail: "Add if (_loading) const CircularProgressIndicator() to the children.",
      },
      rn: {
        all: [/<ActivityIndicator\b/, /loading\s*(?:&&|\?)/],
        pass: "An ActivityIndicator shows while loading.",
        fail: "Add {loading && <ActivityIndicator />} under the button.",
      },
    },
    // Success shows the reply; failure shows a friendly message
    {
      ios: {
        all: [/try\s+await\s+askAI\s*\(/, /\bcatch\b/, /went wrong/i, /Text\(\s*reply\b/, /Text\(\s*errorText\b/],
        pass: "The reply shows on success and a friendly message on failure.",
        fail: "Call try await askAI(question) in do/catch, set errorText = \"Something went wrong. Please try again.\" in catch, and show Text(reply) and Text(errorText).",
      },
      android: {
        all: [/askAI\s*\(\s*question/, /\bcatch\b/, /went wrong/i, /Text\(\s*(?:text\s*=\s*)?reply\b/, /Text\([^\n]*errorText/],
        pass: "The reply shows on success and a friendly message on failure.",
        fail: "Call askAI(question) in try/catch, set errorText = \"Something went wrong. Please try again.\" in catch, and show both texts.",
      },
      flutter: {
        all: [/await\s+askAI\s*\(/, /\bcatch\b/, /went wrong/i, /Text\(\s*_reply\b/, /Text\(\s*_error\b/],
        pass: "The reply shows on success and a friendly message on failure.",
        fail: "Call await askAI(…) in try/catch, set _error = 'Something went wrong. Please try again.' in catch, and show Text(_reply) and Text(_error).",
      },
      rn: {
        all: [/await\s+askAI\s*\(/, /\bcatch\b/, /went wrong/i, /\{\s*reply\s*\}/, /\{\s*error\s*\}/],
        pass: "The reply shows on success and a friendly message on failure.",
        fail: "Call await askAI(question) in try/catch, setError('Something went wrong. Please try again.') in catch, and show {reply} and {error}.",
      },
    },
    // The question stays in the field after an error so the user can retry
    {
      ios: {
        all: [/askAI\s*\(\s*question/],
        none: [/(?<!var\s+)\bquestion\s*=\s*""/, /question\.removeAll\(\)/],
        pass: "The question is never cleared, so it stays for a retry.",
        fail: "Call askAI(question) and don't clear question, so the user can tap Ask again.",
      },
      android: {
        all: [/askAI\s*\(\s*question/],
        none: [/\bquestion\s*=\s*""/],
        pass: "The question is never cleared, so it stays for a retry.",
        fail: "Call askAI(question) and don't set question = \"\", so the user can tap Ask again.",
      },
      flutter: {
        all: [/await\s+askAI\s*\(/],
        none: [/_controller\.clear\(\)/, /_controller\.text\s*=\s*['"]{2}/],
        pass: "The text field is never cleared, so the question stays for a retry.",
        fail: "Call askAI(_controller.text) and don't clear the controller, so the user can tap Ask again.",
      },
      rn: {
        all: [/askAI\s*\(\s*question/],
        none: [/setQuestion\(\s*(?:''|""|``)\s*\)/],
        pass: "The question is never cleared, so it stays for a retry.",
        fail: "Call askAI(question) and don't call setQuestion(''), so the user can tap Ask again.",
      },
    },
    // No API key appears anywhere in the app code
    {
      ios: {
        all: [/try\s+await\s+askAI\s*\(/],
        none: NO_KEYS,
        pass: "No API key found: the app only calls askAI(), your server.",
        fail: "Call askAI() from the app and keep API keys out of the code (they belong on your server).",
      },
      android: {
        all: [/askAI\s*\(\s*question/],
        none: NO_KEYS,
        pass: "No API key found: the app only calls askAI(), your server.",
        fail: "Call askAI() from the app and keep API keys out of the code (they belong on your server).",
      },
      flutter: {
        all: [/await\s+askAI\s*\(/],
        none: NO_KEYS,
        pass: "No API key found: the app only calls askAI(), your server.",
        fail: "Call askAI() from the app and keep API keys out of the code (they belong on your server).",
      },
      rn: {
        all: [/await\s+askAI\s*\(/],
        none: NO_KEYS,
        pass: "No API key found: the app only calls askAI(), your server.",
        fail: "Call askAI() from the app and keep API keys out of the code (they belong on your server).",
      },
    },
  ],

  /* 2-2 Stop button */
  "2-2": [
    // Words appear one by one while streaming
    {
      ios: {
        all: [/reply\s*\+=/, /Button\s*\(\s*"Stop"/],
        pass: "Each piece is still added to reply as it arrives, next to your new Stop button.",
        fail: "Keep adding each piece to reply as it arrives (reply += piece), and add a Stop button.",
      },
      android: {
        all: [/reply\s*\+=|reply\s*=\s*reply\s*\+/, /Text\(\s*"Stop"\s*\)/],
        pass: "Each piece is still added to reply as it arrives, next to your new Stop button.",
        fail: "Keep adding each piece to reply as it arrives (reply += it), and add a Stop button.",
      },
      flutter: {
        all: [/_reply\s*\+=/, /Text\(\s*['"]Stop['"]\s*\)/],
        pass: "Each piece is still added to _reply as it arrives, next to your new Stop button.",
        fail: "Keep adding each piece to _reply inside setState, and add a Stop button.",
      },
      rn: {
        all: [/setReply\(\s*\(?\s*\w+\s*\)?\s*=>\s*\w+\s*\+/, /title\s*=\s*["']Stop["']|>\s*Stop\s*</],
        pass: "Each piece is still added to the reply as it arrives, next to your new Stop button.",
        fail: "Keep adding each piece with setReply((r) => r + t), and add a Stop button.",
      },
    },
    // Ask is replaced by Stop while streaming
    {
      ios: {
        any: [/if\s+(?:isStreaming|streamTask\s*!=\s*nil)\s*\{\s*Button\s*\(\s*"Stop"/, /isStreaming\s*\?[^\n]*"Stop"/],
        pass: "While streaming, the Stop button shows in place of Ask.",
        fail: "Inside if isStreaming { }, add Button(\"Stop\") { stop() }.",
      },
      android: {
        any: [/if\s*\(\s*!?\s*(?:vm\.)?isStreaming\s*\)/, /when\s*\{?\s*\(?\s*(?:vm\.)?isStreaming/],
        all: [/"Stop"/, /"Ask"/],
        pass: "The screen shows Stop while streaming and Ask otherwise.",
        fail: "Use if (vm.isStreaming) { Button(onClick = { vm.stop() }) { Text(\"Stop\") } } else { …Ask… }.",
      },
      flutter: {
        any: [/_streaming\s*\?/, /if\s*\(\s*!?\s*_streaming\s*\)/],
        all: [/['"]Stop['"]/, /['"]Ask['"]/],
        pass: "The screen shows Stop while streaming and Ask otherwise.",
        fail: "Use _streaming ? FilledButton(onPressed: _stop, …'Stop'…) : FilledButton(onPressed: _start, …'Ask'…).",
      },
      rn: {
        any: [/\bstreaming\s*(?:\?|&&)/, /if\s*\(\s*!?\s*streaming\s*\)/],
        all: [/["']Stop["']|>\s*Stop\s*</],
        pass: "The screen shows Stop while streaming and Ask otherwise.",
        fail: "Use {streaming ? <Button title=\"Stop\" onPress={stop} /> : <Button title=\"Ask\" onPress={start} />}.",
      },
    },
    // Stop ends the stream and keeps the text so far, with " (stopped)"
    {
      ios: {
        all: [/streamTask\s*[?!]?\s*\.cancel\(\)/, /\(stopped\)/],
        test: (c) => count(c, /streamTask\s*=\s*nil/) >= 2 && count(c, /(?<!var\s+)\breply\s*=\s*""/) <= 1,
        pass: "stop() cancels the task, sets it to nil and adds \" (stopped)\" to the reply.",
        fail: "In stop(), call streamTask?.cancel(), set streamTask = nil and add \" (stopped)\" to reply (don't clear it).",
      },
      android: {
        all: [/job\s*[?!]*\s*\.cancel\(\)/, /\(stopped\)/],
        test: (c) => count(c, /isStreaming\s*=\s*false/) >= 2 && count(c, /(?<!var\s+)\breply\s*=\s*""/) <= 1,
        pass: "stop() cancels the job, sets isStreaming = false and adds \" (stopped)\".",
        fail: "In stop(), call job?.cancel(), set isStreaming = false and add \" (stopped)\" to reply (don't clear it).",
      },
      flutter: {
        all: [/\(stopped\)/],
        test: (c) => count(c, /_sub\s*[?!]?\s*\.cancel\(\)/) >= 2 && count(c, /_sub\s*=\s*null/) >= 2,
        pass: "_stop() cancels the subscription, sets it to null and adds \" (stopped)\".",
        fail: "In _stop(), call _sub?.cancel(), then in setState set _sub = null and add ' (stopped)' to _reply.",
      },
      rn: {
        all: [/controller\.current\s*[?!]?\s*\.abort\(\)/, /\(stopped\)/],
        test: (c) => count(c, /setStreaming\(\s*false\s*\)/) >= 2,
        pass: "stop() aborts the controller, sets streaming to false and adds \" (stopped)\".",
        fail: "In stop(), call controller.current?.abort(), setStreaming(false) and setReply((r) => r + ' (stopped)').",
      },
    },
    // Leaving the screen also cancels the stream
    {
      ios: {
        any: [/\.onDisappear\s*\{[^}]*(?:cancel|stop)\s*\(/, /\.onDisappear\s*\(\s*perform\s*:\s*\w+/],
        pass: "The stream is cancelled in .onDisappear when you leave the screen.",
        fail: "Add .onDisappear { streamTask?.cancel() } so leaving the screen stops the stream.",
      },
      android: {
        all: [/viewModelScope\.launch|onCleared\s*\(|DisposableEffect/, /job\s*[?!]*\s*\.cancel\(\)/],
        pass: "The stream runs in viewModelScope, which is cancelled when the screen goes away for good.",
        fail: "Keep the stream in viewModelScope.launch (or cancel the job in onCleared) and finish stop() first.",
      },
      flutter: {
        all: [/void\s+dispose\s*\(\s*\)\s*\{[^}]*_sub\s*[?!]?\s*\.cancel\(\)/],
        test: (c) => count(c, /_sub\s*[?!]?\s*\.cancel\(\)/) >= 2,
        pass: "dispose() cancels the subscription when the screen goes away.",
        fail: "Keep _sub?.cancel() in dispose() so leaving the screen stops the stream, and finish _stop() too.",
      },
      rn: {
        all: [/useEffect\s*\(\s*\(\s*\)\s*=>[\s\S]{0,200}?\.abort\(\)/],
        pass: "A useEffect cleanup aborts the stream when the screen goes away.",
        fail: "Add useEffect(() => () => controller.current?.abort(), []) so leaving the screen stops the stream.",
      },
    },
  ],

  /* 2-3 Error messages */
  "2-3": [
    // Every error kind returns a short, friendly message (no codes or technical words)
    {
      all: {
        test: friendlyMessagesOk,
        pass: "Every error has a short, plain message with no codes.",
        fail: "Give every error a short, kind message (no empty strings, no status codes or words like \"exception\").",
      },
    },
    // 429 and 500–599 have different messages
    {
      all: {
        test: rateLimitDiffers,
        pass: "429 and 5xx errors get different messages.",
        fail: "Check for 429 and for 500–599 separately in friendlyMessage, and give each its own message.",
      },
    },
    // shouldRetry is true for time-out, 429 and 5xx only
    {
      all: {
        test: retryRulesOk,
        pass: "shouldRetry handles the time-out, 429 and 500–599, and not bad output.",
        fail: "In shouldRetry, return true for the time-out, status 429 and status 500–599, and false for everything else.",
      },
    },
    // A 400 or 401 error is not retried
    {
      all: {
        test: noRetryFor4xx,
        pass: "Only 429 is retried among 4xx errors, so 400 and 401 are not.",
        fail: "Check for 429 exactly (status == 429), not all server errors or every status from 400 up.",
      },
    },
  ],

  /* 3-1 chooseEngine */
  "3-1": [
    // Offline always gives on-device
    {
      all: {
        test: offlineOk,
        pass: "Offline requests go to on-device before anything can pick the cloud.",
        fail: "First check if the request is offline (!request.isOnline) and return on-device.",
      },
    },
    // Private data always gives on-device, even for chat
    {
      all: {
        test: privateOk,
        pass: "Private data goes to on-device before the chat/write rule.",
        fail: "Before the chat/write rule, return on-device when request.containsPrivateData is true.",
      },
    },
    // Chat or write go to the cloud only when the user allowed it
    {
      all: {
        test: cloudOnlyWhenAllowed,
        pass: "Chat and write use the cloud only when userAllowsCloud is true.",
        fail: "Return cloud only when the kind is chat or write AND request.userAllowsCloud is true.",
      },
    },
    // The default (last line) is on-device
    {
      all: {
        test: defaultOnDevice,
        pass: "The last return is on-device.",
        fail: "End the function with on-device, so anything not covered stays on the phone.",
      },
    },
  ],

  /* 3-2 Consent sheet */
  "3-2": [
    // The sheet shows before the first AI request only
    {
      ios: {
        any: [/consent\s*==\s*"unknown"/, /case\s+"unknown"/],
        all: [/showSheet\s*=\s*true/],
        pass: "The sheet only opens while the choice is still \"unknown\".",
        fail: "In the Ask AI button, set showSheet = true only when consent == \"unknown\".",
      },
      android: {
        any: [/consent\s*==\s*"unknown"/, /"unknown"\s*->/],
        all: [/showDialog\s*=\s*true/],
        pass: "The dialog only opens while the choice is still \"unknown\".",
        fail: "In the Ask AI button, set showDialog = true only when consent == \"unknown\".",
      },
      flutter: {
        all: [/consent\s*==\s*['"]unknown['"]/, /showModalBottomSheet|showDialog/],
        test: (c) => count(c, /saveConsent\s*\(/) >= 2,
        pass: "The sheet only opens while the choice is unknown, and your choice is saved after it.",
        fail: "Keep the sheet inside if (consent == 'unknown') and save the answer with saveConsent(…) so it doesn't show again.",
      },
      rn: {
        any: [/consent\s*===?\s*['"]unknown['"]/, /case\s+['"]unknown['"]/],
        all: [/setShowSheet\(\s*true\s*\)/],
        pass: "The sheet only opens while the choice is still 'unknown'.",
        fail: "In onPress, call setShowSheet(true) only when consent === 'unknown'.",
      },
    },
    // It says what is sent, where it goes, and that it isn't used for training
    {
      all: {
        all: [
          /(?:text|what)\s+you\s+(?:type|write|enter)|your\s+(?:question|text|message|words|prompt)/i,
          /server|provider/i,
          /(?:\bnot|never|n't)\b[^"'\n]{0,40}\btrain/i,
        ],
        none: [/TODO/],
        pass: "The message says what is sent, where it goes, and that it isn't used for training.",
        fail: "Add a short text: the text you type goes to our server and our AI provider, and it isn't used to train AI.",
      },
    },
    // "Allow" and "Not now" are equally easy to tap
    {
      ios: {
        all: [/"Allow"/, /"Not now"/i, /Button/],
        pass: "Found both \"Allow\" and \"Not now\" buttons. Check in the preview that they are the same size.",
        fail: "Add two buttons, \"Allow\" and \"Not now\", with the same size and style.",
      },
      android: {
        test: (c) => sameButtons(c, /\b(\w{0,40}Button)\s*\(/),
        pass: "\"Allow\" and \"Not now\" use the same kind of button.",
        fail: "Add \"Allow\" and \"Not now\" as the same kind of button (for example two TextButtons).",
      },
      flutter: {
        test: (c) => sameButtons(c, /\b(\w{0,40}Button)(?:\.\w+)?\s*\(/),
        pass: "\"Allow\" and \"Not now\" use the same kind of button (or the same width).",
        fail: "Add 'Allow' and 'Not now' as the same kind of button, or give both the same width with Expanded.",
      },
      rn: {
        test: (c) => sameButtons(c, /<(Button|Pressable|Touchable\w{0,40})\b/),
        pass: "\"Allow\" and \"Not now\" use the same kind of button.",
        fail: "Add \"Allow\" and \"Not now\" as the same kind of button, like two <Button>s.",
      },
    },
    // The choice is saved and survives closing the app
    {
      ios: {
        all: [/consent\s*=\s*"allowed"/, /consent\s*=\s*"declined"/],
        pass: "Both buttons save to @AppStorage, which survives closing the app.",
        fail: "In the buttons set consent = \"allowed\" or consent = \"declined\" (@AppStorage saves it for you).",
      },
      android: {
        all: [/(?:save|putString)\([^)]*"allowed"/, /(?:save|putString)\([^)]*"declined"/],
        pass: "Both buttons call save(), which writes to SharedPreferences.",
        fail: "Call save(\"allowed\") from Allow and save(\"declined\") from Not now.",
      },
      flutter: {
        all: [/['"]allowed['"]/, /['"]declined['"]/],
        test: (c) => count(c, /saveConsent\s*\(/) >= 2,
        pass: "The answer is saved with saveConsent() to SharedPreferences.",
        fail: "After the sheet closes, call saveConsent(allowed == true ? 'allowed' : 'declined').",
      },
      rn: {
        all: [/save\(\s*['"]allowed['"]\s*\)/, /save\(\s*['"]declined['"]\s*\)/],
        pass: "Both buttons call save(), which writes to AsyncStorage.",
        fail: "Call save('allowed') from Allow and save('declined') from Not now.",
      },
    },
    // "Not now" keeps the app working with AI off
    {
      all: {
        all: [/AI is off/i],
        any: [/declined/, /allowed\s*==\s*false|!\s*allowed\b|allowed\s*!=\s*true/],
        pass: "When AI is declined, the app shows \"AI is off\" instead of stopping.",
        fail: "When consent is \"declined\", show \"AI is off. Turn it on in Settings.\"",
      },
    },
  ],

  /* 3-3 Unit tests */
  "3-3": [
    // There are at least 5 tests, each with a clear name
    {
      ios: {
        test: (c) => count(c, TEST_COUNT.ios) >= 5,
        none: [BAD_TEST_NAME],
        pass: "Found 5 or more tests with names.",
        fail: "Add @Test functions until you have at least 5, each named for what it checks (like rejectsBrokenJSON).",
      },
      android: {
        test: (c) => count(c, TEST_COUNT.android) >= 5,
        none: [BAD_TEST_NAME],
        pass: "Found 5 or more tests with names.",
        fail: "Add @Test functions until you have at least 5, each named for what it checks (like rejectsBrokenJson).",
      },
      flutter: {
        test: (c) => count(c, TEST_COUNT.flutter) >= 5,
        none: [BAD_TEST_NAME],
        pass: "Found 5 or more tests with names.",
        fail: "Add test('…', () { … }) blocks until you have at least 5, each with a clear name.",
      },
      rn: {
        test: (c) => count(c, TEST_COUNT.rn) >= 5,
        none: [BAD_TEST_NAME],
        pass: "Found 5 or more tests with names.",
        fail: "Add test('…', () => { … }) blocks until you have at least 5, each with a clear name.",
      },
    },
    // Broken JSON, an empty list and 0 minutes all expect nothing back
    {
      ios: {
        all: [EMPTY_LIST, ZERO_MINUTES],
        test: (c) => count(c, NULL_EXPECT.ios) >= 3,
        pass: "Tests for broken JSON, an empty list and 0 minutes all expect nil.",
        fail: "Add tests for broken JSON, {\"tasks\":[]} and \"minutes\":0 that each #expect(… == nil).",
      },
      android: {
        all: [EMPTY_LIST, ZERO_MINUTES],
        test: (c) => count(c, NULL_EXPECT.android) >= 3,
        pass: "Tests for broken JSON, an empty list and 0 minutes all expect null.",
        fail: "Add tests for broken JSON, {\"tasks\":[]} and \"minutes\":0 that each use assertNull(…).",
      },
      flutter: {
        all: [EMPTY_LIST, ZERO_MINUTES],
        test: (c) => count(c, NULL_EXPECT.flutter) >= 3,
        pass: "Tests for broken JSON, an empty list and 0 minutes all expect null.",
        fail: "Add tests for broken JSON, {\"tasks\":[]} and \"minutes\":0 that each expect(…, isNull).",
      },
      rn: {
        all: [EMPTY_LIST, ZERO_MINUTES],
        test: (c) => count(c, NULL_EXPECT.rn) >= 3,
        pass: "Tests for broken JSON, an empty list and 0 minutes all expect null.",
        fail: "Add tests for broken JSON, {\"tasks\":[]} and \"minutes\":0 that each expect(…).toBeNull().",
      },
    },
    // Extra fields still parse correctly
    {
      all: {
        test: hasExtraField,
        pass: "A test adds an extra field (like \"note\") to the JSON.",
        fail: "Add a test where a task has an extra field, like \"note\":\"hi\", and check it still parses.",
      },
    },
    // You ran the tests in your editor and they pass
    {
      ios: {
        raw: true,
        test: testsComplete("ios"),
        pass: "Your tests look complete. I can't run them here, so press Cmd+U in Xcode to be sure.",
        fail: "Finish all the tests and remove the TODO notes, then run them with Cmd+U in Xcode.",
      },
      android: {
        raw: true,
        test: testsComplete("android"),
        pass: "Your tests look complete. I can't run them here, so run ./gradlew test to be sure.",
        fail: "Finish all the tests and remove the TODO notes, then run them with ./gradlew test.",
      },
      flutter: {
        raw: true,
        test: testsComplete("flutter"),
        pass: "Your tests look complete. I can't run them here, so run flutter test to be sure.",
        fail: "Finish all the tests and remove the TODO notes, then run them with flutter test.",
      },
      rn: {
        raw: true,
        test: testsComplete("rn"),
        pass: "Your tests look complete. I can't run them here, so run npx jest to be sure.",
        fail: "Finish all the tests and remove the TODO notes, then run them with npx jest.",
      },
    },
  ],

  /* 4-1 Spec */
  "4-1": [
    // The goal is one clear sentence
    {
      all: {
        raw: true,
        test: goalOk,
        pass: "The goal is filled in as one sentence.",
        fail: "Replace the TODO under Goal with one clear sentence (at least 5 words).",
      },
    },
    // It says exactly what data is sent and where
    {
      all: {
        raw: true,
        test: (t) => {
          const sec = mdSection(t, /^Data/i);
          return filled(sec) && /sen[dt]/i.test(sec) && /server|\/api\/|cloud/i.test(sec);
        },
        pass: "\"Data and AI\" says what is sent and where it goes.",
        fail: "Fill in every TODO under \"Data and AI\": what runs on-device, what is sent, and to which server.",
      },
    },
    // It includes "no API keys in the app" and consent rules
    {
      all: {
        raw: true,
        test: (t) => {
          const sec = mdSection(t, /^Rules/i);
          return filled(sec) && /no\s+API\s+keys?/i.test(sec) && /consent/i.test(sec);
        },
        pass: "Rules keep \"no API keys in the app\" and consent, and your own rule is filled in.",
        fail: "Under Rules, keep \"No API keys in the app\" and the consent rule, and replace the last TODO with your own rule.",
      },
    },
    // Every "done when" item can be checked by hand
    {
      all: {
        raw: true,
        test: doneWhenOk,
        pass: "Every \"Done when\" item is a concrete thing you can check.",
        fail: "Under \"Done when\", write at least 3 items a person can check, each a few words long (no TODO, no \"it works\").",
      },
    },
    // It has an "out of scope" list
    {
      all: {
        raw: true,
        test: (t) => {
          const sec = mdSection(t, /^Out of scope/i);
          return filled(sec) && bullets(sec).length >= 1;
        },
        pass: "There is an \"Out of scope\" list.",
        fail: "Under \"Out of scope\", list at least one thing you won't build yet.",
      },
    },
  ],

  /* 4-2 Release settings */
  "4-2": [
    // The app id is your own reverse-domain id
    {
      ios: {
        raw: true,
        test: (t) => idsIn(noTodo(t)).some(idOk),
        pass: "Your bundle identifier is your own reverse-domain id.",
        fail: "Write your own Bundle Identifier, like com.yourname.notesai (not the example).",
      },
      android: {
        test: (c) => idOk(c.match(/applicationId\s*=?\s*["']([^"']*)["']/)?.[1]),
        pass: "applicationId is your own reverse-domain id.",
        fail: "Set applicationId to your own id, like \"com.yourname.notesai\" (not com.example).",
      },
      flutter: {
        raw: true,
        test: (t) => idsIn(noTodo(t)).some(idOk),
        pass: "Your app id is your own reverse-domain id.",
        fail: "Add your own app id, like applicationId = \"com.yourname.notesai\".",
      },
      rn: {
        raw: true,
        test: (t) =>
          idOk(t.match(/"bundleIdentifier"\s*:\s*"([^"]*)"/)?.[1]) && idOk(t.match(/"package"\s*:\s*"([^"]*)"/)?.[1]),
        pass: "bundleIdentifier and package are your own reverse-domain id.",
        fail: "Fill in \"bundleIdentifier\" and \"package\" with your own id, like com.yourname.notesai.",
      },
    },
    // Version is 1.0.0 and build number is 1
    {
      ios: {
        raw: true,
        test: (t) => VERSION_100.test(noTodo(t)) && BUILD_1.test(noTodo(t)),
        pass: "Version is 1.0.0 and build is 1.",
        fail: "Write Version: 1.0.0 and Build: 1 (without the TODO).",
      },
      android: {
        all: [/versionCode\s*=\s*1\b/, /versionName\s*=\s*"1\.0\.0"/],
        pass: "versionName is \"1.0.0\" and versionCode is 1.",
        fail: "Set versionCode = 1 and versionName = \"1.0.0\".",
      },
      flutter: {
        raw: true,
        test: (t) => /^\s*version\s*:\s*1\.0\.0\+1\b/m.test(noTodo(t)),
        pass: "version is 1.0.0+1 (version 1.0.0, build 1).",
        fail: "Set version: 1.0.0+1 in pubspec.yaml.",
      },
      rn: {
        raw: true,
        all: [/"version"\s*:\s*"1\.0\.0"/, /"buildNumber"\s*:\s*"1"/, /"versionCode"\s*:\s*1\b/],
        pass: "version is \"1.0.0\", buildNumber is \"1\" and versionCode is 1.",
        fail: "Set \"version\": \"1.0.0\", \"buildNumber\": \"1\" and \"versionCode\": 1.",
      },
    },
    // The camera message explains the benefit in plain words
    {
      ios: {
        raw: true,
        test: (t) => messageOk(noTodo(t).match(/NSCameraUsageDescription<\/key>\s*<string>([^<]*)<\/string>/)?.[1]),
        pass: "The camera message says what the user gets, in plain words.",
        fail: "Fill the NSCameraUsageDescription <string> with a plain reason, like \"Take a photo of a note so the AI can summarize it.\"",
      },
      android: {
        test: (c) =>
          [...literals(c), ...[...c.matchAll(/<string\b[^>]*>([^<]*)<\/string>/g)].map((m) => m[1])].some(
            (s) => /camera|photo|picture|scan|note/i.test(s) && messageOk(s),
          ),
        pass: "Found a plain camera message that says what the user gets.",
        fail: "Add a short camera message to show before asking, like \"Take a photo of a note so the AI can summarize it.\"",
      },
      flutter: {
        raw: true,
        test: (t) =>
          messageOk(noTodo(t).match(/NSCameraUsageDescription(?:<\/key>[\s#]*<string>|["']?\s*[:=]\s*)\s*["']?([^<"'\n]+)/)?.[1]),
        pass: "The camera message says what the user gets, in plain words.",
        fail: "Add NSCameraUsageDescription with a plain reason, like \"Take a photo of a note so the AI can summarize it.\"",
      },
      rn: {
        raw: true,
        test: (t) => messageOk(t.match(/"NSCameraUsageDescription"\s*:\s*"([^"]*)"/)?.[1]),
        pass: "The camera message says what the user gets, in plain words.",
        fail: "Fill \"NSCameraUsageDescription\" with a plain reason, like \"Take a photo of a note so the AI can summarize it.\"",
      },
    },
    // No permissions you don't use are listed
    {
      ios: {
        raw: true,
        test: (t) => {
          const x = t.replace(/<!--[\s\S]*?-->/g, "");
          return (
            /NSCameraUsageDescription<\/key>\s*<string>[^<]*\S[^<]*<\/string>/.test(x) &&
            !/<key>NS\w+UsageDescription<\/key>\s*<string>\s*<\/string>/.test(x)
          );
        },
        pass: "Only permissions with a real reason are listed.",
        fail: "Delete NSPhotoLibraryUsageDescription if you don't pick photos, and don't leave any message empty.",
      },
      android: {
        all: [/uses-permission[^>]*android\.permission\.CAMERA\b/],
        none: [/uses-permission[^>]*android\.permission\.(?!CAMERA\b|INTERNET\b)\w+/],
        pass: "Only CAMERA (and INTERNET) are listed.",
        fail: "In AndroidManifest.xml add only <uses-permission android:name=\"android.permission.CAMERA\" /> (and INTERNET).",
      },
      flutter: {
        raw: true,
        test: (t) => {
          const x = noTodo(t);
          return (
            /\bCAMERA\b|NSCameraUsageDescription/.test(x) &&
            !/android\.permission\.(?!CAMERA\b|INTERNET\b)\w+/.test(x) &&
            !/NS(?!Camera)\w+UsageDescription/.test(x)
          );
        },
        pass: "Only the camera (and internet) permissions are listed.",
        fail: "Add only the CAMERA permission (and INTERNET), and nothing you don't use.",
      },
      rn: {
        raw: true,
        all: [/"NSCameraUsageDescription"\s*:\s*"[^"]{10,}"/],
        none: [
          /"permissions"\s*:\s*\[[^\]]*"(?!(?:android\.permission\.)?(?:CAMERA|INTERNET)")[^"]+"/,
          /NS(?!Camera)\w+UsageDescription/,
        ],
        pass: "Only the camera permission is listed, and it has a message.",
        fail: "Keep only \"CAMERA\" in permissions and give NSCameraUsageDescription a real message.",
      },
    },
  ],

  /* 4-3 README */
  "4-3": [
    // The first line says who the app is for and what it does
    {
      all: {
        raw: true,
        test: readmeIntroOk,
        pass: "The README starts with the app name and one sentence on who it's for and what it does.",
        fail: "Replace the TODOs at the top: the app name, then one sentence like \"NotesAI helps students turn photos of notes into short summaries.\"",
      },
    },
    // It explains where the AI runs and what data is sent
    {
      all: {
        raw: true,
        test: (t) => {
          const sec = mdSection(t, /\bAI\b/);
          return filled(sec) && /on-?\s?device|cloud|server/i.test(sec) && /sen[dt]/i.test(sec);
        },
        pass: "\"The AI feature\" says where the AI runs and what data is sent.",
        fail: "Fill every TODO in \"The AI feature\": where it runs (on-device or cloud) and what data is sent.",
      },
    },
    // It shows how you tested (tests + eval pass rate)
    {
      all: {
        raw: true,
        test: (t) => {
          const sec = mdSection(t, /test/i);
          return filled(sec) && /\d+(?:\.\d+)?\s*%/.test(sec) && /test/i.test(sec);
        },
        pass: "\"How I tested it\" lists your tests and an eval pass rate.",
        fail: "Fill \"How I tested it\": your unit tests and the eval pass rate as a number, like 18/20 = 90%.",
      },
    },
    // It has a demo video or screenshots
    {
      all: {
        raw: true,
        test: (t) => {
          const sec = mdSection(t, /demo|screenshot/i);
          return filled(sec) && /https?:\/\/|\]\(|\.(?:png|jpe?g|gif|webp|mp4|mov)\b/i.test(sec);
        },
        pass: "The Demo section has a link or screenshots.",
        fail: "Under Demo, add a link to a short video or screenshot images (like ![Home](screens/home.png)).",
      },
    },
  ],
};
