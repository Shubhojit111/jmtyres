"use client";
import { useEffect, useMemo, useState } from "react";
import {
  ArrowUpRight,
  Check,
  FileText,
  Heart,
  LayoutGrid,
  Loader2,
  LogOut,
  MapPin,
  MessageCircle,
  PackageCheck,
  Pencil,
  Plus,
  Search,
  ShoppingBag,
  ShoppingCart,
  Star,
  Trash2,
  UserRound,
} from "lucide-react";
import { useStore } from "@/components/store/StoreProvider";
import { useBusiness } from "@/components/store/BusinessProvider";
import { formatDate, formatINR, statusLabel } from "@/lib/data/money";
import { whatsappLink } from "@/lib/data/enquiry";
import { clearLocalUserData } from "@/lib/clearUserData";
import InvoiceModal from "@/components/ui/InvoiceModal";

/* jm_address_v1 is the single-object key that CheckoutClient reads. We keep it in
   sync with the currently-selected/ default address so checkout is unaffected. The
   full list lives under a separate key because CheckoutClient spreads the object it
   reads and the order API schema is strict. */
const ADDRESS_KEY = "jm_address_v1";
const ADDRESS_LIST_KEY = "jm_addresses_v1";

const ADDRESS_FIELDS = [
  "name",
  "phone",
  "email",
  "line1",
  "line2",
  "city",
  "state",
  "pincode",
  "landmark",
];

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

const NAV = [
  { id: "overview", label: "Overview", Icon: LayoutGrid },
  { id: "profile", label: "Profile", Icon: UserRound },
  { id: "addresses", label: "Addresses", Icon: MapPin },
  { id: "orders", label: "Orders", Icon: ShoppingBag },
  { id: "invoices", label: "Invoices", Icon: FileText },
  { id: "requests", label: "Requests", Icon: PackageCheck },
];

const fieldClass =
  "mt-1.5 block min-h-[42px] w-full rounded-xl border border-[#d6e3d5] bg-white px-3 text-[12.5px] font-semibold text-[#183424] outline-none transition focus:border-[#3d7a51] focus:ring-4 focus:ring-[#3d7a51]/10";
const labelClass = "block text-[11.5px] font-bold text-[#365440]";
const phonePattern = /^\+?[0-9][0-9\s()-]{8,20}$/;

function makeId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function")
    return crypto.randomUUID();
  return `addr-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

/** Keep only the checkout-compatible address fields. */
function pickAddress(source) {
  const out = {};
  for (const key of ADDRESS_FIELDS)
    out[key] = typeof source?.[key] === "string" ? source[key] : "";
  return out;
}

function statusTone(value) {
  const v = String(value || "");
  if (["paid", "successful", "completed", "confirmed", "delivered", "approved"].includes(v))
    return "bg-[#e3f1e5] text-[#1f5a34]";
  if (["pending", "awaiting_payment", "placed", "cod_pending", "not_initiated", "partially_paid", "processing"].includes(v))
    return "bg-[#fdf0d8] text-[#8a5a10]";
  if (["rejected", "cancelled", "failed"].includes(v))
    return "bg-[#f9e4e1] text-[#9a3f34]";
  return "bg-[#eef2ec] text-[#4c6353]";
}

function StatusChip({ value }) {
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-[9.5px] font-extrabold uppercase tracking-wide ${statusTone(value)}`}>
      {statusLabel(value)}
    </span>
  );
}

function Pagination({ page, pages, onChange, labelledBy }) {
  if (!(pages > 1)) return null;
  return (
    <nav aria-label={labelledBy} className="mt-5 flex items-center gap-3 text-[12px] font-bold">
      <button
        className="rounded-full border border-[#b7cfb7] px-3.5 py-2 transition hover:bg-[#f1f7f0] disabled:cursor-not-allowed disabled:opacity-45"
        disabled={page <= 1}
        onClick={() => onChange(page - 1)}
        type="button"
      >
        Previous
      </button>
      <span className="text-[#4d6754]">Page {page} of {pages}</span>
      <button
        className="rounded-full border border-[#b7cfb7] px-3.5 py-2 transition hover:bg-[#f1f7f0] disabled:cursor-not-allowed disabled:opacity-45"
        disabled={page >= pages}
        onClick={() => onChange(page + 1)}
        type="button"
      >
        Next
      </button>
    </nav>
  );
}

function LoadingLine({ children }) {
  return (
    <p className="mt-4 flex items-center gap-2 text-[12px] text-[#5d7464]">
      <Loader2 aria-hidden="true" className="animate-spin" size={14} />
      {children}
    </p>
  );
}

function OrderThumbs({ items }) {
  const lines = Array.isArray(items) ? items.slice(0, 4) : [];
  if (!lines.length) return null;
  return (
    <span aria-hidden="true" className="flex -space-x-2.5">
      {lines.map((line, index) => (
        <span
          className="grid h-9 w-9 shrink-0 place-items-center overflow-hidden rounded-full border-2 border-white bg-[#e7eee4] text-[9px] font-extrabold text-[#5d7464]"
          key={line.productId || index}
        >
          {line.image ? (
            <img alt="" className="h-full w-full object-cover" height={36} loading="lazy" src={line.image} width={36} />
          ) : (
            (line.brand || "Tyre").slice(0, 4)
          )}
        </span>
      ))}
    </span>
  );
}

export default function AccountDashboard({ user, onLogout, onUserUpdate }) {
  const business = useBusiness();
  const { wishlist } = useStore();

  const [section, setSection] = useState("overview");

  // Purchase requests
  const [requests, setRequests] = useState(null);
  const [requestPage, setRequestPage] = useState(1);
  const [requestLoading, setRequestLoading] = useState(true);
  const [requestError, setRequestError] = useState("");

  // Orders
  const [orders, setOrders] = useState(null);
  const [orderPage, setOrderPage] = useState(1);
  const [orderLoading, setOrderLoading] = useState(true);
  const [orderError, setOrderError] = useState("");
  const [invoiceOrder, setInvoiceOrder] = useState(null);

  // Profile
  const [profile, setProfile] = useState({ name: user.name, phone: user.phone || "" });
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileNotice, setProfileNotice] = useState(null);

  // Saved addresses
  const [addresses, setAddresses] = useState([]);
  const [addressFormOpen, setAddressFormOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [draft, setDraft] = useState({ ...emptyAddress, label: "" });
  const [addressError, setAddressError] = useState("");
  const [addressNotice, setAddressNotice] = useState("");

  useEffect(() => {
    try {
      const raw = JSON.parse(localStorage.getItem(ADDRESS_LIST_KEY) || "null");
      if (Array.isArray(raw) && raw.length) {
        setAddresses(
          raw
            .filter((entry) => entry && typeof entry === "object")
            .map((entry, index) => ({
              id: entry.id || makeId(),
              label: typeof entry.label === "string" ? entry.label : "",
              ...pickAddress(entry),
              isDefault: Boolean(entry.isDefault) || index === 0,
            })),
        );
        return;
      }
      const legacy = JSON.parse(localStorage.getItem(ADDRESS_KEY) || "null");
      if (legacy && typeof legacy === "object" && (legacy.name || legacy.line1)) {
        setAddresses([
          { id: makeId(), label: "", ...pickAddress(legacy), isDefault: true },
        ]);
      }
    } catch {
      /* Ignore malformed storage and start with an empty list. */
    }
  }, []);

  useEffect(() => {
    let alive = true;
    setRequestError("");
    setRequestLoading(true);
    fetch(`/api/requests/my?page=${requestPage}`, { cache: "no-store" })
      .then(async (response) => {
        const result = await response.json().catch(() => ({}));
        if (!response.ok) throw Error(result.error || "Could not load your requests.");
        if (alive) setRequests(result);
      })
      .catch((error) => {
        if (alive) setRequestError(error.message);
      })
      .finally(() => {
        if (alive) setRequestLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [requestPage]);

  useEffect(() => {
    let alive = true;
    setOrderError("");
    setOrderLoading(true);
    fetch(`/api/orders/my?page=${orderPage}`, { cache: "no-store" })
      .then(async (response) => {
        const result = await response.json().catch(() => ({}));
        if (!response.ok) throw Error(result.error || "Could not load your orders.");
        if (alive) setOrders(result);
      })
      .catch((error) => {
        if (alive) setOrderError(error.message);
      })
      .finally(() => {
        if (alive) setOrderLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [orderPage]);

  const firstName = (user.name || "there").trim().split(" ")[0];
  const initials = (user.name || "")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || "")
    .join("") || "JM";

  const orderCount = orders ? orders.total ?? orders.items.length : null;
  const requestCount = requests ? requests.total ?? requests.items.length : null;

  const stats = useMemo(
    () => [
      { id: "orders", label: "Orders", value: orderCount, Icon: ShoppingBag },
      { id: "requests", label: "Requests", value: requestCount, Icon: PackageCheck },
      { id: "addresses", label: "Saved addresses", value: addresses.length, Icon: MapPin },
      { id: "wishlist", label: "Wishlist", value: wishlist.length, Icon: Heart },
    ],
    [orderCount, requestCount, addresses.length, wishlist.length],
  );

  const recent = useMemo(() => {
    const rows = [];
    (orders?.items || []).forEach((item) =>
      rows.push({
        key: `order-${item.id}`,
        href: `/order/${item.orderId}`,
        title: item.orderId,
        meta: item.items?.length ? `${item.items.length} ${item.items.length === 1 ? "item" : "items"}` : "Order",
        date: item.createdAt,
        amount: item.totalPaise,
        status: item.status,
      }),
    );
    (requests?.items || []).forEach((item) =>
      rows.push({
        key: `request-${item.id}`,
        href: `/account/requests/${item.requestId}`,
        title: item.productSnapshot?.name || item.requestId,
        meta: `Request ${item.requestId}`,
        date: item.createdAt,
        amount: item.totalPaise,
        status: item.status,
      }),
    );
    return rows
      .filter((row) => row.date)
      .sort((a, b) => new Date(b.date) - new Date(a.date))
      .slice(0, 5);
  }, [orders, requests]);

  const defaultAddress = addresses.find((entry) => entry.isDefault) || addresses[0] || null;

  function persistAddresses(list) {
    try {
      localStorage.setItem(ADDRESS_LIST_KEY, JSON.stringify(list));
    } catch {
      /* storage may be unavailable */
    }
    const chosen = list.find((entry) => entry.isDefault) || list[0] || null;
    try {
      if (chosen) localStorage.setItem(ADDRESS_KEY, JSON.stringify(pickAddress(chosen)));
    } catch {
      /* storage may be unavailable */
    }
  }

  function commitAddresses(next) {
    persistAddresses(next);
    setAddresses(next);
  }

  async function saveProfile(event) {
    event.preventDefault();
    setProfileNotice(null);
    const name = profile.name.trim();
    const phone = profile.phone.trim();
    if (!name) {
      setProfileNotice({ type: "error", text: "Enter your full name." });
      return;
    }
    if (!phonePattern.test(phone)) {
      setProfileNotice({
        type: "error",
        text: "Enter a valid phone number, e.g. 9833681909 or +91 98336 81909.",
      });
      return;
    }
    setSavingProfile(true);
    try {
      const response = await fetch("/api/auth/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, phone }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw Error(data.error || "Could not save your profile.");
      if (data.user) {
        setProfile({ name: data.user.name || name, phone: data.user.phone || phone });
        onUserUpdate?.(data.user);
        window.dispatchEvent(new Event("jm-auth-changed"));
      }
      setProfileNotice({ type: "success", text: "Profile saved." });
    } catch (error) {
      setProfileNotice({ type: "error", text: error.message });
    } finally {
      setSavingProfile(false);
    }
  }

  async function signOut() {
    await fetch("/api/auth/logout", { method: "POST" });
    clearLocalUserData();
    window.dispatchEvent(new Event("jm-auth-changed"));
    onLogout();
    window.location.assign("/account");
  }

  function startAddAddress() {
    setEditingId(null);
    setDraft({ ...emptyAddress, label: "" });
    setAddressError("");
    setAddressNotice("");
    setAddressFormOpen(true);
  }

  function startEditAddress(entry) {
    setEditingId(entry.id);
    setDraft({ label: entry.label || "", ...pickAddress(entry) });
    setAddressError("");
    setAddressNotice("");
    setAddressFormOpen(true);
  }

  function cancelAddressForm() {
    setAddressFormOpen(false);
    setEditingId(null);
    setDraft({ ...emptyAddress, label: "" });
    setAddressError("");
  }

  function saveAddress(event) {
    event.preventDefault();
    setAddressError("");
    const clean = pickAddress(draft);
    if (!clean.name.trim()) return setAddressError("Enter the recipient name.");
    if (!phonePattern.test(clean.phone.trim())) return setAddressError("Enter a valid phone number.");
    if (!clean.line1.trim()) return setAddressError("Enter the flat, house or building.");
    if (!clean.city.trim()) return setAddressError("Enter the city.");
    if (!clean.state.trim()) return setAddressError("Enter the state.");
    if (!/^\d{6}$/.test(clean.pincode)) return setAddressError("Enter a 6-digit PIN code.");
    const label = draft.label.trim();
    const next = editingId
      ? addresses.map((entry) =>
          entry.id === editingId ? { ...entry, ...clean, label } : entry,
        )
      : [...addresses, { id: makeId(), label, ...clean, isDefault: addresses.length === 0 }];
    commitAddresses(next);
    setAddressFormOpen(false);
    setEditingId(null);
    setDraft({ ...emptyAddress, label: "" });
    setAddressNotice("Address saved.");
  }

  function setDefaultAddress(id) {
    commitAddresses(addresses.map((entry) => ({ ...entry, isDefault: entry.id === id })));
    setAddressNotice("Default address updated.");
  }

  function deleteAddress(id) {
    let next = addresses.filter((entry) => entry.id !== id);
    if (next.length && !next.some((entry) => entry.isDefault))
      next = next.map((entry, index) => ({ ...entry, isDefault: index === 0 }));
    commitAddresses(next);
    if (editingId === id) cancelAddressForm();
    setAddressNotice("Address removed.");
  }

  function updateDraft(key, value) {
    setDraft((prev) => ({ ...prev, [key]: value }));
  }

  return (
    <div className="mb-12 mt-4 w-full">
      {/* Header */}
      <header className="rounded-[22px] bg-[#eaf2e9] p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-5">
          <div className="flex items-center gap-4">
            <span
              aria-hidden="true"
              className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-[#173d28] text-[17px] font-extrabold text-white"
            >
              {initials}
            </span>
            <div className="min-w-0">
              <span className="rounded-full bg-[#d9e9d8] px-3 py-1 text-[10px] font-extrabold uppercase tracking-wide text-[#2c603f]">
                Customer account
              </span>
              <h1 className="mt-3 text-[28px] font-extrabold tracking-[-.06em] sm:text-[34px]">
                Hello, {firstName}.
              </h1>
              <p className="mt-1 text-[12px] text-[#4f6956]">
                {user.email}
                {user.phone ? ` · ${user.phone}` : ""}
              </p>
              <p className="mt-0.5 text-[11px] text-[#5d7464]">
                Member since {formatDate(user.createdAt)}
              </p>
            </div>
          </div>
          <button
            className="inline-flex items-center gap-2 rounded-full border border-[#9ebba4] bg-white/60 px-4 py-2 text-[12px] font-bold text-[#1f4a30] transition hover:bg-white"
            onClick={signOut}
            type="button"
          >
            <LogOut aria-hidden="true" size={16} />
            Sign out
          </button>
        </div>
      </header>

      <div className="mt-6 grid gap-6 lg:grid-cols-[230px_minmax(0,1fr)]">
        {/* Sidebar / mobile tab row */}
        <nav
          aria-label="Account sections"
          className="flex gap-1.5 overflow-x-auto rounded-2xl border border-[#e1eae0] bg-white p-1.5 lg:h-fit lg:flex-col lg:overflow-visible lg:sticky lg:top-24"
        >
          {NAV.map(({ id, label, Icon }) => {
            const active = section === id;
            return (
              <button
                aria-current={active ? "page" : undefined}
                className={`inline-flex min-h-[42px] shrink-0 items-center gap-2.5 rounded-xl px-3.5 text-[12.5px] font-extrabold transition ${
                  active
                    ? "bg-[#173d28] text-white"
                    : "text-[#3c5a45] hover:bg-[#f1f7f0]"
                }`}
                key={id}
                onClick={() => setSection(id)}
                type="button"
              >
                <Icon aria-hidden="true" size={16} />
                {label}
                {id === "orders" && orderCount != null && (
                  <span className={`ml-auto hidden rounded-full px-2 py-0.5 text-[10px] lg:inline ${active ? "bg-white/20" : "bg-[#eaf3e8] text-[#2b6742]"}`}>
                    {orderCount}
                  </span>
                )}
                {id === "requests" && requestCount != null && (
                  <span className={`ml-auto hidden rounded-full px-2 py-0.5 text-[10px] lg:inline ${active ? "bg-white/20" : "bg-[#eaf3e8] text-[#2b6742]"}`}>
                    {requestCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="min-w-0">
          {/* Overview */}
          {section === "overview" && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {stats.map(({ id, label, value, Icon }) => (
                  <div className="rounded-[16px] border border-[#dfeadd] bg-white p-4" key={id}>
                    <span className="grid h-9 w-9 place-items-center rounded-full bg-[#eaf3e8] text-[#2b6742]">
                      <Icon aria-hidden="true" size={16} />
                    </span>
                    <strong className="mt-3 block text-[22px] font-extrabold tracking-[-.05em] text-[#112418]">
                      {value == null ? "…" : value}
                    </strong>
                    <span className="text-[11px] font-semibold text-[#5d7464]">{label}</span>
                  </div>
                ))}
              </div>

              <section className="rounded-[19px] border border-[#dfeadd] bg-white p-6">
                <h2 className="text-[16px] font-extrabold tracking-[-.04em]">Quick links</h2>
                <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
                  <a className="group flex items-center justify-between rounded-xl border border-[#e3ece1] bg-[#f8fbf7] px-4 py-3 text-[12.5px] font-bold text-[#1f4a30] transition hover:border-[#a9c4aa]" href="/find-tyres">
                    <span className="inline-flex items-center gap-2.5"><Search aria-hidden="true" size={16} /> Find tyres</span>
                    <ArrowUpRight aria-hidden="true" className="text-[#4d6754]" size={15} />
                  </a>
                  <a className="group flex items-center justify-between rounded-xl border border-[#e3ece1] bg-[#f8fbf7] px-4 py-3 text-[12.5px] font-bold text-[#1f4a30] transition hover:border-[#a9c4aa]" href="/wishlist">
                    <span className="inline-flex items-center gap-2.5"><Heart aria-hidden="true" size={16} /> Wishlist ({wishlist.length})</span>
                    <ArrowUpRight aria-hidden="true" className="text-[#4d6754]" size={15} />
                  </a>
                  <a className="group flex items-center justify-between rounded-xl border border-[#e3ece1] bg-[#f8fbf7] px-4 py-3 text-[12.5px] font-bold text-[#1f4a30] transition hover:border-[#a9c4aa]" href="/cart">
                    <span className="inline-flex items-center gap-2.5"><ShoppingCart aria-hidden="true" size={16} /> Cart</span>
                    <ArrowUpRight aria-hidden="true" className="text-[#4d6754]" size={15} />
                  </a>
                  <a
                    className="group flex items-center justify-between rounded-xl border border-[#d7eadd] bg-[#eef8ef] px-4 py-3 text-[12.5px] font-bold text-[#1f5a34] transition hover:border-[#8fc39a]"
                    href={whatsappLink("Hello J.M. Tyre Services, I have a question about my account or order.", business.whatsappNumber)}
                    rel="noreferrer"
                    target="_blank"
                  >
                    <span className="inline-flex items-center gap-2.5"><MessageCircle aria-hidden="true" size={16} /> WhatsApp help</span>
                    <ArrowUpRight aria-hidden="true" className="text-[#3d7a51]" size={15} />
                  </a>
                </div>
              </section>

              <section className="rounded-[19px] border border-[#dfeadd] bg-white p-6">
                <h2 className="text-[16px] font-extrabold tracking-[-.04em]">Recent activity</h2>
                {orderLoading && requestLoading && !recent.length ? (
                  <LoadingLine>Loading your activity…</LoadingLine>
                ) : !recent.length ? (
                  <p className="mt-4 rounded-xl bg-[#f3f7f2] p-5 text-[12.5px] text-[#4d6754]">
                    Nothing here yet. Browse the catalogue and place an order or a purchase request to see it here.
                  </p>
                ) : (
                  <ul className="mt-3 divide-y divide-[#e4ece2]">
                    {recent.map((row) => (
                      <li key={row.key}>
                        <a className="flex flex-wrap items-center justify-between gap-3 py-3.5 hover:text-[#25653c]" href={row.href}>
                          <span className="min-w-0">
                            <strong className="block truncate text-[12.5px]">{row.title}</strong>
                            <small className="mt-0.5 block text-[11px] text-[#67806c]">
                              {formatDate(row.date)} · {row.meta}
                            </small>
                          </span>
                          <span className="flex items-center gap-3">
                            <strong className="text-[12.5px]">{formatINR(row.amount)}</strong>
                            <StatusChip value={row.status} />
                          </span>
                        </a>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>
          )}

          {/* Profile */}
          {section === "profile" && (
            <section className="rounded-[19px] border border-[#e1eae0] bg-white p-6 sm:p-7">
              <h2 className="flex items-center gap-2 text-[20px] font-extrabold tracking-[-.05em]">
                <UserRound aria-hidden="true" size={20} />
                Profile details
              </h2>
              <p className="mt-1.5 text-[12px] text-[#59705e]">
                Keep your contact details up to date so we can reach you about orders and fitting.
              </p>
              <form className="mt-5 grid w-full gap-4 sm:grid-cols-2" onSubmit={saveProfile}>
                <label className={labelClass}>
                  Full name
                  <input
                    autoComplete="name"
                    className={fieldClass}
                    onChange={(event) => setProfile((prev) => ({ ...prev, name: event.target.value }))}
                    required
                    value={profile.name}
                  />
                </label>
                <label className={labelClass}>
                  Phone number
                  <input
                    autoComplete="tel"
                    className={fieldClass}
                    inputMode="tel"
                    onChange={(event) => setProfile((prev) => ({ ...prev, phone: event.target.value }))}
                    placeholder="e.g. 9833681909"
                    required
                    type="tel"
                    value={profile.phone}
                  />
                </label>
                <label className={`${labelClass} sm:col-span-2`}>
                  Email address
                  <input
                    className={`${fieldClass} cursor-not-allowed bg-[#f5f8f4] text-[#5d7464]`}
                    disabled
                    readOnly
                    type="email"
                    value={user.email}
                  />
                  <small className="mt-1 block text-[10.5px] font-medium text-[#607565]">
                    Your email is used to sign in and cannot be changed here.
                  </small>
                </label>
                <div className="sm:col-span-2">
                  <button
                    className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-full bg-[#173d28] px-6 text-[12.5px] font-extrabold text-white transition hover:bg-[#276340] disabled:cursor-not-allowed disabled:opacity-55"
                    disabled={savingProfile}
                    type="submit"
                  >
                    {savingProfile ? <><Loader2 aria-hidden="true" className="animate-spin" size={15} /> Saving…</> : "Save profile"}
                  </button>
                  {profileNotice && (
                    <p
                      aria-live="polite"
                      className={`mt-3 text-[11.5px] font-semibold ${profileNotice.type === "error" ? "text-[#9a3f34]" : "text-[#3a6d49]"}`}
                      role={profileNotice.type === "error" ? "alert" : "status"}
                    >
                      {profileNotice.text}
                    </p>
                  )}
                </div>
              </form>
            </section>
          )}

          {/* Addresses */}
          {section === "addresses" && (
            <section className="rounded-[19px] border border-[#e1eae0] bg-white p-6 sm:p-7">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="flex items-center gap-2 text-[20px] font-extrabold tracking-[-.05em]">
                    <MapPin aria-hidden="true" size={20} />
                    Saved addresses
                  </h2>
                  <p className="mt-1.5 text-[12px] text-[#59705e]">
                    Add delivery addresses. Your default address is used to prefill checkout on this device.
                  </p>
                </div>
                <button
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#173d28] px-4 py-2.5 text-[12px] font-extrabold text-white transition hover:bg-[#276340]"
                  onClick={startAddAddress}
                  type="button"
                >
                  <Plus aria-hidden="true" size={15} />
                  Add address
                </button>
              </div>

              {addressNotice && (
                <p aria-live="polite" className="mt-3 text-[11.5px] font-semibold text-[#3a6d49]" role="status">
                  {addressNotice}
                </p>
              )}

              {addressFormOpen && (
                <form className="mt-5 rounded-[16px] border border-[#dfeadd] bg-[#f8fbf7] p-4 sm:p-5" onSubmit={saveAddress}>
                  <h3 className="text-[13px] font-extrabold text-[#173021]">
                    {editingId ? "Edit address" : "New address"}
                  </h3>
                  <div className="mt-3 grid gap-3.5 sm:grid-cols-2">
                    <label className={labelClass}>
                      Label (optional)
                      <input className={fieldClass} onChange={(event) => updateDraft("label", event.target.value)} placeholder="Home, Work…" value={draft.label} />
                    </label>
                    <label className={labelClass}>
                      Full name
                      <input autoComplete="name" className={fieldClass} onChange={(event) => updateDraft("name", event.target.value)} required value={draft.name} />
                    </label>
                    <label className={labelClass}>
                      Phone number
                      <input autoComplete="tel" className={fieldClass} inputMode="tel" onChange={(event) => updateDraft("phone", event.target.value)} required type="tel" value={draft.phone} />
                    </label>
                    <label className={labelClass}>
                      Email (optional)
                      <input autoComplete="email" className={fieldClass} onChange={(event) => updateDraft("email", event.target.value)} type="email" value={draft.email} />
                    </label>
                    <label className={`${labelClass} sm:col-span-2`}>
                      Flat / house / building
                      <input autoComplete="address-line1" className={fieldClass} onChange={(event) => updateDraft("line1", event.target.value)} required value={draft.line1} />
                    </label>
                    <label className={labelClass}>
                      Street / area (optional)
                      <input autoComplete="address-line2" className={fieldClass} onChange={(event) => updateDraft("line2", event.target.value)} value={draft.line2} />
                    </label>
                    <label className={labelClass}>
                      Landmark (optional)
                      <input className={fieldClass} onChange={(event) => updateDraft("landmark", event.target.value)} value={draft.landmark} />
                    </label>
                    <label className={labelClass}>
                      City
                      <input autoComplete="address-level2" className={fieldClass} onChange={(event) => updateDraft("city", event.target.value)} required value={draft.city} />
                    </label>
                    <label className={labelClass}>
                      State
                      <input autoComplete="address-level1" className={fieldClass} onChange={(event) => updateDraft("state", event.target.value)} required value={draft.state} />
                    </label>
                    <label className={labelClass}>
                      PIN code
                      <input autoComplete="postal-code" className={fieldClass} inputMode="numeric" maxLength={6} onChange={(event) => updateDraft("pincode", event.target.value.replace(/\D/g, "").slice(0, 6))} required value={draft.pincode} />
                    </label>
                  </div>
                  {addressError && (
                    <p className="mt-3 text-[11.5px] font-semibold text-[#9a3f34]" role="alert">
                      {addressError}
                    </p>
                  )}
                  <div className="mt-4 flex flex-wrap gap-2.5">
                    <button className="inline-flex min-h-[40px] items-center gap-2 rounded-full bg-[#173d28] px-5 text-[12px] font-extrabold text-white transition hover:bg-[#276340]" type="submit">
                      <Check aria-hidden="true" size={15} />
                      {editingId ? "Save changes" : "Save address"}
                    </button>
                    <button className="inline-flex min-h-[40px] items-center rounded-full border border-[#cbdfcd] bg-white px-5 text-[12px] font-extrabold text-[#3c5a45] transition hover:bg-[#f1f7f0]" onClick={cancelAddressForm} type="button">
                      Cancel
                    </button>
                  </div>
                </form>
              )}

              {!addresses.length && !addressFormOpen ? (
                <p className="mt-5 rounded-xl bg-[#f3f7f2] p-5 text-[12.5px] text-[#4d6754]">
                  No saved addresses yet. Add one and it will prefill your next checkout.
                </p>
              ) : (
                <ul className="mt-5 grid gap-3">
                  {addresses.map((entry) => (
                    <li
                      className={`rounded-[16px] border p-4 ${entry.isDefault ? "border-[#a9c4aa] bg-[#f4faf3]" : "border-[#e3ece1] bg-white"}`}
                      key={entry.id}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <strong className="text-[13px] text-[#173021]">{entry.name}</strong>
                            {entry.label && (
                              <span className="rounded-full bg-[#eaf3e8] px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-[#2b6742]">
                                {entry.label}
                              </span>
                            )}
                            {entry.isDefault && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-[#173d28] px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-white">
                                <Check aria-hidden="true" size={11} /> Default
                              </span>
                            )}
                          </div>
                          <p className="mt-1.5 text-[11.5px] text-[#4d6754]">
                            {entry.phone}
                            {entry.email ? ` · ${entry.email}` : ""}
                          </p>
                          <p className="mt-0.5 text-[11.5px] leading-relaxed text-[#5d7464]">
                            {[entry.line1, entry.line2, entry.landmark, entry.city, entry.state, entry.pincode]
                              .filter(Boolean)
                              .join(", ")}
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          {!entry.isDefault && (
                            <button
                              className="inline-flex items-center gap-1.5 rounded-full border border-[#cbdfcd] bg-white px-3 py-2 text-[11px] font-extrabold text-[#2b6742] transition hover:bg-[#f1f7f0]"
                              onClick={() => setDefaultAddress(entry.id)}
                              type="button"
                            >
                              <Star aria-hidden="true" size={13} />
                              Set default
                            </button>
                          )}
                          <button
                            aria-label={`Edit address for ${entry.name}`}
                            className="inline-flex items-center gap-1.5 rounded-full border border-[#cbdfcd] bg-white px-3 py-2 text-[11px] font-extrabold text-[#3c5a45] transition hover:bg-[#f1f7f0]"
                            onClick={() => startEditAddress(entry)}
                            type="button"
                          >
                            <Pencil aria-hidden="true" size={13} />
                            Edit
                          </button>
                          <button
                            aria-label={`Delete address for ${entry.name}`}
                            className="inline-flex items-center gap-1.5 rounded-full border border-[#e0c9c4] bg-white px-3 py-2 text-[11px] font-extrabold text-[#9a3f34] transition hover:bg-[#fbeeeb]"
                            onClick={() => deleteAddress(entry.id)}
                            type="button"
                          >
                            <Trash2 aria-hidden="true" size={13} />
                            Delete
                          </button>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              )}

              {defaultAddress && (
                <p className="mt-4 text-[10.5px] text-[#6b7d70]">
                  Checkout on this device will prefill{" "}
                  <strong className="font-bold text-[#3c5a45]">
                    {defaultAddress.label || defaultAddress.name}&rsquo;s
                  </strong>{" "}
                  address.
                </p>
              )}
            </section>
          )}

          {/* Orders */}
          {section === "orders" && (
            <section className="rounded-[19px] border border-[#dfeadd] bg-white p-6 sm:p-7">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="flex items-center gap-2 text-[20px] font-extrabold tracking-[-.05em]">
                  <ShoppingBag aria-hidden="true" size={20} />
                  Your orders
                </h2>
                <a className="text-[12px] font-extrabold text-[#2d6840] underline" href="/find-tyres">
                  Shop tyres <ArrowUpRight aria-hidden="true" className="inline" size={15} />
                </a>
              </div>

              {orderError && (
                <p className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3.5 text-[12px] font-semibold text-red-800" role="alert">
                  {orderError}
                </p>
              )}
              {!orders && orderLoading && !orderError && <LoadingLine>Loading orders…</LoadingLine>}

              {orders &&
                (!orders.items?.length ? (
                  <p className="mt-4 rounded-xl bg-[#f3f7f2] p-5 text-[13px] text-[#4d6754]">
                    No orders yet. Browse the catalogue, add a tyre to your cart and check out.
                  </p>
                ) : (
                  <div className="mt-4 divide-y divide-[#e4ece2]">
                    {(orders.items || []).map((item) => (
                      <div
                        className="flex flex-wrap items-center justify-between gap-3 py-4"
                        key={item.id}
                      >
                        <a
                          className="flex min-w-0 flex-1 items-center gap-3 hover:text-[#25653c]"
                          href={`/order/${item.orderId}`}
                        >
                          <OrderThumbs items={item.items} />
                          <span className="min-w-0">
                            <strong className="block truncate text-[13px]">{item.orderId}</strong>
                            <small className="mt-1 block text-[11px] text-[#67806c]">
                              {formatDate(item.createdAt)} · {item.items.length} {item.items.length === 1 ? "item" : "items"} ·{" "}
                              {item.paymentMethod === "cod" ? "Cash on delivery" : "Online payment"}
                            </small>
                          </span>
                        </a>
                        <div className="flex items-center gap-3">
                          <button
                            className="inline-flex min-h-[32px] items-center gap-1 rounded-full border border-[#c7d9c6] bg-white px-3 text-[11px] font-extrabold text-[#173d28] hover:bg-[#eef5ec]"
                            onClick={() => setInvoiceOrder(item)}
                            type="button"
                          >
                            <FileText aria-hidden="true" size={12} />
                            Invoice
                          </button>
                          <div className="text-right">
                            <strong className="block text-[13px]">{formatINR(item.totalPaise)}</strong>
                            <span className="mt-1 flex flex-wrap justify-end gap-1.5">
                              <StatusChip value={item.status} />
                              <StatusChip value={item.paymentStatus} />
                            </span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                ))}

              {orders && (
                <Pagination
                  labelledBy="Your order pages"
                  onChange={setOrderPage}
                  page={orderPage}
                  pages={orders.pages}
                />
              )}
            </section>
          )}

          {/* Invoices */}
          {section === "invoices" && (
            <section className="rounded-[19px] border border-[#dfeadd] bg-white p-6 sm:p-7">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="flex items-center gap-2 text-[20px] font-extrabold tracking-[-.05em]">
                    <FileText aria-hidden="true" size={20} />
                    Your invoices
                  </h2>
                  <p className="mt-1 text-[12px] text-[#5c7462]">
                    View or print the invoice for any order you have placed.
                  </p>
                </div>
                <a className="text-[12px] font-extrabold text-[#2d6840] underline" href="/find-tyres">
                  Shop tyres <ArrowUpRight aria-hidden="true" className="inline" size={15} />
                </a>
              </div>

              {orderError && (
                <p className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3.5 text-[12px] font-semibold text-red-800" role="alert">
                  {orderError}
                </p>
              )}
              {!orders && orderLoading && !orderError && <LoadingLine>Loading invoices…</LoadingLine>}

              {orders &&
                (!orders.items?.length ? (
                  <p className="mt-4 rounded-xl bg-[#f3f7f2] p-5 text-[13px] text-[#4d6754]">
                    No invoices yet. Invoices appear automatically as soon as you place an order.
                  </p>
                ) : (
                  <div className="mt-4 divide-y divide-[#e4ece2]">
                    {(orders.items || []).map((item) => {
                      const invoice = item.invoice || {};
                      const invoiceNo =
                        invoice.number ||
                        item.invoiceNumber ||
                        `INV-${String(item.orderId || "").replace(/^JM-ORD-/i, "")}`;
                      return (
                      <div
                        className="flex flex-wrap items-center justify-between gap-3 py-4"
                        key={item.id}
                      >
                        <div className="min-w-0">
                          <strong className="flex flex-wrap items-center gap-2 truncate text-[13.5px] font-extrabold text-[#163020]">
                            {invoiceNo}
                            {invoice.customised && (
                              <span className="rounded-full bg-[#e9f2e7] px-2 py-0.5 text-[9px] font-extrabold uppercase tracking-wide text-[#3d6f50]">
                                Updated
                              </span>
                            )}
                          </strong>
                          <small className="mt-0.5 block text-[11px] text-[#67806c]">
                            Order {item.orderId} · {formatDate(invoice.date || item.invoiceDate || item.createdAt)} · {invoice.items?.length || item.items.length} {(invoice.items?.length || item.items.length) === 1 ? "item" : "items"}
                          </small>
                        </div>
                        <div className="flex items-center gap-3">
                          <div className="text-right">
                            <strong className="block text-[13px]">{formatINR(invoice.totalPaise ?? item.totalPaise)}</strong>
                            <StatusChip value={item.paymentStatus} />
                          </div>
                          <button
                            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-[#173d28] px-4 text-[11.5px] font-extrabold text-white transition hover:bg-[#255a3b]"
                            onClick={() => setInvoiceOrder(item)}
                            type="button"
                          >
                            <FileText aria-hidden="true" size={13} />
                            View / Print
                          </button>
                        </div>
                      </div>
                      );
                    })}
                  </div>
                ))}

              {orders && (
                <Pagination
                  labelledBy="Your invoice pages"
                  onChange={setOrderPage}
                  page={orderPage}
                  pages={orders.pages}
                />
              )}
            </section>
          )}

          {/* Requests */}
          {section === "requests" && (
            <section className="rounded-[19px] border border-[#e1eae0] bg-white p-6 sm:p-7">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="flex items-center gap-2 text-[20px] font-extrabold tracking-[-.05em]">
                  <PackageCheck aria-hidden="true" size={20} />
                  Purchase requests
                </h2>
                <a className="text-[12px] font-extrabold text-[#2d6840] underline" href="/find-tyres">
                  Find a tyre <ArrowUpRight aria-hidden="true" className="inline" size={15} />
                </a>
              </div>

              {requestError && (
                <p className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3.5 text-[12px] font-semibold text-red-800" role="alert">
                  {requestError}
                </p>
              )}
              {!requests && requestLoading && !requestError && <LoadingLine>Loading request history…</LoadingLine>}

              {requests &&
                (!requests.items?.length ? (
                  <p className="mt-4 rounded-xl bg-[#f3f7f2] p-5 text-[13px] text-[#4d6754]">
                    No purchase requests yet. Browse tyres without signing in, then submit a request when ready.
                  </p>
                ) : (
                  <div className="mt-4 divide-y divide-[#e4ece2]">
                    {(requests.items || []).map((item) => (
                      <a
                        className="flex flex-wrap items-center justify-between gap-3 py-4 hover:text-[#25653c]"
                        href={`/account/requests/${item.requestId}`}
                        key={item.id}
                      >
                        <span className="flex min-w-0 items-center gap-3">
                          <span aria-hidden="true" className="grid h-9 w-9 shrink-0 place-items-center overflow-hidden rounded-full border border-[#e0e9de] bg-[#eef3ec] text-[9px] font-extrabold text-[#5d7464]">
                            {item.productSnapshot?.image ? (
                              <img alt="" className="h-full w-full object-cover" src={item.productSnapshot.image} />
                            ) : (
                              (item.productSnapshot?.brand || "Tyre").slice(0, 4)
                            )}
                          </span>
                          <span className="min-w-0">
                            <strong className="block truncate text-[13px]">
                              {item.productSnapshot?.name}
                            </strong>
                            <small className="mt-1 block text-[11px] text-[#67806c]">
                              {item.requestId} · {formatDate(item.createdAt)} · Qty {item.quantity}
                            </small>
                          </span>
                        </span>
                        <span className="text-right">
                          <strong className="block text-[13px]">{formatINR(item.totalPaise)}</strong>
                          <span className="mt-1 flex flex-wrap justify-end gap-1.5">
                            <StatusChip value={item.status} />
                            <StatusChip value={item.paymentStatus} />
                          </span>
                        </span>
                      </a>
                    ))}
                  </div>
                ))}

              {requests && (
                <Pagination
                  labelledBy="Your request pages"
                  onChange={setRequestPage}
                  page={requestPage}
                  pages={requests.pages}
                />
              )}
            </section>
          )}
        </div>
      </div>
      <InvoiceModal onClose={() => setInvoiceOrder(null)} order={invoiceOrder} />
    </div>
  );
}
