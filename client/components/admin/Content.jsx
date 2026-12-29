"use client";
import { useEffect, useState } from "react";
import {
  Eye,
  EyeOff,
  MessageSquareQuote,
  Pencil,
  PencilRuler,
  Plus,
  Star,
  Trash2,
  X,
} from "lucide-react";
import { api, buttonClass, inputClass } from "./api";
import { reviews as defaultReviews } from "@/lib/data/reviews";
import { notify } from "@/lib/toast";

const emptyTestimonial = () => ({
  id: "",
  author: "",
  initials: "",
  context: "Google review",
  quote: "",
  rating: 5,
  visible: true,
});

const makeInitials = (name = "") =>
  name
    .trim()
    .split(/\s+/)
    .map((w) => w[0])
    .slice(0, 2)
    .join("")
    .toUpperCase() || "JM";

export default function AdminContent() {
  const [tab, setTab] = useState("content");
  const [form, setForm] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  const [tDrawer, setTDrawer] = useState(false);
  const [tEditId, setTEditId] = useState(null);
  const [tForm, setTForm] = useState(emptyTestimonial());

  useEffect(() => {
    api("/api/admin/content/home")
      .then((d) => {
        const c = d.content || {};
        const list =
          Array.isArray(c.testimonials) && c.testimonials.length
            ? c.testimonials
            : defaultReviews.map((r) => ({ ...r, rating: 5, visible: true }));
        setForm({ ...c, testimonials: list });
      })
      .catch((e) => setError(e.message));
  }, []);

  async function persistContent(nextForm, successMsg) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const payload = {
        heroIntroLine1: nextForm.heroIntroLine1,
        heroIntroLine2: nextForm.heroIntroLine2,
        heroLocation: nextForm.heroLocation,
        heroLine1: nextForm.heroLine1,
        heroLine2: nextForm.heroLine2,
        heroDescription: nextForm.heroDescription,
        heroImage: nextForm.heroImage,
        catalogueHeading: nextForm.catalogueHeading,
        catalogueDescription: nextForm.catalogueDescription,
        testimonialIds: (nextForm.testimonials || [])
          .filter((t) => t.visible !== false)
          .map((t) => t.id),
        testimonials: nextForm.testimonials || [],
      };
      const d = await api("/api/admin/content/home", "PUT", payload);
      setForm(d.content);
      setNotice(successMsg);
      notify.success(successMsg);
      return true;
    } catch (e) {
      setError(e.message);
      notify.error(e.message);
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function saveHomepage(e) {
    e.preventDefault();
    await persistContent(
      form,
      "Website content saved and published to the homepage.",
    );
  }

  function openNewTestimonial() {
    setTEditId(null);
    setTForm(emptyTestimonial());
    setTDrawer(true);
    setError("");
  }

  function openEditTestimonial(item) {
    setTEditId(item.id);
    setTForm({
      id: item.id,
      author: item.author,
      initials: item.initials,
      context: item.context || "Google review",
      quote: item.quote,
      rating: item.rating || 5,
      visible: item.visible !== false,
    });
    setTDrawer(true);
    setError("");
  }

  async function saveTestimonial(e) {
    e.preventDefault();
    const list = form?.testimonials || [];
    const author = tForm.author.trim();
    const initials = (tForm.initials.trim() || makeInitials(author)).slice(
      0,
      4,
    );
    const id =
      tEditId ||
      `${author
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "")
        .slice(0, 24)}-${Date.now().toString(36)}`;
    const nextItem = {
      id,
      author,
      initials,
      context: tForm.context.trim() || "Google review",
      quote: tForm.quote.trim(),
      rating: Number(tForm.rating) || 5,
      visible: Boolean(tForm.visible),
    };
    const nextList = tEditId
      ? list.map((item) => (item.id === tEditId ? nextItem : item))
      : [...list, nextItem];

    const ok = await persistContent(
      { ...form, testimonials: nextList },
      tEditId ? "Testimonial updated." : "Testimonial added.",
    );
    if (ok) {
      setTDrawer(false);
      setTEditId(null);
      setTForm(emptyTestimonial());
    }
  }

  async function toggleVisibility(item) {
    const list = form?.testimonials || [];
    const nextList = list.map((t) =>
      t.id === item.id ? { ...t, visible: t.visible === false } : t,
    );
    await persistContent(
      { ...form, testimonials: nextList },
      `Testimonial ${item.visible === false ? "shown" : "hidden"} on website.`,
    );
  }

  async function deleteTestimonial(item) {
    if (!window.confirm(`Delete testimonial from ${item.author}?`)) return;
    const list = form?.testimonials || [];
    const nextList = list.filter((t) => t.id !== item.id);
    await persistContent(
      { ...form, testimonials: nextList },
      "Testimonial deleted.",
    );
  }

  const fields = [
    ["heroIntroLine1", "Small hero line 1"],
    ["heroIntroLine2", "Small hero line 2"],
    ["heroLocation", "Location eyebrow"],
    ["heroLine1", "Main headline line 1"],
    ["heroLine2", "Main headline line 2"],
    ["heroDescription", "Hero description"],
    ["heroImage", "Hero image (asset name or uploaded URL)"],
    ["catalogueHeading", "Featured catalogue heading"],
    ["catalogueDescription", "Featured catalogue description"],
  ];

  const testimonials = form?.testimonials || [];

  return (
    <div>
      <div className="admin-pin">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#3b7650]">
              Website management
            </span>
            <h1 className="mt-1 text-[30px] font-extrabold tracking-[-.07em] sm:text-[34px]">
              Website content
            </h1>
            <p className="mt-1.5 text-[12px] leading-relaxed text-[#607866]">
              Manage homepage hero copy, catalogue section headings, and customer
              testimonials.
            </p>
          </div>

          <div className="inline-flex rounded-full border border-[#d6e4d5] bg-white p-1">
            <button
              className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-[12px] font-extrabold transition-colors ${
                tab === "content"
                  ? "bg-[#163d28] text-white"
                  : "text-[#496250] hover:bg-[#f0f5ef]"
              }`}
              onClick={() => setTab("content")}
              type="button"
            >
              <PencilRuler aria-hidden="true" size={14} />
              Homepage Content
            </button>
            <button
              className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-[12px] font-extrabold transition-colors ${
                tab === "testimonials"
                  ? "bg-[#163d28] text-white"
                  : "text-[#496250] hover:bg-[#f0f5ef]"
              }`}
              onClick={() => setTab("testimonials")}
              type="button"
            >
              <MessageSquareQuote aria-hidden="true" size={14} />
              Testimonials ({testimonials.length})
            </button>
          </div>
        </div>
      </div>

      {error && (
        <p
          className="mt-4 rounded-xl bg-red-50 p-3 text-[12px] text-red-800"
          role="alert"
        >
          {error}
        </p>
      )}
      {notice && (
        <p
          className="mt-4 rounded-xl bg-[#e6f3e4] p-3 text-[12px] text-[#2c6540]"
          role="status"
        >
          {notice}
        </p>
      )}

      {!form ? (
        <p className="mt-5 text-[12px]">Loading content…</p>
      ) : tab === "content" ? (
        <form
          className="mt-5 grid gap-4 rounded-[18px] border border-[#dfebdf] bg-white p-5 sm:grid-cols-2 sm:p-7"
          onSubmit={saveHomepage}
        >
          {fields.map(([key, label]) => (
            <label
              className={`text-[12px] font-bold text-[#264631] ${
                ["heroDescription", "catalogueDescription"].includes(key)
                  ? "sm:col-span-2"
                  : ""
              }`}
              key={key}
            >
              {label}
              {["heroDescription", "catalogueDescription"].includes(key) ? (
                <textarea
                  className={`${inputClass} min-h-20 py-3`}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, [key]: e.target.value }))
                  }
                  required
                  value={form[key] || ""}
                />
              ) : (
                <input
                  className={inputClass}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, [key]: e.target.value }))
                  }
                  required
                  value={form[key] || ""}
                />
              )}
            </label>
          ))}
          <div className="sm:col-span-2 pt-2">
            <button className={buttonClass} disabled={busy} type="submit">
              {busy ? "Saving…" : "Save homepage content"}
            </button>
          </div>
        </form>
      ) : (
        <div className="mt-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#dfebdf] bg-white px-5 py-4">
            <div>
              <h2 className="text-[16px] font-extrabold text-[#162d1e]">
                Customer testimonials
              </h2>
              <p className="text-[11.5px] text-[#5e7563]">
                Add, edit, hide, or remove reviews shown on the homepage and
                About page.
              </p>
            </div>
            <button
              className={buttonClass}
              onClick={openNewTestimonial}
              type="button"
            >
              <Plus aria-hidden="true" size={15} />
              Add testimonial
            </button>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {testimonials.map((item) => {
              const visible = item.visible !== false;
              return (
                <article
                  className={`flex flex-col justify-between rounded-[18px] border bg-white p-5 transition-all ${
                    visible
                      ? "border-[#dce8db]"
                      : "border-[#e6ebe6] opacity-75"
                  }`}
                  key={item.id}
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#e3efe2] text-[12px] font-extrabold text-[#184029]">
                          {item.initials || makeInitials(item.author)}
                        </span>
                        <div>
                          <strong className="block text-[14px] font-extrabold text-[#162d1e]">
                            {item.author}
                          </strong>
                          <small className="block text-[11px] text-[#617767]">
                            {item.context}
                          </small>
                        </div>
                      </div>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-extrabold ${
                          visible
                            ? "bg-[#e6f3e5] text-[#1f5d38]"
                            : "bg-[#f0f2f0] text-[#5e6b60]"
                        }`}
                      >
                        {visible ? "Visible" : "Hidden"}
                      </span>
                    </div>

                    <div
                      aria-label={`${item.rating || 5} out of 5 stars`}
                      className="mt-3 flex items-center gap-0.5 text-[#d98a2b]"
                    >
                      {Array.from({ length: item.rating || 5 }).map((_, i) => (
                        <Star
                          aria-hidden="true"
                          className="fill-current"
                          key={i}
                          size={13}
                        />
                      ))}
                    </div>

                    <p className="mt-2.5 text-[12.5px] leading-relaxed text-[#395040]">
                      “{item.quote}”
                    </p>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[#edf3ec] pt-3">
                    <button
                      className="inline-flex items-center gap-1.5 rounded-full border border-[#cde0cd] bg-[#f8fbf7] px-3 py-1.5 text-[11px] font-bold text-[#225435] hover:bg-[#eaf3e8]"
                      disabled={busy}
                      onClick={() => toggleVisibility(item)}
                      type="button"
                    >
                      {visible ? (
                        <>
                          <EyeOff aria-hidden="true" size={13} /> Hide
                        </>
                      ) : (
                        <>
                          <Eye aria-hidden="true" size={13} /> Show
                        </>
                      )}
                    </button>
                    <button
                      className="inline-flex items-center gap-1.5 rounded-full border border-[#cde0cd] bg-white px-3 py-1.5 text-[11px] font-bold text-[#225435] hover:bg-[#f2f7f0]"
                      onClick={() => openEditTestimonial(item)}
                      type="button"
                    >
                      <Pencil aria-hidden="true" size={13} /> Edit
                    </button>
                    <button
                      className="ml-auto inline-flex items-center gap-1.5 rounded-full border border-[#ebd0cb] bg-white px-3 py-1.5 text-[11px] font-bold text-red-800 hover:bg-red-50"
                      disabled={busy}
                      onClick={() => deleteTestimonial(item)}
                      type="button"
                    >
                      <Trash2 aria-hidden="true" size={13} /> Delete
                    </button>
                  </div>
                </article>
              );
            })}
            {!testimonials.length && (
              <p className="rounded-xl bg-white p-6 text-[12px] text-[#5a725f] md:col-span-2">
                No testimonials yet. Click “Add testimonial” to create one.
              </p>
            )}
          </div>
        </div>
      )}

      {tDrawer && (
        <div
          aria-modal="true"
          className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-[2px]"
          role="dialog"
        >
          <form
            className="flex h-full w-full max-w-[480px] flex-col bg-white shadow-2xl"
            onSubmit={saveTestimonial}
          >
            <div className="flex items-center justify-between border-b border-[#e3eae0] bg-[#f7faf5] px-6 py-4">
              <div>
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#39754d]">
                  Testimonials
                </span>
                <h3 className="text-[19px] font-extrabold tracking-[-.04em]">
                  {tEditId ? "Edit testimonial" : "Add testimonial"}
                </h3>
              </div>
              <button
                aria-label="Close"
                className="flex h-8 w-8 items-center justify-center rounded-full border border-[#c6d8c6] bg-white text-[#254b33]"
                onClick={() => setTDrawer(false)}
                type="button"
              >
                <X aria-hidden="true" size={15} />
              </button>
            </div>
            <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
              <label className="block text-[12px] font-bold text-[#264631]">
                Customer name
                <input
                  className={inputClass}
                  maxLength={80}
                  onChange={(e) =>
                    setTForm((prev) => ({ ...prev, author: e.target.value }))
                  }
                  placeholder="e.g. Rajesh Sharma"
                  required
                  value={tForm.author}
                />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block text-[12px] font-bold text-[#264631]">
                  Initials (optional)
                  <input
                    className={inputClass}
                    maxLength={4}
                    onChange={(e) =>
                      setTForm((prev) => ({
                        ...prev,
                        initials: e.target.value.toUpperCase(),
                      }))
                    }
                    placeholder="Auto"
                    value={tForm.initials}
                  />
                </label>
                <label className="block text-[12px] font-bold text-[#264631]">
                  Rating (1–5)
                  <select
                    className={inputClass}
                    onChange={(e) =>
                      setTForm((prev) => ({
                        ...prev,
                        rating: Number(e.target.value),
                      }))
                    }
                    value={tForm.rating}
                  >
                    {[5, 4, 3, 2, 1].map((n) => (
                      <option key={n} value={n}>
                        {n} Stars
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <label className="block text-[12px] font-bold text-[#264631]">
                Source / context
                <input
                  className={inputClass}
                  maxLength={80}
                  onChange={(e) =>
                    setTForm((prev) => ({ ...prev, context: e.target.value }))
                  }
                  placeholder="Google review"
                  required
                  value={tForm.context}
                />
              </label>
              <label className="block text-[12px] font-bold text-[#264631]">
                Review quote
                <textarea
                  className={`${inputClass} min-h-28 py-3`}
                  maxLength={600}
                  onChange={(e) =>
                    setTForm((prev) => ({ ...prev, quote: e.target.value }))
                  }
                  placeholder="Write the customer review…"
                  required
                  value={tForm.quote}
                />
              </label>
              <label className="flex items-center gap-2.5 text-[12px] font-bold text-[#264631]">
                <input
                  checked={tForm.visible}
                  className="accent-[#163d28]"
                  onChange={(e) =>
                    setTForm((prev) => ({ ...prev, visible: e.target.checked }))
                  }
                  type="checkbox"
                />
                Show this testimonial on the public website
              </label>
            </div>
            <div className="flex items-center justify-end gap-2 border-t border-[#e3eae0] bg-[#f7faf5] px-6 py-4">
              <button
                className="min-h-[40px] rounded-full border border-[#c4d6c4] bg-white px-4 text-[12px] font-bold text-[#2b4c37]"
                onClick={() => setTDrawer(false)}
                type="button"
              >
                Cancel
              </button>
              <button className={buttonClass} disabled={busy} type="submit">
                {busy
                  ? "Saving…"
                  : tEditId
                    ? "Save changes"
                    : "Add testimonial"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
