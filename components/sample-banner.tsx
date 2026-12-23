"use client";

// Shown on every app page while the sample learner is loaded, so made-up data is never mistaken for real.

import { useRouter } from "next/navigation";
import { Eye } from "lucide-react";
import { clearSample, SAMPLE_KEY, type SampleState } from "@/lib/sample";
import { useStored } from "@/lib/use-stored";

export function SampleBanner() {
  const [sample] = useStored<SampleState | null>(SAMPLE_KEY, null);
  const router = useRouter();
  if (!sample) return null;
  return (
    <div role="status" className="flex flex-wrap items-center gap-x-4 gap-y-1 bg-warning-soft px-5 py-2 text-sm text-warning-soft-foreground">
      <Eye className="size-4 shrink-0" aria-hidden />
      <p className="min-w-0 flex-[1_1_260px]">
        <strong>Sample learner.</strong> The progress you see is made up so you can look around.
      </p>
      <button
        type="button"
        onClick={() => {
          clearSample();
          router.push("/onboarding");
        }}
        className="min-h-9 font-semibold underline underline-offset-4"
      >
        Leave the sample and make my own plan
      </button>
    </div>
  );
}
