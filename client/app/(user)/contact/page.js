import { ArrowUpRight, Clock, MapPin, MessageCircle, Phone } from "lucide-react";
import Assets from "@/assets/Assets";
import QuoteEnquiry from "@/components/sections/QuoteEnquiry";
import InfoSteps from "@/components/ui/InfoSteps";
import LocationPanel from "@/components/sections/LocationPanel";
import SectionTag from "@/components/ui/SectionTag";
import { business as defaultBusiness } from "@/lib/data/business";
import { formatEnquiry, whatsappLink } from "@/lib/data/enquiry";
import { getBusiness } from "@/lib/backend";

export const metadata = {
  title: "Call, WhatsApp & Directions | J.M. Tyre Services Mulund West",
  description: `Contact J.M. Tyre Services on ${defaultBusiness.phoneDisplay} or find the shop on Goshala Road, opposite Aishwarya Tower, Mulund West. Check current hours on Google Maps.`,
  alternates: { canonical: "/contact" },
};

export default async function ContactPage() {
  const business = (await getBusiness()) || defaultBusiness;
  const cards = [
    {
      Icon: Phone,
      title: "Call the shop",
      copy: "For urgent punctures or questions that need a quick answer, calling is best.",
      href: business.phoneHref,
      label: business.phoneDisplay,
      external: false,
    },
    {
      Icon: MessageCircle,
      title: "WhatsApp the details",
      copy: "This link prepares a draft; tap Send in WhatsApp. The enquiry form below also saves your details in our system before an optional WhatsApp redirect.",
      href: whatsappLink(formatEnquiry(), business.whatsappNumber),
      label: "Prepare a WhatsApp message",
      external: true,
    },
    {
      Icon: MapPin,
      title: "Visit J.M. in Mulund West",
      copy: "Goshala Road, opposite Aishwarya Tower, Ramgad Nagar, Mulund West, Mumbai 400080.",
      href: business.mapHref,
      label: "Open Google Maps",
      external: true,
    },
    {
      Icon: Clock,
      title: "Opening hours",
      copy: "No weekly schedule has been verified for this website. Use the current listing or call before travelling.",
      href: business.mapHref,
      label: "Check hours on Google Maps",
      external: true,
    },
  ];

  const messageHref = whatsappLink(formatEnquiry(), business.whatsappNumber);

  return (
    <div className="content-page">
      <header className="relative isolate overflow-hidden rounded-[26px] bg-[#12271a] text-white">
        <img
          alt=""
          aria-hidden="true"
          className="absolute inset-0 h-full w-full object-cover object-center opacity-45"
          height="900"
          loading="eager"
          src={Assets.Storefront}
          width="1600"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#0a1a10] via-[#0a1a10]/88 to-[#0a1a10]/25"
        />
        <div className="relative z-10 flex min-h-[430px] flex-col justify-center p-7 sm:p-10 lg:p-14">
          <div className="max-w-[700px]">
            <SectionTag>Contact &amp; directions</SectionTag>
            <h1 className="mt-4 text-[clamp(36px,5vw,60px)] font-extrabold leading-[1.02] tracking-[-.05em] [text-wrap:balance]">
              Around the corner.
              <br />
              Here to help.
            </h1>
            <p className="mt-4 max-w-[540px] text-[14px] leading-relaxed text-[#d6e6d8] sm:text-[15px]">
              Tell the Mulund West team what you drive or what you need help
              with. For urgent issues, call; for current opening hours, check
              the Maps listing before travelling.
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-2.5">
              <a
                className="inline-flex min-h-[43px] items-center justify-center gap-2 rounded-full bg-white px-5 text-[12px] font-extrabold text-[#12251a] transition hover:-translate-y-0.5 hover:bg-[#eaf3e7]"
                href={messageHref}
                rel="noopener noreferrer"
                target="_blank"
              >
                <MessageCircle aria-hidden="true" size={17} />
                Ask on WhatsApp
                <ArrowUpRight aria-hidden="true" size={15} />
              </a>
              <a
                className="inline-flex min-h-[43px] items-center justify-center gap-2 rounded-full border border-white/35 bg-white/5 px-5 text-[12px] font-extrabold text-white backdrop-blur-sm transition hover:bg-white/15"
                href={business.phoneHref}
              >
                <Phone aria-hidden="true" size={16} />
                Call the shop
              </a>
            </div>
          </div>
        </div>
      </header>

      <section
        aria-label="Ways to reach J.M. Tyre Services"
        className="page-block grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        {cards.map(({ Icon, title, copy, href, label, external }) => (
          <div
            className="group flex h-full flex-col rounded-2xl border border-[#e2ebe0] bg-[#f8faf7] p-5 transition-all duration-200 hover:-translate-y-1 hover:border-[#9eb9a1] hover:bg-white hover:shadow-[0_18px_36px_-24px_rgba(20,45,28,.5)]"
            key={title}
          >
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#e5f0e4] text-[#245e3b] transition-colors duration-200 group-hover:bg-[#173e29] group-hover:text-white">
              <Icon aria-hidden="true" size={19} />
            </span>
            <h2 className="mt-3.5 text-[16px] font-extrabold leading-tight tracking-[-.025em] text-[#13281a]">
              {title}
            </h2>
            <p className="mt-2 text-[12.5px] leading-relaxed text-[#536657]">
              {copy}
            </p>
            <a
              className="mt-auto inline-flex w-fit items-center gap-1.5 pt-4 text-[12px] font-extrabold text-[#1e5233] underline decoration-[#8cb398] underline-offset-4 hover:text-[#11351f]"
              href={href}
              rel={external ? "noopener noreferrer" : undefined}
              target={external ? "_blank" : undefined}
            >
              {label} <ArrowUpRight aria-hidden="true" size={14} />
            </a>
          </div>
        ))}
      </section>

      <InfoSteps
        dark
        eyebrow="Before you call or write"
        title="Three details help us help you faster."
        description="You do not need an account to ask a question or check listed tyres. For a safety concern or urgent puncture, call instead of waiting for a form reply."
        items={[
          {
            title: "Your vehicle",
            copy: "Share the make, model and variant if known. Mention whether you need a car, bike or commercial tyre.",
          },
          {
            title: "Your current tyre",
            copy: "Read the full code from the sidewall or have a clear photo ready. Add the quantity and preferred brand if relevant.",
          },
          {
            title: "What you need",
            copy: "Describe a puncture, uneven wear or a new-tyre request. Ask staff to confirm actual stock, fitted cost and when to visit.",
          },
        ]}
        action="See the tyre-size guide"
        href="/find-tyres#sidewall-guide"
      />

      <QuoteEnquiry />

      <section className="page-block page-centered grid gap-7  py-9 lg:grid-cols-[.55fr_1fr]">
        <div>
          <SectionTag>Before visiting</SectionTag>
          <h2 className="mt-4 text-[32px] font-extrabold leading-[1.08] tracking-[-.035em] text-[#112418] sm:text-[36px]">
            Good to know.
          </h2>
        </div>
        <div className="divide-y divide-[#dfe8de] ">
          <details className="py-4">
            <summary className="cursor-pointer px-1 text-[15px] font-extrabold text-[#152d1d]">
              Is my WhatsApp message sent from this page?
            </summary>
            <p className="mt-2.5 max-w-[560px] px-1 text-[13px] leading-relaxed text-[#52665a]">
              No. The link opens WhatsApp with a draft; you must tap Send in
              WhatsApp to contact the shop.
            </p>
          </details>
          <details className="py-4">
            <summary className="cursor-pointer px-1 text-[15px] font-extrabold text-[#152d1d]">
              Can I book a service time on this website?
            </summary>
            <p className="mt-2.5 max-w-[560px] px-1 text-[13px] leading-relaxed text-[#52665a]">
              Not at present. Ask staff to confirm availability and any proposed
              visit directly.
            </p>
          </details>
          <details className="py-4">
            <summary className="cursor-pointer px-1 text-[15px] font-extrabold text-[#152d1d]">
              Is the website price final?
            </summary>
            <p className="mt-2.5 max-w-[560px] px-1 text-[13px] leading-relaxed text-[#52665a]">
              Catalogue products display owner-entered prices and stock. Items
              marked DEMO are fictional testing records, not shop quotes or
              actual inventory. Confirm final fitment and fitted total with the
              shop.
            </p>
          </details>
        </div>
      </section>

      <LocationPanel />
    </div>
  );
}
