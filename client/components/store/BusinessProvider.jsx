"use client";
/**
 * BusinessProvider.jsx — the owner-editable shop facts (phone, WhatsApp, address,
 * map link, rating) served by the backend. Values default to the environment
 * settings and refresh from the API so admin-panel edits reach the public site.
 */
import { createContext, useContext, useEffect, useState } from "react";
import { business as fallback } from "@/lib/data/business";

const BusinessContext = createContext(fallback);

export function BusinessProvider({ initial, children }) {
  const [value, setValue] = useState(initial || fallback);

  useEffect(() => {
    let alive = true;
    fetch("/api/content/business", { cache: "no-store" })
      .then((response) => response.json())
      .then((data) => {
        if (alive && data?.business) setValue({ ...fallback, ...data.business });
      })
      .catch(() => {
        /* Keep the environment defaults if the API is unreachable. */
      });
    return () => {
      alive = false;
    };
  }, []);

  return (
    <BusinessContext.Provider value={value}>{children}</BusinessContext.Provider>
  );
}

export function useBusiness() {
  return useContext(BusinessContext);
}
