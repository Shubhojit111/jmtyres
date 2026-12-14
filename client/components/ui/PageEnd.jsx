/* Simple and truthful next step for local pages. */
"use client";
import { Phone, Wrench } from "lucide-react";
import PillLink from "@/components/ui/PillLink";
import { useBusiness } from "@/components/store/BusinessProvider";

export default function PageEnd({
  title,
  description,
  href = "/find-tyres",
  action = "Find my tyres",
}) {
  const business = useBusiness();
  return (
    <aside className="page-bottom-cta relative mx-auto mt-12 flex w-full max-w-[1180px] flex-col items-start justify-between gap-7 overflow-hidden rounded-[26px] bg-gradient-to-br from-[#1a4830] via-[#153c28] to-[#0c2818] px-6 py-9 text-white shadow-[0_34px_70px_-42px_rgba(11,38,23,.85)] sm:mt-14 sm:flex-row sm:items-center sm:gap-10 sm:px-11 sm:py-11">
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -right-20 -top-28 h-72 w-72 rounded-full bg-[#3f8a5b]/25 blur-3xl"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-28 -left-16 h-64 w-64 rounded-full bg-[#8fd0a1]/12 blur-3xl"
      />
      <Wrench
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-6 right-6 hidden h-44 w-44 rotate-[18deg] text-white/[.05] sm:block"
        strokeWidth={1}
      />

      <div className="relative z-10 max-w-[620px]">
        <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-[10px] font-extrabold uppercase tracking-[.16em] text-[#cfe8d4]">
          <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-[#8fd0a1]" />
          Next step
        </span>
        <h2 className="mt-4 text-[27px] font-extrabold leading-[1.1] tracking-[-.04em] sm:text-[clamp(28px,3vw,40px)]">
          {title}
        </h2>
        <p className="mt-3 max-w-[560px] text-[13.5px] leading-relaxed text-[#cfe0d1]">
          {description}
        </p>
      </div>

      <div className="relative z-10 flex flex-col items-start gap-2.5 sm:flex-row sm:items-center">
        <PillLink className="!min-h-[46px]" href={href} light>
          {action}
        </PillLink>
        <a
          className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-full border border-white/30 bg-white/[.06] px-5 text-xs font-extrabold text-white backdrop-blur-sm transition hover:border-white/60 hover:bg-white/15"
          href={business.phoneHref}
        >
          <Phone aria-hidden="true" size={15} />
          Call the shop
        </a>
      </div>
    </aside>
  );
}
