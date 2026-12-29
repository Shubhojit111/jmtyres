"use client";
import { useEffect, useState } from "react";

/**
 * Keeps sticky detail asides clear of a page's pinned upper section.
 * Pass the returned callback ref to the `.admin-pin` block; once mounted it
 * publishes the block's height as `--admin-aside-top` on the page root so
 * `.admin-aside` sticks just below it at any viewport width (including when
 * the header wraps or the page first renders a loading state).
 */
export function useAdminPinOffset() {
  const [node, setNode] = useState(null);
  useEffect(() => {
    if (!node) return undefined;
    const root = node.parentElement;
    if (!root) return undefined;
    const apply = () => {
      const height = Math.ceil(node.getBoundingClientRect().height);
      root.style.setProperty("--admin-aside-top", `${height}px`);
    };
    apply();
    const observer = new ResizeObserver(apply);
    observer.observe(node);
    window.addEventListener("resize", apply);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", apply);
    };
  }, [node]);
  return setNode;
}
