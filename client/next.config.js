/* Next.js serves the UI; the independent Express app owns every API endpoint.
 * The browser only uses same-origin /api/* and /uploads/*; BACKEND_URL stays server-side.
 *
 * On Vercel the top-level vercel.json rewrites send /api/* and /uploads/* to the
 * server service, so these Next rewrites are only the local-development path.
 * Vercel service bindings are not available at build time, so an unset or
 * non-URL BACKEND_URL must not crash the build: fall back to localhost and let
 * the runtime rewrite handle proxying. */
const FALLBACK_BACKEND = "http://127.0.0.1:4000";
const rawBackend = (process.env.BACKEND_URL || FALLBACK_BACKEND).trim().replace(/\/+$/, "");
let backend = FALLBACK_BACKEND;
try {
  const target = new URL(rawBackend);
  if (
    !["http:", "https:"].includes(target.protocol) ||
    target.pathname !== "/" ||
    target.search ||
    target.hash
  ) {
    throw new Error("not an origin");
  }
  backend = rawBackend;
} catch {
  console.warn(
    `[next.config] BACKEND_URL is not an HTTP(S) origin; using ${FALLBACK_BACKEND} for build-time rewrites.`,
  );
}

/** @type {import('next').NextConfig} */
module.exports = {
  reactStrictMode: true,
  poweredByHeader: false,
  distDir: process.env.NEXT_DIST_DIR || ".next",
  turbopack: { root: __dirname },
  agentRules: false,
  experimental: { agentUpgrade: false },
  async rewrites() {
    return [
      { source: "/api/:path*", destination: `${backend}/api/:path*` },
      { source: "/uploads/:path*", destination: `${backend}/uploads/:path*` },
    ];
  },
};
