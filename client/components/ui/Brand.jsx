/* Brand.jsx — displays the actual circular jm mark photographed on the shop sign. */
import Assets from "@/assets/Assets";

export default function Brand({ className = "", light = false }) {
  return (
    <a
      aria-label="J.M. Tyre Services, home page"
      className={`brand inline-flex items-center shrink-0 gap-[5px] min-w-[206px] transition-colors duration-300 max-[1250px]:min-w-[176px] max-[720px]:min-w-0 max-[720px]:gap-[2px] ${
        light ? "text-white" : "text-[#141b16]"
      } ${className}`}
      href="/"
    >
      <span
        className={`inline-flex shrink-0 items-center justify-center transition-all duration-300 ${
          light
            ? "h-10 w-10 rounded-full bg-white p-1 shadow-sm max-[720px]:h-8 max-[720px]:w-8"
            : ""
        }`}
      >
        <img
          alt="Original J.M. Tyre Services mark"
          className={`brand-mark object-contain mix-blend-multiply transition-all duration-300 ${
            light
              ? "h-full w-full"
              : "h-[43px] w-[57px] max-[1250px]:h-[39px] max-[1250px]:w-12 max-[720px]:h-[35px] max-[720px]:w-[45px] max-[375px]:w-10"
          }`}
          height="48"
          src={Assets.ShopMark}
          width="65"
        />
      </span>
      <span className="brand-type flex flex-col justify-center gap-0 whitespace-nowrap">
        <strong>
          JM TYRES
          <span
            className={`brand-dot transition-colors duration-300 ${
              light ? "text-[#9ae6b4]" : "text-[#315f3b]"
            }`}
          >
            .
          </span>
        </strong>
        <small className={light ? "text-white/80" : ""}>TYRE SERVICES</small>
      </span>
    </a>
  );
}
