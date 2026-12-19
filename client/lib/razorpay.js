/* Shared Razorpay Checkout loader: one in-flight promise for every caller and a
 * failed script tag is removed so a later retry starts clean. */
let loading = null;

export function loadRazorpay() {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("Razorpay checkout is only available in the browser."));
  }
  if (window.Razorpay) return Promise.resolve(window.Razorpay);
  if (loading) return loading;
  loading = new Promise((resolve, reject) => {
    document.querySelectorAll("script[data-jm-razorpay]").forEach((node) => node.remove());
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.dataset.jmRazorpay = "true";
    const fail = () => {
      script.remove();
      loading = null;
      reject(new Error("Razorpay checkout could not load. Check your connection and try again."));
    };
    script.onload = () => {
      if (window.Razorpay) {
        loading = null;
        resolve(window.Razorpay);
      } else {
        fail();
      }
    };
    script.onerror = fail;
    document.body.appendChild(script);
  });
  return loading;
}
