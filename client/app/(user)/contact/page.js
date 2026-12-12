import { ArrowUpRight, Clock, MapPin, MessageCircle, Phone } from "lucide-react";
import PageIntro from "@/components/ui/PageIntro";
import QuoteEnquiry from "@/components/sections/QuoteEnquiry";
import InfoSteps from "@/components/ui/InfoSteps";
import LocationPanel from "@/components/sections/LocationPanel";
import SectionTag from "@/components/ui/SectionTag";
import { business } from "@/lib/data/business";
import { formatEnquiry, whatsappLink } from "@/lib/data/enquiry";

export const metadata = {
  title: "Call, WhatsApp & Directions | J.M. Tyre Services Mulund West",
  description: `Contact J.M. Tyre Services on ${business.phoneDisplay} or find the shop on Goshala Road, opposite Aishwarya Tower, Mulund West. Check current hours on Google Maps.`,
};

export default function ContactPage() {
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
      href: whatsappLink(formatEnquiry()),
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

  return (
    <div className="content-page">
      <PageIntro
        eyebrow="Contact & directions"
        title="Around the corner. Here to help."
        description="Tell the Mulund West team what you drive or what you need help with. For urgent issues, call; for current opening hours, check the Maps listing before travelling."
        image="Storefront"
        imageAlt="Photograph of J.M. Tyre Services signboard in Mulund West"
        action="Get directions"
        actionHref={business.mapHref}
      />

      <section
        aria-label="Ways to reach J.M. Tyre Services"
        className="page-block grid gap-5 md:grid-cols-2"
      >
        {cards.map(({ Icon, title, copy, href, label, external }) => (
          <div
            className="flex min-h-[225px] flex-col rounded-[20px] border border-[#e0eae0] bg-[#f8faf7] p-6 transition-all duration-200 hover:-translate-y-0.5 hover:border-[#9eb9a1] hover:shadow-[0_12px_30px_rgba(20,45,28,0.06)] sm:p-7"
            key={title}
          >
            <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-[#e5f0e4] text-[#245e3b]">
              <Icon aria-hidden="true" size={22} />
            </span>
            <h2 className="mt-4 text-[22px] font-extrabold tracking-[-.03em] text-[#13281a]">
              {title}
            </h2>
            <p className="mt-2 max-w-[490px] text-[13.5px] leading-relaxed text-[#536657]">
              {copy}
            </p>
            <a
              className="mt-auto inline-flex w-fit items-center gap-1.5 pt-5 text-[13px] font-extrabold text-[#1e5233] underline decoration-[#8cb398] underline-offset-4 hover:text-[#11351f]"
              href={href}
              rel={external ? "noopener noreferrer" : undefined}
              target={external ? "_blank" : undefined}
            >
              {label} <ArrowUpRight aria-hidden="true" size={15} />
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

      <section className="page-block page-centered grid gap-7 border-y border-[#e1e9e0] py-9 lg:grid-cols-[.55fr_1fr]">
        <div>
          <SectionTag>Before visiting</SectionTag>
          <h2 className="mt-4 text-[32px] font-extrabold leading-[1.08] tracking-[-.035em] text-[#112418] sm:text-[36px]">
            Good to know.
          </h2>
        </div>
        <div className="divide-y divide-[#dfe8de] border-y border-[#dfe8de]">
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
