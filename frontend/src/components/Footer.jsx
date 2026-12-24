import { Link, useLocation } from "react-router-dom";
import { Mail, MapPin, Phone } from "lucide-react";
import { BRAND } from "../config/brand.js";

const EXPLORE_LINKS = [
  { to: "/", label: "Home" },
  { to: "/#collections", label: "Collections" },
  { to: "/#about", label: "About Us" },
  { to: "/privacy-policy", label: "Privacy Policy" },
  { to: "/login", label: "Login" },
];

export default function Footer() {
  const { pathname } = useLocation();
  if (
    pathname === "/login" ||
    pathname === "/login/decorator" ||
    pathname === "/login/admin" ||
    pathname.startsWith("/admin") ||
    pathname === "/decorator"
  ) {
    return null;
  }

  return (
    <footer
      id="contact"
      className="relative overflow-hidden border-t-2 border-[#D99A28] bg-[#24384A] text-white"
    >
      <div className="relative mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 space-y-10">
        {/* Top Editorial Strip */}
        <div className="border-b border-white/15 pb-7">
          <div className="space-y-1">
            <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#D99A28]">
              Bespoke Event Styling
            </span>
            <h2 className="font-serif text-2xl sm:text-3xl font-semibold tracking-tight text-[#FFF9F5]">
              Crafted for moments worth remembering.
            </h2>
          </div>
        </div>

        {/* 3-Column Architectural Grid */}
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-12">
          {/* Brand */}
          <div className="lg:col-span-5 space-y-3">
            <div className="flex items-center gap-2.5">
              <div className="h-8 w-8 rounded-xl bg-[#D99A28]" />
              <span className="font-serif text-2xl font-semibold tracking-tight text-[#FFF9F5]">
                DecorConnect
              </span>
            </div>
            <p className="text-xs sm:text-sm text-white/70 max-w-xs leading-relaxed">
              Curated event decor marketplace connecting clients with verified studios, transparent bids, and live setup tracking.
            </p>
          </div>

          {/* Explore */}
          <div className="lg:col-span-3 space-y-3">
            <h3 className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#D99A28]">
              Explore
            </h3>
            <nav className="flex flex-col gap-2">
              {EXPLORE_LINKS.map((link) => (
                <Link
                  key={link.to}
                  to={link.to}
                  className="text-sm text-white/80 transition-colors hover:text-[#FCE8E5]"
                >
                  {link.label}
                </Link>
              ))}
            </nav>
          </div>

          {/* Contact */}
          <div className="lg:col-span-4 space-y-3">
            <h3 className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#D99A28]">
              Contact Us
            </h3>
            <ul className="space-y-2.5 text-sm text-white/80">
              <li className="flex items-center gap-2.5">
                <Phone className="h-4 w-4 text-[#D99A28] shrink-0" />
                <span>{BRAND.phone}</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Mail className="h-4 w-4 text-[#D99A28] shrink-0" />
                <span>{BRAND.email}</span>
              </li>
              <li className="flex items-start gap-2.5">
                <MapPin className="h-4 w-4 text-[#D99A28] shrink-0 mt-0.5" />
                <span>{BRAND.address}</span>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="flex flex-col items-center justify-between gap-3 border-t border-white/15 pt-6 sm:flex-row">
          <p className="text-xs text-white/60">
            © 2026 DecorConnect. All rights reserved.
          </p>
          <div className="flex items-center gap-5 text-xs text-white/70">
            <Link
              to="/privacy-policy"
              className="transition-colors hover:text-[#D99A28]"
            >
              Privacy Policy
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
