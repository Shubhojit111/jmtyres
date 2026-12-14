"use client";

import PageError from "@/components/ui/PageError";

export default function ErrorBoundary({ error, reset }) {
  return <PageError error={error} reset={reset} />;
}
