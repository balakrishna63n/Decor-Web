import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, BadgeCheck, MapPin, Phone, Star } from "lucide-react";
import { api } from "../lib/api.js";
import { formatINR } from "../lib/format.js";

export default function DecoratorDetailPage() {
  const { id } = useParams();
  const [decorator, setDecorator] = useState(null);
  const [packages, setPackages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    api
      .get(`/decorators/${encodeURIComponent(id)}`)
      .then((res) => {
        if (!active) return;
        setDecorator(res.decorator || null);
        setPackages(Array.isArray(res.packages) ? res.packages : []);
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

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-20 text-center text-sm text-muted-foreground">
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
          className="inline-flex items-center gap-1.5 rounded-full bg-[#24384A] px-5 py-2.5 text-xs font-semibold text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Decorators
        </Link>
      </div>
    );
  }

  const photos = Array.isArray(decorator.previousPhotos) ? decorator.previousPhotos : [];

  return (
    <div className="mx-auto max-w-6xl px-4 pb-20 pt-8 sm:px-6 lg:px-8 space-y-8">
      <Link
        to="/#decorators"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#24384A]/75 hover:text-[#D99A28]"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> Back to Decorators
      </Link>

      <div className="rounded-3xl border border-border bg-surface overflow-hidden shadow-xs">
        <div className="relative h-56 sm:h-72 bg-[#1A2634]">
          <img
            src={photos[0] || decorator.profileImage || "/images/hero-ballroom.jpg"}
            alt={decorator.studioName}
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#1A2634]/80 to-transparent" />
          <div className="absolute bottom-5 left-6 right-6 flex flex-wrap items-end justify-between gap-4 text-white">
            <div>
              <span className="inline-flex items-center gap-1 rounded-full bg-white/90 px-2.5 py-0.5 text-[11px] font-semibold text-[#24384A]">
                <BadgeCheck className="h-3.5 w-3.5 text-emerald-600" />
                {decorator.status === "Approved" ? "Verified Studio" : decorator.status}
              </span>
              <h1 className="mt-2 font-serif text-3xl sm:text-4xl font-semibold">
                {decorator.studioName}
              </h1>
              <p className="mt-1 flex flex-wrap items-center gap-3 text-xs text-white/85">
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5 text-[#D99A28]" /> {decorator.city}
                </span>
                {decorator.phone && (
                  <span className="inline-flex items-center gap-1">
                    <Phone className="h-3.5 w-3.5 text-[#D99A28]" /> {decorator.phone}
                  </span>
                )}
              </p>
            </div>
            <div className="inline-flex items-center gap-1 rounded-full bg-white/95 px-3 py-1 text-xs font-semibold text-[#24384A]">
              <Star className="h-3.5 w-3.5 fill-[#D99A28] text-[#D99A28]" /> 4.9 Rating
            </div>
          </div>
        </div>

        <div className="p-6 space-y-4">
          <p className="text-sm text-muted-foreground leading-relaxed">
            {decorator.businessDetails ||
              `Bespoke event styling and decoration services in ${decorator.city}.`}
          </p>
        </div>
      </div>

      {photos.length > 0 && (
        <section className="space-y-4">
          <h2 className="font-serif text-2xl font-semibold text-[#24384A]">Portfolio Gallery</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
            {photos.map((url, idx) => (
              <div
                key={`${url}-${idx}`}
                className="aspect-[4/3] overflow-hidden rounded-2xl border border-border bg-surface"
              >
                <img
                  src={url}
                  alt={`${decorator.studioName} portfolio ${idx + 1}`}
                  className="h-full w-full object-cover"
                />
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-serif text-2xl font-semibold text-[#24384A]">Packages</h2>
          <Link
            to="/rfq"
            className="rounded-full bg-[#24384A] px-4 py-2 text-xs font-semibold text-white"
          >
            Request Custom Quote
          </Link>
        </div>

        {packages.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-surface p-8 text-center text-xs text-muted-foreground">
            This studio hasn&apos;t published fixed packages yet. Send a custom request to get a quote.
          </div>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {packages.map((pkg) => (
              <div
                key={pkg.id}
                className="flex flex-col justify-between overflow-hidden rounded-2xl border border-border bg-surface shadow-xs"
              >
                <img
                  src={pkg.image || pkg.photos?.[0] || "/images/wedding-1.jpg"}
                  alt={pkg.title}
                  className="h-44 w-full object-cover"
                />
                <div className="p-4 flex flex-1 flex-col justify-between gap-3">
                  <div>
                    <h3 className="font-semibold text-sm text-[#24384A]">{pkg.title}</h3>
                    <p className="text-[11px] text-muted-foreground capitalize mt-0.5">
                      {pkg.category} • {pkg.location}
                    </p>
                    <p className="font-serif text-xl font-bold text-[#D99A28] mt-1">
                      {formatINR(pkg.price)}
                    </p>
                  </div>
                  <Link
                    to={`/occasions/${pkg.category || "all"}/${pkg.id}`}
                    className="block w-full rounded-full bg-[#D99A28] py-2 text-center text-xs font-semibold text-white"
                  >
                    View &amp; Book
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
