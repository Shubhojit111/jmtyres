"use client";
import { useEffect, useState } from "react";
import { Mail, Phone, RefreshCw } from "lucide-react";
import { api } from "./api";
import { formatDate } from "@/lib/data/money";

const statusBadge = {
  new: "bg-[#fef4e2] text-[#8a5713] border-[#f4dfb4]",
  contacted: "bg-[#e7effb] text-[#1d4d8f] border-[#c8dbf5]",
  closed: "bg-[#eef3ed] text-[#4b6351] border-[#d6e2d5]",
};

const dotColor = {
  new: "bg-[#d98a2b]",
  contacted: "bg-[#2f6db8]",
  closed: "bg-[#65806b]",
};

export default function AdminEnquiries() {
  const [data, setData] = useState(null);
  const [status, setStatus] = useState("all");
  const [page, setPage] = useState(1);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = async (s = status, n = page) => {
    try {
      setData(await api(`/api/admin/enquiries?status=${s}&page=${n}`));
    } catch (e) {
      setError(e.message);
    }
  };

  useEffect(() => {
    load();
  }, [page]);

  async function change(id, next) {
    try {
      await api(`/api/admin/enquiries/${id}`, "PATCH", { status: next });
      setNotice("Enquiry status updated.");
      await load();
    } catch (e) {
      setError(e.message);
    }
  }

  return (
    <div>
      <div className="admin-pin">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#3a754c]">
              Customer inbox
            </span>
            <h1 className="mt-1 text-[30px] font-extrabold tracking-[-.07em] sm:text-[34px]">
              Customer enquiries
            </h1>
            <p className="mt-1.5 text-[12px] text-[#5e7563]">
              Review customer questions and update follow-up status.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 rounded-full border border-[#dce6db] bg-white p-1">
            {["all", "new", "contacted", "closed"].map((x) => (
              <button
                className={`rounded-full px-3.5 py-1.5 text-[11px] font-extrabold capitalize transition-colors ${
                  status === x
                    ? "bg-[#163d28] text-white"
                    : "text-[#496250] hover:bg-[#f0f5ef]"
                }`}
                key={x}
                onClick={() => {
                  setStatus(x);
                  setPage(1);
                  load(x, 1);
                }}
                type="button"
              >
                {x === "all" ? "All" : x}
              </button>
            ))}
          </div>
        </div>
      </div>

      {error && (
        <p
          className="mt-4 rounded-xl bg-red-50 p-3 text-[12px] text-red-800"
          role="alert"
        >
          {error}
        </p>
      )}
      {notice && (
        <p
          className="mt-4 rounded-xl bg-[#e6f3e4] p-3 text-[12px] text-[#2c6740]"
          role="status"
        >
          {notice}
        </p>
      )}

      <div className="mt-5 space-y-3">
        {data?.items?.map((item) => (
          <article
            className="rounded-[16px] border border-[#dfebdf] bg-white p-5 transition-colors hover:border-[#b7ceb8]"
            key={item.id}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 className="text-[16px] font-extrabold text-[#162d1e]">
                  {item.name}
                </h2>
                <p className="mt-0.5 text-[11px] text-[#5f7664]">
                  {formatDate(item.createdAt)} ·{" "}
                  {item.vehicleType || "Vehicle not specified"}
                </p>
              </div>
              <span
                className={`inline-flex shrink-0 items-center gap-1.5 self-start rounded-full border px-3 py-1 text-[10.5px] font-extrabold uppercase tracking-wider ${
                  statusBadge[item.status] || statusBadge.closed
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`h-1.5 w-1.5 rounded-full ${
                    dotColor[item.status] || dotColor.closed
                  }`}
                />
                {item.status}
              </span>
            </div>

            {item.requirement && (
              <p className="mt-3 text-[12.5px] font-extrabold text-[#1b3a25]">
                {item.requirement}
              </p>
            )}
            <p className="mt-1 whitespace-pre-wrap text-[12px] leading-relaxed text-[#4d6553]">
              {item.message}
            </p>

            <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-[#edf3ec] pt-3.5 text-[11.5px]">
              <a
                className="inline-flex items-center gap-1.5 rounded-full bg-[#f3f8f2] px-3 py-1.5 font-bold text-[#245939] hover:bg-[#e5efe3]"
                href={`tel:${item.phone}`}
              >
                <Phone aria-hidden="true" size={13} />
                {item.phone}
              </a>
              <a
                className="inline-flex items-center gap-1.5 rounded-full bg-[#f3f8f2] px-3 py-1.5 font-bold text-[#245939] hover:bg-[#e5efe3]"
                href={`mailto:${item.email}`}
              >
                <Mail aria-hidden="true" size={13} />
                {item.email}
              </a>
              <label className="ml-auto flex items-center gap-2 text-[11px] font-bold text-[#526957]">
                <RefreshCw aria-hidden="true" size={12} />
                Update status
                <select
                  className="rounded-full border border-[#bcd1bd] bg-white px-3 py-1.5 text-[11px] font-bold text-[#173b27]"
                  onChange={(e) => change(item.id, e.target.value)}
                  value={item.status}
                >
                  {["new", "contacted", "closed"].map((x) => (
                    <option key={x} value={x}>
                      {x}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </article>
        ))}
        {data && !data.items.length && (
          <p className="rounded-xl bg-white p-6 text-[12px] text-[#536957]">
            No enquiries match this filter.
          </p>
        )}
        {!data && <p className="text-[12px]">Loading enquiries…</p>}
      </div>

      {data?.pages > 1 && (
        <div className="mt-5 flex items-center justify-center gap-3 text-[12px] font-bold">
          <button
            className="rounded-full border border-[#c3d6c3] bg-white px-3.5 py-1.5 disabled:opacity-45"
            disabled={page === 1}
            onClick={() => setPage(page - 1)}
            type="button"
          >
            Previous
          </button>
          <span>
            Page {page} / {data.pages}
          </span>
          <button
            className="rounded-full border border-[#c3d6c3] bg-white px-3.5 py-1.5 disabled:opacity-45"
            disabled={page === data.pages}
            onClick={() => setPage(page + 1)}
            type="button"
          >
            Next
          </button>
        </div>
      )}
    </div>
  );
}
