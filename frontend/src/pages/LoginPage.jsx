import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AlertCircle, ArrowLeft, Lock, Mail } from "lucide-react";
import { useEventContext } from "../context/EventContext.jsx";

export default function LoginPage() {
  const navigate = useNavigate();
  const { registerCustomer, loginCustomer } = useEventContext();

  const [mode, setMode] = useState("login");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Customer login state
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");

  // Customer register state
  const [custName, setCustName] = useState("");
  const [custEmail, setCustEmail] = useState("");
  const [custPassword, setCustPassword] = useState("");
  const [custPhone, setCustPhone] = useState("");
  const [custCity, setCustCity] = useState("Chennai");

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    const res = await loginCustomer(loginEmail.trim(), loginPassword);
    setSubmitting(false);
    if (!res.ok) {
      setError(res.error || "Invalid customer email or password.");
      return;
    }
    navigate("/profile");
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
      navigate("/profile");
    } catch (err) {
      setError(err.message || "Registration failed.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FFF9F5] py-10 px-4 sm:px-6 flex flex-col items-center">
      <div className="w-full max-w-lg mb-6 flex items-center justify-between">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#24384A] hover:text-[#D99A28]"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Home
        </Link>
        <span className="font-serif text-xl font-semibold text-[#24384A]">DecorConnect</span>
      </div>

      <div className="w-full max-w-lg rounded-3xl border border-border bg-white p-6 sm:p-8 shadow-sm space-y-6">
        <div className="flex rounded-full bg-[#FFF9F5] p-1 border border-border">
          <button
            type="button"
            onClick={() => {
              setMode("login");
              setError("");
            }}
            className={`flex-1 rounded-full py-2 text-xs font-semibold transition-all cursor-pointer ${
              mode === "login" ? "bg-[#24384A] text-white shadow-xs" : "text-muted-foreground"
            }`}
          >
            Customer Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("register");
              setError("");
            }}
            className={`flex-1 rounded-full py-2 text-xs font-semibold transition-all cursor-pointer ${
              mode === "register" ? "bg-[#24384A] text-white shadow-xs" : "text-muted-foreground"
            }`}
          >
            Sign Up
          </button>
        </div>

        {error && (
          <div className="flex items-start gap-2 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {mode === "login" ? (
          <form onSubmit={handleLoginSubmit} className="space-y-4">
            <div className="text-center space-y-1 pb-2">
              <h1 className="font-serif text-3xl font-semibold text-[#24384A]">Welcome Back</h1>
              <p className="text-xs text-muted-foreground">
                Sign in with your customer account to browse, book, and track events.
              </p>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-[#24384A]">Email Address</label>
              <div className="relative">
                <Mail className="absolute left-3.5 top-3 h-4 w-4 text-muted-foreground" />
                <input
                  type="email"
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  placeholder="you@example.com"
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
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="h-11 w-full rounded-xl border border-border bg-[#FFF9F5] pl-10 pr-4 text-sm outline-none focus:border-[#D99A28]"
                  required
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-full bg-[#D99A28] py-3 text-sm font-semibold text-white shadow-md hover:brightness-105 disabled:opacity-60 cursor-pointer"
            >
              {submitting ? "Signing in..." : "Sign In"}
            </button>
          </form>
        ) : (
          <form onSubmit={handleCustomerRegister} className="space-y-4">
            <div className="text-center space-y-1 pb-2">
              <h1 className="font-serif text-3xl font-semibold text-[#24384A]">
                Create Customer Account
              </h1>
              <p className="text-xs text-muted-foreground">
                Book verified studios, request custom quotes, and track live setups.
              </p>
            </div>

            <div className="grid gap-3.5 sm:grid-cols-2">
              <input
                type="text"
                value={custName}
                onChange={(e) => setCustName(e.target.value)}
                placeholder="Full Name *"
                className="h-11 rounded-xl border border-border bg-[#FFF9F5] px-3.5 text-sm outline-none"
                required
              />
              <input
                type="tel"
                value={custPhone}
                onChange={(e) => setCustPhone(e.target.value)}
                placeholder="Phone Number *"
                className="h-11 rounded-xl border border-border bg-[#FFF9F5] px-3.5 text-sm outline-none"
                required
              />
              <input
                type="email"
                value={custEmail}
                onChange={(e) => setCustEmail(e.target.value)}
                placeholder="Email Address *"
                className="h-11 rounded-xl border border-border bg-[#FFF9F5] px-3.5 text-sm outline-none"
                required
              />
              <input
                type="password"
                value={custPassword}
                onChange={(e) => setCustPassword(e.target.value)}
                placeholder="Password (min 6 chars) *"
                className="h-11 rounded-xl border border-border bg-[#FFF9F5] px-3.5 text-sm outline-none"
                required
              />
              <input
                type="text"
                value={custCity}
                onChange={(e) => setCustCity(e.target.value)}
                placeholder="City *"
                className="h-11 rounded-xl border border-border bg-[#FFF9F5] px-3.5 text-sm outline-none sm:col-span-2"
                required
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-full bg-[#D99A28] py-3 text-sm font-semibold text-white shadow-md hover:brightness-105 disabled:opacity-60 cursor-pointer"
            >
              {submitting ? "Creating account..." : "Create Account"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
