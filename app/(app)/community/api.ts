"use client";

// Small helpers shared by the community page parts.

import { useEffect } from "react";
import { useStored } from "@/lib/use-stored";

export const OWNED_KEY = "appmind.community.owned";
export const LIKED_KEY = "appmind.community.liked";
/** Random token that identifies this browser to the server (challenge, leaderboard, groups). */
export const MEMBER_KEY = "appmind.community.member";
/** true when the learner chose "Show me on the leaderboard". */
export const BOARD_KEY = "appmind.community.leaderboard";

export type CallResult<T> = { ok: true; data: T } | { ok: false; error: string };

export async function call<T>(payload: Record<string, unknown>): Promise<CallResult<T>> {
  try {
    const res = await fetch("/api/community", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) return { ok: false, error: data.error ?? "Something went wrong. Please try again." };
    return { ok: true, data: data as T };
  } catch {
    return { ok: false, error: "Couldn't reach the server. Check your connection." };
  }
}

function randomToken() {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** This browser's member token, created on first visit. "" until ready. */
export function useMemberToken() {
  const [token, setToken, loaded] = useStored<string>(MEMBER_KEY, "");
  useEffect(() => {
    if (loaded && !/^[A-Za-z0-9_-]{24,100}$/.test(token)) setToken(randomToken());
  }, [loaded, token, setToken]);
  return loaded && /^[A-Za-z0-9_-]{24,100}$/.test(token) ? token : "";
}

export function isReservedName(n: string) {
  return n.toLowerCase().replace(/\s+/g, "") === "appmindai";
}
