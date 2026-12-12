import { env } from "./env.js";
import { ApiError } from "../utils/validation.js";

export const paymentMode = () => env.payment.mode;
// Standard Web Checkout only needs the Razorpay key pair. Webhook delivery and
// SMTP notifications are configured separately and must not block checkout.
export const liveReady = () => Boolean(env.payment.keyId && env.payment.keySecret);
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
  const data = await response.json();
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
