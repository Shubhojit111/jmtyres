/* Engineering.jsx — interactive service tabs and the reference's one-large/two-small workshop layout. */
"use client";
import { CircleCheck, Layers3, ShieldCheck } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import Assets from "@/assets/Assets";
import PillLink from "@/components/ui/PillLink";
import { serviceTabs } from "@/lib/data/services";

export default function Engineering() {
  const [activeId, setActiveId] = useState(serviceTabs[0].id);
  const [servicesOpen, setServicesOpen] = useState(null);
  const sectionRef = useRef(null);
  const active = serviceTabs.find((item) => item.id === activeId);
  const servicesCollapsed = servicesOpen === false;

  // Progressive enhancement: the icon button stays a visible, focusable trigger
  // without JavaScript. Once mounted, the three service buttons arm themselves
  // hidden and reveal, staggered, when the section scrolls into view.
  useEffect(() => {
    const node = sectionRef.current;
    if (!node) return;
    if (
      typeof IntersectionObserver === "undefined" ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      setServicesOpen(true);
      return;
    }
    if (node.getBoundingClientRect().top < window.innerHeight * 0.9) {
      setServicesOpen(true);
      return;
    }
    setServicesOpen(false);
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setServicesOpen(true);
            observer.disconnect();
          }
        }
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.12 },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <section className="engineering-section" id="technology" ref={sectionRef}>
      <div className="engineering-heading">
        <div className="engineering-heading-left">
          <button
            aria-controls="engineering-tabs"
            aria-expanded={servicesOpen !== false}
            aria-label="Toggle our wheel-care services"
            className="engineering-emblem"
            onClick={() => setServicesOpen((value) => value !== true)}
            type="button"
          >
            <Layers3 aria-hidden="true" size={23} strokeWidth={1.6} />
          </button>
          <div
            aria-hidden={servicesCollapsed || undefined}
            aria-label="Explore our services"
            className={`engineering-tabs${servicesCollapsed ? " is-collapsed" : ""}`}
            id="engineering-tabs"
            role="tablist"
          >
            {serviceTabs.map((item, index) => (
              <button
                aria-controls="engineering-panel"
                aria-selected={activeId === item.id}
                className={activeId === item.id ? "active" : ""}
                id={`service-tab-${item.id}`}
                key={item.id}
                onClick={() => setActiveId(item.id)}
                onKeyDown={(event) => {
                  const offset =
                    event.key === "ArrowRight"
                      ? 1
                      : event.key === "ArrowLeft"
                        ? -1
                        : 0;
                  if (!offset) return;
                  event.preventDefault();
                  const next =
                    serviceTabs[
                      (index + offset + serviceTabs.length) % serviceTabs.length
                    ];
                  setActiveId(next.id);
                  document.getElementById(`service-tab-${next.id}`)?.focus();
                }}
                role="tab"
                style={{
                  transitionDelay: servicesOpen ? `${index * 110}ms` : "0ms",
                }}
                tabIndex={servicesCollapsed ? -1 : undefined}
                type="button"
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
        <h2>
          Expert care for
          <br />
          every road,
          <br />
          every condition.
        </h2>
      </div>
      <div
        aria-labelledby={`service-tab-${active.id}`}
        className="engineering-content"
        id="engineering-panel"
        role="tabpanel"
      >
        <div className="engineering-story" key={active.id}>
          <div className="engineering-story-media">
            <img
              alt={active.imageAlt}
              height="896"
              loading="lazy"
              src={Assets[active.image]}
              width="1200"
            />
          </div>
          <span className="engineering-story-shade" aria-hidden="true" />
          <div className="engineering-story-copy">
            <span className="story-eyebrow">THE JM WAY</span>
            <h3>{active.title}</h3>
            <p>{active.description}</p>
            <PillLink
              className="story-cta"
              href={`/services/${active.id === "fitting" ? "new-tyres" : `wheel-${active.id}`}`}
              light
            >
              Explore this service
            </PillLink>
          </div>
        </div>
        <div className="engineering-details">
          <div className="engineering-detail">
            <img
              alt="Tyre specialist examining tread in a workshop"
              loading="lazy"
              src={Assets.InspectionWorkshop}
            />
            <div>
              <ShieldCheck aria-hidden="true" size={25} strokeWidth={1.9} />
              <h3>{active.benefitOne}</h3>
              <p>{active.benefitOneCopy}</p>
            </div>
          </div>
          <div className="engineering-detail">
            <img
              alt="Close-up of a performance tyre and tread"
              loading="lazy"
              src={Assets.TireTread}
            />
            <div>
              <CircleCheck aria-hidden="true" size={25} strokeWidth={1.9} />
              <h3>{active.benefitTwo}</h3>
              <p>{active.benefitTwoCopy}</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
