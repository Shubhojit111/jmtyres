"use client";
import { ArrowUpRight, Heart, ShieldCheck } from "lucide-react";
import AddToCartButton from "@/components/store/AddToCartButton";
import { useStore } from "@/components/store/StoreProvider";
import { formatINR } from "@/lib/data/money";

export default function ProductCard({ product }) {
  const { toggleWishlist, isWishlisted } = useStore();
  const photo = product.images?.[0];
  const inStock = Number(product.stockQty) > 0;
  const saved = isWishlisted(product.id);

  return (
    <article className="group flex min-w-0 flex-col overflow-hidden rounded-[18px] border border-[#e2ebe1] bg-white transition-shadow hover:shadow-[0_14px_38px_rgba(19,42,27,.09)]">
      <div className="relative overflow-hidden bg-[#eef3ec]">
        <a aria-label={`View ${product.name}`} className="block aspect-[4/3] overflow-hidden" href={`/tyres/${product.slug}`}>
          {photo ? (
            <img alt={photo.alt || product.name} className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]" height={360} loading="lazy" src={photo.url} width={480} />
          ) : (
            <span className="flex h-full items-center justify-center px-4 text-center text-[12px] font-semibold text-[#5c7461]">Product photo coming soon</span>
          )}
        </a>
        <button
          aria-label={saved ? "Remove from wishlist" : "Add to wishlist"}
          aria-pressed={saved}
          className="absolute bottom-3 right-3 flex h-9 w-9 items-center justify-center rounded-full border border-white/70 bg-white/90 backdrop-blur transition duration-200 hover:bg-white"
          onClick={() => toggleWishlist(product)}
          type="button"
        >
          <Heart
            aria-hidden="true"
            className={`transition-all duration-200 ${saved ? "scale-110 text-[#c2384a]" : "text-[#1c3a26]"}`}
            fill={saved ? "currentColor" : "none"}
            size={16}
          />
        </button>
        {product.isDemo && <span className="absolute left-3 top-3 rounded-full bg-[#102c1d] px-2.5 py-1 text-[9px] font-extrabold tracking-wide text-white">DEMO</span>}
        {!inStock && <span className="absolute bottom-3 left-3 rounded-full bg-[#7b2f27] px-2.5 py-1 text-[9.5px] font-extrabold text-white">Out of stock</span>}
      </div>

      <div className="flex flex-1 flex-col p-4">
        <p className="text-[10px] font-extrabold uppercase tracking-[.14em] text-[#44734c]">{product.brand} · {product.category}</p>
        <a className="mt-1.5 line-clamp-2 text-[16px] font-extrabold leading-[1.22] tracking-[-.045em] hover:text-[#2d6840]" href={`/tyres/${product.slug}`}>{product.name}</a>
        <p className="mt-1.5 text-[11.5px] font-semibold text-[#5b7060]">Size {product.tyre?.size} · {product.tyre?.type}</p>

        <div className="mt-3 flex items-end justify-between gap-2">
          <div>
            <p className="text-[19px] font-extrabold tracking-[-.05em] text-[#152d1d]">{formatINR(product.pricePaise)}</p>
            <p className="text-[9.5px] font-semibold text-[#6b7d6e]">{product.isDemo ? "Demo price" : "Inclusive of taxes"}</p>
          </div>
          <span className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-[9.5px] font-bold ${inStock ? "bg-[#e4efe4] text-[#28593a]" : "bg-[#f4eae6] text-[#854332]"}`}>
            {inStock && <ShieldCheck aria-hidden="true" size={11} />}
            {inStock ? `${product.stockQty} in stock` : "Unavailable"}
          </span>
        </div>

        <div className="mt-3.5 grid grid-cols-[minmax(0,1fr)_auto] gap-2">
          <AddToCartButton className="w-full" product={product} variant="card" />
          <a aria-label={`View ${product.name}`} className="inline-flex h-[40px] w-[40px] items-center justify-center rounded-full border border-[#c7d7c7] text-[#1c4a2f] hover:bg-[#eef5ec]" href={`/tyres/${product.slug}`}>
            <ArrowUpRight aria-hidden="true" size={15} />
          </a>
        </div>
      </div>
    </article>
  );
}
