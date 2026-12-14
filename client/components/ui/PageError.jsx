"use client";

/**
 * Friendly fallback for a failed server render (typically the API being
 * unreachable). The raw error message is intentionally not shown — it can
 * contain internals — so the copy stays generic with a retry action.
 */
export default function PageError({ error, reset }) {
  return (
    <section className="mx-auto w-full max-w-[640px] px-5 py-20 text-center sm:px-8">
      <p className="text-[10.5px] font-extrabold uppercase tracking-[.16em] text-[#3d7650]">
        Something went wrong
      </p>
      <h1 className="mt-3 text-[28px] font-extrabold tracking-[-.05em] text-[#143b27] sm:text-[34px]">
        We could not load this page.
      </h1>
      <p className="mx-auto mt-3 max-w-[460px] text-[13px] leading-relaxed text-[#536456]">
        The shop services did not respond. Check your connection and try again,
        or come back to the homepage.
      </p>
      <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
        <button
          className="inline-flex min-h-[44px] items-center justify-center rounded-full bg-[#173d28] px-6 text-[12.5px] font-extrabold text-white transition hover:bg-[#276340]"
          onClick={() => reset()}
          type="button"
        >
          Try again
        </button>
        <a
          className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-[#c5d8c5] bg-white px-6 text-[12.5px] font-extrabold text-[#173d28] transition hover:bg-[#f2f7f0]"
          href="/"
        >
          Back to homepage
        </a>
      </div>
      {process.env.NODE_ENV !== "production" && error?.message ? (
        <p className="mt-6 break-words font-mono text-[11px] text-[#8a9a8c]">
          {error.message}
        </p>
      ) : null}
    </section>
  );
}
