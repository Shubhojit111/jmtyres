"use client";
import { useEffect, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { api } from "./api";
import SyncedCatalogReview from "./SyncedCatalogReview";

export default function AdminProductDoctor() {
  const [brands, setBrands] = useState([]);

  useEffect(() => {
    api("/api/admin/oem-sync")
      .then((res) => setBrands((res.brands || []).map((b) => b.brand)))
      .catch(() => {});
  }, []);

  return (
    <div className="space-y-4">
      <div className="admin-pin">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-extrabold text-[#143b27]">Product Doctor</h1>
            <p className="text-[12.5px] text-[#5c6d60]">
              Review synced tyres, fix photos or prices inline, and export patch sheets.
            </p>
          </div>
          <a
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-[#d6e4d5] bg-white px-4 text-[12px] font-bold text-[#143b27] hover:bg-[#eff5ed]"
            href="/admin/oem-sync"
          >
            <ArrowLeft size={13} />
            Back to OEM Sync
          </a>
        </div>
      </div>
      <SyncedCatalogReview brands={brands} standalone />
    </div>
  );
}
