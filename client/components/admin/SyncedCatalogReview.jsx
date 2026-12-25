"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AlertTriangle, Download, ExternalLink, ImageOff, Info, Pencil, RefreshCw, Search, Upload, X } from "lucide-react";
import { api, inputClass } from "./api";

function fmtRupees(paise) {
  const n = Number(paise || 0);
  if (n < 100) return "Contact-only";
  return `₹${Math.round(n / 100).toLocaleString("en-IN")}`;
}

function probeImageInBrowser(url, timeoutMs = 12000) {
  return new Promise((resolve) => {
    const image = new Image();
    let settled = false;
    const finish = (result) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      image.onload = null;
      image.onerror = null;
      resolve(result);
    };
    const timer = setTimeout(() => finish(null), timeoutMs);
    image.onload = () => finish(image.naturalWidth > 0 && image.naturalHeight > 0);
    image.onerror = () => finish(false);
    image.src = url;
  });
}

async function isBrowserImageBroken(url) {
  const firstTry = await probeImageInBrowser(url, 6000);
  if (firstTry !== false) return firstTry;
  return probeImageInBrowser(url, 6000);
}

export default function SyncedCatalogReview({ brands = [], standalone = false }) {
  const [open, setOpen] = useState(Boolean(standalone));
  const [brand, setBrand] = useState("");
  const [filter, setFilter] = useState("all");
  const [query, setQuery] = useState("");
  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [missingImages, setMissingImages] = useState(0);
  const [unpriced, setUnpriced] = useState(0);
  const [brokenImages, setBrokenImages] = useState(0);
  const [placeholderImages, setPlaceholderImages] = useState(0);
  const [discontinuedCount, setDiscontinuedCount] = useState(0);
  const [imageChecked, setImageChecked] = useState(false);
  const [checkingImages, setCheckingImages] = useState(false);
  const [scanProgress, setScanProgress] = useState(null);
  const [brokenIds, setBrokenIds] = useState({});
  const [failedImageReports, setFailedImageReports] = useState({});
  const [linkPopover, setLinkPopover] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(null);
  const [editForm, setEditForm] = useState(null);
  const [newImgUrl, setNewImgUrl] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);
  const [uploadingImg, setUploadingImg] = useState(false);
  const reportedBrokenRef = useRef(new Set());
  const linkPopoverRef = useRef(null);
  const linkAnchorRef = useRef(null);
  const sentinelRef = useRef(null);
  const skipRef = useRef(0);
  const loadingRef = useRef(false);
  const autoCheckedRef = useRef(false);
  const stateRef = useRef({ brand: "", filter: "all", query: "" });
  stateRef.current = { brand, filter, query };

  useEffect(() => {
    if (!linkPopover) return undefined;
    function dismiss(event) {
      if (linkPopoverRef.current?.contains(event.target) || linkAnchorRef.current?.contains(event.target)) return;
      setLinkPopover(null);
      linkAnchorRef.current = null;
    }
    function onKeyDown(event) {
      if (event.key === "Escape") {
        setLinkPopover(null);
        linkAnchorRef.current = null;
      }
    }
    function dismissOnViewportChange() {
      setLinkPopover(null);
      linkAnchorRef.current = null;
    }
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("keydown", onKeyDown);
    window.addEventListener("scroll", dismissOnViewportChange, true);
    window.addEventListener("resize", dismissOnViewportChange);
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("scroll", dismissOnViewportChange, true);
      window.removeEventListener("resize", dismissOnViewportChange);
    };
  }, [linkPopover]);

  function toggleLinkPopover(event, item) {
    if (linkPopover?.id === item.id) {
      setLinkPopover(null);
      linkAnchorRef.current = null;
      return;
    }
    const rect = event.currentTarget.getBoundingClientRect();
    const width = Math.min(320, window.innerWidth - 24);
    const left = Math.max(12, Math.min(rect.right - width, window.innerWidth - width - 12));
    const top = Math.max(12, Math.min(rect.bottom + 8, window.innerHeight - 190));
    linkAnchorRef.current = event.currentTarget;
    setLinkPopover({ id: item.id, left, top, width });
  }

  const loadPage = useCallback(async ({ reset = false } = {}) => {
    if (loadingRef.current) return null;
    loadingRef.current = true;
    setLoading(true);
    setError("");
    const cur = stateRef.current;
    try {
      const nextSkip = reset ? 0 : skipRef.current;
      const params = new URLSearchParams({
        skip: String(nextSkip),
        limit: "60",
        filter: cur.filter,
      });
      if (cur.brand) params.set("brand", cur.brand);
      if (cur.query.trim()) params.set("q", cur.query.trim());
      const res = await api(`/api/admin/oem-sync/review?${params.toString()}`);
      // Ignore stale response if the user switched filters while loading.
      const latest = stateRef.current;
      if (latest.brand !== cur.brand || latest.filter !== cur.filter || latest.query !== cur.query) {
        return null;
      }
      const incoming = res.items || [];
      setTotal(res.total || 0);
      setMissingImages(res.missingImages || 0);
      setUnpriced(res.unpriced || 0);
      setBrokenImages(res.brokenImages || 0);
      setPlaceholderImages(res.placeholderImages || 0);
      setDiscontinuedCount(res.discontinuedCount || 0);
      setImageChecked(Boolean(res.imageChecked));
      if (reset) {
        setItems(incoming);
        setBrokenIds({});
        skipRef.current = incoming.length;
      } else {
        setItems((prev) => [...prev, ...incoming]);
        skipRef.current = nextSkip + incoming.length;
      }
      return res;
    } catch (err) {
      setError(err.message);
      return null;
    } finally {
      loadingRef.current = false;
      setLoading(false);
    }
  }, []);

  async function verifyCatalogImagesInBrowser(curBrand, initialProgress) {
    const limit = 120;
    const byUrl = new Map();
    let total = 0;
    let persistedBroken = 0;
    for (let skip = 0; ; skip += limit) {
      const params = new URLSearchParams({ filter: "all", skip: String(skip), limit: String(limit) });
      if (curBrand) params.set("brand", curBrand);
      const page = await api(`/api/admin/oem-sync/review?${params.toString()}`);
      total = page.total || 0;
      if (skip === 0) persistedBroken = page.brokenImages || 0;
      for (const item of page.items || []) {
        if (!item.imageUrl || item.imageBroken) continue;
        if (!byUrl.has(item.imageUrl)) byUrl.set(item.imageUrl, []);
        byUrl.get(item.imageUrl).push(item);
      }
      if (!page.items?.length || skip + page.items.length >= total) break;
    }

    const entries = [...byUrl.entries()];
    let next = 0;
    let done = 0;
    let found = Math.max(initialProgress.brokenCount || 0, persistedBroken);
    setScanProgress({
      ...initialProgress,
      phase: "Browser",
      done: 0,
      total: entries.length,
      brokenCount: found,
    });
    async function worker() {
      while (next < entries.length) {
        const [url, productsAtUrl] = entries[next++];
        const broken = await isBrowserImageBroken(url);
        if (broken === false) {
          found += productsAtUrl.length;
          for (const item of productsAtUrl) await reportBrokenImage(item);
        }
        done += 1;
        setScanProgress((current) =>
          current?.phase === "Browser"
            ? { ...current, done, brokenCount: found }
            : current
        );
      }
    }
    await Promise.all(Array.from({ length: 8 }, () => worker()));
  }

  const runImageCheck = useCallback(async (mode = "fast") => {
    setCheckingImages(true);
    setError("");
    try {
      const curBrand = stateRef.current.brand;
      const body = { mode };
      if (curBrand) body.brand = curBrand;
      const start = await api("/api/admin/oem-sync/review/check-images", "POST", body);
      let finalStatus = start;
      setScanProgress({
        mode: start.mode || mode,
        phase: start.phase || "URLs",
        done: start.done || 0,
        total: start.total || 0,
        brokenCount: start.brokenCount || 0,
        placeholderCount: start.placeholderCount || 0,
      });
      // Poll until the background scan finishes (no 30s Next.js proxy timeout).
      while (true) {
        await new Promise((r) => setTimeout(r, 3000));
        const st = await api("/api/admin/oem-sync/review/check-images/status");
        finalStatus = st;
        setScanProgress({
          mode: st.mode || mode,
          phase: st.phase || "URLs",
          done: st.done || 0,
          total: st.total || 0,
          brokenCount: st.brokenCount || 0,
          placeholderCount: st.placeholderCount || 0,
        });
        if (!st.running) {
          if (st.error) setError(st.error);
          break;
        }
      }
      const finalProgress = {
        mode,
        phase: finalStatus.phase || "URLs",
        brokenCount: finalStatus.brokenCount || 0,
        placeholderCount: finalStatus.placeholderCount || 0,
      };
      await verifyCatalogImagesInBrowser(curBrand, finalProgress);
      // Always reload using whatever filter is currently active.
      loadingRef.current = false;
      await loadPage({ reset: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setCheckingImages(false);
      setScanProgress(null);
    }
  }, [loadPage]);

  async function banAsPlaceholder(url) {
    if (!url) return;
    setError("");
    try {
      const res = await api("/api/admin/oem-sync/review/ban-image", "POST", { url });
      setItems((prev) =>
        prev.map((it) =>
          it.imageUrl === url ? { ...it, imagePlaceholder: true, imagePlaceholderReason: "blocklist" } : it
        )
      );
      setPlaceholderImages((c) => c + (res.flaggedCount || 0));
    } catch (err) {
      setError(err.message);
    }
  }

  async function reportBrokenImage(item) {
    setBrokenIds((prev) => ({ ...prev, [item.id]: true }));
    if (!item.imageUrl || item.imageBroken || reportedBrokenRef.current.has(item.id)) return;
    reportedBrokenRef.current.add(item.id);
    try {
      const res = await api(`/api/admin/oem-sync/review/${item.id}/image-failure`, "POST", { url: item.imageUrl });
      if (!res.flagged) throw new Error("The product image changed before the failure could be saved.");
      setBrokenImages((count) => count + 1);
      setFailedImageReports((prev) => {
        const next = { ...prev };
        delete next[item.id];
        return next;
      });
      setError("");
    } catch (err) {
      reportedBrokenRef.current.delete(item.id);
      setFailedImageReports((prev) => ({ ...prev, [item.id]: true }));
      setError(`The browser found a broken image for ${item.sku || item.name}, but could not save it to Broken URLs. ${err.message}`);
    }
  }

  useEffect(() => {
    if (!open) return;
    loadingRef.current = false;
    loadPage({ reset: true }).then((res) => {
      if (res && !res.imageChecked && !autoCheckedRef.current) {
        autoCheckedRef.current = true;
        runImageCheck();
      }
    });
  }, [open, brand, filter, loadPage, runImageCheck]);

  // Auto-load next 60 items smoothly as the owner scrolls down.
  useEffect(() => {
    if (!open || !sentinelRef.current) return undefined;
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting && items.length < total && !loadingRef.current) {
          loadPage({ reset: false });
        }
      },
      { rootMargin: "320px" }
    );
    obs.observe(sentinelRef.current);
    return () => obs.disconnect();
  }, [open, items.length, total, loadPage]);

  const brokenCount = imageChecked ? brokenImages : Object.keys(brokenIds).length;
  const exportParams = new URLSearchParams({ filter });
  if (brand) exportParams.set("brand", brand);
  if (query.trim()) exportParams.set("q", query.trim());
  const exportUrl = `/api/admin/oem-sync/review/export?${exportParams.toString()}`;
  const exportLabel = {
    all: "Export All (.xlsx)",
    unpriced: "Export Unpriced (.xlsx)",
    missing_image: "Export Missing (.xlsx)",
    broken: "Export Broken (.xlsx)",
    placeholder: "Export Placeholders (.xlsx)",
    discontinued: "Export Discontinued (.xlsx)",
    locked: "Export Locked (.xlsx)",
  }[filter] || "Export (.xlsx)";

  function openEdit(item) {
    setEditing(item);
    setNewImgUrl("");
    setEditForm({
      name: item.name || "",
      brand: item.brand || "",
      category: item.category || "Car / SUV",
      oemSku: item.oemSku || "",
      sourceUrl: item.sourceUrl || "",
      description: item.description || "",
      priceRupees: item.pricePaise >= 100 ? String(Math.round(item.pricePaise / 100)) : "",
      mrpRupees: item.mrpPaise >= 100 ? String(Math.round(item.mrpPaise / 100)) : "",
      stockQty: item.stockQty ?? 0,
      warrantyYears: item.warrantyYears ?? 5,
      contactOnly: Boolean(item.contactOnly),
      priceLocked: item.pricePaise >= 100 ? Boolean(item.priceLocked) : true,
      active: item.active !== false,
      featured: Boolean(item.featured),
      oemDiscontinued: Boolean(item.oemDiscontinued),
      tyre: {
        size: item.tyre?.size || item.size || "",
        width: item.tyre?.width ?? "",
        aspectRatio: item.tyre?.aspectRatio ?? "",
        rimDiameter: item.tyre?.rimDiameter ?? "",
        loadIndex: item.tyre?.loadIndex || "",
        speedRating: item.tyre?.speedRating || "",
        type: item.tyre?.type || "Tubeless",
      },
      images: Array.isArray(item.images) && item.images.length
        ? item.images.map((im) => ({ url: im.url || "", alt: im.alt || "" }))
        : item.imageUrl
          ? [{ url: item.imageUrl, alt: item.name || "" }]
          : [],
    });
    setError("");
  }

  function setField(key, val) {
    setEditForm((prev) => ({ ...prev, [key]: val }));
  }

  function setTyreField(key, val) {
    setEditForm((prev) => ({ ...prev, tyre: { ...prev.tyre, [key]: val } }));
  }

  function addImageByUrl() {
    const u = newImgUrl.trim();
    if (!u) return;
    setEditForm((prev) => ({
      ...prev,
      images: [...prev.images, { url: u, alt: prev.name || "Tyre image" }].slice(0, 8),
    }));
    setNewImgUrl("");
  }

  function removeImage(idx) {
    setEditForm((prev) => ({
      ...prev,
      images: prev.images.filter((_, i) => i !== idx),
    }));
  }

  function moveImageFirst(idx) {
    setEditForm((prev) => {
      const next = [...prev.images];
      const [picked] = next.splice(idx, 1);
      next.unshift(picked);
      return { ...prev, images: next };
    });
  }

  async function uploadEditImage(event) {
    const files = Array.from(event.target.files || []);
    if (!files.length) return;
    setUploadingImg(true);
    setError("");
    try {
      for (const file of files) {
        const fd = new FormData();
        fd.append("file", file);
        const r = await fetch("/api/admin/products/images", { method: "POST", body: fd });
        const d = await r.json().catch(() => ({}));
        if (!r.ok) throw Error(d.error || `Upload failed (${r.status}).`);
        if (d.url) {
          setEditForm((prev) => ({
            ...prev,
            images: [...prev.images, { url: d.url, alt: prev.name || "Tyre image" }].slice(0, 8),
          }));
        }
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setUploadingImg(false);
      event.target.value = "";
    }
  }

  async function saveEdit(e) {
    e.preventDefault();
    if (!editing || !editForm) return;
    setSavingEdit(true);
    setError("");
    try {
      const res = await api(`/api/admin/oem-sync/review/${editing.id}`, "PATCH", editForm);
      const updated = res.item;
      if (updated) {
        setItems((prev) => prev.map((it) => (it.id === updated.id ? updated : it)));
        setBrokenIds((prev) => {
          const next = { ...prev };
          delete next[updated.id];
          return next;
        });
      }
      setEditing(null);
      setEditForm(null);
      loadingRef.current = false;
      const statsRes = await api(
        `/api/admin/oem-sync/review?skip=0&limit=12&filter=${encodeURIComponent(stateRef.current.filter)}${stateRef.current.brand ? `&brand=${encodeURIComponent(stateRef.current.brand)}` : ""}`
      );
      setMissingImages(statsRes.missingImages || 0);
      setUnpriced(statsRes.unpriced || 0);
      setBrokenImages(statsRes.brokenImages || 0);
      setPlaceholderImages(statsRes.placeholderImages || 0);
      setDiscontinuedCount(statsRes.discontinuedCount || 0);
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingEdit(false);
    }
  }

  async function deleteEditingProduct() {
    if (!editing) return;
    if (!window.confirm(`Permanently delete "${editing.name}" (${editing.sku}) from MongoDB?`)) return;
    setSavingEdit(true);
    setError("");
    try {
      await api(`/api/admin/oem-sync/review/${editing.id}`, "DELETE");
      setItems((prev) => prev.filter((it) => it.id !== editing.id));
      setTotal((t) => Math.max(0, t - 1));
      if (editing.oemDiscontinued) setDiscontinuedCount((c) => Math.max(0, c - 1));
      setEditing(null);
      setEditForm(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingEdit(false);
    }
  }

  return (
    <div className={standalone ? "space-y-4" : "rounded-2xl border border-[#e3eae0] bg-white p-5 space-y-4"}>
      {!standalone && (
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-[14px] font-extrabold text-[#143b27]">
            Product Doctor
          </h2>
          <p className="text-[12px] text-[#5c6d60]">
            Scroll all synced tyres in one view, detect missing, broken, or placeholder photos, edit any field inline, and export clean Excel patch sheets.
          </p>
        </div>
        <button
          className="inline-flex min-h-[38px] items-center gap-2 rounded-full border border-[#d6e4d5] bg-[#f7faf6] px-4 text-[12px] font-bold text-[#143b27] hover:bg-[#eaf3e8]"
          onClick={() => setOpen((v) => !v)}
          type="button"
        >
          {open ? "Close Product Doctor" : "Open Product Doctor"}
        </button>
      </div>
      )}

      {open && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-[#e3eae0] bg-white p-3.5 space-y-3">
            {/* Row 1: Filter tabs */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#edf2eb] pb-2.5">
              <div className="flex flex-wrap items-center gap-1.5">
                {[
                  { key: "all", label: "All", count: null, tone: "dark" },
                  { key: "unpriced", label: "Unpriced", count: unpriced, tone: "amber" },
                  { key: "missing_image", label: "Missing", count: missingImages, tone: "red" },
                  { key: "broken", label: "Broken", count: brokenCount, tone: "red", icon: true },
                  { key: "placeholder", label: "Placeholders", count: placeholderImages, tone: "amber" },
                  { key: "discontinued", label: "Discontinued", count: discontinuedCount, tone: "red" },
                  { key: "locked", label: "Locked", count: null, tone: "dark" },
                ].map((tab) => {
                  const active = filter === tab.key;
                  const activeCls =
                    tab.tone === "amber"
                      ? "border-amber-700 bg-amber-700 text-white"
                      : tab.tone === "red"
                        ? "border-red-700 bg-red-700 text-white"
                        : "border-[#143b27] bg-[#143b27] text-white";
                  const inactiveCls =
                    "border-transparent bg-transparent text-[#3c5c43] hover:bg-[#f2f6f0] hover:text-[#143b27]";
                  const badgeCls = active
                    ? "bg-white/20 text-white"
                    : tab.count > 0 && tab.tone === "red"
                      ? "bg-red-100 text-red-700"
                      : tab.count > 0 && tab.tone === "amber"
                        ? "bg-amber-100 text-amber-800"
                        : "bg-[#edf2eb] text-[#4e6353]";
                  return (
                    <button
                      key={tab.key}
                      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11.5px] font-bold transition ${
                        active ? activeCls : inactiveCls
                      }`}
                      onClick={() => setFilter(tab.key)}
                      type="button"
                    >
                      {tab.icon && <AlertTriangle className={active ? "text-white" : brokenCount > 0 ? "text-red-600" : "text-[#6d7a70]"} size={11} />}
                      <span>{tab.label}</span>
                      {tab.count !== null && (
                        <span className={`rounded-full px-1.5 text-[10px] font-extrabold tabular-nums ${badgeCls}`}>
                          {tab.count}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
              <span className="text-[11px] font-semibold text-[#5c6d60] tabular-nums">
                {items.length} / {total}
              </span>
            </div>

            {/* Row 2: Slim single-line controls */}
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Filter by brand"
                className="h-9 rounded-xl border border-[#d7e3d6] bg-[#fafcf9] px-3 text-[12px] font-semibold text-[#143b27]"
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
              >
                <option value="">All brands</option>
                {brands.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
              <form
                className="relative flex flex-1 min-w-[180px] max-w-sm items-center"
                onSubmit={(e) => {
                  e.preventDefault();
                  loadingRef.current = false;
                  loadPage({ reset: true });
                }}
              >
                <Search className="pointer-events-none absolute left-3 text-[#7f8f82]" size={13} />
                <input
                  className="h-9 w-full rounded-xl border border-[#d7e3d6] bg-[#fafcf9] pl-8 pr-3 text-[12px] text-[#143b27] placeholder:text-[#7f8f82]"
                  placeholder="Search name, SKU, or size…"
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </form>
              <div className="flex flex-wrap items-center gap-1.5 ml-auto">
                <button
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#d7e3d6] bg-white px-3 text-[11.5px] font-bold text-[#143b27] hover:bg-[#eff5ed] disabled:opacity-50"
                  disabled={checkingImages}
                  onClick={() => runImageCheck("fast")}
                  title="Check image responses, then verify every catalogue image in this browser"
                  type="button"
                >
                  <RefreshCw className={checkingImages && scanProgress?.mode !== "deep" ? "animate-spin" : ""} size={12} />
                  {checkingImages && scanProgress?.mode !== "deep" ? "Checking…" : "Run Checkup"}
                </button>
                <button
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#d7e3d6] bg-white px-3 text-[11.5px] font-bold text-[#5c6d60] hover:bg-amber-50 hover:text-amber-900 hover:border-amber-200 disabled:opacity-50"
                  disabled={checkingImages}
                  onClick={() => runImageCheck("deep")}
                  title="Optional sharp pixel scan for unknown flat/tiny/colored placeholder icons"
                  type="button"
                >
                  {checkingImages && scanProgress?.mode === "deep" ? "Scanning…" : "Deep Scan"}
                </button>
                <a
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#193f2b] px-3.5 text-[11.5px] font-bold text-white hover:bg-[#24593d]"
                  href={exportUrl}
                >
                  <Download size={12} />
                  {exportLabel}
                </a>
              </div>
            </div>
          </div>

          {checkingImages && scanProgress && (
            <div className="rounded-xl border border-[#cfe3cc] bg-[#eff7ed] p-3.5 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
                <span className="inline-flex items-center gap-2 font-extrabold text-[#143b27]">
                  <RefreshCw className="animate-spin text-[#1d5e37]" size={13} />
                  {scanProgress.phase === "Browser"
                    ? `Step ${scanProgress.mode === "deep" ? "3/3" : "2/2"} · Verifying catalogue images in this browser`
                    : scanProgress.phase === "Icons"
                      ? "Step 2/3 · Scanning for known placeholder icons"
                    : scanProgress.phase === "Saving"
                      ? "Saving checkup results…"
                      : `Step 1/${scanProgress.mode === "deep" ? "3" : "2"} · Checking image URL and payload`}
                </span>
                <span className="font-bold tabular-nums text-[#28593a]">
                  {scanProgress.done} / {scanProgress.total || "…"}{" "}
                  {scanProgress.total > 0
                    ? `(${Math.min(100, Math.round((scanProgress.done / scanProgress.total) * 100))}%)`
                    : ""}
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-[#d7e8d4]">
                <div
                  className="h-full rounded-full bg-[#1d5e37] transition-all duration-500"
                  style={{
                    width:
                      scanProgress.total > 0
                        ? `${Math.max(4, Math.min(100, Math.round((scanProgress.done / scanProgress.total) * 100)))}%`
                        : "8%",
                  }}
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold text-[#3c5c43]">
                <span>
                  Found so far: <strong>{scanProgress.brokenCount ?? 0}</strong> broken ·{" "}
                  <strong>{scanProgress.placeholderCount ?? 0}</strong> placeholders
                </span>
                <span>You can keep browsing &amp; filtering while this runs.</span>
              </div>
            </div>
          )}

          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-[12px] text-red-800">
              {error}
            </div>
          )}

          <div className="max-h-[72vh] overflow-y-auto pr-1">
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            {items.map((item) => {
              const isBroken = Boolean(item.imageBroken || brokenIds[item.id]);
              const noImage = !item.imageUrl || isBroken;
              return (
                <div
                  key={item.id}
                  className={`flex flex-col overflow-hidden rounded-2xl border bg-white transition hover:shadow-sm ${
                    noImage ? "border-red-300" : item.imagePlaceholder ? "border-amber-300" : "border-[#e3eae0]"
                  }`}
                >
                  <div className="relative aspect-square w-full shrink-0 overflow-hidden bg-[#f6f8f5]">
                    {noImage ? (
                      <div className="flex h-full w-full flex-col items-center justify-center gap-1 text-center text-[10.5px] font-bold text-red-600">
                        <ImageOff size={22} />
                        <div className="flex items-center gap-1.5">
                          <span>{isBroken ? "Broken URL" : "No photo"}</span>
                          {isBroken && (
                            <button
                              aria-controls={`product-doctor-links-${item.id}`}
                              aria-expanded={linkPopover?.id === item.id}
                              aria-haspopup="dialog"
                              aria-label={`Show image and product links for ${item.name}`}
                              className={`inline-flex h-5 w-5 items-center justify-center rounded-full border bg-white transition ${
                                linkPopover?.id === item.id
                                  ? "border-red-300 text-red-700"
                                  : "border-red-200 text-red-600 hover:bg-red-50"
                              }`}
                              onClick={(event) => toggleLinkPopover(event, item)}
                              title="Show image and product links"
                              type="button"
                            >
                              <Info size={12} />
                            </button>
                          )}
                        </div>
                        {failedImageReports[item.id] && (
                          <button
                            className="mt-1 rounded-full border border-red-200 bg-white px-2 py-1 text-[9px] font-bold text-red-700 hover:bg-red-50"
                            onClick={() => reportBrokenImage(item)}
                            type="button"
                          >
                            Retry save
                          </button>
                        )}
                      </div>
                    ) : (
                      <img
                        alt={item.name}
                        className="absolute inset-0 h-full w-full object-contain p-4 mix-blend-multiply"
                        loading="lazy"
                        src={item.imageUrl}
                        onError={() => reportBrokenImage(item)}
                      />
                    )}
                    <span className="absolute left-2.5 top-2.5 rounded-md bg-white/90 px-1.5 py-0.5 text-[9.5px] font-extrabold uppercase tracking-wide text-[#143b27]">
                      {item.brand}
                    </span>
                    {item.oemDiscontinued ? (
                      <span className="absolute right-2.5 top-2.5 rounded-md bg-red-700 px-1.5 py-0.5 text-[9.5px] font-bold uppercase text-white">
                        Discontinued
                      </span>
                    ) : item.imagePlaceholder && !noImage ? (
                      <span className="absolute right-2.5 top-2.5 rounded-md bg-amber-600 px-1.5 py-0.5 text-[9.5px] font-bold uppercase text-white">
                        Placeholder
                      </span>
                    ) : null}
                  </div>
                  <div className="flex flex-1 flex-col justify-between gap-2 p-3 text-[11.5px]">
                    <div>
                      <p className="line-clamp-2 font-bold leading-snug text-[#143b27]">
                        {item.name}
                      </p>
                      <p className="mt-1 text-[10.5px] text-[#5c6d60]">
                        {item.size || item.category}
                        {item.warrantyYears != null ? ` · ${item.warrantyYears}y` : ""}
                      </p>
                    </div>
                    <div className="flex items-center justify-between gap-1.5 border-t border-[#f0f4ee] pt-2">
                      <span
                        className={`text-[11.5px] font-extrabold tabular-nums ${
                          item.contactOnly ? "text-[#6d7a70]" : "text-[#1d5e37]"
                        }`}
                      >
                        {fmtRupees(item.pricePaise)}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          className="inline-flex items-center gap-1 rounded-lg bg-[#eff5ed] px-2 py-1 text-[10.5px] font-bold text-[#143b27] hover:bg-[#dcebd9]"
                          onClick={() => openEdit(item)}
                          title="Edit photo or price"
                          type="button"
                        >
                          <Pencil size={10} />
                          Edit
                        </button>
                        {item.sourceUrl && (
                          <a
                            className="rounded-lg p-1 text-[#5c6d60] hover:bg-[#eff5ed] hover:text-[#143b27]"
                            href={item.sourceUrl}
                            rel="noreferrer"
                            target="_blank"
                            title="Open OEM source"
                          >
                            <ExternalLink size={12} />
                          </a>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div ref={sentinelRef} className="flex items-center justify-center py-4">
            {loading ? (
              <span className="inline-flex items-center gap-2 text-[12px] font-semibold text-[#4e6353]">
                <RefreshCw className="animate-spin" size={14} />
                Loading more synced tyres…
              </span>
            ) : items.length < total ? (
              <button
                className="rounded-full border border-[#d6e4d5] bg-white px-4 py-1.5 text-[12px] font-bold text-[#143b27] hover:bg-[#eff5ed]"
                onClick={() => loadPage({ reset: false })}
                type="button"
              >
                Load more ({total - items.length} remaining)
              </button>
            ) : items.length > 0 ? (
              <span className="text-[11.5px] font-semibold text-[#5c6d60]">
                End of list — all {total} synced tyres reviewed.
              </span>
            ) : (
              <span className="text-[11.5px] text-[#6d7a70]">No tyres match this filter.</span>
            )}
          </div>
          </div>
        </div>
      )}

      {editing && editForm && (
        <div aria-modal="true" className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-[2px]" role="dialog">
          <form
            className="flex h-full w-full max-w-[760px] flex-col overflow-hidden bg-white shadow-2xl"
            onSubmit={saveEdit}
          >
            <div className="flex items-center justify-between gap-3 border-b border-[#e3eae0] bg-[#f7faf5] px-6 py-4">
              <div>
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#39754d]">
                  Update OEM catalogue item
                </span>
                <h3 className="text-[20px] font-extrabold tracking-[-.05em] text-[#142b1c]">
                  Edit product
                </h3>
                <p className="text-[11px] text-[#5c6d60]">{editForm.brand} · SKU: <code>{editing.sku}</code></p>
              </div>
              <button
                className="rounded-full border border-[#c6d8c6] bg-white px-3.5 py-1.5 text-[11px] font-bold text-[#254b33] hover:bg-[#eff5ee]"
                onClick={() => { setEditing(null); setEditForm(null); }}
                type="button"
              >
                Close
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
              {/* Identity */}
              <div className="space-y-3">
                <h4 className="text-[11px] font-extrabold uppercase tracking-wider text-[#3d7650]">Identity & Listing</h4>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label className="block text-[11.5px] font-bold text-[#2b4433] sm:col-span-2">
                    Product Name
                    <input className={inputClass} required type="text" value={editForm.name} onChange={(e) => setField("name", e.target.value)} />
                  </label>
                  <label className="block text-[11.5px] font-bold text-[#2b4433]">
                    Brand
                    <select className={inputClass} value={editForm.brand} onChange={(e) => setField("brand", e.target.value)}>
                      {brands.map((b) => <option key={b} value={b}>{b}</option>)}
                    </select>
                  </label>
                  <label className="block text-[11.5px] font-bold text-[#2b4433]">
                    Category
                    <select className={inputClass} value={editForm.category} onChange={(e) => setField("category", e.target.value)}>
                      <option value="Car / SUV">Car / SUV</option>
                      <option value="Bike / scooter">Bike / scooter</option>
                      <option value="Commercial">Commercial</option>
                    </select>
                  </label>
                  <label className="block text-[11.5px] font-bold text-[#2b4433]">
                    OEM Part / SKU Code
                    <input className={inputClass} type="text" value={editForm.oemSku} onChange={(e) => setField("oemSku", e.target.value)} />
                  </label>
                  <label className="block text-[11.5px] font-bold text-[#2b4433]">
                    OEM Source URL
                    <input className={inputClass} placeholder="https://..." type="url" value={editForm.sourceUrl} onChange={(e) => setField("sourceUrl", e.target.value)} />
                  </label>
                  <label className="block text-[11.5px] font-bold text-[#2b4433] sm:col-span-2">
                    Description
                    <textarea className={`${inputClass} min-h-[72px]`} value={editForm.description} onChange={(e) => setField("description", e.target.value)} />
                  </label>
                </div>
              </div>

              {/* Pricing & Stock */}
              <div className="space-y-3 border-t border-[#edf2eb] pt-4">
                <h4 className="text-[11px] font-extrabold uppercase tracking-wider text-[#3d7650]">Pricing, Stock & Warranty</h4>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <label className="block text-[11.5px] font-bold text-[#2b4433]">
                    Selling Price (₹)
                    <input className={inputClass} min="0" placeholder="e.g. 4250" step="1" type="number" value={editForm.priceRupees} onChange={(e) => setField("priceRupees", e.target.value)} />
                  </label>
                  <label className="block text-[11.5px] font-bold text-[#2b4433]">
                    MRP (₹)
                    <input className={inputClass} min="0" placeholder="e.g. 4600" step="1" type="number" value={editForm.mrpRupees} onChange={(e) => setField("mrpRupees", e.target.value)} />
                  </label>
                  <label className="block text-[11.5px] font-bold text-[#2b4433]">
                    Stock Qty
                    <input className={inputClass} min="0" type="number" value={editForm.stockQty} onChange={(e) => setField("stockQty", e.target.value)} />
                  </label>
                  <label className="block text-[11.5px] font-bold text-[#2b4433]">
                    Warranty (yrs)
                    <input className={inputClass} max="20" min="0" type="number" value={editForm.warrantyYears} onChange={(e) => setField("warrantyYears", e.target.value)} />
                  </label>
                </div>
                <div className="flex flex-wrap gap-4 text-[11.5px] font-bold text-[#2b4433]">
                  <label className="flex items-center gap-1.5">
                    <input checked={editForm.priceLocked} className="h-4 w-4 accent-[#193f2b]" onChange={(e) => setField("priceLocked", e.target.checked)} type="checkbox" />
                    Lock price (skip OEM overwrite)
                  </label>
                  <label className="flex items-center gap-1.5">
                    <input checked={editForm.contactOnly} className="h-4 w-4 accent-[#193f2b]" onChange={(e) => setField("contactOnly", e.target.checked)} type="checkbox" />
                    Contact-only
                  </label>
                  <label className="flex items-center gap-1.5">
                    <input checked={editForm.active} className="h-4 w-4 accent-[#193f2b]" onChange={(e) => setField("active", e.target.checked)} type="checkbox" />
                    Active (visible on site)
                  </label>
                  <label className="flex items-center gap-1.5">
                    <input checked={editForm.featured} className="h-4 w-4 accent-[#193f2b]" onChange={(e) => setField("featured", e.target.checked)} type="checkbox" />
                    Featured
                  </label>
                  <label className="flex items-center gap-1.5 text-red-700">
                    <input checked={Boolean(editForm.oemDiscontinued)} className="h-4 w-4 accent-red-700" onChange={(e) => setField("oemDiscontinued", e.target.checked)} type="checkbox" />
                    Discontinued by OEM
                  </label>
                </div>
              </div>

              {/* Tyre Specifications */}
              <div className="space-y-3 border-t border-[#edf2eb] pt-4">
                <h4 className="text-[11px] font-extrabold uppercase tracking-wider text-[#3d7650]">Tyre Specifications</h4>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <label className="block text-[11.5px] font-bold text-[#2b4433] sm:col-span-2">
                    Display Size
                    <input className={inputClass} placeholder="e.g. 205/55R16" type="text" value={editForm.tyre.size} onChange={(e) => setTyreField("size", e.target.value)} />
                  </label>
                  <label className="block text-[11.5px] font-bold text-[#2b4433] sm:col-span-2">
                    Type
                    <select className={inputClass} value={editForm.tyre.type} onChange={(e) => setTyreField("type", e.target.value)}>
                      <option value="Tubeless">Tubeless</option>
                      <option value="Tube-Type">Tube-Type</option>
                      <option value="Tubeless radial">Tubeless radial</option>
                    </select>
                  </label>
                  <label className="block text-[11.5px] font-bold text-[#2b4433]">
                    Width (mm)
                    <input className={inputClass} max="450" min="60" type="number" value={editForm.tyre.width} onChange={(e) => setTyreField("width", e.target.value)} />
                  </label>
                  <label className="block text-[11.5px] font-bold text-[#2b4433]">
                    Aspect Ratio
                    <input className={inputClass} max="100" min="20" type="number" value={editForm.tyre.aspectRatio} onChange={(e) => setTyreField("aspectRatio", e.target.value)} />
                  </label>
                  <label className="block text-[11.5px] font-bold text-[#2b4433]">
                    Rim (inch)
                    <input className={inputClass} max="30" min="8" type="number" value={editForm.tyre.rimDiameter} onChange={(e) => setTyreField("rimDiameter", e.target.value)} />
                  </label>
                  <label className="block text-[11.5px] font-bold text-[#2b4433]">
                    Load / Speed
                    <div className="flex gap-1">
                      <input className={inputClass} placeholder="91" type="text" value={editForm.tyre.loadIndex} onChange={(e) => setTyreField("loadIndex", e.target.value)} />
                      <input className={inputClass} placeholder="V" type="text" value={editForm.tyre.speedRating} onChange={(e) => setTyreField("speedRating", e.target.value)} />
                    </div>
                  </label>
                </div>
              </div>

              {/* Images (up to 8) */}
              <div className="space-y-3 border-t border-[#edf2eb] pt-4">
                <h4 className="text-[11px] font-extrabold uppercase tracking-wider text-[#3d7650]">
                  Images ({editForm.images.length} / 8)
                </h4>
                {editForm.images.length > 0 && (
                  <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                    {editForm.images.map((im, idx) => (
                      <div key={`${im.url}-${idx}`} className="rounded-lg border border-[#d7e3d6] bg-[#f7faf6] p-1.5 space-y-1">
                        <div className="flex h-20 items-center justify-center">
                          <img alt={im.alt || editForm.name} className="max-h-full max-w-full object-contain" src={im.url} />
                        </div>
                        <div className="flex items-center justify-between text-[9.5px] font-bold">
                          {idx === 0 ? (
                            <button
                              className="text-amber-700 underline"
                              onClick={() => banAsPlaceholder(im.url)}
                              title="Mark this image as a placeholder for all synced products using it"
                              type="button"
                            >
                              Mark as placeholder
                            </button>
                          ) : (
                            <button className="text-[#1d5e37] underline" onClick={() => moveImageFirst(idx)} type="button">
                              Set main
                            </button>
                          )}
                          <button className="text-red-700 underline" onClick={() => removeImage(idx)} type="button">
                            Remove
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
                <div className="flex flex-wrap gap-2">
                  <input
                    className={`${inputClass} flex-1 min-w-[200px]`}
                    placeholder="Paste image URL (https://...)"
                    type="text"
                    value={newImgUrl}
                    onChange={(e) => setNewImgUrl(e.target.value)}
                  />
                  <button
                    className="rounded-xl border border-[#d7e3d6] bg-white px-3 text-[11.5px] font-bold text-[#143b27] hover:bg-[#eff5ed]"
                    onClick={addImageByUrl}
                    type="button"
                  >
                    Add URL
                  </button>
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#d6e4d5] bg-[#f7faf6] px-3 text-[11.5px] font-bold text-[#143b27] hover:bg-[#eaf3e8]">
                    <Upload size={12} />
                    {uploadingImg ? "Uploading…" : "Upload"}
                    <input accept="image/*" className="sr-only" disabled={uploadingImg} multiple type="file" onChange={uploadEditImage} />
                  </label>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 border-t border-[#e3eae0] bg-[#f7faf5] px-6 py-4">
              <button
                className="rounded-full border border-red-200 bg-white px-3.5 py-1.5 text-[11.5px] font-bold text-red-700 hover:bg-red-50 disabled:opacity-50"
                disabled={savingEdit}
                onClick={deleteEditingProduct}
                type="button"
              >
                Delete permanently
              </button>
              <div className="flex items-center gap-2">
              <button
                className="rounded-full border border-[#d7e3d6] bg-white px-4 py-1.5 text-[12px] font-bold text-[#2b4433] hover:bg-[#eff5ed]"
                onClick={() => { setEditing(null); setEditForm(null); }}
                type="button"
              >
                Cancel
              </button>
              <button
                className="rounded-full bg-[#193f2b] px-5 py-1.5 text-[12px] font-bold text-white hover:bg-[#24593d] disabled:opacity-50"
                disabled={savingEdit}
                type="submit"
              >
                {savingEdit ? "Saving…" : "Save changes"}
              </button>
              </div>
            </div>
          </form>
        </div>
      )}
      {linkPopover && typeof document !== "undefined" && (() => {
        const item = items.find((entry) => entry.id === linkPopover.id);
        if (!item) return null;
        return createPortal(
          <div
            aria-label={`Image and page links for ${item.name}`}
            className="fixed z-[70] max-h-[calc(100vh-24px)] overflow-y-auto rounded-xl border border-[#dfe7dc] bg-white p-3 shadow-[0_12px_36px_rgba(20,59,39,0.2)]"
            id={`product-doctor-links-${item.id}`}
            ref={linkPopoverRef}
            role="dialog"
            style={{ left: linkPopover.left, top: linkPopover.top, width: linkPopover.width }}
          >
            <div className="mb-2 flex items-center justify-between gap-3 border-b border-[#edf2eb] pb-2">
              <span className="text-[10px] font-extrabold uppercase tracking-wide text-[#143b27]">
                Image &amp; page links
              </span>
              <button
                aria-label="Close image and page links"
                className="rounded-md p-1 text-[#64796a] hover:bg-[#f2f6f0] hover:text-[#143b27]"
                onClick={() => {
                  setLinkPopover(null);
                  linkAnchorRef.current = null;
                }}
                type="button"
              >
                <X size={13} />
              </button>
            </div>
            <div className="space-y-2.5 text-[10px]">
              {(item.productSourceUrl || item.sourceUrl) && (
                <a
                  className="flex w-fit items-center gap-1 font-bold text-[#5c6d60] hover:underline"
                  href={item.productSourceUrl || item.sourceUrl}
                  rel="noreferrer"
                  target="_blank"
                  title={item.productSourceUrl || item.sourceUrl}
                >
                  {item.productSourceUrl
                    ? "Bridgestone TyreShop product page"
                    : "Official OEM product page"}{" "}
                  <ExternalLink size={10} />
                </a>
              )}
            </div>
          </div>,
          document.body
        );
      })()}
    </div>
  );
}
