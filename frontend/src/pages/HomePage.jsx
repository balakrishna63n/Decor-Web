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
import { useEventContext } from "../context/EventContext.jsx";

export default function HomePage() {
  const navigate = useNavigate();
  const {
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
    <div className="pb-16 overflow-x-hidden">
      {/* Full-Screen Single-Image Luxury Hero with Floating Search Bar */}
      <section className="relative flex min-h-[calc(100vh-4rem)] w-full flex-col items-center justify-start sm:justify-center overflow-hidden bg-[#1A2634]">
        <img
          src="/images/hero-ballroom.jpg"
          alt="Luxury grand ballroom event decoration with floral arch, ivory drapery, and warm chandeliers"
          className="absolute inset-0 h-full w-full object-cover object-center"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-b from-[#1A140D]/45 via-[#2A1D10]/35 to-[#1A140D]/65"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(32,22,12,0.58)_0%,rgba(32,22,12,0.22)_50%,transparent_80%)]"
        />

        {/* Floating Cream Pill Search Bar below Menu Bar */}
        <div className="relative w-full pt-4 px-2.5 sm:absolute sm:top-4 sm:inset-x-0 sm:pt-0 sm:px-6 lg:px-8 z-30">
          <div className="mx-auto w-full max-w-3xl">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setSelectedCategory(searchCat);
                navigate(`/occasions/${searchCat}`);
              }}
              className="mx-auto flex w-full flex-row items-center rounded-full border border-white/75 bg-[#FDF5E8]/95 backdrop-blur-md p-1 sm:p-1.5 shadow-xl"
            >
              <div className="flex min-w-0 flex-1 items-center gap-1 sm:gap-2.5 px-2 sm:px-3.5">
                <MapPin className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-[#435663] shrink-0" />
                <input
                  type="text"
                  value={searchText}
                  onChange={(e) => setSearchText(e.target.value)}
                  placeholder="Search location..."
                  className="h-8 sm:h-9 min-w-0 w-full bg-transparent text-[11px] sm:text-sm text-[#24384A] placeholder:text-[#6E7880] outline-none"
                />
              </div>

              <span className="h-5 sm:h-7 w-px bg-[#DFD3C0] shrink-0" aria-hidden="true" />

              <div className="flex min-w-0 flex-[0.85] sm:flex-1 items-center gap-1 sm:gap-2.5 px-2 sm:px-3.5">
                <Calendar className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-[#435663] shrink-0" />
                <input
                  type={dateFocused || searchDate ? "date" : "text"}
                  value={searchDate}
                  onFocus={() => setDateFocused(true)}
                  onBlur={() => setDateFocused(false)}
                  onChange={(e) => setSearchDate(e.target.value)}
                  placeholder="Select date..."
                  className="h-8 sm:h-9 min-w-0 w-full bg-transparent text-[11px] sm:text-sm text-[#24384A] placeholder:text-[#6E7880] outline-none cursor-pointer"
                />
              </div>

              <span className="h-5 sm:h-7 w-px bg-[#DFD3C0] shrink-0" aria-hidden="true" />

              <div className="relative flex shrink-0 items-center gap-1 sm:gap-2 px-1.5 sm:px-3.5">
                <CalendarCheck className="hidden sm:block h-4 w-4 text-[#435663] shrink-0" />
                <select
                  value={searchCat}
                  onChange={(e) => setSearchCat(e.target.value)}
                  className="h-8 sm:h-9 appearance-none bg-transparent pr-4 sm:pr-6 text-[11px] sm:text-sm font-medium text-[#24384A] outline-none cursor-pointer"
                >
                  <option value="all">All Events</option>
                  <option value="wedding">Wedding</option>
                  <option value="birthday">Birthday</option>
                  <option value="haldi">Engagement / Haldi</option>
                  <option value="corporate">Corporate</option>
                  <option value="reception">Reception</option>
                </select>
                <ChevronDown className="pointer-events-none h-3.5 w-3.5 sm:h-4 sm:w-4 text-[#435663] -ml-4 sm:-ml-5 shrink-0" />
              </div>

              <button
                type="submit"
                className="inline-flex h-8 sm:h-10 shrink-0 items-center justify-center gap-1 sm:gap-2 rounded-full bg-[#C88E26] px-3 sm:px-6 text-[11px] sm:text-sm font-semibold text-white shadow-md transition-all hover:bg-[#B87E1A] cursor-pointer"
              >
                <Search className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                <span>Search</span>
              </button>
            </form>

            {searchText.trim() && (
              <div className="mx-auto mt-2 max-w-3xl rounded-2xl border border-border bg-white/95 backdrop-blur-md p-3 shadow-xl text-left">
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
                        className="flex items-center justify-between rounded-xl border border-border bg-[#FFF9F5] p-2.5 text-left hover:border-[#D99A28] cursor-pointer"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <img
                            src={pkg.image}
                            alt={pkg.title}
                            className="h-10 w-12 rounded-lg object-cover shrink-0"
                          />
                          <div className="min-w-0">
                            <p className="truncate text-xs font-semibold text-[#24384A]">
                              {pkg.title}
                            </p>
                            <p className="text-[11px] text-muted-foreground capitalize">
                              {pkg.category} • {pkg.location}
                            </p>
                          </div>
                        </div>
                        <span className="text-xs font-bold text-[#D99A28] pl-2 shrink-0">
                          {formatINR(pkg.price)}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="relative z-10 mx-auto flex w-full max-w-4xl flex-col items-center px-4 sm:px-6 pt-8 pb-12 sm:pt-24 sm:pb-16 text-center space-y-5 animate-fade-up">
          <div className="space-y-1">
            <p className="font-serif text-3xl sm:text-5xl lg:text-[3.5rem] italic font-medium tracking-tight text-white drop-shadow-md">
              Transform Your
            </p>
            <h1 className="font-serif text-5xl sm:text-7xl lg:text-[5.25rem] italic font-semibold leading-[1.05] tracking-tight text-[#E8BC60] drop-shadow-md">
              Special Moments
            </h1>
          </div>

          <div className="flex w-full max-w-xs sm:max-w-md items-center justify-center gap-3 py-1">
            <span className="h-[1px] flex-1 bg-gradient-to-r from-transparent to-[#E8BC60]/90" />
            <svg
              aria-hidden="true"
              viewBox="0 0 36 20"
              className="h-5 w-9 shrink-0 text-[#E8BC60] drop-shadow-sm"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
            >
              <circle cx="13" cy="10" r="7" />
              <circle cx="23" cy="10" r="7" />
            </svg>
            <span className="h-[1px] flex-1 bg-gradient-to-l from-transparent to-[#E8BC60]/90" />
          </div>

          <p className="max-w-xl text-sm sm:text-base font-normal leading-relaxed text-white/95 drop-shadow-sm">
            Find the best decorators, beautiful packages
            <br className="hidden sm:inline" /> and effortless booking — all in one place.
          </p>

          <div className="pt-2">
            <button
              onClick={() => openCategory("all")}
              className="inline-flex items-center gap-2.5 rounded-full bg-[#D99A28] px-8 py-3.5 text-sm font-semibold text-white shadow-lg transition-all duration-300 hover:brightness-110 hover:-translate-y-0.5 active:scale-[0.98] cursor-pointer"
            >
              Explore Collection
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </section>

      <div id="collections" className="mx-auto mt-16 max-w-7xl px-4 sm:px-6 lg:px-8 space-y-16 scroll-mt-24">
        {error && (
          <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800">
            {error}
          </div>
        )}

        {/* Categories / Decoration By Occasions */}
        <section className="space-y-8">
          <div className="text-center">
            <h2 className="font-serif text-3xl sm:text-4xl font-semibold tracking-tight text-[#24384A]">
              Decoration By Occasions
            </h2>
          </div>

          {loading && categoriesList.length === 0 ? (
            <div className="rounded-2xl border border-border bg-surface p-10 text-center text-sm text-muted-foreground">
              Loading occasions...
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {categoriesList
                .filter((c) => c.active !== false)
                .map((cat) => (
                  <button
                    key={cat.id}
                    onClick={() => openCategory(cat.slug)}
                    className="group relative h-72 sm:h-80 overflow-hidden rounded-none border border-border bg-[#24384A] text-center shadow-sm transition-all hover:shadow-xl cursor-pointer"
                  >
                    <img
                      src={cat.image}
                      alt={cat.label}
                      className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#24384A]/85 via-[#24384A]/25 to-transparent" />
                    <div className="absolute inset-x-0 bottom-0 flex flex-col items-center gap-3 p-6">
                      <p className="font-serif text-xl sm:text-2xl font-semibold text-white drop-shadow-xs">
                        {cat.label}
                      </p>
                      <span className="inline-block bg-white px-5 py-2 text-[11px] font-bold uppercase tracking-wider text-[#D99A28] shadow-sm transition-all duration-300 group-hover:bg-[#D99A28] group-hover:text-white">
                        Explore Now
                      </span>
                    </div>
                  </button>
                ))}
            </div>
          )}
        </section>

        {/* Our Decorators */}
        <section id="decorators" className="space-y-6 scroll-mt-24">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <span className="text-xs font-semibold uppercase tracking-widest text-[#D99A28]">
                Curated Studios
              </span>
              <h2 className="font-serif text-3xl font-semibold tracking-tight text-[#24384A]">
                Our Decorators
              </h2>
            </div>
          </div>

          {approvedDecorators.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border bg-surface p-10 text-center text-sm text-muted-foreground">
              {loading ? "Loading verified studios..." : "No approved decorator studios listed yet."}
            </div>
          ) : (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {approvedDecorators.map((dec) => {
                const bannerImg =
                  dec.bannerImage || dec.featuredPortfolioImage || dec.previousPhotos?.[0] || "";
                const avatarImg = dec.profileImage || "";
                const decPackages = packages.filter((p) => p.decoratorId === dec.id);
                const minPrice = decPackages.length
                  ? Math.min(...decPackages.map((p) => Number(p.price) || 0))
                  : null;

                return (
                  <div
                    key={dec.id}
                    className="group relative flex flex-col overflow-hidden rounded-none border border-[#E8DFD5] bg-white shadow-xs transition-all duration-300 hover:-translate-y-1 hover:shadow-lg"
                  >
                    <div className="relative h-40 w-full overflow-hidden bg-[#1A2634]">
                      {bannerImg ? (
                        <img
                          src={bannerImg}
                          alt={`${dec.studioName} showcase`}
                          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#24384A] to-[#1A2634] font-serif text-3xl font-semibold text-white/25">
                          {dec.studioName?.charAt(0)?.toUpperCase() || "D"}
                        </div>
                      )}
                      <div
                        aria-hidden="true"
                        className="absolute inset-0 bg-gradient-to-t from-[#1A2634]/70 via-[#1A2634]/20 to-transparent"
                      />
                      <span className="absolute left-3.5 top-3.5 inline-flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-1 text-[10px] font-semibold text-[#24384A] shadow-xs backdrop-blur-xs">
                        <BadgeCheck className="h-3.5 w-3.5 text-emerald-600" />
                        Verified Studio
                      </span>
                      <span className="absolute right-3.5 top-3.5 flex h-8 w-8 items-center justify-center rounded-full bg-black/35 text-white backdrop-blur-xs">
                        <Heart className="h-3.5 w-3.5" />
                      </span>
                    </div>

                    <div className="relative px-5 pb-5 flex flex-1 flex-col justify-between">
                      <div>
                        <div className="-mt-9 mb-3 flex items-end justify-between gap-3">
                          <div className="h-18 w-18 overflow-hidden rounded-2xl border-4 border-white bg-[#FCE8E5] shadow-md shrink-0 flex items-center justify-center">
                            {avatarImg ? (
                              <img
                                src={avatarImg}
                                alt={dec.studioName}
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <span className="font-serif text-2xl font-bold text-[#24384A]">
                                {dec.studioName?.charAt(0)?.toUpperCase() || "D"}
                              </span>
                            )}
                          </div>

                          <div className="inline-flex items-center gap-1 rounded-full bg-[#FFF9F5] border border-[#E8DFD5] px-2.5 py-1 text-[11px] font-semibold text-[#24384A]">
                            <Star className="h-3 w-3 fill-[#D99A28] text-[#D99A28]" />
                            <span>4.9</span>
                            <span className="font-normal text-muted-foreground">(120)</span>
                          </div>
                        </div>

                        <div className="space-y-1">
                          <h3 className="font-serif text-xl font-semibold text-[#24384A] leading-tight">
                            {dec.studioName}
                          </h3>
                          <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                            <MapPin className="h-3.5 w-3.5 text-[#D99A28] shrink-0" />
                            <span className="truncate">
                              {dec.ownerName ? `${dec.ownerName} • ` : ""}
                              {dec.city}
                            </span>
                          </p>
                        </div>

                        <p className="mt-2.5 line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                          {dec.businessDetails ||
                            `Curated wedding, reception, and bespoke event styling in ${dec.city}.`}
                        </p>
                      </div>

                      <div className="mt-4 space-y-3">
                        <div className="flex items-center justify-between rounded-2xl border border-[#E8DFD5]/80 bg-[#FFF9F5] px-3.5 py-2">
                          <span className="text-[11px] text-muted-foreground">Packages from</span>
                          <span className="text-sm font-bold text-[#24384A]">
                            {minPrice !== null ? formatINR(minPrice) : "Custom quote"}
                          </span>
                        </div>

                        <Link
                          to={`/decorators/${dec.id}`}
                          className="group/btn flex w-full items-center justify-center gap-2 rounded-none bg-[#D99A28] py-2.5 text-xs font-semibold text-white shadow-xs transition-all duration-300 hover:bg-[#C88E26] hover:-translate-y-0.5 hover:shadow-md active:scale-[0.98]"
                        >
                          View Profile
                          <ArrowRight className="h-3.5 w-3.5 transition-transform duration-300 group-hover/btn:translate-x-1" />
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
          <div className="grid gap-10 lg:grid-cols-12 lg:items-center">
            <div className="lg:col-span-6 space-y-5">
              <div className="flex items-center gap-2.5">
                <span className="h-[1px] w-8 bg-[#D99A28]" />
                <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#D99A28]">
                  About Us
                </span>
              </div>

              <h2 className="font-serif text-3xl sm:text-4xl lg:text-[2.65rem] font-semibold leading-tight text-[#24384A]">
                Crafting unforgettable spaces with verified artistry.
              </h2>

              <p className="text-sm sm:text-[15px] leading-relaxed text-[#435663]">
                DecorConnect is a curated event styling marketplace built to take the guesswork out of celebration planning. Whether you are hosting an intimate haldi, a grand wedding reception, or a corporate gala, we connect you directly with KYC-verified decoration studios known for craftsmanship and punctuality.
              </p>

              <p className="text-sm sm:text-[15px] leading-relaxed text-muted-foreground">
                Every booking follows transparent milestone pricing—40% advance to reserve your date and 60% settled only after your on-site sign-off—backed by live GPS check-ins and before-and-after setup verification photos.
              </p>

              <div className="flex flex-wrap items-center gap-x-10 gap-y-4 pt-4 border-t border-[#E8DFD5]">
                <div>
                  <p className="font-serif text-3xl font-bold text-[#24384A]">120+</p>
                  <p className="text-xs text-muted-foreground mt-0.5">Verified Studios</p>
                </div>
                <div>
                  <p className="font-serif text-3xl font-bold text-[#D99A28]">1,400+</p>
                  <p className="text-xs text-muted-foreground mt-0.5">Events Styled</p>
                </div>
                <div>
                  <p className="font-serif text-3xl font-bold text-[#24384A]">4.9 ★</p>
                  <p className="text-xs text-muted-foreground mt-0.5">Client Rating</p>
                </div>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="grid grid-cols-2 gap-4">
                <img
                  src="/images/wedding-1.jpg"
                  alt="Luxury wedding stage floral decor"
                  className="h-72 sm:h-80 w-full object-cover shadow-md transition-transform duration-700 hover:scale-[1.02]"
                />
                <img
                  src="/images/hero-floral.jpg"
                  alt="Bespoke floral arch and candlelit styling"
                  className="mt-8 h-72 sm:h-80 w-full object-cover shadow-md transition-transform duration-700 hover:scale-[1.02]"
                />
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
