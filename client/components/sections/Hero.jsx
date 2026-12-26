/* Hero.jsx — full-screen intro that pins and shrinks smoothly into the framed card on scroll. */
"use client";
import { useEffect, useLayoutEffect, useRef } from "react";
import { CircleGauge, Star, Wrench } from "lucide-react";
import Assets from "@/assets/Assets";
import PillLink from "@/components/ui/PillLink";
import { useBusiness } from "@/components/store/BusinessProvider";

const heroBenefits = [
  { label: "Tyres for every drive", Icon: CircleGauge },
  { label: "Practical wheel care", Icon: Wrench },
];

const defaultContent = {
  heroIntroLine1: "Confidence in",
  heroIntroLine2: "every kilometre.",
  heroLocation: "YOUR LOCAL TYRE EXPERTS · MULUND WEST",
  heroLine1: "Tyres & wheel care.",
  heroLine2: "Mulund West.",
  heroDescription:
    "Need new tyres or wheel care? Tell us your vehicle or tyre size. We can check options and fitted pricing before you visit.",
  heroImage: "HeroMountainDrive",
};

export default function Hero({ content }) {
  const business = useBusiness();
  const c = { ...defaultContent, ...(content || {}) };
  const heroImageSrc =
    Assets[c.heroImage] ||
    (c.heroImage &&
    (c.heroImage.startsWith("/") || c.heroImage.startsWith("http"))
      ? c.heroImage
      : null) ||
    Assets.HeroMountainDrive;

  const runwayRef = useRef(null);
  const stageRef = useRef(null);
  const sectionRef = useRef(null);
  const imgRef = useRef(null);
  const introRef = useRef(null);
  const bottomRef = useRef(null);
  const benefitsRef = useRef(null);

  const useIsomorphicLayoutEffect =
    typeof window !== "undefined" ? useLayoutEffect : useEffect;

  useIsomorphicLayoutEffect(() => {
    const runway = runwayRef.current;
    const stage = stageRef.current;
    const el = sectionRef.current;
    if (!runway || !stage || !el) return undefined;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      runway.style.height = "auto";
      runway.style.marginTop = "0px";
      stage.style.position = "relative";
      stage.style.height = "auto";
      stage.style.paddingTop = "0px";
      return undefined;
    }

    let raf = 0;
    const apply = () => {
      raf = 0;
      const mobile = window.innerWidth <= 720;
      const runwayScroll = mobile ? 220 : 360;
      const navOffset = mobile ? 66 : 100; // 80px navbar + 20px pt-5
      const targetH = mobile ? 560 : 624;
      const fullH = window.innerHeight || 820;

      runway.style.marginTop = `-${navOffset}px`;
      runway.style.height = `${Math.round(fullH + runwayScroll)}px`;

      const p = Math.min(1, Math.max(0, window.scrollY / runwayScroll));
      const eased = 1 - Math.pow(1 - p, 2.2);
      const inv = 1 - eased;

      stage.style.height = `${Math.round(fullH)}px`;
      stage.style.paddingTop = `${(navOffset * eased).toFixed(1)}px`;

      el.style.height = `${Math.round(targetH + (fullH - targetH) * inv)}px`;
      el.style.borderRadius = mobile ? "0px" : `${(22 * eased).toFixed(1)}px`;

      if (!mobile) {
        const vw = document.documentElement.clientWidth || window.innerWidth;
        const containerW = runway.clientWidth || vw;
        const extraW = Math.max(0, vw - containerW);
        el.style.width = `calc(100% + ${(extraW * inv).toFixed(1)}px)`;
        el.style.marginLeft = `${((-extraW / 2) * inv).toFixed(1)}px`;
      } else {
        el.style.width = "";
        el.style.marginLeft = "";
      }

      if (imgRef.current) {
        imgRef.current.style.transform = `scale(${(1 + 0.06 * inv).toFixed(4)})`;
      }
      if (introRef.current) {
        const introTop = mobile ? 28 + 54 * inv : 48 + 60 * inv;
        introRef.current.style.top = `${introTop.toFixed(1)}px`;
      }
      if (bottomRef.current) {
        bottomRef.current.style.transform = `translate3d(0, ${(-12 * inv).toFixed(1)}px, 0)`;
      }
      if (benefitsRef.current) {
        benefitsRef.current.style.transform = `translate3d(0, ${(16 * inv).toFixed(1)}px, 0)`;
      }
    };

    const onScroll = () => {
      if (!raf) raf = window.requestAnimationFrame(apply);
    };
    apply();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    return () => {
      if (raf) window.cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  return (
    <div className="hero-runway" ref={runwayRef}>
      <div className="hero-stage" ref={stageRef}>
        <section
          aria-label="J.M. Tyre Services introduction"
          className="hero-section relative isolate flex w-full flex-col items-center overflow-hidden bg-[#26352a] text-white will-change-[height,border-radius,width,margin-left]"
          id="hero"
          ref={sectionRef}
        >
          <img
            alt="J.M. Tyre Services cover"
            aria-hidden="true"
            className="hero-image absolute inset-0 z-0 h-full w-full max-w-none object-cover object-center will-change-transform max-[720px]:object-[60%_center]"
            fetchPriority="high"
            height="887"
            ref={imgRef}
            src={heroImageSrc}
            width="1774"
          />
          <span
            aria-hidden="true"
            className="hero-shade absolute inset-0 z-10 [background:linear-gradient(90deg,rgba(6,18,15,.51)_0%,rgba(6,18,15,.24)_35%,rgba(6,18,15,0)_69%),_linear-gradient(0deg,rgba(4,13,11,.55)_0%,rgba(4,13,11,0)_51%)] max-[720px]:[background:linear-gradient(0deg,rgba(5,13,9,.87)_0%,rgba(5,13,9,.48)_37%,rgba(5,13,9,.08)_75%),_linear-gradient(90deg,rgba(4,15,9,.35),transparent)]"
          />
          <div
            className="hero-intro absolute z-20 left-12 top-[108px] flex flex-col gap-4 text-[19px] font-semibold leading-[1.11] tracking-[-.065em] max-[720px]:left-6 max-[720px]:top-[82px] max-[720px]:gap-2.5 max-[720px]:text-[17px]"
            ref={introRef}
          >
            <span className="small-dash block h-[1px] w-[34px] bg-white/90" />
            <span>
              {c.heroIntroLine1}
              <br />
              {c.heroIntroLine2}
            </span>
          </div>
          <div
            className="hero-bottom absolute bottom-9 left-12 z-20 max-w-[760px] will-change-transform [&_h1]:m-0 [&_h1]:text-[clamp(52px,4.35vw,67px)] [&_h1]:font-extrabold [&_h1]:leading-[.99] [&_h1]:tracking-[-.077em] [&_h1]:[text-wrap:balance] max-[720px]:bottom-6 max-[720px]:left-5 max-[720px]:right-5 max-[720px]:max-w-none max-[720px]:[&_h1]:text-[clamp(36px,10vw,52px)] max-[720px]:[&_h1]:leading-none"
            ref={bottomRef}
          >
            <p
              className="hero-location m-0 mb-2.5 text-[11px] font-extrabold tracking-[.15em] text-white/85 max-[720px]:text-[9px] max-[720px]:tracking-[.12em]"
            >
              {c.heroLocation}
            </p>
            <h1>
              {c.heroLine1}
              <br />
              {c.heroLine2}
            </h1>
            <p
              className="hero-description my-4 text-[14px] font-semibold leading-[1.38] tracking-[-.025em] max-[720px]:my-3 max-[720px]:max-w-[325px] max-[720px]:text-[12px] max-[720px]:leading-[1.43] max-[720px]:[&_br]:hidden"
            >
              {c.heroDescription}
            </p>
            <div className="hero-actions flex flex-wrap items-center gap-2.5 [&_.pill-button]:min-h-[43px] max-[720px]:gap-1.5 max-[720px]:[&_.pill-button]:min-h-[40px] max-[720px]:[&_.pill-button]:gap-1.5 max-[720px]:[&_.pill-button]:px-3 max-[720px]:[&_.pill-button]:text-[10.5px] max-[720px]:[&_.pill-button_svg]:h-3 max-[720px]:[&_.pill-button_svg]:w-3 max-[375px]:items-stretch max-[375px]:[&_.hero-cta]:flex-[1_1_100%] max-[375px]:[&_.hero-cta-call]:flex-[0_1_auto]">
              <PillLink
                className="hero-cta border border-white/90 bg-[#030e0b]/75"
                href="#find-tyres"
              >
                Check tyres &amp; price
              </PillLink>
              <PillLink
                className="hero-cta-call border border-white/90"
                href={business.phoneHref}
                light
              >
                Call now
              </PillLink>
            </div>
          </div>
          <div
            aria-label="Our services and reviews"
            className="hero-benefits absolute right-6 top-[36%] z-20 flex flex-col items-end gap-2 will-change-transform max-[720px]:left-5 max-[720px]:right-auto max-[720px]:top-[174px] max-[720px]:items-start max-[720px]:gap-1 max-[375px]:top-[155px]"
            ref={benefitsRef}
          >
            {heroBenefits.map(({ label, Icon }) => (
              <span
                className="hero-benefit inline-flex min-h-[38px] min-w-[170px] items-center gap-2.5 rounded-full border border-white/30 bg-[#1f2a1d]/35 py-1.5 pl-2 pr-3 text-[12px] font-bold tracking-[-.03em] backdrop-blur-[5px] [&_svg]:inline-flex [&_svg]:h-[27px] [&_svg]:w-[27px] [&_svg]:shrink-0 [&_svg]:items-center [&_svg]:justify-center [&_svg]:rounded-full [&_svg]:border [&_svg]:border-white/40 [&_svg]:p-1 max-[720px]:min-h-[30px] max-[720px]:min-w-0 max-[720px]:gap-1.5 max-[720px]:py-1 max-[720px]:pl-1 max-[720px]:pr-2.5 max-[720px]:text-[9px] max-[720px]:[&_svg]:h-5 max-[720px]:[&_svg]:w-5 max-[720px]:[&_svg]:p-1"
                key={label}
              >
                <Icon aria-hidden="true" size={20} strokeWidth={1.7} />
                {label}
              </span>
            ))}
            <a
              className="hero-benefit hero-benefit-link inline-flex min-h-[38px] min-w-[170px] items-center gap-2.5 rounded-full border border-white/30 bg-[#1f2a1d]/35 py-1.5 pl-2 pr-3 text-[12px] font-bold tracking-[-.03em] backdrop-blur-[5px] transition-colors duration-300 hover:border-white/80 hover:bg-[#1f402a]/90 [&_svg]:inline-flex [&_svg]:h-[27px] [&_svg]:w-[27px] [&_svg]:shrink-0 [&_svg]:items-center [&_svg]:justify-center [&_svg]:rounded-full [&_svg]:border [&_svg]:border-white/40 [&_svg]:p-1 max-[720px]:min-h-[30px] max-[720px]:min-w-0 max-[720px]:gap-1.5 max-[720px]:py-1 max-[720px]:pl-1 max-[720px]:pr-2.5 max-[720px]:text-[9px] max-[720px]:[&_svg]:h-5 max-[720px]:[&_svg]:w-5 max-[720px]:[&_svg]:p-1"
              href={business.mapHref}
              rel="noopener noreferrer"
              target="_blank"
            >
              <Star aria-hidden="true" size={20} strokeWidth={1.7} />
              Read Google reviews
            </a>
          </div>
        </section>
      </div>
    </div>
  );
}
