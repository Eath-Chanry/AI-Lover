"use client";

// Phone preview: really runs the learner's code where a browser can.
// - Flutter: an embedded DartPad (dartpad.dev). We send the code with DartPad's postMessage
//   handshake: DartPad posts {type: "ready"}, we reply {type: "sourceCode", sourceCode}.
//   DartPad embeds wait for the learner to press Run inside them.
// - React Native: an embedded Expo Snack (snack.expo.dev/embedded) with the code passed as the
//   documented `files` URL parameter; the web preview runs it.
// - Swift and Kotlin can't run in a browser: we say so and point to Xcode / Android Studio.
// The third-party embeds only load after the learner presses Run here.

import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@heroui/react";
import { ExternalLink, Maximize2, Minimize2, Play, Smartphone } from "lucide-react";
import { EDITORS } from "@/lib/curriculum";
import { PLATFORMS, type Platform } from "@/lib/profile";
import { CopyButton } from "./code-block";

/** Lessons whose lab has a screen to show (the others are plain functions, tests or text). */
const SCREEN_LABS = new Set(["1-1", "1-2", "1-3", "2-1", "2-2", "3-2"]);

export function hasPreview(lessonId: string | null, platform: Platform) {
  return (platform === "flutter" || platform === "rn") && (lessonId === null || SCREEN_LABS.has(lessonId));
}

/** Adds what DartPad needs to show a widget: the material import and a main() that shows the first public widget. */
export function flutterProgram(code: string): string {
  let out = code;
  if (!/package:flutter\/(material|widgets|cupertino)\.dart/.test(out)) out = `import 'package:flutter/material.dart';\n${out}`;
  if (/\bvoid\s+main\s*\(/.test(out)) return out;
  const widgets = [...out.matchAll(/class\s+([A-Za-z]\w*)\s+extends\s+(?:StatelessWidget|StatefulWidget)/g)].map((m) => m[1]);
  const pick = widgets.find((w) => !w.startsWith("_")) ?? widgets[0];
  if (!pick) return out;
  return `${out}\n\n// Added by AppMind so DartPad can show your widget.\nvoid main() => runApp(MaterialApp(debugShowCheckedModeBanner: false, home: Scaffold(body: SafeArea(child: ${pick}()))));\n`;
}

/** Builds the Expo Snack embed URL with the code as App.tsx (adds a default export if missing). */
export function snackUrl(code: string, name: string): string {
  let app = code;
  if (!/export\s+default\b/.test(app)) {
    const comp =
      app.match(/export\s+(?:function|const)\s+([A-Z]\w*)/)?.[1] ?? app.match(/function\s+([A-Z]\w*)\s*\(/)?.[1];
    if (comp) app += `\n\n// Added by AppMind so Snack can show your screen.\nexport default function App() {\n  return <${comp} />;\n}\n`;
  }
  const deps = Array.from(
    new Set(
      [...app.matchAll(/from\s+['"]([^'".][^'"]*)['"]/g)]
        .map((m) => m[1])
        .map((p) => (p.startsWith("@") ? p.split("/").slice(0, 2).join("/") : p.split("/")[0]))
        .filter((p) => p !== "react" && p !== "react-native"),
    ),
  );
  const params = new URLSearchParams({
    files: JSON.stringify({ "App.tsx": { type: "CODE", contents: app } }),
    name,
    platform: "web",
    supportedPlatforms: "web",
    preview: "true",
    theme: "light",
    hideQueryParams: "true",
  });
  if (deps.length) params.set("dependencies", deps.join(","));
  return `https://snack.expo.dev/embedded?${params.toString()}`;
}

export function PhonePreview({
  lessonId,
  title,
  platform,
  code,
  runToken,
  wide = false,
  onWide,
  previewable,
}: {
  lessonId: string | null;
  title: string;
  platform: Platform;
  code: string;
  /** Goes up each time the learner presses Run; loads (or reloads) the embed with the latest code. */
  runToken: number;
  /** Whether the panel uses a full row (Snack shows its phone only when it has room). */
  wide?: boolean;
  onWide?: (wide: boolean) => void;
  /** Overrides the per-lesson rule (used by the daily challenge). */
  previewable?: boolean;
}) {
  const [loadedCode, setLoadedCode] = useState<string | null>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const load = (text: string) => {
    setLoadedCode(text);
    if (platform === "rn") onWide?.(true);
  };
  const program = useMemo(() => (loadedCode !== null && platform === "flutter" ? flutterProgram(loadedCode) : ""), [loadedCode, platform]);

  // Run pressed in the console after this preview appeared: load the latest code.
  const seenToken = useRef(runToken);
  useEffect(() => {
    if (runToken !== seenToken.current) {
      seenToken.current = runToken;
      load(code);
    }
    // only when Run is pressed, not on every key press
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [runToken]);

  // DartPad handshake: when the embed says "ready", send the code. Also resend when the code changes.
  useEffect(() => {
    if (platform !== "flutter" || !program) return;
    const send = () => frame.current?.contentWindow?.postMessage({ type: "sourceCode", sourceCode: program }, "https://dartpad.dev");
    const onMessage = (e: MessageEvent) => {
      if (e.origin === "https://dartpad.dev" && e.data && typeof e.data === "object" && e.data.type === "ready") send();
    };
    window.addEventListener("message", onMessage);
    send(); // if DartPad is already open, this replaces the code
    return () => window.removeEventListener("message", onMessage);
  }, [platform, program]);

  const { name, lang } = PLATFORMS[platform];

  if (platform === "ios" || platform === "android") {
    return (
      <div className="flex flex-col items-center gap-3 text-center">
        <PhoneFrame>
          <div className="flex h-full flex-col items-center justify-center gap-3 p-4 text-sm text-muted">
            <Smartphone className="size-8" aria-hidden />
            <p>{lang} can&apos;t run in a web browser.</p>
          </div>
        </PhoneFrame>
        <p className="text-sm leading-relaxed text-muted">
          To see this screen, copy your code into {EDITORS[platform]} and run it on the{" "}
          {platform === "ios" ? "iPhone simulator (⌘R)" : "Android emulator (Shift+F10)"} or your own phone. &quot;Check my code&quot; still
          reads your code here.
        </p>
        <CopyButton text={code} />
      </div>
    );
  }

  if (!(previewable ?? hasPreview(lessonId, platform))) {
    return (
      <div className="flex flex-col gap-3 text-sm leading-relaxed text-muted">
        <p>This task has no screen to show: it&apos;s {lessonId && ["4-1", "4-2", "4-3"].includes(lessonId) ? "a written document" : "plain functions or tests"}.</p>
        <p>Use &quot;Check my code&quot; to have it read against the checklist, and run tests in {EDITORS[platform]}.</p>
      </div>
    );
  }

  if (loadedCode === null) {
    return (
      <div className="flex flex-col items-center gap-3 text-center">
        <PhoneFrame>
          <div className="flex h-full flex-col items-center justify-center gap-3 p-4 text-sm text-muted">
            <Play className="size-8" aria-hidden />
            <p>Press Run to try your {name} code for real.</p>
          </div>
        </PhoneFrame>
        <p className="text-xs leading-relaxed text-muted">
          {platform === "flutter"
            ? "Your code opens in DartPad, Dart's official online editor (dartpad.dev). Press Run inside it to build the app."
            : "Your code opens in Expo Snack (snack.expo.dev), which runs React Native in the browser."}{" "}
          Nothing loads from these sites until you press Run.
        </p>
        <Button size="sm" onPress={() => load(code)}>
          <Play className="size-4" aria-hidden />
          Run
        </Button>
      </div>
    );
  }

  const changed = loadedCode !== code;
  const widen = (
    <Button size="sm" variant="tertiary" onPress={() => onWide?.(!wide)} aria-pressed={wide}>
      {wide ? <Minimize2 className="size-4" aria-hidden /> : <Maximize2 className="size-4" aria-hidden />}
      {wide ? "Smaller" : "Wider"}
    </Button>
  );
  return (
    <div className="flex flex-col gap-2">
      {platform === "flutter" ? (
        <iframe
          ref={frame}
          title="DartPad running your Flutter code"
          src="https://dartpad.dev/?embed=true&theme=light&sdk=flutter&mode=flutter&panels=-console"
          className={`w-full rounded-2xl border border-separator bg-white ${wide ? "h-[640px]" : "h-[560px]"}`}
          allow="clipboard-read; clipboard-write"
        />
      ) : (
        <iframe
          title="Expo Snack running your React Native code"
          src={snackUrl(loadedCode, title)}
          className={`w-full rounded-2xl border border-separator bg-white ${wide ? "h-[640px]" : "h-[560px]"}`}
        />
      )}
      <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
        <span className="flex-1">
          {platform === "flutter" ? "Press Run inside DartPad. Errors show there too." : "Runs on Snack's web preview."}
          {changed && " Your code changed since it was loaded."}
        </span>
        {changed && (
          <Button size="sm" variant="secondary" onPress={() => setLoadedCode(code)}>
            Load my latest code
          </Button>
        )}
        {widen}
        {platform === "rn" && (
          <a href={snackUrl(loadedCode, title).replace("/embedded?", "/?")} target="_blank" rel="noreferrer" className="flex items-center gap-1 text-accent">
            Open in Snack <ExternalLink className="size-3.5" aria-hidden />
          </a>
        )}
      </div>
    </div>
  );
}

function PhoneFrame({ children }: { children: React.ReactNode }) {
  return (
    <div className="h-[340px] w-[180px] rounded-[34px] bg-[var(--code-bg)] p-2" aria-hidden>
      <div className="h-full rounded-[28px] bg-surface">{children}</div>
    </div>
  );
}
