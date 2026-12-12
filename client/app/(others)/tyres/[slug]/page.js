import { notFound } from "next/navigation";
import Link from "next/link";
import {
  BadgeCheck,
  ChevronRight,
  CircleCheck,
  MapPin,
  ShieldCheck,
  Truck,
  Wrench,
} from "lucide-react";
import { getProduct } from "@/lib/backend";
import { formatINR } from "@/lib/data/money";
import ProductGallery from "@/components/catalogue/ProductGallery";
import ProductBuyBox from "@/components/catalogue/ProductBuyBox";

export const dynamic = "force-dynamic";
export async function generateMetadata({ params }) {
  try {
    const product = await getProduct(params.slug);
    return {
      title: `${product.name} ${product.tyre.size} | J.M. Tyres`,
      description: `${product.brand} tyre ${product.tyre.size} at ${formatINR(product.pricePaise)}. Buy online with fitting at J.M. Tyre Services, Mulund West.`,
    };
  } catch {
    return { title: "Tyre not found | J.M. Tyres" };
  }
}
export default async function ProductPage({ params }) {
  let product;
  try {
    product = await getProduct(params.slug);
  } catch (error) {
    if (error.status === 404) notFound();
    throw error;
  }
  const specs = [
    ["Tyre size", product.tyre.size],
    ["Width", `${product.tyre.width} mm`],
    ["Aspect ratio", `${product.tyre.aspectRatio}%`],
    ["Rim diameter", `${product.tyre.rimDiameter} in`],
    ["Load index", product.tyre.loadIndex || "Ask owner"],
    ["Speed rating", product.tyre.speedRating || "Ask owner"],
    ["Tyre type", product.tyre.type],
    ["SKU", product.sku],
  ];
  const inStock = Number(product.stockQty) > 0;
  return (
    <article className="mx-auto w-full max-w-[1440px] px-5 pb-14 pt-3 sm:px-8 sm:pt-5 lg:px-10">
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1 text-[11px] font-semibold text-[#64796a]">
        <Link className="hover:text-[#245b38]" href="/">Home</Link>
        <ChevronRight aria-hidden="true" size={12} />
        <Link className="hover:text-[#245b38]" href="/find-tyres">Find tyres</Link>
        <ChevronRight aria-hidden="true" size={12} />
        <span className="truncate text-[#183424]">{product.name}</span>
      </nav>

      {product.isDemo && (
        <div className="mt-4 rounded-xl border border-[#b9d2b9] bg-[#ecf5eb] p-3.5 text-[11.5px] font-bold text-[#35593d]">
          DEMO PRODUCT — sample name, stock, price and imagery are for testing. Not an actual listed tyre.
        </div>
      )}

      <div className="mt-4 grid gap-7 lg:grid-cols-[minmax(0,.92fr)_minmax(0,1.08fr)] xl:gap-10">
        <div className="lg:sticky lg:top-24 lg:self-start">
          <ProductGallery images={product.images} name={product.name} />
        </div>

        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-[#e0eee0] px-3 py-1 text-[10px] font-extrabold uppercase tracking-widest text-[#2b6140]">{product.brand}</span>
            <span className="rounded-full bg-[#f0f3ef] px-3 py-1 text-[10px] font-extrabold uppercase tracking-widest text-[#4b6251]">{product.category}</span>
            {inStock && <span className="inline-flex items-center gap-1 rounded-full bg-[#e4efe4] px-3 py-1 text-[10px] font-extrabold text-[#28593a]"><CircleCheck size={12} /> In stock</span>}
          </div>
          <h1 className="mt-4 text-[32px] font-extrabold leading-[1.06] tracking-[-.075em] sm:text-[44px]">{product.name}</h1>
          <p className="mt-2 text-[12.5px] font-semibold text-[#5c7161]">Tyre size {product.tyre.size} · {product.tyre.type} · SKU {product.sku}</p>

          <div className="mt-5 flex flex-wrap items-end gap-x-4 gap-y-2 border-b border-[#e6ece4] pb-5">
            <p className="text-[34px] font-extrabold leading-none tracking-[-.06em] text-[#152d1d]">{formatINR(product.pricePaise)}</p>
            <span className="pb-1 text-[11px] font-semibold text-[#6b7d6e]">Inclusive of taxes · {product.isDemo ? "demo price" : "price shown at checkout"}</span>
          </div>

          <ProductBuyBox product={product} />

          <div className="mt-6 grid gap-2.5 sm:grid-cols-3">
            {[
              { Icon: Wrench, title: "Fitting included", copy: "Free fitting at Mulund West" },
              { Icon: Truck, title: "Fast delivery", copy: "Local delivery available" },
              { Icon: ShieldCheck, title: "Genuine stock", copy: "Shop-verified inventory" },
            ].map(({ Icon, title, copy }) => (
              <div className="rounded-xl border border-[#e6ede4] bg-[#f8faf7] p-3" key={title}>
                <Icon aria-hidden="true" className="text-[#2b6742]" size={18} />
                <strong className="mt-1.5 block text-[11.5px] font-extrabold text-[#183121]">{title}</strong>
                <span className="mt-0.5 block text-[10.5px] text-[#617566]">{copy}</span>
              </div>
            ))}
          </div>

          <div className="mt-6 rounded-2xl bg-[#f3f7f1] p-4">
            <p className="text-[12.5px] leading-relaxed text-[#4b6452]">{product.description}</p>
            <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-[11px] font-bold text-[#345a41]">
              <span className="inline-flex items-center gap-1.5"><BadgeCheck size={14} /> Pay by UPI, card, net banking or COD</span>
              <span className="inline-flex items-center gap-1.5"><MapPin size={14} /> Goshala Road, Mulund West</span>
            </div>
          </div>
        </div>
      </div>

      <div className="mt-10 grid gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,.85fr)]">
        <section className="rounded-[19px] border border-[#e4ece3] bg-white p-6">
          <h2 className="text-[24px] font-extrabold tracking-[-.06em]">Technical details</h2>
          <dl className="mt-4 grid grid-cols-2 gap-x-6">
            {specs.map(([key, value]) => (
              <div className="border-b border-[#e5ece4] py-3" key={key}>
                <dt className="text-[10.5px] font-bold uppercase tracking-wide text-[#63806a]">{key}</dt>
                <dd className="mt-1 text-[13px] font-bold">{value}</dd>
              </div>
            ))}
          </dl>
        </section>
        <section className="rounded-[19px] bg-[#eaf2e9] p-6">
          <h2 className="text-[24px] font-extrabold tracking-[-.06em]">Vehicle compatibility</h2>
          {product.compatibility.length ? (
            <ul className="mt-4 space-y-2.5">
              {product.compatibility.map((v, i) => (
                <li className="rounded-xl bg-white px-4 py-3 text-[12.5px]" key={i}>
                  {v.vehicleType} · {v.make} {v.model} {v.variant || ""}{v.yearFrom ? ` · ${v.yearFrom}${v.yearTo ? `–${v.yearTo}` : "+"}` : ""}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-4 text-[12.5px] leading-relaxed text-[#4e6855]">
              No model/variant/year compatibility has been entered for this product. Check the sidewall size and confirm suitability with the shop before ordering.
            </p>
          )}
          <Link className="mt-6 inline-flex items-center gap-2 text-[12px] font-extrabold text-[#285d3b] underline" href="/find-tyres">
            Browse all tyres <ChevronRight aria-hidden="true" size={15} />
          </Link>
        </section>
      </div>
    </article>
  );
}
