"use client";
import { useEffect, useState } from "react";
import { ImageUp, RotateCcw, Save } from "lucide-react";
import Assets from "@/assets/Assets";
import { api, buttonClass, inputClass } from "./api";
import { notify } from "@/lib/toast";

const fields = [
  ["name", "Business name", "text"],
  ["callPhone", "Call number (shown in call buttons)", "tel"],
  ["whatsappNumber", "WhatsApp number (digits only)", "tel"],
  ["area", "Area / locality label", "text"],
  ["address", "Full address", "text"],
  ["mapHref", "Google Maps link", "url"],
  ["rating", "Google rating (e.g. 5.0)", "text"],
  ["reviewCount", "Number of Google reviews", "number"],
  ["verifiedAt", "Reviews last verified on", "text"],
];

export default function AdminBusiness() {
  const [form, setForm] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [logoBusy, setLogoBusy] = useState(false);
  const [logoError, setLogoError] = useState("");

  useEffect(() => {
    api("/api/admin/content/business")
      .then((data) => setForm(data.business || {}))
      .catch((e) => setError(e.message));
  }, []);

  async function uploadLogo(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setLogoError("");
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setLogoError("Upload a JPEG, PNG or WebP logo image.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setLogoError("Logo image must be smaller than 5 MB.");
      return;
    }
    setLogoBusy(true);
    try {
      const body = new FormData();
      body.append("file", file);
      const response = await fetch("/api/admin/products/images", {
        method: "POST",
        body,
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw Error(data.error || "Logo upload failed.");
      setForm((prev) => ({ ...prev, invoiceLogo: data.url }));
      notify.success("Logo uploaded. Save business details to apply it.");
    } catch (e) {
      setLogoError(e.message);
    } finally {
      setLogoBusy(false);
    }
  }

  async function save(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const payload = {
        ...form,
        invoiceLogo: (form.invoiceLogo || "").trim(),
        reviewCount: Number(form.reviewCount) || 0,
      };
      const data = await api("/api/admin/content/business", "PUT", payload);
      setForm(data.business);
      window.dispatchEvent(new Event("jm-business-changed"));
      notify.success("Business details saved. They are live on the website.");
    } catch (e) {
      setError(e.message);
      notify.error(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <div className="admin-pin">
        <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#3b7650]">
          Shop details
        </span>
        <h1 className="mt-1 text-[30px] font-extrabold tracking-[-.07em] sm:text-[34px]">
          Business details
        </h1>
        <p className="mt-1.5 max-w-[620px] text-[12px] leading-relaxed text-[#607866]">
          These values are used across the website — call buttons, WhatsApp links,
          the address panel, map link and review ratings. Defaults come from the
          server environment; anything you save here overrides them.
        </p>
      </div>

      {error && (
        <p
          className="mt-4 rounded-xl bg-red-50 p-3 text-[12px] text-red-800"
          role="alert"
        >
          {error}
        </p>
      )}

      {!form ? (
        <p className="mt-5 text-[12px]">Loading business details…</p>
      ) : (
        <form
          className="mt-5 grid gap-4 rounded-[18px] border border-[#dfebdf] bg-white p-5 sm:grid-cols-2 sm:p-7"
          onSubmit={save}
        >
          {fields.map(([key, labelText, type]) => (
            <label
              className={`text-[12px] font-bold text-[#264631] ${
                key === "address" || key === "mapHref" ? "sm:col-span-2" : ""
              }`}
              key={key}
            >
              {labelText}
              <input
                className={inputClass}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, [key]: e.target.value }))
                }
                required={key !== "verifiedAt"}
                type={type}
                value={form[key] ?? ""}
              />
            </label>
          ))}
          <div className="rounded-xl border border-[#dfebdf] bg-[#f9fbf8] p-4 sm:col-span-2">
            <p className="text-[12px] font-extrabold text-[#143b27]">
              Invoice logo (top-left of every invoice)
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-4">
              <span className="grid h-[68px] w-[68px] shrink-0 place-items-center overflow-hidden rounded-2xl border border-[#dbe7da] bg-white p-1.5">
                <img
                  alt="Invoice logo preview"
                  className="h-full w-full object-contain"
                  src={form.invoiceLogo || Assets.ShopMark}
                />
              </span>
              <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
                <label
                  className={`inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-full border border-[#d6e4d5] bg-white px-4 text-[12px] font-extrabold text-[#234b33] hover:bg-[#eff5ed] ${
                    logoBusy ? "pointer-events-none opacity-50" : ""
                  }`}
                >
                  <ImageUp aria-hidden="true" size={14} />
                  {logoBusy ? "Uploading…" : "Upload logo"}
                  <input
                    accept="image/png,image/jpeg,image/webp"
                    className="sr-only"
                    disabled={logoBusy}
                    onChange={uploadLogo}
                    type="file"
                  />
                </label>
                <button
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-[#d6e4d5] bg-white px-4 text-[12px] font-extrabold text-[#234b33] hover:bg-[#eff5ed] disabled:opacity-45"
                  disabled={!form.invoiceLogo}
                  onClick={() => setForm((prev) => ({ ...prev, invoiceLogo: "" }))}
                  type="button"
                >
                  <RotateCcw aria-hidden="true" size={13} />
                  Use default J.M. logo
                </button>
              </div>
            </div>
            <label className="mt-3 block max-w-[560px] text-[12px] font-bold text-[#264631]">
              Logo image URL (optional)
              <input
                className={inputClass}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, invoiceLogo: e.target.value }))
                }
                placeholder="Leave blank for the default J.M. Tyres mark"
                value={form.invoiceLogo || ""}
              />
            </label>
            {logoError && (
              <p
                className="mt-2 rounded-lg bg-red-50 px-3 py-2 text-[11.5px] font-semibold text-red-800"
                role="alert"
              >
                {logoError}
              </p>
            )}
            <p className="mt-2 text-[11px] leading-relaxed text-[#607866]">
              Shown top-left on every invoice. You can also change or upload it
              directly while editing an invoice. Click “Save business details”
              to apply changes made here.
            </p>
          </div>
          <div className="sm:col-span-2 pt-2">
            <button className={buttonClass} disabled={busy} type="submit">
              <Save aria-hidden="true" size={15} />
              {busy ? "Saving…" : "Save business details"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
