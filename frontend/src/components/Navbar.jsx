import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { LogIn, LogOut, Mail, Menu, Phone, ShieldCheck, User, X } from "lucide-react";
import { useEventContext } from "../context/EventContext.jsx";
import { BRAND } from "../config/brand.js";

export default function Navbar() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { session, logoutUser } = useEventContext();
  const [mobileOpen, setMobileOpen] = useState(false);

  if (
    pathname === "/login" ||
    pathname === "/login/decorator" ||
    pathname === "/decorator/register" ||
    pathname === "/register/decorator" ||
    pathname === "/login/admin" ||
    pathname === "/admin" ||
    pathname === "/admin/decorators/new" ||
    pathname.startsWith("/admin/kyc/") ||
    pathname === "/decorator"
  ) {
    return null;
  }

  return (
    <header className="sticky top-0 z-50 w-full bg-surface shadow-xs">
      {/* Top Utility Bar */}
      <div className="bg-[#24384A] text-white">
        <div className="mx-auto flex h-9 max-w-7xl items-center justify-between px-4 text-[11px] sm:px-6 lg:px-8">
          <div className="flex items-center gap-4">
            <span className="inline-flex items-center gap-1.5 text-white/90">
              <Mail className="h-3 w-3 text-[#D99A28]" />
              {BRAND.email}
            </span>
            <span className="hidden sm:inline-flex items-center gap-1.5 text-white/90">
              <Phone className="h-3 w-3 text-[#D99A28]" />
              {BRAND.phone}
            </span>
          </div>

          <div className="hidden md:flex items-center gap-4 text-white/85">
            <span className="inline-flex items-center gap-1">
              <ShieldCheck className="h-3 w-3 text-[#D99A28]" />
              Verified Decorators
            </span>
            <span>|</span>
            <span>Custom Quotes</span>
            <span>|</span>
            <span>Live Setup Tracking</span>
          </div>
        </div>
      </div>

      {/* Main Navigation Bar */}
      <div className="border-b border-border bg-[#FFF9F5]/95 backdrop-blur-md">
        <div className="mx-auto flex h-14 sm:h-16 max-w-7xl items-center justify-between gap-2 px-3 sm:px-6 lg:px-8">
          {/* Brand */}
          <Link to="/" className="flex min-w-0 items-center gap-2 sm:gap-2.5 group">
            <div className="h-6 w-6 sm:h-8 sm:w-8 shrink-0 rounded-xl bg-[#24384A] shadow-xs transition-transform group-hover:scale-105" />
            <span className="truncate font-serif text-lg sm:text-2xl font-semibold tracking-tight text-[#24384A]">
              DecorConnect
            </span>
          </Link>

          {/* Desktop Links */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[#24384A]">
            <Link
              to="/"
              className={`transition-colors hover:text-[#D99A28] ${
                pathname === "/"
                  ? "text-[#D99A28] font-semibold border-b-2 border-[#D99A28] pb-0.5"
                  : ""
              }`}
            >
              Home
            </Link>
            <Link to="/#collections" className="transition-colors hover:text-[#D99A28]">
              Collections
            </Link>
            <Link to="/#decorators" className="transition-colors hover:text-[#D99A28]">
              Our Decorators
            </Link>
            <Link
              to="/rfq"
              className={`transition-colors hover:text-[#D99A28] ${
                pathname === "/rfq"
                  ? "text-[#D99A28] font-semibold border-b-2 border-[#D99A28] pb-0.5"
                  : ""
              }`}
            >
              Customer Request
            </Link>
            <Link to="/#about" className="transition-colors hover:text-[#D99A28]">
              About Us
            </Link>
            <Link to="/#contact" className="transition-colors hover:text-[#D99A28]">
              Contact
            </Link>
          </nav>

          {/* Right Auth + Mobile Toggle */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            {session ? (
              <div className="flex items-center gap-1.5 sm:gap-2">
                <Link
                  to={
                    session.role === "admin"
                      ? "/admin"
                      : session.role === "decorator"
                      ? "/decorator"
                      : "/profile"
                  }
                  className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-2.5 py-1.5 sm:px-3.5 text-[11px] sm:text-xs font-semibold text-[#24384A] hover:bg-[#FCE8E5] max-w-[115px] sm:max-w-none"
                >
                  <User className="h-3.5 w-3.5 shrink-0 text-[#D99A28]" />
                  <span className="truncate">
                    {session.role === "customer" ? "My Profile" : session.name}
                  </span>
                </Link>
                <button
                  onClick={async () => {
                    await logoutUser();
                    navigate("/");
                  }}
                  className="hidden sm:inline-flex items-center gap-1 rounded-full border border-border bg-white px-3 py-1.5 text-xs font-medium text-muted-foreground hover:border-[#24384A] hover:text-[#24384A] transition-colors cursor-pointer"
                >
                  <LogOut className="h-3 w-3" />
                  <span>Logout</span>
                </button>
              </div>
            ) : (
              <Link
                to="/login"
                className="inline-flex items-center gap-1.5 rounded-full bg-[#D99A28] px-3.5 py-1.5 sm:px-5 sm:py-2 text-xs sm:text-sm font-semibold text-white shadow-xs transition-all hover:brightness-105"
              >
                <LogIn className="h-3.5 w-3.5" />
                <span>Login</span>
              </Link>
            )}

            <button
              type="button"
              onClick={() => setMobileOpen((o) => !o)}
              className="md:hidden rounded-xl border border-border bg-surface p-2 text-[#24384A]"
              aria-label="Toggle menu"
            >
              {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Mobile Menu */}
        {mobileOpen && (
          <div className="md:hidden border-t border-border bg-surface px-4 py-4 space-y-2.5 text-sm font-medium text-[#24384A]">
            <Link to="/" onClick={() => setMobileOpen(false)} className="block">
              Home
            </Link>
            <Link to="/#collections" onClick={() => setMobileOpen(false)} className="block">
              Collections
            </Link>
            <Link to="/#decorators" onClick={() => setMobileOpen(false)} className="block">
              Our Decorators
            </Link>
            <Link to="/rfq" onClick={() => setMobileOpen(false)} className="block">
              Customer Request
            </Link>
            <Link to="/#about" onClick={() => setMobileOpen(false)} className="block">
              About Us
            </Link>
            <Link to="/#contact" onClick={() => setMobileOpen(false)} className="block">
              Contact
            </Link>
            {session && (
              <button
                type="button"
                onClick={async () => {
                  setMobileOpen(false);
                  await logoutUser();
                  navigate("/");
                }}
                className="flex w-full items-center gap-2 border-t border-border pt-2.5 text-left text-xs font-semibold text-red-600 cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" /> Logout
              </button>
            )}
          </div>
        )}
      </div>
    </header>
  );
}
