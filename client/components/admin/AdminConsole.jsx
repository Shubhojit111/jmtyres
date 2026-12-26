"use client";
import { useEffect, useState } from "react";
import {
  ArrowUpRight,
  Bell,
  Boxes,
  ClipboardList,
  FileText,
  LayoutDashboard,
  LogOut,
  Mail,
  MailCheck,
  PanelLeftClose,
  PanelLeftOpen,
  PencilRuler,
  RefreshCw,
  ShieldCheck,
  ShoppingBag,
  Stethoscope,
  Store,
  Users,
} from "lucide-react";
import Assets from "@/assets/Assets";
import AdminDashboard from "./Dashboard";
import AdminProducts from "./Products";
import AdminOemSync from "./OemSync";
import AdminProductDoctor from "./ProductDoctor";
import AdminOrders from "./Orders";
import AdminInvoices from "./Invoices";
import AdminRequests from "./Requests";
import AdminEnquiries from "./Enquiries";
import AdminCustomers from "./Customers";
import AdminContent from "./Content";
import AdminBusiness from "./Business";
import AdminMailSettings from "./MailSettings";
import AdminBell from "./AdminBell";
import AdminNotifications from "./Notifications";
import { clearLocalUserData } from "@/lib/clearUserData";

const groups = [
  ["Overview", [["overview", "Overview", LayoutDashboard]]],
  [
    "Inventory",
    [
      ["products", "Products & stock", Boxes],
      ["oem-sync", "OEM sync", RefreshCw],
      ["product-doctor", "Product Doctor", Stethoscope],
      ["orders", "Orders", ShoppingBag],
      ["invoices", "Invoices", FileText],
      ["requests", "Purchase requests", ClipboardList],
    ],
  ],
  ["Customers", [["customers", "Customers", Users]]],
  [
    "Content",
    [
      ["enquiries", "Customer enquiries", Mail],
      ["mail", "Mail settings", MailCheck],
      ["content", "Website content", PencilRuler],
      ["business", "Business details", Store],
    ],
  ],
  [
    "System",
    [
      ["notifications", "Notification log", Bell],
      ["audit", "Admin activity", ShieldCheck],
    ],
  ],
];

const labelOf = (slug) => {
  const flat = groups.flatMap(([, items]) => items);
  const hit = flat.find(([s]) => s === slug) || flat[flat.length - 1];
  return hit[1];
};

export default function AdminConsole({ section = "overview" }) {
  const [user, setUser] = useState(undefined);
  const [config, setConfig] = useState(null);
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    fetch("/api/auth/me", { cache: "no-store" })
      .then((r) => r.json())
      .then((data) => {
        if (data.user?.role !== "admin") window.location.assign("/admin/login");
        else setUser(data.user);
      })
      .catch(() => window.location.assign("/admin/login"));
    fetch("/api/admin/settings")
      .then((r) => r.json())
      .then(setConfig)
      .catch(() => {});
  }, []);

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    clearLocalUserData();
    window.dispatchEvent(new Event("jm-auth-changed"));
    window.location.assign("/admin/login");
  }

  if (user === undefined)
    return (
      <p className="mx-4 my-12 rounded-xl bg-[#eff5ed] p-8 text-[13px] sm:mx-8">
        Checking secure admin session…
      </p>
    );

  const initials = (user.name || "?")
    .trim()
    .split(/\s+/)
    .map((w) => w[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return (
    <div className="admin-app min-h-screen bg-[#f4f8f2]">
      <div
        className={`transition-all duration-200 lg:grid ${
          collapsed
            ? "lg:grid-cols-[72px_minmax(0,1fr)]"
            : "lg:grid-cols-[228px_minmax(0,1fr)]"
        }`}
      >
        <aside
          className={`no-scrollbar flex flex-col bg-[#143b27] text-white lg:sticky lg:top-0 lg:h-screen lg:overflow-y-auto ${
            collapsed ? "p-2.5" : "p-3.5"
          }`}
        >
          <div
            className={`flex items-center gap-2 ${
              collapsed ? "flex-col justify-center" : "justify-between"
            }`}
          >
            {collapsed ? (
              <a
                aria-label="J.M. Tyre Services admin home"
                className="grid h-10 w-10 place-items-center overflow-hidden rounded-xl bg-white"
                href="/admin"
                title="J.M. Tyre Services"
              >
                <img
                  alt="J.M. Tyre Services"
                  className="h-8 w-8 object-contain mix-blend-multiply"
                  height="32"
                  src={Assets.ShopMark}
                  width="32"
                />
              </a>
            ) : (
              <a
                aria-label="J.M. Tyre Services admin home"
                className="flex min-w-0 flex-1 items-center gap-2.5"
                href="/admin"
              >
                <span className="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-xl bg-white">
                  <img
                    alt=""
                    className="h-8 w-8 object-contain mix-blend-multiply"
                    height="32"
                    src={Assets.ShopMark}
                    width="32"
                  />
                </span>
                <span className="min-w-0">
                  <strong className="block truncate text-[15px] font-extrabold leading-tight text-white">
                    JM TYRES.
                  </strong>
                  <small className="block truncate text-[9px] font-bold uppercase tracking-[.18em] text-[#8fae95]">
                    Admin
                  </small>
                </span>
              </a>
            )}
            <button
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#1c4930] text-[#b9d4c0] transition-colors hover:bg-[#265c3e] hover:text-white lg:inline-flex"
              onClick={() => setCollapsed((c) => !c)}
              title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              type="button"
            >
              {collapsed ? (
                <PanelLeftOpen aria-hidden="true" size={16} />
              ) : (
                <PanelLeftClose aria-hidden="true" size={16} />
              )}
            </button>
          </div>

          <nav
            aria-label="Admin navigation"
            className="no-scrollbar mt-4 flex gap-1 overflow-x-auto pb-1 lg:flex-col lg:gap-3 lg:overflow-visible lg:pb-0"
          >
            {groups.map(([group, items]) => (
              <div
                className="flex shrink-0 gap-1 lg:flex-col lg:gap-0.5"
                key={group}
              >
                {!collapsed && (
                  <p className="hidden px-2.5 pb-1 pt-0.5 text-[9px] font-extrabold uppercase tracking-[.16em] text-[#7aa08a] lg:block">
                    {group}
                  </p>
                )}
                {items.map(([slug, label, Icon]) => {
                  const active = section === slug;
                  return (
                    <a
                      aria-current={active ? "page" : undefined}
                      className={`flex min-h-[38px] shrink-0 items-center rounded-xl text-[12px] font-bold transition-colors lg:w-full ${
                        collapsed
                          ? "justify-center px-2"
                          : "gap-2.5 px-2.5"
                      } ${
                        active
                          ? "bg-white font-extrabold text-[#143b27] shadow-[0_4px_14px_rgba(0,0,0,.14)]"
                          : "text-[#b6d1be] hover:bg-[#1c4930] hover:text-white"
                      }`}
                      href={slug === "overview" ? "/admin" : `/admin/${slug}`}
                      key={slug}
                      title={collapsed ? label : undefined}
                    >
                      <Icon
                        aria-hidden="true"
                        className="shrink-0"
                        size={16}
                      />
                      {!collapsed && <span className="truncate">{label}</span>}
                    </a>
                  );
                })}
              </div>
            ))}
            <a
              className={`flex min-h-[36px] shrink-0 items-center rounded-xl text-[11px] font-bold text-[#9bc0a6] transition-colors hover:bg-[#1c4930] hover:text-white lg:mt-1 lg:w-full ${
                collapsed ? "justify-center px-2" : "gap-2 px-2.5"
              }`}
              href="/find-tyres"
              title={collapsed ? "View public catalogue" : undefined}
            >
              <ArrowUpRight aria-hidden="true" className="shrink-0" size={15} />
              {!collapsed && (
                <span className="truncate">View public catalogue</span>
              )}
            </a>
          </nav>

          <div
            className={`mt-4 flex items-center border-t border-[#24543a] pt-3 lg:mt-auto lg:pb-1 ${
              collapsed ? "flex-col gap-2" : "gap-2.5"
            }`}
          >
            <span
              aria-hidden="true"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#1c4930] text-[10px] font-extrabold text-white ring-1 ring-white/20"
            >
              {initials}
            </span>
            {!collapsed && (
              <span className="min-w-0 flex-1">
                <strong className="block truncate text-[11.5px]">
                  {user.name}
                </strong>
                <small className="block truncate text-[10px] text-[#8fae95]">
                  {user.email}
                </small>
              </span>
            )}
            <button
              aria-label="Sign out"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#a9c6b1] transition-colors hover:bg-[#1c4930] hover:text-white"
              onClick={logout}
              title="Sign out"
              type="button"
            >
              <LogOut aria-hidden="true" size={15} />
            </button>
          </div>
        </aside>

        <div className="flex min-w-0 flex-col">
          <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-[#e3eae0] bg-white/95 px-5 py-3 backdrop-blur-sm sm:px-7">
            <div className="flex items-center gap-3">
              <p className="truncate text-[10px] font-extrabold uppercase tracking-[.14em] text-[#3d7650]">
                {labelOf(section)}
              </p>
            </div>
            <div className="flex items-center gap-2.5">
              <AdminBell />
              <a
                className="hidden rounded-full border border-[#d6e4d5] px-3 py-1 text-[11px] font-bold text-[#255437] hover:bg-[#f2f7f0] sm:inline-flex"
                href="/"
              >
                Visit website
              </a>
              <span
                aria-hidden="true"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#e7f2e5] text-[10px] font-extrabold text-[#143b27]"
              >
                {initials}
              </span>
            </div>
          </header>
          <div className="min-w-0 px-5 py-6 sm:px-7">
            <div className="mt-1">
              {section === "overview" ? (
                <AdminDashboard />
              ) : section === "products" ? (
                <AdminProducts />
              ) : section === "oem-sync" ? (
                <AdminOemSync />
              ) : section === "product-doctor" ? (
                <AdminProductDoctor />
              ) : section === "orders" ? (
                <AdminOrders />
              ) : section === "invoices" ? (
                <AdminInvoices />
              ) : section === "requests" ? (
                <AdminRequests />
              ) : section === "enquiries" ? (
                <AdminEnquiries />
              ) : section === "mail" ? (
                <AdminMailSettings />
              ) : section === "customers" ? (
                <AdminCustomers />
              ) : section === "content" ? (
                <AdminContent />
              ) : section === "business" ? (
                <AdminBusiness />
              ) : section === "notifications" ? (
                <AdminNotifications audit={false} />
              ) : (
                <AdminNotifications audit />
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
