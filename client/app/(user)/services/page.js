import {
  ArrowUpRight,
  CircleGauge,
  MapPin,
  MessageCircle,
  Phone,
  ShieldCheck,
  Sparkles,
  Wrench,
} from "lucide-react";
import Assets from "@/assets/Assets";
import SectionTag from "@/components/ui/SectionTag";
import ServiceBrands from "@/components/sections/ServiceBrands";
import ServicesExplorer from "@/components/sections/ServicesExplorer";
import PageEnd from "@/components/ui/PageEnd";
import { servicePages } from "@/lib/data/servicePages";
import { getBrands } from "@/lib/backend";
import { business } from "@/lib/data/business";
import { formatEnquiry, whatsappLink } from "@/lib/data/enquiry";

export const dynamic = "force-dynamic";
export const metadata = {
  title: "Tyre & Wheel Services in Mulund West | J.M. Tyre Services",
  description:
    "Explore tyre fitting, puncture help, wheel alignment and balancing at J.M. Tyre Services in Mulund West. Confirm services, pricing and visit timing directly with the shop.",
};

const serviceHighlights = [
  { label: "Fitting & balancing", Icon: Wrench },
  { label: "Puncture help", Icon: CircleGauge },
  { label: "Alignment checks", Icon: Sparkles },
  { label: "Local advice", Icon: MapPin },
];

const visitSteps = [
  {
    title: "Tell us the vehicle",
    copy: "Share the make, model, tyre size and what you have noticed. A sidewall photo helps if you are unsure.",
  },
  {
    title: "Confirm the options",
    copy: "The team checks availability, the right specification and the fitted total before you commit.",
  },
  {
    title: "Agree a time",
    copy: "Call to ask when the work can be done. No online slot is booked by this page.",
  },
  {
    title: "Visit the shop",
    copy: "Work is confirmed after inspection. The team explains what was done and what to watch for.",
  },
];

const serviceFaqs = [
  {
    question: "Do I need to book online?",
    answer:
      "No. This site helps you prepare the details and start a conversation. Call the shop or send a WhatsApp draft to agree a time.",
  },
  {
    question: "Can you confirm the price before I visit?",
    answer:
      "The team can discuss the likely options, but the final fitted total depends on the vehicle, tyre and work needed. Confirm it directly with the shop.",
  },
  {
    question: "Do you handle cars, bikes and commercial vehicles?",
    answer:
      "Ask about your specific vehicle when you call. The team will confirm whether the right tyre or service is available for it.",
  },
  {
    question: "What should I bring?",
    answer:
      "Bring the vehicle, the tyre size if you know it, and any details of recent work or symptoms. A photo of the sidewall or damage helps.",
  },
  {
    question: "Is the stock shown online guaranteed?",
    answer:
      "No. Availability can change. The shop confirms current stock and the final options when you speak with them.",
  },
];

export default async function ServicesIndex() {
  const listedBrands = await getBrands();
  const messageHref = whatsappLink(formatEnquiry({ topic: "new-tyres" }));

  return (
    <div className="content-page services-page">
      <header className="relative isolate overflow-hidden rounded-[26px] bg-[#12271a] text-white">
        <img
          alt=""
          aria-hidden="true"
          className="absolute inset-0 h-full w-full object-cover opacity-45"
          height="900"
          loading="eager"
          src={Assets.InspectionWorkshop}
          width="1600"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#0a1a10] via-[#0a1a10]/88 to-[#0a1a10]/25"
        />
        <div className="relative z-10 flex min-h-[430px] flex-col justify-between p-7 sm:p-10 lg:p-14">
          <div className="max-w-[700px]">
            <SectionTag>The J.M. service desk</SectionTag>
            <h1 className="mt-4 text-[clamp(36px,5vw,60px)] font-extrabold leading-[1.02] tracking-[-.05em] [text-wrap:balance]">
              Practical care,
              <br />
              honestly explained.
            </h1>
            <p className="mt-4 max-w-[540px] text-[14px] leading-relaxed text-[#d6e6d8] sm:text-[15px]">
              From choosing new tyres to a puncture or an alignment question,
              start with the service you need. We help you ask the right things
              before you visit.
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

          <div className="mt-10 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {serviceHighlights.map(({ label, Icon }) => (
              <span
                className="inline-flex items-center gap-2.5 rounded-xl border border-white/15 bg-white/[.07] px-3 py-2.5 text-[11px] font-bold text-[#e3efe4] backdrop-blur-sm"
                key={label}
              >
                <Icon aria-hidden="true" className="shrink-0 text-[#bfe0c3]" size={17} />
                {label}
              </span>
            ))}
          </div>
        </div>
      </header>

      <ServicesExplorer services={servicePages} />

      <section aria-labelledby="visit-steps-title" className="page-block">
        <div className="rounded-[24px] border border-[#e0e9de] bg-[#f7faf5] p-6 sm:p-9">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <SectionTag>How it works</SectionTag>
              <h2
                className="mt-3.5 max-w-[560px] text-[28px] font-extrabold leading-[1.08] tracking-[-.04em] text-[#112418] sm:text-[38px]"
                id="visit-steps-title"
              >
                A simple path from question to fitment.
              </h2>
            </div>
            <p className="max-w-[340px] text-[13px] leading-relaxed text-[#536456]">
              No online booking needed. Message or call, confirm the details,
              then visit when it suits you.
            </p>
          </div>

          <ol className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {visitSteps.map((step, index) => (
              <li
                className="rounded-2xl border border-[#e2ebe0] bg-white p-5"
                key={step.title}
              >
                <span className="grid h-9 w-9 place-items-center rounded-full bg-[#173e29] text-[11px] font-extrabold text-white">
                  0{index + 1}
                </span>
                <h3 className="mt-4 text-[16px] font-extrabold leading-tight tracking-[-.025em] text-[#152b1c]">
                  {step.title}
                </h3>
                <p className="mt-2 text-[12px] leading-relaxed text-[#536459]">
                  {step.copy}
                </p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <ServiceBrands brands={listedBrands} />

      <section
        aria-labelledby="services-faq-title"
        className="page-block grid gap-6 rounded-[24px] border border-[#e1e9e0] bg-white p-6 sm:p-9 lg:grid-cols-[.7fr_1.3fr]"
      >
        <div>
          <SectionTag>Good to know</SectionTag>
          <h2
            className="mt-3.5 max-w-[360px] text-[28px] font-extrabold leading-[1.08] tracking-[-.04em] text-[#112418] sm:text-[36px]"
            id="services-faq-title"
          >
            Questions before you travel?
          </h2>
          <p className="mt-3 max-w-[360px] text-[13px] leading-relaxed text-[#536456]">
            If your question is not here, call the shop and describe what you
            drive. The team will point you to the right next step.
          </p>
          <a
            className="mt-5 inline-flex items-center gap-1.5 text-[12px] font-extrabold text-[#1e5233] underline decoration-[#8cb398] underline-offset-4 hover:text-[#11351f]"
            href="/contact"
          >
            Ask something else <ArrowUpRight aria-hidden="true" size={15} />
          </a>
        </div>

        <div className="divide-y divide-[#e6ede5]">
          {serviceFaqs.map((item) => (
            <details className="group" key={item.question}>
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 text-[14px] font-extrabold leading-snug text-[#152b1c] [&::-webkit-details-marker]:hidden">
                {item.question}
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-[#eef3ec] text-[#2f6b45] transition-transform duration-200 group-open:rotate-45">
                  <span aria-hidden="true" className="text-[16px] leading-none">
                    +
                  </span>
                </span>
              </summary>
              <p className="pb-4 pr-9 text-[12.5px] leading-relaxed text-[#536459]">
                {item.answer}
              </p>
            </details>
          ))}
        </div>
      </section>

      <PageEnd
        action="Talk to the team"
        description="Send a short description of what you drive and what feels wrong. The team can advise what to check next."
        href="/contact"
        title="Not sure which service to choose?"
      />

      <p className="page-disclaimer">
        Specialist services or particular machines advertised by other
        businesses are not represented as J.M. services here. Confirm the shop’s
        current capabilities directly.
      </p>
    </div>
  );
}
