"use client";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ArrowRight, ArrowUpRight, Check } from "lucide-react";
import Assets from "@/assets/Assets";
import SectionTag from "@/components/ui/SectionTag";

/**
 * ServicesExplorer — a tabbed service directory. One service is expanded at a
 * time so the page stays scannable, while every detail page remains reachable.
 * The active tab is tracked by a sliding pill indicator and the panel content
 * cross-fades so switching feels smooth rather than instantaneous.
 */
export default function ServicesExplorer({ services }) {
  const [active, setActive] = useState(0);
  const [indicator, setIndicator] = useState({ top: 0, height: 0 });
  const tabRefs = useRef([]);
  const current = services[active];

  const measure = () => {
    const el = tabRefs.current[active];
    if (!el) return;
    setIndicator({ top: el.offsetTop, height: el.offsetHeight });
  };

  // useLayoutEffect avoids a visible jump on first paint; fall back to
  // useEffect during SSR-rendered hydration on the server.
  const useIsomorphicLayoutEffect =
    typeof window !== "undefined" ? useLayoutEffect : useEffect;

  useIsomorphicLayoutEffect(() => {
    measure();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, services]);

  useEffect(() => {
    const onResize = () => measure();
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active]);

  return (
    <section aria-labelledby="services-directory-title" className="page-block">
      <style>{`
        @keyframes jm-tab-panel-in {
          from { opacity: 0; transform: translateY(8px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .jm-tab-panel-in { animation: jm-tab-panel-in .32s cubic-bezier(.2,.7,.25,1) both; }
        @media (prefers-reduced-motion: reduce) {
          .jm-tab-panel-in { animation: none; }
        }
      `}</style>

      <div className="flex flex-col items-start justify-between gap-4 md:flex-row md:items-end">
        <div>
          <SectionTag>Our services</SectionTag>
          <h2
            className="mt-3.5 max-w-[640px] text-[30px] font-extrabold leading-[1.08] tracking-[-.04em] text-[#112418] sm:text-[42px]"
            id="services-directory-title"
          >
            Four clear ways we can help.
          </h2>
        </div>
        <p className="max-w-[370px] text-[13.5px] leading-relaxed text-[#536456]">
          Pick a service to see what to share before you visit, then open the
          full guide for the detail.
        </p>
      </div>

      <div className="mt-8 grid gap-5 lg:grid-cols-[minmax(0,0.82fr)_minmax(0,1.4fr)]">
        <div
          aria-label="Choose a service"
          className="relative flex flex-col gap-2"
          role="tablist"
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 z-0 rounded-2xl bg-[#173e29] shadow-[0_18px_36px_-24px_rgba(17,45,29,.8)] transition-[top,height] duration-300 ease-[cubic-bezier(.4,0,.2,1)]"
            style={{ top: indicator.top, height: indicator.height }}
          />
          {services.map((service, index) => {
            const selected = index === active;
            return (
              <button
                aria-controls="service-panel"
                aria-selected={selected}
                className={`group relative z-10 flex items-center gap-3.5 rounded-2xl border px-4 py-4 text-left transition-colors duration-300 ${
                  selected
                    ? "border-transparent bg-transparent text-white"
                    : "border-[#e0e9de] bg-white text-[#152b1c] hover:border-[#a9c1ab] hover:bg-[#f7faf5]"
                }`}
                id={`service-tab-${service.slug}`}
                key={service.slug}
                onClick={() => setActive(index)}
                ref={(node) => {
                  tabRefs.current[index] = node;
                }}
                role="tab"
                type="button"
              >
                <span
                  className={`grid h-9 w-9 shrink-0 place-items-center rounded-full text-[11px] font-extrabold transition-colors duration-300 ${
                    selected
                      ? "bg-white/15 text-white"
                      : "bg-[#eaf1e8] text-[#2c603f]"
                  }`}
                >
                  0{index + 1}
                </span>
                <span className="min-w-0 flex-1">
                  <span
                    className={`block text-[15px] font-extrabold leading-tight tracking-[-.02em] transition-colors duration-300 ${
                      selected ? "text-white" : "text-[#152b1c]"
                    }`}
                  >
                    {service.shortTitle || service.title}
                  </span>
                  <span
                    className={`mt-1 block text-[11px] font-semibold transition-colors duration-300 ${
                      selected ? "text-[#c9dfcb]" : "text-[#6a7d6e]"
                    }`}
                  >
                    {service.eyebrow}
                  </span>
                </span>
                <ArrowRight
                  aria-hidden="true"
                  className={`transition-all duration-300 ${
                    selected
                      ? "translate-x-0 text-white"
                      : "text-[#7d9182] group-hover:translate-x-0.5"
                  }`}
                  size={17}
                />
              </button>
            );
          })}
        </div>

        <div
          aria-labelledby={`service-tab-${current.slug}`}
          className="overflow-hidden rounded-[22px] border border-[#e0e9de] bg-white shadow-[0_20px_50px_-40px_rgba(17,45,29,.55)]"
          id="service-panel"
          role="tabpanel"
        >
          <div
            className="jm-tab-panel-in grid h-full sm:grid-cols-[0.9fr_1.1fr]"
            key={current.slug}
          >
            <div className="relative min-h-[220px] overflow-hidden bg-[#173624]">
              <img
                alt={current.imageAlt}
                className="h-full w-full object-cover"
                height="500"
                loading="lazy"
                src={Assets[current.image]}
                width="600"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-[#0c2115]/65 via-transparent to-transparent sm:bg-gradient-to-r sm:from-transparent sm:to-transparent"
              />
              
            </div>

            <div className="flex flex-col p-6 sm:p-7">
              <h3 className="text-[24px] font-extrabold leading-tight tracking-[-.035em] text-[#112418]">
                {current.shortTitle || current.title}
              </h3>
              <p className="mt-2.5 text-[13px] leading-relaxed text-[#536456]">
                {current.intro}
              </p>

              <p className="mt-5 text-[10px] font-extrabold uppercase tracking-[.14em] text-[#2f6b45]">
                Have this ready
              </p>
              <ul className="mt-2 space-y-2">
                {current.questions.map((question) => (
                  <li
                    className="flex gap-2 text-[12px] leading-relaxed text-[#465c4b]"
                    key={question}
                  >
                    <Check
                      aria-hidden="true"
                      className="mt-0.5 shrink-0 text-[#2f6b45]"
                      size={15}
                    />
                    <span>{question}</span>
                  </li>
                ))}
              </ul>

              <a
                className="mt-auto inline-flex w-fit items-center gap-1.5 pt-6 text-[12px] font-extrabold text-[#1e5233] underline decoration-[#8cb398] underline-offset-4 transition-colors hover:text-[#11351f]"
                href={`/services/${current.slug}`}
              >
                Explore this service{" "}
                <ArrowUpRight aria-hidden="true" size={15} />
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
