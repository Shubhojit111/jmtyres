"use client";
import { useEffect, useRef, useState } from "react";
import {
  ImageUp,
  Pencil,
  Plus,
  Printer,
  RotateCcw,
  Save,
  Trash2,
  X,
} from "lucide-react";
import Assets from "@/assets/Assets";
import { api } from "@/components/admin/api";
import { useBusiness } from "@/components/store/BusinessProvider";
import { formatDate, formatINR, statusLabel } from "@/lib/data/money";

const field =
  "mt-1 block min-h-[38px] w-full rounded-lg border border-[#d7e3d6] bg-white px-2.5 text-[12px] font-semibold text-[#173020] outline-offset-2 focus:border-[#417a50]";
const smallField =
  "block min-h-[36px] w-full rounded-lg border border-[#d7e3d6] bg-white px-2.5 text-[12px] text-[#173020] outline-offset-2 focus:border-[#417a50]";
const ghostButton =
  "inline-flex min-h-[38px] shrink-0 items-center justify-center gap-1.5 rounded-full border border-[#d6e4d5] bg-white px-4 text-[12px] font-extrabold text-[#234b33] transition hover:bg-[#eff5ed] disabled:cursor-not-allowed disabled:opacity-50";
const solidButton =
  "inline-flex min-h-[38px] shrink-0 items-center justify-center gap-1.5 rounded-full bg-[#173d28] px-4 text-[12px] font-extrabold text-white transition hover:bg-[#255a3b] disabled:cursor-not-allowed disabled:opacity-50";

const escapeHtml = (value) =>
  String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[char]);

const pad = (value) => String(value).padStart(2, "0");
function dateInputValue(value) {
  const date = value ? new Date(value) : new Date();
  if (Number.isNaN(date.getTime())) return "";
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function paiseToInput(paise) {
  const value = Number(paise || 0) / 100;
  return Number.isInteger(value) ? String(value) : value.toFixed(2);
}

function inputToPaise(text) {
  const raw = String(text ?? "").replace(/,/g, "").trim();
  if (!raw) return 0;
  const value = Number(raw);
  if (!Number.isFinite(value) || value < 0) return NaN;
  return Math.round(value * 100);
}

function invoiceNumberFallback(order) {
  return (
    order?.invoiceNumber ||
    `INV-${String(order?.orderId || "").replace(/^JM-ORD-/i, "")}`
  );
}

/** Effective invoice data for an order (server snapshot or legacy order). */
function invoiceView(order) {
  const saved = order?.invoice || {};
  const billedTo = saved.billedTo || order?.address || {};
  const fallbackItems = (order?.items || []).map((item) => ({
    name: item.name || "",
    details: [item.brand, item.tyre?.size, item.sku ? `SKU ${item.sku}` : ""]
      .filter(Boolean)
      .join(" · "),
    quantity: item.quantity || 1,
    pricePaise: item.pricePaise || 0,
    totalPaise: item.totalPaise ?? (item.quantity || 0) * (item.pricePaise || 0),
  }));
  const items =
    Array.isArray(saved.items) && saved.items.length
      ? saved.items
      : fallbackItems;
  const subtotalPaise =
    saved.subtotalPaise ??
    order?.subtotalPaise ??
    items.reduce((sum, item) => sum + (item.totalPaise ?? 0), 0);
  const shippingPaise = saved.shippingPaise ?? order?.shippingPaise ?? 0;
  const discountPaise = saved.discountPaise ?? 0;
  const totalPaise =
    saved.totalPaise ??
    order?.totalPaise ??
    Math.max(0, subtotalPaise + shippingPaise - discountPaise);
  return {
    number: saved.number || invoiceNumberFallback(order),
    date: saved.date || order?.invoiceDate || order?.createdAt,
    billedTo: {
      name: billedTo.name || "",
      phone: billedTo.phone || "",
      email: billedTo.email || "",
      line1: billedTo.line1 || "",
      line2: billedTo.line2 || "",
      city: billedTo.city || "",
      state: billedTo.state || "",
      pincode: billedTo.pincode || "",
    },
    items: items.map((item) => ({
      name: item.name || "",
      details:
        item.details ??
        [item.brand, item.tyre?.size, item.sku ? `SKU ${item.sku}` : ""]
          .filter(Boolean)
          .join(" · "),
      quantity: Number(item.quantity) || 1,
      pricePaise: Number(item.pricePaise) || 0,
      totalPaise:
        item.totalPaise ??
        (Number(item.quantity) || 0) * (Number(item.pricePaise) || 0),
    })),
    subtotalPaise,
    shippingPaise,
    discountPaise,
    totalPaise,
    notes: saved.notes ?? order?.notes ?? "",
    customised: Boolean(order?.invoice?.customised),
    updatedAt: saved.updatedAt || order?.invoice?.updatedAt || null,
  };
}

function formFromInvoice(invoice) {
  return {
    invoiceNumber: invoice.number,
    invoiceDate: dateInputValue(invoice.date),
    billedTo: {
      name: invoice.billedTo.name,
      phone: invoice.billedTo.phone,
      email: invoice.billedTo.email,
      line1: invoice.billedTo.line1,
      line2: invoice.billedTo.line2,
      city: invoice.billedTo.city,
      state: invoice.billedTo.state,
      pincode: invoice.billedTo.pincode,
    },
    items: invoice.items.map((item) => ({
      name: item.name,
      details: item.details || "",
      quantity: String(item.quantity || 1),
      price: paiseToInput(item.pricePaise),
    })),
    shipping: paiseToInput(invoice.shippingPaise),
    discount: paiseToInput(invoice.discountPaise),
    notes: invoice.notes || "",
  };
}

function addressLines(billedTo) {
  return [
    billedTo.line1,
    billedTo.line2,
    [billedTo.city, billedTo.state].filter(Boolean).join(", "),
    billedTo.pincode,
  ].filter(Boolean);
}

function buildPrintHtml({ invoice, order, business, logoSrc }) {
  const rows = invoice.items
    .map(
      (item) => `<tr>
        <td><strong>${escapeHtml(item.name)}</strong>${
          item.details
            ? `<span class="sub">${escapeHtml(item.details)}</span>`
            : ""
        }</td>
        <td class="right">${Number(item.quantity) || 0}</td>
        <td class="right">${escapeHtml(formatINR(item.pricePaise))}</td>
        <td class="right"><strong>${escapeHtml(formatINR(item.totalPaise))}</strong></td>
      </tr>`,
    )
    .join("");
  const lines = addressLines(invoice.billedTo)
    .map((line) => `<span>${escapeHtml(line)}</span>`)
    .join("<br />");
  const logoSrcAttr = escapeHtml(logoSrc);
  const businessName = escapeHtml(business.name || "J.M. Tyre Services");
  const invoiceNumber = escapeHtml(invoice.number);
  return `<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <title>${invoiceNumber} · ${businessName}</title>
    <style>
      * { box-sizing: border-box; }
      body { font-family: system-ui, -apple-system, "Segoe UI", Arial, sans-serif; color: #16291d; margin: 0; padding: 28px; background: #fff; }
      .sheet { max-width: 800px; margin: 0 auto; }
      .top { display: flex; justify-content: space-between; gap: 24px; align-items: flex-start; border-bottom: 1.5px solid #dbe7da; padding-bottom: 18px; }
      .brand { display: flex; gap: 14px; align-items: flex-start; }
      .logo { width: 72px; height: 72px; border: 1px solid #dbe7da; border-radius: 14px; padding: 5px; object-fit: contain; background: #fff; flex: none; }
      .brand h1 { margin: 0; font-size: 21px; letter-spacing: -0.03em; color: #143b27; }
      .brand p { margin: 5px 0 0; font-size: 11.5px; line-height: 1.5; color: #506756; max-width: 300px; }
      .meta { text-align: right; flex: none; }
      .badge { display: inline-block; background: #e6f2e5; color: #1d5e37; font-size: 10px; font-weight: 800; letter-spacing: .1em; text-transform: uppercase; border-radius: 999px; padding: 4px 11px; }
      .meta strong { display: block; margin-top: 8px; font-size: 14px; }
      .meta span { display: block; margin-top: 3px; font-size: 11.5px; color: #5c7261; }
      .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; margin-top: 18px; }
      .box { border: 1px solid #e0eae0; border-radius: 12px; padding: 13px 15px; background: #f9fbf8; }
      .label { margin: 0; font-size: 9.5px; font-weight: 800; letter-spacing: .12em; text-transform: uppercase; color: #4e7358; }
      .box strong { display: block; margin-top: 5px; font-size: 13px; }
      .box p, .box span { font-size: 11.5px; line-height: 1.55; color: #435d4b; }
      .box p { margin: 3px 0 0; }
      .kv { display: flex; justify-content: space-between; gap: 12px; margin-top: 5px; font-size: 11.5px; }
      .kv b { color: #173021; }
      table { width: 100%; border-collapse: collapse; margin-top: 18px; }
      th, td { padding: 9px 10px; text-align: left; border-bottom: 1px solid #e4ece3; font-size: 12px; vertical-align: top; }
      th { background: #f1f6f0; text-transform: uppercase; font-size: 9.5px; letter-spacing: .09em; color: #3d5b45; }
      .right { text-align: right; white-space: nowrap; }
      td .sub { display: block; margin-top: 2px; font-size: 10.5px; color: #62786a; }
      .totals { display: flex; justify-content: flex-end; margin-top: 16px; }
      .totals-box { width: 280px; border: 1px solid #e0eae0; border-radius: 12px; padding: 13px 15px; background: #f9fbf8; }
      .total-row { display: flex; justify-content: space-between; gap: 12px; margin-top: 6px; font-size: 12px; color: #526957; }
      .total-row b { color: #173021; }
      .grand { border-top: 1px solid #dbe7da; margin-top: 9px; padding-top: 9px; font-size: 15px; font-weight: 800; color: #143b27; }
      .notes { margin-top: 16px; padding: 10px 14px; border-radius: 10px; background: #f4f8f3; font-size: 11.5px; color: #4b6352; }
      footer { margin-top: 22px; padding-top: 12px; border-top: 1px solid #e3ebe2; text-align: center; font-size: 10.5px; color: #667b6b; }
      @media print { body { padding: 10px; } .sheet { max-width: none; } }
    </style>
  </head>
  <body>
    <div class="sheet">
      <div class="top">
        <div class="brand">
          <img class="logo" src="${logoSrcAttr}" alt="${businessName}" />
          <div>
            <h1>${businessName}</h1>
            <p>${escapeHtml(business.address || "")}</p>
            <p><strong>Phone:</strong> ${escapeHtml(business.phoneDisplay || "")}</p>
          </div>
        </div>
        <div class="meta">
          <span class="badge">Invoice</span>
          <strong>${invoiceNumber}</strong>
          <span>Order ID: ${escapeHtml(order.orderId || "")}</span>
          <span>Date: ${escapeHtml(formatDate(invoice.date))}</span>
        </div>
      </div>
      <div class="grid">
        <div class="box">
          <p class="label">Billed &amp; Delivered To</p>
          <strong>${escapeHtml(invoice.billedTo.name || "Customer")}</strong>
          ${lines ? `<p>${lines}</p>` : ""}
          <p><strong>${escapeHtml(
            [invoice.billedTo.phone, invoice.billedTo.email]
              .filter(Boolean)
              .join(" · "),
          )}</strong></p>
        </div>
        <div class="box">
          <p class="label">Payment &amp; Order Status</p>
          <div class="kv"><span>Payment method</span><b>${escapeHtml(
            order.paymentMethod === "cod"
              ? "Cash on Delivery"
              : String(order.paymentMethod || "").toUpperCase(),
          )}</b></div>
          <div class="kv"><span>Payment status</span><b>${escapeHtml(
            statusLabel(order.paymentStatus),
          )}</b></div>
          <div class="kv"><span>Order status</span><b>${escapeHtml(
            statusLabel(order.status),
          )}</b></div>
          ${
            order.razorpayPaymentId
              ? `<div class="kv"><span>Transaction ID</span><b>${escapeHtml(order.razorpayPaymentId)}</b></div>`
              : ""
          }
        </div>
      </div>
      <table>
        <thead>
          <tr><th>Item</th><th class="right">Qty</th><th class="right">Unit Price</th><th class="right">Amount</th></tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
      <div class="totals">
        <div class="totals-box">
          <div class="total-row"><span>Subtotal</span><b>${escapeHtml(formatINR(invoice.subtotalPaise))}</b></div>
          <div class="total-row"><span>Delivery / Fitting</span><b>${
            invoice.shippingPaise > 0
              ? escapeHtml(formatINR(invoice.shippingPaise))
              : "Free"
          }</b></div>
          ${
            invoice.discountPaise > 0
              ? `<div class="total-row"><span>Discount</span><b>− ${escapeHtml(formatINR(invoice.discountPaise))}</b></div>`
              : ""
          }
          <div class="total-row grand"><span>Grand Total</span><span>${escapeHtml(formatINR(invoice.totalPaise))}</span></div>
        </div>
      </div>
      ${
        invoice.notes
          ? `<div class="notes"><strong>Invoice note:</strong> ${escapeHtml(invoice.notes)}</div>`
          : ""
      }
      <footer>Thank you for choosing ${businessName} · ${escapeHtml(
        business.area || "Mulund West, Mumbai",
      )}</footer>
    </div>
  </body>
</html>`;
}

export default function InvoiceModal({
  order,
  onClose,
  onUpdated,
  editable = false,
}) {
  const business = useBusiness();
  const [current, setCurrent] = useState(order || null);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [logoUrl, setLogoUrl] = useState(business.invoiceLogo || "");
  const [logoDraft, setLogoDraft] = useState(business.invoiceLogo || "");
  const [logoBusy, setLogoBusy] = useState(false);
  const [logoError, setLogoError] = useState("");
  const bodyRef = useRef(null);
  const lastOrderKey = useRef("");

  useEffect(() => {
    setCurrent(order || null);
    const key = order?.orderId || "";
    // Keep the "saved" notice when the parent refreshes the same order; only
    // reset editor state when a different invoice is opened or the modal closes.
    if (lastOrderKey.current !== key) {
      lastOrderKey.current = key;
      setEditing(false);
      setForm(null);
      setError("");
      setNotice("");
      setLogoError("");
    }
  }, [order]);

  useEffect(() => {
    setLogoUrl(business.invoiceLogo || "");
    setLogoDraft(business.invoiceLogo || "");
  }, [business.invoiceLogo]);

  useEffect(() => {
    if (bodyRef.current) bodyRef.current.scrollTop = 0;
  }, [editing, order?.orderId]);

  const activeOrder =
    current && order && current.orderId === order.orderId ? current : order;

  if (!activeOrder) return null;

  const invoice = invoiceView(activeOrder);
  const logoSrc = logoUrl || Assets.ShopMark;
  const defaultLogo = Assets.ShopMark;
  const billedTo = invoice.billedTo;

  function startEdit() {
    setForm(formFromInvoice(invoice));
    setError("");
    setNotice("");
    setLogoError("");
    setEditing(true);
  }

  function cancelEdit() {
    setEditing(false);
    setForm(null);
    setError("");
    setLogoError("");
  }

  function patchBilledTo(key, value) {
    setForm((prev) => ({
      ...prev,
      billedTo: { ...prev.billedTo, [key]: value },
    }));
  }

  function patchItem(index, key, value) {
    setForm((prev) => ({
      ...prev,
      items: prev.items.map((item, i) =>
        i === index ? { ...item, [key]: value } : item,
      ),
    }));
  }

  function addItem() {
    setForm((prev) => ({
      ...prev,
      items: [
        ...prev.items,
        { name: "", details: "", quantity: "1", price: "0" },
      ],
    }));
  }

  function removeItem(index) {
    setForm((prev) => ({
      ...prev,
      items:
        prev.items.length > 1
          ? prev.items.filter((_, i) => i !== index)
          : prev.items,
    }));
  }

  async function saveInvoice(event) {
    event.preventDefault();
    if (!form || busy) return;
    setError("");
    setNotice("");
    const invoiceNumber = form.invoiceNumber.trim();
    if (!invoiceNumber) {
      setError("Enter an invoice number.");
      return;
    }
    if (!form.invoiceDate) {
      setError("Choose an invoice date.");
      return;
    }
    if (!form.billedTo.name.trim()) {
      setError("Enter the billed-to customer name.");
      return;
    }
    const items = [];
    for (let index = 0; index < form.items.length; index += 1) {
      const item = form.items[index];
      const name = item.name.trim();
      const quantity = Number(item.quantity);
      const pricePaise = inputToPaise(item.price);
      if (!name) {
        setError(`Item ${index + 1}: enter an item name.`);
        return;
      }
      if (!Number.isInteger(quantity) || quantity < 1 || quantity > 999) {
        setError(`Item ${index + 1}: quantity must be a whole number from 1 to 999.`);
        return;
      }
      if (!Number.isFinite(pricePaise)) {
        setError(`Item ${index + 1}: enter a valid unit price.`);
        return;
      }
      items.push({
        name,
        details: item.details.trim(),
        quantity,
        pricePaise,
      });
    }
    const shippingPaise = inputToPaise(form.shipping);
    const discountPaise = inputToPaise(form.discount);
    if (!Number.isFinite(shippingPaise)) {
      setError("Enter a valid delivery / fitting charge.");
      return;
    }
    if (!Number.isFinite(discountPaise)) {
      setError("Enter a valid discount amount.");
      return;
    }
    const subtotalPaise = items.reduce(
      (sum, item) => sum + item.quantity * item.pricePaise,
      0,
    );
    if (discountPaise > subtotalPaise + shippingPaise) {
      setError("Discount cannot be more than the subtotal plus delivery charge.");
      return;
    }
    setBusy(true);
    try {
      const data = await api(
        `/api/admin/orders/${encodeURIComponent(activeOrder.orderId)}/invoice`,
        "PATCH",
        {
          invoiceNumber,
          invoiceDate: form.invoiceDate,
          billedTo: {
            name: form.billedTo.name.trim(),
            phone: form.billedTo.phone.trim(),
            email: form.billedTo.email.trim(),
            line1: form.billedTo.line1.trim(),
            line2: form.billedTo.line2.trim(),
            city: form.billedTo.city.trim(),
            state: form.billedTo.state.trim(),
            pincode: form.billedTo.pincode.trim(),
          },
          items,
          shippingPaise,
          discountPaise,
          notes: form.notes.trim(),
        },
      );
      setCurrent(data.order);
      setEditing(false);
      setForm(null);
      setNotice("Invoice saved. Customers now see the updated invoice.");
      onUpdated?.(data.order);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function applyLogo(url) {
    setLogoBusy(true);
    setLogoError("");
    try {
      const data = await api("/api/admin/invoice-logo", "PATCH", {
        logoUrl: url,
      });
      setLogoUrl(data.invoiceLogo || "");
      setLogoDraft(data.invoiceLogo || "");
      setNotice(
        data.invoiceLogo
          ? "Invoice logo updated for all invoices."
          : "Default J.M. Tyres logo restored.",
      );
      window.dispatchEvent(new Event("jm-business-changed"));
    } catch (e) {
      setLogoError(e.message);
    } finally {
      setLogoBusy(false);
    }
  }

  async function uploadLogo(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setLogoError("Upload a JPEG, PNG or WebP logo image.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setLogoError("Logo image must be smaller than 5 MB.");
      return;
    }
    setLogoBusy(true);
    setLogoError("");
    try {
      const body = new FormData();
      body.append("file", file);
      const response = await fetch("/api/admin/products/images", {
        method: "POST",
        body,
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw Error(data.error || "Logo upload failed.");
      }
      await applyLogo(data.url);
    } catch (e) {
      setLogoError(e.message);
    } finally {
      setLogoBusy(false);
    }
  }

  function handlePrint() {
    const printWindow = window.open("", "_blank", "width=900,height=940");
    const html = buildPrintHtml({
      invoice,
      order: activeOrder,
      business,
      logoSrc: new URL(logoSrc, window.location.origin).href,
    });
    if (!printWindow) {
      window.print();
      return;
    }
    printWindow.document.open();
    printWindow.document.write(html);
    printWindow.document.close();
    printWindow.focus();
    const triggerPrint = () => {
      try {
        printWindow.print();
      } catch {
        /* Print dialog can be blocked by the browser; the preview stays open. */
      }
    };
    if (printWindow.document.readyState === "complete") {
      setTimeout(triggerPrint, 220);
    } else {
      printWindow.addEventListener("load", () => setTimeout(triggerPrint, 120), {
        once: true,
      });
      setTimeout(triggerPrint, 700);
    }
  }

  const draftSubtotal = form
    ? form.items.reduce((sum, item) => {
        const quantity = Number(item.quantity) || 0;
        const price = inputToPaise(item.price);
        return sum + (Number.isFinite(price) ? quantity * price : 0);
      }, 0)
    : 0;
  const draftShipping = form ? inputToPaise(form.shipping) || 0 : 0;
  const draftDiscount = form ? inputToPaise(form.discount) || 0 : 0;
  const draftTotal = Math.max(0, draftSubtotal + draftShipping - draftDiscount);

  return (
    <div
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 backdrop-blur-[2px] sm:p-4"
      onClick={(event) => {
        if (event.target === event.currentTarget && !busy) onClose();
      }}
      role="dialog"
    >
      <div className="flex max-h-[94vh] w-full max-w-[860px] flex-col overflow-hidden rounded-2xl border border-[#d6e4d5] bg-white shadow-2xl">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e5ede4] bg-[#f6faf5] px-4 py-3 sm:px-5">
          <div className="min-w-0">
            <p className="text-[10px] font-extrabold uppercase tracking-[.14em] text-[#3c7650]">
              Tax / Retail Invoice
            </p>
            <h2 className="truncate text-[16px] font-extrabold text-[#143b27]">
              {editing ? "Editing invoice" : invoice.number}
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {editing ? (
              <>
                <button
                  className={ghostButton}
                  disabled={busy}
                  onClick={cancelEdit}
                  type="button"
                >
                  Cancel
                </button>
                <button
                  className={solidButton}
                  disabled={busy}
                  form="invoice-edit-form"
                  type="submit"
                >
                  <Save aria-hidden="true" size={14} />
                  {busy ? "Saving…" : "Save invoice"}
                </button>
              </>
            ) : (
              <>
                {editable && (
                  <button
                    className={ghostButton}
                    onClick={startEdit}
                    type="button"
                  >
                    <Pencil aria-hidden="true" size={13} />
                    Edit invoice
                  </button>
                )}
                <button
                  className={solidButton}
                  onClick={handlePrint}
                  type="button"
                >
                  <Printer aria-hidden="true" size={14} />
                  Print / Save PDF
                </button>
              </>
            )}
            <button
              aria-label="Close invoice"
              className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-[#d6e4d5] bg-white text-[#23432d] hover:bg-[#eef5ed]"
              disabled={busy}
              onClick={onClose}
              type="button"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-7" ref={bodyRef}>
          {notice && (
            <p
              aria-live="polite"
              className="mb-4 rounded-xl bg-[#e4f1e1] px-4 py-2.5 text-[12px] font-semibold text-[#2e5c3c]"
            >
              {notice}
            </p>
          )}
          {error && (
            <p
              className="mb-4 rounded-xl bg-red-50 px-4 py-3 text-[12px] font-semibold text-red-800"
              role="alert"
            >
              {error}
            </p>
          )}

          {editing && form ? (
            <form
              className="space-y-6"
              id="invoice-edit-form"
              onSubmit={saveInvoice}
            >
              {/* Logo customisation */}
              <section className="rounded-xl border border-[#e2ebe1] bg-[#f9fbf8] p-4">
                <p className="text-[10px] font-extrabold uppercase tracking-[.12em] text-[#4e7358]">
                  Invoice logo (top-left)
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-4">
                  <span className="grid h-[72px] w-[72px] shrink-0 place-items-center overflow-hidden rounded-2xl border border-[#dbe7da] bg-white p-1.5">
                    <img
                      alt="Invoice logo preview"
                      className="h-full w-full object-contain"
                      src={logoUrl || defaultLogo}
                    />
                  </span>
                  <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
                    <label
                      className={`${ghostButton} cursor-pointer ${
                        logoBusy ? "pointer-events-none opacity-50" : ""
                      }`}
                    >
                      <ImageUp aria-hidden="true" size={14} />
                      {logoBusy ? "Updating…" : "Upload new logo"}
                      <input
                        accept="image/png,image/jpeg,image/webp"
                        className="sr-only"
                        disabled={logoBusy}
                        onChange={uploadLogo}
                        type="file"
                      />
                    </label>
                    <button
                      className={ghostButton}
                      disabled={logoBusy || !logoUrl}
                      onClick={() => applyLogo("")}
                      type="button"
                    >
                      <RotateCcw aria-hidden="true" size={13} />
                      Use default JM logo
                    </button>
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap items-end gap-2">
                  <label className="min-w-[200px] flex-1 text-[11px] font-bold text-[#264631]">
                    Or paste an image URL
                    <input
                      className={`${field} font-medium`}
                      onChange={(event) => setLogoDraft(event.target.value)}
                      placeholder="https://… or /brand-logos/…"
                      value={logoDraft}
                    />
                  </label>
                  <button
                    className={ghostButton}
                    disabled={
                      logoBusy || logoDraft.trim() === (logoUrl || "").trim()
                    }
                    onClick={() => applyLogo(logoDraft.trim())}
                    type="button"
                  >
                    Apply logo
                  </button>
                </div>
                {logoError && (
                  <p
                    className="mt-2 rounded-lg bg-red-50 px-3 py-2 text-[11.5px] font-semibold text-red-800"
                    role="alert"
                  >
                    {logoError}
                  </p>
                )}
                <p className="mt-2 text-[10.5px] leading-relaxed text-[#667d6b]">
                  The logo applies to every invoice immediately. Uploaded files
                  use your catalogue image storage and can be replaced anytime.
                </p>
              </section>

              {/* Invoice meta */}
              <section>
                <h3 className="text-[13px] font-extrabold text-[#143b27]">
                  Invoice details
                </h3>
                <div className="mt-2.5 grid gap-3 sm:grid-cols-2">
                  <label className="text-[11px] font-bold text-[#264631]">
                    Invoice number
                    <input
                      className={field}
                      maxLength={60}
                      onChange={(event) =>
                        setForm((prev) => ({
                          ...prev,
                          invoiceNumber: event.target.value,
                        }))
                      }
                      required
                      value={form.invoiceNumber}
                    />
                  </label>
                  <label className="text-[11px] font-bold text-[#264631]">
                    Invoice date
                    <input
                      className={field}
                      onChange={(event) =>
                        setForm((prev) => ({
                          ...prev,
                          invoiceDate: event.target.value,
                        }))
                      }
                      required
                      type="date"
                      value={form.invoiceDate}
                    />
                  </label>
                </div>
              </section>

              {/* Billed to */}
              <section>
                <h3 className="text-[13px] font-extrabold text-[#143b27]">
                  Billed &amp; delivered to
                </h3>
                <div className="mt-2.5 grid gap-3 sm:grid-cols-2">
                  <label className="text-[11px] font-bold text-[#264631]">
                    Customer name
                    <input
                      className={field}
                      maxLength={90}
                      onChange={(event) =>
                        patchBilledTo("name", event.target.value)
                      }
                      required
                      value={form.billedTo.name}
                    />
                  </label>
                  <label className="text-[11px] font-bold text-[#264631]">
                    Phone
                    <input
                      className={field}
                      maxLength={30}
                      onChange={(event) =>
                        patchBilledTo("phone", event.target.value)
                      }
                      value={form.billedTo.phone}
                    />
                  </label>
                  <label className="text-[11px] font-bold text-[#264631] sm:col-span-2">
                    Email
                    <input
                      className={field}
                      maxLength={254}
                      onChange={(event) =>
                        patchBilledTo("email", event.target.value)
                      }
                      type="email"
                      value={form.billedTo.email}
                    />
                  </label>
                  <label className="text-[11px] font-bold text-[#264631] sm:col-span-2">
                    Address line 1
                    <input
                      className={field}
                      maxLength={160}
                      onChange={(event) =>
                        patchBilledTo("line1", event.target.value)
                      }
                      value={form.billedTo.line1}
                    />
                  </label>
                  <label className="text-[11px] font-bold text-[#264631] sm:col-span-2">
                    Address line 2 (optional)
                    <input
                      className={field}
                      maxLength={160}
                      onChange={(event) =>
                        patchBilledTo("line2", event.target.value)
                      }
                      value={form.billedTo.line2}
                    />
                  </label>
                  <label className="text-[11px] font-bold text-[#264631]">
                    City
                    <input
                      className={field}
                      maxLength={80}
                      onChange={(event) =>
                        patchBilledTo("city", event.target.value)
                      }
                      value={form.billedTo.city}
                    />
                  </label>
                  <label className="text-[11px] font-bold text-[#264631]">
                    State
                    <input
                      className={field}
                      maxLength={80}
                      onChange={(event) =>
                        patchBilledTo("state", event.target.value)
                      }
                      value={form.billedTo.state}
                    />
                  </label>
                  <label className="text-[11px] font-bold text-[#264631]">
                    PIN code
                    <input
                      className={field}
                      maxLength={12}
                      onChange={(event) =>
                        patchBilledTo("pincode", event.target.value)
                      }
                      value={form.billedTo.pincode}
                    />
                  </label>
                </div>
              </section>

              {/* Line items */}
              <section>
                <div className="flex items-center justify-between gap-3">
                  <h3 className="text-[13px] font-extrabold text-[#143b27]">
                    Items
                  </h3>
                  <button
                    className={ghostButton}
                    onClick={addItem}
                    type="button"
                  >
                    <Plus aria-hidden="true" size={13} />
                    Add item
                  </button>
                </div>
                <div className="mt-2.5 space-y-2.5">
                  {form.items.map((item, index) => {
                    const pricePaise = inputToPaise(item.price);
                    const quantity = Number(item.quantity) || 0;
                    const amount =
                      Number.isFinite(pricePaise) && quantity > 0
                        ? quantity * pricePaise
                        : 0;
                    return (
                      <div
                        className="rounded-xl border border-[#e2ebe1] bg-[#f9fbf8] p-3"
                        key={index}
                      >
                        <div className="grid gap-2.5 sm:grid-cols-[minmax(0,1fr)_90px_120px_auto]">
                          <label className="text-[10.5px] font-bold text-[#3f5d49]">
                            Item name
                            <input
                              className={smallField}
                              maxLength={140}
                              onChange={(event) =>
                                patchItem(index, "name", event.target.value)
                              }
                              placeholder="Tyre model / service"
                              value={item.name}
                            />
                          </label>
                          <label className="text-[10.5px] font-bold text-[#3f5d49]">
                            Qty
                            <input
                              className={smallField}
                              inputMode="numeric"
                              max="999"
                              min="1"
                              onChange={(event) =>
                                patchItem(index, "quantity", event.target.value)
                              }
                              type="number"
                              value={item.quantity}
                            />
                          </label>
                          <label className="text-[10.5px] font-bold text-[#3f5d49]">
                            Unit price (₹)
                            <input
                              className={smallField}
                              inputMode="decimal"
                              onChange={(event) =>
                                patchItem(index, "price", event.target.value)
                              }
                              placeholder="0"
                              value={item.price}
                            />
                          </label>
                          <div className="flex items-end justify-between gap-2 sm:flex-col sm:items-end sm:justify-end">
                            <span className="text-[11.5px] font-extrabold tabular-nums text-[#143b27]">
                              {formatINR(amount)}
                            </span>
                            <button
                              aria-label={`Remove item ${index + 1}`}
                              className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-[#e0d4d2] bg-white text-[#9a3f34] transition hover:bg-[#fdf1ef] disabled:opacity-40"
                              disabled={form.items.length <= 1}
                              onClick={() => removeItem(index)}
                              type="button"
                            >
                              <Trash2 aria-hidden="true" size={13} />
                            </button>
                          </div>
                        </div>
                        <label className="mt-2 block text-[10.5px] font-bold text-[#3f5d49]">
                          Details shown under the item (optional)
                          <input
                            className={smallField}
                            maxLength={160}
                            onChange={(event) =>
                              patchItem(index, "details", event.target.value)
                            }
                            placeholder="Brand · tyre size · SKU"
                            value={item.details}
                          />
                        </label>
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* Charges & totals */}
              <section className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_260px]">
                <div className="grid gap-3 sm:grid-cols-2 sm:content-start">
                  <label className="text-[11px] font-bold text-[#264631]">
                    Delivery / fitting charge (₹)
                    <input
                      className={field}
                      inputMode="decimal"
                      onChange={(event) =>
                        setForm((prev) => ({
                          ...prev,
                          shipping: event.target.value,
                        }))
                      }
                      placeholder="0"
                      value={form.shipping}
                    />
                  </label>
                  <label className="text-[11px] font-bold text-[#264631]">
                    Discount (₹)
                    <input
                      className={field}
                      inputMode="decimal"
                      onChange={(event) =>
                        setForm((prev) => ({
                          ...prev,
                          discount: event.target.value,
                        }))
                      }
                      placeholder="0"
                      value={form.discount}
                    />
                  </label>
                  <label className="text-[11px] font-bold text-[#264631] sm:col-span-2">
                    Invoice note (optional, shown below the totals)
                    <textarea
                      className="mt-1 block min-h-[72px] w-full rounded-lg border border-[#d7e3d6] bg-white p-2.5 text-[12px] text-[#173020] outline-offset-2 focus:border-[#417a50]"
                      maxLength={500}
                      onChange={(event) =>
                        setForm((prev) => ({
                          ...prev,
                          notes: event.target.value,
                        }))
                      }
                      value={form.notes}
                    />
                  </label>
                </div>
                <div className="space-y-1.5 self-start rounded-xl border border-[#e2ebe1] bg-[#f9fbf8] p-4 text-[12px]">
                  <div className="flex justify-between text-[#526957]">
                    <span>Subtotal</span>
                    <span className="font-bold tabular-nums">
                      {formatINR(draftSubtotal)}
                    </span>
                  </div>
                  <div className="flex justify-between text-[#526957]">
                    <span>Delivery / Fitting</span>
                    <span className="font-bold tabular-nums">
                      {draftShipping > 0 ? formatINR(draftShipping) : "Free"}
                    </span>
                  </div>
                  {draftDiscount > 0 && (
                    <div className="flex justify-between text-[#526957]">
                      <span>Discount</span>
                      <span className="font-bold tabular-nums">
                        − {formatINR(draftDiscount)}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between border-t border-[#dce6dc] pt-2 text-[15px] font-extrabold text-[#143b27]">
                    <span>Grand Total</span>
                    <span className="tabular-nums">{formatINR(draftTotal)}</span>
                  </div>
                </div>
              </section>

              <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[#e6eee5] pt-4">
                <button
                  className={ghostButton}
                  disabled={busy}
                  onClick={cancelEdit}
                  type="button"
                >
                  Cancel
                </button>
                <button className={solidButton} disabled={busy} type="submit">
                  <Save aria-hidden="true" size={14} />
                  {busy ? "Saving…" : "Save invoice"}
                </button>
              </div>
            </form>
          ) : (
            <div>
              {/* Invoice header with logo */}
              <div className="flex flex-wrap items-start justify-between gap-5 border-b border-[#e2ebe1] pb-5">
                <div className="flex min-w-0 items-start gap-3.5">
                  <span className="grid h-[68px] w-[68px] shrink-0 place-items-center overflow-hidden rounded-2xl border border-[#e0eae0] bg-white p-1.5">
                    <img
                      alt={`${business.name || "J.M. Tyre Services"} logo`}
                      className="h-full w-full object-contain"
                      src={logoSrc}
                    />
                  </span>
                  <div className="min-w-0">
                    <h3 className="text-[21px] font-extrabold leading-tight tracking-[-.04em] text-[#143b27]">
                      {business.name || "J.M. Tyre Services"}
                    </h3>
                    <p className="mt-1 max-w-[340px] text-[12px] leading-relaxed text-[#4f6755]">
                      {business.address}
                    </p>
                    <p className="mt-1 text-[12px] font-semibold text-[#33503b]">
                      Phone: {business.phoneDisplay}
                    </p>
                  </div>
                </div>
                <div className="text-left sm:text-right">
                  <span className="inline-block rounded-full bg-[#e6f2e5] px-3 py-1 text-[10.5px] font-extrabold uppercase tracking-wider text-[#1d5e37]">
                    Invoice
                  </span>
                  <p className="mt-2 text-[13px] font-extrabold text-[#162d1e]">
                    {invoice.number}
                  </p>
                  <p className="mt-0.5 text-[11.5px] text-[#5c7261]">
                    Order ID: {activeOrder.orderId}
                  </p>
                  <p className="mt-0.5 text-[11.5px] text-[#5c7261]">
                    Date: {formatDate(invoice.date)}
                  </p>
                  {invoice.customised && (
                    <p className="mt-1 inline-block rounded-full bg-[#f3f7f2] px-2.5 py-0.5 text-[10px] font-bold text-[#4c6a55]">
                      Owner-edited invoice
                    </p>
                  )}
                </div>
              </div>

              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                <div className="rounded-xl border border-[#e3ebe2] bg-[#f9fbf8] p-4">
                  <p className="text-[10px] font-extrabold uppercase tracking-[.12em] text-[#4e7358]">
                    Billed &amp; Delivered To
                  </p>
                  <p className="mt-1.5 text-[13.5px] font-extrabold text-[#162d1e]">
                    {billedTo.name || "Customer"}
                  </p>
                  {addressLines(billedTo).map((line) => (
                    <p
                      className="text-[12px] leading-relaxed text-[#435d4b]"
                      key={line}
                    >
                      {line}
                    </p>
                  ))}
                  {(billedTo.phone || billedTo.email) && (
                    <p className="mt-1 text-[12px] font-semibold text-[#2e4b37]">
                      {[billedTo.phone, billedTo.email]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  )}
                </div>

                <div className="rounded-xl border border-[#e3ebe2] bg-[#f9fbf8] p-4">
                  <p className="text-[10px] font-extrabold uppercase tracking-[.12em] text-[#4e7358]">
                    Payment &amp; Order Status
                  </p>
                  <dl className="mt-2 space-y-1.5 text-[12px]">
                    <div className="flex justify-between gap-2">
                      <dt className="text-[#5a7260]">Payment Method:</dt>
                      <dd className="font-bold text-[#173021]">
                        {activeOrder.paymentMethod === "cod"
                          ? "Cash on Delivery"
                          : String(activeOrder.paymentMethod || "").toUpperCase()}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-[#5a7260]">Payment Status:</dt>
                      <dd className="font-extrabold text-[#173021]">
                        {statusLabel(activeOrder.paymentStatus)}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-[#5a7260]">Order Status:</dt>
                      <dd className="font-bold text-[#173021]">
                        {statusLabel(activeOrder.status)}
                      </dd>
                    </div>
                    {activeOrder.razorpayPaymentId && (
                      <div className="flex justify-between gap-2">
                        <dt className="text-[#5a7260]">Transaction ID:</dt>
                        <dd className="font-mono text-[11px] font-bold text-[#173021]">
                          {activeOrder.razorpayPaymentId}
                        </dd>
                      </div>
                    )}
                  </dl>
                </div>
              </div>

              <div className="mt-5 overflow-x-auto">
                <table className="w-full border-collapse text-left text-[12.5px]">
                  <thead>
                    <tr className="border-b border-[#dce6dc] bg-[#f3f7f2] text-[10.5px] font-extrabold uppercase tracking-wider text-[#3d5b45]">
                      <th className="px-3 py-2.5">Item</th>
                      <th className="px-3 py-2.5 text-right">Qty</th>
                      <th className="px-3 py-2.5 text-right">Unit Price</th>
                      <th className="px-3 py-2.5 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#e9efe8]">
                    {invoice.items.map((item, index) => (
                      <tr key={`${item.name}-${index}`}>
                        <td className="px-3 py-3">
                          <strong className="block font-bold text-[#162d1e]">
                            {item.name}
                          </strong>
                          {item.details && (
                            <span className="text-[11px] text-[#5e7463]">
                              {item.details}
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-3 text-right font-bold tabular-nums">
                          {item.quantity}
                        </td>
                        <td className="px-3 py-3 text-right tabular-nums">
                          {formatINR(item.pricePaise)}
                        </td>
                        <td className="px-3 py-3 text-right font-extrabold tabular-nums text-[#162d1e]">
                          {formatINR(item.totalPaise)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="mt-5 flex justify-end">
                <div className="w-full max-w-[300px] space-y-2 rounded-xl border border-[#e3ebe2] bg-[#f9fbf8] p-4 text-[12.5px]">
                  <div className="flex justify-between text-[#526957]">
                    <span>Subtotal</span>
                    <span className="font-bold tabular-nums">
                      {formatINR(invoice.subtotalPaise)}
                    </span>
                  </div>
                  <div className="flex justify-between text-[#526957]">
                    <span>Delivery / Fitting</span>
                    <span className="font-bold tabular-nums">
                      {invoice.shippingPaise > 0
                        ? formatINR(invoice.shippingPaise)
                        : "Free"}
                    </span>
                  </div>
                  {invoice.discountPaise > 0 && (
                    <div className="flex justify-between text-[#526957]">
                      <span>Discount</span>
                      <span className="font-bold tabular-nums">
                        − {formatINR(invoice.discountPaise)}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between border-t border-[#dce6dc] pt-2 text-[15px] font-extrabold text-[#143b27]">
                    <span>Grand Total</span>
                    <span className="tabular-nums">
                      {formatINR(invoice.totalPaise)}
                    </span>
                  </div>
                </div>
              </div>

              {invoice.notes && (
                <p className="mt-4 rounded-xl bg-[#f5f8f4] px-4 py-2.5 text-[11.5px] text-[#4b6352]">
                  <strong>Invoice note:</strong> {invoice.notes}
                </p>
              )}

              <p className="mt-6 border-t border-[#e5ede4] pt-4 text-center text-[11px] text-[#647a69]">
                Thank you for choosing {business.name || "J.M. Tyre Services"} ·{" "}
                {business.area || "Mulund West, Mumbai"}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
