/* not-found.js — 404 for unknown admin sections, inside the admin shell. */
import { ArrowUpRight } from "lucide-react";

export default function AdminNotFound() {
  return (
    <div className="overflow-hidden rounded-[22px] bg-[#143b27] px-6 py-14 text-center text-white sm:px-12 sm:py-20">
      <span className="inline-flex rounded-full border border-white/30 px-3 py-1 text-[10px] font-extrabold uppercase tracking-[.16em] text-[#a9c6b1]">
        Admin panel
      </span>
      <p
        aria-hidden="true"
        className="mt-6 text-[86px] font-extrabold leading-[.85] tracking-[-.09em] sm:text-[128px]"
      >
        404
      </p>
      <h1 className="mt-5 text-[26px] font-extrabold tracking-[-.06em] sm:text-[36px]">
        This admin section could not be found.
      </h1>
      <p className="mx-auto mt-3 max-w-[460px] text-[13px] leading-relaxed text-[#a9c6b1]">
        The link may be out of date. Return to the dashboard to continue
        managing the shop.
      </p>
      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        <a
          className="inline-flex min-h-[39px] items-center justify-center gap-[10px] rounded-full bg-white px-[17px] text-xs font-extrabold text-[#143b27] transition hover:bg-[#e6f0e4]"
          href="/admin"
        >
          <span>Back to dashboard</span>
          <ArrowUpRight aria-hidden="true" size={16} strokeWidth={2} />
        </a>
        <a
          className="inline-flex min-h-[39px] items-center justify-center gap-[10px] rounded-full border border-white/40 px-[17px] text-xs font-extrabold text-white transition hover:bg-white/10"
          href="/find-tyres"
        >
          <span>View public catalogue</span>
          <ArrowUpRight aria-hidden="true" size={16} strokeWidth={2} />
        </a>
      </div>
    </div>
  );
}
