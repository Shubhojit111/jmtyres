"use client";

import PageError from "@/components/ui/PageError";

/** Catches errors thrown from group layouts themselves (the group-level
 *  boundaries only cover their pages). */
export default function RootError({ error, reset }) {
  return <PageError error={error} reset={reset} />;
}
