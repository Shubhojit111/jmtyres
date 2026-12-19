import { apiGet } from "@/lib/backend";
import { servicePages } from "@/lib/data/servicePages";
import { siteUrl } from "@/lib/seo";

export const revalidate = 3600;

async function productEntries() {
  const entries = [];
  try {
    const first = await apiGet("products?limit=48&page=1&sort=newest");
    const pages = Math.min(20, Math.max(1, Number(first.pages) || 1));
    const collect = (data) => {
      for (const product of data.items || []) {
        if (!product?.slug) continue;
        entries.push({
          url: `${siteUrl}/tyres/${product.slug}`,
          lastModified: product.updatedAt ? new Date(product.updatedAt) : new Date(),
          changeFrequency: "weekly",
          priority: 0.8,
        });
      }
    };
    collect(first);
    for (let page = 2; page <= pages; page += 1) {
      try {
        collect(await apiGet(`products?limit=48&page=${page}&sort=newest`));
      } catch {
        break;
      }
    }
  } catch {
    /* The sitemap still lists static pages if the API is briefly unavailable. */
  }
  return entries;
}

export default async function sitemap() {
  const now = new Date();
  const staticPages = [
    { path: "/", priority: 1 },
    { path: "/find-tyres", priority: 0.9 },
    { path: "/brands", priority: 0.7 },
    { path: "/offers", priority: 0.6 },
    { path: "/services", priority: 0.8 },
    { path: "/about", priority: 0.6 },
    { path: "/contact", priority: 0.7 },
    { path: "/gallery", priority: 0.5 },
  ];
  const staticEntries = staticPages.map(({ path, priority }) => ({
    url: `${siteUrl}${path === "/" ? "" : path}`,
    lastModified: now,
    changeFrequency: path === "/" || path === "/find-tyres" ? "weekly" : "monthly",
    priority,
  }));
  const serviceEntries = servicePages.map((service) => ({
    url: `${siteUrl}/services/${service.slug}`,
    lastModified: now,
    changeFrequency: "monthly",
    priority: 0.7,
  }));
  return [...staticEntries, ...serviceEntries, ...(await productEntries())];
}
