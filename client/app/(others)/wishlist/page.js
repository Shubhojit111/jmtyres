import WishlistClient from "@/components/store/WishlistClient";

export const metadata = {
  title: "Wishlist | J.M. Tyres",
  description: "Tyres you saved for later at J.M. Tyre Services, Mulund West.",
  robots: { index: false, follow: false },
};

export default function WishlistPage() {
  return <WishlistClient />;
}
