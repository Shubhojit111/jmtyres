import { env } from "./env.js";
import { ApiError } from "../utils/validation.js";

export const paymentMode = () => env.payment.mode;
// Standard Web Checkout only needs the Razorpay key pair. Webhook delivery and
// SMTP notifications are configured separately and must not block checkout.
// In production only a live key pair counts as ready — a test key paired with
// PAYMENT_MODE=live must fail closed instead of pretending to be live.
export const liveReady = () => Boolean(
  env.payment.keyId && env.payment.keySecret && (!env.production || env.payment.keyId.startsWith("rzp_live_")),
);
export const webhookReady = () => Boolean(env.payment.webhookSecret);
export const paymentConfig = () => ({
  mode: paymentMode(),
  liveReady: liveReady(),
  webhookReady: webhookReady(),
  keyId: paymentMode() === "live" && liveReady() ? env.payment.keyId : "",
  currency: "INR",
  demoNotice:
    paymentMode() === "demo"
      ? "Simulated test only. No money moves; no real Razorpay verification occurs."
      : "",
});
export async function razorpay(path, opts = {}) {
  const response = await fetch(`https://api.razorpay.com/v1/${path}`, {
    ...opts,
    headers: {
      Authorization: `Basic ${Buffer.from(`${env.payment.keyId}:${env.payment.keySecret}`).toString("base64")}`,
      "Content-Type": "application/json",
      ...(opts.headers || {}),
    },
    signal: AbortSignal.timeout(12000),
  });
  // Some error responses (CDN/nginx challenge pages) are HTML, not JSON —
  // parse defensively so a gateway failure surfaces as ApiError, not SyntaxError.
  let data = null;
  try { data = await response.json(); } catch { data = null; }
  if (response.status === 401)
    throw new ApiError(
      401,
      data?.error?.description || "Payment gateway authentication failed.",
    );
  if (!response.ok)
    throw new ApiError(
      502,
      data?.error?.description ||
        "The payment gateway could not process this request. Try again later.",
    );
  return data;
}
