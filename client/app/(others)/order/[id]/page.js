import { notFound, redirect } from "next/navigation";
import { getOrder, getSessionUser } from "@/lib/backend";
import OrderDetailsClient from "@/components/store/OrderDetailsClient";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Order details | J.M. Tyres",
};

export default async function OrderPage({ params }) {
  const actor = await getSessionUser();
  if (!["customer", "admin"].includes(actor?.role)) {
    redirect(`/account?next=${encodeURIComponent(`/order/${params.id}`)}`);
  }
  let order;
  try {
    order = await getOrder(params.id);
  } catch (error) {
    if (error.status === 404) notFound();
    throw error;
  }
  return <OrderDetailsClient initialOrder={order} />;
}
