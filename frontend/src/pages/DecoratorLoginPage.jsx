import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AlertCircle, ArrowLeft, Building2, Eye, EyeOff, Lock, Mail } from "lucide-react";
import { useEventContext } from "../context/EventContext.jsx";
import SilkWaveBackground from "../components/SilkWaveBackground.jsx";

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
    "h-11 w-full rounded-xl border border-border bg-[#F4EFE5]/60 text-sm text-[#20211F] placeholder:text-[#20211F]/40 outline-none transition-all focus:border-[#9E3024] focus:bg-white focus:ring-3 focus:ring-[#9E3024]/15";

  return (
    <div className="relative min-h-[100dvh] flex flex-col items-center justify-center px-3.5 py-6 sm:px-6 sm:py-8 overflow-x-hidden">
      <SilkWaveBackground />

      <main className="relative z-10 w-full max-w-md space-y-3 animate-fade-up">
        <div className="flex items-center">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-semibold text-[#20211F]/75 hover:bg-white/80 hover:text-[#20211F] transition-all"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Home
          </Link>
        </div>

        <div className="w-full rounded-2xl border border-[#DDD5C8] bg-white p-5 sm:p-9 shadow-[0_12px_40px_-12px_rgba(36,56,74,0.10)]">
          <div className="text-center space-y-1.5 sm:space-y-2 mb-5 sm:mb-6">
            <div className="mx-auto flex h-11 w-11 sm:h-12 sm:w-12 items-center justify-center rounded-2xl bg-[#20211F] text-[#C99A36]">
              <Building2 className="h-5 w-5 sm:h-6 sm:w-6" />
            </div>
            <p className="text-[10.5px] sm:text-[11px] font-semibold uppercase tracking-[0.2em] text-[#9E3024]">
              Studio Portal
            </p>
            <h1 className="font-serif text-[23px] leading-tight sm:text-3xl font-semibold tracking-tight text-[#20211F]">
              Decorator Sign In
            </h1>
            <p className="mx-auto max-w-[260px] sm:max-w-none text-xs leading-relaxed text-muted-foreground">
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
                className="block text-xs font-semibold text-[#20211F]"
              >
                Studio / Decorator Email
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#20211F]/45" />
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
                className="block text-xs font-semibold text-[#20211F]"
              >
                Password
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#20211F]/45" />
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
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#20211F]/45 hover:text-[#20211F] transition-colors cursor-pointer"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="mt-2 h-11 w-full rounded-[10px] bg-[#9E3024] px-4 text-[13.5px] sm:text-[14px] font-semibold text-white shadow-sm transition-colors hover:bg-[#80251C] active:scale-[0.99] disabled:opacity-60 cursor-pointer"
            >
              {submitting ? "Signing in..." : "Sign In to Decorator Portal"}
            </button>
          </form>

          <div className="mt-5 sm:mt-6 pt-4 sm:pt-5 border-t border-[#DDD5C8] flex flex-wrap items-center justify-center gap-x-1 gap-y-0.5 text-center text-xs text-muted-foreground">
            <span>New decorator studio?</span>
            <Link
              to="/decorator/register"
              className="whitespace-nowrap font-semibold text-[#9E3024] hover:text-[#80251C] hover:underline underline-offset-4"
            >
              Register as Decorator
            </Link>
          </div>
        </div>

        <p className="pt-2 text-center text-[11px] text-[#20211F]/45">
          Curated event &amp; decor studios
        </p>
      </main>
    </div>
  );
}
