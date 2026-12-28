import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  BadgeCheck,
  Calendar,
  CalendarCheck,
  ChevronDown,
  Heart,
  MapPin,
  Search,
  Star,
} from "lucide-react";
import { formatINR } from "../lib/format.js";
import { resolveMediaUrl } from "../lib/api.js";
import { useEventContext } from "../context/EventContext.jsx";

export default function HomePage() {
  const navigate = useNavigate();
  const {
    session,
    setSelectedCategory,
    decoratorsList,
    packages,
    categoriesList,
    loading,
    error,
  } = useEventContext();

  const [searchText, setSearchText] = useState("");
  const [searchDate, setSearchDate] = useState("");
  const [dateFocused, setDateFocused] = useState(false);
  const [failedImages, setFailedImages] = useState({});

  const markImageFailed = (key) => {
    setFailedImages((prev) => (prev[key] ? prev : { ...prev, [key]: true }));
  };
  const [searchCat, setSearchCat] = useState("all");

  const matchedPackages = searchText.trim()
    ? packages.filter((p) => {
      const q = searchText.trim().toLowerCase();
      const catMatch = searchCat === "all" || p.category === searchCat;
      return (
        catMatch &&
        ((p.title ?? "").toLowerCase().includes(q) ||
          (p.category ?? "").toLowerCase().includes(q) ||
          (p.location ?? "").toLowerCase().includes(q) ||
          (p.decoratorName ?? "").toLowerCase().includes(q))
      );
    })
    : [];

  const approvedDecorators = decoratorsList.filter((d) => d.status === "Approved");

  const openCategory = (id) => {
    setSelectedCategory(id);
    navigate(`/occasions/${id}`);
  };

  return (
    <div className="bg-[#F4EFE5] pb-16 overflow-x-hidden">
      {/* Full-Screen Width & Height Hero starting immediately below the menu bar */}
      <section className="relative border-b border-[#DDD5C8] bg-[#F4EFE5] overflow-hidden min-h-[540px] md:min-h-[calc(100vh-6rem)] flex flex-col">
        {/* Mobile portrait hero background */}
        <img
          src="/images/hero-mobile-v1.jpg"
          alt="Warm ivory event decor backdrop with red and ivory roses, glowing arch, and gold pendant lights"
          className="absolute inset-0 h-full w-full object-cover object-center md:hidden"
        />
        {/* Desktop / laptop full-screen edge-to-edge background */}
        <img
          src="/images/hero-wedding-stage-v3.jpg"
          alt="Warm ivory event decor backdrop with red and ivory roses, glowing arch, and gold pendant lights"
          className="hidden md:block absolute inset-0 h-full w-full object-cover object-center"
        />

        {/* Search Bar floating cleanly inside the hero background (single line on all screens) */}
        <div className="relative z-30 mx-auto w-full max-w-4xl px-3 pt-4 sm:pt-5 sm:px-6 lg:px-8">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setSelectedCategory(searchCat);
              navigate(`/occasions/${searchCat}`);
            }}
            className="mx-auto flex w-full flex-nowrap items-center rounded-full border border-[#DDD5C8] bg-white p-1 sm:p-1.5 shadow-md"
          >
            {/* Location */}
            <div className="flex min-w-0 flex-[1.2] items-center gap-1 sm:gap-2 pl-2.5 pr-1 sm:px-4">
              <MapPin className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-[#9E3024] shrink-0" />
              <input
                type="text"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder="Location..."
                aria-label="Search location"
                className="h-8 sm:h-9 min-w-0 w-full bg-transparent text-[11px] sm:text-sm text-[#20211F] placeholder:text-[#20211F]/55 outline-none"
              />
            </div>

            <span className="h-5 sm:h-7 w-px bg-[#DDD5C8] shrink-0" aria-hidden="true" />

            {/* Date */}
            <div className="flex min-w-0 flex-1 items-center gap-1 sm:gap-2 px-1.5 sm:px-4">
              <Calendar className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-[#9E3024] shrink-0" />
              <input
                type={dateFocused || searchDate ? "date" : "text"}
                value={searchDate}
                onFocus={() => setDateFocused(true)}
                onBlur={() => setDateFocused(false)}
                onChange={(e) => setSearchDate(e.target.value)}
                placeholder="Date..."
                aria-label="Select date"
                className="h-8 sm:h-9 min-w-0 w-full bg-transparent text-[11px] sm:text-sm text-[#20211F] placeholder:text-[#20211F]/55 outline-none cursor-pointer"
              />
            </div>

            <span className="h-5 sm:h-7 w-px bg-[#DDD5C8] shrink-0" aria-hidden="true" />

            {/* Event Type */}
            <div className="relative flex shrink-0 items-center px-1.5 sm:px-4">
              <CalendarCheck className="hidden sm:block h-4 w-4 text-[#9E3024] mr-2 shrink-0" />
              <select
                value={searchCat}
                onChange={(e) => setSearchCat(e.target.value)}
                aria-label="Event category"
                className="h-8 sm:h-9 max-w-[78px] sm:max-w-none truncate appearance-none bg-transparent pr-4 sm:pr-6 text-[11px] sm:text-sm font-medium text-[#20211F] outline-none cursor-pointer"
              >
                <option value="all">All Events</option>
                {categoriesList
                  .filter((c) => c.active !== false)
                  .map((cat) => (
                    <option key={cat.id} value={cat.slug}>
                      {cat.label}
                    </option>
                  ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-1 sm:right-3 h-3 w-3 sm:h-4 sm:w-4 text-[#20211F]/65 shrink-0" />
            </div>

            {/* Search Button (terracotta icon only, no background circle) */}
            <button
              type="submit"
              aria-label="Search"
              className="inline-flex h-8 w-8 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-full bg-transparent text-[#9E3024] transition-colors hover:bg-[#F4EFE5] hover:text-[#80251C] cursor-pointer"
            >
              <Search className="h-4 w-4 sm:h-[18px] sm:w-[18px]" />
            </button>
          </form>

          {searchText.trim() && (
            <div className="mx-auto mt-2 max-w-4xl rounded-xl border border-[#DDD5C8] bg-white p-3 shadow-md text-left">
              {matchedPackages.length === 0 ? (
                <p className="px-2 py-1 text-xs text-muted-foreground">
                  No matching packages for &ldquo;{searchText}&rdquo;.
                </p>
              ) : (
                <div className="grid gap-2 sm:grid-cols-2">
                  {matchedPackages.slice(0, 4).map((pkg) => (
                    <button
                      key={pkg.id}
                      type="button"
                      onClick={() => openCategory(pkg.category)}
                      className="flex items-center justify-between rounded-xl border border-[#DDD5C8] bg-[#F4EFE5]/70 p-2.5 text-left transition-colors hover:border-[#9E3024] cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <img
                          src={pkg.image}
                          alt={pkg.title}
                          className="h-10 w-12 rounded-lg object-cover shrink-0"
                        />
                        <div className="min-w-0">
                          <p className="truncate text-xs font-semibold text-[#20211F]">
                            {pkg.title}
                          </p>
                          <p className="text-[11px] text-muted-foreground capitalize">
                            {pkg.category} • {pkg.location}
                          </p>
                        </div>
                      </div>
                      <span className="text-xs font-bold text-[#9E3024] pl-2 shrink-0">
                        {formatINR(pkg.price)}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="relative z-10 mx-auto my-auto flex w-full max-w-4xl flex-col items-center justify-center px-5 pt-4 pb-12 sm:px-8 sm:py-10">
          <div className="w-full max-w-[275px] sm:max-w-xl space-y-3.5 sm:space-y-5 text-center animate-fade-up">
            <h1 className="font-serif text-[32px] sm:text-[46px] lg:text-[52px] font-semibold leading-[1.1] tracking-tight">
              <span className="block text-[#20211F]">Transform Your</span>
              <span className="block text-[#9E3024]">Special Moments</span>
            </h1>

            <div className="mx-auto flex w-full max-w-[200px] sm:max-w-[260px] items-center justify-center gap-3">
              <span className="h-[1px] flex-1 bg-[#C99A36]/75" />
              <svg
                aria-hidden="true"
                viewBox="0 0 36 20"
                className="h-4 w-7 shrink-0 text-[#C99A36]"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
              >
                <circle cx="13" cy="10" r="7" />
                <circle cx="23" cy="10" r="7" />
              </svg>
              <span className="h-[1px] flex-1 bg-[#C99A36]/75" />
            </div>

            <p className="mx-auto max-w-[245px] sm:max-w-md text-[13.5px] sm:text-base font-normal leading-relaxed text-[#20211F]">
              Find the best decorators, beautiful packages
              <br className="hidden sm:inline" /> and effortless booking — all in one place.
            </p>

            <div className="pt-1">
              <button
                onClick={() => openCategory("all")}
                className="inline-flex items-center gap-2 rounded-full bg-[#9E3024] px-6 py-2.5 sm:px-7 sm:py-3 text-[14px] sm:text-[15px] font-semibold text-white shadow-sm transition-colors hover:bg-[#80251C] active:scale-[0.98] cursor-pointer"
              >
                Explore Collection
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Bottom Scroll Indicator */}
        <a
          href="#collections"
          className="relative z-10 mx-auto mb-3 sm:mb-4 inline-flex flex-col items-center gap-0.5 text-[11px] font-medium uppercase tracking-[0.18em] text-[#20211F]/70 transition-colors hover:text-[#9E3024]"
        >
          <span>Scroll</span>
          <ChevronDown className="h-4 w-4 animate-bounce text-[#9E3024]" />
        </a>
      </section>

      <div id="collections" className="mx-auto mt-10 max-w-[1440px] px-4 sm:px-6 lg:px-10 space-y-14 scroll-mt-24">
        {error && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800">
            {error}
          </div>
        )}

        {/* Collections — Exactly 3 cards per row on desktop */}
        <section className="space-y-6 sm:space-y-8">
          <div className="text-left">
            <span className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-[#C99A36]">
              <span className="h-px w-6 bg-[#C99A36]" aria-hidden="true" />
              Curated Occasions
            </span>
            <h2 className="mt-1 font-serif text-[26px] sm:text-[32px] font-semibold tracking-tight text-[#20211F]">
              Collections
            </h2>
          </div>

          {loading && categoriesList.length === 0 ? (
            <div className="rounded-xl border border-[#DDD5C8] bg-white p-10 text-center text-sm text-muted-foreground">
              Loading occasions...
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-3 lg:gap-14 xl:gap-16">
              {categoriesList
                .filter((c) => c.active !== false)
                .map((cat, idx) => {
                  const fallbackBySlug = {
                    wedding: "/images/wedding-1.jpg",
                    birthday: "/images/hero-balloons.jpg",
                    haldi: "/images/wedding-3.jpg",
                    corporate: "/images/hero-ballroom.jpg",
                    reception: "/images/wedding-2.jpg",
                  };
                  const catFallback = fallbackBySlug[cat.slug] || "/images/wedding-4.jpg";
                  const catImg = failedImages[`cat-${cat.id}`]
                    ? catFallback
                    : resolveMediaUrl(cat.image) || catFallback;

                  return (
                    <button
                      key={cat.id}
                      onClick={() => openCategory(cat.slug)}
                      style={{ animationDelay: `${idx * 70}ms` }}
                      className="animate-fade-up group relative aspect-[4/3] w-full overflow-hidden rounded-2xl border border-[#DDD5C8] bg-white text-center shadow-sm transition-all duration-500 ease-out hover:-translate-y-1.5 hover:border-[#C99A36]/75 hover:shadow-[0_18px_38px_-14px_rgba(32,33,31,0.3)] cursor-pointer"
                    >
                      <img
                        src={catImg}
                        alt={cat.label}
                        referrerPolicy="no-referrer"
                        onError={() => markImageFailed(`cat-${cat.id}`)}
                        className="h-full w-full object-cover object-center transition-transform duration-700 ease-out group-hover:scale-110"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#20211F]/85 via-[#20211F]/20 to-transparent transition-opacity duration-500 group-hover:from-[#20211F]/90" />
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-2.5 rounded-xl border border-white/20 opacity-0 transition-opacity duration-500 group-hover:opacity-100"
                      />
                      <div className="absolute inset-x-0 bottom-0 flex flex-col items-center gap-2.5 p-5 transition-transform duration-500 ease-out group-hover:-translate-y-1">
                        <p className="font-serif text-xl sm:text-2xl font-semibold text-white drop-shadow-xs">
                          {cat.label}
                        </p>
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-white/95 px-5 py-1.5 text-[12px] font-semibold uppercase tracking-wider text-[#9E3024] shadow-sm transition-all duration-300 group-hover:bg-[#9E3024] group-hover:text-white">
                          <span>Explore Now</span>
                          <ArrowRight className="h-3.5 w-3.5 transition-transform duration-300 group-hover:translate-x-1" />
                        </span>
                      </div>
                    </button>
                  );
                })}
            </div>
          )}
        </section>

        {/* Our Decorators — Clean cards with consistent image sizes */}
        <section id="decorators" className="space-y-6 sm:space-y-8 scroll-mt-24">
          <div className="flex flex-wrap items-end justify-between gap-3 text-left">
            <div>
              <span className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-[#C99A36]">
                <span className="h-px w-6 bg-[#C99A36]" aria-hidden="true" />
                Curated Studios
              </span>
              <h2 className="mt-1 font-serif text-[26px] sm:text-[32px] font-semibold tracking-tight text-[#20211F]">
                Our Decorators
              </h2>
            </div>
          </div>

          {approvedDecorators.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#DDD5C8] bg-white p-10 text-center text-sm text-muted-foreground">
              {loading ? "Loading verified studios..." : "No approved decorator studios listed yet."}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {approvedDecorators.map((dec) => {
                const rawBanner =
                  dec.bannerImage || dec.featuredPortfolioImage || dec.previousPhotos?.[0] || "";
                const bannerImg = failedImages[`banner-${dec.id}`]
                  ? ""
                  : resolveMediaUrl(rawBanner);
                const avatarImg = failedImages[`avatar-${dec.id}`]
                  ? ""
                  : resolveMediaUrl(dec.profileImage || "");
                const cityLabel = dec.city || dec.baseLocation || "";
                const decPackages = packages.filter((p) => p.decoratorId === dec.id);
                const minPrice = decPackages.length
                  ? Math.min(...decPackages.map((p) => Number(p.price) || 0))
                  : null;

                return (
                  <div
                    key={dec.id}
                    className="group flex flex-col overflow-hidden rounded-2xl border border-[#DDD5C8] bg-white shadow-xs transition-all duration-300 hover:-translate-y-1 hover:border-[#C99A36]/75 hover:shadow-[0_14px_30px_-12px_rgba(32,33,31,0.2)]"
                  >
                    <div className="relative h-36 w-full overflow-hidden bg-[#20211F] shrink-0">
                      {bannerImg ? (
                        <img
                          src={bannerImg}
                          alt={`${dec.studioName} showcase`}
                          onError={() => markImageFailed(`banner-${dec.id}`)}
                          className="h-full w-full object-cover object-center transition-transform duration-700 ease-out group-hover:scale-105"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#2B2C29] to-[#20211F] font-serif text-2xl font-semibold text-[#F4EFE5]/30">
                          {dec.studioName?.charAt(0)?.toUpperCase() || "D"}
                        </div>
                      )}
                      <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-0.5 text-[10px] font-semibold text-[#20211F] shadow-xs backdrop-blur-xs">
                        <BadgeCheck className="h-3 w-3 text-emerald-600" />
                        Verified
                      </span>
                      <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-white/95 px-2 py-0.5 text-[10px] font-semibold text-[#20211F] shadow-xs backdrop-blur-xs">
                        <Star className="h-2.5 w-2.5 fill-[#C99A36] text-[#C99A36]" />
                        4.9
                      </span>
                    </div>

                    <div className="flex flex-1 flex-col justify-between p-4 gap-3.5">
                      <div className="space-y-2.5">
                        <div className="flex items-center gap-2.5">
                          <div className="h-10 w-10 overflow-hidden rounded-full border border-[#DDD5C8] bg-[#F4EFE5] shrink-0 flex items-center justify-center">
                            {avatarImg ? (
                              <img
                                src={avatarImg}
                                alt={dec.studioName}
                                onError={() => markImageFailed(`avatar-${dec.id}`)}
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <span className="font-serif text-sm font-bold text-[#9E3024]">
                                {dec.studioName?.charAt(0)?.toUpperCase() || "D"}
                              </span>
                            )}
                          </div>
                          <div className="min-w-0">
                            <h3 className="truncate text-[15px] font-semibold text-[#20211F] leading-snug">
                              {dec.studioName}
                            </h3>
                            <p className="flex items-center gap-1 text-[11px] text-muted-foreground">
                              <MapPin className="h-3 w-3 text-[#9E3024] shrink-0" />
                              <span className="truncate">
                                {[dec.ownerName, cityLabel].filter(Boolean).join(" • ") || "Verified Studio"}
                              </span>
                            </p>
                          </div>
                        </div>

                        <p className="line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                          {dec.businessDetails ||
                            `Curated wedding, reception, and bespoke event styling${cityLabel ? ` in ${cityLabel}` : ""}.`}
                        </p>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-3 border-t border-[#DDD5C8]/70">
                        <div className="min-w-0">
                          <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
                            Starting at
                          </p>
                          <p className="text-sm font-bold text-[#20211F] truncate">
                            {minPrice !== null ? formatINR(minPrice) : "Custom"}
                          </p>
                        </div>

                        <Link
                          to={`/decorators/${dec.id}`}
                          className="group/btn inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-[#9E3024]/35 bg-white px-3.5 py-2 text-xs font-semibold text-[#9E3024] shadow-2xs transition-all duration-300 hover:border-[#9E3024] hover:bg-[#9E3024] hover:text-white"
                        >
                          View
                          <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover/btn:translate-x-0.5" />
                        </Link>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Our Packages — 3 cards per row on desktop */}
        <section id="packages" className="space-y-6 sm:space-y-8 scroll-mt-24">
          <div className="flex flex-wrap items-end justify-between gap-3 text-left">
            <div>
              <span className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-[#C99A36]">
                <span className="h-px w-6 bg-[#C99A36]" aria-hidden="true" />
                Featured Styling
              </span>
              <h2 className="mt-1 font-serif text-[26px] sm:text-[32px] font-semibold tracking-tight text-[#20211F]">
                Our Packages
              </h2>
            </div>
            <button
              type="button"
              onClick={() => openCategory("all")}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#9E3024] transition-colors hover:text-[#80251C] cursor-pointer"
            >
              View All Packages
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>

          {packages.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#DDD5C8] bg-white p-10 text-center text-sm text-muted-foreground">
              {loading ? "Loading packages..." : "No decoration packages available yet."}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {packages.map((pkg) => {
                const rawPkgImg = pkg.image || pkg.photos?.[0] || "/images/wedding-1.jpg";
                const pkgImg = failedImages[`pkg-${pkg.id}`]
                  ? "/images/wedding-1.jpg"
                  : resolveMediaUrl(rawPkgImg);

                return (
                  <div
                    key={pkg.id}
                    className="group flex flex-col overflow-hidden rounded-2xl border border-[#DDD5C8] bg-white shadow-xs transition-all duration-300 hover:-translate-y-1 hover:border-[#C99A36]/75 hover:shadow-[0_14px_30px_-12px_rgba(32,33,31,0.2)]"
                  >
                    <div className="relative h-40 w-full overflow-hidden bg-[#F4EFE5] shrink-0">
                      <img
                        src={pkgImg}
                        alt={pkg.title}
                        onError={() => markImageFailed(`pkg-${pkg.id}`)}
                        className="h-full w-full object-cover object-center transition-transform duration-700 ease-out group-hover:scale-105"
                      />
                      {pkg.category && (
                        <span className="absolute left-3 top-3 rounded-full bg-white/95 px-2.5 py-0.5 text-[10px] font-semibold capitalize text-[#20211F] shadow-xs backdrop-blur-xs">
                          {pkg.category}
                        </span>
                      )}
                      <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-white/95 px-2 py-0.5 text-[10px] font-semibold text-[#20211F] shadow-xs backdrop-blur-xs">
                        <Star className="h-2.5 w-2.5 fill-[#C99A36] text-[#C99A36]" />
                        {pkg.rating || "4.9"}
                      </span>
                    </div>

                    <div className="flex flex-1 flex-col justify-between p-4 gap-3.5">
                      <div className="space-y-1">
                        <h3 className="text-[15px] font-semibold text-[#20211F] leading-snug line-clamp-1">
                          {pkg.title}
                        </h3>
                        {(pkg.decoratorName || pkg.location) && (
                          <p className="flex items-center gap-1 text-[11px] text-muted-foreground">
                            <MapPin className="h-3 w-3 text-[#9E3024] shrink-0" />
                            <span className="truncate">
                              {[pkg.decoratorName, pkg.location].filter(Boolean).join(" • ")}
                            </span>
                          </p>
                        )}
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-3 border-t border-[#DDD5C8]/70">
                        <div className="min-w-0">
                          <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
                            Onwards
                          </p>
                          <p className="text-sm font-bold text-[#9E3024] truncate">
                            {formatINR(pkg.price)}
                          </p>
                        </div>

                        <Link
                          to={session ? `/book/${pkg.id}` : "/login"}
                          state={session ? undefined : { from: `/book/${pkg.id}` }}
                          className="group/btn inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-[#9E3024]/35 bg-white px-3.5 py-2 text-xs font-semibold text-[#9E3024] shadow-2xs transition-all duration-300 hover:border-[#9E3024] hover:bg-[#9E3024] hover:text-white"
                        >
                          Book Now
                          <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover/btn:translate-x-0.5" />
                        </Link>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* About Us */}
        <section id="about" className="scroll-mt-24 py-4">
          <div className="grid gap-8 sm:gap-10 lg:grid-cols-12 lg:items-center">
            <div className="lg:col-span-6 space-y-4 sm:space-y-5 text-left">
              <div className="flex items-center gap-2.5">
                <span className="h-[1px] w-8 bg-[#C99A36]" />
                <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#C99A36]">
                  About Us
                </span>
              </div>

              <h2 className="font-serif text-[26px] sm:text-[32px] font-semibold leading-tight text-[#20211F]">
                Crafting unforgettable spaces with verified artistry.
              </h2>

              <p className="text-sm sm:text-base leading-relaxed text-[#20211F]/80 text-justify">
                FindTheKnot is a curated event styling marketplace built to take the guesswork out of celebration planning. Whether you are hosting an intimate haldi, a grand wedding reception, or a corporate gala, we connect you directly with KYC-verified decoration studios known for craftsmanship and punctuality.
              </p>

              <p className="text-sm sm:text-base leading-relaxed text-muted-foreground text-justify">
                Every booking follows transparent milestone pricing—40% advance to reserve your date and 60% settled only after your on-site sign-off—backed by live GPS check-ins and before-and-after setup verification photos.
              </p>

              <div className="grid grid-cols-3 gap-3 sm:flex sm:flex-wrap sm:items-center sm:gap-x-10 sm:gap-y-4 pt-4 border-t border-[#DDD5C8]">
                <div>
                  <p className="font-serif text-2xl sm:text-3xl font-bold text-[#20211F]">120+</p>
                  <p className="text-[11px] sm:text-xs text-muted-foreground mt-0.5">Verified Studios</p>
                </div>
                <div>
                  <p className="font-serif text-2xl sm:text-3xl font-bold text-[#9E3024]">1,400+</p>
                  <p className="text-[11px] sm:text-xs text-muted-foreground mt-0.5">Events Styled</p>
                </div>
                <div>
                  <p className="font-serif text-2xl sm:text-3xl font-bold text-[#20211F]">4.9 ★</p>
                  <p className="text-[11px] sm:text-xs text-muted-foreground mt-0.5">Client Rating</p>
                </div>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="grid grid-cols-2 gap-3 sm:gap-4">
                <img
                  src="/images/wedding-1.jpg"
                  alt="Luxury wedding stage floral decor"
                  className="h-52 sm:h-72 lg:h-80 w-full rounded-none object-cover shadow-md transition-transform duration-700 hover:scale-[1.02]"
                />
                <img
                  src="/images/hero-floral.jpg"
                  alt="Bespoke floral arch and candlelit styling"
                  className="mt-6 sm:mt-8 h-52 sm:h-72 lg:h-80 w-full rounded-none object-cover shadow-md transition-transform duration-700 hover:scale-[1.02]"
                />
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
