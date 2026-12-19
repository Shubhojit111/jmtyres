"use client";
import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  Eye,
  EyeOff,
  LockKeyhole,
  Mail,
  Phone,
  ShieldCheck,
  Smartphone,
  UserRound,
  X,
} from "lucide-react";
import AccountDashboard from "./AccountDashboard";
import { clearLocalUserData } from "@/lib/clearUserData";

const inputClass =
  "block h-11 w-full rounded-xl border border-[#d5e2d4] bg-white pl-10 pr-3 text-[13px] text-[#152b1c] outline-none transition placeholder:text-[#8a9a8d] focus:border-[#3f7d55] focus:ring-4 focus:ring-[#3f7d55]/12";

const iconClass =
  "pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#7d9182]";

function AuthFrame({ children }) {
  return (
    <div className="relative flex min-h-[calc(100vh-80px)] w-full items-center justify-center overflow-hidden bg-[#eef3ec] px-4 py-10 max-[720px]:min-h-[calc(100vh-66px)] max-[720px]:py-7">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 [background:radial-gradient(60%_55%_at_50%_0%,rgba(23,61,40,.13),transparent_70%)]"
      />
      <div className="relative w-full max-w-[430px]">{children}</div>
    </div>
  );
}

function AuthCard({ children }) {
  return (
    <div className="relative rounded-[24px] border border-[#e0e9de] bg-white p-6 shadow-[0_30px_80px_-32px_rgba(17,45,29,.5)] sm:p-8">
      <a
        aria-label="Close and return to the homepage"
        className="absolute right-4 top-4 grid h-8 w-8 place-items-center rounded-full text-[#6b7d70] transition hover:bg-[#eef3ec] hover:text-[#153c28]"
        href="/"
      >
        <X aria-hidden="true" size={17} />
      </a>
      {children}
    </div>
  );
}

export default function AuthPage({ admin = false, initialMode = "login" }) {
  const [user, setUser] = useState(undefined);
  const [mode, setMode] = useState(initialMode);
  const [showPassword, setShowPassword] = useState(false);
  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    password: "",
  });
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [resetToken, setResetToken] = useState("");
  const [next, setNext] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [otpPhone, setOtpPhone] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [otpDevCode, setOtpDevCode] = useState("");
  const googleButton = useRef(null);
  const googleHandler = useRef(null);

  async function dropSession() {
    await fetch("/api/auth/logout", { method: "POST" });
    clearLocalUserData();
    window.dispatchEvent(new Event("jm-auth-changed"));
  }

  useEffect(() => {
    const search = new URLSearchParams(window.location.search);
    const token = search.get("reset") || "";
    if (token) {
      setResetToken(token);
      setMode("reset");
    }
    const requested = search.get("next") || "";
    if (requested.startsWith("/") && !requested.startsWith("//")) {
      try {
        const destination = new URL(requested, window.location.origin);
        if (destination.origin === window.location.origin)
          setNext(
            `${destination.pathname}${destination.search}${destination.hash}`,
          );
      } catch {
        /* Discard malformed return paths. */
      }
    }
    fetch("/api/auth/me", { cache: "no-store" })
      .then((r) => r.json())
      .then((data) => setUser(data.user))
      .catch(() => setUser(null));
  }, []);

  googleHandler.current = async (credential) => {
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/auth/google", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ credential }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw Error(data.error || "Google sign-in failed.");
      if (admin && data.user.role !== "admin") {
        await dropSession();
        setMessage("This account is not an admin account.");
        return;
      }
      setUser(data.user);
      window.dispatchEvent(new Event("jm-auth-changed"));
      const isAdmin = data.user.role === "admin";
      const destination = isAdmin
        ? next && next.startsWith("/admin")
          ? next
          : "/admin"
        : next && !next.startsWith("/admin")
          ? next
          : "/";
      window.location.assign(destination);
    } catch (error) {
      setMessage(error.message);
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
    if (!clientId || !googleButton.current || !["login", "register"].includes(mode))
      return;
    let active = true;
    const render = () => {
      if (!active || !window.google?.accounts?.id || !googleButton.current)
        return;
      window.google.accounts.id.initialize({
        client_id: clientId,
        callback: (response) => googleHandler.current?.(response.credential),
      });
      window.google.accounts.id.renderButton(googleButton.current, {
        type: "standard",
        theme: "outline",
        size: "large",
        text: mode === "register" ? "signup_with" : "signin_with",
        shape: "pill",
        width: 320,
      });
    };
    if (window.google?.accounts?.id) render();
    else {
      let script = document.querySelector(
        'script[src="https://accounts.google.com/gsi/client"]',
      );
      if (!script) {
        script = document.createElement("script");
        script.src = "https://accounts.google.com/gsi/client";
        script.async = true;
        script.defer = true;
        document.head.appendChild(script);
      }
      script.addEventListener("load", render, { once: true });
    }
    return () => {
      active = false;
      if (googleButton.current) googleButton.current.replaceChildren();
    };
  }, [admin, mode]);

  // Admins landing on the auth pages belong in the console. Redirecting from
  // render would schedule a state update during render (and re-fire on every
  // render), so it happens once here instead.
  useEffect(() => {
    if (user?.role === "admin" && mode !== "reset")
      window.location.assign("/admin");
  }, [user?.role, mode]);

  const change = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));

  function switchMode(nextMode) {
    setMode(nextMode);
    setMessage("");
    setOtpSent(false);
    setOtpCode("");
    setOtpDevCode("");
  }

  function backToLogin() {
    setMode("login");
    setResetToken("");
    setMessage("");
    setOtpSent(false);
    setOtpCode("");
    setOtpDevCode("");
    setForm((prev) => ({ ...prev, password: "" }));
    if (typeof window !== "undefined")
      window.history.replaceState({}, "", window.location.pathname);
  }

  async function sendOtp(resend = false) {
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/auth/otp/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: otpPhone }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok)
        throw Error(data.error || "Could not send the code. Please try again.");
      setOtpSent(true);
      setOtpDevCode(data.devCode || "");
      setMessage(
        resend
          ? "A new code has been sent."
          : "We sent a 6-digit code to your mobile number.",
      );
    } catch (error) {
      setMessage(error.message);
    } finally {
      setBusy(false);
    }
  }

  function changeNumber() {
    setOtpSent(false);
    setOtpCode("");
    setOtpDevCode("");
    setMessage("");
  }

  async function submitOtp(event) {
    event.preventDefault();
    if (!otpSent) return sendOtp();
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/auth/otp/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: otpPhone, code: otpCode }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw Error(data.error || "That code is incorrect.");
      setUser(data.user);
      window.dispatchEvent(new Event("jm-auth-changed"));
      const isAdmin = data.user.role === "admin";
      const destination = isAdmin
        ? next && next.startsWith("/admin")
          ? next
          : "/admin"
        : next && !next.startsWith("/admin")
          ? next
          : "/";
      window.location.assign(destination);
    } catch (error) {
      setMessage(error.message);
    } finally {
      setBusy(false);
    }
  }

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    const endpoint =
      mode === "register"
        ? "register"
        : mode === "forgot"
          ? "forgot-password"
          : mode === "reset"
            ? "reset-password"
            : "login";
    const payload =
      mode === "forgot"
        ? { email: form.email }
        : mode === "reset"
          ? { token: resetToken, password: form.password }
          : mode === "login"
            ? { email: form.email, password: form.password }
            : form;
    try {
      const response = await fetch(`/api/auth/${endpoint}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw Error(data.error || "Please try again.");
      if (mode === "forgot" || mode === "reset") {
        setMessage(data.message);
        if (mode === "reset") {
          setMode("login");
          setResetToken("");
          setUser(null);
          setForm((prev) => ({ ...prev, password: "" }));
          window.history.replaceState({}, "", window.location.pathname);
        }
        return;
      }
      if (admin && data.user.role !== "admin") {
        await dropSession();
        setUser(null);
        setMessage("This account is not an admin account.");
        return;
      }
      window.dispatchEvent(new Event("jm-auth-changed"));
      const isAdmin = data.user.role === "admin";
      const destination = isAdmin
        ? next && next.startsWith("/admin")
          ? next
          : "/admin"
        : next && !next.startsWith("/admin")
          ? next
          : "/";
      window.location.assign(destination);
      return;
    } catch (e) {
      setMessage(e.message);
    } finally {
      setBusy(false);
    }
  }

  if (user === undefined)
    return (
      <AuthFrame>
        <AuthCard>
          <div className="py-6 text-center">
            <span className="mx-auto block h-8 w-8 animate-spin rounded-full border-2 border-[#d5e2d4] border-t-[#2f6b45]" />
            <p className="mt-4 text-[13px] font-semibold text-[#516554]">
              Checking your account…
            </p>
          </div>
        </AuthCard>
      </AuthFrame>
    );

  if (user?.role === "customer" && !admin && mode !== "reset")
    return (
      <div className="mx-auto w-full max-w-[1440px] px-5 py-4 pb-12 sm:px-8 sm:py-6 lg:px-10">
        <AccountDashboard user={user} onLogout={() => setUser(null)} onUserUpdate={setUser} />
      </div>
    );

  if (user?.role === "customer" && admin && mode !== "reset")
    return (
      <AuthFrame>
        <AuthCard>
          <span className="inline-flex rounded-full bg-[#e0ebe0] px-3 py-1 text-[10px] font-extrabold uppercase text-[#2d6541]">
            Owner workspace
          </span>
          <h1 className="mt-4 text-[24px] font-extrabold leading-tight tracking-[-.04em] text-[#112418]">
            Customer account active.
          </h1>
          <p className="mt-2 text-[13px] leading-relaxed text-[#516554]">
            You are signed in as <strong>{user.email}</strong> (customer).
            Accessing the owner workspace requires an administrator account.
          </p>
          <div className="mt-6 flex flex-col gap-2 sm:flex-row">
            <button
              className="inline-flex min-h-[41px] items-center justify-center rounded-full bg-[#153c28] px-5 text-[12px] font-extrabold text-white transition hover:bg-[#1d5136]"
              onClick={async () => {
                await dropSession();
                setUser(null);
              }}
              type="button"
            >
              Sign out &amp; switch account
            </button>
            <a
              className="inline-flex min-h-[41px] items-center justify-center rounded-full border border-[#cbdfcd] bg-white px-5 text-[12px] font-extrabold text-[#153c28] transition hover:bg-[#f3f8f2]"
              href="/"
            >
              Go to homepage
            </a>
          </div>
        </AuthCard>
      </AuthFrame>
    );

  if (user?.role === "admin" && mode !== "reset") {
    return (
      <AuthFrame>
        <AuthCard>
          <p className="py-6 text-center text-[13px] font-semibold text-[#516554]">
            Opening admin panel…
          </p>
        </AuthCard>
      </AuthFrame>
    );
  }

  const isRegister = mode === "register";
  const isForgot = mode === "forgot";
  const isReset = mode === "reset";
  const isOtp = mode === "otp";
  const showTabs = !admin && !isForgot && !isReset && !isOtp;

  const heading = isReset
    ? "Set a new password"
    : isForgot
      ? "Reset your password"
      : isOtp
        ? otpSent
          ? "Enter your code"
          : "Sign in with mobile"
        : isRegister
          ? "Create your account"
          : admin
            ? "Owner sign in"
            : "Welcome back";

  const subheading = isReset
    ? "Choose a strong password for your account."
    : isForgot
      ? "Enter the email on your account and we will send reset instructions."
      : isOtp
        ? otpSent
          ? `We sent a 6-digit code to ${otpPhone}. Enter it below to sign in.`
          : "We will text you a 6-digit code. No password needed."
        : isRegister
          ? "Save your details once, then track orders and requests."
          : admin
            ? "Sign in to manage products, orders and customers."
            : "Sign in to check out faster and follow your orders.";

  const submitLabel = isReset
    ? "Set new password"
    : isForgot
      ? "Request reset"
      : isRegister
        ? "Create account"
        : "Sign in";

  return (
    <AuthFrame>
      <AuthCard>
        <div className="flex items-center gap-2 pr-10 text-[10px] font-extrabold uppercase tracking-[.14em] text-[#2f6b45]">
          <ShieldCheck aria-hidden="true" size={14} />
          {admin ? "Owner access" : "J.M. Tyres account"}
        </div>

        <h1 className="mt-3 text-[26px] font-extrabold leading-tight tracking-[-.04em] text-[#112418] sm:text-[29px]">
          {heading}
        </h1>
        <p className="mt-2 text-[12.5px] leading-relaxed text-[#5b6f60]">
          {subheading}
        </p>

        {showTabs && (
          <div
            aria-label="Account action"
            className="mt-5 grid grid-cols-2 gap-1 rounded-full bg-[#eef3ec] p-1"
            role="tablist"
          >
            <button
              aria-selected={mode === "login"}
              className={`min-h-[36px] rounded-full text-[12px] font-extrabold transition ${
                mode === "login"
                  ? "bg-white text-[#153c28] shadow-[0_2px_8px_rgba(17,45,29,.12)]"
                  : "text-[#5b6f60] hover:text-[#153c28]"
              }`}
              onClick={() => switchMode("login")}
              role="tab"
              type="button"
            >
              Sign in
            </button>
            <button
              aria-selected={mode === "register"}
              className={`min-h-[36px] rounded-full text-[12px] font-extrabold transition ${
                mode === "register"
                  ? "bg-white text-[#153c28] shadow-[0_2px_8px_rgba(17,45,29,.12)]"
                  : "text-[#5b6f60] hover:text-[#153c28]"
              }`}
              onClick={() => switchMode("register")}
              role="tab"
              type="button"
            >
              Create account
            </button>
          </div>
        )}

        <form
          className="mt-5 space-y-3.5"
          onSubmit={isOtp ? submitOtp : submit}
        >
          {!isOtp && isRegister && (
            <label className="block text-[11px] font-bold text-[#22402d]">
              Full name
              <div className="relative mt-1.5">
                <UserRound aria-hidden="true" className={iconClass} size={16} />
                <input
                  autoComplete="name"
                  className={inputClass}
                  onChange={(e) => change("name", e.target.value)}
                  placeholder="e.g. Arun Kumar"
                  required
                  value={form.name}
                />
              </div>
            </label>
          )}

          {!isOtp && !isReset && (
            <label className="block text-[11px] font-bold text-[#22402d]">
              Email address
              <div className="relative mt-1.5">
                <Mail aria-hidden="true" className={iconClass} size={16} />
                <input
                  autoComplete="email"
                  className={inputClass}
                  onChange={(e) => change("email", e.target.value)}
                  placeholder="you@example.com"
                  required
                  type="email"
                  value={form.email}
                />
              </div>
            </label>
          )}

          {!isOtp && isRegister && (
            <label className="block text-[11px] font-bold text-[#22402d]">
              Phone number
              <div className="relative mt-1.5">
                <Phone aria-hidden="true" className={iconClass} size={16} />
                <input
                  autoComplete="tel"
                  className={inputClass}
                  onChange={(e) => change("phone", e.target.value)}
                  placeholder="10-digit mobile number"
                  required
                  type="tel"
                  value={form.phone}
                />
              </div>
            </label>
          )}

          {!isOtp && !isForgot && (
            <label className="block text-[11px] font-bold text-[#22402d]">
              {isReset ? "New password" : "Password"}
              <div className="relative mt-1.5">
                <LockKeyhole aria-hidden="true" className={iconClass} size={16} />
                <input
                  autoComplete={mode === "login" ? "current-password" : "new-password"}
                  className={`${inputClass} pr-11`}
                  minLength={mode === "login" ? 1 : 12}
                  onChange={(e) => change("password", e.target.value)}
                  placeholder={
                    mode === "login"
                      ? "Enter your password"
                      : "At least 12 characters"
                  }
                  required
                  type={showPassword ? "text" : "password"}
                  value={form.password}
                />
                <button
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-2.5 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-full text-[#607565] transition hover:bg-[#eef4ed] hover:text-[#153c28]"
                  onClick={() => setShowPassword((v) => !v)}
                  type="button"
                >
                  {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
              {!isReset && mode !== "login" && (
                <small className="mt-1 block text-[10.5px] font-medium text-[#607565]">
                  At least 12 characters, up to 72 UTF-8 bytes.
                </small>
              )}
            </label>
          )}

          {isOtp && !otpSent && (
            <label className="block text-[11px] font-bold text-[#22402d]">
              Mobile number
              <div className="relative mt-1.5">
                <Phone aria-hidden="true" className={iconClass} size={16} />
                <input
                  autoComplete="tel"
                  className={inputClass}
                  inputMode="tel"
                  onChange={(e) => setOtpPhone(e.target.value)}
                  placeholder="e.g. +91 98330 00000"
                  required
                  type="tel"
                  value={otpPhone}
                />
              </div>
            </label>
          )}

          {isOtp && otpSent && (
            <label className="block text-[11px] font-bold text-[#22402d]">
              6-digit code
              <div className="relative mt-1.5">
                <Smartphone aria-hidden="true" className={iconClass} size={16} />
                <input
                  autoComplete="one-time-code"
                  className={inputClass}
                  inputMode="numeric"
                  maxLength={6}
                  onChange={(e) =>
                    setOtpCode(e.target.value.replace(/\D/g, "").slice(0, 6))
                  }
                  placeholder="123456"
                  required
                  value={otpCode}
                />
              </div>
            </label>
          )}

          {isOtp && otpDevCode && (
            <p className="rounded-lg bg-[#eef3ec] p-3 text-[11px] font-semibold leading-relaxed text-[#285135]">
              Demo mode: your code is {otpDevCode}
            </p>
          )}

          {message && (
            <p
              aria-live="polite"
              className="rounded-lg bg-[#e4eee2] p-3 text-[12px] leading-relaxed text-[#285135]"
              role="status"
            >
              {message}
            </p>
          )}

          <button
            className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full bg-[#153c28] px-5 text-[12.5px] font-extrabold text-white shadow-[0_12px_26px_-14px_rgba(21,60,40,.9)] transition hover:bg-[#1d5136] disabled:cursor-not-allowed disabled:opacity-60"
            disabled={busy}
            type="submit"
          >
            {busy
              ? "Working…"
              : isOtp
                ? otpSent
                  ? "Verify & sign in"
                  : "Send code"
                : submitLabel}
            <ArrowRight aria-hidden="true" size={15} />
          </button>

          {isOtp && otpSent && (
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-[11.5px] font-bold text-[#2c6740]">
              <button
                className="underline-offset-4 hover:underline disabled:opacity-60"
                disabled={busy}
                onClick={() => sendOtp(true)}
                type="button"
              >
                Resend code
              </button>
              <button
                className="underline-offset-4 hover:underline disabled:opacity-60"
                disabled={busy}
                onClick={changeNumber}
                type="button"
              >
                Change number
              </button>
            </div>
          )}
        </form>

        {(mode === "login" || mode === "register") && !admin && (
          <div className="mt-4">
            <div className="mb-3 flex items-center gap-3 text-[9.5px] font-bold uppercase tracking-wide text-[#718174]">
              <span className="h-px flex-1 bg-[#d5e2d4]" />
              or continue with Google
              <span className="h-px flex-1 bg-[#d5e2d4]" />
            </div>
            {process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ? (
              <div className="min-h-[40px]" ref={googleButton} />
            ) : (
              <p className="text-[11px] text-[#657b68]">
                Google sign-in is not configured yet.
              </p>
            )}
            <div className="my-3 flex items-center gap-3 text-[9.5px] font-bold uppercase tracking-wide text-[#718174]">
              <span className="h-px flex-1 bg-[#d5e2d4]" />
              or
              <span className="h-px flex-1 bg-[#d5e2d4]" />
            </div>
            <button
              className="flex min-h-[40px] w-full items-center justify-center gap-2 rounded-full border border-[#cbdfcd] bg-white px-5 text-[12px] font-extrabold text-[#153c28] transition hover:bg-[#f3f8f2]"
              onClick={() => switchMode("otp")}
              type="button"
            >
              <Smartphone aria-hidden="true" size={15} />
              Sign in with mobile OTP
            </button>
          </div>
        )}

        <div className="mt-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-[11.5px] font-bold text-[#2c6740]">
          {isForgot || isReset || isOtp ? (
            <button
              className="underline-offset-4 hover:underline"
              onClick={backToLogin}
              type="button"
            >
              Back to sign in
            </button>
          ) : (
            <button
              className="underline-offset-4 hover:underline"
              onClick={() => switchMode("forgot")}
              type="button"
            >
              Forgot password?
            </button>
          )}
          {!admin && !isForgot && !isReset && !isOtp && (
            <a className="underline-offset-4 hover:underline" href="/find-tyres">
              Browse tyres
            </a>
          )}
        </div>

        {isForgot && (
          <p className="mt-4 text-[10.5px] leading-relaxed text-[#5f7465]">
            Without SMTP, reset instructions are recorded in the protected admin
            demo outbox rather than emailed. A phone number alone cannot deliver
            email.
          </p>
        )}

        <p className="mt-5 flex items-start gap-2 border-t border-[#edf1ec] pt-4 text-[10.5px] leading-relaxed text-[#6b7d70]">
          <LockKeyhole
            aria-hidden="true"
            className="mt-0.5 shrink-0"
            size={13}
          />
          Your session uses an HTTP-only cookie.{" "}
          {admin
            ? "Owner tools are restricted to administrator accounts."
            : "You can browse without signing in."}
        </p>
      </AuthCard>
    </AuthFrame>
  );
}
