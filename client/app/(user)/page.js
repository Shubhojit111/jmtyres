/* page.js — the screenshot's top-to-bottom visual blocks, with real JM business content. */
import Hero from "@/components/sections/Hero";
import LocalProof from "@/components/sections/LocalProof";
import TyreFinder from "@/components/sections/TyreFinder";
import About from "@/components/sections/About";
import Engineering from "@/components/sections/Engineering";
import ProductRange from "@/components/sections/ProductRange";
import QuoteEnquiry from "@/components/sections/QuoteEnquiry";
import Confidence from "@/components/sections/Confidence";
import TyreCare from "@/components/sections/TyreCare";
import ServicesGallery from "@/components/sections/ServicesGallery";
import Testimonials from "@/components/sections/Testimonials";
import FeaturedCatalogue from "@/components/catalogue/FeaturedCatalogue";
import BrandMarquees from "@/components/sections/BrandMarquees";
import PracticalGuide from "@/components/sections/PracticalGuide";
import LocationPanel from "@/components/sections/LocationPanel";
import { getHomeContent, getBrands, getBusiness } from "@/lib/backend";
import { business } from "@/lib/data/business";

export const dynamic = "force-dynamic";
export default async function HomePage() {
  const [content, catalogueBrands, shop] = await Promise.all([
    getHomeContent(),
    getBrands(),
    getBusiness(),
  ]);
  const info = shop || business;
  const localBusiness = {
    "@context": "https://schema.org",
    "@type": "TireShop",
    name: info.name,
    telephone: info.phoneDisplay,
    hasMap: info.mapHref,
    address: {
      "@type": "PostalAddress",
      streetAddress:
        "Goshala Rd, opposite Aishwarya Tower, Ramgad Nagar, Ramgadh",
      addressLocality: "Mulund West, Mumbai",
      addressRegion: "Maharashtra",
      postalCode: "400080",
      addressCountry: "IN",
    },
    geo: {
      "@type": "GeoCoordinates",
      latitude: 19.1683695,
      longitude: 72.9485972,
    },
  };

  // JSON.stringify does not escape "<", so a "</script>" inside any value
  // could break out of the tag. Everything here is static, but escaping
  // markup-significant characters keeps the sink safe if data ever changes.
  const jsonLd = JSON.stringify(localBusiness)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026");

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLd }}
      />
      <div className="mx-auto w-full max-w-[1440px] px-5 pt-5 sm:px-8 lg:px-10 max-[720px]:!px-6 max-[720px]:pt-0">
        <Hero content={content} />
        <div className="mt-6 w-full space-y-10 sm:mt-[66px] lg:space-y-14">
          <LocalProof />
          <TyreFinder />
          <About />
          <Engineering />
          <ProductRange />
          <FeaturedCatalogue content={content} />
          <BrandMarquees brands={catalogueBrands} />
          <QuoteEnquiry />
          <Confidence />
          <TyreCare />
          <ServicesGallery />
          <Testimonials
            items={content?.testimonials}
            selectedIds={content?.testimonialIds}
          />
          <PracticalGuide />
          <LocationPanel />
        </div>
      </div>
    </>
  );
}
