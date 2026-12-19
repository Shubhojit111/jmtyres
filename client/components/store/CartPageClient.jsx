"use client";
import Link from "next/link";
import { ArrowRight, Minus, Plus, ShoppingBag, Trash2 } from "lucide-react";
import { stockCap, useStore } from "@/components/store/StoreProvider";
import { formatINR } from "@/lib/data/money";

export default function CartPageClient() {
  const { cart, updateQty, removeFromCart, cartTotalPaise, cartCount, ready } = useStore();

  if (!ready) return <div className="mx-auto w-full max-w-[1200px] px-5 py-16 text-[13px] sm:px-8 lg:px-10">Loading your cart…</div>;

  if (!cart.length) {
    return (
      <div className="mx-auto w-full max-w-[1200px] px-5 py-14 sm:px-8 lg:px-10">
        <div className="rounded-[22px] border border-[#e2ebe1] bg-[#f8faf7] px-6 py-16 text-center">
          <ShoppingBag aria-hidden="true" className="mx-auto text-[#6f8a74]" size={42} />
          <h1 className="mt-4 text-[30px] font-extrabold tracking-[-.07em]">Your cart is empty.</h1>
          <p className="mx-auto mt-2 max-w-[420px] text-[13px] leading-relaxed text-[#5b7160]">Browse the catalogue and add the tyres you need. You can buy one tyre or a full set.</p>
          <Link className="mt-6 inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#173d28] px-6 text-[12.5px] font-extrabold text-white hover:bg-[#276340]" href="/find-tyres">Find tyres <ArrowRight size={15} /></Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-[1200px] px-5 pb-14 pt-4 sm:px-8 sm:pt-6 lg:px-10">
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[#e4ebe2] pb-5">
        <div>
          <span className="text-[10px] font-extrabold uppercase tracking-[.16em] text-[#3d7650]">Shopping cart</span>
          <h1 className="mt-1.5 text-[34px] font-extrabold tracking-[-.075em] sm:text-[44px]">Your cart.</h1>
        </div>
        <span className="rounded-full bg-[#eaf3e8] px-3.5 py-1.5 text-[11.5px] font-extrabold text-[#245b38]">{cartCount} {cartCount === 1 ? "tyre" : "tyres"}</span>
      </div>

      <div className="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-3">
          {cart.map((item) => (
            <article className="flex flex-wrap items-center gap-4 rounded-2xl border border-[#e2ebe1] bg-white p-3.5 sm:flex-nowrap" key={item.id}>
              <Link className="h-[86px] w-[104px] shrink-0 overflow-hidden rounded-xl bg-[#eef3ec]" href={`/tyres/${item.slug}`}>
                {item.image ? <img alt={item.name} className="h-full w-full object-cover" height={86} loading="lazy" src={item.image} width={104} /> : <span className="flex h-full items-center justify-center px-2 text-center text-[10px] text-[#617566]">No photo</span>}
              </Link>
              <div className="min-w-0 flex-1">
                <p className="text-[9.5px] font-extrabold uppercase tracking-[.13em] text-[#44734c]">{item.brand}</p>
                <Link className="mt-1 block truncate text-[14px] font-extrabold hover:text-[#2d6840]" href={`/tyres/${item.slug}`}>{item.name}</Link>
                <p className="mt-1 text-[11px] text-[#5b7060]">Size {item.size} · {formatINR(item.pricePaise)} each</p>
                <button className="mt-2 inline-flex items-center gap-1 text-[10.5px] font-bold text-[#9a3f34]" onClick={() => removeFromCart(item.id)} type="button"><Trash2 size={12} /> Remove</button>
              </div>
              <div className="inline-flex h-[38px] items-center rounded-full border border-[#cfddce] bg-white">
                <button aria-label="Decrease quantity" className="flex h-full w-9 items-center justify-center text-[#365c41] disabled:opacity-35" disabled={item.qty <= 1} onClick={() => updateQty(item.id, item.qty - 1)} type="button"><Minus size={13} /></button>
                <span className="min-w-[26px] text-center text-[12px] font-extrabold">{item.qty}</span>
                <button aria-label="Increase quantity" className="flex h-full w-9 items-center justify-center text-[#365c41] disabled:opacity-35" disabled={item.qty >= stockCap(item)} onClick={() => updateQty(item.id, item.qty + 1)} type="button"><Plus size={13} /></button>
              </div>
              <strong className="w-[86px] text-right text-[14px] font-extrabold">{formatINR(item.pricePaise * item.qty)}</strong>
            </article>
          ))}
          <Link className="inline-flex items-center gap-1.5 text-[12px] font-extrabold text-[#2b6742] underline" href="/find-tyres"><ArrowRight className="rotate-180" size={14} /> Continue shopping</Link>
        </div>

        <aside className="rounded-[20px] border border-[#dfeadd] bg-[#f5f9f3] p-5 lg:sticky lg:top-24">
          <h2 className="text-[18px] font-extrabold tracking-[-.04em]">Order summary</h2>
          <dl className="mt-4 space-y-2.5 text-[12.5px]">
            <div className="flex justify-between"><dt className="text-[#5b7160]">Subtotal</dt><dd className="font-bold">{formatINR(cartTotalPaise)}</dd></div>
            <div className="flex justify-between"><dt className="text-[#5b7160]">Fitting at Mulund West</dt><dd className="font-bold text-[#2b6742]">Free</dd></div>
            <div className="flex justify-between"><dt className="text-[#5b7160]">Delivery</dt><dd className="font-bold text-[#2b6742]">Free locally</dd></div>
            <div className="flex justify-between border-t border-[#dbe6d9] pt-3 text-[15px]"><dt className="font-extrabold">Total</dt><dd className="font-extrabold">{formatINR(cartTotalPaise)}</dd></div>
          </dl>
          <Link className="mt-5 flex min-h-[46px] items-center justify-center gap-2 rounded-full bg-[#173d28] px-5 text-[12.5px] font-extrabold text-white hover:bg-[#276340]" href="/checkout">Proceed to checkout <ArrowRight size={15} /></Link>
          <p className="mt-3 text-center text-[10.5px] leading-relaxed text-[#687c6b]">Pay by UPI or cash on delivery.</p>
        </aside>
      </div>
    </div>
  );
}
