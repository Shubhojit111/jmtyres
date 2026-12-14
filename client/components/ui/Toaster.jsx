"use client";
import { Bounce, ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";

/* Top-right toasts with type-based colours (theme="colored" paints each toast
 * in its semantic colour: green success, red error, amber warning, blue info). */
export default function Toaster() {
  return (
    <ToastContainer
      autoClose={3500}
      closeOnClick
      draggable
      hideProgressBar={false}
      limit={4}
      newestOnTop
      pauseOnFocusLoss
      pauseOnHover
      position="top-right"
      theme="colored"
      transition={Bounce}
    />
  );
}
