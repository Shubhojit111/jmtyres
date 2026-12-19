/* Shared SEO helpers. SITE_URL is the public HTTPS frontend origin used for
 * canonical URLs, Open Graph and the sitemap; localhost is only a dev fallback. */
export const siteUrl = (
  process.env.NEXT_PUBLIC_SITE_URL ||
  process.env.SITE_URL ||
  "http://localhost:3000"
)
  .trim()
  .replace(/\/+$/, "");

export function absoluteUrl(path = "/") {
  if (/^https?:\/\//i.test(path)) return path;
  return `${siteUrl}${path.startsWith("/") ? path : `/${path}`}`;
}

export function privatePageRobots() {
  return { index: false, follow: false };
}
