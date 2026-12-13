"use client";

import { useEffect, useState } from "react";
import { Button, Spinner } from "@heroui/react";
import { Check } from "lucide-react";
import type { ChallengeState } from "@/lib/community-store";
import { CHALLENGE_RULES, challengeEndsAt, type Challenge } from "./challenges";

function left(ms: number) {
  if (ms <= 0) return "ending now";
  const min = Math.floor(ms / 60_000);
  const d = Math.floor(min / 1440);
  const h = Math.floor((min % 1440) / 60);
  const m = min % 60;
  if (d > 0) return `${d} ${d === 1 ? "day" : "days"} ${h} h left`;
  if (h > 0) return `${h} h ${m} min left`;
  return `${m} min left`;
}

/** Weekly challenge banner (dark card on the design). Joining is saved on the server. */
export function ChallengeCard({
  challenge,
  state,
  busy,
  onJoin,
  onLeave,
  onShare,
}: {
  challenge: Challenge;
  state: ChallengeState | null;
  busy: boolean;
  onJoin: () => void;
  onLeave: () => void;
  onShare: () => void;
}) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);
  const end = now ? challengeEndsAt(new Date(now)) : null;
  const sunday = now ? new Date(now).getDay() === 0 : false;
  const joined = Boolean(state?.joined);

  return (
    <section aria-labelledby="challenge-title" className="flex flex-wrap items-center gap-5 rounded-3xl bg-[#18181B] p-6 text-white">
      <div className="flex min-w-0 flex-[1_1_380px] flex-col gap-2">
        <span className="text-[13px] font-semibold text-[#FCD34D]">
          Weekly challenge · ends {sunday ? "tonight" : "Sunday"}
          {end && now ? <span className="font-normal text-[#FDE68A]"> · {left(end.getTime() - now)}</span> : null}
        </span>
        <h2 id="challenge-title" className="text-2xl font-bold leading-tight tracking-tight">{challenge.title}</h2>
        <p className="text-sm text-[#D4D4D8]">{challenge.detail}</p>
        <p className="text-sm text-[#D4D4D8]">{CHALLENGE_RULES}</p>
        <details className="text-sm text-[#D4D4D8]">
          <summary className="cursor-pointer font-medium text-white">Tip to get started</summary>
          <p className="mt-1">{challenge.tip}</p>
        </details>
      </div>
      <div className="flex flex-col items-start gap-2">
        {joined ? (
          <>
            <Button size="lg" onPress={onShare}>Share your result</Button>
            <span className="flex items-center gap-1.5 text-[13px] text-[#D4D4D8]">
              <Check className="size-4 text-[#86EFAC]" aria-hidden />
              You joined · {state!.count} {state!.count === 1 ? "learner" : "learners"} in
              <button type="button" onClick={onLeave} disabled={busy} className="ml-1 min-h-9 rounded-full px-2 underline hover:text-white">
                Leave
              </button>
            </span>
          </>
        ) : (
          <>
            <Button size="lg" onPress={onJoin} isDisabled={busy || !state}>
              {busy && <Spinner size="sm" color="current" />}
              Join challenge
            </Button>
            <span className="text-[13px] text-[#D4D4D8]" aria-live="polite">
              {state ? (state.count === 0 ? "Be the first to join" : `${state.count} ${state.count === 1 ? "learner has" : "learners have"} joined`) : " "}
            </span>
          </>
        )}
      </div>
    </section>
  );
}
