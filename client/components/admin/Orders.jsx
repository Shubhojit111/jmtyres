"use client";
import { useEffect, useState } from "react";
import {
  ArrowUpRight,
  Banknote,
  CheckCircle2,
  FileText,
  MapPin,
  PackageCheck,
  RotateCcw,
  Search,
  ShoppingBag,
  X,
} from "lucide-react";
import { api } from "./api";
import { formatDate, formatINR, statusLabel } from "@/lib/data/money";
import InvoiceModal from "@/components/ui/InvoiceModal";
import { useAdminPinOffset } from "./useAdminPinOffset";

const CANCEL_REASONS = [
  "Requested item is out of stock",
  "Customer requested cancellation",
  "Payment not verified or failed",
  "Unable to confirm fitment or delivery slot",
];

const statuses = ["placed", "confirmed", "packed", "shipped", "delivered", "cancelled"];
const tone = {
  placed: "bg-[#eef3ec] text-[#3c5a45]",
  confirmed: "bg-[#e7f1fb] text-[#1d4d8f]",
  packed: "bg-[#fef4e2] text-[#8a5713]",
  shipped: "bg-[#e7effb] text-[#1d4d8f]",
  delivered: "bg-[#e5f4ea] text-[#1d6338]",
  cancelled: "bg-[#fbe9e8] text-[#8c2f27]",
};

export default function AdminOrders() {
  const [data, setData] = useState(null);
  const [selected, setSelected] = useState(null);
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState("all");
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [invoiceOrder, setInvoiceOrder] = useState(null);
  const [cancelModal, setCancelModal] = useState(false);
  const [cancelPreset, setCancelPreset] = useState(CANCEL_REASONS[0]);
  const [customReason, setCustomReason] = useState("");

  async function load(nextPage = page) {
    try {
      const params = new URLSearchParams({ page: String(nextPage) });
      if (status !== "all") params.set("status", status);
      if (search) params.set("q", search);
      setData(await api(`/api/admin/orders?${params}`));
    } catch (e) {
      setError(e.message);
    }
  }
  useEffect(() => {
    load();
  }, [page, status, search]);

  async function choose(id) {
    setError("");
    try {
      setSelected(await api(`/api/admin/orders/${encodeURIComponent(id)}`));
    } catch (e) {
      setError(e.message);
    }
  }

  async function run(path, method, body, success) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const result = await api(path, method, body);
      setSelected(result);
      setNotice(success);
      await load();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  const order = selected?.order;
  const pinRef = useAdminPinOffset();

  return (
    <div>
      <div className="admin-pin space-y-3" ref={pinRef}>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#3c7650]">Storefront fulfilment</span>
            <h1 className="mt-1 text-[30px] font-extrabold tracking-[-.07em] sm:text-[34px]">Orders</h1>
            <p className="mt-1.5 text-[12px] text-[#5e7563]">Track online and cash-on-delivery orders, confirm payment and move each order through fulfilment.</p>
          </div>
          {data && (
            <div className="flex items-center gap-2 rounded-full border border-[#d6e5d5] bg-white px-4 py-2 text-[12px] font-bold text-[#183d28]">
              <ShoppingBag aria-hidden="true" size={15} />
              <span>{data.total} {data.total === 1 ? "order" : "orders"}</span>
            </div>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative min-w-[220px] flex-1">
            <Search aria-hidden="true" className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#66816c]" size={15} />
            <input
              aria-label="Search orders"
              className="h-[42px] w-full rounded-xl border border-[#d6e2d5] bg-white pl-10 pr-4 text-[12.5px] font-semibold text-[#173020] focus:border-[#39754d] focus:outline-none"
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") { setSearch(query); setPage(1); } }}
              placeholder="Search order ID, name, phone or email…"
              value={query}
            />
          </div>
          <select
            aria-label="Filter by order status"
            className="h-[42px] rounded-xl border border-[#d6e2d5] bg-white px-3 text-[12px] font-bold text-[#24452f]"
            onChange={(e) => { setStatus(e.target.value); setPage(1); }}
            value={status}
          >
            <option value="all">All statuses</option>
            {statuses.map((value) => <option key={value} value={value}>{statusLabel(value)}</option>)}
          </select>
          <button className="h-[42px] rounded-full bg-[#193f2b] px-4 text-[12px] font-extrabold text-white" onClick={() => { setSearch(query); setPage(1); }} type="button">Search</button>
        </div>
      </div>

      {notice && <p aria-live="polite" className="mt-4 rounded-xl bg-[#e4f1e1] p-3.5 text-[12px] font-semibold text-[#2e5c3c]">{notice}</p>}
      {error && <p className="mt-4 rounded-xl bg-red-50 p-3.5 text-[12px] font-semibold text-red-800" role="alert">{error}</p>}

      <div className="mt-5 grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(380px,1.05fr)]">
        <div className="space-y-2.5">
          {data?.items?.map((item) => (
            <div
              className={`flex items-center gap-2 rounded-2xl border p-3 transition-all ${order?.orderId === item.orderId ? "border-[#4b8a5b] bg-[#edf6eb] shadow-sm" : "border-[#deebde] bg-white hover:border-[#94b999]"}`}
              key={item.orderId}
            >
              <button
                className="flex min-w-0 flex-1 flex-wrap items-center gap-3 rounded-xl px-1 py-1 text-left"
                onClick={() => choose(item.orderId)}
                type="button"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#e3efe2] text-[#174129]"><PackageCheck size={17} /></span>
                <span className="min-w-0 flex-1">
                  <strong className="block truncate text-[13px] font-extrabold text-[#162d1e]">{item.orderId}</strong>
                  <span className="mt-0.5 block truncate text-[11.5px] text-[#5f7864]">{item.address?.name} · {item.address?.phone}</span>
                  <small className="mt-0.5 block text-[10.5px] text-[#6a806f]">{formatDate(item.createdAt)} · {item.items?.length || 0} {item.items?.length === 1 ? "item" : "items"} · {item.paymentMethod?.toUpperCase()}</small>
                </span>
                <span className="text-right">
                  <strong className="block text-[12.5px]">{formatINR(item.invoice?.totalPaise ?? item.totalPaise)}</strong>
                  <span className={`mt-1 inline-block rounded-full px-2 py-0.5 text-[9.5px] font-extrabold ${tone[item.status] || tone.placed}`}>{statusLabel(item.status)}</span>
                </span>
                <ArrowUpRight aria-hidden="true" className="shrink-0 text-[#497556]" size={16} />
              </button>
              <button
                aria-label={`Open invoice for ${item.orderId}`}
                className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-[#c7d9c6] bg-white text-[#173d28] transition hover:bg-[#eef5ec]"
                onClick={() => setInvoiceOrder(item)}
                title="View / edit invoice"
                type="button"
              >
                <FileText aria-hidden="true" size={15} />
              </button>
            </div>
          ))}
          {!data && <p className="text-[12px]">Loading orders…</p>}
          {data && !data.items.length && <p className="rounded-xl bg-white p-6 text-[12px] text-[#566e5c]">No orders match these filters yet.</p>}
        </div>

        <aside className="admin-aside rounded-[18px] border border-[#deebde] bg-white p-6">
          {!order ? (
            <div className="py-8 text-center">
              <p className="text-[13px] font-bold text-[#35543e]">Select an order</p>
              <p className="mt-1 text-[11.5px] text-[#5b7561]">Choose an order on the left to see items, delivery details and fulfilment actions.</p>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[#e8efe7] pb-4">
                <div>
                  <h2 className="text-[20px] font-extrabold tracking-[-.04em] text-[#152d1d]">{order.orderId}</h2>
                  <p className="mt-1 text-[11px] text-[#607665]">{formatDate(order.createdAt)} · {(order.items || []).length} {(order.items || []).length === 1 ? "item" : "items"}</p>
                </div>
                <span className={`rounded-full px-2.5 py-1 text-[10px] font-extrabold ${tone[order.status] || tone.placed}`}>{statusLabel(order.status)}</span>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-2.5 text-[11.5px]">
                <div className="rounded-xl bg-[#f7faf6] p-3"><span className="block text-[10px] font-bold text-[#5a725f]">Total</span><strong className="mt-1 block text-[17px] font-extrabold">{formatINR(order.totalPaise)}</strong></div>
                <div className="rounded-xl bg-[#f7faf6] p-3"><span className="block text-[10px] font-bold text-[#5a725f]">Payment</span><strong className="mt-1 block text-[12px] font-extrabold">{order.paymentMethod === "cod" ? "COD" : "Online"} · {statusLabel(order.paymentStatus)}</strong></div>
              </div>

              <h3 className="mt-5 text-[13px] font-extrabold">Items</h3>
              <ul className="mt-2 divide-y divide-[#e8efe7]">
                {(order.items || []).map((item) => (
                  <li className="flex items-center justify-between gap-3 py-2.5 text-[11.5px]" key={`${item.productId}-${item.sku}`}>
                    <span className="min-w-0"><strong className="block truncate">{item.name}</strong><small className="text-[#64796a]">{item.sku} · Qty {item.quantity}</small></span>
                    <strong className="shrink-0">{formatINR(item.totalPaise)}</strong>
                  </li>
                ))}
              </ul>

              <h3 className="mt-4 flex items-center gap-1.5 text-[13px] font-extrabold"><MapPin size={14} /> Delivery</h3>
              <address className="mt-1.5 text-[11.5px] not-italic leading-relaxed text-[#4c6553]">
                <strong className="text-[#173021]">{order.address?.name}</strong> · {order.address?.phone}<br />
                {order.address?.line1}{order.address?.line2 ? `, ${order.address.line2}` : ""}<br />
                {order.address?.city}, {order.address?.state} {order.address?.pincode}
                {order.notes ? <span className="mt-1 block text-[#6a7f6e]">Note: {order.notes}</span> : null}
              </address>

              <div className="mt-5 flex flex-wrap items-center gap-2">
                <select
                  aria-label="Update order status"
                  className="h-[38px] rounded-full border border-[#c7d9c6] bg-white px-3 text-[11.5px] font-bold"
                  disabled={busy}
                  onChange={(e) => {
                    const nextStatus = e.target.value;
                    if (nextStatus === "cancelled") {
                      setCancelPreset(CANCEL_REASONS[0]);
                      setCustomReason("");
                      setCancelModal(true);
                      return;
                    }
                    run(`/api/admin/orders/${encodeURIComponent(order.orderId)}/status`, "PATCH", { status: nextStatus }, `Order moved to ${statusLabel(nextStatus)}.`);
                  }}
                  value={order.status}
                >
                  {statuses.map((value) => <option key={value} value={value}>{statusLabel(value)}</option>)}
                </select>
                {order.paymentStatus !== "paid" && order.status !== "cancelled" && (
                  <button className="inline-flex h-[38px] items-center gap-1.5 rounded-full bg-[#193f2b] px-3.5 text-[11px] font-extrabold text-white disabled:opacity-55" disabled={busy} onClick={() => run(`/api/admin/orders/${encodeURIComponent(order.orderId)}/paid`, "PATCH", {}, "Payment recorded.")} type="button">
                    <Banknote size={13} /> Mark paid
                  </button>
                )}
                {order.paymentStatus === "paid" && (
                  <button className="inline-flex h-[38px] items-center gap-1.5 rounded-full border border-[#d5c3a5] px-3.5 text-[11px] font-extrabold text-[#8a5713] disabled:opacity-55" disabled={busy} onClick={() => run(`/api/admin/orders/${encodeURIComponent(order.orderId)}/refund`, "PATCH", {}, "Refund recorded.")} type="button">
                    <RotateCcw size={13} /> Mark refunded
                  </button>
                )}
                {order.paymentStatus === "paid" && <span className="inline-flex items-center gap-1 text-[10.5px] font-extrabold text-[#1d6338]"><CheckCircle2 size={13} /> Paid</span>}
                <button
                  className="inline-flex h-[38px] items-center gap-1.5 rounded-full border border-[#c7d9c6] bg-white px-3.5 text-[11px] font-extrabold text-[#173d28] hover:bg-[#eef5ec]"
                  onClick={() => setInvoiceOrder(order)}
                  type="button"
                >
                  <FileText size={13} /> View invoice
                </button>
              </div>

              <h3 className="mt-5 text-[13px] font-extrabold">Timeline</h3>
              <ol className="mt-2 space-y-2">
                {(order.history || []).map((step, index) => (
                  <li className="rounded-lg bg-[#f7faf6] px-3 py-2 text-[10.5px]" key={`${step.status}-${index}`}>
                    <strong className="font-extrabold text-[#20392a]">{statusLabel(step.status)}</strong>
                    <span className="text-[#607665]"> · {formatDate(step.at)} · {step.actor}{step.note ? ` · ${step.note}` : ""}</span>
                  </li>
                ))}
              </ol>
            </>
          )}
        </aside>
      </div>

      {data?.pages > 1 && (
        <div className="mt-5 flex items-center justify-center gap-3 text-[12px] font-bold">
          <button className="rounded-full border border-[#c3d6c3] bg-white px-3.5 py-1.5 disabled:opacity-45" disabled={page === 1} onClick={() => setPage(page - 1)} type="button">Previous</button>
          <span>Page {page} / {data.pages}</span>
          <button className="rounded-full border border-[#c3d6c3] bg-white px-3.5 py-1.5 disabled:opacity-45" disabled={page === data.pages} onClick={() => setPage(page + 1)} type="button">Next</button>
        </div>
      )}
      <InvoiceModal
        editable
        onClose={() => setInvoiceOrder(null)}
        onUpdated={(updated) => {
          setInvoiceOrder(updated);
          setSelected((prev) => (prev ? { order: updated } : prev));
          load();
        }}
        order={invoiceOrder}
      />
      {cancelModal && order && (
        <div
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
          onClick={(e) => {
            if (e.target === e.currentTarget && !busy) setCancelModal(false);
          }}
          role="dialog"
        >
          <div className="w-full max-w-[460px] rounded-2xl border border-[#d6e4d5] bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[10px] font-extrabold uppercase tracking-[.14em] text-[#8c2f27]">
                  Cancel order
                </p>
                <h2 className="mt-1 text-[18px] font-extrabold text-[#152d1d]">
                  Why is {order.orderId} being cancelled?
                </h2>
              </div>
              <button
                aria-label="Close cancel modal"
                className="grid h-8 w-8 place-items-center rounded-full bg-[#f3f6f2] text-[#284430] hover:bg-[#e5ede4]"
                disabled={busy}
                onClick={() => setCancelModal(false)}
                type="button"
              >
                <X size={15} />
              </button>
            </div>

            <div className="mt-4 space-y-2">
              {CANCEL_REASONS.map((reason) => (
                <label
                  className={`flex cursor-pointer items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-[12.5px] font-bold transition ${
                    cancelPreset === reason
                      ? "border-[#8c2f27] bg-[#fdf4f3] text-[#6d201a]"
                      : "border-[#e0ebe0] bg-white text-[#233d2b] hover:bg-[#f7faf6]"
                  }`}
                  key={reason}
                >
                  <input
                    checked={cancelPreset === reason}
                    className="accent-[#8c2f27]"
                    name="cancel-reason"
                    onChange={() => setCancelPreset(reason)}
                    type="radio"
                    value={reason}
                  />
                  <span>{reason}</span>
                </label>
              ))}
              <label
                className={`flex cursor-pointer items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-[12.5px] font-bold transition ${
                  cancelPreset === "custom"
                    ? "border-[#8c2f27] bg-[#fdf4f3] text-[#6d201a]"
                    : "border-[#e0ebe0] bg-white text-[#233d2b] hover:bg-[#f7faf6]"
                }`}
              >
                <input
                  checked={cancelPreset === "custom"}
                  className="accent-[#8c2f27]"
                  name="cancel-reason"
                  onChange={() => setCancelPreset("custom")}
                  type="radio"
                  value="custom"
                />
                <span>Custom reason</span>
              </label>
            </div>

            <div className="mt-3">
              <label
                className="block text-[11.5px] font-bold text-[#385340]"
                htmlFor="custom-cancel-reason"
              >
                Custom cancellation note {cancelPreset === "custom" ? "(required)" : "(optional)"}
              </label>
              <input
                className="mt-1.5 h-[42px] w-full rounded-xl border border-[#d6e2d5] bg-white px-3 text-[12.5px] font-semibold text-[#173020] focus:border-[#8c2f27] focus:outline-none"
                id="custom-cancel-reason"
                maxLength={280}
                onChange={(e) => {
                  setCustomReason(e.target.value);
                  if (e.target.value.trim()) setCancelPreset("custom");
                }}
                placeholder="Type a custom reason to notify the customer…"
                type="text"
                value={customReason}
              />
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                className="h-[40px] rounded-full border border-[#d6e2d5] bg-white px-4 text-[12px] font-bold text-[#2b4934] hover:bg-[#f4f8f3]"
                disabled={busy}
                onClick={() => setCancelModal(false)}
                type="button"
              >
                Keep order
              </button>
              <button
                className="h-[40px] rounded-full bg-[#8c2f27] px-5 text-[12px] font-extrabold text-white hover:bg-[#73241d] disabled:opacity-55"
                disabled={busy || (cancelPreset === "custom" && !customReason.trim())}
                onClick={async () => {
                  const finalReason =
                    cancelPreset === "custom"
                      ? customReason.trim()
                      : customReason.trim() || cancelPreset;
                  await run(
                    `/api/admin/orders/${encodeURIComponent(order.orderId)}/status`,
                    "PATCH",
                    { status: "cancelled", reason: finalReason },
                    `Order cancelled (${finalReason}).`,
                  );
                  setCancelModal(false);
                }}
                type="button"
              >
                {busy ? "Cancelling…" : "Confirm cancellation"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
