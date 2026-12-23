"use client";

import { PROFILE_KEY, type Platform, type Profile } from "./profile";
import { useStored } from "./use-stored";

/** The learner's saved profile, or null before onboarding. Updates everywhere when changed. */
export function useProfile() {
  return useStored<Profile | null>(PROFILE_KEY, null);
}

/** The platform someone picked while trying lessons without a plan (Flutter until they choose). */
export function useGuestPlatform() {
  return useStored<Platform>("appmind.guest.platform", "flutter");
}
