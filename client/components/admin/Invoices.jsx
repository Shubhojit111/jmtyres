"use client";
import { useEffect, useState } from "react";
import { FileText, Printer, Search } from "lucide-react";
import { api } from "./api";
import { formatDate, formatINR, statusLabel } from "@/lib/data/money";
import InvoiceModal from "@/components/ui/InvoiceModal";

const payTone = {
  paid: "bg-[#e3f1e5] text-[#1f5a34]",
  cod_pending: "bg-[#fdf0d8] text-[#8a5a10]",
  pending: "bg-[#fdf0d8] text-[#8a5a10]",
  failed: "bg-[#f9e4e1] text-[#9a3f34]",
  refunded: "bg-[#eef2ec] text-[#4c6353]",
};

export default function AdminInvoices() {
  const [data, setData] = useState(null);
  const [page, setPage] = useState(1);
  const [paymentStatus, setPaymentStatus] = useState("all");
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");
  const [activeInvoice, setActiveInvoice] = useState(null);

  async function load(nextPage = page) {
    setError("");
    try {
      const params = new URLSearchParams({ page: String(nextPage) });
      if (paymentStatus !== "all") params.set("paymentStatus", paymentStatus);
      if (search) params.set("q", search);
      setData(await api(`/api/admin/invoices?${params}`));
    } catch (e) {
      setError(e.message);
    }
  }

  useEffect(() => {
    load();
  }, [page, paymentStatus, search]);

  const summary = data?.summary || {
    totalCount: 0,
    paidCount: 0,
    paidTotalPaise: 0,
    pendingTotalPaise: 0,
  };

  return (
    <div>
      <div className="admin-pin space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#3c7650]">
              Billing &amp; Receipts
            </span>
            <h1 className="mt-1 text-[30px] font-extrabold tracking-[-.07em] sm:text-[34px]">
              Invoices
            </h1>
            <p className="mt-1.5 text-[12px] text-[#5e7563]">
              Every order automatically generates an invoice. Preview, print, or
              save PDF copies for customers and records.
            </p>
          </div>
          {data && (
            <div className="flex items-center gap-2 rounded-full border border-[#d6e5d5] bg-white px-4 py-2 text-[12px] font-bold text-[#183d28]">
              <FileText aria-hidden="true" size={15} />
              <span>
                {data.total} {data.total === 1 ? "invoice" : "invoices"}
              </span>
            </div>
          )}
        </div>

        {/* KPI strip */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-2xl border border-[#e3eae0] bg-white px-4 py-3.5">
            <p className="text-[10.5px] font-extrabold uppercase tracking-wider text-[#5c6d60]">
              Active Invoices
            </p>
            <p className="mt-1 text-2xl font-extrabold tabular-nums text-[#143b27]">
              {summary.totalCount}
            </p>
            <p className="text-[11px] text-[#5c6d60]">
              {summary.paidCount} paid orders
            </p>
          </div>
          <div className="rounded-2xl border border-[#e3eae0] bg-white px-4 py-3.5">
            <p className="text-[10.5px] font-extrabold uppercase tracking-wider text-[#1d5e37]">
              Paid Invoiced Value
            </p>
            <p className="mt-1 text-2xl font-extrabold tabular-nums text-[#1d5e37]">
              {formatINR(summary.paidTotalPaise)}
            </p>
            <p className="text-[11px] text-[#5c6d60]">Settled online or COD</p>
          </div>
          <div className="rounded-2xl border border-[#e3eae0] bg-white px-4 py-3.5">
            <p className="text-[10.5px] font-extrabold uppercase tracking-wider text-amber-800">
              Pending / COD Collection
            </p>
            <p className="mt-1 text-2xl font-extrabold tabular-nums text-amber-800">
              {formatINR(summary.pendingTotalPaise)}
            </p>
            <p className="text-[11px] text-[#5c6d60]">Awaiting payment</p>
          </div>
        </div>

        {/* Search & Filter */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative min-w-[220px] flex-1">
            <Search
              aria-hidden="true"
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#66816c]"
              size={15}
            />
            <input
              aria-label="Search invoices"
              className="h-[42px] w-full rounded-xl border border-[#d6e2d5] bg-white pl-10 pr-4 text-[12.5px] font-semibold text-[#173020] focus:border-[#39754d] focus:outline-none"
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  setSearch(query);
                  setPage(1);
                }
              }}
              placeholder="Search invoice #, order ID, customer name or phone…"
              value={query}
            />
          </div>
          <select
            aria-label="Filter by payment status"
            className="h-[42px] rounded-xl border border-[#d6e2d5] bg-white px-3 text-[12px] font-bold text-[#24452f]"
            onChange={(e) => {
              setPaymentStatus(e.target.value);
              setPage(1);
            }}
            value={paymentStatus}
          >
            <option value="all">All payment statuses</option>
            <option value="paid">Paid</option>
            <option value="cod_pending">COD Pending</option>
            <option value="pending">Online Pending</option>
            <option value="refunded">Refunded</option>
          </select>
          <button
            className="h-[42px] rounded-full bg-[#193f2b] px-4 text-[12px] font-extrabold text-white"
            onClick={() => {
              setSearch(query);
              setPage(1);
            }}
            type="button"
          >
            Search
          </button>
        </div>
      </div>

      {error && (
        <p
          className="mt-4 rounded-xl bg-red-50 p-3.5 text-[12px] font-semibold text-red-800"
          role="alert"
        >
          {error}
        </p>
      )}

      {/* Table */}
      <div className="mt-5 overflow-hidden rounded-[18px] border border-[#deebde] bg-white">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-[12.5px]">
            <thead>
              <tr className="border-b border-[#e5ede4] bg-[#f7faf6] text-[10.5px] font-extrabold uppercase tracking-wider text-[#4b6752]">
                <th className="px-4 py-3">Invoice #</th>
                <th className="px-4 py-3">Order ID</th>
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Payment</th>
                <th className="px-4 py-3 text-right">Amount</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#edf2ec]">
              {(data?.items || []).map((inv) => {
                const doc = inv.invoice || {};
                const billed = doc.billedTo || inv.address || {};
                return (
                <tr className="hover:bg-[#fafcf9]" key={inv.orderId}>
                  <td className="px-4 py-3">
                    <span className="block font-extrabold text-[#143b27]">
                      {doc.number || inv.invoiceNumber}
                    </span>
                    {doc.customised && (
                      <span className="mt-0.5 inline-block rounded-full bg-[#eef4ec] px-2 py-0.5 text-[9.5px] font-extrabold uppercase tracking-wide text-[#4b6d55]">
                        Edited
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 font-semibold text-[#47604e]">
                    {inv.orderId}
                  </td>
                  <td className="px-4 py-3">
                    <strong className="block font-bold text-[#172f20]">
                      {billed.name}
                    </strong>
                    <span className="text-[11px] text-[#607765]">
                      {billed.phone}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-[11.5px] text-[#556d5b]">
                    {formatDate(doc.date || inv.invoiceDate || inv.createdAt)}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-block rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase ${
                        payTone[inv.paymentStatus] || payTone.pending
                      }`}
                    >
                      {statusLabel(inv.paymentStatus)}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right font-extrabold tabular-nums text-[#143b27]">
                    {formatINR(doc.totalPaise ?? inv.totalPaise)}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full border border-[#c7d9c6] bg-white px-3.5 text-[11.5px] font-extrabold text-[#173d28] transition hover:bg-[#eef5ec]"
                      onClick={() => setActiveInvoice(inv)}
                      type="button"
                    >
                      <Printer aria-hidden="true" size={13} />
                      View / Edit
                    </button>
                  </td>
                </tr>
                );
              })}
              {!data && (
                <tr>
                  <td className="px-4 py-6 text-[12px] text-[#5b7361]" colSpan={7}>
                    Loading invoices…
                  </td>
                </tr>
              )}
              {data && !data.items.length && (
                <tr>
                  <td className="px-4 py-8 text-center text-[12.5px] text-[#5b7361]" colSpan={7}>
                    No invoices match these filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {data?.pages > 1 && (
        <div className="mt-5 flex items-center justify-center gap-3 text-[12px] font-bold">
          <button
            className="rounded-full border border-[#c3d6c3] bg-white px-3.5 py-1.5 disabled:opacity-45"
            disabled={page === 1}
            onClick={() => setPage(page - 1)}
            type="button"
          >
            Previous
          </button>
          <span>
            Page {page} / {data.pages}
          </span>
          <button
            className="rounded-full border border-[#c3d6c3] bg-white px-3.5 py-1.5 disabled:opacity-45"
            disabled={page === data.pages}
            onClick={() => setPage(page + 1)}
            type="button"
          >
            Next
          </button>
        </div>
      )}

      <InvoiceModal
        editable
        onClose={() => setActiveInvoice(null)}
        onUpdated={(updated) => {
          setActiveInvoice(updated);
          load();
        }}
        order={activeInvoice}
      />
    </div>
  );
}
