import type { NextConfig } from "next";

/**
 * R2 origin for CSP connect-src.
 * Only the origin (scheme + host) is used — the secret credentials stay server-only.
 */
function r2CspOrigin(): string {
  const endpoint = process.env.R2_ENDPOINT ?? "";
  if (!endpoint) return "";
  try {
    return new URL(endpoint).origin;
  } catch {
    return "";
  }
}

/**
 * Supabase HTTP + WSS origins for CSP connect-src.
 * The browser makes direct fetch/WebSocket calls to the Supabase project URL.
 */
function supabaseCspOrigins(): string[] {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  if (!url) return [];
  try {
    const origin = new URL(url).origin;
    // Also allow the WebSocket variant for Supabase Realtime.
    return [origin, origin.replace(/^https:/, "wss:")];
  } catch {
    return [];
  }
}

/**
 * Builds the Content-Security-Policy header value.
 *
 * Notes on 'unsafe-inline' usage:
 *   script-src: required by the THEME_BOOT_SCRIPT inline <script> in app/layout.tsx
 *               and by Next.js App Router's React Server Component hydration markers.
 *               Planned removal: migrate boot script to a hashed external asset and
 *               use per-request nonces for remaining inline scripts (Phase 2 hardening).
 *   style-src:  required by Next.js's @font-face inlining for next/font/google.
 *               Removal follows the same nonce-based Phase 2 plan.
 *
 * HSTS is intentionally omitted here: Vercel manages HSTS for the candler.dev
 * custom domain at the platform level. Including it here would also apply to
 * preview deployments on vercel.app subdomains, which is undesirable.
 */
function buildCsp(): string {
  const connectExtra = [...supabaseCspOrigins(), r2CspOrigin()]
    .filter(Boolean)
    .join(" ");

  const directives = [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline' https://cdn.paddle.com",
    "style-src 'self' 'unsafe-inline'",
    "font-src 'self' data:",
    "img-src 'self' data: blob: https:",
    `connect-src 'self' https://api.paddle.com https://sandbox-api.paddle.com${connectExtra ? ` ${connectExtra}` : ""}`,
    // Paddle overlay checkout renders inside an iframe from these origins.
    "frame-src https://buy.paddle.com https://checkout.paddle.com https://sandbox-buy.paddle.com https://sandbox-checkout.paddle.com",
    // Disallow all framing of Candler pages (defence-in-depth with X-Frame-Options).
    "frame-ancestors 'none'",
    // No browser plug-ins (Flash, Silverlight, etc.).
    "object-src 'none'",
    // Prevent <base> tag injection attacks that could redirect relative fetches.
    "base-uri 'self'",
    // Upgrade any mixed HTTP sub-resources to HTTPS.
    "upgrade-insecure-requests",
  ];

  return directives.join("; ");
}

const nextConfig: NextConfig = {
  async headers() {
    const csp = buildCsp();
    return [
      {
        source: "/(.*)",
        headers: [
          // Prevent Candler pages from being embedded in iframes (clickjacking).
          { key: "X-Frame-Options", value: "DENY" },
          // Prevent browsers from MIME-sniffing a response away from its declared type.
          { key: "X-Content-Type-Options", value: "nosniff" },
          // Send the full origin when navigating same-site; send only the scheme+host
          // cross-origin; send nothing for downgrade (HTTPS → HTTP).
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          // Restrict sensor and hardware APIs not used by Candler.
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
          // Full CSP including frame-ancestors, object-src, base-uri, and upgrade directive.
          { key: "Content-Security-Policy", value: csp },
        ],
      },
    ];
  },

  async redirects() {
    return [
      { source: "/dashboard", destination: "/app", permanent: true },
      { source: "/vault", destination: "/app/vault", permanent: true },
      { source: "/projects", destination: "/app/projects", permanent: true },
      { source: "/projects/:id", destination: "/app/projects/:id", permanent: true },
      { source: "/activity", destination: "/app/activity", permanent: true },
      { source: "/settings", destination: "/app/settings", permanent: true },
      { source: "/team", destination: "/app/settings", permanent: true },
      { source: "/integrations", destination: "/app/settings", permanent: true },
    ];
  },

  // A stray parent lockfile (~/package-lock.json) makes Turbopack misinfer the
  // workspace root. Pin it to this project directory to silence the warning and
  // keep builds deterministic. (Next.js 16: `turbopack` is a top-level option.)
  turbopack: {
    root: import.meta.dirname,
  },
};

export default nextConfig;
