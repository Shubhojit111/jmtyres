"use client";
import { useEffect, useMemo, useState } from "react";
import { CheckCircle2, Mail, RotateCcw, Save, Send } from "lucide-react";
import { api, buttonClass, inputClass } from "./api";

const PLACEHOLDERS = [
  "{{orderId}}",
  "{{invoiceNumber}}",
  "{{customerName}}",
  "{{items}}",
  "{{total}}",
  "{{paymentMethod}}",
  "{{paymentStatus}}",
  "{{address}}",
];

const SAMPLE_VARS = {
  orderId: "JM-ORD-261226-A4F9",
  invoiceNumber: "INV-261226-A4F9",
  customerName: "Rahul Sharma",
  items: "MRF ZVTV 185/65 R15 × 2\nCEAT SecuraDrive 185/65 R15 × 2",
  total: "₹18,400",
  paymentMethod: "Online (UPI)",
  paymentStatus: "paid",
  address: "Mulund West, Mumbai 400080",
};

function renderPreview(text) {
  return String(text || "").replace(/\{\{(\w+)\}\}/g, (_, k) =>
    SAMPLE_VARS[k] !== undefined ? SAMPLE_VARS[k] : `{{${k}}}`,
  );
}

export default function AdminMailSettings() {
  const [form, setForm] = useState(null);
  const [defaults, setDefaults] = useState(null);
  const [smtpConfigured, setSmtpConfigured] = useState(false);
  const [testEmail, setTestEmail] = useState("");
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    api("/api/admin/mail-settings")
      .then((res) => {
        setForm(res.templates);
        setDefaults(res.defaults);
        setSmtpConfigured(Boolean(res.smtpConfigured));
      })
      .catch((e) => setError(e.message));
  }, []);

  const previewSubject = useMemo(
    () => renderPreview(form?.orderPlacedSubject),
    [form?.orderPlacedSubject],
  );
  const previewBody = useMemo(
    () =>
      [
        renderPreview(form?.orderPlacedGreeting),
        renderPreview(form?.orderPlacedBody),
        renderPreview(form?.orderPlacedFooter),
      ]
        .filter((p) => p.trim())
        .join("\n\n"),
    [form?.orderPlacedGreeting, form?.orderPlacedBody, form?.orderPlacedFooter],
  );

  async function save(e) {
    e.preventDefault();
    if (!form) return;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const res = await api("/api/admin/mail-settings", "PATCH", form);
      setForm(res.templates);
      setNotice("Mail templates saved. New orders will use this text.");
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function sendTest() {
    setTesting(true);
    setError("");
    setNotice("");
    try {
      const res = await api("/api/admin/mail-settings/test", "POST", {
        email: testEmail.trim() || undefined,
      });
      setNotice(
        res.status === "sent"
          ? `Test email sent to ${res.recipient}.`
          : `Test email logged for ${res.recipient} (SMTP is in demo log mode — configure SMTP_HOST, SMTP_USER, SMTP_PASS and SMTP_FROM to send real mail).`,
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setTesting(false);
    }
  }

  function resetDefaults() {
    if (!defaults) return;
    setForm({ ...defaults });
    setNotice("Loaded default email text. Click Save settings to apply.");
  }

  if (!form) {
    return (
      <p className="rounded-xl bg-white p-6 text-[12.5px] text-[#5c7261]">
        {error || "Loading mail settings…"}
      </p>
    );
  }

  return (
    <div className="space-y-5">
      <div className="admin-pin">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#3c7650]">
              Customer Communications
            </span>
            <h1 className="mt-1 text-[30px] font-extrabold tracking-[-.07em] sm:text-[34px]">
              Order Mail Settings
            </h1>
            <p className="mt-1.5 text-[12px] text-[#5e7563]">
              Configure the automatic email text sent to customers when they place
              an order or when an order status changes.
            </p>
          </div>
          <div
            className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-[11.5px] font-extrabold ${
              smtpConfigured
                ? "border-[#bfe0be] bg-[#eaf6ea] text-[#1c5b33]"
                : "border-amber-200 bg-amber-50 text-amber-800"
            }`}
          >
            <Mail aria-hidden="true" size={14} />
            {smtpConfigured ? "Live SMTP active" : "Demo log mode (no SMTP set)"}
          </div>
        </div>
      </div>

      {notice && (
        <p
          aria-live="polite"
          className="flex items-center gap-2 rounded-xl bg-[#e4f1e1] p-3.5 text-[12px] font-semibold text-[#2e5c3c]"
        >
          <CheckCircle2 size={15} />
          {notice}
        </p>
      )}
      {error && (
        <p
          className="rounded-xl bg-red-50 p-3.5 text-[12px] font-semibold text-red-800"
          role="alert"
        >
          {error}
        </p>
      )}

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.25fr)_minmax(320px,0.9fr)]">
        <form
          className="space-y-5 rounded-[18px] border border-[#deebde] bg-white p-6"
          onSubmit={save}
        >
          {/* Available Variables */}
          <div className="rounded-xl border border-[#e3ece2] bg-[#f7faf6] p-3.5">
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#3d684a]">
              Available placeholders
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {PLACEHOLDERS.map((tag) => (
                <code
                  className="rounded-md border border-[#d6e4d5] bg-white px-2 py-0.5 text-[11px] font-bold text-[#173d28]"
                  key={tag}
                >
                  {tag}
                </code>
              ))}
            </div>
          </div>

          {/* Order Confirmation Section */}
          <div className="space-y-3 border-b border-[#e8efe7] pb-5">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-[16px] font-extrabold text-[#143b27]">
                Order Confirmation Email
              </h2>
              <label className="inline-flex cursor-pointer items-center gap-2 text-[12px] font-bold text-[#2b4d36]">
                <input
                  checked={form.orderPlacedEnabled}
                  className="h-4 w-4 accent-[#173d28]"
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      orderPlacedEnabled: e.target.checked,
                    }))
                  }
                  type="checkbox"
                />
                Send on new order
              </label>
            </div>

            <label className="block text-[12px] font-bold text-[#24432e]">
              Email Subject
              <input
                className={inputClass}
                maxLength={180}
                onChange={(e) =>
                  setForm((f) => ({ ...f, orderPlacedSubject: e.target.value }))
                }
                required
                value={form.orderPlacedSubject}
              />
            </label>

            <label className="block text-[12px] font-bold text-[#24432e]">
              Greeting Line
              <input
                className={inputClass}
                maxLength={180}
                onChange={(e) =>
                  setForm((f) => ({ ...f, orderPlacedGreeting: e.target.value }))
                }
                value={form.orderPlacedGreeting}
              />
            </label>

            <label className="block text-[12px] font-bold text-[#24432e]">
              Main Message Body
              <textarea
                className="mt-1.5 min-h-[150px] w-full rounded-xl border border-[#d6e2d5] bg-white p-3 text-[12.5px] font-medium leading-relaxed text-[#173020] focus:border-[#39754d] focus:outline-none"
                maxLength={3000}
                onChange={(e) =>
                  setForm((f) => ({ ...f, orderPlacedBody: e.target.value }))
                }
                required
                value={form.orderPlacedBody}
              />
            </label>

            <label className="block text-[12px] font-bold text-[#24432e]">
              Footer Note
              <input
                className={inputClass}
                maxLength={500}
                onChange={(e) =>
                  setForm((f) => ({ ...f, orderPlacedFooter: e.target.value }))
                }
                value={form.orderPlacedFooter}
              />
            </label>
          </div>

          {/* Order Status Update Section */}
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-[16px] font-extrabold text-[#143b27]">
                Order Status Update Email
              </h2>
              <label className="inline-flex cursor-pointer items-center gap-2 text-[12px] font-bold text-[#2b4d36]">
                <input
                  checked={form.orderStatusEnabled}
                  className="h-4 w-4 accent-[#173d28]"
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      orderStatusEnabled: e.target.checked,
                    }))
                  }
                  type="checkbox"
                />
                Send on status change
              </label>
            </div>

            <label className="block text-[12px] font-bold text-[#24432e]">
              Status Subject
              <input
                className={inputClass}
                maxLength={180}
                onChange={(e) =>
                  setForm((f) => ({ ...f, orderStatusSubject: e.target.value }))
                }
                required
                value={form.orderStatusSubject}
              />
            </label>

            <label className="block text-[12px] font-bold text-[#24432e]">
              Status Body (supports {"{{status}}"} &amp; {"{{statusNote}}"})
              <textarea
                className="mt-1.5 min-h-[100px] w-full rounded-xl border border-[#d6e2d5] bg-white p-3 text-[12.5px] font-medium leading-relaxed text-[#173020] focus:border-[#39754d] focus:outline-none"
                maxLength={2000}
                onChange={(e) =>
                  setForm((f) => ({ ...f, orderStatusBody: e.target.value }))
                }
                required
                value={form.orderStatusBody}
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button className={buttonClass} disabled={saving} type="submit">
              <Save size={14} />
              {saving ? "Saving…" : "Save mail settings"}
            </button>
            <button
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-[#d6e4d5] bg-white px-4 text-[12px] font-bold text-[#254d32] hover:bg-[#eff5ed]"
              onClick={resetDefaults}
              type="button"
            >
              <RotateCcw size={13} />
              Reset to defaults
            </button>
          </div>
        </form>

        {/* Live Preview & Test Send. Not sticky: the preview column is taller
            than the viewport below the pinned header, so stickiness would push
            its top behind the pinned block near the end of the page. */}
        <aside className="space-y-4">
          <div className="rounded-[18px] border border-[#deebde] bg-white p-5">
            <p className="text-[10.5px] font-extrabold uppercase tracking-wider text-[#3c7650]">
              Live Email Preview
            </p>
            <div className="mt-3 rounded-xl border border-[#dbe7dc] bg-[#fafcfa] p-4">
              <p className="text-[11px] font-bold text-[#5d7362]">
                Subject:{" "}
                <span className="text-[#143b27]">
                  J.M. Tyres | {previewSubject}
                </span>
              </p>
              <div className="mt-3 border-t border-[#e5ede4] pt-3">
                <strong className="block text-[15px] font-extrabold text-[#143b27]">
                  J.M. Tyre Services
                </strong>
                <p className="mt-2 whitespace-pre-line text-[12px] leading-relaxed text-[#263c2c]">
                  {previewBody}
                </p>
                <p className="mt-3 text-[11.5px] font-bold text-[#245b37] underline">
                  View details
                </p>
                <small className="mt-3 block text-[10.5px] text-[#5b6c60]">
                  Mulund West, Mumbai · This is a transactional message.
                </small>
              </div>
            </div>
          </div>

          <div className="rounded-[18px] border border-[#deebde] bg-white p-5">
            <p className="text-[12px] font-extrabold text-[#143b27]">
              Send a test order email
            </p>
            <p className="mt-1 text-[11.5px] text-[#5c7261]">
              Leave blank to send to your admin email.
            </p>
            <div className="mt-3 flex gap-2">
              <input
                aria-label="Test recipient email"
                className="h-[40px] min-w-0 flex-1 rounded-xl border border-[#d6e2d5] bg-white px-3 text-[12px] font-semibold text-[#173020]"
                onChange={(e) => setTestEmail(e.target.value)}
                placeholder="customer@example.com"
                type="email"
                value={testEmail}
              />
              <button
                className="inline-flex h-[40px] shrink-0 items-center gap-1.5 rounded-full bg-[#173d28] px-4 text-[12px] font-extrabold text-white disabled:opacity-55"
                disabled={testing}
                onClick={sendTest}
                type="button"
              >
                <Send size={13} />
                {testing ? "Sending…" : "Send test"}
              </button>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
