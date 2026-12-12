/* Shared subpage cover in the original J.M. website's green/white visual language. */
import Assets from "@/assets/Assets";
import PillLink from "@/components/ui/PillLink";
import SectionTag from "@/components/ui/SectionTag";

export default function PageIntro({
  eyebrow,
  title,
  description,
  image,
  imageAlt,
  action,
  actionHref,
  compact = false,
}) {
  return (
    <header
      className={`page-hero relative grid overflow-hidden rounded-[24px] border border-[#dce8db] bg-gradient-to-br from-[#eef4ed] via-[#f4f8f3] to-[#e3eee2] lg:grid-cols-[1.1fr_.9fr] ${
        compact
          ? "min-h-[340px] lg:h-[380px]"
          : "min-h-[380px] lg:h-[430px]"
      }`}
    >
      <div className="page-hero-copy flex flex-col items-start justify-center p-7 sm:p-10 lg:p-14">
        <SectionTag>{eyebrow}</SectionTag>
        <h1 className="mt-4 max-w-[660px] text-[34px] font-extrabold leading-[1.06] tracking-[-.035em] text-[#112418] sm:text-[46px] lg:text-[54px]">
          {title}
        </h1>
        <p className="mt-4 max-w-[520px] text-[14px] font-medium leading-relaxed text-[#3d5444] sm:text-[15.5px]">
          {description}
        </p>
        {action && (
          <div className="mt-7 flex flex-wrap items-center gap-3">
            <PillLink
              external={actionHref?.startsWith("http")}
              href={actionHref}
            >
              {action}
            </PillLink>
          </div>
        )}
      </div>
      <div className="relative h-[220px] overflow-hidden bg-[#173624] sm:h-[280px] lg:h-full">
        <img
          alt={imageAlt}
          className="h-full w-full object-cover object-center transition-transform duration-700 hover:scale-[1.03]"
          height="750"
          loading="eager"
          src={Assets[image]}
          width="1000"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0d2215]/35 via-transparent to-transparent lg:bg-gradient-to-r lg:from-[#e3eee2]/20 lg:via-transparent lg:to-transparent"
        />
      </div>
    </header>
  );
}
