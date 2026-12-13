"use client";

import { PROFILE_KEY, type Profile } from "./profile";
import { useStored } from "./use-stored";

/** The learner's saved profile, or null before onboarding. Updates everywhere when changed. */
export function useProfile() {
  return useStored<Profile | null>(PROFILE_KEY, null);
}
