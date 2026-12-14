import type { NextConfig } from "next";

/** Report-only baseline, based on what the pages load: Next inline bootstrap scripts and styles, same-origin API calls,
 *  GitHub avatars, and (server-side only today) api.github.com / Supabase. It reports violations without blocking, so it can be
 *  tightened later. Clickjacking protection is enforced separately below (frame-ancestors is ignored in report-only mode). */
const reportOnlyCsp = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://avatars.githubusercontent.com",
  "font-src 'self' data:",
  "connect-src 'self' https://api.github.com https://*.supabase.co",
  "form-action 'self' https://github.com",
  "base-uri 'self'",
  "object-src 'none'"
].join("; ");

const nextConfig: NextConfig = {
  typedRoutes: true,
  outputFileTracingRoot: process.cwd(),
  eslint: {
    ignoreDuringBuilds: true
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
          { key: "Content-Security-Policy-Report-Only", value: reportOnlyCsp },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" }
        ]
      },
      {
        source: "/reports/share",
        headers: [
          { key: "Cache-Control", value: "private, no-store" }
        ]
      }
    ];
  }
};

export default nextConfig;
