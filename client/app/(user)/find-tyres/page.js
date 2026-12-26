import Link from "next/link";
import { ArrowUpRight, MessageCircle, Phone, Search } from "lucide-react";
import Assets from "@/assets/Assets";
import CatalogueClient from "@/components/catalogue/CatalogueClient";
import SectionTag from "@/components/ui/SectionTag";
import { getBusiness } from "@/lib/backend";
import { business as defaultBusiness } from "@/lib/data/business";
import { formatEnquiry, whatsappLink } from "@/lib/data/enquiry";

export const metadata = {
  title: "Find Tyres by Size, Brand or Vehicle | J.M. Tyres Mulund West",
  description:
    "Shop every tyre in the J.M. Tyres catalogue. Filter by tyre size, brand, category, price and stock, then buy online with delivery or fitting at Mulund West.",
  alternates: { canonical: "/find-tyres" },
};

const value = (searchParams, key) =>
  typeof searchParams?.[key] === "string" ? searchParams[key] : "";

export default async function FindTyresPage({ searchParams }) {
  const resolvedSearchParams = (await searchParams) || {};
  const business = (await getBusiness()) || defaultBusiness;
  return (
    <>
      <div className="mx-auto w-full max-w-[1440px] px-5 pt-5 sm:px-8 lg:px-10 mb-10 max-[720px]:!px-0 max-[720px]:pt-0">
        {/* Hero */}
        <section
          aria-label="Find the right tyres for your vehicle"
          className="relative isolate flex min-h-[420px] w-full flex-col justify-end overflow-hidden rounded-[22px] bg-[#26352a] text-white max-[720px]:min-h-[380px] max-[720px]:rounded-none"
        >
          <img
            alt="J.M. Tyre Services tyre and wheel care in Mulund West"
            aria-hidden="true"
            className="absolute inset-0 z-0 h-full w-full max-w-none object-cover object-center"
            fetchPriority="high"
            height="750"
            src={Assets.HeroMountainDrive}
            width="1200"
          />
          <span
            aria-hidden="true"
            className="absolute inset-0 z-10 [background:linear-gradient(90deg,rgba(6,18,15,.62)_0%,rgba(6,18,15,.34)_42%,rgba(6,18,15,.05)_78%),_linear-gradient(0deg,rgba(4,13,11,.62)_0%,rgba(4,13,11,0)_58%)]"
          />
          <div className="relative z-20 max-w-[760px] p-8 sm:p-11 lg:p-14 max-[720px]:p-6">
            <SectionTag>Find tyres</SectionTag>
            <h1 className="mt-4 text-[clamp(34px,4.4vw,58px)] font-extrabold leading-[1.02] tracking-[-.06em] [text-wrap:balance] max-[720px]:text-[clamp(30px,9vw,44px)]">
              Match your vehicle to the right tyre.
            </h1>
            <p className="mt-3.5 max-w-[560px] text-[14px] font-semibold leading-[1.45] text-white/90 max-[720px]:text-[12.5px]">
              Search by sidewall size or a verified vehicle match, then browse
              the live catalogue. The owner confirms final fitment, fitted
              pricing and availability before you buy.
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-2.5 max-[720px]:mt-5">
              <a
                className="inline-flex min-h-[45px] items-center justify-center gap-2 rounded-full border border-white/90 bg-[#030e0b]/75 px-5 text-[12.5px] font-extrabold text-white transition hover:bg-[#12261a]"
                href="#catalogue"
              >
                <Search aria-hidden="true" size={16} />
                Search tyres
              </a>
              <a
                className="inline-flex min-h-[45px] items-center justify-center gap-2 rounded-full bg-white px-5 text-[12.5px] font-extrabold text-[#12251a] transition hover:bg-[#ecf4e7]"
                href={business.phoneHref}
              >
                <Phone aria-hidden="true" size={16} />
                Call {business.phoneDisplay}
              </a>
            </div>
          </div>
        </section>
      </div>

      {/* Results grid + vehicle details + filters */}
      <CatalogueClient
        initial={{
          q: value(resolvedSearchParams, "q"),
          category: value(resolvedSearchParams, "category"),
          brand: value(resolvedSearchParams, "brand"),
          size: value(resolvedSearchParams, "size"),
          sizes: value(resolvedSearchParams, "sizes"),
          minPrice: value(resolvedSearchParams, "minPrice"),
          maxPrice: value(resolvedSearchParams, "maxPrice"),
          availability: value(resolvedSearchParams, "availability"),
          sort: value(resolvedSearchParams, "sort") || "newest",
          vehicleQuery: value(resolvedSearchParams, "vehicleQuery"),
          vehicleType: value(resolvedSearchParams, "vehicleType"),
          make: value(resolvedSearchParams, "make"),
          model: value(resolvedSearchParams, "model"),
          variant: value(resolvedSearchParams, "variant"),
          year: value(resolvedSearchParams, "year"),
        }}
      />

      <div className="mx-auto w-full max-w-[1440px] px-5 pt-5 sm:px-8 lg:px-10 max-[720px]:!px-0 max-[720px]:pt-0">
        {/* CTA */}
        <section
          aria-label="Contact the team"
          className="mt-6 flex flex-col justify-between gap-5 rounded-[22px] bg-[#eef4ed] px-6 py-8 sm:flex-row sm:items-center sm:px-9 sm:py-9 max-[720px]:px-6 max-[720px]:py-7 max-[720px]:rounded-none"
        >
          <div className="max-w-[620px]">
            <span className="text-[10px] font-extrabold uppercase tracking-[.16em] text-[#3d7650]">
              Not sure what fits?
            </span>
            <h2 className="mt-2 text-[26px] font-extrabold leading-[1.08] tracking-[-.05em] text-[#13281a] sm:text-[30px]">
              Have something specific in mind? Contact the team.
            </h2>
            <p className="mt-2 text-[13px] leading-relaxed text-[#4b6452]">
              Tell the Mulund West shop what you drive or the size on your
              sidewall. We can suggest options and confirm fitted prices before
              you visit.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              className="inline-flex min-h-[45px] items-center justify-center gap-2 rounded-full bg-[#173d28] px-5 text-[12.5px] font-extrabold text-white transition hover:bg-[#2b6542]"
              href="/contact"
            >
              Contact the team <ArrowUpRight aria-hidden="true" size={16} />
            </Link>
            <a
              className="inline-flex min-h-[45px] items-center justify-center gap-2 rounded-full border border-[#c5d8c5] bg-white px-5 text-[12.5px] font-extrabold text-[#173d28] transition hover:bg-[#f2f7f0]"
              href={business.phoneHref}
            >
              <Phone aria-hidden="true" size={16} />
              Call {business.phoneDisplay}
            </a>
            <a
              className="inline-flex min-h-[45px] items-center justify-center gap-2 rounded-full bg-[#25D366] px-5 text-[12.5px] font-extrabold text-[#0b3d1e] transition hover:brightness-95"
              href={whatsappLink(formatEnquiry(), business.whatsappNumber)}
              rel="noopener noreferrer"
              target="_blank"
            >
              <MessageCircle aria-hidden="true" size={16} />
              WhatsApp
            </a>
          </div>
        </section>
      </div>
    </>
  );
}
