"use client";
import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, ArrowUpRight, CheckCircle2, Download, RefreshCw, Save, ShieldAlert, Stethoscope, Upload } from "lucide-react";
import { api, buttonClass, inputClass } from "./api";

function fmtDate(value) {
  if (!value) return "Never";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
}

/**
 * Clean integer input: no spinner arrows, allows clearing to "", prevents
 * leading "0100", clamps safely on blur, and lets Enter submit the form cleanly.
 */
function NumInput({
  value,
  onChange,
  onEnter,
  min = 0,
  max = 9999,
  fallback = 0,
  decimal = false,
  placeholder,
  disabled,
  className,
}) {
  const display = value === null || value === undefined ? "" : String(value);
  const clampVal = (rawText) => {
    const trimmed = String(rawText ?? "").trim();
    if (trimmed === "" || trimmed === ".") return String(fallback);
    const n = decimal ? Number(trimmed) : Math.round(Number(trimmed));
    if (!Number.isFinite(n)) return String(fallback);
    const clamped = Math.max(min, Math.min(max, n));
    return decimal ? String(Math.round(clamped * 10) / 10) : String(clamped);
  };
  return (
    <input
      autoComplete="off"
      className={className}
      disabled={disabled}
      inputMode={decimal ? "decimal" : "numeric"}
      placeholder={placeholder ?? String(fallback)}
      type="text"
      value={display}
      onBlur={() => onChange(clampVal(display))}
      onChange={(e) => {
        if (decimal) {
          let raw = e.target.value.replace(/[^0-9.]/g, "");
          const dot = raw.indexOf(".");
          if (dot !== -1) {
            raw = `${raw.slice(0, dot + 1)}${raw.slice(dot + 1).replace(/\./g, "")}`;
          }
          if (raw.length > 1 && raw[0] === "0" && raw[1] !== ".") {
            raw = raw.replace(/^0+/, "") || "0";
          }
          onChange(raw);
          return;
        }
        const raw = e.target.value.replace(/\D/g, "");
        const normalized = raw.length > 1 ? raw.replace(/^0+/, "") || "0" : raw;
        onChange(normalized);
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          const nextStr = clampVal(display);
          onChange(nextStr);
          const inputEl = e.currentTarget;
          const formEl = inputEl.form;
          inputEl.blur();
          if (onEnter) {
            setTimeout(() => onEnter(nextStr), 0);
          } else {
            setTimeout(() => formEl?.requestSubmit(), 0);
          }
        }
      }}
    />
  );
}

export default function AdminOemSync() {
  const [activeTab, setActiveTab] = useState("sync");
  const [data, setData] = useState(null);
  const [discounts, setDiscounts] = useState({});
  const [disabledBrands, setDisabledBrands] = useState([]);
  const [webhookUrl, setWebhookUrl] = useState("");
  const [testingWebhook, setTestingWebhook] = useState(false);
  const [groqApiKey, setGroqApiKey] = useState("");
  const [hasGroqKey, setHasGroqKey] = useState(false);
  const [groqKeyMasked, setGroqKeyMasked] = useState("");
  const [contextApiKey, setContextApiKey] = useState("");
  const [hasContextKey, setHasContextKey] = useState(false);
  const [contextKeyMasked, setContextKeyMasked] = useState("");
  const [warrantyProvider, setWarrantyProvider] = useState("auto");
  const [guardrails, setGuardrails] = useState({
    minCatalogFloorPct: 60,
    maxFailureBudgetPct: 10,
    staleDays: 14,
    alertConsecutiveFailures: 2,
    defaultStockQty: 0,
    autoPrune: true,
  });
  const [schedule, setSchedule] = useState({
    enabled: false,
    frequency: "weekly",
    everyValue: 2,
    everyUnit: "months",
    dayOfWeek: 0,
    hourIst: 3,
    minuteIst: 0,
    autoCheckWarranty: false,
    warrantyEveryValue: 1,
    warrantyEveryUnit: "months",
  });
  const [nextScheduledRunAt, setNextScheduledRunAt] = useState(null);
  const [warranty, setWarranty] = useState({});
  const [warrantyUrls, setWarrantyUrls] = useState({});
  const [warrantyUrlEdits, setWarrantyUrlEdits] = useState({});
  const [savingWarranty, setSavingWarranty] = useState(false);
  const [checkingWarranty, setCheckingWarranty] = useState(false);
  const [warrantyChecks, setWarrantyChecks] = useState(null);
  const [busyBrand, setBusyBrand] = useState("");
  const [activeBrands, setActiveBrands] = useState([]);
  const [progress, setProgress] = useState(null);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [sheetFile, setSheetFile] = useState(null);
  const [sheetBrand, setSheetBrand] = useState("Bridgestone");
  const [sheetRef, setSheetRef] = useState("");
  const [sheetDate, setSheetDate] = useState("");
  const [sheetBusy, setSheetBusy] = useState(false);
  const [sheetResult, setSheetResult] = useState(null);

  const load = useCallback(async ({ hydrateForms = false } = {}) => {
    try {
      setError("");
      const res = await api("/api/admin/oem-sync");
      setData(res);
      setActiveBrands(res.activeBrands || []);
      setProgress(res.progress || null);
      setHasGroqKey(Boolean(res.settings?.hasGroqKey));
      setGroqKeyMasked(res.settings?.groqKeyMasked || "");
      setHasContextKey(Boolean(res.settings?.hasContextKey));
      setContextKeyMasked(res.settings?.contextKeyMasked || "");
      setNextScheduledRunAt(res.settings?.nextScheduledRunAt || null);
      // Only hydrate editable form fields on initial load or after an explicit save —
      // NEVER during background 2s sync polling (otherwise typing gets overwritten mid-keystroke).
      if (hydrateForms) {
        setDiscounts(
          Object.fromEntries((res.brands || []).map((b) => [b.brand, b.discountPct ?? 0]))
        );
        setDisabledBrands(res.settings?.disabledBrands || []);
        setWebhookUrl(res.settings?.webhookUrl || "");
        setWarrantyProvider(res.settings?.warrantyProvider || "auto");
        if (res.settings?.guardrails) setGuardrails(res.settings.guardrails);
        if (res.settings?.schedule) setSchedule(res.settings.schedule);
        setWarranty(res.settings?.warrantyPolicies || {});
        setWarrantyUrls(res.settings?.warrantyPolicyUrls || {});
        setWarrantyUrlEdits(res.settings?.warrantyPolicyUrls || {});
      }
    } catch (err) {
      setError(err.message);
    }
  }, []);

  useEffect(() => {
    load({ hydrateForms: true });
  }, [load]);

  // Poll every 2s while any background brand sync is active (live telemetry only — never overwrite inputs).
  useEffect(() => {
    if (!activeBrands.length) {
      setElapsedSec(0);
      return undefined;
    }
    const timer = setInterval(() => {
      load({ hydrateForms: false });
    }, 2000);
    return () => clearInterval(timer);
  }, [activeBrands.length, load]);

  // Live 1s elapsed timer for the currently running brand.
  useEffect(() => {
    if (!progress?.brandStartedAt) return undefined;
    const update = () => {
      const diff = Math.max(0, Math.floor((Date.now() - new Date(progress.brandStartedAt).getTime()) / 1000));
      setElapsedSec(diff);
    };
    update();
    const tick = setInterval(update, 1000);
    return () => clearInterval(tick);
  }, [progress?.brandStartedAt]);

  async function runSync(brand) {
    setBusyBrand(brand);
    setNotice("");
    setError("");
    try {
      const res = await api("/api/admin/oem-sync/run", "POST", { brand });
      const active = res.activeBrands || (brand === "all" ? (data?.brands || []).map((b) => b.brand) : [brand]);
      setActiveBrands(active);
      setNotice(
        brand === "all"
          ? `Started background sync for ${active.length} brands — table updates automatically as each finishes.`
          : `Started background sync for ${brand} — table updates automatically when finished.`
      );
      await load({ hydrateForms: false });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyBrand("");
    }
  }

  async function saveSettings(e) {
    e.preventDefault();
    setSaving(true);
    setNotice("");
    setError("");
    try {
      const toNumber = (value, fallback) => {
        if (value === "" || value === null || value === undefined) return fallback;
        const parsed = Number(value);
        return Number.isFinite(parsed) ? parsed : fallback;
      };
      const numericSchedule = {
        ...schedule,
        everyValue: toNumber(schedule.everyValue, 2),
        dayOfWeek: toNumber(schedule.dayOfWeek, 0),
        hourIst: toNumber(schedule.hourIst, 3),
        minuteIst: toNumber(schedule.minuteIst, 0),
        warrantyEveryValue: toNumber(schedule.warrantyEveryValue, 1),
      };
      const numericGuardrails = {
        ...guardrails,
        minCatalogFloorPct: toNumber(guardrails.minCatalogFloorPct, 60),
        maxFailureBudgetPct: toNumber(guardrails.maxFailureBudgetPct, 10),
        staleDays: toNumber(guardrails.staleDays, 14),
        alertConsecutiveFailures: toNumber(guardrails.alertConsecutiveFailures, 2),
        defaultStockQty: toNumber(guardrails.defaultStockQty, 0),
      };
      const payload = {
        discounts,
        disabledBrands,
        webhookUrl,
        warrantyProvider,
        guardrails: numericGuardrails,
        schedule: numericSchedule,
        warrantyUrlOverrides: warrantyUrlEdits,
      };
      if (groqApiKey.trim()) payload.groqApiKey = groqApiKey.trim();
      if (contextApiKey.trim()) payload.contextApiKey = contextApiKey.trim();
      await api("/api/admin/oem-sync/settings", "PATCH", payload);
      setGroqApiKey("");
      setContextApiKey("");
      setNotice("Saved schedule, guardrails, brand toggles, MRP rules, and API settings.");
      await load({ hydrateForms: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function clearContextKey() {
    setSaving(true);
    setError("");
    setNotice("");
    try {
      await api("/api/admin/oem-sync/settings", "PATCH", { clearContextKey: true });
      setContextApiKey("");
      setNotice("Cleared Context.dev API key.");
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function testWebhook() {
    setTestingWebhook(true);
    setError("");
    setNotice("");
    try {
      await api("/api/admin/oem-sync/webhook/test", "POST", { webhookUrl });
      setNotice("Test alert sent to your webhook successfully.");
    } catch (err) {
      setError(err.message);
    } finally {
      setTestingWebhook(false);
    }
  }

  async function toggleBrandEnabled(brand) {
    const next = disabledBrands.includes(brand)
      ? disabledBrands.filter((b) => b !== brand)
      : [...disabledBrands, brand];
    setDisabledBrands(next);
    try {
      await api("/api/admin/oem-sync/settings", "PATCH", { disabledBrands: next });
      setNotice(
        next.includes(brand)
          ? `Disabled ${brand} — it will be skipped by Sync all & scheduled runs.`
          : `Enabled ${brand} for Sync all & scheduled runs.`
      );
    } catch (err) {
      setError(err.message);
      setDisabledBrands(disabledBrands);
    }
  }

  async function checkWarrantyPages() {
    setCheckingWarranty(true);
    setError("");
    setNotice("");
    const brandList = (data?.brands || []).map((b) => b.brand);
    const collected = [];
    setWarrantyChecks([]);
    try {
      for (let i = 0; i < brandList.length; i += 1) {
        const brand = brandList[i];
        try {
          const res = await api("/api/admin/oem-sync/warranty/check", "POST", { brand });
          const item = res.results?.[0];
          if (item) collected.push(item);
        } catch (err) {
          collected.push({ brand, error: err.message || "Request failed", changed: false, diffs: [] });
        }
        setWarrantyChecks([...collected]);
        // Brief pause avoids Groq free-tier TPM 429 bursts (e.g. TVS Eurogrip).
        if (i < brandList.length - 1) {
          await new Promise((r) => setTimeout(r, 1500));
        }
      }
      const changed = collected.filter((r) => r.changed).length;
      setNotice(
        changed
          ? `Checked ${collected.length} official warranty pages — ${changed} brand(s) have suggested updates to review.`
          : `Checked ${collected.length} official warranty pages — all saved values look up to date.`
      );
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setCheckingWarranty(false);
    }
  }

  function applyWarrantySuggestion(item) {
    const cur = warranty[item.brand] || {
      car: 5,
      suv: 5,
      bikeRadial: 5,
      bikeBias: 5,
      lcv: 3,
      truck: 3,
      farm: 3,
    };
    setWarranty((prev) => ({
      ...prev,
      [item.brand]: {
        car: item.suggested?.car ?? cur.car,
        suv: item.suggested?.suv ?? item.suggested?.car ?? cur.suv,
        bikeRadial: item.suggested?.bike ?? cur.bikeRadial,
        bikeBias: item.suggested?.bike ?? cur.bikeBias,
        lcv: item.suggested?.commercial ?? cur.lcv,
        truck: item.suggested?.commercial ?? cur.truck,
        farm: cur.farm,
      },
    }));
    setNotice(`Loaded suggested years for ${item.brand} — click "Save & apply warranties" to update MongoDB.`);
  }

  async function saveWarranty() {
    setSavingWarranty(true);
    setError("");
    setNotice("");
    try {
      const res = await api("/api/admin/oem-sync/warranty", "PATCH", {
        policies: warranty,
        applyNow: true,
      });
      setNotice(`Saved warranty policies and updated ${res.updatedCount || 0} existing tyres.`);
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingWarranty(false);
    }
  }

  async function clearGroqKey() {
    setSaving(true);
    setError("");
    setNotice("");
    try {
      await api("/api/admin/oem-sync/settings", "PATCH", { clearGroqKey: true });
      setGroqApiKey("");
      setNotice("Cleared Groq API key.");
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function resolveAlert(alertId, resolveAll = false) {
    try {
      await api(
        resolveAll ? "/api/admin/oem-sync/alerts" : `/api/admin/oem-sync/alerts/${alertId}`,
        "PATCH",
        resolveAll ? { resolveAll: true } : {}
      );
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function submitPriceSheet(dryRun = false) {
    if (!sheetFile) {
      setError("Choose an .xlsx, .xls, or .csv price sheet first.");
      return;
    }
    setSheetBusy(true);
    setError("");
    setNotice("");
    try {
      const fd = new FormData();
      fd.append("file", sheetFile);
      if (sheetBrand && sheetBrand !== "auto") fd.append("brand", sheetBrand);
      if (sheetRef.trim()) fd.append("priceListRef", sheetRef.trim());
      if (sheetDate.trim()) fd.append("effectiveFrom", sheetDate.trim());
      fd.append("dryRun", String(dryRun));
      const res = await fetch("/api/admin/oem-sync/price-sheet", { method: "POST", body: fd });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw Error(json.error || `Upload failed (${res.status})`);
      setSheetResult(json);
      if (!dryRun) {
        setNotice(`Imported price sheet: ${json.updated} tyres updated & locked (${json.unmatchedCount} unmatched).`);
        await load();
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSheetBusy(false);
    }
  }

  const openAlerts = (data?.alerts || []).filter((a) => !a.resolvedAt);
  const kpi = (data?.brands || []).reduce(
    (acc, b) => ({
      total: acc.total + (b.total || 0),
      priced: acc.priced + (b.priced || 0),
      contactOnly: acc.contactOnly + (b.contactOnly || 0),
      locked: acc.locked + (b.locked || 0),
    }),
    { total: 0, priced: 0, contactOnly: 0, locked: 0 }
  );
  const pricedPct = kpi.total > 0 ? Math.round((kpi.priced / kpi.total) * 100) : 0;
  const tabs = [
    { key: "sync", label: "Brands & Sync" },
    { key: "prices", label: "Price Import" },
    { key: "warranties", label: "Warranties" },
    { key: "automation", label: "Automation & Schedule" },
    { key: "history", label: `History (${(data?.runs || []).length + (data?.warrantyRuns || []).length})` },
  ];

  return (
    <div className="space-y-5">
      {/* Pinned header + workspace tabs */}
      <div className="sticky top-[57px] z-20 -mx-5 space-y-3 border-b border-[#e3eae0] bg-[#f4f8f2]/95 px-5 pb-3 pt-2 backdrop-blur-sm sm:-mx-7 sm:px-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-extrabold text-[#143b27]">OEM Catalogue Sync</h1>
            <p className="text-[12.5px] text-[#5c6d60]">
              Manage all 10 official manufacturer feeds, pricing sheets, warranties, and schedules in one clean workspace.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <a
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-[#d6e4d5] bg-white px-4 text-[12px] font-bold text-[#143b27] hover:bg-[#eff5ed]"
              href="/admin/product-doctor"
            >
              <Stethoscope size={14} />
              Product Doctor
            </a>
            {(() => {
              const totalBrands = (data?.brands || []).length || 10;
              const enabledCount = Math.max(0, totalBrands - disabledBrands.length);
              return (
                <button
                  className={buttonClass}
                  disabled={Boolean(busyBrand) || activeBrands.length > 0 || enabledCount === 0}
                  onClick={() => runSync("all")}
                  type="button"
                >
                  <RefreshCw className={activeBrands.length > 0 ? "animate-spin" : ""} size={14} />
                  {activeBrands.length > 0
                    ? `Syncing ${activeBrands.length} brand${activeBrands.length > 1 ? "s" : ""}…`
                    : enabledCount === totalBrands
                      ? `Sync all ${totalBrands} brands`
                      : `Sync all (${enabledCount} enabled)`}
                </button>
              );
            })()}
          </div>
        </div>

        {/* At-a-glance KPI summary strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-2xl border border-[#e3eae0] bg-white px-4 py-3.5">
          <p className="text-[10.5px] font-extrabold uppercase tracking-wider text-[#5c6d60]">Synced Tyres</p>
          <p className="mt-1 text-2xl font-extrabold tabular-nums text-[#143b27]">{kpi.total.toLocaleString("en-IN")}</p>
          <p className="text-[11px] text-[#5c6d60]">Across {(data?.brands || []).filter((b) => b.total > 0).length || 0} / 10 brands</p>
        </div>
        <div className="rounded-2xl border border-[#e3eae0] bg-white px-4 py-3.5">
          <p className="text-[10.5px] font-extrabold uppercase tracking-wider text-[#1d5e37]">Priced (Buyable)</p>
          <p className="mt-1 text-2xl font-extrabold tabular-nums text-[#1d5e37]">{kpi.priced.toLocaleString("en-IN")}</p>
          <p className="text-[11px] text-[#5c6d60]">{pricedPct}% of synced · {kpi.locked} locked</p>
        </div>
        <div className="rounded-2xl border border-[#e3eae0] bg-white px-4 py-3.5">
          <p className="text-[10.5px] font-extrabold uppercase tracking-wider text-amber-800">Contact-only</p>
          <p className="mt-1 text-2xl font-extrabold tabular-nums text-amber-800">{kpi.contactOnly.toLocaleString("en-IN")}</p>
          <p className="text-[11px] text-[#5c6d60]">Ready for Excel price sheets</p>
        </div>
        <div className={`rounded-2xl border px-4 py-3.5 ${openAlerts.length > 0 ? "border-amber-300 bg-amber-50" : "border-[#cfe3cc] bg-[#eff7ed]"}`}>
          <p className="text-[10.5px] font-extrabold uppercase tracking-wider text-[#4e6353]">Sync Health</p>
          <p className={`mt-1 text-2xl font-extrabold tabular-nums ${openAlerts.length > 0 ? "text-amber-900" : "text-[#1d5e37]"}`}>
            {openAlerts.length > 0 ? `${openAlerts.length} Alert${openAlerts.length > 1 ? "s" : ""}` : "Healthy"}
          </p>
          <p className="text-[11px] text-[#4e6353]">
            {schedule.enabled && nextScheduledRunAt ? `Next: ${fmtDate(nextScheduledRunAt)}` : "Manual sync mode"}
          </p>
        </div>
      </div>

        {/* Clean horizontal workspace tabs */}
        <div className="no-scrollbar flex gap-1.5 overflow-x-auto rounded-2xl border border-[#e3eae0] bg-white p-1.5 shadow-sm">
          {tabs.map((t) => {
            const isActive = activeTab === t.key;
            return (
              <button
                key={t.key}
                className={`shrink-0 rounded-xl px-4 py-2 text-[12px] font-bold transition ${
                  isActive
                    ? "bg-[#143b27] text-white shadow-sm"
                    : "text-[#3c5c43] hover:bg-[#eff5ed] hover:text-[#143b27]"
                }`}
                onClick={() => setActiveTab(t.key)}
                type="button"
              >
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-[12px] font-medium text-red-800">
          {error}
        </div>
      )}
      {notice && (
        <div className="fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-xl border border-[#b9d9b4] bg-[#143b27] px-4 py-3 text-[12.5px] font-bold text-white shadow-xl">
          <CheckCircle2 size={16} className="text-[#9ae6b4]" />
          <span>{notice}</span>
        </div>
      )}

      {activeBrands.length > 0 && (
        <div className="rounded-2xl border border-[#cfe3cc] bg-[#eff7ed] p-4 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[12.5px]">
            <div className="flex items-center gap-2 font-extrabold text-[#143b27]">
              <RefreshCw className="animate-spin text-[#1d5e37]" size={14} />
              <span>
                {progress?.currentBrand
                  ? `Syncing ${progress.currentBrand}… (${elapsedSec}s elapsed)`
                  : `Syncing ${activeBrands.length} brand${activeBrands.length > 1 ? "s" : ""}…`}
              </span>
            </div>
            <span className="font-bold tabular-nums text-[#28593a]">
              {progress
                ? `${progress.completed} / ${progress.total} done (${Math.round((progress.completed / Math.max(1, progress.total)) * 100)}%)`
                : `${activeBrands.length} queued`}
            </span>
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#d7e8d4]">
            <div
              className="h-full rounded-full bg-[#1d5e37] transition-all duration-500"
              style={{
                width: progress
                  ? `${Math.max(4, Math.round((progress.completed / Math.max(1, progress.total)) * 100))}%`
                  : "8%",
              }}
            />
          </div>
          {progress && (
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11.5px] font-semibold text-[#1b4a2e]">
              <span>
                {progress.stage === "saving"
                  ? `Saving to database: ${progress.saved ?? 0} / ${progress.itemsFound ?? 0} tyres`
                  : `Fetching from ${progress.currentBrand}: ${progress.requests ?? 0} requests completed${progress.failures ? ` (${progress.failures} failed)` : ""}`}
              </span>
              {progress.stage === "saving" && progress.itemsFound > 0 && (
                <span className="tabular-nums">
                  {Math.round(((progress.saved ?? 0) / progress.itemsFound) * 100)}%
                </span>
              )}
            </div>
          )}
          <p className="text-[11px] text-[#3c5c43]">
            Queued: {activeBrands.join(" · ")}
          </p>
        </div>
      )}

      {openAlerts.length > 0 && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2">
            <div className="flex items-center gap-2 text-[13px] font-extrabold text-amber-900">
              <ShieldAlert size={16} />
              {openAlerts.length} open sync alert{openAlerts.length > 1 ? "s" : ""}
            </div>
            <button
              className="rounded-full border border-amber-300 bg-white px-3 py-1 text-[11px] font-bold text-amber-900 hover:bg-amber-100"
              onClick={() => resolveAlert(null, true)}
              type="button"
            >
              Resolve all
            </button>
          </div>
          <ul className="space-y-1.5 text-[12px] text-amber-950">
            {openAlerts.map((a) => (
              <li key={a.id} className="flex items-center justify-between gap-3 rounded-lg bg-white/70 px-3 py-2">
                <span>
                  <strong className="uppercase">{a.brand}</strong> — {a.message}
                </span>
                <button
                  className="shrink-0 text-[11px] font-bold text-[#143b27] underline"
                  onClick={() => resolveAlert(a.id)}
                  type="button"
                >
                  Dismiss
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {activeTab === "sync" && (
      <div className="space-y-4">
      <div className="overflow-x-auto rounded-2xl border border-[#e3eae0] bg-white">
        <table className="w-full min-w-[820px] text-left text-[12px]">
          <thead className="border-b border-[#e3eae0] bg-[#f7faf6] text-[10.5px] font-extrabold uppercase tracking-wider text-[#4e6353]">
            <tr>
              <th className="px-4 py-3">Auto</th>
              <th className="px-4 py-3">Brand</th>
              <th className="px-4 py-3">Items</th>
              <th className="px-4 py-3">Priced</th>
              <th className="px-4 py-3">Contact-only</th>
              <th className="px-4 py-3">Locked</th>
              <th className="px-4 py-3">MRP Discount %</th>
              <th className="px-4 py-3">Last Synced</th>
              <th className="px-4 py-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#edf2eb]">
            {(data?.brands || []).map((b) => {
              const isEnabled = !disabledBrands.includes(b.brand);
              return (
              <tr key={b.brand} className={isEnabled ? "hover:bg-[#fafcf9]" : "bg-[#f9faf9] opacity-65"}>
                <td className="px-4 py-3">
                  <input
                    aria-label={`Enable auto-sync for ${b.brand}`}
                    checked={isEnabled}
                    className="h-4 w-4 accent-[#193f2b]"
                    onChange={() => toggleBrandEnabled(b.brand)}
                    type="checkbox"
                  />
                </td>
                <td className="px-4 py-3 font-bold text-[#143b27]">
                  <span className="inline-flex items-center gap-1.5">
                    {b.brand}
                    {(b.lastStatus === "error" || b.isStale) && (
                      <AlertTriangle className="text-amber-600" size={13} title={b.lastError || "Stale"} />
                    )}
                  </span>
                </td>
                <td className="px-4 py-3 tabular-nums">{b.total}</td>
                <td className="px-4 py-3 tabular-nums text-[#1d5e37]">{b.priced}</td>
                <td className="px-4 py-3 tabular-nums text-[#6d7a70]">{b.contactOnly}</td>
                <td className="px-4 py-3 tabular-nums">{b.locked}</td>
                <td className="px-4 py-3">
                  <NumInput
                    className="w-20 rounded-lg border border-[#d7e3d6] px-2 py-1 text-[12px] tabular-nums"
                    decimal
                    fallback={0}
                    max={40}
                    min={0}
                    value={discounts[b.brand] ?? 0}
                    onChange={(v) =>
                      setDiscounts((prev) => ({ ...prev, [b.brand]: v }))
                    }
                    onEnter={async (v) => {
                      const nextDiscounts = { ...discounts, [b.brand]: Number(v) || 0 };
                      try {
                        await api("/api/admin/oem-sync/settings", "PATCH", { discounts: nextDiscounts });
                        setNotice(`Saved ${b.brand} MRP discount (${v}%).`);
                      } catch (err) {
                        setError(err.message);
                      }
                    }}
                  />
                </td>
                <td className="px-4 py-3 text-[#5c6d60]">{fmtDate(b.lastSyncedAt)}</td>
                <td className="px-4 py-3 text-right">
                  <button
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#d6e4d5] px-3 py-1 text-[11px] font-bold text-[#143b27] hover:bg-[#eff5ed] disabled:opacity-50"
                    disabled={Boolean(busyBrand) || activeBrands.includes(b.brand)}
                    onClick={() => runSync(b.brand)}
                    type="button"
                  >
                    <RefreshCw className={progress?.currentBrand === b.brand ? "animate-spin" : ""} size={12} />
                    {progress?.currentBrand === b.brand
                      ? `Syncing (${elapsedSec}s)`
                      : activeBrands.includes(b.brand)
                        ? "Queued"
                        : "Sync now"}
                  </button>
                </td>
              </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      </div>
      )}

      {activeTab === "prices" && (
      <div className="rounded-2xl border border-[#e3eae0] bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-[14px] font-extrabold text-[#143b27]">Price Sheet Import (.xlsx / .xls / .csv)</h2>
            <p className="text-[12px] text-[#5c6d60]">
              Convert any distributor PDF using ChatGPT/Gemini into Excel or CSV, then upload it here. Matched tyres get updated, flipped to buyable, and locked (<code>priceLocked: true</code>) so OEM syncs never reset them.
            </p>
          </div>
          <a
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#d6e4d5] px-3.5 py-2 text-[11.5px] font-bold text-[#143b27] hover:bg-[#eff5ed]"
            href="/api/admin/oem-sync/price-sheet/template"
          >
            <Download size={13} />
            Download template (.xlsx)
          </a>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="text-[12px] font-bold text-[#2b4433]" htmlFor="sheet-brand">
            Brand
            <select
              className={inputClass}
              id="sheet-brand"
              value={sheetBrand}
              onChange={(e) => setSheetBrand(e.target.value)}
            >
              <option value="auto">Auto from sheet</option>
              {(data?.brands || []).map((b) => (
                <option key={b.brand} value={b.brand}>{b.brand}</option>
              ))}
            </select>
          </label>
          <label className="text-[12px] font-bold text-[#2b4433]" htmlFor="sheet-ref">
            Reference (optional)
            <input
              className={inputClass}
              id="sheet-ref"
              placeholder="BSID Price List - 21 Feb 2026"
              type="text"
              value={sheetRef}
              onChange={(e) => setSheetRef(e.target.value)}
            />
          </label>
          <label className="text-[12px] font-bold text-[#2b4433]" htmlFor="sheet-date">
            Effective date (optional)
            <input
              className={inputClass}
              id="sheet-date"
              type="date"
              value={sheetDate}
              onChange={(e) => setSheetDate(e.target.value)}
            />
          </label>
          <label className="text-[12px] font-bold text-[#2b4433]" htmlFor="sheet-file">
            Excel / CSV file
            <input
              accept=".xlsx,.xls,.csv"
              className="mt-1.5 block w-full rounded-[10px] border border-[#d7e3d6] bg-white px-2.5 py-2 text-[11.5px]"
              id="sheet-file"
              type="file"
              onChange={(e) => {
                setSheetFile(e.target.files?.[0] || null);
                setSheetResult(null);
              }}
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            className="inline-flex min-h-[40px] items-center gap-2 rounded-full border border-[#d6e4d5] bg-white px-4 text-[12px] font-bold text-[#143b27] hover:bg-[#eff5ed] disabled:opacity-50"
            disabled={sheetBusy || !sheetFile}
            onClick={() => submitPriceSheet(true)}
            type="button"
          >
            Preview matches
          </button>
          <button
            className={buttonClass}
            disabled={sheetBusy || !sheetFile}
            onClick={() => submitPriceSheet(false)}
            type="button"
          >
            <Upload size={14} />
            {sheetBusy ? "Processing…" : "Import & lock prices"}
          </button>
        </div>

        {sheetResult && (
          <div className="rounded-xl border border-[#e3eae0] bg-[#f7faf6] p-3.5 text-[12px] space-y-2">
            <p className="font-bold text-[#143b27]">
              {sheetResult.dryRun ? "Preview:" : "Done:"} {sheetResult.matched}/{sheetResult.totalRows} matched
              {!sheetResult.dryRun ? ` · ${sheetResult.updated} updated & locked` : ""}
              {sheetResult.unmatchedCount ? ` · ${sheetResult.unmatchedCount} unmatched` : ""}
            </p>
            {(sheetResult.preview || []).length > 0 && (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-[11.5px]">
                  <thead className="border-b border-[#d7e3d6] text-[10px] font-extrabold uppercase text-[#4e6353]">
                    <tr>
                      <th className="py-1.5 pr-3">Tyre</th>
                      <th className="py-1.5 pr-3">Old Price</th>
                      <th className="py-1.5 pr-3">New Price</th>
                      <th className="py-1.5">MRP</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#e8efe6]">
                    {sheetResult.preview.map((p) => (
                      <tr key={p.sku}>
                        <td className="py-1.5 pr-3 font-semibold text-[#143b27]">{p.name}</td>
                        <td className="py-1.5 pr-3 tabular-nums text-[#6d7a70]">₹{p.oldPriceRs}</td>
                        <td className="py-1.5 pr-3 tabular-nums font-bold text-[#1d5e37]">₹{p.newPriceRs}</td>
                        <td className="py-1.5 tabular-nums text-[#5c6d60]">₹{p.mrpRs}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {(sheetResult.unmatched || []).length > 0 && (
              <p className="text-[11px] text-amber-900">
                Unmatched sample: {sheetResult.unmatched.slice(0, 5).map((u) => `${u.label} (${u.reason})`).join(" · ")}
              </p>
            )}
          </div>
        )}
      </div>
      )}

      {activeTab === "warranties" && (
      <div className="rounded-2xl border border-[#e3eae0] bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-[14px] font-extrabold text-[#143b27]">Warranty Policies (Years)</h2>
            <p className="text-[12px] text-[#5c6d60]">
              Standard manufacturer warranty per brand and category. Saving updates existing tyres in MongoDB immediately and applies on every future sync.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              className="inline-flex min-h-[40px] items-center gap-2 rounded-full border border-[#d6e4d5] bg-white px-4 text-[12px] font-bold text-[#143b27] hover:bg-[#eff5ed] disabled:opacity-50"
              disabled={checkingWarranty || (!hasContextKey && !hasGroqKey)}
              onClick={checkWarrantyPages}
              title={hasContextKey || hasGroqKey ? "Check all 10 official OEM warranty pages" : "Add a Context.dev or Groq API key below first"}
              type="button"
            >
              <RefreshCw className={checkingWarranty ? "animate-spin" : ""} size={13} />
              {checkingWarranty ? "Checking pages…" : "Check official pages"}
            </button>
            <button
              className={buttonClass}
              disabled={savingWarranty}
              onClick={saveWarranty}
              type="button"
            >
              <Save size={14} />
              {savingWarranty ? "Saving…" : "Save & apply warranties"}
            </button>
          </div>
        </div>
        {warrantyChecks && (
          <div className="rounded-xl border border-[#e3eae0] bg-[#f7faf6] p-3.5 space-y-2 text-[11.5px]">
            <div className="flex items-center justify-between">
              <strong className="text-[#143b27]">Official Warranty Policy Check Results</strong>
              <button
                className="text-[11px] font-bold text-[#5c6d60] underline"
                onClick={() => setWarrantyChecks(null)}
                type="button"
              >
                Hide
              </button>
            </div>
            <div className="space-y-1.5">
              {warrantyChecks.map((r) => (
                <div
                  key={r.brand}
                  className={`flex flex-wrap items-center justify-between gap-2 rounded-lg px-3 py-2 ${r.changed ? "bg-amber-50 border border-amber-200" : "bg-white border border-[#edf2eb]"
                    }`}
                >
                  <div className="min-w-0 space-y-1">
                    <div>
                      <strong className="text-[#143b27]">{r.brand}</strong>{" "}
                      {r.error ? (
                        <span className="text-red-700">— {r.error}</span>
                      ) : r.changed ? (
                        <span className="text-amber-900 font-semibold">
                          — Suggested:{" "}
                          {Array.isArray(r.diffs) && r.diffs.length > 0
                            ? r.diffs.map((d) => `${d.label}: ${d.from}y → ${d.to}y`).join(" · ")
                            : `Car ${r.suggested?.car ?? "—"}y · Bike ${r.suggested?.bike ?? "—"}y · CV ${r.suggested?.commercial ?? "—"}y`}
                        </span>
                      ) : (
                        <span className="text-[#1d5e37]">— Matches current</span>
                      )}
                    </div>
                    {r.evidence && (
                      <div className="text-[11px] text-[#4e6353]">
                        <span>“{r.evidence}”</span>{" "}
                        {r.evidenceVerified ? (
                          <span className="ml-1 inline-block rounded bg-[#e6f3e4] px-1.5 py-0.5 text-[10px] font-bold text-[#1d5e37]">
                            Exact match on page
                          </span>
                        ) : (
                          <span className="ml-1 inline-block rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
                            Paraphrased
                          </span>
                        )}
                        {r.providerUsed && (
                          <span className="ml-1 inline-block rounded bg-[#edf2eb] px-1.5 py-0.5 text-[10px] font-bold text-[#28593a]">
                            {r.providerUsed}
                          </span>
                        )}
                        {r.url && (
                          <a
                            className="ml-2 font-bold text-[#1d5e37] underline"
                            href={r.url}
                            rel="noreferrer"
                            target="_blank"
                          >
                            Source
                          </a>
                        )}
                      </div>
                    )}
                  </div>
                  {r.changed && (
                    <button
                      className="shrink-0 rounded-full bg-[#193f2b] px-3 py-1 text-[10.5px] font-bold text-white hover:bg-[#2b6643]"
                      onClick={() => applyWarrantySuggestion(r)}
                      type="button"
                    >
                      Apply suggestion
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
        <div className="overflow-x-auto">
          <table className="w-full min-w-[920px] text-left text-[12px]">
            <thead className="border-b border-[#e3eae0] bg-[#f7faf6] text-[10px] font-extrabold uppercase tracking-wider text-[#4e6353]">
              <tr>
                <th className="px-2.5 py-2.5">Brand</th>
                <th className="px-2 py-2.5">Car</th>
                <th className="px-2 py-2.5">SUV</th>
                <th className="px-2 py-2.5">2W Radial</th>
                <th className="px-2 py-2.5">2W Bias</th>
                <th className="px-2 py-2.5">LCV / SCV</th>
                <th className="px-2 py-2.5">Truck / Bus</th>
                <th className="px-2 py-2.5">Farm / OTR</th>
                <th className="px-2.5 py-2.5 text-right">Official Policy URL</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#edf2eb]">
              {(data?.brands || []).map((b) => {
                const p = warranty[b.brand] || {
                  car: 5,
                  suv: 5,
                  bikeRadial: 5,
                  bikeBias: 5,
                  lcv: 3,
                  truck: 3,
                  farm: 3,
                };
                const url = warrantyUrls[b.brand];
                const numCell = (key, fallback) => (
                  <td className="px-2 py-2.5">
                    <NumInput
                      className="w-14 rounded-lg border border-[#d7e3d6] px-1.5 py-1 text-[12px] tabular-nums"
                      fallback={fallback}
                      max={20}
                      min={0}
                      value={p[key] ?? fallback}
                      onChange={(v) =>
                        setWarranty((prev) => ({
                          ...prev,
                          [b.brand]: { ...p, [key]: v },
                        }))
                      }
                      onEnter={async (v) => {
                        const nextWarranty = {
                          ...warranty,
                          [b.brand]: { ...p, [key]: Number(v) },
                        };
                        try {
                          const res = await api("/api/admin/oem-sync/warranty", "PATCH", {
                            policies: nextWarranty,
                            applyNow: true,
                          });
                          setNotice(`Saved ${b.brand} warranty (${res.updatedCount || 0} tyres updated).`);
                          await load();
                        } catch (err) {
                          setError(err.message);
                        }
                      }}
                    />
                  </td>
                );
                return (
                  <tr key={b.brand}>
                    <td className="px-2.5 py-2.5 font-bold text-[#143b27] whitespace-nowrap">{b.brand}</td>
                    {numCell("car", 5)}
                    {numCell("suv", 5)}
                    {numCell("bikeRadial", 5)}
                    {numCell("bikeBias", 5)}
                    {numCell("lcv", 3)}
                    {numCell("truck", 3)}
                    {numCell("farm", 3)}
                    <td className="px-2.5 py-2.5 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <input
                          aria-label={`${b.brand} warranty policy URL`}
                          className="w-52 rounded-lg border border-[#d7e3d6] px-2 py-1 text-[11px] text-[#3c5c43]"
                          type="url"
                          value={warrantyUrlEdits[b.brand] ?? url ?? ""}
                          onChange={(e) =>
                            setWarrantyUrlEdits((prev) => ({ ...prev, [b.brand]: e.target.value }))
                          }
                          onKeyDown={async (e) => {
                            if (e.key !== "Enter") return;
                            e.preventDefault();
                            const nextUrl = e.currentTarget.value.trim();
                            e.currentTarget.blur();
                            try {
                              await api("/api/admin/oem-sync/settings", "PATCH", {
                                warrantyUrlOverrides: { ...warrantyUrlEdits, [b.brand]: nextUrl },
                              });
                              setNotice(`Saved ${b.brand} warranty policy URL.`);
                              await load();
                            } catch (err) {
                              setError(err.message);
                            }
                          }}
                        />
                        {url && (
                          <a
                            className="shrink-0 text-[11.5px] font-bold text-[#1d5e37] underline hover:text-[#143b27]"
                            href={url}
                            rel="noreferrer"
                            target="_blank"
                          >
                            Open
                          </a>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
      )}

      {activeTab === "sync" && (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#cfe3cc] bg-[#eff7ed] px-5 py-4">
        <div className="flex items-start gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#143b27] text-white">
            <Stethoscope size={18} />
          </span>
          <div>
            <h2 className="text-[14px] font-extrabold text-[#143b27]">Product Doctor</h2>
            <p className="text-[12px] text-[#3c5c43]">
              Open the dedicated Product Doctor tab to scroll all synced tyres smoothly, spot missing/broken/placeholder photos, edit any field, and export Excel patch sheets.
            </p>
          </div>
        </div>
        <a
          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-[#193f2b] px-4 text-[12px] font-bold text-white hover:bg-[#24593d]"
          href="/admin/product-doctor"
        >
          Open Product Doctor
          <ArrowUpRight size={14} />
        </a>
      </div>
      )}

      {activeTab === "automation" && (
      <form className="rounded-2xl border border-[#e3eae0] bg-white p-5 space-y-5" noValidate onSubmit={saveSettings}>
        <div>
          <h2 className="text-[14px] font-extrabold text-[#143b27]">Automation Settings, Schedule & Guardrails</h2>
          <p className="text-[12px] text-[#5c6d60]">
            Control when OEM sync runs automatically, safety thresholds before removing discontinued tyres, alert notifications, and extraction API keys.
          </p>
        </div>

        <div className="rounded-xl border border-[#e3eae0] bg-[#f7faf6] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="flex items-center gap-2 text-[12.5px] font-extrabold text-[#143b27]">
              <input
                checked={Boolean(schedule.enabled)}
                className="h-4 w-4 accent-[#193f2b]"
                onChange={(e) => setSchedule((s) => ({ ...s, enabled: e.target.checked }))}
                type="checkbox"
              />
              Enable automatic scheduled sync
            </label>
            <span className="text-[11.5px] font-semibold text-[#28593a]">
              {schedule.enabled && nextScheduledRunAt
                ? `Next run: ${fmtDate(nextScheduledRunAt)}`
                : "Auto-sync paused (manual only)"}
            </span>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <label className="block text-[11.5px] font-bold text-[#2b4433]">
              Frequency
              <select
                className={inputClass}
                value={schedule.frequency || "weekly"}
                onChange={(e) => setSchedule((s) => ({ ...s, frequency: e.target.value }))}
              >
                <option value="daily">Daily</option>
                <option value="weekly">Weekly</option>
                <option value="biweekly">Bi-weekly (every 2 weeks)</option>
                <option value="monthly">Monthly (every month)</option>
                <option value="quarterly">Quarterly (every 3 months)</option>
                <option value="custom">Custom interval (every N…)</option>
              </select>
            </label>
            {schedule.frequency === "custom" ? (
              <label className="block text-[11.5px] font-bold text-[#2b4433]">
                Custom interval
                <div className="flex gap-1.5">
                  <NumInput
                    className={inputClass}
                    fallback={2}
                    max={365}
                    min={1}
                    value={schedule.everyValue}
                    onChange={(v) => setSchedule((s) => ({ ...s, everyValue: v }))}
                  />
                  <select
                    className={inputClass}
                    value={schedule.everyUnit || "months"}
                    onChange={(e) => setSchedule((s) => ({ ...s, everyUnit: e.target.value }))}
                  >
                    <option value="days">days</option>
                    <option value="weeks">weeks</option>
                    <option value="months">months</option>
                  </select>
                </div>
              </label>
            ) : (
              <label className="block text-[11.5px] font-bold text-[#2b4433]">
                Day of week
                <select
                  className={inputClass}
                  disabled={schedule.frequency === "daily" || schedule.frequency === "monthly" || schedule.frequency === "quarterly"}
                  value={schedule.dayOfWeek ?? 0}
                  onChange={(e) => setSchedule((s) => ({ ...s, dayOfWeek: e.target.value }))}
                >
                  <option value={0}>Sunday</option>
                  <option value={1}>Monday</option>
                  <option value={2}>Tuesday</option>
                  <option value={3}>Wednesday</option>
                  <option value={4}>Thursday</option>
                  <option value={5}>Friday</option>
                  <option value={6}>Saturday</option>
                </select>
              </label>
            )}
            <label className="block text-[11.5px] font-bold text-[#2b4433]">
              Time (IST, HH : MM)
              <div className="flex gap-1.5">
                <NumInput
                  className={inputClass}
                  fallback={3}
                  max={23}
                  min={0}
                  placeholder="HH"
                  value={schedule.hourIst}
                  onChange={(v) => setSchedule((s) => ({ ...s, hourIst: v }))}
                />
                <NumInput
                  className={inputClass}
                  fallback={0}
                  max={59}
                  min={0}
                  placeholder="MM"
                  value={schedule.minuteIst}
                  onChange={(v) => setSchedule((s) => ({ ...s, minuteIst: v }))}
                />
              </div>
            </label>
            <div className="space-y-1">
              <label className="flex items-center gap-2 text-[11.5px] font-bold text-[#2b4433]">
                <input
                  checked={Boolean(schedule.autoCheckWarranty)}
                  className="h-4 w-4 accent-[#193f2b]"
                  onChange={(e) => setSchedule((s) => ({ ...s, autoCheckWarranty: e.target.checked }))}
                  type="checkbox"
                />
                Auto-check warranties
              </label>
              <div className="flex gap-1.5">
                <NumInput
                  className={inputClass}
                  disabled={!schedule.autoCheckWarranty}
                  fallback={1}
                  max={365}
                  min={1}
                  value={schedule.warrantyEveryValue}
                  onChange={(v) => setSchedule((s) => ({ ...s, warrantyEveryValue: v }))}
                />
                <select
                  className={inputClass}
                  disabled={!schedule.autoCheckWarranty}
                  value={schedule.warrantyEveryUnit || "months"}
                  onChange={(e) => setSchedule((s) => ({ ...s, warrantyEveryUnit: e.target.value }))}
                >
                  <option value="days">days</option>
                  <option value="weeks">weeks</option>
                  <option value="months">months</option>
                </select>
              </div>
            </div>
          </div>
        </div>

        <div className="space-y-2.5">
          <h3 className="text-[12.5px] font-extrabold text-[#143b27]">Sync Safety Guardrails</h3>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <label className="block text-[11.5px] font-bold text-[#2b4433]">
              Min catalog floor before pruning (%)
              <NumInput
                className={inputClass}
                fallback={60}
                max={100}
                min={10}
                value={guardrails.minCatalogFloorPct}
                onChange={(v) => setGuardrails((g) => ({ ...g, minCatalogFloorPct: v }))}
              />
            </label>
            <label className="block text-[11.5px] font-bold text-[#2b4433]">
              Max fetch failure budget (%)
              <NumInput
                className={inputClass}
                fallback={10}
                max={50}
                min={1}
                value={guardrails.maxFailureBudgetPct}
                onChange={(v) => setGuardrails((g) => ({ ...g, maxFailureBudgetPct: v }))}
              />
            </label>
            <label className="block text-[11.5px] font-bold text-[#2b4433]">
              Stale brand warning (days)
              <NumInput
                className={inputClass}
                fallback={14}
                max={180}
                min={1}
                value={guardrails.staleDays}
                onChange={(v) => setGuardrails((g) => ({ ...g, staleDays: v }))}
              />
            </label>
            <label className="block text-[11.5px] font-bold text-[#2b4433]">
              Consecutive failures before alert
              <NumInput
                className={inputClass}
                fallback={2}
                max={10}
                min={1}
                value={guardrails.alertConsecutiveFailures}
                onChange={(v) => setGuardrails((g) => ({ ...g, alertConsecutiveFailures: v }))}
              />
            </label>
            <label className="block text-[11.5px] font-bold text-[#2b4433]">
              Default stock for new synced tyres
              <NumInput
                className={inputClass}
                fallback={0}
                max={100}
                min={0}
                value={guardrails.defaultStockQty}
                onChange={(v) => setGuardrails((g) => ({ ...g, defaultStockQty: v }))}
              />
            </label>
            <label className="flex items-end gap-2 pb-2 text-[11.5px] font-bold text-[#2b4433]">
              <input
                checked={guardrails.autoPrune !== false}
                className="h-4 w-4 accent-[#193f2b]"
                onChange={(e) => setGuardrails((g) => ({ ...g, autoPrune: e.target.checked }))}
                type="checkbox"
              />
              Auto-hide discontinued unlocked tyres (keep in Product Doctor)
            </label>
          </div>
        </div>

        <div className="space-y-3">
          <h3 className="text-[12.5px] font-extrabold text-[#143b27]">Alerts & Extraction Providers</h3>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="space-y-1.5">
              <label className="block text-[12px] font-bold text-[#2b4433]" htmlFor="alert-webhook">
                Alert Webhook URL (optional)
                <input
                  className={inputClass}
                  id="alert-webhook"
                  placeholder="https://hooks.slack.com/services/..."
                  type="url"
                  value={webhookUrl}
                  onChange={(e) => setWebhookUrl(e.target.value)}
                />
              </label>
              <button
                className="text-[11px] font-bold text-[#1d5e37] underline disabled:opacity-50"
                disabled={testingWebhook || !webhookUrl.trim()}
                onClick={testWebhook}
                type="button"
              >
                {testingWebhook ? "Sending test…" : "Send test alert"}
              </button>
            </div>
            <label className="block text-[12px] font-bold text-[#2b4433]" htmlFor="warranty-provider">
              Warranty Check Provider
              <select
                className={inputClass}
                id="warranty-provider"
                value={warrantyProvider}
                onChange={(e) => setWarrantyProvider(e.target.value)}
              >
                <option value="auto">Auto (Context.dev → Groq fallback)</option>
                <option value="context">Context.dev only (structured JSON)</option>
                <option value="groq">Groq only</option>
              </select>
            </label>
            <div className="space-y-1.5">
              <label className="block text-[12px] font-bold text-[#2b4433]" htmlFor="context-api-key">
                Context.dev API Key (structured warranty JSON)
                <input
                  autoComplete="off"
                  className={inputClass}
                  id="context-api-key"
                  placeholder={hasContextKey ? `Saved (${contextKeyMasked}) — enter new key to replace` : "ctxt_secret_..."}
                  type="password"
                  value={contextApiKey}
                  onChange={(e) => setContextApiKey(e.target.value)}
                />
              </label>
              {hasContextKey && (
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-semibold text-[#1d5e37]">Configured: {contextKeyMasked}</span>
                  <button
                    className="font-bold text-red-700 underline hover:text-red-900"
                    disabled={saving}
                    onClick={clearContextKey}
                    type="button"
                  >
                    Clear key
                  </button>
                </div>
              )}
            </div>
            <div className="space-y-1.5">
              <label className="block text-[12px] font-bold text-[#2b4433]" htmlFor="groq-api-key">
                Groq API Key (optional · JPEG charts & fallback)
                <input
                  autoComplete="off"
                  className={inputClass}
                  id="groq-api-key"
                  placeholder={hasGroqKey ? `Saved (${groqKeyMasked}) — enter new key to replace` : "gsk_..."}
                  type="password"
                  value={groqApiKey}
                  onChange={(e) => setGroqApiKey(e.target.value)}
                />
              </label>
              {hasGroqKey && (
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-semibold text-[#1d5e37]">Configured: {groqKeyMasked}</span>
                  <button
                    className="font-bold text-red-700 underline hover:text-red-900"
                    disabled={saving}
                    onClick={clearGroqKey}
                    type="button"
                  >
                    Clear key
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
        <button className={buttonClass} disabled={saving} type="submit">
          <Save size={14} />
          {saving ? "Saving…" : "Save all settings"}
        </button>
      </form>
      )}

      {activeTab === "history" && (
      <div className="space-y-4">
      <div className="rounded-2xl border border-[#e3eae0] bg-white p-5">
        <h2 className="mb-3 text-[14px] font-extrabold text-[#143b27]">Recent Sync Runs</h2>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-[11.5px]">
            <thead className="border-b border-[#e3eae0] text-[10px] font-extrabold uppercase tracking-wider text-[#5c6d60]">
              <tr>
                <th className="py-2 pr-3">Brand</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2 pr-3">Items</th>
                <th className="py-2 pr-3">Removed</th>
                <th className="py-2 pr-3">Finished</th>
                <th className="py-2">Note</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#f0f4ee]">
              {(data?.runs || []).length === 0 ? (
                <tr>
                  <td className="py-3 text-[#6d7a70]" colSpan={6}>
                    No sync runs yet — click &ldquo;Sync now&rdquo; on any brand above.
                  </td>
                </tr>
              ) : (
                (data?.runs || []).map((r) => (
                  <tr key={r.id}>
                    <td className="py-2 pr-3 font-bold text-[#143b27]">{r.brand}</td>
                    <td className="py-2 pr-3 uppercase font-semibold">{r.status}</td>
                    <td className="py-2 pr-3 tabular-nums">{r.items}</td>
                    <td className="py-2 pr-3 tabular-nums">{r.deleted}</td>
                    <td className="py-2 pr-3 text-[#5c6d60]">{fmtDate(r.finishedAt)}</td>
                    <td className="py-2 text-[#5c6d60]">{r.error || "OK"}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="rounded-2xl border border-[#e3eae0] bg-white p-5">
        <h2 className="mb-3 text-[14px] font-extrabold text-[#143b27]">Warranty Check History</h2>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-[11.5px]">
            <thead className="border-b border-[#e3eae0] text-[10px] font-extrabold uppercase tracking-wider text-[#5c6d60]">
              <tr>
                <th className="py-2 pr-3">Brand</th>
                <th className="py-2 pr-3">Result</th>
                <th className="py-2 pr-3">Provider</th>
                <th className="py-2 pr-3">Trigger</th>
                <th className="py-2 pr-3">Checked</th>
                <th className="py-2">Evidence / Note</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#f0f4ee]">
              {(data?.warrantyRuns || []).length === 0 ? (
                <tr>
                  <td className="py-3 text-[#6d7a70]" colSpan={6}>
                    No warranty checks yet — click &ldquo;Check official pages&rdquo; above.
                  </td>
                </tr>
              ) : (
                (data?.warrantyRuns || []).map((w) => (
                  <tr key={w.id}>
                    <td className="py-2 pr-3 font-bold text-[#143b27] whitespace-nowrap">{w.brand}</td>
                    <td className="py-2 pr-3 font-semibold whitespace-nowrap">
                      {w.error ? (
                        <span className="text-red-700">Error</span>
                      ) : w.changed ? (
                        <span className="text-amber-800">
                          Changed ({(w.diffs || []).map((d) => `${d.label} ${d.from}y→${d.to}y`).join(", ")})
                        </span>
                      ) : (
                        <span className="text-[#1d5e37]">Matches</span>
                      )}
                    </td>
                    <td className="py-2 pr-3 text-[#4e6353]">{w.providerUsed || "—"}</td>
                    <td className="py-2 pr-3 uppercase text-[10px] font-bold text-[#5c6d60]">{w.source || "manual"}</td>
                    <td className="py-2 pr-3 text-[#5c6d60] whitespace-nowrap">{fmtDate(w.checkedAt)}</td>
                    <td className="py-2 text-[#4e6353]">
                      {w.error ? (
                        <span className="text-red-700">{w.error}</span>
                      ) : (
                        <span>
                          {w.evidence ? `“${w.evidence}”` : "—"}
                          {w.evidence && (
                            <span
                              className={`ml-1.5 inline-block rounded px-1.5 py-0.5 text-[9.5px] font-bold ${
                                w.evidenceVerified ? "bg-[#e6f3e4] text-[#1d5e37]" : "bg-amber-100 text-amber-800"
                              }`}
                            >
                              {w.evidenceVerified ? "Verified" : "Paraphrased"}
                            </span>
                          )}
                        </span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
      </div>
      )}
    </div>
  );
}
