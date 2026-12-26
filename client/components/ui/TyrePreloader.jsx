"use client";
import { useEffect, useState } from "react";
import Assets from "@/assets/Assets";

const OPEN_MS = 980;

export default function TyrePreloader() {
  const [phase, setPhase] = useState("loading"); // loading -> opening -> done

  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setPhase("done");
      return undefined;
    }
    let openTimer;
    let doneTimer;
    let fallback;
    const startReveal = () => {
      clearTimeout(fallback);
      openTimer = window.setTimeout(() => {
        setPhase("opening");
        doneTimer = window.setTimeout(() => setPhase("done"), OPEN_MS);
      }, 480);
    };

    if (document.readyState === "complete") {
      startReveal();
    } else {
      window.addEventListener("load", startReveal, { once: true });
      fallback = window.setTimeout(startReveal, 1600);
    }
    return () => {
      window.removeEventListener("load", startReveal);
      clearTimeout(fallback);
      clearTimeout(openTimer);
      clearTimeout(doneTimer);
    };
  }, []);

  if (phase === "done") return null;
  const opening = phase === "opening";

  return (
    <div
      aria-hidden="true"
      className={`preloader${opening ? " preloader-opening" : ""}`}
    >
      <div className="preloader-panel preloader-panel-top" />
      <div className="preloader-panel preloader-panel-bottom" />
      <div className="preloader-content">
        <div className="preloader-wheel">
          <img
            alt=""
            aria-hidden="true"
            className="h-full w-full"
            draggable={false}
            src={Assets.TyreWheel}
          />
        </div>

        <div className="mt-5 text-center">
          <p className="text-[20px] font-extrabold tracking-[-.06em] text-white">
            JM TYRES<span className="text-[#9ae6b4]">.</span>
          </p>
          <p className="mt-1 text-[9px] font-extrabold uppercase tracking-[.26em] text-[#8eb499]">
            Mulund West
          </p>
        </div>
      </div>
    </div>
  );
}
