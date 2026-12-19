import {
  ArrowUpRight,
  MapPin,
  MessageCircle,
  Phone,
  ScanSearch,
  Wrench,
} from "lucide-react";
import Assets from "@/assets/Assets";
import Testimonials from "@/components/sections/Testimonials";
import PageEnd from "@/components/ui/PageEnd";
import InfoSteps from "@/components/ui/InfoSteps";
import SectionTag from "@/components/ui/SectionTag";
import { business as defaultBusiness } from "@/lib/data/business";
import { formatEnquiry, whatsappLink } from "@/lib/data/enquiry";
import { getHomeContent, getBusiness } from "@/lib/backend";

export const metadata = {
  title: "About J.M. Tyre Services | Local Tyre Shop in Mulund West",
  description:
    "Learn about J.M. Tyre Services on Goshala Road in Mulund West, Mumbai. Ask about tyres, fitting, punctures, wheel alignment and balancing.",
  alternates: { canonical: "/about" },
};

export default async function AboutPage() {
  const [content, remoteBusiness] = await Promise.all([
    getHomeContent(),
    getBusiness(),
  ]);
  const business = remoteBusiness || defaultBusiness;
  const messageHref = whatsappLink(
    formatEnquiry({ topic: "new-tyres" }),
    business.whatsappNumber,
  );
  return (
    <div className="content-page">
      <header className="relative isolate overflow-hidden rounded-[26px] bg-[#12271a] text-white">
        <img
          alt=""
          aria-hidden="true"
          className="absolute inset-0 h-full w-full object-cover opacity-45"
          height="900"
          loading="eager"
          src={Assets.AboutAdventure}
          width="1600"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#0a1a10] via-[#0a1a10]/88 to-[#0a1a10]/25"
        />
        <div className="relative z-10 flex min-h-[430px] flex-col justify-center p-7 sm:p-10 lg:p-14">
          <div className="max-w-[700px]">
            <SectionTag>A real local shop</SectionTag>
            <h1 className="mt-4 text-[clamp(36px,5vw,60px)] font-extrabold leading-[1.02] tracking-[-.05em] [text-wrap:balance]">
              Here for the
              <br />
              miles ahead.
            </h1>
            <p className="mt-4 max-w-[540px] text-[14px] leading-relaxed text-[#d6e6d8] sm:text-[15px]">
              J.M. Tyre Services is a neighbourhood tyre and wheel-care shop in
              Mulund West. Call us, share your vehicle details and ask the local
              team what makes sense for your journey.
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
        className="page-block grid items-center gap-7 rounded-[22px] border border-[#e0eae0] bg-[#f4f8f3] p-5 sm:p-7 lg:grid-cols-[1.05fr_.95fr] lg:gap-12"
        id="our-shop"
      >
        <div className="overflow-hidden rounded-[16px] bg-[#173624]">
          <img
            alt="The real photographed J.M. Tyre Services shop sign in Mulund West"
            className="h-[260px] w-full object-cover object-center sm:h-[340px]"
            height="550"
            loading="lazy"
            src={Assets.Storefront}
            width="700"
          />
        </div>
        <div className="px-1 sm:px-2">
          <SectionTag>Our Mulund shop</SectionTag>
          <h2 className="mt-4 text-[30px] font-extrabold leading-[1.08] tracking-[-.035em] text-[#112418] sm:text-[42px]">
            A shop you can actually find.
          </h2>
          <p className="mt-3.5 max-w-[500px] text-[14px] leading-relaxed text-[#4b634f]">
            Visit on Goshala Road, opposite Aishwarya Tower, Ramgad Nagar,
            Mulund West, Mumbai 400080. Check the Maps listing or call for
            current hours before making the journey.
          </p>
          <a
            className="mt-6 inline-flex min-h-[42px] items-center gap-2 rounded-full bg-[#173d28] px-5 text-[12px] font-extrabold text-white transition-colors hover:bg-[#276340]"
            href={business.mapHref}
            rel="noopener noreferrer"
            target="_blank"
          >
            <MapPin aria-hidden="true" size={16} />
            Get directions <ArrowUpRight aria-hidden="true" size={15} />
          </a>
          <small className="mt-4 block max-w-[460px] text-[11px] leading-relaxed text-[#657566]">
            Photo: actual photographed J.M. signboard. Vehicle and workshop
            photos elsewhere on this site are illustrative.
          </small>
        </div>
      </section>

      <section className="page-block">
        <div className="mb-7 flex flex-col items-start justify-between gap-3 md:flex-row md:items-end">
          <div>
            <SectionTag>What matters here</SectionTag>
            <h2 className="mt-3.5 max-w-[700px] text-[30px] font-extrabold leading-[1.1] tracking-[-.035em] text-[#112418] sm:text-[42px]">
              Useful answers, not guesswork.
            </h2>
          </div>
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          {[
            {
              Icon: ScanSearch,
              title: "Start with the right size",
              copy: "Your vehicle details or tyre-sidewall code help the team discuss appropriate options.",
            },
            {
              Icon: Wrench,
              title: "Practical wheel care",
              copy: "Ask about tyres, fitting, puncture help, wheel alignment and balancing.",
            },
            {
              Icon: MessageCircle,
              title: "Confirm before travelling",
              copy: "Call or send a WhatsApp message, then let shop staff verify availability, price and the next step.",
            },
          ].map(({ Icon, title, copy }) => (
            <div
              className="rounded-[18px] border border-[#e2ebe0] bg-[#f8faf7] p-6 transition-colors hover:border-[#b2cab4]"
              key={title}
            >
              <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-[#e5f0e4] text-[#245e3b]">
                <Icon aria-hidden="true" size={22} />
              </span>
              <h3 className="mt-4 text-[19px] font-extrabold tracking-[-.025em] text-[#152b1c]">
                {title}
              </h3>
              <p className="mt-2 text-[13px] leading-relaxed text-[#516354]">
                {copy}
              </p>
            </div>
          ))}
        </div>
      </section>

      <InfoSteps
        eyebrow="Your visit, made simpler"
        title="Good advice starts before the fitting."
        description="The first conversation is about your vehicle and the problem you are trying to solve. No webpage can replace a final fitment check at the shop."
        items={[
          {
            title: "Share the essentials",
            copy: "Have the vehicle make, model and tyre-sidewall size ready. A photo of the current tyre can help when the marking is hard to read.",
            href: "/#find-tyres",
            link: "Use the tyre finder",
          },
          {
            title: "Review the real options",
            copy: "Browse owner-entered product records and ask what is in stock. Anything marked DEMO is a fictional testing example, not shop inventory.",
            href: "/find-tyres",
            link: "Browse listings",
          },
          {
            title: "Agree the next step",
            copy: "Confirm the complete specification, fitted cost, availability and timing with the local team before travelling or placing a request.",
            href: "/contact",
            link: "Contact the shop",
          },
        ]}
      />
      <Testimonials
        items={content?.testimonials}
        selectedIds={content?.testimonialIds}
      />
      <PageEnd
        title="Let's talk about your next drive."
        description="Tell the J.M. team what you drive and the tyre or wheel-care question on your mind."
        href="/contact"
        action="Contact us"
      />
    </div>
  );
}
