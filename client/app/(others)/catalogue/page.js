import { redirect } from "next/navigation";

export const metadata = {
  title: "Find Tyres | J.M. Tyre Services Mulund West",
  alternates: { canonical: "/find-tyres" },
};

export default async function CataloguePage({ searchParams }) {
  const resolved = (await searchParams) || {};
  const params = new URLSearchParams();
  for (const key of ["q", "brand", "category", "size", "minPrice", "maxPrice", "availability", "sort", "vehicleType", "make", "model", "variant", "year"]) {
    const value = resolved[key];
    if (typeof value === "string" && value) params.set(key, value);
  }
  const query = params.toString();
  redirect(`/find-tyres${query ? `?${query}` : ""}`);
}
