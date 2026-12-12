/* Simple and truthful next step for local pages. */
import PillLink from "@/components/ui/PillLink";
export default function PageEnd({
  title,
  description,
  href = "/find-tyres",
  action = "Find my tyres",
}) {
  return (
    <aside className="page-bottom-cta mx-auto mt-12 flex w-full max-w-[1180px] flex-col items-start justify-between gap-6 rounded-[20px] bg-[#153c28] px-6 py-8 text-white sm:mt-14 sm:flex-row sm:items-center sm:px-10 sm:py-9">
      <div>
        <h2 className="m-0 text-[26px] font-extrabold leading-[1.12] tracking-[-.035em] sm:text-[clamp(26px,2.8vw,36px)]">
          {title}
        </h2>
        <p className="mt-2 max-w-[560px] text-[13px] leading-relaxed text-[#d9e9d9]">
          {description}
        </p>
      </div>
      <PillLink className="shrink-0" href={href} light>
        {action}
      </PillLink>
    </aside>
  );
}
