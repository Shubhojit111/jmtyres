"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  BadgeCheck,
  Banknote,
  CircleCheck,
  Clock,
  MapPin,
  PackageCheck,
  ShieldCheck,
  Truck,
  XCircle,
} from "lucide-react";
import { formatDate, formatINR, statusLabel } from "@/lib/data/money";

const statusTone = {
  placed: "bg-[#eef3ec] text-[#3c5a45]",
  confirmed: "bg-[#e7f1fb] text-[#1d4d8f]",
  packed: "bg-[#fef4e2] text-[#8a5713]",
  shipped: "bg-[#e7effb] text-[#1d4d8f]",
  delivered: "bg-[#e5f4ea] text-[#1d6338]",
  cancelled: "bg-[#fbe9e8] text-[#8c2f27]",
};

export default function OrderDetailsClient({ initialOrder }) {
  const [order, setOrder] = useState(initialOrder);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const router = useRouter();

  const online = order.paymentMethod !== "cod";
  const paid = order.paymentStatus === "paid";
  const cancellable = ["placed", "confirmed"].includes(order.status) && !paid;
  const payable = online && !paid && order.status !== "cancelled";

  async function refresh() {
    const response = await fetch(`/api/orders/${encodeURIComponent(order.orderId)}`, { cache: "no-store" });
    const data = await response.json();
    if (!response.ok) throw Error(data.error || "Could not refresh this order.");
    setOrder(data.order);
    return data.order;
  }

  async function payNow() {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch(`/api/orders/${encodeURIComponent(order.orderId)}/payment`, { method: "POST" });
      const data = await response.json();
      if (!response.ok) throw Error(data.error || "Could not start payment.");
      if (data.payment?.mode === "demo") {
        const demo = await fetch(`/api/orders/${encodeURIComponent(order.orderId)}/payment/demo`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: "{}",
        });
        const demoData = await demo.json();
        if (!demo.ok) throw Error(demoData.error || "Demo payment failed.");
        setOrder(demoData.order);
        setNotice("Demo payment recorded. No real money moved.");
        router.refresh();
        return;
      }
      await openRazorpay(data.payment);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function openRazorpay(payment) {
    if (!window.Razorpay) {
      await new Promise((resolve, reject) => {
        const script = document.createElement("script");
        script.src = "https://checkout.razorpay.com/v1/checkout.js";
        script.onload = resolve;
        script.onerror = () => reject(Error("Razorpay checkout could not load."));
        document.body.appendChild(script);
      });
    }
    const rzp = new window.Razorpay({
      key: payment.keyId,
      amount: payment.amountPaise,
      currency: "INR",
      order_id: payment.gatewayOrderId,
      name: "J.M. Tyre Services",
      description: `Order ${order.orderId}`,
      prefill: { name: order.address?.name, email: order.address?.email, contact: order.address?.phone },
      theme: { color: "#173d28" },
      handler: async (proof) => {
        const verify = await fetch(`/api/orders/${encodeURIComponent(order.orderId)}/payment/verify`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(proof),
        });
        const data = await verify.json();
        if (!verify.ok) {
          setError(data.error || "Payment verification failed.");
          return;
        }
        setOrder(data.order);
        setNotice("Payment verified. Your order is confirmed.");
        router.refresh();
      },
      modal: { ondismiss: () => setNotice("Checkout closed. Your order is saved; you can pay later from this page.") },
    });
    rzp.open();
  }

  async function cancelOrder() {
    if (!window.confirm("Cancel this order? Reserved stock will be released.")) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/orders/${encodeURIComponent(order.orderId)}/cancel`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: "Cancelled by customer" }),
      });
      const data = await response.json();
      if (!response.ok) throw Error(data.error || "Could not cancel this order.");
      setOrder(data.order);
      setNotice("Order cancelled and stock released.");
      router.refresh();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-[1100px] px-5 pb-14 pt-4 sm:px-8 sm:pt-6 lg:px-10">
      <Link className="inline-flex items-center gap-1.5 text-[11.5px] font-extrabold text-[#2d6740] underline" href="/account">
        <ArrowLeft size={14} /> Your account
      </Link>

      <div className="mt-4 rounded-[22px] bg-[#eaf2e8] p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <span className="rounded-full bg-[#d8e9d8] px-3 py-1 text-[10px] font-extrabold uppercase tracking-wide text-[#285d3c]">Order</span>
            <h1 className="mt-3 text-[30px] font-extrabold tracking-[-.075em] sm:text-[40px]">{order.orderId}</h1>
            <p className="mt-1.5 text-[12.5px] text-[#47634e]">Placed {formatDate(order.createdAt)} · {order.items.length} {order.items.length === 1 ? "line item" : "line items"}</p>
          </div>
          <div className="flex flex-col items-end gap-2">
            <span className={`rounded-full px-3 py-1.5 text-[11px] font-extrabold ${statusTone[order.status] || statusTone.placed}`}>{statusLabel(order.status)}</span>
            <span className={`rounded-full px-3 py-1.5 text-[11px] font-extrabold ${paid ? "bg-[#e5f4ea] text-[#1d6338]" : order.paymentMethod === "cod" ? "bg-[#fef4e2] text-[#8a5713]" : "bg-[#eef3ec] text-[#3c5a45]"}`}>
              {order.paymentMethod === "cod" ? "Cash on delivery" : "Online"} · {statusLabel(order.paymentStatus)}
            </span>
          </div>
        </div>
      </div>

      {error && <p className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3.5 text-[12px] font-semibold text-red-800" role="alert">{error}</p>}
      {notice && <p aria-live="polite" className="mt-4 rounded-xl border border-[#b7d0b8] bg-[#f0f6ed] p-3.5 text-[12px] font-semibold text-[#31583a]">{notice}</p>}

      {payable && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#cfe2cf] bg-[#f5faf3] p-4">
          <div>
            <strong className="block text-[13px] font-extrabold text-[#1c3a26]">Payment is still pending.</strong>
            <span className="text-[11.5px] text-[#5d7564]">Complete payment to confirm this order. Stock is reserved for you.</span>
          </div>
          <button className="inline-flex min-h-[42px] items-center gap-2 rounded-full bg-[#173d28] px-5 text-[12px] font-extrabold text-white hover:bg-[#276340] disabled:opacity-55" disabled={busy} onClick={payNow} type="button">
            <Banknote size={15} /> {busy ? "Opening…" : `Pay ${formatINR(order.totalPaise)}`}
          </button>
        </div>
      )}

      <div className="mt-5 grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_330px]">
        <section className="rounded-[20px] border border-[#e1eae0] bg-white p-5 sm:p-6">
          <h2 className="flex items-center gap-2 text-[18px] font-extrabold tracking-[-.04em]"><PackageCheck size={18} className="text-[#2b6742]" /> Items</h2>
          <ul className="mt-4 divide-y divide-[#e8efe7]">
            {order.items.map((item) => (
              <li className="flex flex-wrap items-center gap-3 py-3.5" key={`${item.productId}-${item.sku}`}>
                <Link className="h-[64px] w-[76px] shrink-0 overflow-hidden rounded-xl bg-[#eef3ec]" href={`/tyres/${item.slug}`}>
                  {item.image ? <img alt={item.name} className="h-full w-full object-cover" src={item.image} /> : null}
                </Link>
                <span className="min-w-0 flex-1">
                  <Link className="block truncate text-[13px] font-extrabold hover:text-[#2d6840]" href={`/tyres/${item.slug}`}>{item.name}</Link>
                  <small className="mt-0.5 block text-[11px] text-[#5f7564]">{item.brand} · {item.tyre?.size || ""} · SKU {item.sku}</small>
                  <small className="mt-0.5 block text-[11px] text-[#5f7564]">Qty {item.quantity} × {formatINR(item.pricePaise)}</small>
                </span>
                <strong className="text-[13px] font-extrabold">{formatINR(item.totalPaise)}</strong>
              </li>
            ))}
          </ul>
          <dl className="mt-2 space-y-2 border-t border-[#e8efe7] pt-3 text-[12.5px]">
            <div className="flex justify-between"><dt className="text-[#5b7160]">Subtotal</dt><dd className="font-bold">{formatINR(order.subtotalPaise)}</dd></div>
            <div className="flex justify-between"><dt className="text-[#5b7160]">Delivery & fitting</dt><dd className="font-bold text-[#2b6742]">Free</dd></div>
            <div className="flex justify-between border-t border-[#e8efe7] pt-3 text-[15px]"><dt className="font-extrabold">Total</dt><dd className="font-extrabold">{formatINR(order.totalPaise)}</dd></div>
          </dl>

          <h3 className="mt-7 flex items-center gap-2 text-[15px] font-extrabold"><Clock size={15} className="text-[#2b6742]" /> Order timeline</h3>
          <ol className="mt-3 space-y-3">
            {(order.history || []).map((step, index) => (
              <li className="flex gap-3" key={`${step.status}-${index}`}>
                <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#eaf3e8] text-[#2b6742]">
                  {step.status === "cancelled" ? <XCircle size={13} /> : <CircleCheck size={13} />}
                </span>
                <span className="text-[11.5px]">
                  <strong className="block font-extrabold text-[#20392a]">{statusLabel(step.status)}</strong>
                  <span className="text-[#607665]">{formatDate(step.at)} · {step.actor}{step.note ? ` · ${step.note}` : ""}</span>
                </span>
              </li>
            ))}
          </ol>

          {cancellable && (
            <button className="mt-6 text-[11.5px] font-extrabold text-[#9a3f34] underline disabled:opacity-50" disabled={busy} onClick={cancelOrder} type="button">
              Cancel this order
            </button>
          )}
        </section>

        <aside className="space-y-4">
          <section className="rounded-[20px] border border-[#e1eae0] bg-white p-5">
            <h2 className="flex items-center gap-2 text-[15px] font-extrabold"><MapPin size={16} className="text-[#2b6742]" /> Delivery address</h2>
            <address className="mt-3 not-italic text-[12px] leading-relaxed text-[#415c48]">
              <strong className="block text-[12.5px] font-extrabold text-[#173021]">{order.address.name}</strong>
              {order.address.line1}{order.address.line2 ? `, ${order.address.line2}` : ""}<br />
              {order.address.landmark ? `${order.address.landmark}, ` : ""}{order.address.city}, {order.address.state} {order.address.pincode}<br />
              <span className="mt-1 block text-[#5d7564]">{order.address.phone}</span>
              {order.address.email ? <span className="block text-[#5d7564]">{order.address.email}</span> : null}
            </address>
          </section>

          <section className="rounded-[20px] bg-[#f2f7f0] p-5 text-[11.5px] leading-relaxed text-[#4f6856]">
            <h2 className="flex items-center gap-2 text-[15px] font-extrabold text-[#173021]"><ShieldCheck size={16} className="text-[#2b6742]" /> Need help?</h2>
            <p className="mt-2">Call the shop with your order number and we will check fitting or delivery for you.</p>
            <div className="mt-3 flex flex-col gap-1.5 font-bold text-[#245b38]">
              <a className="underline" href="tel:+918336819093">+91 83368 19093</a>
              <Link className="underline" href="/find-tyres">Continue shopping</Link>
            </div>
          </section>

          {paid && (
            <p className="flex items-start gap-2 rounded-xl bg-[#eaf5e8] p-3.5 text-[11px] font-semibold text-[#2b5c3a]">
              <BadgeCheck className="mt-0.5 shrink-0" size={14} /> Payment received. We will update the order as it moves through fitting and delivery.
            </p>
          )}
          {order.status === "delivered" && (
            <p className="flex items-start gap-2 rounded-xl bg-[#eaf5e8] p-3.5 text-[11px] font-semibold text-[#2b5c3a]">
              <Truck className="mt-0.5 shrink-0" size={14} /> Delivered. Thank you for choosing J.M. Tyres.
            </p>
          )}
        </aside>
      </div>
    </div>
  );
}
