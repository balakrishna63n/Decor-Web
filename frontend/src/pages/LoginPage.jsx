import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  AlertCircle,
  ArrowLeft,
  Building2,
  Eye,
  EyeOff,
  Lock,
  Mail,
  MapPin,
  Phone,
  User,
} from "lucide-react";
import { useEventContext } from "../context/EventContext.jsx";

export default function LoginPage() {
  const navigate = useNavigate();
  const { registerCustomer, loginUnified } = useEventContext();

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
  const [custCity, setCustCity] = useState("Chennai");

  const switchMode = (nextMode) => {
    setMode(nextMode);
    setError("");
  };

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    const res = await loginUnified(loginEmail.trim(), loginPassword);
    setSubmitting(false);
    if (!res.ok) {
      setError(res.error || "Invalid email or password.");
      return;
    }
    if (res.session?.role === "decorator") {
      navigate("/decorator");
    } else {
      navigate("/profile");
    }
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

  return (
    <div className="relative min-h-screen bg-[#FFF9F5] flex flex-col items-center justify-center px-4 py-8 sm:px-6 overflow-hidden">
      {/* Subtle ambient background accents */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-28 -right-28 h-80 w-80 rounded-full bg-[#D99A28]/8 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-28 -left-28 h-80 w-80 rounded-full bg-[#24384A]/6 blur-3xl"
      />

      {/* Centered Wrapper */}
      <main className="relative z-10 w-full max-w-md space-y-3">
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
                ? "Sign in with your Customer or Decorator account."
                : "Book verified studios, request custom quotes, and track live setups."}
            </p>
          </div>

          {/* Customer / Decorator Switcher at Top of Register View */}
          {mode === "register" && (
            <div className="mb-5 grid grid-cols-2 rounded-xl bg-[#FFF9F5] p-1 border border-[#24384A]/10">
              <button
                type="button"
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#24384A] py-2 text-xs font-semibold text-white shadow-xs cursor-pointer"
              >
                <User className="h-3.5 w-3.5" />
                Customer
              </button>
              <button
                type="button"
                onClick={() => navigate("/decorator/register")}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold text-[#24384A]/70 hover:text-[#24384A] transition-colors cursor-pointer"
              >
                <Building2 className="h-3.5 w-3.5" />
                Decorator
              </button>
            </div>
          )}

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
  );
}
