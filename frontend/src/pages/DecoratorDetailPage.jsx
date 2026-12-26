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
  X,
} from "lucide-react";
import { api, resolveMediaUrl } from "../lib/api.js";
import { formatINR } from "../lib/format.js";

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
      <div className="mx-auto min-h-[calc(100vh-4rem)] max-w-6xl px-4 py-20 text-center text-sm text-muted-foreground">
        Loading studio profile...
      </div>
    );
  }

  if (error || !decorator) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-20 text-center space-y-4">
        <p className="text-sm text-red-700">{error || "Decorator studio not found."}</p>
        <Link
          to="/#decorators"
          className="inline-flex items-center gap-1.5 rounded-full bg-[#9E3024] px-5 py-2.5 text-xs font-semibold text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Decorators
        </Link>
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
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-serif text-2xl font-semibold text-[#20211F]">Our Portfolio</h2>

        {categoryEntries.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSelectedPortfolioCat("All")}
              className={`rounded-full px-3.5 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                selectedPortfolioCat === "All"
                  ? "bg-[#9E3024] text-white shadow-2xs"
                  : "border border-[#DDD5C8] bg-white text-[#20211F] hover:border-[#9E3024]"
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
                  className={`rounded-full px-3.5 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                    isSelected
                      ? "bg-[#9E3024] text-white shadow-2xs"
                      : "border border-[#DDD5C8] bg-white text-[#20211F] hover:border-[#9E3024]"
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
        <div className="border border-dashed border-[#DDD5C8] bg-white p-8 text-center text-xs text-muted-foreground">
          No portfolio photos available.
        </div>
      ) : selectedPortfolioCat === "All" ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {categoryEntries.map((entry) => {
            const Icon = getCategoryIcon(entry.tag);
            const coverUrl = entry.urls[0];
            return (
              <button
                key={entry.tag}
                type="button"
                onClick={() => setSelectedPortfolioCat(entry.tag)}
                className="group relative aspect-[4/3] w-full overflow-hidden rounded-none border border-[#DDD5C8] bg-[#1A2634] text-left shadow-xs transition-all hover:shadow-md cursor-pointer"
              >
                <img
                  src={coverUrl}
                  alt={entry.shortName}
                  className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-black/15 to-transparent" />
                <span className="absolute bottom-3 left-3 inline-flex items-center gap-1.5 bg-black/65 px-3 py-1 text-xs font-semibold text-white backdrop-blur-xs">
                  <Icon className="h-3.5 w-3.5 text-[#E8BC60]" />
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
              className="group aspect-[4/3] overflow-hidden rounded-none border border-[#DDD5C8] bg-white shadow-xs cursor-pointer"
            >
              <img
                src={url}
                alt={`${activeCategoryEntry?.shortName} decoration ${idx + 1}`}
                className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
              />
            </button>
          ))}
        </div>
      )}
    </section>
  );

  const renderPackagesSection = () => (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-serif text-2xl font-semibold text-[#20211F]">Our Packages</h2>
        <div className="flex items-center gap-3">
          <Link
            to="/occasions/all"
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#9E3024] hover:underline"
          >
            View All Packages <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      {packages.length === 0 ? (
        <div className="border border-dashed border-[#DDD5C8] bg-white p-8 text-center space-y-3">
          <p className="text-xs text-muted-foreground">No packages available.</p>
          <Link
            to="/rfq"
            className="inline-flex bg-[#9E3024] px-5 py-2 text-xs font-semibold text-white"
          >
            Request Custom Quote
          </Link>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {packages.map((pkg) => {
            const Icon = getCategoryIcon(pkg.category || "");
            const thumb = pkg.image || pkg.photos?.[0] || bannerImg || "";
            return (
              <Link
                key={pkg.id}
                to={`/occasions/${pkg.category || "all"}/${pkg.id}`}
                className="group flex items-stretch gap-3.5 border border-[#DDD5C8] bg-white p-3 shadow-xs transition-all hover:shadow-md"
              >
                <div className="h-24 w-24 sm:h-28 sm:w-28 shrink-0 overflow-hidden rounded-none bg-[#1A2634]">
                  {thumb ? (
                    <img
                      src={thumb}
                      alt={pkg.title}
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-white/30 font-serif text-xl">
                      {pkg.title?.charAt(0) || "P"}
                    </div>
                  )}
                </div>

                <div className="flex min-w-0 flex-1 flex-col justify-between py-0.5">
                  <div>
                    <h3 className="truncate font-serif text-base font-semibold text-[#20211F]">
                      {pkg.title}
                    </h3>
                    <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] capitalize text-muted-foreground">
                      <Icon className="h-3 w-3 text-[#9E3024]" />
                      {pkg.category || "Event"}
                    </p>
                    <p className="mt-1 text-sm font-bold text-[#20211F]">
                      {formatINR(pkg.price)}{" "}
                      <span className="text-[11px] font-normal text-muted-foreground">onwards</span>
                    </p>
                  </div>

                  <div className="flex justify-end pt-1">
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#9E3024] group-hover:underline">
                      View Details <ArrowRight className="h-3 w-3" />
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
    <div className="bg-[#F4EFE5]/40 pb-20">
      {/* Top Hero Banner + Overlapping Studio Card */}
      <div className="mx-auto max-w-6xl px-4 pt-6 sm:px-6 lg:px-8 space-y-8">
        <Link
          to="/#decorators"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#20211F]/75 hover:text-[#9E3024]"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Decorators
        </Link>

        <div className="overflow-hidden rounded-none border border-[#DDD5C8] bg-white shadow-xs">
          {/* Studio Cover Banner */}
          <div className="relative h-48 sm:h-64 w-full bg-[#1A2634]">
            {bannerImg ? (
              <img
                src={bannerImg}
                alt={`${decorator.studioName} banner`}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#20211F] to-[#1A2634] font-serif text-5xl font-semibold text-white/20">
                {decorator.studioName?.charAt(0)?.toUpperCase() || "D"}
              </div>
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-black/30 via-transparent to-transparent" />
          </div>

          {/* Studio Header Info */}
          <div className="px-5 sm:px-8 pb-5">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div className="flex flex-col sm:flex-row sm:items-end gap-4">
                {/* Overlapping Logo */}
                <div className="-mt-12 sm:-mt-14 relative z-10 h-24 w-24 sm:h-28 sm:w-28 shrink-0 overflow-hidden rounded-2xl border-4 border-white bg-[#4A1C24] shadow-md flex items-center justify-center">
                  {avatarImg ? (
                    <img
                      src={avatarImg}
                      alt={decorator.studioName}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <span className="font-serif text-3xl font-bold text-[#E8BC60]">
                      {decorator.studioName?.charAt(0)?.toUpperCase() || "D"}
                    </span>
                  )}
                </div>

                <div className="space-y-1.5 pt-1">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-[#20211F]">
                      {decorator.studioName}
                    </h1>
                    <span className="inline-flex items-center gap-1 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                      <BadgeCheck className="h-3.5 w-3.5 text-emerald-600" />
                      {decorator.status === "Approved" ? "Verified Studio" : decorator.status}
                    </span>
                  </div>

                  <p className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                    <MapPin className="h-3.5 w-3.5 text-[#9E3024]" />
                    <span>{decorator.city}</span>
                  </p>

                  {headerTags.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {headerTags.map((tag) => (
                        <span
                          key={tag}
                          className="bg-[#F4EFE5]/70 px-2.5 py-0.5 text-[11px] font-medium text-[#7A2E3A]"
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
            <div className="mt-6 flex flex-wrap items-center gap-6 border-t border-[#DDD5C8] pt-3">
              {[
                { id: "about", label: "About", icon: Info },
                { id: "portfolio", label: "Portfolio", icon: ImageIcon },
                { id: "packages", label: "Packages", icon: Package },
              ].map((t) => {
                const TabIcon = t.icon;
                const active = activeTab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setActiveTab(t.id)}
                    className={`inline-flex items-center gap-1.5 pb-2 text-xs sm:text-sm font-semibold border-b-2 transition-colors cursor-pointer ${
                      active
                        ? "border-[#9E3024] text-[#20211F]"
                        : "border-transparent text-muted-foreground hover:text-[#20211F]"
                    }`}
                  >
                    <TabIcon className={`h-3.5 w-3.5 ${active ? "text-[#9E3024]" : ""}`} />
                    {t.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* ABOUT TAB: About Our Studio + Our Portfolio + Our Packages */}
        {activeTab === "about" && (
          <div className="space-y-10">
            <section className="border border-[#DDD5C8] bg-white p-6 sm:p-8 shadow-xs space-y-2.5">
              <h2 className="font-serif text-2xl font-semibold text-[#20211F]">
                About Our Studio
              </h2>
              <p className="text-sm leading-relaxed text-muted-foreground">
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
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
          onClick={() => setLightboxUrl("")}
        >
          <button
            type="button"
            onClick={() => setLightboxUrl("")}
            aria-label="Close preview"
            className="absolute top-4 right-4 rounded-full bg-white/90 p-2 text-[#20211F] shadow-md hover:bg-white cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
          <img
            src={lightboxUrl}
            alt="Portfolio decoration preview"
            className="max-h-[85vh] max-w-full rounded-none object-contain shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </div>
  );
}
