import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { AlertCircle, Lock, Mail, ShieldCheck } from "lucide-react";
import { useEventContext } from "../context/EventContext.jsx";

export default function AdminLoginPage() {
  const navigate = useNavigate();
  const { loginAdmin } = useEventContext();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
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

  return (
    <div className="min-h-screen bg-[#1A2634] py-12 px-4 sm:px-6 flex flex-col items-center justify-center">
      <div className="w-full max-w-md rounded-3xl border border-white/10 bg-white p-6 sm:p-8 shadow-2xl space-y-6">
        <div className="text-center space-y-2">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#24384A] text-[#D99A28]">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#D99A28]">
            Restricted Access
          </p>
          <h1 className="font-serif text-3xl font-semibold text-[#24384A]">Admin Sign In</h1>
          <p className="text-xs text-muted-foreground">
            Authorized Super Admin &amp; Operations Admin accounts only.
          </p>
        </div>

        {error && (
          <div className="flex items-start gap-2 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} autoComplete="off" className="space-y-4">
          <div className="space-y-1">
            <label className="text-xs font-semibold text-[#24384A]">Admin Email</label>
            <div className="relative">
              <Mail className="absolute left-3.5 top-3 h-4 w-4 text-muted-foreground" />
              <input
                type="email"
                name="admin_email"
                autoComplete="off"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@example.com"
                className="h-11 w-full rounded-xl border border-border bg-[#FFF9F5] pl-10 pr-4 text-sm outline-none focus:border-[#D99A28]"
                required
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-[#24384A]">Password</label>
            <div className="relative">
              <Lock className="absolute left-3.5 top-3 h-4 w-4 text-muted-foreground" />
              <input
                type="password"
                name="admin_password"
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter admin password"
                className="h-11 w-full rounded-xl border border-border bg-[#FFF9F5] pl-10 pr-4 text-sm outline-none focus:border-[#D99A28]"
                required
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-full bg-[#24384A] py-3 text-sm font-semibold text-white shadow-md hover:bg-[#1B2B3A] disabled:opacity-60 cursor-pointer"
          >
            {submitting ? "Verifying..." : "Sign In to Admin Console"}
          </button>
        </form>
      </div>
    </div>
  );
}
