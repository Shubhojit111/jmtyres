/* NotFound.jsx — shared 404 block; rendered inside each route group's not-found.js. */
import { ArrowUpRight } from "lucide-react";
import PillLink from "./PillLink";
import Brand from "./Brand";
import { business } from "@/lib/data/business";

function SecondaryLink({ href, children }) {
  return (
    <a
      className="inline-flex min-h-[39px] w-fit items-center justify-center gap-[10px] rounded-full border border-[#cddccf] bg-white px-[17px] text-xs font-extrabold text-[#12251a] transition hover:bg-[#edf4ea]"
      href={href}
    >
      <span>{children}</span>
      <ArrowUpRight aria-hidden="true" size={16} strokeWidth={2} />
    </a>
  );
}

function Card() {
  return (
    <div className="overflow-hidden rounded-[22px] bg-[#f4f8f2] px-6 py-14 text-center sm:px-12 sm:py-20">
      <span className="inline-flex rounded-full border border-[#cbdfcd] bg-white px-3 py-1 text-[10px] font-extrabold uppercase tracking-[.16em] text-[#2d6541]">
        Page not found
      </span>
      <p
        aria-hidden="true"
        className="mt-6 text-[86px] font-extrabold leading-[.85] tracking-[-.09em] text-[#143b27] sm:text-[128px]"
      >
        404
      </p>
      <h1 className="mt-5 text-[26px] font-extrabold tracking-[-.06em] sm:text-[36px]">
        This page could not be found.
      </h1>
      <p className="mx-auto mt-3 max-w-[470px] text-[13px] leading-relaxed text-[#536456]">
        The address may be mistyped, or the page has moved. Start again from
        the homepage or continue browsing the catalogue.
      </p>
      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        <PillLink href="/">Back to homepage</PillLink>
        <SecondaryLink href="/find-tyres">Browse catalogue</SecondaryLink>
        <SecondaryLink href="/find-tyres">Find tyres</SecondaryLink>
      </div>
    </div>
  );
}

/** `standalone` is used by the root not-found, which sits outside Navbar/Footer layouts. */
export default function NotFound({ standalone = false }) {
  if (!standalone)
    return (
      <section className="mx-auto w-full max-w-[1600px] px-4 pb-16 pt-10 sm:px-6 sm:pb-24 sm:pt-14 lg:px-10">
        <Card />
      </section>
    );
  return (
    <div className="site-shell flex min-h-screen flex-col bg-white">
      <header className="border-b border-[#e7ebe5] bg-white">
        <div className="mx-auto flex w-full max-w-[1600px] items-center justify-between gap-4 px-4 py-3.5 sm:px-6 lg:px-10">
          <Brand />
          <nav
            aria-label="Quick links"
            className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[12px] font-extrabold text-[#2c6740]"
          >
            <a href="/">Home</a>
            <a href="/find-tyres">Catalogue</a>
            <a href="/find-tyres">Find tyres</a>
            <a href="/contact">Contact</a>
          </nav>
        </div>
      </header>
      <main className="flex-1">
        <section className="mx-auto w-full max-w-[1600px] px-4 pb-16 pt-10 sm:px-6 sm:pb-24 sm:pt-14 lg:px-10">
          <Card />
        </section>
      </main>
      <footer className="border-t border-[#e7ebe5] bg-[#f1f2f0]">
        <div className="mx-auto flex w-full max-w-[1600px] flex-wrap items-center justify-between gap-3 px-4 py-5 text-[11.5px] font-semibold text-[#576059] sm:px-6 lg:px-10">
          <strong className="text-[13px] font-extrabold tracking-[-.03em] text-[#111713]">
            {business.name}
          </strong>
          <a
            className="text-[#295b3a] underline underline-offset-3"
            href={business.mapHref}
            rel="noopener noreferrer"
            target="_blank"
          >
            {business.phoneDisplay}
          </a>
        </div>
      </footer>
    </div>
  );
}
