"use client";
import { useEffect } from "react";
import { usePathname } from "next/navigation";

/* Light grey-green used before a word is "read" by the scroll mask. */
const IDLE_FALLBACK = "rgb(198, 207, 198)";

/** Mix a computed rgb()/rgba() colour with white so the idle state reads as a light grey. */
function idleTint(color) {
  const match = color && color.match(/[\d.]+/g);
  if (!match || match.length < 3) return IDLE_FALLBACK;
  const [r, g, b] = match.map(Number);
  const mix = (channel) => Math.round(channel + (255 - channel) * 0.78);
  return `rgb(${mix(r)}, ${mix(g)}, ${mix(b)})`;
}

/** Split every word of an element into its own span so it can be revealed individually. */
function wrapWords(el) {
  const onColor = getComputedStyle(el).color;
  el.style.setProperty("--mask-on-color", onColor);
  el.style.setProperty("--mask-idle-color", idleTint(onColor));
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  const textNodes = [];
  let node;
  while ((node = walker.nextNode())) {
    if (node.nodeValue && node.nodeValue.trim()) textNodes.push(node);
  }
  const words = [];
  for (const textNode of textNodes) {
    const fragment = document.createDocumentFragment();
    for (const part of textNode.nodeValue.split(/(\s+)/)) {
      if (!part) continue;
      if (/^\s+$/.test(part)) {
        fragment.appendChild(document.createTextNode(part));
      } else {
        const span = document.createElement("span");
        span.className = "mask-word";
        span.textContent = part;
        fragment.appendChild(span);
        words.push(span);
      }
    }
    textNode.parentNode?.replaceChild(fragment, textNode);
  }
  return words;
}

/** Progressive enhancement: no JavaScript or reduced motion leaves every word and image visible. */
export default function MotionDirector() {
  const pathname = usePathname();
  useEffect(() => {
    // Content and catalogue pages get scroll entrances. Transactional screens
    // (checkout, login/register, account, admin) deliberately stay still so
    // forms and payment steps never wait on an animation. `motion-visible` is
    // only a marker class (the visual tests wait on it) — the visible state
    // comes from removing `motion-pending`, which is what the CSS keys on.
    const publicRoute =
      pathname === "/" ||
      [
        "/about",
        "/find-tyres",
        "/services",
        "/contact",
        "/brands",
        "/gallery",
        "/offers",
        "/cart",
        "/wishlist",
      ].some(
        (route) =>
          pathname === route ||
          (route === "/services" && pathname?.startsWith("/services/")),
      ) ||
      pathname?.startsWith("/tyres/") ||
      pathname?.startsWith("/request/") ||
      pathname?.startsWith("/order/");
    if (
      !publicRoute ||
      !("IntersectionObserver" in window) ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return;
    const main = document.getElementById("main-content");
    if (!main) return;
    const seen = new WeakSet();
    const tracked = [];
    const maskGroups = [];
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          if (entry.target.classList.contains("motion-stagger")) {
            entry.target.classList.add("is-revealed");
          } else {
            entry.target.classList.remove("motion-pending");
            entry.target.classList.add("motion-visible");
          }
          observer.unobserve(entry.target);
        }
      },
      { rootMargin: "0px 0px -4% 0px", threshold: 0.01 },
    );
    const watch = (el, kind, index = 0) => {
      if (seen.has(el)) return;
      seen.add(el);
      const aboveFold = el.getBoundingClientRect().top < innerHeight * 0.9;
      if (kind === "image") el.classList.add("motion-image");
      else if (kind === "heading") {
        el.classList.add(
          "motion-heading",
          index % 2 === 0 ? "motion-from-left" : "motion-from-right",
        );
      } else el.classList.add("motion-section");
      if (aboveFold) el.classList.add("motion-visible");
      else el.classList.add("motion-pending");
      if (!aboveFold) {
        tracked.push(el);
        observer.observe(el);
      }
    };
    // A mask group is one display heading plus the paragraph(s) directly under it.
    // Words light up in reading order across the whole group as it scrolls in.
    const watchMask = (el) => {
      if (seen.has(el)) return;
      seen.add(el);
      el.classList.add("motion-mask");
      const words = wrapWords(el);
      if (/^H[1-6]$/.test(el.tagName)) {
        let sibling = el.nextElementSibling;
        while (sibling && sibling.tagName === "P") {
          if (!seen.has(sibling)) {
            seen.add(sibling);
            sibling.classList.add("motion-mask");
            words.push(...wrapWords(sibling));
          }
          sibling = sibling.nextElementSibling;
        }
      }
      maskGroups.push({ driver: el, words, active: -1 });
    };
    const watchStagger = (el) => {
      if (seen.has(el)) return;
      seen.add(el);
      el.classList.add("motion-stagger");
      if (el.getBoundingClientRect().top < innerHeight * 0.9)
        el.classList.add("is-revealed");
      else observer.observe(el);
    };
    const scan = () => {
      main
        .querySelectorAll("section:not(.hero-section), .content-page > header")
        .forEach((el) => watch(el, "section"));
      main.querySelectorAll("h2").forEach((el, index) => {
        if (el.classList.contains("mask-reveal")) watchMask(el);
        else watch(el, "heading", index);
      });
      main
        .querySelectorAll(":not(h2).mask-reveal")
        .forEach((el) => watchMask(el));
      main
        .querySelectorAll(".stagger-group")
        .forEach((el) => watchStagger(el));
      main
        .querySelectorAll("img:not(.brand-logo)")
        .forEach((el) => watch(el, "image"));
    };
    let raf = 0;
    const updateMask = () => {
      raf = 0;
      const vh = innerHeight;
      for (const group of maskGroups) {
        const top = group.driver.getBoundingClientRect().top;
        const start = vh * 0.9;
        const end = vh * 0.35;
        let progress = (start - top) / (start - end);
        progress = progress < 0 ? 0 : progress > 1 ? 1 : progress;
        const total = group.words.length;
        const active = Math.round(progress * total);
        if (active === group.active) continue;
        if (active > group.active)
          for (let i = Math.max(0, group.active); i < active; i++)
            group.words[i]?.classList.add("is-on");
        else
          for (let i = active; i < group.active; i++)
            group.words[i]?.classList.remove("is-on");
        group.active = active;
      }
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(updateMask);
    };
    let mutations = null;
    let started = false;
    let timer = 0;
    const start = () => {
      if (started) return;
      started = true;
      scan();
      updateMask();
      window.addEventListener("scroll", onScroll, { passive: true });
      window.addEventListener("resize", onScroll);
      mutations = new MutationObserver(scan);
      mutations.observe(main, { childList: true, subtree: true });
    };
    // Hydration safety: React hydrates streamed page content after this
    // layout effect runs. Mutating className/text nodes (motion-* markers,
    // wrapped mask words) before that finishes throws hydration mismatches,
    // so wait until the document has fully loaded — by then every inline
    // flight chunk has executed and React has claimed the server HTML.
    if (document.readyState === "complete") {
      timer = window.setTimeout(start, 0);
    } else {
      window.addEventListener("load", start, { once: true });
    }
    return () => {
      window.removeEventListener("load", start);
      if (timer) window.clearTimeout(timer);
      if (mutations) mutations.disconnect();
      observer.disconnect();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (raf) cancelAnimationFrame(raf);
      tracked.forEach((el) => el.classList.remove("motion-pending"));
    };
  }, [pathname]);
  return null;
}
