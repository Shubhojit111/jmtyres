"use client";
import { useEffect, useState } from "react";
import { Save } from "lucide-react";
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

  useEffect(() => {
    api("/api/admin/content/business")
      .then((data) => setForm(data.business || {}))
      .catch((e) => setError(e.message));
  }, []);

  async function save(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const payload = { ...form, reviewCount: Number(form.reviewCount) || 0 };
      const data = await api("/api/admin/content/business", "PUT", payload);
      setForm(data.business);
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
