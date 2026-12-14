import { toast } from "react-toastify";

/* Thin wrapper so features describe intent, not the toast library, and every
 * notification shares one consistent look. */
const base = { position: "top-right" };

export const notify = {
  success: (message, options) => toast.success(message, { ...base, ...options }),
  error: (message, options) => toast.error(message, { ...base, ...options }),
  info: (message, options) => toast.info(message, { ...base, ...options }),
  warning: (message, options) => toast.warning(message, { ...base, ...options }),
};
