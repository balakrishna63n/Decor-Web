export default function SilkWaveBackground() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 overflow-hidden bg-gradient-to-br from-[#D7E0E3] via-[#E5ECEE] to-[#C8D4D8]"
    >
      {/* Subtle radial glow */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_55%_45%,rgba(255,255,255,0.65)_0%,rgba(255,255,255,0.12)_55%,transparent_80%)]" />

      {/* Flowing translucent silk wave 1 */}
      <svg
        viewBox="0 0 1440 900"
        preserveAspectRatio="none"
        className="animate-wave-slow absolute -inset-8 h-[112%] w-[112%] opacity-80"
      >
        <defs>
          <linearGradient id="silkGrad1" x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.05" />
            <stop offset="45%" stopColor="#FFFFFF" stopOpacity="0.55" />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.88" />
          </linearGradient>
          <linearGradient id="silkGrad2" x1="0%" y1="50%" x2="100%" y2="50%">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.08" />
            <stop offset="55%" stopColor="#FFFFFF" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.75" />
          </linearGradient>
        </defs>
        <path
          d="M120,900 C320,560 760,540 1120,340 C1280,250 1380,120 1440,0 L1440,220 C1260,390 960,560 660,720 C460,825 280,880 180,900 Z"
          fill="url(#silkGrad1)"
        />
        <path
          d="M0,740 C260,480 640,470 980,350 C1220,265 1350,150 1440,40 L1440,340 C1180,450 860,530 520,660 C310,740 140,830 0,900 Z"
          fill="url(#silkGrad2)"
        />
      </svg>

      {/* Counter-drifting soft silk ribbon 2 */}
      <svg
        viewBox="0 0 1440 900"
        preserveAspectRatio="none"
        className="animate-wave-reverse absolute -inset-6 h-[110%] w-[110%] opacity-65"
      >
        <defs>
          <linearGradient id="silkGrad3" x1="15%" y1="85%" x2="95%" y2="15%">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.02" />
            <stop offset="50%" stopColor="#FFFFFF" stopOpacity="0.38" />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.72" />
          </linearGradient>
        </defs>
        <path
          d="M240,900 C480,720 860,670 1180,440 C1310,345 1390,240 1440,140 L1440,420 C1240,560 940,700 620,810 C470,860 350,890 240,900 Z"
          fill="url(#silkGrad3)"
        />
      </svg>
    </div>
  );
}
