import CheckoutClient from "@/components/store/CheckoutClient";

export const metadata = {
  title: "Checkout | J.M. Tyres",
  description: "Enter delivery details and pay by UPI, card or cash on delivery.",
};

export default function CheckoutPage() {
  return <CheckoutClient />;
}
