import { useEffect, useLayoutEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  CreditCard,
  Lock,
  MapPin,
  ShieldCheck,
  Star,
} from "lucide-react";
import { api } from "../lib/api.js";
import { formatINR } from "../lib/format.js";
import { useEventContext } from "../context/EventContext.jsx";
import ConfettiCanvas from "../components/ConfettiCanvas.jsx";

export default function OccasionDetailPage() {
  const { slug = "all", id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const currentUrl = `${location.pathname}${location.search}${location.hash}`;
  const { packages, decoratorsList, session, publicSettings, placeDecoratorOrder } =
    useEventContext();

  const pkg = packages.find((p) => p.id === id);
  const decorator = decoratorsList.find((d) => d.id === pkg?.decoratorId);
  const advPct = publicSettings?.advancePct || 40;

  const galleryImages = useMemo(() => {
    if (!pkg) return [];
    const pkgPhotos = [pkg.image, ...(Array.isArray(pkg.photos) ? pkg.photos : [])].filter(Boolean);
    const decPhotos = Array.isArray(decorator?.previousPhotos) ? decorator.previousPhotos : [];
    const merged = Array.from(new Set([...pkgPhotos, ...decPhotos]));
    return merged.length > 0 ? merged : ["/images/wedding-1.jpg"];
  }, [decorator, pkg]);

  const [selectedImage, setSelectedImage] = useState("");
  const [eventDate, setEventDate] = useState("");
  const [venue, setVenue] = useState("");
  const [phone, setPhone] = useState("");
  const [lockInfo, setLockInfo] = useState(null);
  const [locking, setLocking] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [celebrate, setCelebrate] = useState(false);

  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, [id]);

  useEffect(() => {
    setSelectedImage(galleryImages[0] || "");
    setCelebrate(false);
    setError("");
    setLockInfo(null);
  }, [id, galleryImages]);

  useEffect(() => {
    if (!session?.id) return;
    api
      .get(`/users/${encodeURIComponent(session.id)}`)
      .then((res) => {
        if (res?.user?.phone) setPhone((prev) => prev || res.user.phone);
      })
      .catch((err) => {
        console.warn("Could not prefill user phone:", err.message);
      });
  }, [session]);

  const relatedPackages = useMemo(() => {
    if (!pkg) return [];
    const others = packages.filter((p) => p.id !== pkg.id);
    const sameCategoryOrStudio = others.filter(
      (p) =>
        p.category?.toLowerCase() === pkg.category?.toLowerCase() ||
        p.decoratorId === pkg.decoratorId
    );
    const list = sameCategoryOrStudio.length > 0 ? sameCategoryOrStudio : others;
    return list.slice(0, 8);
  }, [packages, pkg]);

  if (!pkg) {
    return (
      <div className="mx-auto min-h-[calc(100vh-4rem)] max-w-4xl px-4 py-20 text-center space-y-4">
        <h1 className="font-serif text-3xl font-semibold text-[#20211F]">Package Not Found</h1>
        <Link
          to={`/occasions/${slug}`}
          className="inline-flex items-center gap-1.5 bg-[#9E3024] px-5 py-2.5 text-xs font-semibold text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Collections
        </Link>
      </div>
    );
  }

  const totalAmount = Number(pkg.price) || 0;
  const advanceAmount = Math.round((totalAmount * advPct) / 100);
  const balanceAmount = totalAmount - advanceAmount;

  const handleLockSlot = async () => {
    if (!session) {
      navigate("/login", { state: { from: currentUrl } });
      return;
    }
    if (!eventDate) {
      setError("Please select an event date first.");
      return;
    }
    setLocking(true);
    setError("");
    try {
      const res = await api.post("/slot-locks", {
        decoratorId: pkg.decoratorId,
        eventDate,
      });
      setLockInfo(res);
    } catch (err) {
      setError(err.message || "Could not lock slot for this date.");
    } finally {
      setLocking(false);
    }
  };

  const handleConfirm = async (e) => {
    e.preventDefault();
    if (!session) {
      navigate("/login", { state: { from: currentUrl } });
      return;
    }
    if (!eventDate || !venue.trim() || !phone.trim()) {
      setError("Event date, venue, and phone number are required.");
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      await placeDecoratorOrder({
        decoratorId: pkg.decoratorId,
        decoratorName: pkg.decoratorName || decorator?.studioName || "Verified Studio",
        customerId: session.id,
        customerName: session.name,
        customerEmail: session.email,
        customerPhone: phone.trim(),
        packageId: pkg.id,
        packageTitle: pkg.title,
        category: pkg.category,
        totalAmount,
        eventDate,
        venue: venue.trim(),
        lockId: lockInfo?.lockId || "",
      });
      setCelebrate(true);
    } catch (err) {
      setError(err.message || "Failed to confirm booking.");
    } finally {
      setSubmitting(false);
    }
  };

  const activeImg = selectedImage || galleryImages[0];

  return (
    <div className="bg-[#F4EFE5]/40 pb-20">
      <div className="mx-auto max-w-6xl px-4 pt-6 sm:px-6 lg:px-8 space-y-12">
        <Link
          to={pkg.decoratorId ? `/decorators/${pkg.decoratorId}` : `/occasions/${slug}`}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#20211F]/75 hover:text-[#9E3024]"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back
        </Link>

        {/* Flipkart / Meesho Style 2-Column Product + Booking Layout */}
        <div className="grid gap-8 lg:grid-cols-12 items-start">
          {/* Left Column: Sticky Thumbnail Strip + Main Square Image */}
          <div className="lg:col-span-6 lg:sticky lg:top-24">
            <div className="flex flex-col-reverse sm:flex-row gap-3">
              {galleryImages.length > 1 && (
                <div className="flex sm:flex-col gap-2 overflow-x-auto sm:overflow-y-auto sm:max-h-[460px] shrink-0">
                  {galleryImages.map((imgUrl, idx) => {
                    const isSelected = activeImg === imgUrl;
                    return (
                      <button
                        key={`${imgUrl}-${idx}`}
                        type="button"
                        onClick={() => setSelectedImage(imgUrl)}
                        className={`h-16 w-16 sm:h-18 sm:w-18 shrink-0 overflow-hidden rounded-none border-2 transition-all cursor-pointer ${
                          isSelected
                            ? "border-[#9E3024]"
                            : "border-[#DDD5C8] opacity-75 hover:opacity-100"
                        }`}
                      >
                        <img
                          src={imgUrl}
                          alt={`${pkg.title} view ${idx + 1}`}
                          className="h-full w-full object-cover"
                        />
                      </button>
                    );
                  })}
                </div>
              )}

              <div className="flex-1 aspect-square overflow-hidden rounded-none border border-[#DDD5C8] bg-white shadow-xs">
                <img
                  src={activeImg}
                  alt={pkg.title}
                  className="h-full w-full object-cover"
                />
              </div>
            </div>
          </div>

          {/* Right Column: Package Details + Instant Booking */}
          <div className="lg:col-span-6 space-y-5">
            <div className="border border-[#DDD5C8] bg-white p-6 shadow-xs space-y-5">
              <div className="space-y-2 border-b border-[#DDD5C8] pb-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-[#9E3024]">
                    {pkg.decoratorName || decorator?.studioName}
                    {pkg.location ? ` • ${pkg.location}` : ""}
                  </span>
                  <span className="inline-flex items-center gap-1 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                    <ShieldCheck className="h-3.5 w-3.5" /> Verified Studio
                  </span>
                </div>

                <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-[#20211F]">
                  {pkg.title}
                </h1>

                <div className="flex flex-wrap items-baseline justify-between gap-3 pt-1">
                  <div className="flex items-baseline gap-2">
                    <span className="font-sans text-3xl font-bold tabular-nums tracking-tight text-[#20211F]">
                      {formatINR(totalAmount)}
                    </span>
                    <span className="text-xs text-muted-foreground capitalize">
                      ({pkg.category || "Event"})
                    </span>
                  </div>
                  <span className="inline-flex items-center gap-1 bg-[#F4EFE5] border border-[#DDD5C8] px-2.5 py-1 text-xs font-semibold text-[#20211F]">
                    <Star className="h-3.5 w-3.5 fill-[#C99A36] text-[#9E3024]" />
                    {pkg.rating || "4.9"}
                  </span>
                </div>
              </div>

              {/* Milestone Payment Summary */}
              <div className="bg-[#F4EFE5] border border-[#DDD5C8] p-4 text-xs space-y-1.5">
                <div className="flex items-center gap-1.5 font-semibold text-[#20211F] pb-1">
                  <CreditCard className="h-3.5 w-3.5 text-[#9E3024]" /> Milestone Payment Plan
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">{advPct}% Advance (to lock date)</span>
                  <span className="font-semibold text-emerald-700">{formatINR(advanceAmount)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">
                    {100 - advPct}% Balance (on sign-off)
                  </span>
                  <span className="font-semibold text-[#20211F]">{formatINR(balanceAmount)}</span>
                </div>
              </div>

              {Array.isArray(pkg.includes) && pkg.includes.length > 0 && (
                <div className="space-y-2 border-t border-[#DDD5C8] pt-4">
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-[#20211F]">
                    What&apos;s Included
                  </h2>
                  <ul className="grid gap-2 sm:grid-cols-2 text-xs text-muted-foreground">
                    {pkg.includes.map((inc) => (
                      <li key={inc} className="flex items-center gap-2">
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                        {inc}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="border-t border-[#DDD5C8] pt-4 space-y-3">
                <Link
                  to={session ? `/book/${pkg.id}` : "/login"}
                  state={session ? undefined : { from: `/book/${pkg.id}` }}
                  className="block w-full rounded-xl bg-[#9E3024] py-3 text-center text-sm font-semibold text-white shadow-sm hover:bg-[#80251C] transition-colors"
                >
                  Book Now
                </Link>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Section: Related Decoration Packages */}
        {relatedPackages.length > 0 && (
          <section className="space-y-4 border-t border-[#DDD5C8] pt-8">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-serif text-xl sm:text-2xl font-semibold text-[#20211F]">
                Related Decorations
              </h2>
              <Link
                to={`/occasions/${pkg.category || "all"}`}
                className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-xs font-semibold text-[#9E3024] hover:underline"
              >
                View All <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:gap-4 sm:grid-cols-3 lg:grid-cols-4">
              {relatedPackages.map((rel) => {
                const relImg = rel.image || rel.photos?.[0] || "/images/wedding-1.jpg";
                return (
                  <Link
                    key={rel.id}
                    to={`/occasions/${rel.category || "all"}/${rel.id}`}
                    className="group flex flex-col overflow-hidden rounded-xl border border-[#DDD5C8] bg-white shadow-xs transition-all hover:border-[#C99A36]/75 hover:shadow-md"
                  >
                    <div className="aspect-square w-full overflow-hidden bg-[#1A2634]">
                      <img
                        src={relImg}
                        alt={rel.title}
                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                    </div>
                    <div className="p-2.5 sm:p-3 space-y-1">
                      <h3 className="truncate font-serif text-sm font-semibold text-[#20211F]">
                        {rel.title}
                      </h3>
                      <p className="text-[11px] capitalize text-muted-foreground">
                        {rel.category || "Event"}
                      </p>
                      <p className="font-sans text-sm font-bold tabular-nums text-[#20211F] pt-0.5">
                        {formatINR(rel.price)}
                      </p>
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
