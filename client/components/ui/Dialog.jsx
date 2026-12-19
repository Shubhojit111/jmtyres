"use client";
import { useEffect, useRef } from "react";

const FOCUSABLE =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

/* Shared modal dialog: moves focus inside on open, traps Tab, closes on Escape,
 * and restores focus to the trigger when it unmounts. The caller renders it
 * conditionally and wires aria-labelledby to the visible heading id. */
export default function Dialog({
  onClose,
  labelledBy,
  className = "",
  overlayClassName = "",
  children,
}) {
  const panelRef = useRef(null);
  const restoreRef = useRef(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    restoreRef.current = typeof document !== "undefined" ? document.activeElement : null;
    const panel = panelRef.current;
    if (panel) {
      const first = panel.querySelector(FOCUSABLE);
      (first || panel).focus({ preventScroll: true });
    }
    return () => {
      const target = restoreRef.current;
      if (target && typeof target.focus === "function" && document.contains(target)) {
        target.focus({ preventScroll: true });
      }
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onCloseRef.current?.();
        return;
      }
      if (event.key !== "Tab") return;
      const panel = panelRef.current;
      if (!panel) return;
      const items = Array.from(panel.querySelectorAll(FOCUSABLE)).filter(
        (node) => node.getClientRects().length > 0,
      );
      if (!items.length) {
        event.preventDefault();
        panel.focus();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      if (event.shiftKey) {
        if (active === first || active === panel || !panel.contains(active)) {
          event.preventDefault();
          last.focus();
        }
      } else if (active === last || !panel.contains(active)) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <div
      aria-labelledby={labelledBy}
      aria-modal="true"
      className={`fixed inset-0 flex [animation:jm-fade_.18s_ease] ${overlayClassName || "z-[120] items-center justify-center bg-[#0d1f14]/55 px-4 backdrop-blur-sm"}`}
      onClick={() => onCloseRef.current?.()}
      role="dialog"
    >
      <div
        className={
          className ||
          "relative w-full max-w-[400px] rounded-[22px] border border-[#e0e9de] bg-white p-6 shadow-[0_40px_90px_-30px_rgba(11,32,20,.7)] [animation:jm-pop_.24s_cubic-bezier(.2,.8,.25,1)]"
        }
        onClick={(event) => event.stopPropagation()}
        ref={panelRef}
        tabIndex={-1}
      >
        {children}
      </div>
    </div>
  );
}
