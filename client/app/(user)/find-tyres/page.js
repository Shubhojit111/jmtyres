import CatalogueClient from "@/components/catalogue/CatalogueClient";

export const metadata = {
  title: "Find Tyres by Size, Brand or Vehicle | J.M. Tyres Mulund West",
  description:
    "Shop every tyre in the J.M. Tyres catalogue. Filter by tyre size, brand, category, price and stock, then buy online with delivery or fitting at Mulund West.",
};

const value = (searchParams, key) =>
  typeof searchParams?.[key] === "string" ? searchParams[key] : "";

export default function FindTyresPage({ searchParams }) {
  return (
    <CatalogueClient
      initial={{
        q: value(searchParams, "q"),
        category: value(searchParams, "category"),
        brand: value(searchParams, "brand"),
        size: value(searchParams, "size"),
        minPrice: value(searchParams, "minPrice"),
        maxPrice: value(searchParams, "maxPrice"),
        availability: value(searchParams, "availability"),
        sort: value(searchParams, "sort") || "newest",
        vehicleType: value(searchParams, "vehicleType"),
        make: value(searchParams, "make"),
        model: value(searchParams, "model"),
        variant: value(searchParams, "variant"),
        year: value(searchParams, "year"),
      }}
    />
  );
}
