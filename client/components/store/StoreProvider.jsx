"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

const StoreContext = createContext(null);
const CART_KEY = "jm_cart_v1";
const WISHLIST_KEY = "jm_wishlist_v1";

function productSummary(product) {
  return {
    id: product.id,
    slug: product.slug,
    name: product.name,
    brand: product.brand,
    category: product.category,
    size: product.tyre?.size || "",
    image: product.images?.[0]?.url || "",
    pricePaise: product.pricePaise,
    stockQty: product.stockQty,
    isDemo: !!product.isDemo,
  };
}

export function StoreProvider({ children }) {
  const [cart, setCart] = useState([]);
  const [wishlist, setWishlist] = useState([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const savedCart = JSON.parse(localStorage.getItem(CART_KEY) || "[]");
      const savedWishlist = JSON.parse(localStorage.getItem(WISHLIST_KEY) || "[]");
      if (Array.isArray(savedCart)) setCart(savedCart.filter(item => item && item.id && item.qty > 0));
      if (Array.isArray(savedWishlist)) setWishlist(savedWishlist.filter(item => item && item.id));
    } catch {
      /* Ignore malformed local storage and start fresh. */
    }
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    try { localStorage.setItem(CART_KEY, JSON.stringify(cart)); } catch { /* storage may be unavailable */ }
  }, [cart, ready]);
  useEffect(() => {
    if (!ready) return;
    try { localStorage.setItem(WISHLIST_KEY, JSON.stringify(wishlist)); } catch { /* storage may be unavailable */ }
  }, [wishlist, ready]);

  const addToCart = useCallback((product, quantity = 1) => {
    const qty = Math.max(1, Math.min(20, Number(quantity) || 1));
    const summary = productSummary(product);
    setCart(current => {
      const existing = current.find(item => item.id === summary.id);
      if (existing) {
        const stock = Number(summary.stockQty) || 0;
        const nextQty = Math.min(stock || existing.qty + qty, existing.qty + qty, 20);
        return current.map(item => item.id === summary.id ? { ...item, qty: nextQty } : item);
      }
      return [...current, { ...summary, qty: Math.min(qty, Number(summary.stockQty) || qty) }];
    });
    return summary;
  }, []);

  const updateQty = useCallback((id, quantity) => {
    setCart(current => current.map(item => {
      if (item.id !== id) return item;
      const max = Number(item.stockQty) || 20;
      return { ...item, qty: Math.max(1, Math.min(max, Number(quantity) || 1)) };
    }));
  }, []);

  const removeFromCart = useCallback(id => setCart(current => current.filter(item => item.id !== id)), []);
  const clearCart = useCallback(() => setCart([]), []);

  const toggleWishlist = useCallback(product => {
    const summary = productSummary(product);
    setWishlist(current => current.some(item => item.id === summary.id)
      ? current.filter(item => item.id !== summary.id)
      : [...current, summary]);
    return summary;
  }, []);

  const value = useMemo(() => {
    const cartCount = cart.reduce((sum, item) => sum + item.qty, 0);
    const cartTotalPaise = cart.reduce((sum, item) => sum + item.pricePaise * item.qty, 0);
    return {
      ready, cart, wishlist, cartCount, cartTotalPaise,
      addToCart, updateQty, removeFromCart, clearCart, toggleWishlist,
      isWishlisted: id => wishlist.some(item => item.id === id),
    };
  }, [ready, cart, wishlist, addToCart, updateQty, removeFromCart, clearCart, toggleWishlist]);

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const context = useContext(StoreContext);
  if (!context) throw new Error("useStore must be used inside StoreProvider");
  return context;
}
