import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import TyrePreloader from "@/components/ui/TyrePreloader";
import ScrollToTop from "@/components/ui/ScrollToTop";

export default function UserLayout({ children }) {
  return (
    <div className="site-shell min-h-screen flex flex-col bg-white">
      <TyrePreloader />
      <Navbar />
      <main id="main-content" className="flex-1 w-full">
        {children}
      </main>
      <Footer />
      <ScrollToTop />
    </div>
  );
}
