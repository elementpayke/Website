import type { NextConfig } from "next";

const nextConfig: NextConfig = {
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
