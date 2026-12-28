import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Sparkles, Star } from "lucide-react";
import { formatINR } from "../lib/format.js";
import { useEventContext } from "../context/EventContext.jsx";

export default function OccasionSlugPage() {
  const { slug = "all" } = useParams();
  const { session, packages, categoriesList, loading, error } = useEventContext();

  const categoryMeta = categoriesList.find((c) => c.slug === slug || c.id === slug);
  const title =
    slug === "all"
      ? "All Decorations"
      : categoryMeta?.label || `${slug.charAt(0).toUpperCase()}${slug.slice(1)} Decorations`;

  const items =
    slug === "all"
      ? packages
      : packages.filter(
          (p) => (p.category || "").toLowerCase() === slug.toLowerCase()
        );

  return (
    <div className="mx-auto min-h-[calc(100vh-4rem)] max-w-7xl px-4 pb-20 pt-8 sm:px-6 lg:px-8 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-5">
        <div className="space-y-1.5">
          <Link
            to="/#collections"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#20211F]/75 hover:text-[#9E3024]"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Collections
          </Link>
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#20211F]">
            {title}
          </h1>
        </div>

        <Link
          to={session ? "/rfq" : "/login"}
          state={session ? undefined : { from: "/rfq" }}
          className="inline-flex items-center gap-2 rounded-full bg-[#9E3024] px-5 py-2.5 text-xs sm:text-sm font-semibold text-white hover:bg-[#80251C]"
        >
          <Sparkles className="h-4 w-4 text-[#9E3024]" />
          Customize Design
        </Link>
      </div>

      {error && (
        <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
          {error}
        </div>
      )}

      {loading && items.length === 0 ? (
        <div className="rounded-2xl border border-border bg-surface p-12 text-center text-sm text-muted-foreground">
          Loading packages...
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-border bg-surface p-12 text-center space-y-3">
          <p className="font-serif text-xl font-semibold text-[#20211F]">
            No packages found in this category yet
          </p>
          <p className="text-xs text-muted-foreground">
            Submit a custom request to receive bespoke quotes from verified decorators.
          </p>
          <Link
            to={session ? "/rfq" : "/login"}
            state={session ? undefined : { from: "/rfq" }}
            className="inline-flex rounded-full bg-[#9E3024] px-6 py-2.5 text-xs font-semibold text-white"
          >
            Request Custom Quote
          </Link>
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
          {items.map((item, idx) => (
            <div
              key={item.id}
              style={{ animationDelay: `${idx * 60}ms` }}
              className="animate-fade-up group flex flex-col overflow-hidden rounded-none border border-border bg-surface shadow-xs transition-all duration-300 hover:-translate-y-1.5 hover:border-[#9E3024] hover:shadow-lg"
            >
              <div className="h-48 overflow-hidden bg-[#F4EFE5]">
                <img
                  src={item.image || item.photos?.[0] || "/images/wedding-1.jpg"}
                  alt={item.title}
                  className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
              </div>

              <div className="flex flex-1 flex-col justify-between p-4 gap-3">
                <div className="space-y-1">
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="font-semibold text-sm text-[#20211F]">
                      {item.title}
                    </h2>
                    <span className="inline-flex items-center gap-1 bg-[#F4EFE5] px-2 py-0.5 text-[11px] font-semibold text-[#9E3024] shrink-0">
                      <Star className="h-3 w-3 fill-[#C99A36] text-[#9E3024]" />
                      {item.rating || "4.9"}
                    </span>
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    {item.decoratorName} • {item.location}
                  </p>
                  <p className="font-sans text-xl font-bold tabular-nums tracking-tight text-[#9E3024]">
                    {formatINR(item.price)}
                  </p>
                </div>

                <Link
                  to={session ? `/book/${item.id}` : "/login"}
                  state={session ? undefined : { from: `/book/${item.id}` }}
                  className="block w-full rounded-none bg-[#9E3024] py-2.5 text-center text-xs font-semibold text-white shadow-[0_0_16px_rgba(217,154,40,0.4)] transition-all hover:brightness-105"
                >
                  Book Now
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
