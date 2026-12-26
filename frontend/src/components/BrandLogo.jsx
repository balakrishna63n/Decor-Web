export default function BrandLogo({
  variant = "light",
  size = "md",
  showWordmark = true,
  className = "",
}) {
  const sizes = {
    sm: { box: "h-7 w-7", img: "h-6 w-6", text: "text-lg" },
    md: { box: "h-8 w-8 sm:h-9 sm:w-9", img: "h-7 w-7 sm:h-8 sm:w-8", text: "text-[18px] sm:text-2xl" },
    lg: { box: "h-11 w-11", img: "h-9 w-9", text: "text-2xl sm:text-3xl" },
  };
  const s = sizes[size] || sizes.md;
  const isDark = variant === "dark";

  return (
    <span className={`inline-flex min-w-0 items-center gap-1.5 sm:gap-2.5 ${className}`}>
      <span
        className={`inline-flex shrink-0 items-center justify-center rounded-xl transition-transform duration-200 group-hover:scale-105 ${
          isDark
            ? `${s.box} bg-[#FAF6EE] p-1 shadow-xs ring-1 ring-white/15`
            : `${s.box}`
        }`}
      >
        <img
          src="/findtheknot-mark.png"
          alt="FindTheKnot logo"
          className={`${isDark ? "h-full w-full" : s.img} object-contain`}
        />
      </span>
      {showWordmark && (
        <span
          style={{ fontFamily: "'Playfair Display', 'Cormorant Garamond', Georgia, serif" }}
          className={`whitespace-nowrap font-semibold tracking-[-0.015em] ${s.text} ${
            isDark ? "text-[#FFF9F5]" : "text-[#1E1E1E]"
          }`}
        >
          FindTheKnot
        </span>
      )}
    </span>
  );
}
