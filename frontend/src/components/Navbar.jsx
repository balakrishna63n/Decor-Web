import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { LogIn, LogOut, Mail, Menu, Phone, ShieldCheck, User, X } from "lucide-react";
import { useEventContext } from "../context/EventContext.jsx";
import { BRAND } from "../config/brand.js";
import BrandLogo from "./BrandLogo.jsx";

export default function Navbar() {
  const { pathname, search, hash } = useLocation();
  const navigate = useNavigate();
  const { session, logoutUser } = useEventContext();
  const [mobileOpen, setMobileOpen] = useState(false);
  const currentUrl = `${pathname}${search}${hash}`;

  const handleHomeClick = (e) => {
    setMobileOpen(false);
    if (pathname === "/") {
      e.preventDefault();
      if (hash) {
        navigate("/");
      }
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const handleSectionClick = (e, sectionId) => {
    setMobileOpen(false);
    const targetPath = sectionId === "contact" ? pathname : "/";
    const el = document.getElementById(sectionId);
    if ((pathname === "/" || sectionId === "contact") && el) {
      e.preventDefault();
      navigate(`${targetPath}#${sectionId}`);
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  if (
    pathname === "/login" ||
    pathname === "/login/decorator" ||
    pathname === "/decorator/register" ||
    pathname === "/register/decorator" ||
    pathname === "/login/admin" ||
    pathname === "/admin" ||
    pathname === "/admin/decorators/new" ||
    pathname.startsWith("/admin/kyc/") ||
    pathname === "/decorator" ||
    pathname === "/profile"
  ) {
    return null;
  }

  return (
    <header className="sticky top-0 z-50 w-full bg-surface shadow-xs">
      {/* Top Utility Bar (desktop/tablet only, hidden on mobile) */}
      <div className="hidden md:block bg-[#20211F] text-[#F8F5EF]">
        <div className="mx-auto flex h-8 max-w-7xl items-center justify-between px-4 text-[11px] sm:px-6 lg:px-8">
          <div className="flex items-center gap-4">
            <span className="inline-flex items-center gap-1.5 text-[#F8F5EF]/90">
              <Mail className="h-3 w-3 text-[#C99A36]" />
              {BRAND.email}
            </span>
            <span className="hidden sm:inline-flex items-center gap-1.5 text-[#F8F5EF]/90">
              <Phone className="h-3 w-3 text-[#C99A36]" />
              {BRAND.phone}
            </span>
          </div>

          <div className="hidden md:flex items-center gap-4 text-[#F8F5EF]/85">
            <span className="inline-flex items-center gap-1">
              <ShieldCheck className="h-3 w-3 text-[#C99A36]" />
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
      <div className="relative border-b border-[#DDD5C8] bg-[#F8F5EF]/95 backdrop-blur-md">
        <div className="mx-auto flex h-14 sm:h-16 max-w-7xl items-center justify-between gap-2 px-3 sm:px-6 lg:px-8">
          {/* Left: Mobile Menu Button (before logo) + Brand */}
          <div className="flex min-w-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setMobileOpen((o) => !o)}
              className="md:hidden rounded-[10px] border border-[#DDD5C8] bg-white p-2 text-[#20211F] shadow-2xs transition-colors hover:bg-[#F4EFE5]"
              aria-label="Toggle menu"
            >
              {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>

            <Link to="/" className="flex min-w-0 items-center group">
              <BrandLogo variant="light" size="md" />
            </Link>
          </div>

          {/* Desktop Links */}
          <nav className="hidden md:flex items-center gap-6 text-[15px] font-medium text-[#20211F]">
            <Link
              to="/"
              onClick={handleHomeClick}
              className={`transition-colors hover:text-[#9E3024] ${
                pathname === "/" && !hash
                  ? "text-[#9E3024] font-semibold border-b-2 border-[#9E3024] pb-0.5"
                  : ""
              }`}
            >
              Home
            </Link>
            <Link
              to="/#collections"
              onClick={(e) => handleSectionClick(e, "collections")}
              className={`transition-colors hover:text-[#9E3024] ${
                pathname === "/" && hash === "#collections"
                  ? "text-[#9E3024] font-semibold border-b-2 border-[#9E3024] pb-0.5"
                  : ""
              }`}
            >
              Collections
            </Link>
            <Link
              to="/#decorators"
              onClick={(e) => handleSectionClick(e, "decorators")}
              className={`transition-colors hover:text-[#9E3024] ${
                pathname === "/" && hash === "#decorators"
                  ? "text-[#9E3024] font-semibold border-b-2 border-[#9E3024] pb-0.5"
                  : ""
              }`}
            >
              Our Decorators
            </Link>
            <Link
              to={session ? "/rfq" : "/login"}
              state={session ? undefined : { from: "/rfq" }}
              onClick={() => setMobileOpen(false)}
              className={`transition-colors hover:text-[#9E3024] ${
                pathname === "/rfq" && hash !== "#contact"
                  ? "text-[#9E3024] font-semibold border-b-2 border-[#9E3024] pb-0.5"
                  : ""
              }`}
            >
              Customer Request
            </Link>
            <Link
              to="/#about"
              onClick={(e) => handleSectionClick(e, "about")}
              className={`transition-colors hover:text-[#9E3024] ${
                pathname === "/" && hash === "#about"
                  ? "text-[#9E3024] font-semibold border-b-2 border-[#9E3024] pb-0.5"
                  : ""
              }`}
            >
              About Us
            </Link>
            <Link
              to="/#contact"
              onClick={(e) => handleSectionClick(e, "contact")}
              className={`transition-colors hover:text-[#9E3024] ${
                hash === "#contact"
                  ? "text-[#9E3024] font-semibold border-b-2 border-[#9E3024] pb-0.5"
                  : ""
              }`}
            >
              Contact
            </Link>
          </nav>

          {/* Right Auth (Login / Profile only on mobile) */}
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
                  className="inline-flex items-center gap-1.5 rounded-[10px] border border-[#DDD5C8] bg-[#FFFFFF] px-2.5 py-1.5 sm:px-3.5 text-[12px] sm:text-[14px] font-semibold text-[#20211F] transition-colors hover:border-[#9E3024]/40 hover:bg-[#F4EFE5] max-w-[115px] sm:max-w-none"
                >
                  <User className="h-3.5 w-3.5 shrink-0 text-[#9E3024]" />
                  <span className="truncate">
                    {session.role === "customer" ? "My Profile" : session.name}
                  </span>
                </Link>
                <button
                  onClick={async () => {
                    await logoutUser();
                    navigate("/");
                  }}
                  className="hidden sm:inline-flex items-center gap-1 rounded-[10px] border border-[#9E3024]/40 bg-white px-3 py-1.5 text-[14px] font-semibold text-[#9E3024] hover:bg-[#F4EFE5] transition-colors cursor-pointer"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Logout</span>
                </button>
              </div>
            ) : (
              <Link
                to="/login"
                state={{ from: currentUrl }}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#9E3024] px-3 py-1.5 sm:px-5 sm:py-2 text-[12px] sm:text-[13px] font-semibold tracking-wide text-white shadow-sm ring-1 ring-[#80251C]/25 transition-all hover:bg-[#80251C] hover:shadow-md active:scale-[0.98]"
              >
                <LogIn className="h-3.5 w-3.5 opacity-90" />
                <span>Login</span>
              </Link>
            )}
          </div>
        </div>

        {/* Floating Mobile Menu Card (not full width) */}
        {mobileOpen && (
          <>
            <div
              aria-hidden="true"
              onClick={() => setMobileOpen(false)}
              className="fixed inset-0 z-40 bg-black/20 md:hidden"
            />
            <div className="absolute left-3 top-[62px] z-50 w-[260px] max-w-[calc(100vw-1.5rem)] rounded-2xl border border-[#DDD5C8] bg-white px-5 py-2 shadow-xl md:hidden">
              <nav className="divide-y divide-[#DDD5C8]/60 text-[15px] font-medium text-[#20211F]">
                <Link
                  to="/"
                  onClick={handleHomeClick}
                  className={`block py-3 transition-colors ${
                    pathname === "/" && !hash
                      ? "font-semibold text-[#9E3024] border-b-2 border-[#C99A36]"
                      : "hover:text-[#9E3024]"
                  }`}
                >
                  Home
                </Link>
                <Link
                  to="/#collections"
                  onClick={(e) => handleSectionClick(e, "collections")}
                  className={`block py-3 transition-colors ${
                    pathname === "/" && hash === "#collections"
                      ? "font-semibold text-[#9E3024] border-b-2 border-[#C99A36]"
                      : "hover:text-[#9E3024]"
                  }`}
                >
                  Collections
                </Link>
                <Link
                  to="/#decorators"
                  onClick={(e) => handleSectionClick(e, "decorators")}
                  className={`block py-3 transition-colors ${
                    pathname === "/" && hash === "#decorators"
                      ? "font-semibold text-[#9E3024] border-b-2 border-[#C99A36]"
                      : "hover:text-[#9E3024]"
                  }`}
                >
                  Our Decorators
                </Link>
                <Link
                  to={session ? "/rfq" : "/login"}
                  state={session ? undefined : { from: "/rfq" }}
                  onClick={() => setMobileOpen(false)}
                  className={`block py-3 transition-colors ${
                    pathname === "/rfq" && hash !== "#contact"
                      ? "font-semibold text-[#9E3024] border-b-2 border-[#C99A36]"
                      : "hover:text-[#9E3024]"
                  }`}
                >
                  Customer Request
                </Link>
                <Link
                  to="/#about"
                  onClick={(e) => handleSectionClick(e, "about")}
                  className={`block py-3 transition-colors ${
                    pathname === "/" && hash === "#about"
                      ? "font-semibold text-[#9E3024] border-b-2 border-[#C99A36]"
                      : "hover:text-[#9E3024]"
                  }`}
                >
                  About Us
                </Link>
                <Link
                  to="/#contact"
                  onClick={(e) => handleSectionClick(e, "contact")}
                  className={`block py-3 transition-colors ${
                    hash === "#contact"
                      ? "font-semibold text-[#9E3024] border-b-2 border-[#C99A36]"
                      : "hover:text-[#9E3024]"
                  }`}
                >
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
                    className="flex w-full items-center gap-2 py-3 text-left text-sm font-semibold text-red-600 cursor-pointer"
                  >
                    <LogOut className="h-4 w-4" /> Logout
                  </button>
                )}
              </nav>
            </div>
          </>
        )}
      </div>
    </header>
  );
}
