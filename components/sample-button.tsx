"use client";

import { useRouter } from "next/navigation";
import { loadSample } from "@/lib/sample";

/** Loads the sample learner (unless a real plan is saved) and opens a page. */
export function SampleButton({ className, to = "/dashboard", children }: { className?: string; to?: string; children: React.ReactNode }) {
  const router = useRouter();
  return (
    <button
      type="button"
      className={className}
      onClick={() => {
        loadSample();
        router.push(to);
      }}
    >
      {children}
    </button>
  );
}
