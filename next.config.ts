import type { NextConfig } from "next";

/** Security headers for every response. The microphone is allowed for this site only (speaking practice). */
const securityHeaders = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "microphone=(self), camera=(), geolocation=(), payment=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  experimental: {
    // Uploads through Server Actions: admin audio (max 4 MB) and learner
    // recordings (max 4 MB). Vercel rejects any request over 4.5 MB before it
    // reaches the app, so a higher limit here would not help in production.
    serverActions: { bodySizeLimit: "4.5mb" },
  },
  // Stroke data is read from node_modules at request time by /api/hanzi/[char].
  outputFileTracingIncludes: {
    "/api/hanzi/[char]": ["./node_modules/hanzi-writer-data/*.json"],
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
