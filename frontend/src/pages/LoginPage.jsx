import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  AlertCircle,
  ArrowLeft,
  CalendarCheck2,
  Eye,
  EyeOff,
  Lock,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  Sparkles,
  User,
} from "lucide-react";
import { useEventContext } from "../context/EventContext.jsx";
import { BRAND } from "../config/brand.js";
import SilkWaveBackground from "../components/SilkWaveBackground.jsx";

const SHOWCASE_SLIDES = [
  {
    badge: "Verified Decor Studios",
    title: "Curated artistry for unforgettable celebrations.",
    description:
      "Browse KYC-verified event stylists, compare transparent packages, and book with complete confidence.",
    metric: "100% Verified",
    metricLabel: "KYC & Portfolio Screened",
    icon: ShieldCheck,
  },
  {
    badge: "Custom Event Requests",
    title: "Tailored quotations matched to your venue.",
    description:
      "Share your venue dimensions, moodboard, and budget once to receive competitive studio proposals.",
    metric: "40 / 60 Split",
    metricLabel: "Milestone Escrow Protection",
    icon: Sparkles,
  },
  {
    badge: "Live Setup Tracking",
    title: "Real-time milestones from arrival to sign-off.",
    description:
      "Follow GPS check-ins, before-and-after setup photos, and seamless final settlement in one place.",
    metric: "Live Updates",
    metricLabel: "End-to-End Event Visibility",
    icon: CalendarCheck2,
  },
];

export default function LoginPage() {
  const navigate = useNavigate();
  const { registerCustomer, loginCustomer } = useEventContext();

  const [mode, setMode] = useState("login");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [showRegPassword, setShowRegPassword] = useState(false);

  // Customer login state
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");

  // Customer register state
  const [custName, setCustName] = useState("");
  const [custEmail, setCustEmail] = useState("");
  const [custPassword, setCustPassword] = useState("");
  const [custPhone, setCustPhone] = useState("");
  const [custCity, setCustCity] = useState("");
  const [activeSlide, setActiveSlide] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setActiveSlide((prev) => (prev + 1) % SHOWCASE_SLIDES.length);
    }, 4500);
    return () => clearInterval(timer);
  }, []);

  const switchMode = (nextMode) => {
    setMode(nextMode);
    setError("");
  };

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    const res = await loginCustomer(loginEmail.trim(), loginPassword);
    setSubmitting(false);
    if (!res.ok) {
      setError(res.error || "Invalid email or password.");
      return;
    }
    navigate("/");
  };

  const handleCustomerRegister = async (e) => {
    e.preventDefault();
    setError("");
    if (custPassword.length < 6) {
      setError("Password must be at least 6 characters long.");
      return;
    }
    setSubmitting(true);
    try {
      await registerCustomer({
        name: custName.trim(),
        email: custEmail.trim(),
        password: custPassword,
        phone: custPhone.trim(),
        city: custCity.trim(),
      });
      navigate("/");
    } catch (err) {
      setError(err.message || "Registration failed.");
    } finally {
      setSubmitting(false);
    }
  };

  const inputBaseClass =
    "h-11 w-full rounded-xl border border-border bg-[#FFF9F5]/60 text-sm text-[#24384A] placeholder:text-[#24384A]/40 outline-none transition-all focus:border-[#D99A28] focus:bg-white focus:ring-3 focus:ring-[#D99A28]/15";

  const currentSlide = SHOWCASE_SLIDES[activeSlide];
  const SlideIcon = currentSlide.icon;

  return (
    <div className="min-h-screen grid lg:grid-cols-2 bg-[#FFF9F5] overflow-hidden">
      {/* Left Animated Editorial Showcase Panel */}
      <aside className="relative hidden lg:flex flex-col justify-between overflow-hidden bg-[#1A2634] p-10 xl:p-14 text-white">
        {/* Ambient animated gradient orbs & geometric rings */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -left-24 h-96 w-96 rounded-full bg-[#D99A28]/20 blur-3xl animate-float-slow"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-28 -right-20 h-[28rem] w-[28rem] rounded-full bg-[#D99A28]/15 blur-3xl animate-float-slow-delayed"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-[0.07]"
          style={{
            backgroundImage:
              "radial-gradient(circle at 1px 1px, #FFF9F5 1px, transparent 0)",
            backgroundSize: "28px 28px",
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-[-80px] top-1/2 -translate-y-1/2 h-[420px] w-[420px] rounded-full border border-[#D99A28]/20 animate-[spin_40s_linear_infinite]"
        >
          <span className="absolute -top-1.5 left-1/2 h-3 w-3 -translate-x-1/2 rounded-full bg-[#D99A28]/70 shadow-[0_0_16px_rgba(217,154,40,0.9)]" />
        </div>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-[-40px] top-1/2 -translate-y-1/2 h-[300px] w-[300px] rounded-full border border-white/10 animate-[spin_28s_linear_infinite_reverse]"
        />

        {/* Top Brand Header */}
        <div className="relative z-10 flex items-center justify-between">
          <Link to="/" className="inline-flex items-center gap-3 group">
            <div className="h-9 w-9 rounded-xl bg-[#D99A28] shadow-md transition-transform group-hover:scale-105" />
            <div>
              <span className="block font-serif text-2xl font-semibold tracking-tight text-[#FFF9F5]">
                {BRAND.name}
              </span>
              <span className="block text-[10px] font-semibold uppercase tracking-[0.22em] text-[#D99A28]">
                Bespoke Event Styling
              </span>
            </div>
          </Link>
        </div>

        {/* Center Animated Slide Card */}
        <div className="relative z-10 my-auto py-8 space-y-8 max-w-lg">
          <div key={activeSlide} className="space-y-5 animate-fade-up">
            <span className="inline-flex items-center gap-2 rounded-full border border-[#D99A28]/35 bg-[#D99A28]/15 px-3.5 py-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#F5C668]">
              <SlideIcon className="h-3.5 w-3.5 text-[#D99A28]" />
              {currentSlide.badge}
            </span>

            <h2 className="font-serif text-4xl xl:text-[2.75rem] font-semibold leading-[1.12] tracking-tight text-[#FFF9F5]">
              {currentSlide.title}
            </h2>

            <p className="text-sm leading-relaxed text-white/75 max-w-md">
              {currentSlide.description}
            </p>
          </div>

          {/* Floating Glassmorphic Highlight Card */}
          <div className="rounded-2xl border border-white/12 bg-white/[0.06] backdrop-blur-md p-5 shadow-2xl animate-float-slow">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#D99A28]/20 text-[#D99A28] border border-[#D99A28]/30">
                  <SlideIcon className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-[#FFF9F5]">
                    {currentSlide.metric}
                  </p>
                  <p className="text-xs text-white/65">{currentSlide.metricLabel}</p>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                {SHOWCASE_SLIDES.map((slide, idx) => (
                  <button
                    key={slide.badge}
                    type="button"
                    onClick={() => setActiveSlide(idx)}
                    aria-label={`Show ${slide.badge}`}
                    className={`h-2 rounded-full transition-all duration-300 cursor-pointer ${
                      idx === activeSlide
                        ? "w-6 bg-[#D99A28]"
                        : "w-2 bg-white/30 hover:bg-white/55"
                    }`}
                  />
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Trust Strip */}
        <div className="relative z-10 flex items-center justify-between border-t border-white/12 pt-5 text-xs text-white/65">
          <span>Verified Studios</span>
          <span className="h-1 w-1 rounded-full bg-[#D99A28]" />
          <span>40% Advance Escrow</span>
          <span className="h-1 w-1 rounded-full bg-[#D99A28]" />
          <span>Live Setup Tracking</span>
        </div>
      </aside>

      {/* Right Login / Register Panel */}
      <div className="relative flex min-h-screen flex-col items-center justify-center px-4 py-8 sm:px-8 lg:px-12 overflow-hidden">
        <SilkWaveBackground />

        {/* Centered Wrapper */}
        <main className="relative z-10 w-full max-w-md space-y-3 animate-fade-up">
        <div className="flex items-center">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-semibold text-[#24384A]/75 hover:bg-white/80 hover:text-[#24384A] transition-all"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Home
          </Link>
        </div>

        <div className="w-full rounded-2xl border border-[#24384A]/10 bg-white p-7 sm:p-9 shadow-[0_12px_40px_-12px_rgba(36,56,74,0.10)]">
          {/* Header */}
          <div className="text-center space-y-1.5 mb-6">
            <h1 className="font-serif text-3xl font-semibold tracking-tight text-[#24384A]">
              {mode === "login" ? "Welcome back" : "Create an account"}
            </h1>
            <p className="text-xs leading-relaxed text-muted-foreground">
              {mode === "login"
                ? "Sign in to your Customer account."
                : "Book verified studios, request custom quotes, and track live setups."}
            </p>
          </div>

          {error && (
            <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50/90 px-3.5 py-2.5 text-xs text-red-700">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {mode === "login" ? (
            <form onSubmit={handleLoginSubmit} autoComplete="off" className="space-y-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="login-email"
                  className="block text-xs font-semibold text-[#24384A]"
                >
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#24384A]/45" />
                  <input
                    id="login-email"
                    type="email"
                    autoComplete="off"
                    readOnly
                    onFocus={(e) => {
                      e.currentTarget.readOnly = false;
                    }}
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    placeholder="you@example.com"
                    className={`${inputBaseClass} pl-10 pr-4`}
                    required
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="login-password"
                  className="block text-xs font-semibold text-[#24384A]"
                >
                  Password
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#24384A]/45" />
                  <input
                    id="login-password"
                    type={showLoginPassword ? "text" : "password"}
                    autoComplete="new-password"
                    readOnly
                    onFocus={(e) => {
                      e.currentTarget.readOnly = false;
                    }}
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="Enter your password"
                    className={`${inputBaseClass} pl-10 pr-10`}
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowLoginPassword((prev) => !prev)}
                    aria-label={showLoginPassword ? "Hide password" : "Show password"}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#24384A]/45 hover:text-[#24384A] transition-colors cursor-pointer"
                  >
                    {showLoginPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="mt-2 h-11 w-full rounded-xl bg-[#24384A] text-sm font-semibold text-white shadow-sm transition-all hover:bg-[#1B2B3A] active:scale-[0.99] disabled:opacity-60 cursor-pointer"
              >
                {submitting ? "Signing in..." : "Sign In"}
              </button>
            </form>
          ) : (
            <form onSubmit={handleCustomerRegister} autoComplete="off" className="space-y-3.5">
              <div className="grid gap-3.5 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label
                    htmlFor="reg-name"
                    className="block text-xs font-semibold text-[#24384A]"
                  >
                    Full Name
                  </label>
                  <div className="relative">
                    <User className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#24384A]/45" />
                    <input
                      id="reg-name"
                      type="text"
                      autoComplete="off"
                      value={custName}
                      onChange={(e) => setCustName(e.target.value)}
                      placeholder="Your name"
                      className={`${inputBaseClass} pl-10 pr-3.5`}
                      required
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="reg-phone"
                    className="block text-xs font-semibold text-[#24384A]"
                  >
                    Phone Number
                  </label>
                  <div className="relative">
                    <Phone className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#24384A]/45" />
                    <input
                      id="reg-phone"
                      type="tel"
                      autoComplete="tel"
                      value={custPhone}
                      onChange={(e) => setCustPhone(e.target.value)}
                      placeholder="98765 43210"
                      className={`${inputBaseClass} pl-10 pr-3.5`}
                      required
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="reg-email"
                  className="block text-xs font-semibold text-[#24384A]"
                >
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#24384A]/45" />
                  <input
                    id="reg-email"
                    type="email"
                    autoComplete="off"
                    readOnly
                    onFocus={(e) => {
                      e.currentTarget.readOnly = false;
                    }}
                    value={custEmail}
                    onChange={(e) => setCustEmail(e.target.value)}
                    placeholder="you@example.com"
                    className={`${inputBaseClass} pl-10 pr-4`}
                    required
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="reg-city"
                  className="block text-xs font-semibold text-[#24384A]"
                >
                  City
                </label>
                <div className="relative">
                  <MapPin className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#24384A]/45" />
                  <input
                    id="reg-city"
                    type="text"
                    autoComplete="address-level2"
                    value={custCity}
                    onChange={(e) => setCustCity(e.target.value)}
                    placeholder="Chennai"
                    className={`${inputBaseClass} pl-10 pr-4`}
                    required
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="reg-password"
                  className="block text-xs font-semibold text-[#24384A]"
                >
                  Password
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#24384A]/45" />
                  <input
                    id="reg-password"
                    type={showRegPassword ? "text" : "password"}
                    autoComplete="new-password"
                    value={custPassword}
                    onChange={(e) => setCustPassword(e.target.value)}
                    placeholder="Minimum 6 characters"
                    className={`${inputBaseClass} pl-10 pr-10`}
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowRegPassword((prev) => !prev)}
                    aria-label={showRegPassword ? "Hide password" : "Show password"}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#24384A]/45 hover:text-[#24384A] transition-colors cursor-pointer"
                  >
                    {showRegPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="mt-2 h-11 w-full rounded-xl bg-[#D99A28] text-sm font-semibold text-white shadow-sm transition-all hover:brightness-105 active:scale-[0.99] disabled:opacity-60 cursor-pointer"
              >
                {submitting ? "Creating account..." : "Create Account"}
              </button>
            </form>
          )}

          {/* Bottom Mode Switch */}
          <div className="mt-6 pt-5 border-t border-[#24384A]/10 text-center text-xs text-muted-foreground">
            {mode === "login" ? (
              <>
                Don&apos;t have an account?{" "}
                <button
                  type="button"
                  onClick={() => switchMode("register")}
                  className="font-semibold text-[#D99A28] hover:text-[#b87e1b] hover:underline underline-offset-4 cursor-pointer"
                >
                  Register
                </button>
              </>
            ) : (
              <>
                Already have an account?{" "}
                <button
                  type="button"
                  onClick={() => switchMode("login")}
                  className="font-semibold text-[#24384A] hover:text-[#D99A28] hover:underline underline-offset-4 cursor-pointer"
                >
                  Sign In
                </button>
              </>
            )}
          </div>
        </div>

        <p className="pt-2 text-center text-[11px] text-[#24384A]/45">
          Curated event &amp; decor studios
        </p>
      </main>
      </div>
    </div>
  );
}
