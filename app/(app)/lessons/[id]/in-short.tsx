"use client";

// Top of every lesson: the key idea in one or two sentences, and the four words to know,
// in plain English with an optional Khmer explanation. Reading this first makes the lesson easier.

import { useEffect, useState } from "react";
import { Volume2, VolumeX } from "lucide-react";
import { keyIdea } from "@/lib/curriculum";
import { KEY_WORDS } from "@/lib/key-words";
import { speak, stopSpeaking, useSettings } from "@/lib/settings";
import { useStored } from "@/lib/use-stored";

export function InShort({ lessonId }: { lessonId: string }) {
  const [settings] = useSettings();
  const [choice, setChoice] = useStored<boolean | null>("appmind.khmerWords", null);
  const [canSpeak, setCanSpeak] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const khmer = choice ?? settings.language === "km";
  const words = KEY_WORDS[lessonId] ?? [];

  useEffect(() => {
    setCanSpeak("speechSynthesis" in window);
    return stopSpeaking;
  }, []);

  function listen() {
    if (speaking) {
      stopSpeaking();
      setSpeaking(false);
      return;
    }
    const text = [`In short. ${keyIdea(lessonId)}`, "Words to know.", ...words.map((w) => `${w.term.replaceAll(" / ", ", or ")}. ${w.en}`)].join(" ");
    speak(text);
    setSpeaking(true);
    const timer = window.setInterval(() => {
      if (window.speechSynthesis.speaking || window.speechSynthesis.pending) return;
      window.clearInterval(timer);
      setSpeaking(false);
    }, 500);
  }

  const chip = "flex min-h-9 items-center gap-1.5 rounded-full bg-surface px-3 text-[13px] font-medium text-foreground hover:bg-default/60";
  return (
    <section aria-labelledby="in-short" className="flex flex-col gap-4 rounded-2xl bg-accent-soft p-4 md:p-5">
      <div className="flex flex-wrap items-center gap-2">
        <h2 id="in-short" className="flex-1 text-lg font-semibold text-accent-soft-foreground">In short</h2>
        {canSpeak && (
          <button type="button" onClick={listen} aria-pressed={speaking} className={chip}>
            {speaking ? <VolumeX className="size-4" aria-hidden /> : <Volume2 className="size-4" aria-hidden />}
            {speaking ? "Stop" : "Listen"}
          </button>
        )}
        <button type="button" lang="km" aria-pressed={khmer} aria-label={khmer ? "Hide Khmer meanings" : "Show Khmer meanings"} onClick={() => setChoice(!khmer)} className={`${chip} ${khmer ? "ring-2 ring-accent" : ""}`}>
          ខ្មែរ
        </button>
      </div>
      <p className="text-base leading-relaxed">{keyIdea(lessonId)}</p>
      <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
        {words.map((w) => (
          <div key={w.term}>
            <dt className="text-sm font-semibold">{w.term}</dt>
            <dd className="text-sm leading-relaxed text-foreground/80">{w.en}</dd>
            {khmer && <dd lang="km" className="text-sm leading-loose">{w.km}</dd>}
          </div>
        ))}
      </dl>
    </section>
  );
}
