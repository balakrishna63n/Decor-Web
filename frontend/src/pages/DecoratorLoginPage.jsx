import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AlertCircle, ArrowLeft, Building2, Eye, EyeOff, Lock, Mail } from "lucide-react";
import { useEventContext } from "../context/EventContext.jsx";

export default function DecoratorLoginPage() {
  const navigate = useNavigate();
  const { loginDecorator } = useEventContext();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    const res = await loginDecorator(email.trim(), password);
    setSubmitting(false);
    if (!res.ok) {
      setError(res.error || "Invalid decorator email or password.");
      return;
    }
    navigate("/decorator");
  };

  const inputBaseClass =
    "h-11 w-full rounded-xl border border-border bg-[#FFF9F5]/60 text-sm text-[#24384A] placeholder:text-[#24384A]/40 outline-none transition-all focus:border-[#D99A28] focus:bg-white focus:ring-3 focus:ring-[#D99A28]/15";

  return (
    <div className="relative min-h-screen bg-[#FFF9F5] flex flex-col items-center justify-center px-4 py-8 sm:px-6 overflow-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-28 -right-28 h-80 w-80 rounded-full bg-[#D99A28]/8 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-28 -left-28 h-80 w-80 rounded-full bg-[#24384A]/6 blur-3xl"
      />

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
          <div className="text-center space-y-2 mb-6">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#24384A] text-[#D99A28]">
              <Building2 className="h-6 w-6" />
            </div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#D99A28]">
              Studio Portal
            </p>
            <h1 className="font-serif text-3xl font-semibold tracking-tight text-[#24384A]">
              Decorator Sign In
            </h1>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Sign in to manage your studio, quotes, and event bookings.
            </p>
          </div>

          {error && (
            <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50/90 px-3.5 py-2.5 text-xs text-red-700">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} autoComplete="off" className="space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="decorator-email"
                className="block text-xs font-semibold text-[#24384A]"
              >
                Studio / Decorator Email
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#24384A]/45" />
                <input
                  id="decorator-email"
                  name="decorator_email"
                  type="email"
                  autoComplete="off"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="studio@example.com"
                  className={`${inputBaseClass} pl-10 pr-4`}
                  required
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="decorator-password"
                className="block text-xs font-semibold text-[#24384A]"
              >
                Password
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#24384A]/45" />
                <input
                  id="decorator-password"
                  name="decorator_password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className={`${inputBaseClass} pl-10 pr-10`}
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#24384A]/45 hover:text-[#24384A] transition-colors cursor-pointer"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="mt-2 h-11 w-full rounded-xl bg-[#24384A] text-sm font-semibold text-white shadow-sm transition-all hover:bg-[#1B2B3A] active:scale-[0.99] disabled:opacity-60 cursor-pointer"
            >
              {submitting ? "Signing in..." : "Sign In to Decorator Portal"}
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-[#24384A]/10 text-center text-xs text-muted-foreground">
            New decorator studio?{" "}
            <Link
              to="/decorator/register"
              className="font-semibold text-[#D99A28] hover:text-[#b87e1b] hover:underline underline-offset-4"
            >
              Register as Decorator
            </Link>
          </div>
        </div>

        <p className="pt-2 text-center text-[11px] text-[#24384A]/45">
          Curated event &amp; decor studios
        </p>
      </main>
    </div>
  );
}
