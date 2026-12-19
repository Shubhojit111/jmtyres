"use client";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  BadgeCheck,
  Banknote,
  Loader2,
  LockKeyhole,
  MapPin,
  Minus,
  Plus,
  RotateCcw,
  ShieldCheck,
  Smartphone,
  Trash2,
  Truck,
  X,
  XCircle,
} from "lucide-react";
import Dialog from "@/components/ui/Dialog";
import { useStore } from "@/components/store/StoreProvider";
import { formatINR } from "@/lib/data/money";
import { loadRazorpay } from "@/lib/razorpay";
import { notify } from "@/lib/toast";

const ADDRESS_KEY = "jm_address_v1";
const emptyAddress = {
  name: "",
  phone: "",
  email: "",
  line1: "",
  line2: "",
  city: "Mumbai",
  state: "Maharashtra",
  pincode: "",
  landmark: "",
};

const methods = [
  { value: "cod", title: "Cash on delivery", copy: "Pay the team when your tyres arrive or are fitted.", Icon: Banknote },
  { value: "upi", title: "UPI", copy: "Google Pay, PhonePe, Paytm and any UPI app via Razorpay.", Icon: Smartphone },
];

const field = "mt-1.5 block min-h-[44px] w-full rounded-xl border border-[#d6e3d5] bg-white px-3.5 text-[12.5px] font-semibold text-[#183424] outline-none focus:border-[#3d7a51] focus:ring-4 focus:ring-[#3d7a51]/10";
const label = "block text-[11.5px] font-bold text-[#365440]";

export default function CheckoutClient() {
  const router = useRouter();
  const { cart, cartTotalPaise, cartCount, clearCart, updateQty, removeFromCart, revalidateCart, ready } = useStore();
  const [user, setUser] = useState(undefined);
  const [address, setAddress] = useState(emptyAddress);
  const [saveAddress, setSaveAddress] = useState(true);
  const [paymentMethod, setPaymentMethod] = useState("cod");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [cartIssues, setCartIssues] = useState([]);
  const [pendingOrder, setPendingOrder] = useState(null);
  const [paymentNotice, setPaymentNotice] = useState(null);

  useEffect(() => {
    let alive = true;
    fetch("/api/auth/me", { cache: "no-store" })
      .then((r) => r.json())
      .then((data) => {
        if (!alive) return;
        if (!data.user) {
          router.replace(`/account?next=${encodeURIComponent("/checkout")}`);
          return;
        }
        setUser(data.user);
        let saved = null;
        try { saved = JSON.parse(localStorage.getItem(ADDRESS_KEY) || "null"); } catch { /* ignore */ }
        setAddress({
          ...emptyAddress,
          ...(saved && typeof saved === "object" ? saved : {}),
          name: saved?.name || data.user.name || "",
          phone: saved?.phone || data.user.phone || "",
          email: saved?.email || data.user.email || "",
        });
      })
      .catch(() => { if (alive) router.replace(`/account?next=${encodeURIComponent("/checkout")}`); });
    return () => { alive = false; };
  }, [router]);

  // Prices and stock can change after items were added; re-check on mount and
  // whenever the tab regains focus so the displayed total matches the server (M-14).
  useEffect(() => {
    if (!ready) return;
    let alive = true;
    const check = async () => {
      const result = await revalidateCart();
      if (alive) setCartIssues(result.issues);
    };
    check();
    const onFocus = () => { check(); };
    window.addEventListener("focus", onFocus);
    return () => {
      alive = false;
      window.removeEventListener("focus", onFocus);
    };
  }, [ready, revalidateCart]);

  const change = (key, value) => setAddress((prev) => ({ ...prev, [key]: value }));
  const cod = paymentMethod === "cod";
  const total = cartTotalPaise;
  const stockOk = cart.every((item) => Number(item.stockQty) > 0 && item.qty <= Number(item.stockQty));

  const canSubmit = useMemo(
    () => cart.length > 0 && stockOk && address.name && address.phone && address.line1 && address.city && address.state && /^\d{6}$/.test(address.pincode),
    [cart.length, stockOk, address],
  );

  async function placeOrder(event) {
    event.preventDefault();
    setError("");
    if (!canSubmit) {
      setError("Fill your delivery details, including a 6-digit PIN code, and remove any out-of-stock items.");
      return;
    }
    setBusy(true);
    try {
      const check = await revalidateCart();
      if (check.changed) {
        setCartIssues(check.issues);
        throw Error("Your cart was updated with current prices or stock. Review the total and place the order again.");
      }
      const payload = {
        items: cart.map((item) => ({ productId: item.id, quantity: item.qty })),
        address,
        paymentMethod,
        notes,
      };
      const response = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const created = await response.json().catch(() => ({}));
      if (!response.ok) throw Error(created.error || "Could not place the order.");
      if (saveAddress) {
        try { localStorage.setItem(ADDRESS_KEY, JSON.stringify(address)); } catch { /* ignore */ }
      }
      const order = created.order;
      setPendingOrder(order);
      if (cod) {
        // Cash on delivery: the order is confirmed and no gateway is involved.
        clearCart();
        notify.success("Order placed — pay on delivery.");
        router.push(`/order/${encodeURIComponent(order.orderId)}?placed=1`);
        return;
      }
      // Online payment: keep the cart until the gateway confirms success so a
      // cancelled or failed attempt never leaves the customer with an empty cart.
      await startPayment(order);
    } catch (e) {
      setError(e.message);
      notify.error(e.message);
      setBusy(false);
    }
  }

  async function startPayment(order) {
    setBusy(true);
    setError("");
    try {
      const payResponse = await fetch(`/api/orders/${encodeURIComponent(order.orderId)}/payment`, { method: "POST" });
      const payData = await payResponse.json().catch(() => ({}));
      if (!payResponse.ok) throw Error(payData.error || "Could not start online payment.");
      if (payData.payment?.mode === "demo") {
        const demo = await fetch(`/api/orders/${encodeURIComponent(order.orderId)}/payment/demo`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: "{}",
        });
        const demoData = await demo.json().catch(() => ({}));
        if (!demo.ok) throw Error(demoData.error || "Demo payment failed.");
        clearCart();
        router.push(`/order/${encodeURIComponent(order.orderId)}?paid=1`);
        return;
      }
      await openRazorpay(order, payData.payment);
    } catch (e) {
      setError(e.message);
      notify.error(e.message);
      setBusy(false);
    }
  }

  async function openRazorpay(order, payment) {
    await loadRazorpay();
    let outcome = "";
    const rzp = new window.Razorpay({
      key: payment.keyId,
      amount: payment.amountPaise,
      currency: "INR",
      order_id: payment.gatewayOrderId,
      name: "J.M. Tyre Services",
      description: `Order ${order.orderId}`,
      prefill: { name: address.name, email: address.email, contact: address.phone },
      theme: { color: "#173d28" },
      handler: async (proof) => {
        outcome = "success";
        try {
          const verify = await fetch(`/api/orders/${encodeURIComponent(order.orderId)}/payment/verify`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(proof),
          });
          const verified = await verify.json().catch(() => ({}));
          if (!verify.ok) throw Error(verified.error || "Payment verification failed.");
          // Paid: only now is it safe to empty the cart.
          clearCart();
          notify.success("Payment successful!");
          router.push(`/order/${encodeURIComponent(order.orderId)}?paid=1`);
        } catch (e) {
          setError(e.message);
          notify.error(e.message);
          setBusy(false);
          setPaymentNotice({ tone: "failed", orderId: order.orderId, message: e.message });
        }
      },
      modal: {
        ondismiss: () => {
          if (outcome) return;
          outcome = "dismissed";
          setBusy(false);
          notify.info("Payment cancelled — nothing was charged.");
          setPaymentNotice({ tone: "cancelled", orderId: order.orderId });
        },
      },
    });
    rzp.on("payment.failed", (response) => {
      if (outcome) return;
      outcome = "failed";
      setBusy(false);
      notify.error(response?.error?.description || "The payment was declined by your bank.");
      setPaymentNotice({
        tone: "failed",
        orderId: order.orderId,
        message: response?.error?.description || "The payment was declined by your bank.",
      });
    });
    rzp.open();
  }

  if (user === undefined || !ready) return <div className="mx-auto w-full max-w-[1200px] px-5 py-16 text-[13px] sm:px-8 lg:px-10">Preparing secure checkout…</div>;

  if (!cart.length) {
    return (
      <div className="mx-auto w-full max-w-[1200px] px-5 py-14 sm:px-8 lg:px-10">
        <div className="rounded-[22px] border border-[#e2ebe1] bg-[#f8faf7] px-6 py-16 text-center">
          <h1 className="text-[30px] font-extrabold tracking-[-.07em]">Your cart is empty.</h1>
          <p className="mx-auto mt-2 max-w-[420px] text-[13px] leading-relaxed text-[#5b7160]">Add a tyre before checking out.</p>
          <Link className="mt-6 inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#173d28] px-6 text-[12.5px] font-extrabold text-white" href="/find-tyres">Find tyres</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-[1240px] px-5 pb-14 pt-4 sm:px-8 sm:pt-6 lg:px-10">
      <Link className="inline-flex items-center gap-1.5 text-[11.5px] font-extrabold text-[#2d6740] underline" href="/cart">
        <ArrowLeft size={14} /> Back to cart
      </Link>
      <div className="mt-3 flex flex-wrap items-end justify-between gap-3 border-b border-[#e4ebe2] pb-5">
        <div>
          <span className="text-[10px] font-extrabold uppercase tracking-[.16em] text-[#3d7650]">Secure checkout</span>
          <h1 className="mt-1.5 text-[34px] font-extrabold tracking-[-.075em] sm:text-[44px]">Checkout.</h1>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#eaf3e8] px-3.5 py-1.5 text-[11.5px] font-extrabold text-[#245b38]">
          <LockKeyhole size={13} /> Encrypted checkout
        </span>
      </div>

      {error && <p className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3.5 text-[12px] font-semibold text-red-800" role="alert">{error}</p>}
      {cartIssues.length > 0 && (
        <div aria-live="polite" className="mt-4 rounded-xl border border-[#e6d6ad] bg-[#fdf8ea] p-3.5 text-[12px] font-semibold text-[#7a5714]">
          <strong className="block">Your cart was refreshed from the live catalogue:</strong>
          <ul className="mt-1 list-disc space-y-0.5 pl-5 font-medium">
            {cartIssues.map((issue, index) => <li key={`${issue.id}-${issue.type}-${index}`}>{issue.message}</li>)}
          </ul>
        </div>
      )}

      <form className="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_360px]" onSubmit={placeOrder}>
        <div className="space-y-5">
          <section className="rounded-[20px] border border-[#e1eae0] bg-white p-5 sm:p-6">
            <h2 className="flex items-center gap-2 text-[18px] font-extrabold tracking-[-.04em]"><MapPin size={18} className="text-[#2b6742]" /> Delivery details</h2>
            <p className="mt-1 text-[11.5px] text-[#607665]">We use these details for delivery and fitting updates.</p>
            <div className="mt-4 grid gap-3.5 sm:grid-cols-2">
              <label className={label}>Full name<input className={field} autoComplete="name" onChange={(e) => change("name", e.target.value)} required value={address.name} /></label>
              <label className={label}>Phone number<input className={field} autoComplete="tel" inputMode="tel" onChange={(e) => change("phone", e.target.value)} required value={address.phone} /></label>
              <label className={`${label} sm:col-span-2`}>Email (optional)<input className={field} autoComplete="email" onChange={(e) => change("email", e.target.value)} type="email" value={address.email} /></label>
              <label className={`${label} sm:col-span-2`}>Flat / house / building<input className={field} autoComplete="address-line1" onChange={(e) => change("line1", e.target.value)} required value={address.line1} /></label>
              <label className={label}>Street / area (optional)<input className={field} autoComplete="address-line2" onChange={(e) => change("line2", e.target.value)} value={address.line2} /></label>
              <label className={label}>Landmark (optional)<input className={field} onChange={(e) => change("landmark", e.target.value)} value={address.landmark} /></label>
              <label className={label}>City<input className={field} autoComplete="address-level2" onChange={(e) => change("city", e.target.value)} required value={address.city} /></label>
              <label className={label}>State<input className={field} autoComplete="address-level1" onChange={(e) => change("state", e.target.value)} required value={address.state} /></label>
              <label className={label}>PIN code<input className={field} autoComplete="postal-code" inputMode="numeric" maxLength={6} onChange={(e) => change("pincode", e.target.value.replace(/\D/g, "").slice(0, 6))} required value={address.pincode} /></label>
            </div>
            <label className="mt-4 flex items-center gap-2 text-[11.5px] font-bold text-[#3c5a45]">
              <input checked={saveAddress} onChange={(e) => setSaveAddress(e.target.checked)} type="checkbox" />
              Save this address on this device for next time
            </label>
          </section>

          <section className="rounded-[20px] border border-[#e1eae0] bg-white p-5 sm:p-6">
            <h2 className="flex items-center gap-2 text-[18px] font-extrabold tracking-[-.04em]"><ShieldCheck size={18} className="text-[#2b6742]" /> Payment method</h2>
            <p className="mt-1 text-[11.5px] text-[#607665]">Pay now by UPI, or choose cash on delivery.</p>
            <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
              {methods.map(({ value, title, copy, Icon }) => {
                const active = paymentMethod === value;
                return (
                  <label className={`flex cursor-pointer gap-3 rounded-xl border p-3.5 transition ${active ? "border-[#2f6b45] bg-[#f0f7ee] ring-1 ring-[#2f6b45]/25" : "border-[#dfe9dd] bg-white hover:border-[#a9c4aa]"}`} key={value}>
                    <input checked={active} className="sr-only" name="payment" onChange={() => setPaymentMethod(value)} type="radio" value={value} />
                    <span className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${active ? "bg-[#173d28] text-white" : "bg-[#eef4ec] text-[#2f5c3c]"}`}><Icon size={16} /></span>
                    <span className="min-w-0">
                      <strong className="block text-[12.5px] font-extrabold text-[#173021]">{title}</strong>
                      <span className="mt-0.5 block text-[10.5px] leading-relaxed text-[#627767]">{copy}</span>
                      {active && value !== "cod" && <span className="mt-1 inline-block text-[9.5px] font-extrabold uppercase tracking-wide text-[#2f6b45]">Secure Razorpay checkout</span>}
                    </span>
                  </label>
                );
              })}
            </div>
            <label className={`${label} mt-4`}>Order note (optional)<textarea className={`${field} min-h-[74px] py-2.5`} maxLength={500} onChange={(e) => setNotes(e.target.value)} placeholder="Fitting time preference, delivery instructions…" value={notes} /></label>
          </section>
        </div>

        <aside className="rounded-[20px] border border-[#dfeadd] bg-[#f5f9f3] p-5 lg:sticky lg:top-24">
          <h2 className="text-[18px] font-extrabold tracking-[-.04em]">Order summary</h2>
          <p className="mt-0.5 text-[11px] text-[#617767]">{cartCount} {cartCount === 1 ? "tyre" : "tyres"}</p>
          <ul className="mt-4 space-y-3">
            {cart.map((item) => (
              <li className="flex gap-2.5" key={item.id}>
                <span className="h-[48px] w-[56px] shrink-0 overflow-hidden rounded-lg bg-[#e7eee4]">
                  {item.image ? <img alt="" className="h-full w-full object-cover" height={48} loading="lazy" src={item.image} width={56} /> : null}
                </span>
                <span className="min-w-0 flex-1">
                  <strong className="block truncate text-[11.5px] font-extrabold">{item.name}</strong>
                  <small className="block text-[10.5px] text-[#5f7564]">{item.size}</small>
                  <span className="mt-1.5 flex flex-wrap items-center gap-2">
                    <span className="inline-flex h-[30px] items-center rounded-full border border-[#cfddce] bg-white">
                      <button aria-label="Decrease quantity" className="grid h-full w-7 place-items-center text-[#2b5a3c] transition hover:bg-[#eef4ec] disabled:opacity-40" disabled={item.qty <= 1} onClick={() => updateQty(item.id, item.qty - 1)} type="button"><Minus size={12} /></button>
                      <span className="min-w-[24px] text-center text-[11.5px] font-extrabold">{item.qty}</span>
                      <button aria-label="Increase quantity" className="grid h-full w-7 place-items-center text-[#2b5a3c] transition hover:bg-[#eef4ec] disabled:opacity-40" disabled={item.qty >= Math.min(item.stockQty || 20, 20)} onClick={() => updateQty(item.id, item.qty + 1)} type="button"><Plus size={12} /></button>
                    </span>
                    <button className="inline-flex items-center gap-1 text-[10.5px] font-bold text-[#9a3f34] transition hover:text-[#7c2e25]" onClick={() => removeFromCart(item.id)} type="button"><Trash2 size={12} /> Remove</button>
                  </span>
                </span>
                <strong className="shrink-0 text-[11.5px]">{formatINR(item.pricePaise * item.qty)}</strong>
              </li>
            ))}
          </ul>
          <dl className="mt-4 space-y-2 border-t border-[#dbe6d9] pt-3 text-[12.5px]">
            <div className="flex justify-between"><dt className="text-[#5b7160]">Subtotal</dt><dd className="font-bold">{formatINR(total)}</dd></div>
            <div className="flex justify-between"><dt className="text-[#5b7160]">Fitting at Mulund West</dt><dd className="font-bold text-[#2b6742]">Free</dd></div>
            <div className="flex justify-between"><dt className="text-[#5b7160]">Local delivery</dt><dd className="font-bold text-[#2b6742]">Free</dd></div>
            <div className="flex justify-between border-t border-[#dbe6d9] pt-3 text-[16px]"><dt className="font-extrabold">Total</dt><dd className="font-extrabold">{formatINR(total)}</dd></div>
          </dl>
          <button className="mt-5 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-[#173d28] px-5 text-[12.5px] font-extrabold text-white hover:bg-[#276340] disabled:cursor-not-allowed disabled:opacity-55" disabled={busy || !canSubmit} type="submit">
            {busy ? <><Loader2 className="animate-spin" size={16} /> Placing order…</> : cod ? <>Place COD order</> : <>Pay {formatINR(total)}</>}
          </button>
          <div className="mt-4 space-y-2 text-[10.5px] leading-relaxed text-[#627767]">
            <p className="flex items-start gap-1.5"><BadgeCheck className="mt-0.5 shrink-0 text-[#2b6742]" size={13} /> Stock is reserved when your order is placed.</p>
            <p className="flex items-start gap-1.5"><Truck className="mt-0.5 shrink-0 text-[#2b6742]" size={13} /> Free fitting at our Mulund West workshop.</p>
            <p className="flex items-start gap-1.5"><LockKeyhole className="mt-0.5 shrink-0 text-[#2b6742]" size={13} /> UPI details are handled by Razorpay; we never store them.</p>
          </div>
        </aside>
      </form>

      {paymentNotice && (
        <Dialog
          className="relative w-full max-w-[420px] rounded-[22px] border border-[#e0e9de] bg-white p-6 shadow-[0_40px_90px_-30px_rgba(11,32,20,.7)] [animation:jm-pop_.24s_cubic-bezier(.2,.8,.25,1)]"
          labelledBy="payment-notice-title"
          onClose={() => setPaymentNotice(null)}
          overlayClassName="z-[130] items-center justify-center bg-[#0d1f14]/55 px-4 backdrop-blur-sm"
        >
            <button
              aria-label="Close"
              className="absolute right-3.5 top-3.5 grid h-8 w-8 place-items-center rounded-full text-[#6b7d70] transition hover:bg-[#eef3ec] hover:text-[#153c28]"
              onClick={() => setPaymentNotice(null)}
              type="button"
            >
              <X size={17} />
            </button>
            <span className={`grid h-12 w-12 place-items-center rounded-full ${paymentNotice.tone === "cancelled" ? "bg-[#fdf3e2] text-[#8a5713]" : "bg-[#fbe9e8] text-[#8c2f27]"}`}>
              {paymentNotice.tone === "cancelled" ? <RotateCcw size={22} /> : <XCircle size={22} />}
            </span>
            <h2 className="mt-4 text-[21px] font-extrabold tracking-[-.05em] text-[#112418]" id="payment-notice-title">
              {paymentNotice.tone === "cancelled" ? "Payment cancelled" : "Payment failed"}
            </h2>
            <p className="mt-2 text-[12.5px] leading-relaxed text-[#5b6f60]">
              {paymentNotice.tone === "cancelled"
                ? "No payment was taken and nothing was charged. Your items are still in your cart."
                : paymentNotice.message || "No payment was taken and nothing was charged. Your items are still in your cart."}
            </p>
            <p className="mt-2 text-[11.5px] text-[#6b7d70]">
              Order <strong className="text-[#263c2c]">{paymentNotice.orderId}</strong> is saved as unpaid
              {pendingOrder?.totalPaise ? <> for <strong className="text-[#263c2c]">{formatINR(pendingOrder.totalPaise)}</strong></> : null} — you can pay later from your orders.
            </p>
            <div className="mt-5 flex flex-col gap-2">
              <button
                className="flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-[#153c28] px-5 text-[12.5px] font-extrabold text-white transition hover:bg-[#1d5136]"
                onClick={() => { const order = pendingOrder; setPaymentNotice(null); if (order) startPayment(order); }}
                type="button"
              >
                <RotateCcw size={15} /> Retry payment
              </button>
              <Link
                className="flex min-h-[44px] items-center justify-center rounded-full border border-[#cbdfcd] bg-white px-5 text-[12.5px] font-extrabold text-[#153c28] transition hover:bg-[#f3f8f2]"
                href={`/order/${encodeURIComponent(paymentNotice.orderId)}`}
              >
                View order
              </Link>
              <button
                className="flex min-h-[44px] items-center justify-center rounded-full px-5 text-[12.5px] font-extrabold text-[#5b6f60] transition hover:text-[#153c28]"
                onClick={() => setPaymentNotice(null)}
                type="button"
              >
                Keep shopping
              </button>
            </div>
        </Dialog>
      )}
    </div>
  );
}
