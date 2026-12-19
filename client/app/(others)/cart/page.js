import CartPageClient from "@/components/store/CartPageClient";

export const metadata = {
  title: "Your Cart | J.M. Tyres",
  description: "Review the tyres in your cart and continue to secure checkout.",
  robots: { index: false, follow: false },
};

export default function CartPage() {
  return <CartPageClient />;
}
