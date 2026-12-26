"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  Check,
  ChevronDown,
  Filter,
  PackageSearch,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import ProductCard from "./ProductCard";
import Dialog from "@/components/ui/Dialog";

const sizePattern = /^(\d{2,3})\s*\/\s*(\d{2,3})\s*[- ]?\s*R?\s*(\d{2})$/i;

const emptyFilters = {
  q: "",
  category: "",
  brand: "",
  size: "",
  sizes: "",
  minPrice: "",
  maxPrice: "",
  availability: "",
  sort: "newest",
  vehicleQuery: "",
  vehicleType: "",
  make: "",
  model: "",
  variant: "",
  year: "",
};

const control =
  "mt-1.5 h-[42px] w-full rounded-[10px] border border-[#d8e4d8] bg-white px-3 text-[12px] font-semibold text-[#183424] outline-offset-2 focus:border-[#3a7750]";

export default function CatalogueClient({ initial = {} }) {
  const [filters, setFilters] = useState({ ...emptyFilters, ...initial });
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [options, setOptions] = useState({ categories: [], brands: [] });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [mobileFilters, setMobileFilters] = useState(false);
  const [brandSearch, setBrandSearch] = useState("");
  const topRef = useRef(null);

  useEffect(() => {
    let alive = true;
    Promise.all([
      fetch("/api/categories").then((r) => r.json()),
      fetch("/api/brands").then((r) => r.json()),
    ])
      .then(([a, b]) => {
        if (alive) setOptions({ categories: a.items || [], brands: b.items || [] });
      })
      .catch(() => {});
    return () => { alive = false; };
  }, []);

  const sizeText = String(filters.size || "").trim();
  const sizeInvalid = sizeText !== "" && !sizePattern.test(sizeText);
  const minNum = filters.minPrice === "" ? null : Number(filters.minPrice);
  const maxNum = filters.maxPrice === "" ? null : Number(filters.maxPrice);
  const priceInvalid = [minNum, maxNum].some((value) => value !== null && (!Number.isFinite(value) || value < 0));
  const rangeInvalid = minNum !== null && maxNum !== null && Number.isFinite(minNum) && Number.isFinite(maxNum) && minNum > maxNum;
  const validationMessage = sizeInvalid
    ? "Enter a complete tyre size such as 205/55 R16."
    : priceInvalid
      ? "Enter valid price limits."
      : rangeInvalid
        ? "Minimum price cannot exceed maximum price."
        : "";

  const filterKey = JSON.stringify(filters);
  useEffect(() => {
    if (validationMessage) {
      setBusy(false);
      return undefined;
    }
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setBusy(true);
      setError("");
      const params = new URLSearchParams();
      Object.entries(filters).forEach(([key, value]) => {
        if (value) params.set(key, String(value).trim());
      });
      params.set("page", String(page));
      params.set("limit", "12");
      try {
        const response = await fetch(`/api/products?${params}`, { signal: controller.signal });
        const result = await response.json().catch(() => ({}));
        if (!response.ok) throw Error(result.error || "Search unavailable.");
        setData(result);
        if (typeof window !== "undefined") {
          const url = new URL(window.location.href);
          url.search = params.toString();
          window.history.replaceState({}, "", `${url.pathname}?${params.toString()}`);
        }
      } catch (e) {
        if (e.name !== "AbortError") setError(e.message);
      } finally {
        if (!controller.signal.aborted) setBusy(false);
      }
    }, 250);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [filterKey, page, validationMessage]);

  // Back/forward navigation should restore the filters encoded in the URL.
  useEffect(() => {
    const onPop = () => {
      const params = new URLSearchParams(window.location.search);
      const next = { ...emptyFilters };
      for (const key of Object.keys(emptyFilters)) {
        if (params.has(key)) next[key] = params.get(key) || emptyFilters[key];
      }
      setFilters(next);
      setPage(Math.max(1, Number(params.get("page")) || 1));
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  const change = (key, value) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
    setPage(1);
  };
  const clearAll = () => {
    setFilters({ ...emptyFilters });
    setPage(1);
    setMobileFilters(false);
  };
  const removeFilter = (key) => change(key, emptyFilters[key]);

  const activeFilters = useMemo(
    () =>
      Object.entries(filters).filter(
        ([key, value]) =>
          value &&
          key !== "sort" &&
          key !== "sizes" &&
          key !== "vehicleQuery",
      ),
    [filters],
  );
  const selectedBrands = useMemo(
    () =>
      String(filters.brand || "")
        .split(",")
        .map((b) => b.trim())
        .filter(Boolean),
    [filters.brand],
  );
  const toggleBrand = (name) => {
    const exists = selectedBrands.some(
      (b) => b.toLowerCase() === name.toLowerCase(),
    );
    const next = exists
      ? selectedBrands.filter((b) => b.toLowerCase() !== name.toLowerCase())
      : [...selectedBrands, name];
    change("brand", next.join(","));
  };
  const clearVehicle = () => {
    setFilters((prev) => ({
      ...prev,
      vehicleQuery: "",
      vehicleType: "",
      make: "",
      model: "",
      variant: "",
      year: "",
      size: "",
      sizes: "",
    }));
    setPage(1);
  };
  const hasVehicleFilter =
    Boolean(filters.vehicleQuery) ||
    Boolean(filters.vehicleType && filters.make && filters.model);
  const demo = useMemo(() => data?.items?.some((p) => p.isDemo), [data]);

  const sidebar = (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="flex items-center gap-2 text-[16px] font-extrabold tracking-[-.04em]">
          <SlidersHorizontal aria-hidden="true" size={17} /> Filters
        </h2>
        {activeFilters.length > 0 && (
          <button className="text-[11px] font-extrabold text-[#2b6742] underline" onClick={clearAll} type="button">
            Clear all
          </button>
        )}
      </div>

      <label className="block text-[12px] font-bold" htmlFor="catalogue-search">
        Search tyres
        <div className="relative">
          <input
            className={`${control} pr-9`}
            id="catalogue-search"
            onChange={(e) => change("q", e.target.value)}
            placeholder="Name, brand, SKU…"
            type="search"
            value={filters.q}
          />
          <Search aria-hidden="true" className="absolute right-3 top-4 text-[#58705d]" size={16} />
        </div>
      </label>

      <label className="block text-[12px] font-bold" htmlFor="catalogue-size">
        Tyre size
        <input
          className={control}
          id="catalogue-size"
          onChange={(e) => change("size", e.target.value)}
          placeholder="e.g. 205/55 R16"
          value={filters.size}
        />
      </label>

      <label className="block text-[12px] font-bold" htmlFor="catalogue-category">
        Category
        <div className="relative">
          <select className={`${control} appearance-none pr-9`} id="catalogue-category" onChange={(e) => change("category", e.target.value)} value={filters.category}>
            <option value="">All categories</option>
            {options.categories.map((item) => <option key={item.name} value={item.name}>{item.name}</option>)}
          </select>
          <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3 top-4 text-[#58705d]" size={16} />
        </div>
      </label>

      <div>
        <div className="flex items-center justify-between">
          <span className="text-[12px] font-bold">
            Brands {selectedBrands.length > 0 ? `(${selectedBrands.length})` : ""}
          </span>
          {selectedBrands.length > 0 && (
            <button
              className="text-[10.5px] font-extrabold text-[#2b6742] underline"
              onClick={() => change("brand", "")}
              type="button"
            >
              Clear
            </button>
          )}
        </div>
        {options.brands.length > 6 && (
          <input
            aria-label="Filter brand list"
            className="mt-1.5 h-[34px] w-full rounded-lg border border-[#d8e4d8] bg-white px-2.5 text-[11.5px] font-semibold text-[#183424] focus:border-[#3a7750] focus:outline-none"
            onChange={(e) => setBrandSearch(e.target.value)}
            placeholder="Search brands…"
            type="search"
            value={brandSearch}
          />
        )}
        <div className="mt-2 max-h-[180px] space-y-1 overflow-y-auto pr-1">
          {options.brands
            .filter((item) =>
              !brandSearch.trim() ||
              item.name.toLowerCase().includes(brandSearch.trim().toLowerCase()),
            )
            .map((item) => {
              const checked = selectedBrands.some(
                (b) => b.toLowerCase() === item.name.toLowerCase(),
              );
              return (
                <button
                  aria-pressed={checked}
                  className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-[12px] font-semibold transition ${
                    checked
                      ? "bg-[#e3f0e2] font-extrabold text-[#163d26]"
                      : "text-[#2a4533] hover:bg-[#eef4ed]"
                  }`}
                  key={item.name}
                  onClick={() => toggleBrand(item.name)}
                  type="button"
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <span
                      className={`grid h-4 w-4 shrink-0 place-items-center rounded border ${
                        checked
                          ? "border-[#173d28] bg-[#173d28] text-white"
                          : "border-[#bfd0bf] bg-white"
                      }`}
                    >
                      {checked && <Check aria-hidden="true" size={11} strokeWidth={3} />}
                    </span>
                    <span className="truncate">{item.name}</span>
                  </span>
                  {item.count != null && (
                    <span className="ml-2 text-[10px] font-bold text-[#617b67]">
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}
        </div>
      </div>

      <div>
        <span className="block text-[12px] font-bold">Price range (₹)</span>
        <div className="mt-1.5 grid grid-cols-2 gap-2">
          <input aria-label="Minimum price" className={control} inputMode="numeric" min="0" onChange={(e) => change("minPrice", e.target.value.replace(/[^\d]/g, ""))} placeholder="Min" type="number" value={filters.minPrice} />
          <input aria-label="Maximum price" className={control} inputMode="numeric" min="0" onChange={(e) => change("maxPrice", e.target.value.replace(/[^\d]/g, ""))} placeholder="Max" type="number" value={filters.maxPrice} />
        </div>
      </div>

      <label className="block text-[12px] font-bold" htmlFor="catalogue-availability">
        Availability
        <select className={control} id="catalogue-availability" onChange={(e) => change("availability", e.target.value)} value={filters.availability}>
          <option value="">All stock states</option>
          <option value="available">In stock</option>
          <option value="out">Out of stock</option>
        </select>
      </label>

      {hasVehicleFilter && (
        <div className="rounded-xl border border-[#cfe2cf] bg-[#eef6ec] p-3 text-[11.5px] text-[#31583a]">
          <strong className="block">Vehicle match active</strong>
          <span className="mt-1 block">
            {filters.vehicleQuery || `${filters.vehicleType} · ${filters.make} ${filters.model} ${filters.variant} ${filters.year}`}
          </span>
          <button className="mt-2 inline-flex items-center gap-1 font-extrabold text-[#245b38] underline" onClick={clearVehicle} type="button">
            <X size={12} /> Remove vehicle filter
          </button>
        </div>
      )}
    </div>
  );

  return (
    <>
      <div className="mx-auto w-full max-w-[1440px] px-5 pb-14 pt-4 sm:px-8 sm:pt-6 lg:px-10 max-[720px]:!px-6" id="catalogue" ref={topRef}>
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#e4ebe2] pb-5">
        <div>
          <span className="text-[10px] font-extrabold uppercase tracking-[.16em] text-[#3d7650]">Shop all tyres</span>
          <h2 className="mt-1.5 text-[36px] font-extrabold leading-[1.02] tracking-[-.075em] sm:text-[48px]">Find your next tyre.</h2>
          <p className="mt-2 max-w-[620px] text-[13px] leading-relaxed text-[#526857]">
            Browse every product in the shop. Newest listings appear first. Filter by size, brand, budget and stock.
          </p>
        </div>
        <a className="inline-flex min-h-[40px] items-center gap-2 rounded-full border border-[#c5d8c5] bg-white px-4 text-[12px] font-bold text-[#173d28] hover:bg-[#f2f7f0]" href="/find-tyres?sort=price_asc">
          Shop by lowest price <ArrowRight aria-hidden="true" size={15} />
        </a>
      </div>

      <div className="mt-5 grid items-start gap-6 lg:grid-cols-[260px_minmax(0,1fr)] xl:gap-8">
        <aside aria-label="Tyre filters" className="hidden h-fit rounded-[18px] border border-[#e2ebe1] bg-[#f8faf7] p-5 lg:sticky lg:top-24 lg:block">
          {sidebar}
        </aside>

        <section aria-label="Tyre results" className="min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button className="inline-flex min-h-[40px] items-center gap-2 rounded-full border border-[#c5d8c5] bg-white px-4 text-[12px] font-bold lg:hidden" onClick={() => setMobileFilters(true)} type="button">
              <Filter aria-hidden="true" size={15} /> Filters {activeFilters.length ? `(${activeFilters.length})` : ""}
            </button>
            <p aria-live="polite" className="text-[13px] font-semibold text-[#4f6555]">
              {busy ? "Updating results…" : data ? `${data.total} ${data.total === 1 ? "tyre" : "tyres"} found` : "Loading tyres…"}
            </p>
            <label className="text-[12px] font-bold" htmlFor="catalogue-sort">
              Sort by
              <select className="ml-2 h-[38px] rounded-full border border-[#d7e3d6] bg-white px-3" id="catalogue-sort" onChange={(e) => change("sort", e.target.value)} value={filters.sort}>
                <option value="newest">Newest first</option>
                <option value="price_asc">Price: low to high</option>
                <option value="price_desc">Price: high to low</option>
                <option value="name">Name A–Z</option>
              </select>
            </label>
          </div>

          {activeFilters.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-2">
              {activeFilters.map(([key, value]) => (
                <button className="inline-flex items-center gap-1.5 rounded-full bg-[#e8f2e6] px-3 py-1.5 text-[11px] font-bold text-[#245b38]" key={key} onClick={() => removeFilter(key)} type="button">
                  {value} <X aria-hidden="true" size={12} />
                </button>
              ))}
            </div>
          )}

          {demo && (
            <div className="mt-4 rounded-xl border border-[#b7d0b8] bg-[#f0f6ed] p-4 text-[12px] font-bold text-[#31583a]">
              DEMO PRODUCTS: sample stock, prices, names and images are fictional test data.
            </div>
          )}
          {(validationMessage || error) && <p className="mt-5 rounded-lg border border-red-200 bg-red-50 p-4 text-[12px] text-red-800" role="alert">{validationMessage || error}</p>}

          {data?.items?.length ? (
            <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {data.items.map((item) => <ProductCard key={item.id} product={item} />)}
            </div>
          ) : (
            <div className="mt-5 rounded-[18px] border border-[#e3ebe0] bg-[#f9fbf8] p-10 text-center">
              <PackageSearch aria-hidden="true" className="mx-auto text-[#6f8a74]" size={34} />
              <p className="mt-3 text-[15px] font-extrabold text-[#183121]">{data ? "No tyres match these filters." : "Loading the catalogue…"}</p>
              <p className="mx-auto mt-1 max-w-[420px] text-[12px] leading-relaxed text-[#5b7160]">Try a different size, brand or price range. You can also call the shop and we will check availability for you.</p>
              <button className="mt-4 rounded-full border border-[#b9cbb9] px-4 py-2 text-[12px] font-extrabold hover:bg-[#e1ebe0]" onClick={clearAll} type="button">Clear filters</button>
            </div>
          )}

          {data?.pages > 1 && (
            <nav aria-label="Product pages" className="mt-7 flex items-center justify-center gap-3">
              <button className="rounded-full border border-[#c9d8c9] px-4 py-2 text-[12px] font-bold disabled:opacity-40" disabled={page === 1} onClick={() => { setPage(page - 1); topRef.current?.scrollIntoView({ behavior: "smooth" }); }} type="button">Previous</button>
              <span className="text-[12px] font-bold">Page {page} of {data.pages}</span>
              <button className="rounded-full border border-[#c9d8c9] px-4 py-2 text-[12px] font-bold disabled:opacity-40" disabled={page === data.pages} onClick={() => { setPage(page + 1); topRef.current?.scrollIntoView({ behavior: "smooth" }); }} type="button">Next</button>
            </nav>
          )}
        </section>
      </div>

      {mobileFilters && (
        <Dialog
          className="ml-auto flex h-full w-full max-w-[360px] flex-col rounded-none border-0 bg-white shadow-2xl"
          labelledBy="catalogue-filter-title"
          onClose={() => setMobileFilters(false)}
          overlayClassName="z-50 bg-black/40 backdrop-blur-[2px] lg:hidden"
        >
            <div className="flex items-center justify-between border-b border-[#e3eae0] px-5 py-4">
              <strong className="text-[17px] font-extrabold" id="catalogue-filter-title">Filter tyres</strong>
              <button aria-label="Close filters" className="flex h-8 w-8 items-center justify-center rounded-full bg-[#f1f4f0]" onClick={() => setMobileFilters(false)} type="button"><X size={17} /></button>
            </div>
            <div className="flex-1 overflow-y-auto p-5">{sidebar}</div>
            <div className="border-t border-[#e3eae0] p-4">
              <button className="min-h-[44px] w-full rounded-full bg-[#173d28] text-[13px] font-extrabold text-white" onClick={() => setMobileFilters(false)} type="button">Show {data?.total ?? ""} results</button>
            </div>
        </Dialog>
      )}
    </div>
    </>
  );
}
