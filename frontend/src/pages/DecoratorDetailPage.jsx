import { useEffect, useLayoutEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  Briefcase,
  Gift,
  Heart,
  Image as ImageIcon,
  Info,
  MapPin,
  Package,
  Sparkles,
  Star,
  X,
} from "lucide-react";
import { api, resolveMediaUrl } from "../lib/api.js";
import { formatINR } from "../lib/format.js";
import { useEventContext } from "../context/EventContext.jsx";

function shortCategoryLabel(tag = "") {
  return String(tag).replace(/\s+decoration$/i, "").trim() || tag;
}

function getCategoryIcon(tag = "") {
  const lower = tag.toLowerCase();
  if (lower.includes("wedding")) return Heart;
  if (lower.includes("birthday")) return Gift;
  if (lower.includes("haldi")) return Sparkles;
  if (lower.includes("corporate")) return Briefcase;
  return ImageIcon;
}

export default function DecoratorDetailPage() {
  const { id } = useParams();
  const { session } = useEventContext();
  const [decorator, setDecorator] = useState(null);
  const [packages, setPackages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [activeTab, setActiveTab] = useState("about");
  const [selectedPortfolioCat, setSelectedPortfolioCat] = useState("All");
  const [lightboxUrl, setLightboxUrl] = useState("");

  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, [id]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    api
      .get(`/decorators/${encodeURIComponent(id)}`)
      .then((res) => {
        if (!active) return;
        const dec = res.decorator;
        if (dec) {
          const nextCatPhotos = {};
          if (dec.categoryPhotos && typeof dec.categoryPhotos === "object") {
            for (const [tag, urls] of Object.entries(dec.categoryPhotos)) {
              if (Array.isArray(urls)) {
                nextCatPhotos[tag] = urls.map(resolveMediaUrl).filter(Boolean);
              }
            }
          }
          setDecorator({
            ...dec,
            profileImage: resolveMediaUrl(dec.profileImage),
            bannerImage: resolveMediaUrl(dec.bannerImage),
            featuredPortfolioImage: resolveMediaUrl(dec.featuredPortfolioImage),
            previousPhotos: Array.isArray(dec.previousPhotos)
              ? dec.previousPhotos.map(resolveMediaUrl).filter(Boolean)
              : [],
            categoryPhotos: nextCatPhotos,
          });
        } else {
          setDecorator(null);
        }
        setPackages(
          Array.isArray(res.packages)
            ? res.packages.map((p) => ({
                ...p,
                image: resolveMediaUrl(p.image),
                photos: Array.isArray(p.photos) ? p.photos.map(resolveMediaUrl).filter(Boolean) : [],
              }))
            : []
        );
      })
      .catch((err) => {
        if (active) setError(err.message || "Failed to load decorator profile.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  const categoryEntries = useMemo(() => {
    if (!decorator) return [];
    const map =
      decorator.categoryPhotos && typeof decorator.categoryPhotos === "object"
        ? decorator.categoryPhotos
        : {};
    const entries = Object.entries(map)
      .filter(([, urls]) => Array.isArray(urls) && urls.length > 0)
      .map(([tag, urls]) => ({
        tag,
        shortName: shortCategoryLabel(tag),
        urls: urls.filter(Boolean),
      }));

    if (entries.length === 0 && Array.isArray(decorator.previousPhotos) && decorator.previousPhotos.length > 0) {
      const fallbackTag = decorator.portfolioTags?.[0] || "Portfolio";
      entries.push({
        tag: fallbackTag,
        shortName: shortCategoryLabel(fallbackTag),
        urls: decorator.previousPhotos.filter(Boolean),
      });
    }
    return entries;
  }, [decorator]);

  const allPhotos = useMemo(() => {
    if (!decorator) return [];
    const fromCats = categoryEntries.flatMap((e) => e.urls);
    const fromPrev = Array.isArray(decorator.previousPhotos) ? decorator.previousPhotos : [];
    return Array.from(new Set([...fromCats, ...fromPrev].filter(Boolean)));
  }, [categoryEntries, decorator]);

  const headerTags = useMemo(() => {
    if (!decorator) return [];
    if (Array.isArray(decorator.portfolioTags) && decorator.portfolioTags.length > 0) {
      return decorator.portfolioTags.map(shortCategoryLabel);
    }
    return categoryEntries.map((e) => e.shortName);
  }, [categoryEntries, decorator]);

  if (loading) {
    return (
      <div className="min-h-[calc(100vh-4rem)] bg-[#F4EFE5] px-4 py-12 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-[1280px] space-y-6 animate-pulse">
          <div className="h-8 w-36 rounded-full bg-white/80 border border-[#DDD5C8]" />
          <div className="overflow-hidden rounded-3xl border border-[#DDD5C8] bg-white">
            <div className="h-52 sm:h-72 lg:h-80 w-full bg-[#DDD5C8]/45" />
            <div className="p-6 sm:p-8 flex items-center gap-5">
              <div className="-mt-16 h-24 w-24 sm:h-28 sm:w-28 rounded-2xl border-4 border-white bg-[#DDD5C8]/60 shrink-0" />
              <div className="space-y-2.5 flex-1">
                <div className="h-7 w-56 rounded-lg bg-[#DDD5C8]/50" />
                <div className="h-4 w-36 rounded-lg bg-[#DDD5C8]/35" />
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (error || !decorator) {
    return (
      <div className="min-h-[calc(100vh-4rem)] bg-[#F4EFE5] px-4 py-20">
        <div className="mx-auto max-w-lg rounded-2xl border border-[#DDD5C8] bg-white p-10 text-center shadow-xs space-y-4">
          <p className="font-serif text-xl font-semibold text-[#20211F]">
            Studio Unavailable
          </p>
          <p className="text-sm text-[#9E3024]">{error || "Decorator studio not found."}</p>
          <Link
            to="/#decorators"
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#9E3024] px-5 py-2.5 text-xs font-semibold text-white shadow-2xs transition-colors hover:bg-[#80251C]"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Decorators
          </Link>
        </div>
      </div>
    );
  }

  const bannerImg =
    decorator.bannerImage ||
    decorator.featuredPortfolioImage ||
    allPhotos[0] ||
    decorator.profileImage ||
    "";
  const avatarImg = decorator.profileImage || "";

  const activeCategoryEntry = categoryEntries.find(
    (e) => e.tag === selectedPortfolioCat || e.shortName === selectedPortfolioCat
  );

  const renderPortfolioSection = () => (
    <section className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <p className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#C99A36]">
            <span className="h-px w-6 bg-[#C99A36]" />
            Featured Work
          </p>
          <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#20211F]">
            Our Portfolio
          </h2>
        </div>

        {categoryEntries.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => setSelectedPortfolioCat("All")}
              className={`rounded-full px-3 sm:px-4 py-1.5 text-[11.5px] sm:text-xs font-semibold transition-all duration-200 cursor-pointer ${
                selectedPortfolioCat === "All"
                  ? "bg-[#9E3024] text-white shadow-xs"
                  : "border border-[#DDD5C8] bg-white text-[#20211F] hover:border-[#9E3024] hover:text-[#9E3024]"
              }`}
            >
              All
            </button>
            {categoryEntries.map((entry) => {
              const isSelected = selectedPortfolioCat === entry.tag;
              return (
                <button
                  key={entry.tag}
                  type="button"
                  onClick={() => setSelectedPortfolioCat(entry.tag)}
                  className={`rounded-full px-3 sm:px-4 py-1.5 text-[11.5px] sm:text-xs font-semibold transition-all duration-200 cursor-pointer ${
                    isSelected
                      ? "bg-[#9E3024] text-white shadow-xs"
                      : "border border-[#DDD5C8] bg-white text-[#20211F] hover:border-[#9E3024] hover:text-[#9E3024]"
                  }`}
                >
                  {entry.shortName}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {categoryEntries.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#DDD5C8] bg-white p-10 text-center text-sm text-muted-foreground">
          No portfolio photos available.
        </div>
      ) : selectedPortfolioCat === "All" ? (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {categoryEntries.map((entry) => {
            const Icon = getCategoryIcon(entry.tag);
            const coverUrl = entry.urls[0];
            return (
              <button
                key={entry.tag}
                type="button"
                onClick={() => setSelectedPortfolioCat(entry.tag)}
                className="group relative aspect-[4/3] w-full overflow-hidden rounded-2xl border border-[#DDD5C8] bg-[#20211F] text-left shadow-xs transition-all duration-300 hover:-translate-y-1 hover:border-[#C99A36]/75 hover:shadow-[0_14px_30px_-12px_rgba(32,33,31,0.28)] cursor-pointer"
              >
                <img
                  src={coverUrl}
                  alt={entry.shortName}
                  className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-black/15 to-transparent" />
                <span className="absolute right-3 top-3 rounded-full bg-black/50 px-2.5 py-0.5 text-[10px] font-semibold tabular-nums text-white backdrop-blur-xs">
                  {entry.urls.length}
                </span>
                <span className="absolute bottom-3 left-3 inline-flex items-center gap-1.5 rounded-full bg-white/95 px-3 py-1 text-xs font-semibold text-[#20211F] shadow-sm backdrop-blur-xs transition-colors group-hover:bg-[#9E3024] group-hover:text-white">
                  <Icon className="h-3.5 w-3.5 text-[#9E3024] transition-colors group-hover:text-white" />
                  {entry.shortName}
                </span>
              </button>
            );
          })}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {(activeCategoryEntry?.urls || []).map((url, idx) => (
            <button
              key={`${url}-${idx}`}
              type="button"
              onClick={() => setLightboxUrl(url)}
              className="group relative aspect-[4/3] overflow-hidden rounded-2xl border border-[#DDD5C8] bg-white shadow-xs transition-all duration-300 hover:-translate-y-0.5 hover:border-[#C99A36]/75 hover:shadow-[0_12px_24px_-12px_rgba(32,33,31,0.25)] cursor-pointer"
            >
              <img
                src={url}
                alt={`${activeCategoryEntry?.shortName} decoration ${idx + 1}`}
                className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-black/0 transition-colors duration-300 group-hover:bg-black/15" />
            </button>
          ))}
        </div>
      )}
    </section>
  );

  const renderPackagesSection = () => (
    <section className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <p className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#C99A36]">
            <span className="h-px w-6 bg-[#C99A36]" />
            Signature Styling
          </p>
          <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#20211F]">
            Our Packages
          </h2>
        </div>
        <div className="flex items-center gap-3">
          <Link
            to="/occasions/all"
            className="inline-flex items-center gap-1.5 rounded-full border border-[#DDD5C8] bg-white px-4 py-1.5 text-xs font-semibold text-[#9E3024] shadow-2xs transition-colors hover:border-[#9E3024] hover:bg-[#9E3024] hover:text-white"
          >
            View All Packages <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      {packages.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#DDD5C8] bg-white p-8 text-center space-y-3">
          <p className="text-xs text-muted-foreground">No packages available.</p>
          <Link
            to={session ? "/rfq" : "/login"}
            state={session ? undefined : { from: "/rfq" }}
            className="inline-flex rounded-full bg-[#9E3024] px-5 py-2 text-xs font-semibold text-white hover:bg-[#80251C] transition-colors"
          >
            Request Custom Quote
          </Link>
        </div>
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {packages.map((pkg) => {
            const Icon = getCategoryIcon(pkg.category || "");
            const thumb = pkg.image || pkg.photos?.[0] || bannerImg || "";
            return (
              <Link
                key={pkg.id}
                to={`/occasions/${pkg.category || "all"}/${pkg.id}`}
                className="group flex flex-col overflow-hidden rounded-2xl border border-[#DDD5C8] bg-white shadow-xs transition-all duration-300 hover:-translate-y-1 hover:border-[#C99A36]/75 hover:shadow-[0_14px_30px_-12px_rgba(32,33,31,0.2)]"
              >
                <div className="relative h-44 w-full overflow-hidden bg-[#F4EFE5] shrink-0">
                  {thumb ? (
                    <img
                      src={thumb}
                      alt={pkg.title}
                      className="h-full w-full object-cover object-center transition-transform duration-700 ease-out group-hover:scale-105"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-[#9E3024]/40 font-serif text-2xl">
                      {pkg.title?.charAt(0) || "P"}
                    </div>
                  )}
                  <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-0.5 text-[10px] font-semibold capitalize text-[#20211F] shadow-xs backdrop-blur-xs">
                    <Icon className="h-3 w-3 text-[#9E3024]" />
                    {pkg.category || "Event"}
                  </span>
                  <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-white/95 px-2 py-0.5 text-[10px] font-semibold text-[#20211F] shadow-xs backdrop-blur-xs">
                    <Star className="h-2.5 w-2.5 fill-[#C99A36] text-[#C99A36]" />
                    {pkg.rating || "4.9"}
                  </span>
                </div>

                <div className="flex flex-1 flex-col justify-between p-4 gap-3.5">
                  <div className="space-y-1">
                    <h3 className="truncate font-sans text-[15px] font-semibold text-[#20211F] leading-snug">
                      {pkg.title}
                    </h3>
                    {pkg.description && (
                      <p className="line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                        {pkg.description}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-3 border-t border-[#DDD5C8]/70">
                    <div className="min-w-0">
                      <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
                        Onwards
                      </p>
                      <p className="font-sans text-sm font-bold tabular-nums text-[#9E3024] truncate">
                        {formatINR(pkg.price)}
                      </p>
                    </div>

                    <span className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-[#9E3024]/35 bg-white px-3.5 py-2 text-xs font-semibold text-[#9E3024] shadow-2xs transition-all duration-300 group-hover:border-[#9E3024] group-hover:bg-[#9E3024] group-hover:text-white">
                      View Details
                      <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
                    </span>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </section>
  );

  return (
    <div className="min-h-screen bg-[#F4EFE5] pb-20">
      {/* Top Hero Banner + Overlapping Studio Card */}
      <div className="mx-auto max-w-[1280px] px-4 pt-6 sm:px-6 lg:px-8 space-y-10">
        <Link
          to="/#decorators"
          className="inline-flex items-center gap-1.5 rounded-full border border-[#DDD5C8] bg-white px-4 py-1.5 text-xs font-semibold text-[#20211F]/80 shadow-2xs transition-colors hover:border-[#9E3024] hover:text-[#9E3024]"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Decorators
        </Link>

        <div className="overflow-hidden rounded-3xl border border-[#DDD5C8] bg-white shadow-[0_12px_36px_-18px_rgba(32,33,31,0.18)]">
          {/* Studio Cover Banner */}
          <div className="relative h-44 sm:h-72 lg:h-80 w-full bg-[#20211F]">
            {bannerImg ? (
              <img
                src={bannerImg}
                alt={`${decorator.studioName} banner`}
                className="h-full w-full object-cover object-center"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#20211F] to-[#3A2E2B] font-serif text-6xl font-semibold text-white/20">
                {decorator.studioName?.charAt(0)?.toUpperCase() || "D"}
              </div>
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-black/45 via-black/10 to-transparent" />
          </div>

          {/* Studio Header Info */}
          <div className="px-4 sm:px-8">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 sm:pb-6">
              <div className="flex flex-col sm:flex-row sm:items-end gap-3.5 sm:gap-5">
                {/* Overlapping Logo */}
                <div className="-mt-10 sm:-mt-16 relative z-10 h-20 w-20 sm:h-28 sm:w-28 shrink-0 overflow-hidden rounded-2xl border-4 border-white bg-[#9E3024] shadow-lg ring-1 ring-[#DDD5C8]/60 flex items-center justify-center">
                  {avatarImg ? (
                    <img
                      src={avatarImg}
                      alt={decorator.studioName}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <span className="font-serif text-2xl sm:text-3xl font-bold text-[#F4EFE5]">
                      {decorator.studioName?.charAt(0)?.toUpperCase() || "D"}
                    </span>
                  )}
                </div>

                <div className="space-y-2 pt-0.5 sm:pt-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
                    <h1 className="font-serif text-2xl sm:text-3xl lg:text-4xl font-semibold tracking-tight text-[#20211F] break-words">
                      {decorator.studioName}
                    </h1>
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 sm:px-3 py-0.5 sm:py-1 text-[10.5px] sm:text-[11px] font-semibold text-emerald-700 shrink-0">
                      <BadgeCheck className="h-3.5 w-3.5 text-emerald-600" />
                      {decorator.status === "Approved" ? "Verified Studio" : decorator.status}
                    </span>
                  </div>

                  <p className="inline-flex items-center gap-1.5 text-xs sm:text-sm text-muted-foreground">
                    <MapPin className="h-3.5 w-3.5 text-[#9E3024] shrink-0" />
                    <span>{decorator.city}</span>
                  </p>

                  {headerTags.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-0.5">
                      {headerTags.map((tag) => (
                        <span
                          key={tag}
                          className="rounded-full border border-[#DDD5C8] bg-[#F4EFE5]/85 px-2.5 sm:px-3 py-0.5 text-[10.5px] sm:text-[11px] font-medium text-[#20211F]/80"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Section Tabs */}
            <div className="grid grid-cols-3 sm:flex sm:items-center sm:gap-8 border-t border-[#DDD5C8]/80">
              {[
                { id: "about", label: "About", icon: Info },
                { id: "portfolio", label: "Portfolio", icon: ImageIcon, count: allPhotos.length },
                { id: "packages", label: "Packages", icon: Package, count: packages.length },
              ].map((t) => {
                const TabIcon = t.icon;
                const active = activeTab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setActiveTab(t.id)}
                    className={`relative inline-flex items-center justify-center sm:justify-start gap-1 sm:gap-2 py-3 sm:py-3.5 px-1 sm:px-0 text-[11.5px] sm:text-sm font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                      active
                        ? "text-[#9E3024]"
                        : "text-muted-foreground hover:text-[#20211F]"
                    }`}
                  >
                    <TabIcon className={`h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0 ${active ? "text-[#9E3024]" : ""}`} />
                    <span>{t.label}</span>
                    {typeof t.count === "number" && (
                      <span
                        className={`rounded-full px-1.5 sm:px-2 py-0.5 text-[9.5px] sm:text-[10px] font-semibold tabular-nums shrink-0 ${
                          active
                            ? "bg-[#9E3024]/10 text-[#9E3024]"
                            : "bg-[#F4EFE5] text-muted-foreground"
                        }`}
                      >
                        {t.count}
                      </span>
                    )}
                    {active && (
                      <span className="absolute bottom-0 left-0 right-0 h-[2.5px] rounded-t-full bg-[#9E3024]" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* ABOUT TAB: About Our Studio + Our Portfolio + Our Packages */}
        {activeTab === "about" && (
          <div className="space-y-10">
            <section className="rounded-2xl border border-[#DDD5C8] bg-white p-6 sm:p-8 shadow-xs space-y-4">
              <div className="space-y-1">
                <p className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#C99A36]">
                  <span className="h-px w-6 bg-[#C99A36]" />
                  Studio Overview
                </p>
                <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#20211F]">
                  About Our Studio
                </h2>
              </div>
              <p className="text-sm sm:text-[15px] leading-relaxed text-[#20211F]/75 text-justify">
                {decorator.businessDetails ||
                  `${decorator.studioName} — ${decorator.city}.`}
              </p>
            </section>

            {renderPortfolioSection()}
            {renderPackagesSection()}
          </div>
        )}

        {activeTab === "portfolio" && renderPortfolioSection()}

        {activeTab === "packages" && renderPackagesSection()}
      </div>

      {/* Lightbox Modal for Portfolio Photos */}
      {lightboxUrl && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-xs p-4 sm:p-6"
          onClick={() => setLightboxUrl("")}
        >
          <button
            type="button"
            onClick={() => setLightboxUrl("")}
            aria-label="Close preview"
            className="absolute top-4 right-4 rounded-full bg-white/95 p-2.5 text-[#20211F] shadow-lg transition-colors hover:bg-[#9E3024] hover:text-white cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
          <img
            src={lightboxUrl}
            alt="Portfolio decoration preview"
            className="max-h-[85vh] max-w-full rounded-2xl object-contain shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </div>
  );
}
