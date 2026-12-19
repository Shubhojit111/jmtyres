/* Service detail routes provide relevant local answers without live stock or booking claims. */
import { notFound } from "next/navigation";
import ServiceLanding from "@/components/sections/ServiceLanding";
import { servicePages } from "@/lib/data/servicePages";

// No static-path worker is needed in the database-backed application; the
// allowlisted service slugs are still enforced by the notFound() check below.
export const dynamic = "force-dynamic";

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const service = servicePages.find((item) => item.slug === slug);
  if (!service) return {};
  return {
    title: service.metaTitle,
    description: service.metaDescription,
    alternates: { canonical: `/services/${service.slug}` },
    openGraph: {
      title: service.metaTitle,
      description: service.metaDescription,
      locale: "en_IN",
      type: "website",
      url: `/services/${service.slug}`,
    },
  };
}

export default async function ServicePage({ params }) {
  const { slug } = await params;
  const service = servicePages.find((item) => item.slug === slug);
  if (!service) notFound();
  return <ServiceLanding service={service} />;
}
