import type { NextConfig } from "next";

// Security headers for every page and API route.
// - frame-ancestors / X-Frame-Options: other sites can't put AppMind inside a frame (clickjacking).
// - Permissions-Policy: only the microphone is allowed (voice input), and only for this site.
// The lesson page embeds DartPad / Expo Snack; that's allowed because these headers only
// control who can frame *us*, not which sites we frame.
const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "Content-Security-Policy", value: "frame-ancestors 'self'; base-uri 'self'; form-action 'self'; object-src 'none'" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "microphone=(self), camera=(), geolocation=(), payment=(), usb=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
