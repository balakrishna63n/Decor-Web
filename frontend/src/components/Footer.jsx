import { Link, useLocation } from "react-router-dom";
import { Mail, MapPin, Phone } from "lucide-react";
import { BRAND } from "../config/brand.js";
import BrandLogo from "./BrandLogo.jsx";

const EXPLORE_LINKS = [
  { to: "/", label: "Home" },
  { to: "/#collections", label: "Collections" },
  { to: "/#about", label: "About Us" },
  { to: "/privacy-policy", label: "Privacy Policy" },
  { to: "/login", label: "Login" },
];

export default function Footer() {
  const { pathname, search, hash } = useLocation();
  const currentUrl = `${pathname}${search}${hash}`;
  if (
    pathname === "/login" ||
    pathname === "/login/decorator" ||
    pathname === "/login/admin" ||
    pathname.startsWith("/admin") ||
    pathname === "/decorator" ||
    pathname === "/profile"
  ) {
    return null;
  }

  return (
    <footer
      id="contact"
      className="relative overflow-hidden border-t-2 border-[#C99A36] bg-[#20211F] text-[#F4EFE5]"
    >
      <div className="relative mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 space-y-10">
        {/* Top Editorial Strip */}
        <div className="border-b border-white/15 pb-7">
          <div className="space-y-1">
            <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#C99A36]">
              Bespoke Event Styling
            </span>
            <h2 className="font-serif text-2xl sm:text-[32px] font-semibold tracking-tight text-[#F4EFE5]">
              Crafted for moments worth remembering.
            </h2>
          </div>
        </div>

        {/* 3-Column Architectural Grid */}
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-12">
          {/* Brand */}
          <div className="lg:col-span-5 space-y-3">
            <BrandLogo variant="dark" size="md" />
            <p className="text-xs sm:text-sm text-white/70 max-w-xs leading-relaxed">
              Curated event decor marketplace connecting clients with verified studios, transparent bids, and live setup tracking.
            </p>
          </div>

          {/* Explore */}
          <div className="lg:col-span-3 space-y-3">
            <h3 className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#C99A36]">
              Explore
            </h3>
            <nav className="flex flex-col gap-2">
              {EXPLORE_LINKS.map((link) => (
                <Link
                  key={link.to}
                  to={link.to}
                  state={link.to === "/login" ? { from: currentUrl } : undefined}
                  className="text-sm text-[#F4EFE5]/80 transition-colors hover:text-[#FFFFFF]"
                >
                  {link.label}
                </Link>
              ))}
            </nav>
          </div>

          {/* Contact */}
          <div className="lg:col-span-4 space-y-3">
            <h3 className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#C99A36]">
              Contact Us
            </h3>
            <ul className="space-y-2.5 text-sm text-[#F4EFE5]/80">
              <li className="flex items-center gap-2.5">
                <Phone className="h-4 w-4 text-[#C99A36] shrink-0" />
                <span>{BRAND.phone}</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Mail className="h-4 w-4 text-[#C99A36] shrink-0" />
                <span>{BRAND.email}</span>
              </li>
              <li className="flex items-start gap-2.5">
                <MapPin className="h-4 w-4 text-[#C99A36] shrink-0 mt-0.5" />
                <span>{BRAND.address}</span>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="flex flex-col items-center justify-between gap-3 border-t border-white/15 pt-6 sm:flex-row">
          <p className="text-xs text-white/60">
            © 2026 {BRAND.name}. All rights reserved.
          </p>
          <div className="flex items-center gap-5 text-xs text-white/70">
            <Link
              to="/privacy-policy"
              className="transition-colors hover:text-[#C99A36]"
            >
              Privacy Policy
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
