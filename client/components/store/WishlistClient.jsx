"use client";
import { useEffect } from "react";
import Link from "next/link";
import { ArrowRight, Heart, ShoppingCart, Trash2 } from "lucide-react";
import { useStore } from "@/components/store/StoreProvider";
import { formatINR } from "@/lib/data/money";

export default function WishlistClient() {
  const { wishlist, toggleWishlist, addToCart, notifyOutOfStock, refreshWishlist, ready } = useStore();

  useEffect(() => {
    if (ready) refreshWishlist().catch(() => {});
  }, [ready, refreshWishlist]);

  if (!ready)
    return <div className="mx-auto w-full max-w-[1200px] px-5 py-16 text-[13px] sm:px-8 lg:px-10">Loading your wishlist…</div>;

  return (
    <div className="mx-auto w-full max-w-[1200px] px-5 pb-14 pt-4 sm:px-8 sm:pt-6 lg:px-10">
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[#e4ebe2] pb-5">
        <div>
          <span className="text-[10px] font-extrabold uppercase tracking-[.16em] text-[#3d7650]">Saved for later</span>
          <h1 className="mt-1.5 text-[34px] font-extrabold tracking-[-.075em] sm:text-[44px]">Your wishlist.</h1>
        </div>
        <span className="rounded-full bg-[#eaf3e8] px-3.5 py-1.5 text-[11.5px] font-extrabold text-[#245b38]">
          {wishlist.length} saved
        </span>
      </div>

      {!wishlist.length ? (
        <div className="mt-6 rounded-[22px] border border-[#e2ebe1] bg-[#f8faf7] px-6 py-16 text-center">
          <Heart aria-hidden="true" className="mx-auto text-[#6f8a74]" size={42} />
          <h2 className="mt-4 text-[26px] font-extrabold tracking-[-.06em]">Nothing saved yet.</h2>
          <p className="mx-auto mt-2 max-w-[420px] text-[13px] leading-relaxed text-[#5b7160]">
            Tap the heart on any tyre to keep it here while you compare sizes and prices.
          </p>
          <Link className="mt-6 inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#173d28] px-6 text-[12.5px] font-extrabold text-white hover:bg-[#276340]" href="/find-tyres">
            Browse tyres <ArrowRight size={15} />
          </Link>
        </div>
      ) : (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {wishlist.map((item) => {
            const outOfStock = Number(item.stockQty) <= 0;
            const product = { id: item.id, slug: item.slug, name: item.name, brand: item.brand, category: item.category, tyre: { size: item.size }, images: item.image ? [{ url: item.image }] : [], pricePaise: item.pricePaise, stockQty: item.stockQty, isDemo: item.isDemo };
            return (
              <article className="flex flex-col overflow-hidden rounded-[18px] border border-[#e2ebe1] bg-white" key={item.id}>
                <Link className="block aspect-[4/3] overflow-hidden bg-[#eef3ec]" href={item.slug ? `/tyres/${item.slug}` : "/find-tyres"}>
                  {item.image ? (
                    <img alt={item.name} className="h-full w-full object-cover" height={360} loading="lazy" src={item.image} width={480} />
                  ) : (
                    <span className="flex h-full items-center justify-center text-[12px] font-semibold text-[#5c7461]">Product photo coming soon</span>
                  )}
                </Link>
                <div className="flex flex-1 flex-col p-4">
                  <p className="text-[10px] font-extrabold uppercase tracking-[.14em] text-[#44734c]">{item.brand}</p>
                  <Link className="mt-1.5 line-clamp-2 text-[15px] font-extrabold leading-[1.22] hover:text-[#2d6840]" href={item.slug ? `/tyres/${item.slug}` : "/find-tyres"}>{item.name}</Link>
                  <p className="mt-1 text-[11.5px] font-semibold text-[#5b7060]">Size {item.size}</p>
                  <p className="mt-3 flex flex-wrap items-center gap-2 text-[18px] font-extrabold tracking-[-.05em]">
                    {formatINR(item.pricePaise)}
                    {outOfStock && <span className="rounded-full bg-[#f4eae6] px-2 py-0.5 text-[9.5px] font-extrabold text-[#854332]">Out of stock</span>}
                  </p>
                  <div className="mt-auto grid grid-cols-[minmax(0,1fr)_auto] gap-2 pt-3">
                    <button
                      className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-full px-3 text-[11.5px] font-extrabold transition ${outOfStock ? "border border-[#e0cfa9] bg-[#fdf3e2] text-[#8a5713] hover:bg-[#f7ead4]" : "bg-[#163b27] text-white hover:bg-[#286246]"}`}
                      onClick={() => {
                        if (outOfStock) {
                          notifyOutOfStock(product);
                          return;
                        }
                        addToCart(product, 1);
                      }}
                      type="button"
                    >
                      <ShoppingCart aria-hidden="true" size={14} /> {outOfStock ? "Contact us" : "Add to cart"}
                    </button>
                    <button
                      aria-label={`Remove ${item.name} from wishlist`}
                      className="inline-flex h-[40px] w-[40px] items-center justify-center rounded-full border border-[#e0c9c4] text-[#9a3f34] hover:bg-[#fbeeeb]"
                      onClick={() => toggleWishlist(product)}
                      type="button"
                    >
                      <Trash2 aria-hidden="true" size={15} />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
