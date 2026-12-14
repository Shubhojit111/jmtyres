import { redirect } from "next/navigation";

export const metadata = {
  title: "Find Tyres | J.M. Tyre Services Mulund West",
};

export default function CataloguePage({ searchParams }) {
  const params = new URLSearchParams();
  for (const key of ["q", "brand", "category", "size", "minPrice", "maxPrice", "availability", "sort", "vehicleType", "make", "model", "variant", "year"]) {
    const value = searchParams?.[key];
    if (typeof value === "string" && value) params.set(key, value);
  }
  const query = params.toString();
  redirect(`/find-tyres${query ? `?${query}` : ""}`);
}
