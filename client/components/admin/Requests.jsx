"use client";
import { useEffect, useState } from "react";
import { ArrowUpRight, Check, Search } from "lucide-react";
import { formatDate, formatINR, statusLabel } from "@/lib/data/money";
import { api, buttonClass, inputClass } from "./api";
import { useAdminPinOffset } from "./useAdminPinOffset";
export default function AdminRequests() {
  const [data, setData] = useState(null),
    [selected, setSelected] = useState(null),
    [status, setStatus] = useState("all"),
    [query, setQuery] = useState(""),
    [page, setPage] = useState(1),
    [paymentType, setPaymentType] = useState("full"),
    [advance, setAdvance] = useState(""),
    [reason, setReason] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [notice, setNotice] = useState("");
  const load = async (next = page, s = status, q = query) => {
    try {
      setData(
        await api(
          `/api/admin/requests?page=${next}&status=${encodeURIComponent(s)}&q=${encodeURIComponent(q)}`,
        ),
      );
    } catch (e) {
      setError(e.message);
    }
  };
  const choose = async (id) => {
    try {
      setSelected(
        (await api(`/api/admin/requests/${encodeURIComponent(id)}`)).request,
      );
      setError("");
    } catch (e) {
      setError(e.message);
    }
  };
  useEffect(() => {
    const search = new URLSearchParams(window.location.search);
    const value = search.get("status");
    if (value) {
      setStatus(value);
      load(1, value, "");
    } else load();
    const code = search.get("request");
    if (code) choose(code);
  }, []);
  async function action(type, body) {
    if (!selected) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const d = await api(
        `/api/admin/requests/${encodeURIComponent(selected.requestId)}/${type}`,
        "PATCH",
        body,
      );
      setNotice(
        `Request ${selected.requestId} ${type === "approve" ? "approved and stock reserved" : type === "cancel" ? "cancelled and reserved stock restored" : type === "complete" ? "completed" : "rejected"}.`,
      );
      setSelected(
        (await api(`/api/admin/requests/${selected.requestId}`)).request,
      );
      await load();
      setReason("");
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  const pinRef = useAdminPinOffset();
  return (
    <div>
      <div className="admin-pin space-y-4" ref={pinRef}>
        <div>
          <span className="text-[10px] font-extrabold uppercase tracking-wide text-[#3e7750]">
            Owner approval workflow
          </span>
          <h2 className="mt-1 text-[30px] font-extrabold tracking-[-.07em]">
            Purchase requests
          </h2>
          <p className="mt-2 text-[12px] leading-relaxed text-[#5c7562]">
            Stock is checked and reserved atomically on approval. Approved requests
            do not expire; cancellation/restock is explicit.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-[#e0eae0] bg-white p-3.5">
          <div className="relative min-w-[220px] flex-1">
            <Search
              aria-hidden="true"
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#66816c]"
              size={15}
            />
            <input
              aria-label="Search requests by ID, customer name or phone"
              className="h-[40px] w-full rounded-xl border border-[#d6e2d5] bg-[#f9fbf8] pl-10 pr-4 text-[12px] font-semibold text-[#173020] focus:border-[#39754d] focus:bg-white focus:outline-none"
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  setPage(1);
                  load(1, status, e.currentTarget.value);
                }
              }}
              placeholder="Search JM-... request ID, customer name or phone…"
              value={query}
            />
          </div>
          <button
            className={`${buttonClass} h-[40px]`}
            onClick={() => {
              setPage(1);
              load(1, status, query);
            }}
            type="button"
          >
            Search
          </button>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {[
            "all",
            "pending",
            "awaiting_payment",
            "paid",
            "completed",
            "rejected",
            "cancelled",
          ].map((x) => (
            <button
              className={`rounded-full border px-3.5 py-1.5 text-[11px] font-bold transition-colors ${
                status === x
                  ? "border-[#163d28] bg-[#163d28] text-white"
                  : "border-[#dbe6da] bg-white text-[#486250] hover:bg-[#f0f5ef]"
              }`}
              key={x}
              onClick={() => {
                setStatus(x);
                setPage(1);
                load(1, x, query);
              }}
              type="button"
            >
              {x === "all" ? "All requests" : statusLabel(x)}
            </button>
          ))}
        </div>
      </div>
      {notice && (
        <p
          className="mt-4 rounded-lg bg-[#e6f3e4] p-3 text-[12px] text-[#2f6140]"
          role="status"
        >
          {notice}
        </p>
      )}
      {error && (
        <p
          className="mt-4 rounded-lg bg-red-50 p-3 text-[12px] text-red-800"
          role="alert"
        >
          {error}
        </p>
      )}
      <div className="mt-5 grid items-start gap-5 xl:grid-cols-[minmax(0,.95fr)_minmax(360px,1.05fr)]">
        <div>
          <div className="space-y-2">
            {data?.items?.map((r) => (
              <button
                aria-pressed={selected?.requestId === r.requestId}
                className={`w-full rounded-xl border p-4 text-left hover:border-[#91b695] ${selected?.requestId === r.requestId ? "border-[#5d9566] bg-[#eef6eb]" : "border-[#e0eae0] bg-[#f9fbf8]"}`}
                key={r.id}
                onClick={() => choose(r.requestId)}
                type="button"
              >
                <span className="flex justify-between gap-2 text-[12px] font-extrabold">
                  <span>{r.requestId}</span>
                  <span>{statusLabel(r.status)}</span>
                </span>
                <span className="mt-1 block text-[12px]">
                  {r.customerSnapshot?.name} · {r.productSnapshot?.name}
                </span>
                <small className="mt-1 block text-[11px] text-[#657b69]">
                  Qty {r.quantity} · {formatINR(r.totalPaise)} ·{" "}
                  {formatDate(r.createdAt)}
                  {r.isDemo ? " · DEMO" : ""}
                </small>
              </button>
            ))}
            {data && !data.items.length && (
              <p className="rounded-xl bg-[#f5f9f3] p-6 text-[12px]">
                No matching requests.
              </p>
            )}
            {!data && <p className="p-5 text-[12px]">Loading requests…</p>}
          </div>
          {data?.pages > 1 && (
            <div className="mt-4 flex gap-3 text-[11px]">
              <button
                disabled={page === 1}
                onClick={() => {
                  setPage(page - 1);
                  load(page - 1);
                }}
                type="button"
              >
                Previous
              </button>
              Page {page} / {data.pages}
              <button
                disabled={page === data.pages}
                onClick={() => {
                  setPage(page + 1);
                  load(page + 1);
                }}
                type="button"
              >
                Next
              </button>
            </div>
          )}
        </div>
        <div className="admin-aside min-w-0 rounded-[16px] border border-[#dde9dd] bg-white p-5">
          {!selected ? (
            <p className="text-[12px] text-[#58715d]">
              Select a purchase request to review the customer, stock, payment
              and history.
            </p>
          ) : (
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-[18px] font-extrabold">
                  {selected.requestId}
                </h3>
                <span className="rounded-full bg-[#e4eee2] px-3 py-1 text-[10px] font-bold">
                  {statusLabel(selected.status)}
                </span>
              </div>
              {selected.isDemo && (
                <p className="mt-3 rounded-lg bg-[#e7f2e3] p-3 text-[11px] font-bold">
                  DEMO request, fictional stock/price. Payment simulation only.
                </p>
              )}
              <dl className="mt-4 divide-y divide-[#dfe9df] text-[12px]">
                {[
                  [
                    "Customer",
                    `${selected.customerSnapshot.name} · ${selected.customerSnapshot.email}`,
                  ],
                  ["Phone", selected.phone],
                  [
                    "Product",
                    `${selected.productSnapshot.name} · ${selected.productSnapshot.sku}`,
                  ],
                  ["Quantity", selected.quantity],
                  [
                    "Price snapshot",
                    formatINR(selected.productSnapshot.pricePaise),
                  ],
                  ["Total", formatINR(selected.totalPaise)],
                  ["Preference", selected.fulfillment],
                  ["Customer note", selected.message || "—"],
                  [
                    "Payment",
                    `${statusLabel(selected.paymentStatus)} · ${formatINR(selected.paidPaise)} paid`,
                  ],
                  ["Reserved stock", selected.reservedQty],
                ].map(([key, value]) => (
                  <div className="flex justify-between gap-3 py-2.5" key={key}>
                    <dt className="shrink-0 text-[#627968]">{key}</dt>
                    <dd className="min-w-0 break-words text-right font-bold">
                      {value}
                    </dd>
                  </div>
                ))}
              </dl>
              {selected.status === "pending" && (
                <div className="mt-5 space-y-3 rounded-xl bg-white p-4">
                  <h4 className="text-[14px] font-extrabold">
                    Approve or reject
                  </h4>
                  <label className="block text-[11px] font-bold">
                    Payment requirement
                    <select
                      className={inputClass}
                      onChange={(e) => setPaymentType(e.target.value)}
                      value={paymentType}
                    >
                      <option value="full">Full payment</option>
                      <option value="advance">Advance payment</option>
                    </select>
                  </label>
                  {paymentType === "advance" && (
                    <label className="block text-[11px] font-bold">
                      Advance amount (₹)
                      <input
                        className={inputClass}
                        max={(selected.totalPaise - 1) / 100}
                        min="1"
                        onChange={(e) => setAdvance(e.target.value)}
                        step="0.01"
                        type="number"
                        value={advance}
                      />
                    </label>
                  )}
                  <button
                    className={buttonClass}
                    disabled={busy}
                    onClick={() =>
                      action(
                        "approve",
                        paymentType === "full"
                          ? { paymentType: "full" }
                          : {
                              paymentType: "advance",
                              advancePaise: Math.round(Number(advance) * 100),
                            },
                      )
                    }
                    type="button"
                  >
                    <Check size={15} aria-hidden="true" />
                    Approve and reserve stock
                  </button>
                  <label className="block text-[11px] font-bold">
                    Rejection reason
                    <textarea
                      className={`${inputClass} min-h-16 py-2`}
                      onChange={(e) => setReason(e.target.value)}
                      placeholder="Explain why the request cannot be fulfilled"
                      value={reason}
                    />
                  </label>
                  <button
                    className="rounded-full border border-[#dcbcb6] px-4 py-2 text-[11px] font-bold text-red-800 disabled:opacity-50"
                    disabled={busy || !reason.trim()}
                    onClick={() => action("reject", { reason })}
                    type="button"
                  >
                    Reject with reason
                  </button>
                </div>
              )}
              {["pending", "awaiting_payment"].includes(selected.status) && (
                <div className="mt-4 rounded-xl bg-white p-4">
                  <h4 className="text-[13px] font-extrabold">
                    Explicit cancellation / restock
                  </h4>
                  <p className="mt-1 text-[11px] text-[#617868]">
                    Paid or partially paid requests cannot be cancelled until a
                    separate refund is resolved.
                  </p>
                  <label className="mt-3 block text-[11px] font-bold">
                    Cancellation reason
                    <input
                      className={inputClass}
                      onChange={(e) => setReason(e.target.value)}
                      value={reason}
                    />
                  </label>
                  <button
                    className="mt-3 rounded-full border border-[#b7cbb9] px-4 py-2 text-[11px] font-bold disabled:opacity-50"
                    disabled={busy || !reason.trim() || selected.paidPaise > 0}
                    onClick={() => action("cancel", { reason })}
                    type="button"
                  >
                    Cancel{" "}
                    {selected.reservedQty > 0
                      ? `and restore ${selected.reservedQty} units`
                      : "pending request"}
                  </button>
                </div>
              )}
              {["paid", "awaiting_payment"].includes(selected.status) &&
                ["successful", "partially_paid"].includes(
                  selected.paymentStatus,
                ) && (
                  <div className="mt-4 rounded-xl bg-white p-4">
                    <h4 className="text-[13px] font-extrabold">
                      Complete the request
                    </h4>
                    <p className="mt-2 text-[11px]">
                      Remaining balance{" "}
                      {formatINR(selected.totalPaise - selected.paidPaise)} must
                      be recorded as collected offline to complete an advance
                      order.
                    </p>
                    <button
                      className="mt-3 rounded-full bg-[#173e2a] px-4 py-2 text-[11px] font-bold text-white"
                      disabled={busy}
                      onClick={() => {
                        const sum = selected.totalPaise - selected.paidPaise;
                        if (
                          window.confirm(
                            `Confirm ${formatINR(sum)} was collected offline and mark completed?`,
                          )
                        )
                          action("complete", { offlineBalancePaidPaise: sum });
                      }}
                      type="button"
                    >
                      Confirm collection & complete
                    </button>
                  </div>
                )}
              <h4 className="mt-5 text-[13px] font-extrabold">
                Status history
              </h4>
              <ul className="mt-2 space-y-2 text-[11px]">
                {(selected.history || []).map((h, i) => (
                  <li className="border-l-2 border-[#aac9aa] pl-3" key={i}>
                    {statusLabel(h.status)} · {formatDate(h.at)}
                    {h.note && (
                      <span className="block text-[#63776a]">{h.note}</span>
                    )}
                  </li>
                ))}
              </ul>
              {(selected.payments || []).length > 0 && (
                <>
                  <h4 className="mt-5 text-[13px] font-extrabold">
                    Transactions
                  </h4>
                  <ul className="mt-2 space-y-2 text-[11px]">
                    {(selected.payments || []).map((p) => (
                      <li className="rounded-lg bg-white p-3" key={p.id}>
                        {p.mode.toUpperCase()} · {statusLabel(p.status)} ·{" "}
                        {formatINR(p.amountPaise)}
                        <span className="block text-[#65796a]">
                          {p.gatewayPaymentId || p.gatewayOrderId || p.id}
                        </span>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
