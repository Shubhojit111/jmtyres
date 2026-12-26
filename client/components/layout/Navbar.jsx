/* Navbar.jsx — five primary destinations with a structured mobile menu. */
"use client";
import {
  ArrowUpRight,
  Heart,
  MapPin,
  ShieldCheck,
  ShoppingCart,
  UserRound,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import Brand from "@/components/ui/Brand";
import { useStore } from "@/components/store/StoreProvider";
import { useBusiness } from "@/components/store/BusinessProvider";
import { navLinks } from "@/lib/data/nav";

export default function Navbar() {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const [user, setUser] = useState(null);
  const pathname = usePathname();
  const menuRef = useRef(null);
  const { cartCount, wishlist } = useStore();
  const business = useBusiness();

  const isHome = pathname === "/";
  const heroOverlay = isHome && !scrolled && !open;

  useEffect(() => {
    const threshold = isHome ? 180 : 8;
    const update = () => setScrolled(window.scrollY > threshold);
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, [isHome]);
  useEffect(() => {
    let active = true;
    const loadUser = () => {
      fetch("/api/auth/me", { cache: "no-store" })
        .then((response) => response.json())
        .then((data) => {
          if (active) setUser(data.user || null);
        })
        .catch(() => {
          if (active) setUser(null);
        });
    };
    loadUser();
    window.addEventListener("jm-auth-changed", loadUser);
    return () => {
      active = false;
      window.removeEventListener("jm-auth-changed", loadUser);
    };
  }, [pathname]);
  useEffect(() => {
    setOpen(false);
  }, [pathname]);
  useEffect(() => {
    if (!open) return;
    const onKey = (event) => {
      if (event.key === "Escape") {
        setOpen(false);
        menuRef.current?.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);
  useEffect(() => {
    const onResize = () => {
      if (window.innerWidth > 1080) setOpen(false);
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  return (
    <>
    <header
      className={`site-header sticky top-0 z-40 w-full h-20 transition-all duration-300 border- ${
        heroOverlay
          ? "is-top border-transparent bg-gradient-to-b from-black/45 to-transparent text-white"
          : scrolled
            ? "is-scrolled bg-white/95 shadow-[0_8px_28px_rgba(20,31,22,.09)] border-[#ebeee8] backdrop-blur-[14px]"
            : "is-top bg-white border-transparent"
      } max-[720px]:h-[66px]`}
    >
      <div className="header-inner max-w-[1440px] mx-auto w-full h-full flex items-center justify-between gap-5 px-5 sm:px-8 lg:px-10 max-[720px]:gap-2">
        <Brand light={heroOverlay} />
        <nav
          aria-label="Primary navigation"
          className={`header-nav [display:flex] [align-items:center] [justify-content:center] [gap:3px] [margin:0_auto] [&>a]:[display:inline-flex] [&>a]:[align-items:center] [&>a]:[justify-content:center] [&>a]:[min-height:32px] [&>a]:[padding:0_13px] [&>a]:[border-radius:999px] [&>a]:[font-size:12px] [&>a]:[font-weight:700] [&>a]:[white-space:nowrap] [&>a]:[transition:background_.2s_ease,_color_.2s_ease] ${
            heroOverlay
              ? "[&>a]:[background:rgba(255,255,255,.22)] [&>a]:[color:#fff] [&>a]:[backdrop-filter:blur(8px)] [&>a:hover]:[background:rgba(255,255,255,.32)] [&>a:hover]:[color:#fff] [&>a[aria-current=page]]:![background:#153b29] [&>a[aria-current=page]]:![color:#fff] [&>a[aria-current=page]]:![box-shadow:0_4px_14px_rgba(0,0,0,.22)]"
              : "[&>a]:[background:#f3f4f2] [&>a]:[color:#161c18] [&>a:hover]:[background:#dfe9dc] [&>a:hover]:[color:#143723] [&>a[aria-current=page]]:![background:#153b29] [&>a[aria-current=page]]:![color:#fff] [&>a[aria-current=page]]:![box-shadow:0_4px_12px_rgba(16,44,29,.18)] [&>a[aria-current=page]:hover]:![background:#153b29] [&>a[aria-current=page]:hover]:![color:#fff]"
          } [&_.mobile-only-link]:[display:none] max-[1250px]:[&>a]:[padding:0_8px] max-[1250px]:[&>a]:[font-size:10px] max-[970px]:[top:74px] max-[720px]:[top:64px] max-[720px]:[left:6px] max-[720px]:[right:6px] max-[720px]:[max-height:calc(100dvh_-_69px)] [&_.nav-index]:[display:none] [&_.nav-arrow]:[display:none] [&_.nav-label_small]:[display:none] [&_.nav-label]:[display:inline] max-[1200px]:[&>a]:[padding-left:9px] max-[1200px]:[&>a]:[padding-right:9px] max-[1200px]:[&>a]:[font-size:10px] max-[1080px]:[position:absolute] max-[1080px]:[top:78px] max-[1080px]:[left:16px] max-[1080px]:[right:16px] max-[1080px]:[display:none] max-[1080px]:[flex-direction:column] max-[1080px]:[align-items:stretch] max-[1080px]:[gap:0] max-[1080px]:[max-height:calc(100dvh_-_89px)] max-[1080px]:[padding:9px_14px] max-[1080px]:[overflow-y:auto] max-[1080px]:[overscroll-behavior:contain] max-[1080px]:[border:1px_solid_#e2e9e1] max-[1080px]:[border-radius:17px] max-[1080px]:[background:#fff] max-[1080px]:[box-shadow:0_16px_44px_rgba(19,43,26,.15)] max-[1080px]:[&.header-nav-open]:[display:flex] max-[1080px]:[&>a]:[display:grid] max-[1080px]:[&>a]:[grid-template-columns:36px_minmax(0,1fr)_20px] max-[1080px]:[&>a]:[align-items:center] max-[1080px]:[&>a]:[justify-content:stretch] max-[1080px]:[&>a]:[gap:7px] max-[1080px]:[&>a]:[min-height:58px] max-[1080px]:[&>a]:[height:auto] max-[1080px]:[&>a]:[padding:8px_9px] max-[1080px]:[&>a]:[border-bottom:1px_solid_#e9eee8] max-[1080px]:[&>a]:[border-radius:0] max-[1080px]:[&>a]:[background:transparent] max-[1080px]:[&>a]:[color:#161c18] max-[1080px]:[&>a]:[font-size:13px] max-[1080px]:[&>a:hover]:[background:#f2f7f0] max-[1080px]:[&_.nav-index]:[display:inline] max-[1080px]:[&_.nav-index]:[color:#65806b] max-[1080px]:[&_.nav-index]:[font-size:14px] max-[1080px]:[&_.nav-index]:[font-weight:700] max-[1080px]:[&_.nav-label]:[display:flex] max-[1080px]:[&_.nav-label]:[flex-direction:column] max-[1080px]:[&_.nav-label]:[gap:3px] max-[1080px]:[&_.nav-label]:[font-size:14px] max-[1080px]:[&_.nav-label]:[font-weight:800] max-[1080px]:[&_.nav-label_small]:[display:block] max-[1080px]:[&_.nav-label_small]:[color:#657568] max-[1080px]:[&_.nav-label_small]:[font-size:10.5px] max-[1080px]:[&_.nav-label_small]:[font-weight:550] max-[1080px]:[&_.nav-label_small]:[line-height:1.3] max-[1080px]:[&_.nav-label_small]:[white-space:normal] max-[1080px]:[&_.nav-arrow]:[display:inline] max-[1080px]:[&_.nav-arrow]:[color:#52775b] max-[1080px]:[&_.mobile-only-link]:[display:flex] max-[1080px]:[&_.mobile-only-link]:[justify-content:space-between] max-[1080px]:[&_.mobile-only-link]:[min-height:42px] max-[1080px]:[&_.mobile-only-link]:[margin-top:5px] max-[1080px]:[&_.mobile-only-link]:[border:0] max-[1080px]:[&_.mobile-only-link]:[color:#235b3b] max-[1080px]:[&_.mobile-only-link]:[font-weight:800] max-[720px]:[&>a]:[min-height:53px] max-[720px]:[&>a]:[padding:7px_8px] max-[720px]:[&_.nav-label]:[font-size:13px] max-[720px]:[&_.nav-label_small]:[font-size:10px] ${open ? "header-nav-open" : ""}`}
          id="primary-nav"
        >
          {navLinks.map((link, index) => (
            <a
              aria-current={
                pathname === link.href ||
                (link.href === "/services" &&
                  pathname?.startsWith("/services/"))
                  ? "page"
                  : undefined
              }
              href={link.href}
              key={link.href}
              onClick={() => setOpen(false)}
            >
              <span aria-hidden="true" className="nav-index">
                {String(index + 1).padStart(2, "0")}
              </span>
              <span className="nav-label">
                {link.label}
                <small>{link.description}</small>
              </span>
              <ArrowUpRight
                aria-hidden="true"
                className="nav-arrow"
                size={17}
              />
            </a>
          ))}
        </nav>
        <div className="header-actions [display:flex] [align-items:center] [gap:9px] [white-space:nowrap] max-[970px]:[margin-left:auto] max-[1080px]:[margin-left:auto]">
          <a
            aria-label={`Wishlist${wishlist.length ? `, ${wishlist.length} saved` : ""}`}
            className={`header-icon [position:relative] [display:inline-flex] [align-items:center] [justify-content:center] [width:38px] [height:38px] [border-radius:999px] [transition:background_.2s_ease,_border-color_.2s_ease,_color_.2s_ease] max-[720px]:[display:none] ${
              heroOverlay
                ? "border border-white/30 bg-white/15 text-white backdrop-blur-md hover:bg-white/25"
                : "border border-[#c8d0c9] bg-white text-[#183e2a] hover:bg-[#eff5ed]"
            }`}
            href="/wishlist"
            title="Wishlist"
          >
            <Heart aria-hidden="true" size={17} />
            {wishlist.length > 0 && (
              <span className="absolute -right-1 -top-1 flex h-[17px] min-w-[17px] items-center justify-center rounded-full bg-[#173d28] px-1 text-[9px] font-extrabold text-white">
                {wishlist.length}
              </span>
            )}
          </a>
          <a
            aria-label={`Cart${cartCount ? `, ${cartCount} items` : ""}`}
            className={`header-icon [position:relative] [display:inline-flex] [align-items:center] [justify-content:center] [width:38px] [height:38px] [border-radius:999px] [transition:background_.2s_ease,_border-color_.2s_ease,_color_.2s_ease] max-[720px]:[width:34px] max-[720px]:[height:34px] ${
              heroOverlay
                ? "border border-white/30 bg-white/15 text-white backdrop-blur-md hover:bg-white/25"
                : "border border-[#c8d0c9] bg-white text-[#183e2a] hover:bg-[#eff5ed]"
            }`}
            href="/cart"
            title="Cart"
          >
            <ShoppingCart aria-hidden="true" size={17} />
            {cartCount > 0 && (
              <span className="absolute -right-1 -top-1 flex h-[17px] min-w-[17px] items-center justify-center rounded-full bg-[#173d28] px-1 text-[9px] font-extrabold text-white">
                {cartCount}
              </span>
            )}
          </a>
          <a
            className={`header-find [display:inline-flex] [align-items:center] [justify-content:center] [gap:9px] [height:38px] [padding:0_16px] [border-radius:999px] [font-size:12px] [font-weight:750] [transition:transform_.2s_ease,_background_.2s_ease,_color_.2s_ease] [&:hover]:[transform:translateY(-2px)] max-[1250px]:[padding:0_11px] max-[1250px]:[font-size:10px] max-[970px]:[display:none] max-[1080px]:[display:none] ${
              heroOverlay
                ? "border border-white/30 bg-white/15 text-white backdrop-blur-md hover:bg-white/25"
                : "border border-[#c8d0c9] bg-white text-[#183e2a]"
            }`}
            href={business.mapHref}
            rel="noopener noreferrer"
            target="_blank"
          >
            <MapPin aria-hidden="true" size={15} strokeWidth={1.9} /> Find our
            shop
          </a>
          <a
            className={`header-call [display:inline-flex] [align-items:center] [justify-content:center] [gap:9px] [height:38px] [padding:0_18px] [border-radius:999px] [font-size:12px] [font-weight:750] [transition:transform_.2s_ease,_background_.2s_ease,_color_.2s_ease] [&:hover]:[transform:translateY(-2px)] max-[1250px]:[padding:0_11px] max-[1250px]:[font-size:10px] max-[720px]:[height:34px] max-[720px]:[padding:0_11px] max-[720px]:[font-size:10px] max-[720px]:[gap:3px] max-[720px]:[&_svg]:[width:13px] max-[375px]:[font-size:9px] max-[375px]:[padding:0_8px] ${
              heroOverlay
                ? "bg-[#102c1d] text-white hover:bg-[#245135]"
                : "bg-[#102c1d] text-white hover:bg-[#245135]"
            }`}
            href={business.phoneHref}
          >
            Call now{" "}
            <ArrowUpRight aria-hidden="true" size={16} strokeWidth={2} />
          </a>
          <a
            aria-label={
              user?.role === "admin"
                ? "Open admin panel"
                : user?.role === "customer"
                  ? "Open my account"
                  : "Sign in or create an account"
            }
            className={`header-account [display:inline-flex] [align-items:center] [justify-content:center] [gap:6px] [height:38px] [padding:0_12px] [border-radius:999px] [font-size:11px] [font-weight:800] [white-space:nowrap] [transition:background_.2s_ease,_color_.2s_ease] max-[720px]:[width:34px] max-[720px]:[height:34px] max-[720px]:[padding:0] max-[720px]:[gap:0] ${
              heroOverlay
                ? "border border-white/30 bg-white/15 text-white backdrop-blur-md hover:bg-white/25"
                : "border border-[#c8d0c9] bg-white text-[#183e2a] hover:bg-[#eff5ed]"
            }`}
            href={user?.role === "admin" ? "/admin" : "/account"}
            title={
              user?.role === "admin"
                ? "Admin panel"
                : user?.role === "customer"
                  ? "My account"
                  : "Sign in or create an account"
            }
          >
            {user?.role === "admin" ? (
              <ShieldCheck aria-hidden="true" size={16} />
            ) : (
              <UserRound aria-hidden="true" size={16} />
            )}
            <span className="max-[720px]:[display:none]">
              {user?.role === "admin"
                ? "Admin panel"
                : user?.role === "customer"
                  ? "My account"
                  : "Sign in"}
            </span>
          </a>
        </div>
        <button
          aria-controls="primary-nav"
          aria-expanded={open}
          aria-label={open ? "Close menu" : "Open menu"}
          className={`menu-toggle [display:none] [align-items:center] [justify-content:center] [border:0] [background:#f1f3ef] [width:38px] [height:38px] [border-radius:50%] [transition:background_.25s_ease,_transform_.25s_ease] [&:active]:[transform:scale(.92)] max-[970px]:[display:inline-flex] max-[720px]:[width:34px] max-[720px]:[height:34px] max-[720px]:[flex:0_0_auto] max-[1080px]:[display:inline-flex] ${open ? "menu-toggle-open" : ""}`}
          onClick={() => setOpen((value) => !value)}
          ref={menuRef}
          type="button"
        >
          <span
            aria-hidden="true"
            className={`menu-bars${open ? " is-open" : ""}`}
          >
            <span />
            <span />
            <span />
          </span>
        </button>
      </div>
    </header>
    </>
  );
}
