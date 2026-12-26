/* Existing finder layout: it now only collects inputs and forwards them to the Find Tyres page. */
"use client";
import { ArrowUpRight, Car, ChevronDown, ScanSearch, Search, SlidersHorizontal } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Assets from "@/assets/Assets";
import SectionTag from "@/components/ui/SectionTag";
import { useBusiness } from "@/components/store/BusinessProvider";
import {
  findVehicleSpec,
  getSearchSizesForSpec,
  searchVehicleSuggestions,
} from "@/lib/data/vehicleTyres";

const vehicleTypes = {
  car: "Car / SUV",
  bike: "Bike / scooter",
  commercial: "Commercial",
};
const tyreSizePattern = /^(\d{2,3})\s*\/\s*(\d{2,3})\s*[- ]?\s*R?\s*(\d{2})$/i;

export default function TyreFinder() {
  const business = useBusiness();
  const router = useRouter();
  const [searchMode, setSearchMode] = useState("vehicle"),
    [vehicleQuery, setVehicleQuery] = useState(""),
    [showSuggestions, setShowSuggestions] = useState(false),
    [type, setType] = useState("car"),
    [make, setMake] = useState(""),
    [model, setModel] = useState(""),
    [variant, setVariant] = useState(""),
    [year, setYear] = useState(""),
    [size, setSize] = useState(""),
    [brand, setBrand] = useState("");
  const [brands, setBrands] = useState([]),
    [vehicles, setVehicles] = useState([]),
    [error, setError] = useState("");
  const [optionsError, setOptionsError] = useState("");
  const [optionsAttempt, setOptionsAttempt] = useState(0);
  const modelRef = useRef(null);
  const vehicleQueryRef = useRef(null);

  useEffect(() => {
    let alive = true;
    const params = new URLSearchParams(window.location.search);
    const chosen = params.get("brand");
    setOptionsError("");
    Promise.all([
      fetch("/api/brands").then((r) => {
        if (!r.ok) throw Error("Brand options unavailable");
        return r.json();
      }),
      fetch("/api/tyre-finder/vehicle-options").then((r) => {
        if (!r.ok) throw Error("Vehicle options unavailable");
        return r.json();
      }),
    ])
      .then(([b, v]) => {
        if (!alive) return;
        setBrands(b.items || []);
        setVehicles(v.items || []);
        const matchedBrand =
          chosen &&
          b.items?.find(
            (item) => item.name.toLowerCase() === chosen.toLowerCase(),
          )?.name;
        if (matchedBrand) setBrand(matchedBrand);
      })
      .catch(() => {
        if (alive) setOptionsError("Vehicle and brand options could not be loaded.");
      });
    return () => {
      alive = false;
    };
  }, [optionsAttempt]);

  const matchingVehicles = useMemo(
    () => vehicles.filter((v) => v.vehicleType === vehicleTypes[type]),
    [vehicles, type],
  );
  const makes = [...new Set(matchingVehicles.map((v) => v.make))];
  const models = [
    ...new Set(
      matchingVehicles.filter((v) => v.make === make).map((v) => v.model),
    ),
  ];
  const variants = [
    ...new Set(
      matchingVehicles
        .filter(
          (v) =>
            v.make === make &&
            v.model.toLowerCase() === model.trim().toLowerCase(),
        )
        .map((v) => v.variant)
        .filter(Boolean),
    ),
  ];
  const onType = (next) => {
    setType(next);
    setMake("");
    setModel("");
    setVariant("");
    setYear("");
    setError("");
  };
  const vehicleSuggestions = useMemo(
    () => searchVehicleSuggestions(vehicleQuery, 6),
    [vehicleQuery],
  );

  function onSubmit(event) {
    event.preventDefault();
    setError("");
    if (searchMode === "vehicle") {
      const q = vehicleQuery.trim();
      if (!q) {
        setError("Enter your vehicle name or model, such as Hero Splendor or Maruti Swift.");
        vehicleQueryRef.current?.focus();
        return;
      }
      const spec = findVehicleSpec(q);
      const params = new URLSearchParams();
      params.set("vehicleQuery", q);
      if (spec) {
        const sizes = getSearchSizesForSpec(spec);
        if (sizes.length === 1) {
          params.set("size", sizes[0]);
        } else if (sizes.length > 1) {
          params.set("sizes", sizes.join(","));
        }
      }
      if (brand) params.set("brand", brand);
      router.push(`/find-tyres?${params.toString()}`);
      return;
    }

    const trimmedSize = size.trim();
    const trimmedModel = model.trim();
    if (trimmedSize) {
      if (!tyreSizePattern.test(trimmedSize)) {
        setError("Enter a complete tyre size such as 205/55 R16.");
        return;
      }
    } else if (!(make && trimmedModel)) {
      setError("Enter a tyre size, or select a make and enter a model.");
      modelRef.current?.focus();
      return;
    }
    const params = new URLSearchParams();
    if (make && trimmedModel) {
      params.set("vehicleType", vehicleTypes[type] || vehicleTypes.car);
      params.set("make", make);
      params.set("model", trimmedModel);
      if (variant) params.set("variant", variant);
      if (year) params.set("year", year);
      const spec = findVehicleSpec("", make, trimmedModel);
      if (spec) {
        const sizes = getSearchSizesForSpec(spec);
        if (sizes.length) params.set("sizes", sizes.join(","));
      }
    }
    if (trimmedSize) params.set("size", trimmedSize);
    if (brand) params.set("brand", brand);
    router.push(`/find-tyres?${params.toString()}`);
  }
  return (
    <section
      aria-labelledby="finder-heading"
      className="finder-section section-inset [display:grid] [grid-template-columns:minmax(0,.83fr)_minmax(0,1fr)] [align-items:stretch] [gap:clamp(22px,3vw,48px)] [margin-top:24px] [padding:clamp(26px,3.5vw,52px)] [border-radius:22px] [background:#eff4ee] max-[970px]:[grid-template-columns:1fr] max-[970px]:[gap:28px] max-[720px]:[display:flex] max-[720px]:[flex-direction:column] max-[720px]:[gap:18px] max-[720px]:[margin-top:16px] max-[720px]:[padding:0] max-[720px]:[border-radius:0] max-[720px]:[background:transparent]"
      id="find-tyres"
    >
      <div className="finder-story [display:flex] [flex-direction:column] [align-items:flex-start] [min-width:0] [padding:8px_0_1px] [&_h2]:[margin:25px_0_0] [&_h2]:[font-size:clamp(36px,3.8vw,56px)] [&_h2]:[line-height:1.06] [&_h2]:[letter-spacing:-.035em] [&_h2]:[font-weight:800] [&_h2_em]:[color:#386746] [&_h2_em]:[font-style:normal] [&>p]:[max-width:485px] [&>p]:[margin:19px_0_25px] [&>p]:[color:#394d3f] [&>p]:[font-size:15px] [&>p]:[line-height:1.55] [&>p]:[font-weight:570] max-[970px]:[&>p]:[max-width:700px] max-[720px]:[padding:3px_2px_0] max-[720px]:[&_h2]:[margin-top:15px] max-[720px]:[&_h2]:[font-size:clamp(31px,8.5vw,42px)] max-[720px]:[&>p]:[margin:13px_0_0] max-[720px]:[&>p]:[font-size:12.5px]"
    >
        <SectionTag>Find tyres</SectionTag>
        <h2 id="finder-heading">
          The right tyre
          <br />
          starts with the
          <br />
          <em>right details.</em>
        </h2>
        <p>
          Search products by sidewall size or use verified vehicle matches added
          by the shop. Confirm final fitment before making a request.
        </p>
        <div className="finder-story-image [position:relative] [overflow:hidden] [width:100%] [height:235px] [margin-top:auto] [border-radius:15px] [background:#13291a] [&_img]:[width:100%] [&_img]:[height:100%] [&_img]:[object-fit:cover] [&_img]:[object-position:center_45%] [&_img]:[filter:brightness(.78)] [&>span]:[position:absolute] [&>span]:[left:18px] [&>span]:[bottom:17px] [&>span]:[color:#fff] [&>span]:[font-size:10px] [&>span]:[letter-spacing:.16em] [&>span]:[font-weight:800] max-[970px]:[height:230px] max-[720px]:[display:none]">
          <img
            alt="Close-up of a tyre tread; illustrative photography, not current shop inventory"
            height="720"
            loading="lazy"
            src={Assets.TireTread}
            width="1000"
          />
          <span>YOUR VEHICLE · YOUR NEXT MILE</span>
        </div>
        <div className="finder-tips [display:flex] [align-items:flex-start] [gap:13px] [max-width:540px] [margin-top:19px] [color:#425b49] [font-size:12px] [line-height:1.5] [&_svg]:[flex:0_0_auto] [&_svg]:[margin-top:2px] [&_svg]:[color:#276442] [&_strong]:[display:block] [&_strong]:[margin-bottom:3px] [&_strong]:[color:#1b3023] [&_strong]:[font-size:13px] max-[720px]:[margin-top:15px] max-[720px]:[font-size:11px] max-[720px]:[&_strong]:[font-size:11.5px]">
          <ScanSearch aria-hidden="true" size={22} />
          <span>
            <strong>Not sure about your size?</strong> Look for a code on your
            tyre sidewall, such as 205/55 R16. A photo sent in WhatsApp works
            too. This example is not a fitment recommendation.
          </span>
        </div>
        <a
          className="finder-more [display:inline-flex] [align-items:center] [gap:5px] [margin-top:20px] [color:#285b39] [font-size:12px] [font-weight:800] [text-decoration:underline] [text-underline-offset:4px] max-[720px]:[margin-top:12px]"
          href="/find-tyres"
        >
          How the tyre finder works{" "}
          <ArrowUpRight aria-hidden="true" size={16} />
        </a>
      </div>
      <div className="finder-panel [min-width:0] [padding:clamp(22px,2.6vw,37px)] [border:1px_solid_#e0e8de] [border-radius:19px] [background:#fff] [box-shadow:0_18px_46px_rgba(23,57,31,.055)] [&_h3]:[margin:24px_0_0] [&_h3]:[font-size:clamp(26px,2.4vw,35px)] [&_h3]:[line-height:1.08] [&_h3]:[letter-spacing:-.035em] [&_h3]:[font-weight:800] max-[720px]:[padding:0] max-[720px]:[border:0] max-[720px]:[border-radius:0] max-[720px]:[background:transparent] max-[720px]:[box-shadow:none] max-[720px]:[&_h3]:[margin-top:14px] max-[720px]:[&_h3]:[font-size:25px]">
        <div className="finder-panel-head [display:flex] [justify-content:space-between] [flex-wrap:wrap] [gap:6px] [color:#4c7055] [font-size:9px] [letter-spacing:.12em] [font-weight:800] max-[720px]:[font-size:8px] max-[390px]:[&>span:last-child]:[display:none]">
          <span>01 / A BETTER START</span>
          <span>J.M. TYRE SERVICES · MULUND WEST</span>
        </div>
        <h3>Find the right tyre.</h3>
        <p className="finder-panel-sub [margin:9px_0_23px] [color:#5a6b5e] [font-size:12.5px] [line-height:1.5] max-[720px]:[margin-bottom:18px]">
          Search current database products. Vehicle matches appear only when
          compatibility has been entered by staff.
        </p>
        {optionsError && (
          <div
            className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#e6d6ad] bg-[#fdf8ea] p-3 text-[11.5px] font-semibold text-[#7a5714]"
            role="alert"
          >
            <span>{optionsError} Tyre-size search still works.</span>
            <button
              className="rounded-full border border-[#d9c48f] bg-white px-3 py-1 text-[11px] font-extrabold text-[#6d4d0f]"
              onClick={() => setOptionsAttempt((attempt) => attempt + 1)}
              type="button"
            >
              Retry
            </button>
          </div>
        )}
        <form noValidate onSubmit={onSubmit}>
          {/* Search mode switcher */}
          <div
            aria-label="Search method"
            className="mb-5 grid grid-cols-2 gap-1.5 rounded-full bg-[#eef3ed] p-1"
            role="tablist"
          >
            <button
              aria-selected={searchMode === "vehicle"}
              className={`flex min-h-[40px] items-center justify-center gap-1.5 rounded-full px-3 text-[12px] font-extrabold transition ${
                searchMode === "vehicle"
                  ? "bg-[#1e4630] text-white shadow-sm"
                  : "text-[#496150] hover:text-[#183824]"
              }`}
              onClick={() => {
                setSearchMode("vehicle");
                setError("");
              }}
              role="tab"
              type="button"
            >
              <Car aria-hidden="true" size={14} />
              Vehicle model
            </button>
            <button
              aria-selected={searchMode === "manual"}
              className={`flex min-h-[40px] items-center justify-center gap-1.5 rounded-full px-3 text-[12px] font-extrabold transition ${
                searchMode === "manual"
                  ? "bg-[#1e4630] text-white shadow-sm"
                  : "text-[#496150] hover:text-[#183824]"
              }`}
              onClick={() => {
                setSearchMode("manual");
                setError("");
              }}
              role="tab"
              type="button"
            >
              <SlidersHorizontal aria-hidden="true" size={14} />
              Manual / size search
            </button>
          </div>

          {searchMode === "vehicle" ? (
            <div className="space-y-4">
              <div className="relative">
                <label
                  className="block text-[12px] font-extrabold text-[#1a2a1f]"
                  htmlFor="finder-vehicle-query"
                >
                  Enter your vehicle model{" "}
                  <small className="font-semibold text-[#78857b]">
                    e.g. Hero Splendor, Honda Activa, Maruti Swift
                  </small>
                </label>
                <div className="relative mt-2">
                  <input
                    autoComplete="off"
                    className="h-[49px] w-full rounded-[11px] border border-[#d6e0d6] bg-[#fbfdfa] pl-4 pr-10 text-[13px] font-semibold text-[#1c2c20] focus:border-[#4e805d] focus:outline-none"
                    id="finder-vehicle-query"
                    maxLength="80"
                    onBlur={() => setTimeout(() => setShowSuggestions(false), 150)}
                    onChange={(e) => {
                      setVehicleQuery(e.target.value);
                      setShowSuggestions(true);
                      setError("");
                    }}
                    onFocus={() => setShowSuggestions(true)}
                    placeholder="Type Hero Splendor, Swift, Creta, Activa…"
                    ref={vehicleQueryRef}
                    type="text"
                    value={vehicleQuery}
                  />
                  <Search
                    aria-hidden="true"
                    className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-[#5c7461]"
                    size={17}
                  />
                </div>
                {showSuggestions && vehicleSuggestions.length > 0 && (
                  <div className="absolute left-0 right-0 top-full z-20 mt-1.5 max-h-[220px] overflow-y-auto rounded-xl border border-[#d6e2d5] bg-white p-1.5 shadow-lg">
                    {vehicleSuggestions.map((item) => (
                      <button
                        className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-[12px] font-bold text-[#193422] hover:bg-[#eef5ec]"
                        key={item.id}
                        onMouseDown={(e) => {
                          e.preventDefault();
                          setVehicleQuery(`${item.make} ${item.model}`);
                          setShowSuggestions(false);
                          setError("");
                        }}
                        type="button"
                      >
                        <span>
                          {item.make} {item.model}
                        </span>
                        <span className="text-[10.5px] font-semibold text-[#5b7462]">
                          {item.vehicleType}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap gap-1.5">
                {["Hero Splendor", "Honda Activa", "Maruti Swift", "Hyundai Creta"].map(
                  (preset) => (
                    <button
                      className="rounded-full border border-[#d8e4d7] bg-[#f6faf5] px-3 py-1 text-[11px] font-bold text-[#2b5739] transition hover:bg-[#e5f0e3]"
                      key={preset}
                      onClick={() => {
                        setVehicleQuery(preset);
                        setError("");
                      }}
                      type="button"
                    >
                      {preset}
                    </button>
                  ),
                )}
              </div>

              <label
                className="block text-[12px] font-extrabold text-[#1a2a1f]"
                htmlFor="finder-vehicle-brand"
              >
                Preferred brand{" "}
                <small className="font-semibold text-[#78857b]">if any</small>
                <span className="finder-select relative block w-full">
                  <select
                    className="mt-2 block h-[47px] w-full cursor-pointer appearance-none rounded-[10px] border border-[#d6e0d6] bg-[#fbfdfa] px-3 pr-9 text-[12.5px] font-semibold text-[#1c2c20] focus:border-[#4e805d]"
                    id="finder-vehicle-brand"
                    onChange={(e) => setBrand(e.target.value)}
                    value={brand}
                  >
                    <option value="">Any / no preference</option>
                    {brands.map((item) => (
                      <option key={item.name} value={item.name}>
                        {item.name}
                      </option>
                    ))}
                  </select>
                  <ChevronDown
                    aria-hidden="true"
                    className="pointer-events-none absolute right-3 top-6 text-[#58705d]"
                    size={17}
                  />
                </span>
              </label>
            </div>
          ) : (
            <>
          <fieldset className="finder-vehicle-type [padding:0] [margin:0] [border:0] [&_legend]:[color:#1a2a1f] [&_legend]:[font-size:12px] [&_legend]:[font-weight:800] [&>div]:[display:grid] [&>div]:[grid-template-columns:1fr_1fr] [&>div]:[gap:4px] [&>div]:[margin-top:9px] [&>div]:[padding:4px] [&>div]:[border-radius:99px] [&>div]:[background:#f1f4f0] [&_button]:[min-height:39px] [&_button]:[padding:6px_10px] [&_button]:[border:0] [&_button]:[border-radius:99px] [&_button]:[background:transparent] [&_button]:[color:#526256] [&_button]:[font-size:12px] [&_button]:[font-weight:800] [&_button]:[transition:background_.2s_ease,_color_.2s_ease,_box-shadow_.2s_ease] [&_button.selected]:[background:#1e4630] [&_button.selected]:[color:#fff] [&_button.selected]:[box-shadow:0_3px_10px_rgba(20,50,30,.12)]">
            <legend>Vehicle type</legend>
            <div aria-label="Vehicle type" role="group">
              <button
                aria-pressed={type === "car"}
                className={type === "car" ? "selected" : ""}
                onClick={() => onType("car")}
                type="button"
              >
                Car / SUV
              </button>
              <button
                aria-pressed={type === "bike"}
                className={type === "bike" ? "selected" : ""}
                onClick={() => onType("bike")}
                type="button"
              >
                Bike / scooter
              </button>
            </div>
          </fieldset>
          <div className="finder-fields [&_label]:[color:#1a2a1f] [&_label]:[font-size:12px] [&_label]:[font-weight:800] [&_label]:[display:flex] [&_label]:[flex-wrap:wrap] [&_label]:[align-content:start] [&_label]:[gap:0_5px] [&_label]:[min-width:0] [display:grid] [grid-template-columns:repeat(2,minmax(0,1fr))] [gap:17px_14px] [margin-top:22px] [&_label_small]:[color:#78857b] [&_label_small]:[font-size:10px] [&_label_small]:[font-weight:600] [&_input]:[display:block] [&_input]:[width:100%] [&_input]:[height:47px] [&_input]:[margin-top:8px] [&_input]:[padding:0_13px] [&_input]:[border:1px_solid_#d6e0d6] [&_input]:[border-radius:10px] [&_input]:[background:#fbfdfa] [&_input]:[color:#1c2c20] [&_input]:[font-size:12.5px] [&_input]:[font-weight:650] [&_input]:[outline-offset:3px] [&_select]:[display:block] [&_select]:[width:100%] [&_select]:[height:47px] [&_select]:[margin-top:8px] [&_select]:[padding:0_13px] [&_select]:[border:1px_solid_#d6e0d6] [&_select]:[border-radius:10px] [&_select]:[background:#fbfdfa] [&_select]:[color:#1c2c20] [&_select]:[font-size:12.5px] [&_select]:[font-weight:650] [&_select]:[outline-offset:3px] [&_select]:[appearance:none] [&_select]:![padding-right:34px] [&_select]:[cursor:pointer] [&_input:focus]:[border-color:#4e805d] [&_select:focus]:[border-color:#4e805d] max-[720px]:[gap:15px_9px] max-[720px]:[&_label]:[font-size:11px] max-[720px]:[&_input]:[font-size:12px] max-[720px]:[&_select]:[font-size:12px] max-[390px]:[grid-template-columns:1fr]">
            <label htmlFor="finder-make">
              Vehicle company <small>for verified match</small>
              <span className="finder-select [position:relative] [width:100%] [&>svg]:[position:absolute] [&>svg]:[right:11px] [&>svg]:[top:23px] [&>svg]:[pointer-events:none]">
                <select
                  id="finder-make"
                  onChange={(e) => {
                    setMake(e.target.value);
                    setModel("");
                    setVariant("");
                    setError("");
                  }}
                  value={make}
                >
                  <option value="">
                    {makes.length ? "Select or skip" : "No verified makes yet"}
                  </option>
                  {makes.map((name) => (
                    <option key={name} value={name}>
                      {name}
                    </option>
                  ))}
                </select>
                <ChevronDown aria-hidden="true" size={17} />
              </span>
            </label>
            <label htmlFor="finder-model">
              Vehicle model <small>or enter a tyre size</small>
              <input
                autoComplete="off"
                id="finder-model"
                list="finder-model-options"
                maxLength="70"
                onChange={(e) => {
                  setModel(e.target.value);
                  setError("");
                }}
                placeholder={type === "bike" ? "e.g. Activa" : "e.g. City"}
                ref={modelRef}
                type="text"
                value={model}
              />
              <datalist id="finder-model-options">
                {models.map((name) => (
                  <option key={name} value={name} />
                ))}
              </datalist>
            </label>
            <label htmlFor="finder-size">
              Tyre size <small>if known · most reliable</small>
              <input
                autoComplete="off"
                id="finder-size"
                maxLength="30"
                onChange={(e) => {
                  setSize(e.target.value);
                  setError("");
                }}
                placeholder={
                  type === "bike" ? "e.g. 90/90-12" : "e.g. 205/55 R16"
                }
                type="text"
                value={size}
              />
            </label>
            <label htmlFor="finder-brand">
              Preferred brand <small>if any</small>
              <span className="finder-select [position:relative] [width:100%] [&>svg]:[position:absolute] [&>svg]:[right:11px] [&>svg]:[top:23px] [&>svg]:[pointer-events:none]">
                <select
                  id="finder-brand"
                  onChange={(e) => setBrand(e.target.value)}
                  value={brand}
                >
                  <option value="">Any / no preference</option>
                  {brands.map((item) => (
                    <option key={item.name} value={item.name}>
                      {item.name}
                    </option>
                  ))}
                </select>
                <ChevronDown aria-hidden="true" size={17} />
              </span>
            </label>
            {model.trim() && !size.trim() && (
              <>
                <label htmlFor="finder-variant">
                  Vehicle variant <small>if verified</small>
                  <span className="finder-select [position:relative] [width:100%] [&>svg]:[position:absolute] [&>svg]:[right:11px] [&>svg]:[top:23px] [&>svg]:[pointer-events:none]">
                    <select
                      id="finder-variant"
                      onChange={(e) => setVariant(e.target.value)}
                      value={variant}
                    >
                      <option value="">General compatibility only</option>
                      {variants.map((name) => (
                        <option key={name} value={name}>
                          {name}
                        </option>
                      ))}
                    </select>
                    <ChevronDown aria-hidden="true" size={17} />
                  </span>
                </label>
                <label htmlFor="finder-year">
                  Manufacturing year <small>if known</small>
                  <input
                    id="finder-year"
                    max="2100"
                    min="1950"
                    onChange={(e) => setYear(e.target.value)}
                    placeholder="e.g. 2020"
                    type="number"
                    value={year}
                  />
                </label>
              </>
            )}
          </div>
            </>
          )}
          <p
            className="finder-error [margin:5px_0_0] [min-height:18px] [color:#ad3529] [font-size:11px] [font-weight:700]"
            id="finder-error"
            role="alert"
          >
            {error}
          </p>
          <button
            className="finder-submit [display:flex] [align-items:center] [justify-content:center] [gap:12px] [width:100%] [min-height:48px] [border:0] [border-radius:11px] [background:#183e2a] [color:#fff] [font-size:13px] [font-weight:800] [transition:background_.2s_ease,_transform_.2s_ease] [&:hover]:[background:#286c45] [&:hover]:[transform:translateY(-2px)] motion-reduce:[&:hover]:[transform:none]"
            type="submit"
          >
            Find my tyres <Search aria-hidden="true" size={18} />
          </button>
        </form>
        <a
          className="finder-call [display:inline-flex] [align-items:center] [gap:4px] [margin-top:17px] [color:#2a5a3b] [font-size:11.5px] [font-weight:800] [text-decoration:underline] [text-underline-offset:3px]"
          href={business.phoneHref}
        >
          Prefer to talk? Call {business.phoneDisplay}{" "}
          <ArrowUpRight aria-hidden="true" size={15} />
        </a>
      </div>
    </section>
  );
}
