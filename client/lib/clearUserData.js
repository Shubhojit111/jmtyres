/* Remove every browser-persisted, user-scoped value on sign-out or account switch.
 * Keep this list in sync with the keys written by StoreProvider, CheckoutClient and
 * AccountDashboard. */
export const USER_STORAGE_KEYS = [
  "jm_cart_v1",
  "jm_wishlist_v1",
  "jm_address_v1",
  "jm_addresses_v1",
];

export function clearLocalUserData() {
  if (typeof window === "undefined") return;
  try {
    for (const key of USER_STORAGE_KEYS) window.localStorage.removeItem(key);
  } catch {
    /* Storage can be unavailable (private mode, quota); nothing else to clear. */
  }
}
