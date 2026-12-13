/* not-found.js — root catch-all for addresses that match no route. */
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import NotFound from "@/components/ui/NotFound";

export default function RootNotFound() {
  return (
    <div className="site-shell min-h-screen flex flex-col bg-white">
      <Navbar />
      <main id="main-content" className="flex-1 w-full">
        <NotFound />
      </main>
      <Footer />
    </div>
  );
}
