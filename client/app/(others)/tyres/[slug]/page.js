import { notFound } from "next/navigation";
import Link from "next/link";
import {
  ArrowUpRight,
  BadgeCheck,
  ChevronRight,
  CircleCheck,
  MapPin,
  MessageCircle,
  Phone,
  ShieldCheck,
  Truck,
  Wrench,
} from "lucide-react";
import { apiGet, getBusiness, getProduct } from "@/lib/backend";
import { business as defaultBusiness } from "@/lib/data/business";
import { formatEnquiry, whatsappLink } from "@/lib/data/enquiry";
import { formatINR } from "@/lib/data/money";
import ProductCard from "@/components/catalogue/ProductCard";
import ProductGallery from "@/components/catalogue/ProductGallery";
import ProductBuyBox from "@/components/catalogue/ProductBuyBox";
import { absoluteUrl } from "@/lib/seo";

export const dynamic = "force-dynamic";
export async function generateMetadata({ params }) {
  const { slug } = await params;
  try {
    const product = await getProduct(slug);
    const title = `${product.name} ${product.tyre.size} | J.M. Tyres`;
    const description = `${product.brand} tyre ${product.tyre.size} at ${formatINR(product.pricePaise)}. Buy online with fitting at J.M. Tyre Services, Mulund West.`;
    const canonical = `/tyres/${product.slug}`;
    const image = product.images?.[0]?.url;
    const images = image
      ? [{ url: absoluteUrl(image), alt: product.images[0].alt || product.name }]
      : undefined;
    return {
      title,
      description,
      alternates: { canonical },
      openGraph: {
        title,
        description,
        type: "website",
        locale: "en_IN",
        url: canonical,
        ...(images ? { images } : {}),
      },
      twitter: {
        card: "summary_large_image",
        title,
        description,
        ...(image ? { images: [absoluteUrl(image)] } : {}),
      },
    };
  } catch {
    return { title: "Tyre not found | J.M. Tyres", robots: { index: false, follow: false } };
  }
}
export default async function ProductPage({ params }) {
  const { slug } = await params;
  const business = (await getBusiness()) || defaultBusiness;
  let product;
  try {
    product = await getProduct(slug);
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
  let similar = [];
  try {
    const byCategory = await apiGet(
      `products?category=${encodeURIComponent(product.category)}&limit=9&sort=newest`,
    );
    similar = (byCategory.items || []).filter((item) => item.id !== product.id);
  } catch {}
  if (!similar.length) {
    try {
      const bySize = await apiGet(
        `products?size=${encodeURIComponent(product.tyre.size)}&limit=9&sort=newest`,
      );
      similar = (bySize.items || []).filter((item) => item.id !== product.id);
    } catch {}
  }
  similar = similar.slice(0, 8);
  return (
    <article className="mx-auto w-full max-w-[1440px] px-5 pb-14 pt-3 sm:px-8 sm:pt-5 lg:px-10 max-[720px]:!px-6">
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
              <span className="inline-flex items-center gap-1.5"><BadgeCheck size={14} /> Pay by UPI or cash on delivery</span>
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

      <section aria-labelledby="similar-heading" className="mt-12">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="text-[10px] font-extrabold uppercase tracking-[.16em] text-[#3d7650]">You may also like</span>
            <h2 className="mt-1.5 text-[26px] font-extrabold tracking-[-.06em] sm:text-[32px]" id="similar-heading">Similar tyres</h2>
          </div>
          <Link className="inline-flex min-h-[40px] items-center gap-2 rounded-full border border-[#c5d8c5] bg-white px-4 text-[12px] font-bold text-[#173d28] hover:bg-[#f2f7f0]" href={`/find-tyres?category=${encodeURIComponent(product.category)}`}>
            See all {product.category} tyres <ChevronRight aria-hidden="true" size={15} />
          </Link>
        </div>
        {similar.length ? (
          <div aria-label="Similar products" className="mt-5 flex snap-x snap-mandatory gap-4 overflow-x-auto pb-3 [scrollbar-width:thin]">
            {similar.map((item) => (
              <div className="w-[264px] shrink-0 snap-start max-[420px]:w-[78%]" key={item.id}>
                <ProductCard product={item} />
              </div>
            ))}
          </div>
        ) : (
          <p className="mt-5 rounded-2xl border border-[#e3ebe0] bg-[#f9fbf8] p-6 text-[13px] leading-relaxed text-[#526857]">
            No similar tyres are listed right now. <Link className="font-extrabold text-[#285d3b] underline" href="/find-tyres">Browse all tyres</Link> to compare the full catalogue.
          </p>
        )}
      </section>

      <section aria-label="Contact us for other tyres" className="mt-12 flex flex-col justify-between gap-6 rounded-[22px] bg-[#eef4ed] px-6 py-8 sm:flex-row sm:items-center sm:px-9 sm:py-9 max-[720px]:rounded-none max-[720px]:mx-[-24px] max-[720px]:w-[calc(100%_+_48px)]">
        <div className="max-w-[620px]">
          <h2 className="text-[24px] font-extrabold leading-[1.08] tracking-[-.05em] text-[#13281a] sm:text-[28px]">Need something else? Contact us.</h2>
          <p className="mt-2 text-[13px] leading-relaxed text-[#4b6452]">
            Can&rsquo;t find the exact size or brand? Tell the Mulund West team what you drive or the size on your sidewall and we&rsquo;ll check options and fitted pricing.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Link className="inline-flex min-h-[45px] items-center justify-center gap-2 rounded-full bg-[#173d28] px-5 text-[12.5px] font-extrabold text-white transition hover:bg-[#2b6542]" href="/contact">
            Contact us <ArrowUpRight aria-hidden="true" size={16} />
          </Link>
          <a className="inline-flex min-h-[45px] items-center justify-center gap-2 rounded-full border border-[#c5d8c5] bg-white px-5 text-[12.5px] font-extrabold text-[#173d28] transition hover:bg-[#f2f7f0]" href={business.phoneHref}>
            <Phone aria-hidden="true" size={16} />
            Call {business.phoneDisplay}
          </a>
          <a className="inline-flex min-h-[45px] items-center justify-center gap-2 rounded-full bg-[#25D366] px-5 text-[12.5px] font-extrabold text-[#0b3d1e] transition hover:brightness-95" href={whatsappLink(formatEnquiry(), business.whatsappNumber)} rel="noopener noreferrer" target="_blank">
            <MessageCircle aria-hidden="true" size={16} />
            WhatsApp
          </a>
        </div>
      </section>
    </article>
  );
}
