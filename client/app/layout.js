/* layout.js — HTML shell, SEO metadata, the persistent navigation, and the contact footer. */
import MotionDirector from "@/components/ui/MotionDirector";
import Toaster from "@/components/ui/Toaster";
import { StoreProvider } from "@/components/store/StoreProvider";
import { BusinessProvider } from "@/components/store/BusinessProvider";
import Assets from "@/assets/Assets";
import { getBusiness } from "@/lib/backend";
import { siteUrl } from "@/lib/seo";
import "./globals.css";
import "@/styles/tailwind-residual.css";

export const metadata = {
  metadataBase: new URL(siteUrl),
  title: "J.M. Tyre Services | Tyres & Wheel Care in Mulund West",
  description:
    "Find tyres for cars, SUVs, bikes and commercial vehicles, plus fitting, wheel alignment, balancing and puncture repair at J.M. Tyre Services, Mulund West, Mumbai.",
  applicationName: "J.M. Tyre Services",
  alternates: { canonical: "/" },
  openGraph: {
    title: "J.M. Tyre Services — Tyres & Wheel Care in Mulund West",
    description:
      "Ask our local team about tyre fitment, puncture help, alignment and balancing in Mulund West. Call or prepare a WhatsApp enquiry.",
    type: "website",
    locale: "en_IN",
    url: "/",
    siteName: "J.M. Tyre Services",
    images: [
      {
        url: Assets.Storefront,
        width: 1200,
        height: 630,
        alt: "J.M. Tyre Services shop in Mulund West",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "J.M. Tyre Services — Tyres & Wheel Care in Mulund West",
    description:
      "Tyres, fitting, wheel alignment and balancing in Mulund West, Mumbai.",
    images: [Assets.Storefront],
  },
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#ffffff",
};

export default async function RootLayout({ children }) {
  const business = await getBusiness();
  return (
    <html lang="en-IN">
      <body>
        <BusinessProvider initial={business || undefined}>
          <StoreProvider>
            {children}
            <MotionDirector />
            <Toaster />
          </StoreProvider>
        </BusinessProvider>
      </body>
    </html>
  );
}
