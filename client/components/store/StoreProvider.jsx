"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, Heart, Lock, MessageCircle, ShoppingCart, X } from "lucide-react";
import { useBusiness } from "@/components/store/BusinessProvider";
import Dialog from "@/components/ui/Dialog";
import { clearLocalUserData } from "@/lib/clearUserData";
import { formatINR } from "@/lib/data/money";
import { notify } from "@/lib/toast";

const StoreContext = createContext(null);
const CART_KEY = "jm_cart_v1";
const WISHLIST_KEY = "jm_wishlist_v1";
const MAX_QTY = 20;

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

function stockCap(item) {
  const stock = Number(item?.stockQty) || 0;
  return stock > 0 ? Math.min(stock, MAX_QTY) : MAX_QTY;
}
export { stockCap };

function sameOriginPath() {
  if (typeof window === "undefined") return "/";
  return `${window.location.pathname}${window.location.search}${window.location.hash}`;
}

function loginHref(next) {
  return `/account?next=${encodeURIComponent(next)}`;
}
function registerHref(next) {
  return `/register?next=${encodeURIComponent(next)}`;
}

export function StoreProvider({ children }) {
  const business = useBusiness();
  const [cart, setCart] = useState([]);
  const [wishlist, setWishlist] = useState([]);
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState(undefined);
  const [loginPrompt, setLoginPrompt] = useState(null);
  const [limitNotice, setLimitNotice] = useState(null);
  const [stockNotice, setStockNotice] = useState(null);
  const cartRef = useRef([]);
  const wishlistRef = useRef([]);
  const userRef = useRef(undefined);
  const userIdRef = useRef(null);
  const pendingGateRef = useRef(null);
  const requireAuthRef = useRef(null);

  useEffect(() => {
    try {
      const savedCart = JSON.parse(localStorage.getItem(CART_KEY) || "[]");
      const savedWishlist = JSON.parse(localStorage.getItem(WISHLIST_KEY) || "[]");
      if (Array.isArray(savedCart)) {
        const valid = savedCart.filter(item => item && item.id && item.qty > 0);
        cartRef.current = valid;
        setCart(valid);
      }
      if (Array.isArray(savedWishlist)) {
        const valid = savedWishlist.filter(item => item && item.id);
        wishlistRef.current = valid;
        setWishlist(valid);
      }
    } catch {
      /* Ignore malformed local storage and start fresh. */
    }
    setReady(true);
  }, []);

  useEffect(() => { cartRef.current = cart; }, [cart]);
  useEffect(() => { wishlistRef.current = wishlist; }, [wishlist]);

  // Refresh saved wishlist lines once the stored list is loaded so prices and
  // stock match the live catalogue (M-09).
  const refreshWishlist = useCallback(async () => {
    const current = wishlistRef.current;
    if (!current.length) return current;
    const results = await Promise.all(current.map(async item => {
      try {
        const response = await fetch(`/api/products/${encodeURIComponent(item.id)}`, { cache: "no-store" });
        if (response.status === 404) return { id: item.id, missing: true };
        const data = await response.json().catch(() => ({}));
        if (!response.ok || !data.product) return { id: item.id, keep: true };
        return { id: item.id, product: data.product };
      } catch {
        return { id: item.id, keep: true };
      }
    }));
    const byId = new Map(results.map(result => [result.id, result]));
    const next = current.flatMap(item => {
      const result = byId.get(item.id);
      if (!result || result.keep) return [item];
      if (result.missing) return [];
      const p = result.product;
      return [{
        ...item,
        slug: p.slug || item.slug,
        name: p.name || item.name,
        brand: p.brand || item.brand,
        category: p.category || item.category,
        size: p.tyre?.size || item.size,
        image: p.images?.[0]?.url || item.image || "",
        pricePaise: p.pricePaise,
        stockQty: p.stockQty,
        isDemo: !!p.isDemo,
      }];
    });
    wishlistRef.current = next;
    setWishlist(next);
    return next;
  }, []);

  useEffect(() => {
    if (!ready) return;
    refreshWishlist().catch(() => {});
  }, [ready, refreshWishlist]);

  // Re-check cart lines against the live catalogue (M-14). Returns the issues
  // so checkout can flag price/stock changes before submitting an order.
  const revalidateCart = useCallback(async () => {
    const current = cartRef.current;
    if (!current.length) return { changed: false, issues: [], items: [] };
    const results = await Promise.all(current.map(async item => {
      try {
        const response = await fetch(`/api/products/${encodeURIComponent(item.id)}`, { cache: "no-store" });
        if (response.status === 404) return { id: item.id, missing: true };
        const data = await response.json().catch(() => ({}));
        if (!response.ok || !data.product) return { id: item.id, unavailable: true };
        return { id: item.id, product: data.product };
      } catch {
        return { id: item.id, unavailable: true };
      }
    }));
    const byId = new Map(results.map(result => [result.id, result]));
    const issues = [];
    let changed = false;
    const next = current.flatMap(item => {
      const result = byId.get(item.id);
      if (!result || result.unavailable) return [item];
      if (result.missing) {
        changed = true;
        issues.push({ type: "removed", id: item.id, name: item.name, message: `${item.name} is no longer available and was removed from your cart.` });
        return [];
      }
      const p = result.product;
      const stockQty = Number(p.stockQty) || 0;
      let qty = item.qty;
      if (stockQty <= 0) {
        changed = true;
        issues.push({ type: "out_of_stock", id: item.id, name: item.name, message: `${item.name} is now out of stock. Remove it to check out.` });
      } else if (qty > stockQty) {
        changed = true;
        qty = stockQty;
        issues.push({ type: "stock", id: item.id, name: item.name, message: `Only ${stockQty} of ${item.name} left — quantity updated.` });
      }
      if (p.pricePaise !== item.pricePaise) {
        changed = true;
        issues.push({ type: "price", id: item.id, name: item.name, from: item.pricePaise, to: p.pricePaise, message: `${item.name} price changed from ${formatINR(item.pricePaise)} to ${formatINR(p.pricePaise)}.` });
      }
      return [{
        ...item,
        qty,
        pricePaise: p.pricePaise,
        stockQty: p.stockQty,
        name: p.name || item.name,
        slug: p.slug || item.slug,
        image: p.images?.[0]?.url || item.image,
        brand: p.brand || item.brand,
        category: p.category || item.category,
        size: p.tyre?.size || item.size,
        isDemo: !!p.isDemo,
      }];
    });
    if (changed) {
      cartRef.current = next;
      setCart(next);
    }
    return { changed, issues, items: next };
  }, []);

  useEffect(() => {
    let alive = true;
    const applyUser = resolved => {
      const nextId = resolved?.id || null;
      const previousId = userIdRef.current;
      // A different account (or a sign-out observed here) must not inherit the
      // previous user's cart, wishlist or saved addresses (H-09).
      if (previousId && previousId !== nextId) {
        clearLocalUserData();
        cartRef.current = [];
        wishlistRef.current = [];
        setCart([]);
        setWishlist([]);
      }
      userIdRef.current = nextId;
      userRef.current = resolved;
      setUser(resolved);
      const pending = pendingGateRef.current;
      if (pending) {
        pendingGateRef.current = null;
        if (resolved) pending.run();
        else requireAuthRef.current?.(pending.kind);
      }
    };
    const load = () => {
      fetch("/api/auth/me", { cache: "no-store" })
        .then(r => r.json())
        .then(data => { if (alive) applyUser(data.user || null); })
        .catch(() => { if (alive) applyUser(null); });
    };
    load();
    window.addEventListener("jm-auth-changed", load);
    return () => { alive = false; window.removeEventListener("jm-auth-changed", load); };
  }, []);

  useEffect(() => {
    if (!ready) return;
    try { localStorage.setItem(CART_KEY, JSON.stringify(cart)); } catch { /* storage may be unavailable */ }
  }, [cart, ready]);
  useEffect(() => {
    if (!ready) return;
    try { localStorage.setItem(WISHLIST_KEY, JSON.stringify(wishlist)); } catch { /* storage may be unavailable */ }
  }, [wishlist, ready]);

  const requireAuth = useCallback(kind => {
    if (!ready) return false;
    setLoginPrompt({ kind });
    return false;
  }, [ready]);
  requireAuthRef.current = requireAuth;

  // A signed-out visitor may browse, but cart/wishlist actions are gated here so
  // every caller (home cards, product page, wishlist page) is covered. While the
  // session is still resolving, queue the action and re-run it once known (M-10).
  const gate = useCallback((kind, run) => {
    const current = userRef.current;
    if (current) return true;
    if (current === undefined) {
      pendingGateRef.current = { kind, run };
      return false;
    }
    return requireAuth(kind);
  }, [requireAuth]);

  // Out-of-stock tyres cannot be bought online; the shop arranges them by chat.
  const notifyOutOfStock = useCallback(product => {
    setStockNotice({
      name: product.name,
      brand: product.brand || "",
      size: product.tyre?.size || "",
    });
    notify.warning(`${product.name} is out of stock — message us to reserve it.`);
  }, []);

  const addToCart = useCallback((product, quantity = 1) => {
    const summary = productSummary(product);
    if (Number(summary.stockQty) <= 0) {
      notifyOutOfStock(product);
      return { blocked: true, outOfStock: true };
    }
    if (!gate("cart", () => addToCart(product, quantity))) return { blocked: true };
    const qty = Math.max(1, Math.min(MAX_QTY, Number(quantity) || 1));
    const cap = stockCap(summary);
    const existing = cartRef.current.find(item => item.id === summary.id);
    const desired = (existing ? existing.qty : 0) + qty;
    setCart(current => {
      const found = current.find(item => item.id === summary.id);
      const base = found ? found.qty : 0;
      const capped = Math.min(base + qty, cap);
      return found
        ? current.map(item => item.id === summary.id ? { ...item, qty: capped } : item)
        : [...current, { ...summary, qty: capped }];
    });
    if (desired > cap) {
      setLimitNotice({ name: summary.name, max: cap });
      notify.warning(`Only ${cap} in stock for ${summary.name}.`);
    } else {
      notify.success(`${summary.name} added to cart.`);
    }
    return summary;
  }, [gate, notifyOutOfStock]);

  const updateQty = useCallback((id, quantity) => {
    setCart(current => current.map(item => {
      if (item.id !== id) return item;
      return { ...item, qty: Math.max(1, Math.min(stockCap(item), Number(quantity) || 1)) };
    }));
  }, []);

  const removeFromCart = useCallback(id => setCart(current => current.filter(item => item.id !== id)), []);
  const clearCart = useCallback(() => setCart([]), []);

  const toggleWishlist = useCallback(product => {
    if (!gate("wishlist", () => toggleWishlist(product))) return { blocked: true };
    const summary = productSummary(product);
    const current = wishlistRef.current;
    const saved = current.some(item => item.id === summary.id);
    const next = saved
      ? current.filter(item => item.id !== summary.id)
      : [...current, summary];
    wishlistRef.current = next;
    setWishlist(next);
    notify.info(saved ? `${summary.name} removed from wishlist.` : `${summary.name} saved to wishlist.`);
    return summary;
  }, [gate]);

  const value = useMemo(() => {
    const cartCount = cart.reduce((sum, item) => sum + item.qty, 0);
    const cartTotalPaise = cart.reduce((sum, item) => sum + item.pricePaise * item.qty, 0);
    return {
      ready, cart, wishlist, cartCount, cartTotalPaise, user,
      addToCart, updateQty, removeFromCart, clearCart, toggleWishlist, notifyOutOfStock,
      refreshWishlist, revalidateCart,
      isWishlisted: id => wishlist.some(item => item.id === id),
    };
  }, [ready, cart, wishlist, user, addToCart, updateQty, removeFromCart, clearCart, toggleWishlist, notifyOutOfStock, refreshWishlist, revalidateCart]);

  const next = sameOriginPath();
  const cartCopy = "Sign in to add tyres to your cart and check out in a couple of taps.";
  const wishlistCopy = "Sign in to save tyres to your wishlist and compare them later.";
  const promptCopy = loginPrompt?.kind === "wishlist" ? wishlistCopy : cartCopy;
  const PromptIcon = loginPrompt?.kind === "wishlist" ? Heart : ShoppingCart;

  const waMessage = limitNotice
    ? `Hello J.M. Tyre Services. I need more than ${limitNotice.max} of "${limitNotice.name}". Please check availability.`
    : "";

  const stockMessage = stockNotice
    ? `Hello J.M. Tyre Services. "${stockNotice.name}"${stockNotice.size ? ` (${stockNotice.size})` : ""} is showing as out of stock on the website. Please tell me when it is available.`
    : "";

  return (
    <StoreContext.Provider value={value}>
      {children}

      {loginPrompt && (
        <Dialog labelledBy="login-prompt-title" onClose={() => setLoginPrompt(null)}>
          <button
            aria-label="Close"
            className="absolute right-3.5 top-3.5 grid h-8 w-8 place-items-center rounded-full text-[#6b7d70] transition hover:bg-[#eef3ec] hover:text-[#153c28]"
            onClick={() => setLoginPrompt(null)}
            type="button"
          >
            <X size={17} />
          </button>
          <span className="grid h-12 w-12 place-items-center rounded-full bg-[#eaf3e8] text-[#235c38]">
            <PromptIcon size={22} />
          </span>
          <h2 className="mt-4 flex items-center gap-2 text-[21px] font-extrabold tracking-[-.05em] text-[#112418]" id="login-prompt-title">
            <Lock className="text-[#2f6b45]" size={17} /> Sign in to continue
          </h2>
          <p className="mt-2 text-[12.5px] leading-relaxed text-[#5b6f60]">{promptCopy}</p>
          <div className="mt-5 flex flex-col gap-2">
            <a className="flex min-h-[44px] items-center justify-center rounded-full bg-[#153c28] px-5 text-[12.5px] font-extrabold text-white transition hover:bg-[#1d5136]" href={loginHref(next)}>
              Sign in
            </a>
            <a className="flex min-h-[44px] items-center justify-center rounded-full border border-[#cbdfcd] bg-white px-5 text-[12.5px] font-extrabold text-[#153c28] transition hover:bg-[#f3f8f2]" href={registerHref(next)}>
              Create an account
            </a>
          </div>
          <p className="mt-3 text-center text-[10.5px] text-[#6b7d70]">Use email, mobile OTP or Google — whichever is easiest.</p>
        </Dialog>
      )}

      {limitNotice && (
        <Dialog labelledBy="limit-notice-title" onClose={() => setLimitNotice(null)}>
          <button
            aria-label="Close"
            className="absolute right-3.5 top-3.5 grid h-8 w-8 place-items-center rounded-full text-[#6b7d70] transition hover:bg-[#f3efe4] hover:text-[#153c28]"
            onClick={() => setLimitNotice(null)}
            type="button"
          >
            <X size={17} />
          </button>
          <span className="grid h-12 w-12 place-items-center rounded-full bg-[#fdf3e2] text-[#8a5713]">
            <AlertTriangle size={22} />
          </span>
          <h2 className="mt-4 text-[21px] font-extrabold tracking-[-.05em] text-[#112418]" id="limit-notice-title">Stock limit reached</h2>
          <p className="mt-2 text-[12.5px] leading-relaxed text-[#5b6f60]">
            You&apos;ve reached the maximum available quantity ({limitNotice.max}) for <strong className="text-[#263c2c]">{limitNotice.name}</strong>.
          </p>
          <p className="mt-2 text-[12.5px] leading-relaxed text-[#5b6f60]">Need more than that? Our team can arrange it.</p>
          <div className="mt-5 flex flex-col gap-2">
            <a
              className="flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-[#25D366] px-5 text-[12.5px] font-extrabold text-[#0b2e17] transition hover:brightness-95"
              href={`https://wa.me/${business.whatsappNumber}?text=${encodeURIComponent(waMessage)}`}
              rel="noopener noreferrer"
              target="_blank"
            >
              Contact us on WhatsApp
            </a>
            <button
              className="flex min-h-[44px] items-center justify-center rounded-full border border-[#dbe6d9] bg-white px-5 text-[12.5px] font-extrabold text-[#153c28] transition hover:bg-[#f3f8f2]"
              onClick={() => setLimitNotice(null)}
              type="button"
            >
              Close
            </button>
          </div>
        </Dialog>
      )}

      {stockNotice && (
        <Dialog
          className="relative w-full max-w-[400px] rounded-[22px] border border-[#e6e0cf] bg-white p-6 shadow-[0_40px_90px_-30px_rgba(11,32,20,.7)] [animation:jm-pop_.24s_cubic-bezier(.2,.8,.25,1)]"
          labelledBy="stock-notice-title"
          onClose={() => setStockNotice(null)}
        >
          <button
            aria-label="Close"
            className="absolute right-3.5 top-3.5 grid h-8 w-8 place-items-center rounded-full text-[#6b7d70] transition hover:bg-[#f3efe4] hover:text-[#153c28]"
            onClick={() => setStockNotice(null)}
            type="button"
          >
            <X size={17} />
          </button>
          <span className="grid h-12 w-12 place-items-center rounded-full bg-[#fdf3e2] text-[#8a5713]">
            <AlertTriangle size={22} />
          </span>
          <h2 className="mt-4 text-[21px] font-extrabold tracking-[-.05em] text-[#112418]" id="stock-notice-title">Out of stock</h2>
          <p className="mt-2 text-[12.5px] leading-relaxed text-[#5b6f60]">
            <strong className="text-[#263c2c]">{stockNotice.name}</strong>
            {stockNotice.size ? ` (${stockNotice.size})` : ""} is not available right now. Message us on WhatsApp and
            our team will tell you the moment it is back in stock.
          </p>
          <div className="mt-5 flex flex-col gap-2">
            <a
              className="flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-[#25D366] px-5 text-[12.5px] font-extrabold text-[#0b2e17] transition hover:brightness-95"
              href={`https://wa.me/${business.whatsappNumber}?text=${encodeURIComponent(stockMessage)}`}
              rel="noopener noreferrer"
              target="_blank"
            >
              <MessageCircle size={15} /> Contact us on WhatsApp
            </a>
            <button
              className="flex min-h-[44px] items-center justify-center rounded-full border border-[#dbe6d9] bg-white px-5 text-[12.5px] font-extrabold text-[#153c28] transition hover:bg-[#f3f8f2]"
              onClick={() => setStockNotice(null)}
              type="button"
            >
              Close
            </button>
          </div>
        </Dialog>
      )}
    </StoreContext.Provider>
  );
}

export function useStore() {
  const context = useContext(StoreContext);
  if (!context) throw new Error("useStore must be used inside StoreProvider");
  return context;
}
