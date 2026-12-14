/* ServiceLanding.jsx — honest local service information with contextual contact routes. */
"use client";
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  MapPin,
  MessageCircle,
  Phone,
  Star,
} from "lucide-react";
import Assets from "@/assets/Assets";
import SectionTag from "@/components/ui/SectionTag";
import { servicePages } from "@/lib/data/servicePages";
import { useBusiness } from "@/components/store/BusinessProvider";
import { formatEnquiry, whatsappLink } from "@/lib/data/enquiry";

export default function ServiceLanding({ service }) {
  const business = useBusiness();
  const messageHref = whatsappLink(formatEnquiry({ topic: service.topic }), business.whatsappNumber);
  const index = servicePages.findIndex((item) => item.slug === service.slug);

  return (
    <article className="mx-auto w-full max-w-[1440px] px-5 pb-12 pt-4 sm:px-8 sm:pt-6 lg:px-10 max-[720px]:!px-6">
      <a
        className="inline-flex items-center gap-1.5 text-[12px] font-extrabold text-[#2e6840] hover:underline"
        href="/services"
      >
        <ArrowLeft aria-hidden="true" size={15} />
        All J.M. services
      </a>

      <header className="mt-4 grid overflow-hidden rounded-[26px] border border-[#dce8db] bg-[#eef4ed] lg:grid-cols-[1.05fr_.95fr] max-[720px]:rounded-none max-[720px]:mx-[-24px] max-[720px]:w-[calc(100%_+_48px)] max-[720px]:border-0">
        <div className="flex flex-col items-start justify-center p-7 sm:p-10 lg:p-12">
          <div className="flex flex-wrap items-center gap-2">
            <span className="grid h-8 w-8 place-items-center rounded-full bg-[#173e29] text-[10px] font-extrabold text-white">
              {index >= 0 ? `0${index + 1}` : "JM"}
            </span>
            <SectionTag>{service.eyebrow}</SectionTag>
          </div>
          <h1 className="mt-4 max-w-[560px] text-[34px] font-extrabold leading-[1.04] tracking-[-.045em] text-[#112418] sm:text-[46px] lg:text-[52px]">
            {service.title}
          </h1>
          <p className="mt-4 max-w-[520px] text-[14px] leading-relaxed text-[#3d5444] sm:text-[15px]">
            {service.intro}
          </p>
          <div className="mt-7 flex flex-wrap gap-2.5">
            <a
              className="inline-flex min-h-[43px] items-center justify-center gap-2 rounded-full bg-[#173e29] px-5 text-[12px] font-extrabold text-white transition hover:-translate-y-0.5 hover:bg-[#2c6645]"
              href={messageHref}
              rel="noopener noreferrer"
              target="_blank"
            >
              <MessageCircle aria-hidden="true" size={17} />
              Ask on WhatsApp
              <ArrowUpRight aria-hidden="true" size={15} />
            </a>
            <a
              className="inline-flex min-h-[43px] items-center justify-center gap-2 rounded-full border border-[#a9b7ab] bg-white px-5 text-[12px] font-extrabold text-[#234631] transition hover:bg-[#f7fbf6]"
              href={business.phoneHref}
            >
              <Phone aria-hidden="true" size={16} />
              Call the shop
            </a>
          </div>
          <p className="mt-4 max-w-[460px] text-[11px] leading-relaxed text-[#657369]">
            WhatsApp opens a draft; tap Send there. No price, stock or visit is
            confirmed by this page.
          </p>
        </div>

        <div className="relative min-h-[260px] lg:min-h-[460px]">
          <img
            alt={service.imageAlt}
            className="absolute inset-0 h-full w-full object-cover"
            height="700"
            loading="eager"
            src={Assets[service.image]}
            width="900"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-[#0d2215]/30 to-transparent lg:bg-gradient-to-r lg:from-[#eef4ed]/25 lg:to-transparent"
          />
        </div>
      </header>

      <section
        aria-labelledby="service-steps-title"
        className="mt-4 grid gap-4 lg:grid-cols-[1.5fr_.7fr]"
      >
        <div className="rounded-[24px] border border-[#e2ebe0] bg-white p-6 sm:p-8">
          <SectionTag>How to get started</SectionTag>
          <h2
            className="mt-3.5 max-w-[520px] text-[28px] font-extrabold leading-[1.08] tracking-[-.04em] text-[#112418] sm:text-[34px]"
            id="service-steps-title"
          >
            A clearer next step, from the first message.
          </h2>
          <div className="mt-6 grid gap-3 sm:grid-cols-3">
            {service.process.map((step, stepIndex) => (
              <div
                className="rounded-2xl border border-[#e7ede5] bg-[#f8faf7] p-4"
                key={step.title}
              >
                <span className="text-[11px] font-extrabold text-[#32724a]">
                  0{stepIndex + 1}
                </span>
                <h3 className="mt-2 text-[16px] font-extrabold leading-tight tracking-[-.02em] text-[#152b1c]">
                  {step.title}
                </h3>
                <p className="mt-1.5 text-[12px] leading-relaxed text-[#536459]">
                  {step.copy}
                </p>
              </div>
            ))}
          </div>
        </div>

        <aside className="rounded-[24px] bg-[#173c29] p-6 text-white sm:p-7">
          <h2 className="text-[20px] font-extrabold leading-tight tracking-[-.03em]">
            Helpful details to share
          </h2>
          <ul className="mt-4 space-y-3">
            {service.questions.map((question) => (
              <li
                className="flex gap-2.5 text-[12px] leading-relaxed text-[#e2eee3]"
                key={question}
              >
                <Check
                  aria-hidden="true"
                  className="mt-0.5 shrink-0 text-[#c6e9c6]"
                  size={16}
                />
                {question}
              </li>
            ))}
          </ul>
          <a
            className="mt-6 inline-flex items-center gap-1.5 text-[12px] font-extrabold text-white underline underline-offset-4"
            href="/#enquire"
          >
            Prepare a detailed enquiry
            <ArrowUpRight aria-hidden="true" size={15} />
          </a>
        </aside>
      </section>

      <section
        aria-labelledby="service-guide-title"
        className="mt-4 grid gap-6 rounded-[24px] bg-[#edf3eb] p-6 sm:p-8 lg:grid-cols-[.8fr_1.2fr] lg:p-10"
      >
        <div>
          <SectionTag>Useful to know</SectionTag>
          <h2
            className="mt-3.5 max-w-[420px] text-[28px] font-extrabold leading-[1.08] tracking-[-.04em] text-[#112418] sm:text-[34px]"
            id="service-guide-title"
          >
            {service.guideTitle}
          </h2>
          <p className="mt-3 max-w-[440px] text-[13px] leading-relaxed text-[#48614f]">
            {service.guideIntro}
          </p>
        </div>
        <ul className="grid gap-2.5 sm:grid-cols-2">
          {service.insights.map((item) => (
            <li
              className="rounded-xl border border-[#e4eee1] bg-white p-4"
              key={item.title}
            >
              <strong className="block text-[13.5px] font-extrabold text-[#152b1c]">
                {item.title}
              </strong>
              <span className="mt-1 block text-[12px] leading-relaxed text-[#536459]">
                {item.copy}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section
        aria-labelledby="service-faq-title"
        className="mt-4 grid gap-6 rounded-[24px] border border-[#e1e9e0] bg-white p-6 sm:p-8 lg:grid-cols-[.6fr_1.4fr] lg:p-10"
      >
        <div>
          <SectionTag>Good to know</SectionTag>
          <h2
            className="mt-3.5 text-[28px] font-extrabold leading-[1.08] tracking-[-.04em] text-[#112418] sm:text-[34px]"
            id="service-faq-title"
          >
            Questions before you travel?
          </h2>
          <p className="mt-3 max-w-[360px] text-[13px] leading-relaxed text-[#536456]">
            If your question is not here, call the shop and describe what you
            drive. The team will point you to the right next step.
          </p>
        </div>
        <div className="divide-y divide-[#e6ede5]">
          {service.faq.map((item) => (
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

      <aside className="mt-4 grid gap-3 sm:grid-cols-2">
        <a
          className="group flex items-center gap-3 rounded-2xl bg-[#f0f4ee] p-3 transition-colors hover:bg-[#e5f0e4]"
          href={business.mapHref}
          rel="noopener noreferrer"
          target="_blank"
        >
          <img
            alt="The real J.M. Tyre Services shop sign in Mulund West"
            className="h-[76px] w-[104px] shrink-0 rounded-xl object-cover"
            height="100"
            loading="lazy"
            src={Assets.Storefront}
            width="140"
          />
          <span className="min-w-0">
            <span className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wide text-[#2f6b45]">
              <MapPin aria-hidden="true" size={14} />
              Visit us
            </span>
            <strong className="mt-1 block text-[14px] font-extrabold leading-tight text-[#152b1c]">
              Goshala Road, Mulund West
            </strong>
            <small className="mt-1 block text-[11px] leading-snug text-[#597160]">
              Opposite Aishwarya Tower · current hours on Maps
            </small>
          </span>
          <ArrowUpRight
            aria-hidden="true"
            className="ml-auto shrink-0 text-[#214c30]"
            size={17}
          />
        </a>
        <a
          className="group flex items-center gap-3 rounded-2xl bg-[#f0f4ee] p-4 text-[13px] font-extrabold text-[#152b1c] transition-colors hover:bg-[#e5f0e4]"
          href={business.mapHref}
          rel="noopener noreferrer"
          target="_blank"
        >
          <Star aria-hidden="true" className="shrink-0 text-[#214c30]" size={20} />
          Read our Google reviews
          <ArrowUpRight
            aria-hidden="true"
            className="ml-auto shrink-0 text-[#214c30]"
            size={16}
          />
        </a>
      </aside>

      <div className="mt-6 flex flex-col items-start justify-between gap-4 rounded-[22px] bg-[#153c28] px-6 py-7 text-white sm:flex-row sm:items-center sm:px-9 max-[720px]:rounded-none max-[720px]:mx-[-24px] max-[720px]:w-[calc(100%_+_48px)]">
        <div>
          <h2 className="text-[22px] font-extrabold leading-tight tracking-[-.03em] sm:text-[28px]">
            Ready to talk it through?
          </h2>
          <p className="mt-1.5 max-w-[520px] text-[13px] leading-relaxed text-[#d9e9d9]">
            Send the team your vehicle and tyre details, or call for the
            quickest answer.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a
            className="inline-flex min-h-[41px] items-center justify-center gap-2 rounded-full bg-white px-4 text-[12px] font-extrabold text-[#12251a] transition hover:bg-[#eaf3e7]"
            href={messageHref}
            rel="noopener noreferrer"
            target="_blank"
          >
            <MessageCircle aria-hidden="true" size={16} />
            WhatsApp
          </a>
          <a
            className="inline-flex min-h-[41px] items-center justify-center gap-2 rounded-full border border-white/35 px-4 text-[12px] font-extrabold text-white transition hover:bg-white/10"
            href={business.phoneHref}
          >
            <Phone aria-hidden="true" size={15} />
            Call
          </a>
        </div>
      </div>
    </article>
  );
}
