import Navbar from "@/components/layout/Navbar";

export default function AuthLayout({ children }) {
  return (
    <div className="site-shell min-h-screen flex flex-col bg-white">
      <Navbar />
      <main id="main-content" className="flex-1 w-full">
        {children}
      </main>
    </div>
  );
}
