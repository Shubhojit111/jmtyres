/* LocalProof.jsx — practical, checkable proof directly after the visual cover. */
"use client";
import { ArrowUpRight, Phone, Star } from "lucide-react";
import Assets from "@/assets/Assets";
import { useBusiness } from "@/components/store/BusinessProvider";

export default function LocalProof() {
  const business = useBusiness();
  return (
    <aside
      aria-label="Find and verify J.M. Tyre Services"
      className="local-proof mx-auto grid w-full max-w-[1230px] grid-cols-[1.22fr_1fr_1fr] gap-4 max-[970px]:grid-cols-2 max-[720px]:grid-cols-1 max-[720px]:gap-[9px]"
    >
      <a
        className="local-proof-item local-proof-shop"
        href={business.mapHref}
        rel="noopener noreferrer"
        target="_blank"
      >
        <img
          alt="Photograph of the J.M. Tyre Services shop sign in Mulund West"
          height="70"
          loading="eager"
          src={Assets.Storefront}
          width="82"
        />
        <span>
          <strong>Find our Mulund shop</strong>
          <small>Goshala Road · opposite Aishwarya Tower</small>
        </span>
        <ArrowUpRight aria-hidden="true" size={17} />
      </a>
      <a
        className="local-proof-item"
        href={business.mapHref}
        rel="noopener noreferrer"
        target="_blank"
      >
        <span aria-hidden="true" className="local-proof-icon">
          <Star size={20} strokeWidth={1.9} />
        </span>
        <span>
          <strong>Google customer reviews</strong>
          <small>See the latest feedback on Maps</small>
        </span>
        <ArrowUpRight aria-hidden="true" size={17} />
      </a>
      <a className="local-proof-item" href={business.phoneHref}>
        <span aria-hidden="true" className="local-proof-icon">
          <Phone size={20} strokeWidth={1.9} />
        </span>
        <span>
          <strong>Need help today?</strong>
          <small>Call {business.phoneDisplay}</small>
        </span>
        <ArrowUpRight aria-hidden="true" size={17} />
      </a>
    </aside>
  );
}
