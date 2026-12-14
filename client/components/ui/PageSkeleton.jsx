/** Skeleton shown while a server-rendered page streams in. */
export default function PageSkeleton({ title = "Loading" }) {
  return (
    <div
      aria-busy="true"
      aria-label={title}
      className="mx-auto w-full max-w-[1440px] px-5 py-12 sm:px-8 lg:px-10"
      role="status"
    >
      <div className="animate-pulse space-y-4">
        <div className="h-4 w-28 rounded-full bg-[#e6ede5]" />
        <div className="h-9 w-3/5 max-w-[520px] rounded-full bg-[#e8efe7]" />
        <div className="h-3.5 w-4/5 max-w-[640px] rounded-full bg-[#eef3ec]" />
        <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[0, 1, 2, 3].map((index) => (
            <div className="h-52 rounded-[18px] bg-[#f1f5f0]" key={index} />
          ))}
        </div>
      </div>
      <span className="sr-only">{title}…</span>
    </div>
  );
}
