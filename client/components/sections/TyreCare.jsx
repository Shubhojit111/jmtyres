/* TyreCare.jsx — two contrasted care programmes with enquiry CTAs, no false booking flow. */
"use client";
import { Check, Crown, Flower2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import Assets from "@/assets/Assets";
import PillLink from "@/components/ui/PillLink";
import { useBusiness } from "@/components/store/BusinessProvider";
import { careOptions } from "@/lib/data/services";

export default function TyreCare() {
  const business = useBusiness();
  const [essential, complete] = careOptions;
  const gridRef = useRef(null);
  const [maskHidden, setMaskHidden] = useState(false);

  // Progressive enhancement: photos stay visible for SSR/no-JS. Once mounted,
  // cards below the fold arm their clip-path mask and wipe open (right to left)
  // when they scroll into view.
  useEffect(() => {
    const node = gridRef.current;
    if (!node) return undefined;
    if (
      typeof IntersectionObserver === "undefined" ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return undefined;
    }
    if (node.getBoundingClientRect().top < window.innerHeight * 0.9) {
      return undefined;
    }
    setMaskHidden(true);
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setMaskHidden(false);
            observer.disconnect();
          }
        }
      },
      { rootMargin: "0px 0px -10% 0px", threshold: 0.18 },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <section className="care-section" id="care">
      <div className="care-heading">
        <h2 className="mask-reveal">
          The right care
          <br />
          for your wheels.
        </h2>
        <p>Ask what suits your vehicle — no fixed package required.</p>
      </div>
      <div
        className={`care-grid stagger-group care-mask${maskHidden ? " care-mask-hidden" : ""}`}
        ref={gridRef}
      >
        <div className="care-card care-card-essential">
          <img
            alt="Tyre technician fitting a wheel in a workshop"
            className="care-card-photo"
            decoding="async"
            loading="lazy"
            src={Assets.WorkshopFitting}
          />
          <span className="care-card-shade" aria-hidden="true" />
          <div className="care-card-text">
            <Flower2 aria-hidden="true" size={28} strokeWidth={1.6} />
            <h3>{essential.title}</h3>
            <p>{essential.copy}</p>
            <ul>
              {(essential.items || []).map((item) => (
                <li key={item}>
                  <Check aria-hidden="true" size={17} strokeWidth={2} />
                  {item}
                </li>
              ))}
            </ul>
            <PillLink href={business.phoneHref} light>
              Call about care
            </PillLink>
          </div>
        </div>
        <div className="care-card care-card-complete">
          <img
            alt="Stacks of car tyres in a tyre shop"
            className="care-card-photo"
            decoding="async"
            loading="lazy"
            src={Assets.TireStacks}
          />
          <span className="care-card-shade" aria-hidden="true" />
          <div className="care-card-text">
            <Crown aria-hidden="true" size={28} strokeWidth={1.6} />
            <h3>{complete.title}</h3>
            <p>{complete.copy}</p>
            <ul>
              {(complete.items || []).map((item) => (
                <li key={item}>
                  <Check aria-hidden="true" size={17} strokeWidth={2} />
                  {item}
                </li>
              ))}
            </ul>
            <PillLink href={business.phoneHref}>Call about care</PillLink>
          </div>
        </div>
      </div>
    </section>
  );
}
