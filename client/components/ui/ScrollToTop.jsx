"use client";
import { ArrowUp, Phone } from "lucide-react";
import { useEffect, useState } from "react";
import { useBusiness } from "@/components/store/BusinessProvider";

export default function ScrollToTop() {
  const [visible, setVisible] = useState(false);
  const business = useBusiness();

  useEffect(() => {
    const onScroll = () => setVisible(window.scrollY > 240);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <div className="mobile-fabs">
      {visible && (
        <button
          aria-label="Scroll to top"
          className="mobile-fab-top"
          onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
          type="button"
        >
          <ArrowUp aria-hidden="true" size={17} strokeWidth={2.3} />
        </button>
      )}
      <a
        aria-label={`Call ${business.name || "J.M. Tyre Services"} now`}
        className="mobile-fab-call"
        href={business.phoneHref}
      >
        <Phone aria-hidden="true" size={14} strokeWidth={2.2} />
        Call now
      </a>
    </div>
  );
}
