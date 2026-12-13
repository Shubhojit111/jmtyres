"use client";
import { useRouter } from "next/navigation";
import { Heart, Zap } from "lucide-react";
import AddToCartButton from "@/components/store/AddToCartButton";
import { useStore } from "@/components/store/StoreProvider";

export default function ProductBuyBox({ product }) {
  const { cart, addToCart, toggleWishlist, isWishlisted } = useStore();
  const router = useRouter();
  const inStock = Number(product.stockQty) > 0;
  const saved = isWishlisted(product.id);

  const buyNow = () => {
    if (!inStock) return;
    if (!cart.some(item => item.id === product.id)) {
      const result = addToCart(product, 1);
      if (result?.blocked) return;
    }
    router.push("/checkout");
  };

  return (
    <div className="mt-6">
      <div className="flex flex-wrap items-center gap-3">
        <AddToCartButton className="flex-1 sm:flex-none" product={product} variant="buy" />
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
          className="inline-flex h-[48px] w-[48px] items-center justify-center rounded-full border border-[#cfddce] bg-white transition duration-200 hover:bg-[#eff6ed]"
          onClick={() => toggleWishlist(product)}
          type="button"
        >
          <Heart
            aria-hidden="true"
            className={`transition-all duration-200 ${saved ? "scale-110 text-[#c2384a]" : "text-[#1c3a26]"}`}
            fill={saved ? "currentColor" : "none"}
            size={18}
          />
        </button>
      </div>
      <p className="mt-3 text-[11px] leading-relaxed text-[#697b6a]">
        {inStock ? `${product.stockQty} available. Free fitting at our Mulund West workshop.` : "This tyre is currently unavailable. Message us on WhatsApp and we'll tell you when it is back in stock."}
      </p>
    </div>
  );
}
