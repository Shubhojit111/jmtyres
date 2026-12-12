"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Heart, Minus, Plus, ShoppingCart, Zap } from "lucide-react";
import { useStore } from "@/components/store/StoreProvider";

export default function ProductBuyBox({ product }) {
  const { addToCart, toggleWishlist, isWishlisted } = useStore();
  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState(false);
  const router = useRouter();
  const inStock = Number(product.stockQty) > 0;
  const max = Math.max(1, Math.min(20, Number(product.stockQty) || 1));
  const saved = isWishlisted(product.id);

  const add = () => {
    if (!inStock) return;
    addToCart(product, quantity);
    setAdded(true);
    window.setTimeout(() => setAdded(false), 1600);
  };
  const buyNow = () => {
    if (!inStock) return;
    addToCart(product, quantity);
    router.push("/checkout");
  };

  return (
    <div className="mt-6">
      <div className="flex flex-wrap items-center gap-3">
        <div className="inline-flex h-[48px] items-center rounded-full border border-[#cfddce] bg-white">
          <button aria-label="Decrease quantity" className="flex h-full w-11 items-center justify-center text-[#365c41] disabled:opacity-35" disabled={quantity <= 1} onClick={() => setQuantity((value) => Math.max(1, value - 1))} type="button"><Minus size={15} /></button>
          <span aria-live="polite" className="min-w-[30px] text-center text-[13px] font-extrabold">{quantity}</span>
          <button aria-label="Increase quantity" className="flex h-full w-11 items-center justify-center text-[#365c41] disabled:opacity-35" disabled={quantity >= max} onClick={() => setQuantity((value) => Math.min(max, value + 1))} type="button"><Plus size={15} /></button>
        </div>
        <button
          className={`inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-full px-5 text-[12.5px] font-extrabold transition sm:flex-none ${inStock ? "bg-[#163b27] text-white hover:bg-[#286246]" : "cursor-not-allowed bg-[#edf0ec] text-[#7b8a7d]"}`}
          disabled={!inStock}
          onClick={add}
          type="button"
        >
          {added ? <><Check aria-hidden="true" size={16} /> Added to cart</> : <><ShoppingCart aria-hidden="true" size={16} /> Add to cart</>}
        </button>
        <button
          className={`inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-full border px-5 text-[12.5px] font-extrabold transition sm:flex-none ${inStock ? "border-[#173d28] bg-white text-[#173d28] hover:bg-[#eff6ed]" : "cursor-not-allowed border-[#d9e1d8] text-[#95a096]"}`}
          disabled={!inStock}
          onClick={buyNow}
          type="button"
        >
          <Zap aria-hidden="true" size={16} /> Buy now
        </button>
        <button
          aria-label={saved ? "Remove from wishlist" : "Add to wishlist"}
          aria-pressed={saved}
          className={`inline-flex h-[48px] w-[48px] items-center justify-center rounded-full border transition ${saved ? "border-[#173d28] bg-[#173d28] text-white" : "border-[#cfddce] bg-white text-[#1c3a26] hover:bg-[#eff6ed]"}`}
          onClick={() => toggleWishlist(product)}
          type="button"
        >
          <Heart aria-hidden="true" fill={saved ? "currentColor" : "none"} size={18} />
        </button>
      </div>
      <p className="mt-3 text-[11px] leading-relaxed text-[#697b6a]">
        {inStock ? `${product.stockQty} available. Free fitting at our Mulund West workshop.` : "This tyre is currently unavailable. Call the shop for the next stock update."}
      </p>
    </div>
  );
}
