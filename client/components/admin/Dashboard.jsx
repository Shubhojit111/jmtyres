"use client";
import { useEffect, useState } from "react";
import {
  ArrowUpRight,
  BarChart3,
  Boxes,
  CheckCircle2,
  ClipboardList,
  Clock,
  IndianRupee,
  PackageX,
  Plus,
  ShoppingBag,
  TriangleAlert,
  Users,
  XCircle,
} from "lucide-react";
import { formatDate, formatINR, statusLabel } from "@/lib/data/money";

export default function AdminDashboard() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/admin/dashboard", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (d.error) throw Error(d.error);
        setData(d);
      })
      .catch((e) => setError(e.message));
  }, []);

  if (!data)
    return (
      <p
        className="rounded-2xl bg-[#f4f8f2] p-8 text-[13px]"
        role={error ? "alert" : undefined}
      >
        {error || "Loading business overview…"}
      </p>
    );

  const stats = [
    {
      name: "Products",
      count: data.totalProducts,
      href: "/admin/products",
      Icon: Boxes,
      tone: "bg-[#eaf3e8] text-[#1f5936]",
    },
    {
      name: "Customers",
      count: data.totalCustomers,
      href: "/admin/customers",
      Icon: Users,
      tone: "bg-[#eaf3e8] text-[#1f5936]",
    },
    {
      name: "Orders",
      count: data.totalOrders,
      href: "/admin/orders",
      Icon: ShoppingBag,
      tone: "bg-[#e7effb] text-[#1d4d8f]",
    },
    {
      name: "Open orders",
      count: data.pendingOrders,
      href: "/admin/orders",
      Icon: Clock,
      tone: "bg-[#fef4e2] text-[#8a5713]",
    },
    {
      name: "Total requests",
      count: data.totalRequests,
      href: "/admin/requests",
      Icon: ClipboardList,
      tone: "bg-[#eaf3e8] text-[#1f5936]",
    },
    {
      name: "Pending approval",
      count: data.pending,
      href: "/admin/requests?status=pending",
      Icon: Clock,
      tone: "bg-[#fef4e2] text-[#8a5713]",
    },
    {
      name: "Awaiting payment",
      count: data.approved,
      href: "/admin/requests?status=awaiting_payment",
      Icon: IndianRupee,
      tone: "bg-[#e7effb] text-[#1d4d8f]",
    },
    {
      name: "Paid / completed",
      count: data.paid,
      href: "/admin/requests?status=paid",
      Icon: CheckCircle2,
      tone: "bg-[#e5f4ea] text-[#1d6338]",
    },
    {
      name: "Rejected",
      count: data.rejected,
      href: "/admin/requests?status=rejected",
      Icon: XCircle,
      tone: "bg-[#fbe9e8] text-[#8c2f27]",
    },
    {
      name: "Out of stock",
      count: data.outOfStock,
      href: "/admin/products",
      Icon: PackageX,
      tone: "bg-[#fbe9e8] text-[#8c2f27]",
    },
  ];

  const reqTotal = Math.max(
    1,
    data.pending + data.approved + data.paid + data.rejected,
  );
  const pipeline = [
    {
      label: "Pending",
      value: data.pending,
      color: "#d98a2b",
      pct: Math.round((data.pending / reqTotal) * 100),
    },
    {
      label: "Awaiting payment",
      value: data.approved,
      color: "#2f6db8",
      pct: Math.round((data.approved / reqTotal) * 100),
    },
    {
      label: "Paid / completed",
      value: data.paid,
      color: "#226b40",
      pct: Math.round((data.paid / reqTotal) * 100),
    },
    {
      label: "Rejected",
      value: data.rejected,
      color: "#b94a42",
      pct: Math.round((data.rejected / reqTotal) * 100),
    },
  ];

  const totalProd = Math.max(1, data.totalProducts);
  const lowCount = data.lowStock?.length || 0;
  const outCount = data.outOfStock || 0;
  const healthyCount = Math.max(0, data.totalProducts - lowCount - outCount);
  const healthyPct = Math.round((healthyCount / totalProd) * 100);
  const lowPct = Math.round((lowCount / totalProd) * 100);
  const outPct = Math.max(0, 100 - healthyPct - lowPct);
  const brandStock = data.stockByBrand || [];
  const maxBrandStock = Math.max(1, ...brandStock.map((brand) => brand.stock || 0));
  const trend = data.orderTrend || [];
  const maxTrend = Math.max(1, ...trend.map((day) => day.orders || 0));
  const orderRevenue = data.orderRevenue || { totalPaise: 0, count: 0 };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="text-[10px] font-extrabold uppercase tracking-[.14em] text-[#3d7650]">
            Shop analytics
          </span>
          <h1 className="mt-1 text-[30px] font-extrabold tracking-[-.07em] sm:text-[36px]">
            Overview
          </h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <a
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-[#c5d8c5] bg-white px-4 text-[12px] font-bold text-[#173d28] hover:bg-[#f2f7f0]"
            href="/admin/requests"
          >
            Review requests
          </a>
          <a
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-[#173d28] px-4 text-[12px] font-bold text-white hover:bg-[#276340]"
            href="/admin/products"
          >
            <Plus aria-hidden="true" size={15} />
            Manage products
          </a>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {stats.map(({ name, count, href, Icon, tone }) => (
          <a
            className="group min-w-0 rounded-[16px] border border-[#e2ece0] bg-white p-4 transition-all hover:border-[#9fc1a3] hover:shadow-sm sm:p-5"
            href={href}
            key={name}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-[#56715b]">
                {name}
              </span>
              <span
                className={`flex h-7 w-7 items-center justify-center rounded-lg ${tone}`}
              >
                <Icon aria-hidden="true" size={14} />
              </span>
            </div>
            <strong className="mt-2.5 block text-[28px] font-extrabold tracking-[-.07em] text-[#142a1b]">
              {count}
            </strong>
          </a>
        ))}
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        <section className="rounded-[18px] border border-[#e1eae0] bg-white p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-[17px] font-extrabold tracking-[-.04em]">
                Request pipeline
              </h2>
              <p className="mt-0.5 text-[11px] text-[#5c7462]">
                Distribution across {data.totalRequests} purchase requests
              </p>
            </div>
            <div className="rounded-xl bg-[#eaf3e8] px-3.5 py-2 text-right">
              <span className="block text-[10px] font-bold text-[#4a6b53]">
                Verified revenue
              </span>
              <strong className="text-[15px] font-extrabold text-[#163d26]">
                {formatINR(data.realSuccessfulPayments.totalPaise)}
              </strong>
              <span className="ml-1 text-[10px] font-semibold text-[#4a6b53]">
                ({data.realSuccessfulPayments.count})
              </span>
            </div>
          </div>

          <div className="mt-5 flex h-3.5 w-full overflow-hidden rounded-full bg-[#eef3ed]">
            {pipeline.map(
              (seg) =>
                seg.value > 0 && (
                  <div
                    key={seg.label}
                    style={{
                      width: `${Math.max(4, seg.pct)}%`,
                      backgroundColor: seg.color,
                    }}
                    title={`${seg.label}: ${seg.value}`}
                  />
                ),
            )}
          </div>

          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {pipeline.map((seg) => (
              <div
                className="rounded-xl border border-[#ebf1ea] bg-[#fafcfa] p-3"
                key={seg.label}
              >
                <span className="flex items-center gap-1.5 text-[10.5px] font-bold text-[#526957]">
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: seg.color }}
                  />
                  {seg.label}
                </span>
                <strong className="mt-1 block text-[19px] font-extrabold text-[#182e1f]">
                  {seg.value}
                </strong>
                <span className="text-[10px] text-[#6d8272]">{seg.pct}%</span>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-[18px] border border-[#e1eae0] bg-white p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-[17px] font-extrabold tracking-[-.04em]">
                Inventory health
              </h2>
              <p className="mt-0.5 text-[11px] text-[#5c7462]">
                Stock availability across {data.totalProducts} catalogue items
              </p>
            </div>
            <span className="rounded-full bg-[#e9f3e7] px-3 py-1 text-[11px] font-extrabold text-[#215936]">
              {healthyPct}% in stock
            </span>
          </div>

          <div className="mt-5 flex items-center gap-6">
            <svg
              aria-hidden="true"
              className="h-24 w-24 shrink-0 -rotate-90"
              viewBox="0 0 36 36"
            >
              <circle
                cx="18"
                cy="18"
                fill="none"
                r="14"
                stroke="#e9f0e8"
                strokeWidth="4.5"
              />
              <circle
                cx="18"
                cy="18"
                fill="none"
                r="14"
                stroke="#226b40"
                strokeDasharray={`${healthyPct * 0.88} 100`}
                strokeLinecap="round"
                strokeWidth="4.5"
              />
            </svg>
            <div className="flex-1 space-y-2.5 text-[12px]">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 font-semibold text-[#3c5643]">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#226b40]" />
                  Healthy stock (5+ units)
                </span>
                <strong>{healthyCount}</strong>
              </div>
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 font-semibold text-[#3c5643]">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#d98a2b]" />
                  Low stock (1–4 units)
                </span>
                <strong>{lowCount}</strong>
              </div>
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 font-semibold text-[#3c5643]">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#b94a42]" />
                  Out of stock (0 units)
                </span>
                <strong>{outCount}</strong>
              </div>
              <div className="pt-1 text-[10.5px] text-[#667a6a]">
                {outPct}% unavailable · {lowPct}% needs restocking soon
              </div>
            </div>
          </div>
        </section>
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        <section className="rounded-[18px] border border-[#e1eae0] bg-white p-5 sm:p-6">
          <div className="flex items-center justify-between">
            <h3 className="text-[18px] font-extrabold">Recent requests</h3>
            <a
              className="inline-flex items-center gap-1 text-[11px] font-bold text-[#2b6742] underline"
              href="/admin/requests"
            >
              View all <ArrowUpRight aria-hidden="true" size={13} />
            </a>
          </div>
          {data.recentRequests.length ? (
            <div className="mt-3 divide-y divide-[#e3ebe1]">
              {data.recentRequests.map((r) => (
                <a
                  className="flex justify-between gap-4 py-3 text-[12px] hover:text-[#2c6640]"
                  href={`/admin/requests?request=${encodeURIComponent(r.requestId)}`}
                  key={r.requestId}
                >
                  <span>
                    <strong className="block">{r.requestId}</strong>
                    <small className="text-[#5e7463]">
                      {r.name} · {r.product}
                    </small>
                  </span>
                  <span className="shrink-0 text-right">
                    <span className="inline-block rounded-full bg-[#eef5ec] px-2.5 py-0.5 text-[10px] font-bold text-[#225435]">
                      {statusLabel(r.status)}
                    </span>
                    <small className="mt-1 block text-[#637568]">
                      {formatDate(r.createdAt)}
                    </small>
                  </span>
                </a>
              ))}
            </div>
          ) : (
            <p className="mt-4 text-[12px] text-[#607462]">No requests yet.</p>
          )}
        </section>

        <section className="rounded-[18px] border border-[#e1eae0] bg-white p-5 sm:p-6">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-[18px] font-extrabold">
              <TriangleAlert
                aria-hidden="true"
                className="text-[#b87119]"
                size={18}
              />
              Low stock alerts
            </h3>
            <a
              className="inline-flex items-center gap-1 text-[11px] font-bold text-[#2b6742] underline"
              href="/admin/products"
            >
              Manage stock <ArrowUpRight aria-hidden="true" size={13} />
            </a>
          </div>
          {data.lowStock.length ? (
            <ul className="mt-3 divide-y divide-[#e3ebe1]">
              {data.lowStock.map((p) => (
                <li
                  className="flex items-center justify-between gap-2 py-3 text-[12px]"
                  key={p.id}
                >
                  <span>
                    <strong className="block">{p.name}</strong>
                    <small className="text-[#637568]">{p.sku}</small>
                  </span>
                  <span className="rounded-full bg-[#fef4e2] px-2.5 py-1 text-[11px] font-extrabold text-[#8a5713]">
                    {p.stockQty} left
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-4 text-[12px] text-[#607462]">
              No products with 1–4 units.
            </p>
          )}
        </section>
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.35fr)_minmax(0,.65fr)]">
        <section className="rounded-[18px] border border-[#e1eae0] bg-white p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="flex items-center gap-2 text-[17px] font-extrabold tracking-[-.04em]">
                <BarChart3 aria-hidden="true" className="text-[#2b6742]" size={18} />
                Stock by brand
              </h2>
              <p className="mt-0.5 text-[11px] text-[#5c7462]">Units currently available across published products</p>
            </div>
            <span className="rounded-full bg-[#eaf3e8] px-3 py-1 text-[11px] font-extrabold text-[#215936]">
              {data.totalStockUnits || 0} units total
            </span>
          </div>
          {brandStock.length ? (
            <ul className="mt-5 space-y-3">
              {brandStock.map((brand) => (
                <li key={brand.name}>
                  <div className="flex items-center justify-between gap-2 text-[11.5px] font-bold">
                    <span className="truncate text-[#334f3c]">{brand.name}</span>
                    <span className="shrink-0 text-[#5d7564]">{brand.stock} units · {brand.products} SKUs</span>
                  </div>
                  <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-[#eef3ed]">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#2f6b45] to-[#7fae7a]"
                      style={{ width: `${Math.max(3, Math.round((brand.stock / maxBrandStock) * 100))}%` }}
                      title={`${brand.name}: ${brand.stock} units`}
                    />
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-4 text-[12px] text-[#607462]">No published stock to chart yet.</p>
          )}
        </section>

        <section className="rounded-[18px] border border-[#e1eae0] bg-white p-5 sm:p-6">
          <h2 className="text-[17px] font-extrabold tracking-[-.04em]">Stock bands</h2>
          <p className="mt-0.5 text-[11px] text-[#5c7462]">Products grouped by remaining units</p>
          <div className="mt-5 space-y-4">
            {(data.stockBands || []).map((band) => {
              const pct = Math.round((band.count / Math.max(1, data.totalProducts)) * 100);
              const color = band.label === "Out of stock" ? "#b94a42" : band.label === "1–4 units" ? "#d98a2b" : "#226b40";
              return (
                <div key={band.label}>
                  <div className="flex items-center justify-between text-[11.5px] font-bold">
                    <span className="text-[#334f3c]">{band.label}</span>
                    <span className="text-[#5d7564]">{band.count} products</span>
                  </div>
                  <div className="mt-1.5 flex items-center gap-2">
                    <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-[#eef3ed]">
                      <div className="h-full rounded-full" style={{ width: `${Math.max(band.count ? 4 : 0, pct)}%`, backgroundColor: color }} />
                    </div>
                    <span className="w-9 text-right text-[10.5px] font-bold text-[#6d8272]">{pct}%</span>
                  </div>
                </div>
              );
            })}
          </div>
          <div className="mt-5 rounded-xl bg-[#f7faf6] p-3.5">
            <span className="block text-[10px] font-bold uppercase tracking-wide text-[#5a725f]">Order revenue</span>
            <strong className="mt-1 block text-[21px] font-extrabold text-[#162d1e]">{formatINR(orderRevenue.totalPaise)}</strong>
            <span className="text-[10.5px] text-[#6a7f6e]">{orderRevenue.count} paid {orderRevenue.count === 1 ? "order" : "orders"}</span>
          </div>
        </section>
      </div>

      <section className="rounded-[18px] border border-[#e1eae0] bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 text-[17px] font-extrabold tracking-[-.04em]">
              <ShoppingBag aria-hidden="true" className="text-[#2b6742]" size={18} />
              Orders · last 7 days
            </h2>
            <p className="mt-0.5 text-[11px] text-[#5c7462]">Daily storefront order volume</p>
          </div>
          <a className="inline-flex items-center gap-1 text-[11px] font-bold text-[#2b6742] underline" href="/admin/orders">
            Open orders <ArrowUpRight aria-hidden="true" size={13} />
          </a>
        </div>
        <div className="mt-5 flex h-[150px] items-end gap-2 sm:gap-4">
          {trend.map((day) => (
            <div className="flex min-w-0 flex-1 flex-col items-center gap-2" key={day.date}>
              <span className="text-[10px] font-extrabold text-[#3d5a45]">{day.orders}</span>
              <div className="flex w-full flex-1 items-end">
                <div
                  className="w-full rounded-t-lg bg-[#3f7d55] transition-all"
                  style={{ height: `${Math.max(day.orders ? 8 : 2, Math.round((day.orders / maxTrend) * 100))}%`, opacity: day.orders ? 1 : 0.25 }}
                  title={`${day.date}: ${day.orders} orders · ${formatINR(day.valuePaise)}`}
                />
              </div>
              <span className="text-[9.5px] font-semibold text-[#6a7f6e]">
                {new Date(`${day.date}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
