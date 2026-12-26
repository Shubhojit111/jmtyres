"use client";
import { useEffect, useState } from "react";
import { ArrowUpRight } from "lucide-react";
import ProductCard from "./ProductCard";

export default function FeaturedCatalogue({ content }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => {
    fetch("/api/products?featured=true&limit=4")
      .then((r) => {
        if (!r.ok) throw Error("Catalogue unavailable");
        return r.json();
      })
      .then(setData)
      .catch((e) => setError(e.message));
  }, []);
  return (
    <section aria-labelledby="featured-heading" className="w-full">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <div className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1.5">
          <span className="shrink-0 rounded-full bg-[#e0ebdb] px-2.5 py-1 text-[9px] font-extrabold uppercase tracking-[.08em] text-[#244b30] sm:px-3 sm:text-[10px]">
            From the catalogue
          </span>
          <h2
            className="text-[21px] font-extrabold leading-[1.05] tracking-[-.07em] sm:text-[34px]"
            id="featured-heading"
          >
            {content?.catalogueHeading || "Explore available tyres"}
          </h2>
        </div>
        <p className="hidden max-w-[330px] text-right text-[12px] leading-relaxed text-[#49604f] sm:block">
          {content?.catalogueDescription ||
            "Browse tyre sizes and product details entered by the shop."}
        </p>
      </div>
      {data?.items?.some((item) => item.isDemo) && (
        <p className="mt-4 rounded-lg border border-[#bbd3bb] bg-white px-4 py-2.5 text-[11px] font-semibold text-[#36563b] sm:text-[12px]">
          Demo catalogue: sample names, stock, prices and images are for testing
          only, not actual J.M. Tyres inventory or quotes.
        </p>
      )}
      {data?.items?.length ? (
        <div className="no-scrollbar mt-4 flex snap-x gap-3 overflow-x-auto pb-2 sm:mt-5 sm:gap-3.5 xl:grid xl:grid-cols-4 xl:overflow-visible xl:pb-0">
          {data.items.map((item) => (
            <div
              className="w-[260px] shrink-0 snap-start sm:w-[280px] xl:w-auto"
              key={item.id}
            >
              <ProductCard product={item} />
            </div>
          ))}
        </div>
      ) : (
        <div className="mt-5 py-6 text-[13px] text-[#526857]">
          {error ||
            (data
              ? "No products have been added yet. The owner can add them in the admin panel."
              : "Loading current catalogue…")}
        </div>
      )}
      <div className="mt-4 flex items-center justify-between gap-3 border-t border-[#d8e5d7] pt-4 sm:mt-5">
        <span className="text-[11px] font-semibold text-[#49604f] sm:text-[12px]">
          See full sizes, pricing &amp; stock
        </span>
        <a
          className="inline-flex min-h-[38px] shrink-0 items-center gap-2 rounded-full bg-[#173e29] px-4 text-[11px] font-extrabold text-white transition hover:bg-[#2b6542] sm:min-h-[40px] sm:px-5 sm:text-[12px]"
          href="/find-tyres"
        >
          Explore all tyres <ArrowUpRight aria-hidden="true" size={15} />
        </a>
      </div>
    </section>
  );
}
