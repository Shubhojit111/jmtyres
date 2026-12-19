import { notFound } from "next/navigation";
import { redirect } from "next/navigation";
import { getSessionUser, getProduct } from "@/lib/backend";
import RequestForm from "@/components/account/RequestForm";
export const dynamic = "force-dynamic";
export const metadata = {
  title: "Purchase request | J.M. Tyres",
  robots: { index: false, follow: false },
};
export default async function PurchaseRequestPage({ params }) {
  const { slug } = await params;
  let product;
  try {
    product = await getProduct(slug);
  } catch (error) {
    if (error.status === 404) notFound();
    throw error;
  }
  const actor = await getSessionUser();
  if (!["customer", "admin"].includes(actor?.role))
    redirect(`/account?next=${encodeURIComponent(`/request/${slug}`)}`);
  return <RequestForm product={product} />;
}
