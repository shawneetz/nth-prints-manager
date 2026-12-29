/**
 * next.js settings
 */

import type { NextConfig } from "next";

/**
 * extra addresses allowed to send forms, needed behind tailscale
 */
const hosts = (process.env.APP_HOSTS ?? "")
  .split(",")
  .map((host) => host.trim())
  .filter(Boolean);

/**
 * security headers for all pages
 * private links are hidden from search engines
 */
const config: NextConfig = {
  poweredByHeader: false,
  // stops next.js from generating agent files
  agentRules: false,
  experimental: {
    agentUpgrade: false,
    serverActions: { allowedOrigins: hosts, bodySizeLimit: "6mb" },
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "same-origin" },
        ],
      },
      {
        source: "/q/:path*",
        headers: [
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
        ],
      },
    ];
  },
};
export default config;
