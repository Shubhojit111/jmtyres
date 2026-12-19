import { notFound, redirect } from "next/navigation";
import { getOrder, getSessionUser } from "@/lib/backend";
import OrderDetailsClient from "@/components/store/OrderDetailsClient";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Order details | J.M. Tyres",
  robots: { index: false, follow: false },
};

export default async function OrderPage({ params }) {
  const { id } = await params;
  const actor = await getSessionUser();
  if (!["customer"].includes(actor?.role)) {
    redirect(`/account?next=${encodeURIComponent(`/order/${id}`)}`);
  }
  let order;
  try {
    order = await getOrder(id);
  } catch (error) {
    if (error.status === 404) notFound();
    throw error;
  }
  return <OrderDetailsClient initialOrder={order} />;
}
