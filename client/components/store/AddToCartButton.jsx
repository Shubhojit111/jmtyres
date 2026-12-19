"use client";
import { Check, MessageCircle, Minus, Plus, ShoppingCart } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useStore } from "@/components/store/StoreProvider";

// One control for every product tile and buy box: it starts as "Add to cart"
// and, once the tyre is in the cart, becomes the − qty + stepper for that line.
// Out-of-stock tyres cannot be bought online, so the button opens the WhatsApp popup.
export default function AddToCartButton({ product, variant = "card", className = "" }) {
  const { cart, addToCart, updateQty, removeFromCart, notifyOutOfStock } = useStore();
  const [added, setAdded] = useState(false);
  const timerRef = useRef(null);
  useEffect(() => () => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
  }, []);
  const buy = variant === "buy";
  const inStock = Number(product.stockQty) > 0;
  const cap = Math.max(1, Math.min(20, Number(product.stockQty) || 1));
  const line = cart.find(item => item.id === product.id);

  const base = buy
    ? "min-h-[48px] gap-2 rounded-full px-5 text-[12.5px]"
    : "min-h-[40px] gap-1.5 rounded-full px-3 text-[11.5px]";
  const icon = buy ? 16 : 14;

  if (!inStock) {
    return (
      <button
        className={`inline-flex items-center justify-center border border-[#e0cfa9] bg-[#fdf3e2] font-extrabold text-[#8a5713] transition hover:bg-[#f7ead4] ${base} ${className}`}
        onClick={() => notifyOutOfStock(product)}
        type="button"
      >
        <MessageCircle aria-hidden="true" size={icon} />
        {buy ? "Contact us on WhatsApp" : "Contact us"}
      </button>
    );
  }

  if (line) {
    return (
      <div
        aria-label={`Quantity for ${product.name}`}
        className={`inline-flex items-center justify-between rounded-full border border-[#cfddce] bg-white ${buy ? "h-[48px]" : "h-[40px]"} ${className}`}
        role="group"
      >
        <button
          aria-label="Decrease quantity"
          className={`flex h-full ${buy ? "w-11" : "w-9"} items-center justify-center text-[#365c41] transition hover:text-[#173d28]`}
          onClick={() => (line.qty <= 1 ? removeFromCart(product.id) : updateQty(product.id, line.qty - 1))}
          type="button"
        >
          <Minus aria-hidden="true" size={buy ? 15 : 13} />
        </button>
        <span
          aria-live="polite"
          className={`text-center font-extrabold ${buy ? "min-w-[30px] text-[13px]" : "min-w-[26px] text-[12px]"}`}
        >
          {line.qty}
        </span>
        <button
          aria-label="Increase quantity"
          className={`flex h-full ${buy ? "w-11" : "w-9"} items-center justify-center text-[#365c41] transition hover:text-[#173d28] disabled:opacity-35`}
          disabled={line.qty >= cap}
          onClick={() => updateQty(product.id, line.qty + 1)}
          type="button"
        >
          <Plus aria-hidden="true" size={buy ? 15 : 13} />
        </button>
      </div>
    );
  }

  const add = () => {
    const result = addToCart(product, 1);
    if (result?.blocked) return;
    setAdded(true);
    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => setAdded(false), 1400);
  };

  return (
    <button
      className={`inline-flex items-center justify-center bg-[#163b27] font-extrabold text-white transition hover:bg-[#286246] ${base} ${className}`}
      onClick={add}
      type="button"
    >
      {added ? (
        <>
          <Check aria-hidden="true" size={icon} /> Added
        </>
      ) : (
        <>
          <ShoppingCart aria-hidden="true" size={icon} /> Add to cart
        </>
      )}
    </button>
  );
}
