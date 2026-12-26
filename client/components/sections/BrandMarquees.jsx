/* BrandMarquees.jsx — a full-bleed, background-free seamless logo carousel. */
import { brandLogos } from "@/lib/data/brandLogos";

function LogoCard({ item, decorative = false }) {
  const mark = brandLogos[item.name];
  const media = (
    <span
      className={`flex h-[64px] w-[150px] items-center justify-center rounded-xl max-[720px]:h-[50px] max-[720px]:w-[118px] ${mark?.dark ? "bg-[#173523]" : "bg-white"}`}
    >
      {mark ? (
        <img
          alt={decorative ? "" : `${item.name} logo`}
          className="brand-logo max-h-[46px] max-w-[130px] object-contain max-[720px]:max-h-[34px] max-[720px]:max-w-[96px]"
          decoding="async"
          height={mark.height}
          loading="eager"
          src={mark.src}
          width={mark.width}
        />
      ) : (
        <strong className="text-[15px] font-extrabold text-[#224630] max-[720px]:text-[12px]">
          {item.name}
        </strong>
      )}
    </span>
  );
  if (decorative) {
    return (
      <span
        aria-hidden="true"
        className="brand-logo-card flex w-[150px] flex-none items-center justify-center max-[720px]:w-[118px]"
      >
        {media}
      </span>
    );
  }
  return (
    <a
      aria-label={
        item.count
          ? `Browse ${item.name} catalogue listings`
          : `Ask about ${item.name} tyres`
      }
      className="brand-logo-card flex w-[150px] flex-none items-center justify-center transition-transform duration-300 hover:-translate-y-1 max-[720px]:w-[118px]"
      href={
        item.count
          ? `/find-tyres?brand=${encodeURIComponent(item.name)}`
          : "/contact"
      }
    >
      {media}
    </a>
  );
}

export default function BrandMarquees({ brands = [] }) {
  const current = brands.filter((item) => item.count > 0 && brandLogos[item.name]);
  const listed = current.length
    ? current
    : Object.keys(brandLogos).map((name) => ({ name, count: 0, demoCount: 0 }));
  return (
    <section
      aria-label={
        current.length
          ? "Brands represented in the current catalogue"
          : "Illustrative brands to ask the shop about"
      }
      className="brand-marquees mx-[calc(50%-50vw)] overflow-hidden py-2"
      id="home-brands"
    >
      <div className="brand-rail overflow-hidden">
        <div
          className="brand-track brand-track-left flex w-max motion-reduce:transform-none"
          style={{ "--brand-duration": "46s" }}
        >
          <div className="brand-set flex flex-none items-center gap-7 pr-7 max-[720px]:gap-4 max-[720px]:pr-4">
            {listed.map((item) => (
              <LogoCard item={item} key={item.name} />
            ))}
          </div>
          <div
            aria-hidden="true"
            className="brand-set flex flex-none items-center gap-7 pr-7 max-[720px]:gap-4 max-[720px]:pr-4"
          >
            {listed.map((item) => (
              <LogoCard decorative item={item} key={item.name} />
            ))}
          </div>
        </div>
      </div>
      <div className="brand-rail mt-3 overflow-hidden">
        <div
          className="brand-track brand-track-right flex w-max motion-reduce:transform-none"
          style={{ "--brand-duration": "54s" }}
        >
          <div className="brand-set flex flex-none items-center gap-7 pr-7 max-[720px]:gap-4 max-[720px]:pr-4">
            {listed.map((item) => (
              <LogoCard item={item} key={item.name} />
            ))}
          </div>
          <div
            aria-hidden="true"
            className="brand-set flex flex-none items-center gap-7 pr-7 max-[720px]:gap-4 max-[720px]:pr-4"
          >
            {listed.map((item) => (
              <LogoCard decorative item={item} key={item.name} />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
