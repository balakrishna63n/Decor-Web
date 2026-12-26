import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AlertCircle, ArrowLeft, Eye, EyeOff, Lock, Mail, ShieldCheck } from "lucide-react";
import { useEventContext } from "../context/EventContext.jsx";
import SilkWaveBackground from "../components/SilkWaveBackground.jsx";

export default function AdminLoginPage() {
  const navigate = useNavigate();
  const { loginAdmin } = useEventContext();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    const res = await loginAdmin(email.trim(), password);
    setSubmitting(false);
    if (!res.ok) {
      setError(res.error || "Invalid admin email or password.");
      return;
    }
    navigate("/admin");
  };

  const inputBaseClass =
    "h-11 w-full rounded-xl border border-border bg-[#F4EFE5]/60 text-sm text-[#20211F] placeholder:text-[#20211F]/40 outline-none transition-all focus:border-[#9E3024] focus:bg-white focus:ring-3 focus:ring-[#9E3024]/15";

  return (
    <div className="relative min-h-screen flex flex-col items-center justify-center px-4 py-8 sm:px-6 overflow-hidden">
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

        <div className="w-full rounded-2xl border border-[#DDD5C8] bg-white p-7 sm:p-9 shadow-[0_12px_40px_-12px_rgba(36,56,74,0.10)]">
          <div className="text-center space-y-2 mb-6">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#20211F] text-[#9E3024]">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#9E3024]">
              Restricted Access
            </p>
            <h1 className="font-serif text-3xl font-semibold tracking-tight text-[#20211F]">
              Admin Sign In
            </h1>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Authorized Super Admin &amp; Operations Admin accounts only.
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
                htmlFor="admin-email"
                className="block text-xs font-semibold text-[#20211F]"
              >
                Admin Email
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#20211F]/45" />
                <input
                  id="admin-email"
                  type="email"
                  name="admin_email"
                  autoComplete="off"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@example.com"
                  className={`${inputBaseClass} pl-10 pr-4`}
                  required
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="admin-password"
                className="block text-xs font-semibold text-[#20211F]"
              >
                Password
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#20211F]/45" />
                <input
                  id="admin-password"
                  type={showPassword ? "text" : "password"}
                  name="admin_password"
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter admin password"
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
              className="mt-2 h-11 w-full rounded-[10px] bg-[#9E3024] text-[14px] font-semibold text-white shadow-sm transition-colors hover:bg-[#80251C] active:scale-[0.99] disabled:opacity-60 cursor-pointer"
            >
              {submitting ? "Verifying..." : "Sign In to Admin Console"}
            </button>
          </form>
        </div>

        <p className="pt-2 text-center text-[11px] text-[#20211F]/45">
          Curated event &amp; decor studios
        </p>
      </main>
    </div>
  );
}
