import { redirect, notFound } from "next/navigation";
import { getSessionUser } from "@/lib/backend";
import AdminConsole from "@/components/admin/AdminConsole";
const allowed = [
  "overview",
  "products",
  "oem-sync",
  "product-doctor",
  "orders",
  "invoices",
  "requests",
  "enquiries",
  "mail",
  "customers",
  "content",
  "business",
  "notifications",
  "audit",
];
export const dynamic = "force-dynamic";
export const metadata = {
  title: "Owner Workspace | J.M. Tyres",
  robots: { index: false, follow: false },
};
export default async function AdminPage({ params }) {
  const { section: segments } = await params;
  const section = segments?.[0] || "overview";
  if (segments?.length > 1 || !allowed.includes(section)) notFound();
  const actor = await getSessionUser();
  if (actor?.role !== "admin")
    redirect(
      `/admin/login?next=${encodeURIComponent(section === "overview" ? "/admin" : `/admin/${section}`)}`,
    );
  return <AdminConsole section={section} />;
}
