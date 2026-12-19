import { redirect } from "next/navigation";
import RequestDetails from "@/components/account/RequestDetails";
import { getSessionUser } from "@/lib/backend";
export const dynamic = "force-dynamic";
export const metadata = {
  title: "Purchase request | J.M. Tyres",
  robots: { index: false, follow: false },
};
export default async function RequestPage({ params }) {
  const { id } = await params;
  const actor = await getSessionUser();
  if (!["customer", "admin"].includes(actor?.role))
    redirect(
      `/account?next=${encodeURIComponent(`/account/requests/${id}`)}`,
    );
  return <RequestDetails id={id} admin={actor.role === "admin"} />;
}
