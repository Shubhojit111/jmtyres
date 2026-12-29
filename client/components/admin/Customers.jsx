"use client";
import { useEffect, useMemo, useState } from "react";
import {
  ArrowUpRight,
  Calendar,
  Mail,
  Phone,
  Search,
  ShoppingBag,
  Trash2,
  UserCheck,
} from "lucide-react";
import { api } from "./api";
import { useAdminPinOffset } from "./useAdminPinOffset";
import { formatDate, formatINR, statusLabel } from "@/lib/data/money";

export default function AdminCustomers() {
  const [data, setData] = useState(null);
  const [selected, setSelected] = useState(null);
  const [page, setPage] = useState(1);
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api(`/api/admin/customers?page=${page}`)
      .then(setData)
      .catch((e) => setError(e.message));
  }, [page]);

  async function choose(id) {
    try {
      setSelected(await api(`/api/admin/customers/${id}`));
    } catch (e) {
      setError(e.message);
    }
  }

  async function removeCustomer() {
    if (!selected) return;
    const { user } = selected;
    if (!window.confirm(`Delete ${user.name} (${user.email})? This removes the login account and signs them out everywhere. Past orders stay for accounting.`)) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const result = await api(`/api/admin/customers/${user.id}`, "DELETE");
      setData((prev) => prev ? { ...prev, items: prev.items.filter((item) => item.id !== user.id), total: Math.max(0, (prev.total || 1) - 1) } : prev);
      setSelected(null);
      setNotice(`Customer deleted. ${result.sessionsRemoved || 0} active session${result.sessionsRemoved === 1 ? "" : "s"} revoked.`);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  const filtered = useMemo(() => {
    const items = data?.items || [];
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (u) =>
        u.name?.toLowerCase().includes(q) ||
        u.email?.toLowerCase().includes(q) ||
        u.phone?.toLowerCase().includes(q),
    );
  }, [data, query]);

  const totalSpent = useMemo(() => {
    if (!selected?.requests?.length) return 0;
    return selected.requests.reduce((sum, r) => sum + (r.totalPaise || 0), 0);
  }, [selected]);

  const orderSpent = useMemo(() => {
    if (!selected?.orders?.length) return 0;
    return selected.orders.reduce((sum, o) => sum + (o.totalPaise || 0), 0);
  }, [selected]);

  const initials = (name = "?") =>
    name
      .trim()
      .split(/\s+/)
      .map((w) => w[0])
      .slice(0, 2)
      .join("")
      .toUpperCase();

  const pinRef = useAdminPinOffset();
  return (
    <div>
      <div className="admin-pin space-y-3" ref={pinRef}>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#3c7650]">
              Customer directory
            </span>
            <h1 className="mt-1 text-[30px] font-extrabold tracking-[-.07em] sm:text-[34px]">
              Customers
            </h1>
            <p className="mt-1.5 text-[12px] text-[#5e7563]">
              View registered customer profiles and inspect their purchase request
              history.
            </p>
          </div>
          {data && (
            <div className="flex items-center gap-2 rounded-full border border-[#d6e5d5] bg-white px-4 py-2 text-[12px] font-bold text-[#183d28]">
              <UserCheck aria-hidden="true" size={15} />
              <span>{data.total ?? data.items.length} registered</span>
            </div>
          )}
        </div>
        <div className="relative max-w-[420px]">
          <Search
            aria-hidden="true"
            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#66816c]"
            size={15}
          />
          <input
            aria-label="Filter customers"
            className="h-[42px] w-full rounded-xl border border-[#d6e2d5] bg-white pl-10 pr-4 text-[12.5px] font-semibold text-[#173020] focus:border-[#39754d] focus:outline-none"
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter by name, email or phone…"
            value={query}
          />
        </div>
      </div>

      {notice && (
        <p aria-live="polite" className="mt-4 rounded-xl bg-[#e4f1e1] p-3 text-[12px] font-semibold text-[#2e5c3c]">
          {notice}
        </p>
      )}
      {error && (
        <p
          className="mt-4 rounded-xl bg-red-50 p-3 text-[12px] text-red-800"
          role="alert"
        >
          {error}
        </p>
      )}

      <div className="mt-5 grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(340px,1.05fr)]">
        <div className="space-y-2.5">
          {filtered.map((u) => {
            const active = selected?.user?.id === u.id;
            return (
              <button
                className={`flex w-full items-center gap-3.5 rounded-2xl border p-4 text-left transition-all ${
                  active
                    ? "border-[#4b8a5b] bg-[#edf6eb] shadow-sm"
                    : "border-[#deebde] bg-white hover:border-[#94b999]"
                }`}
                key={u.id}
                onClick={() => choose(u.id)}
                type="button"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#e3efe2] text-[12px] font-extrabold text-[#174129]">
                  {initials(u.name)}
                </span>
                <span className="min-w-0 flex-1">
                  <strong className="block truncate text-[13.5px] font-extrabold text-[#162d1e]">
                    {u.name}
                  </strong>
                  <span className="mt-0.5 block truncate text-[11.5px] text-[#5f7864]">
                    {u.email} · {u.phone}
                  </span>
                  <small className="mt-0.5 block text-[10.5px] text-[#6a806f]">
                    Joined {formatDate(u.createdAt)}
                  </small>
                </span>
                <ArrowUpRight
                  aria-hidden="true"
                  className="shrink-0 text-[#497556]"
                  size={16}
                />
              </button>
            );
          })}
          {data && !filtered.length && (
            <p className="rounded-xl bg-white p-6 text-[12px] text-[#566e5c]">
              No matching customer accounts.
            </p>
          )}
          {!data && <p className="text-[12px]">Loading customers…</p>}
        </div>

        <aside className="admin-aside rounded-[18px] border border-[#deebde] bg-white p-6">
          {selected ? (
            <>
              <div className="flex items-center gap-3.5 border-b border-[#e8efe7] pb-4">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#173d28] text-[14px] font-extrabold text-white">
                  {initials(selected.user.name)}
                </span>
                <div className="min-w-0">
                  <h2 className="truncate text-[20px] font-extrabold tracking-[-.04em] text-[#152d1d]">
                    {selected.user.name}
                  </h2>
                  <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-[#607665]">
                    <Calendar aria-hidden="true" size={12} />
                    Member since {formatDate(selected.user.createdAt)}
                  </p>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap gap-2">
                <a
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#f3f8f2] px-3 py-1.5 text-[11.5px] font-bold text-[#225838] hover:bg-[#e5efe3]"
                  href={`mailto:${selected.user.email}`}
                >
                  <Mail aria-hidden="true" size={13} />
                  {selected.user.email}
                </a>
                <a
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#f3f8f2] px-3 py-1.5 text-[11.5px] font-bold text-[#225838] hover:bg-[#e5efe3]"
                  href={`tel:${selected.user.phone}`}
                >
                  <Phone aria-hidden="true" size={13} />
                  {selected.user.phone}
                </a>
              </div>

              <div className="mt-5 grid grid-cols-2 gap-3">
                <div className="rounded-xl bg-[#f7faf6] p-3.5">
                  <span className="text-[10.5px] font-bold text-[#5a725f]">Storefront orders</span>
                  <strong className="mt-1 block text-[22px] font-extrabold text-[#162d1e]">
                    {selected.orders?.length || 0}
                  </strong>
                </div>
                <div className="rounded-xl bg-[#f7faf6] p-3.5">
                  <span className="text-[10.5px] font-bold text-[#5a725f]">Order value</span>
                  <strong className="mt-1 block text-[22px] font-extrabold text-[#162d1e]">
                    {formatINR(orderSpent)}
                  </strong>
                </div>
                <div className="rounded-xl bg-[#f7faf6] p-3.5">
                  <span className="text-[10.5px] font-bold text-[#5a725f]">Purchase requests</span>
                  <strong className="mt-1 block text-[22px] font-extrabold text-[#162d1e]">
                    {selected.requests?.length ?? 0}
                  </strong>
                </div>
                <div className="rounded-xl bg-[#f7faf6] p-3.5">
                  <span className="text-[10.5px] font-bold text-[#5a725f]">Request value</span>
                  <strong className="mt-1 block text-[22px] font-extrabold text-[#162d1e]">
                    {formatINR(totalSpent)}
                  </strong>
                </div>
              </div>

              <h3 className="mt-6 flex items-center gap-2 text-[14px] font-extrabold text-[#183121]">
                <ShoppingBag aria-hidden="true" size={15} />
                Recent requests
              </h3>
              {selected.requests?.length ? (
                <ul className="mt-3 space-y-2">
                  {selected.requests.map((r) => (
                    <li
                      className="flex items-center justify-between gap-3 rounded-xl border border-[#e5ede4] bg-[#fafcfa] p-3 text-[12px]"
                      key={r.requestId}
                    >
                      <div>
                        <a
                          className="font-extrabold text-[#215938] underline"
                          href={`/admin/requests?request=${r.requestId}`}
                        >
                          {r.requestId}
                        </a>
                        <span className="mt-0.5 block text-[11px] text-[#607564]">
                          {formatDate(r.createdAt)}
                        </span>
                      </div>
                      <div className="text-right">
                        <strong className="block font-extrabold">
                          {formatINR(r.totalPaise)}
                        </strong>
                        <span className="inline-block rounded-full bg-[#e9f2e7] px-2 py-0.5 text-[10px] font-bold text-[#255738]">
                          {statusLabel(r.status)}
                        </span>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-3 rounded-xl bg-[#f7faf6] p-4 text-[12px] text-[#637c68]">
                  No purchase requests submitted yet.
                </p>
              )}

              <h3 className="mt-6 flex items-center gap-2 text-[14px] font-extrabold text-[#183121]">
                <ShoppingBag aria-hidden="true" size={15} />
                Recent storefront orders
              </h3>
              {selected.orders?.length ? (
                <ul className="mt-3 space-y-2">
                  {selected.orders.map((o) => (
                    <li className="flex items-center justify-between gap-3 rounded-xl border border-[#e5ede4] bg-[#fafcfa] p-3 text-[12px]" key={o.orderId}>
                      <div>
                        <a className="font-extrabold text-[#215938] underline" href={`/admin/orders?order=${encodeURIComponent(o.orderId)}`}>{o.orderId}</a>
                        <span className="mt-0.5 block text-[11px] text-[#607564]">{formatDate(o.createdAt)} · {o.items} {o.items === 1 ? "item" : "items"}</span>
                      </div>
                      <div className="text-right">
                        <strong className="block font-extrabold">{formatINR(o.totalPaise)}</strong>
                        <span className="inline-block rounded-full bg-[#e9f2e7] px-2 py-0.5 text-[10px] font-bold text-[#255738]">{statusLabel(o.status)} · {o.paymentMethod?.toUpperCase()}</span>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-3 rounded-xl bg-[#f7faf6] p-4 text-[12px] text-[#637c68]">No storefront orders yet.</p>
              )}

              <div className="mt-6 border-t border-[#e8efe7] pt-4">
                <button
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#dabbb5] px-3.5 py-2 text-[11px] font-extrabold text-[#9a3f34] hover:bg-[#fbeeeb] disabled:opacity-55"
                  disabled={busy}
                  onClick={removeCustomer}
                  type="button"
                >
                  <Trash2 aria-hidden="true" size={13} />
                  {busy ? "Deleting…" : "Delete customer account"}
                </button>
                <p className="mt-2 text-[10.5px] leading-relaxed text-[#7a8b7d]">
                  Deletes the login, sessions and reset links. Orders and requests stay on record without an active account.
                </p>
              </div>
            </>
          ) : (
            <div className="py-8 text-center">
              <p className="text-[13px] font-bold text-[#35543e]">
                Select a customer
              </p>
              <p className="mt-1 text-[11.5px] text-[#5b7561]">
                Click any customer on the left to review their contact details
                and purchase request history.
              </p>
            </div>
          )}
        </aside>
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
    </div>
  );
}
