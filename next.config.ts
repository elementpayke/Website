import type { NextConfig } from "next";

// Sent on every response. A full Content-Security-Policy is left out for now:
// the site relies on inline styles and scripts, so it needs nonces first.
const securityHeaders = [
  // Stop other sites from framing pages (clickjacking on the contact and careers forms).
  { key: "Content-Security-Policy", value: "frame-ancestors 'self'" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
  // Build-time flag: `VERCEL` is set on Vercel builds only.
  env: { BOTID_ENABLED: process.env.VERCEL ? "1" : "" },
  cacheComponents: false,
  experimental: {
    // Two root layouts ((site) in English, (fr) in French) need a global 404.
    globalNotFound: true,
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
