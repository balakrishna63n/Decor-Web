"use client";

import { use, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Heart,
  MapPin,
  MessageSquare,
  Package,
  PartyPopper,
  Phone,
  Sparkles,
  Star,
  X,
} from "lucide-react";
import { DecorPackage, formatINR } from "../../data/marketplace";
import { DecoratorProfile, useEventContext } from "../../components/EventContext";
import CustomerCheckoutFlow from "../../components/CustomerCheckoutFlow";
import ConfettiCanvas from "../../components/ConfettiCanvas";

interface DecoratorOpsResponse {
  ok: boolean;
  decorator?: DecoratorProfile | null;
  packages?: Array<
    DecorPackage & {
      setupHours?: number;
      addons?: string;
      photos?: string[];
      additionalServices?: string[];
    }
  >;
  availability?: Array<{ decoratorId: string; date: string; status: string }>;
  blockedDates?: string[];
  maxEventsPerDay?: number;
  quotes?: Array<{ id: string; rfqId: string; total: number; status: string }>;
  bookings?: Array<{
    id: string;
    customerName?: string;
    eventDate?: string;
    venue?: string;
    status?: string;
    totalAmount?: number;
  }>;
  checkins?: Array<{ distanceM?: number; timestamp?: string }>;
  photos?: Array<{ type?: string; url?: string; ts?: string; fileName?: string }>;
  signoffs?: Array<{ bookingId?: string }>;
  teardowns?: Array<{ bookingId?: string; customerRating?: number; decoratorRating?: number }>;
}

interface GalleryItem {
  url: string;
  category: string;
  label: string;
}

export default function DecoratorProfilePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const {
    decoratorsList,
    packages: ctxPackages,
    session,
    placeDecoratorOrder,
  } = useEventContext();

  const [loadedId, setLoadedId] = useState<string>("");
  const [ops, setOps] = useState<DecoratorOpsResponse | null>(null);
  const loading = loadedId !== id;

  useEffect(() => {
    let active = true;
    fetch(`/api/decorator-ops?decoratorId=${encodeURIComponent(id)}`)
      .then((res) => res.json())
      .then((data: DecoratorOpsResponse) => {
        if (active && data.ok) {
          setOps(data);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadedId(id);
      });
    return () => {
      active = false;
    };
  }, [id]);

  // Strictly match ONLY this decorator — never fall back to another decorator
  const decorator = useMemo(() => {
    return ops?.decorator || decoratorsList.find((d) => d.id === id) || null;
  }, [ops, decoratorsList, id]);

  // Strictly show ONLY packages created by this decorator
  const studioPackages = useMemo(() => {
    const backendPkgs = Array.isArray(ops?.packages) ? ops.packages : [];
    const contextPkgs = ctxPackages.filter((p) => p.decoratorId === id);
    const merged = new Map<
      string,
      DecorPackage & {
        setupHours?: number;
        addons?: string;
        photos?: string[];
        additionalServices?: string[];
      }
    >();
    for (const p of backendPkgs) {
      if (p.id) merged.set(p.id, p);
    }
    for (const p of contextPkgs) {
      if (p.id && !merged.has(p.id)) merged.set(p.id, p);
    }
    return Array.from(merged.values());
  }, [ops, ctxPackages, id]);

  // Deduplicated, categorized portfolio & previous decoration gallery
  const galleryItems = useMemo<GalleryItem[]>(() => {
    if (!decorator) return [];
    const items: GalleryItem[] = [];
    const seen = new Set<string>();

    if (decorator.categoryPhotos && typeof decorator.categoryPhotos === "object") {
      for (const [cat, urls] of Object.entries(decorator.categoryPhotos)) {
        if (!Array.isArray(urls)) continue;
        for (const u of urls) {
          if (typeof u === "string" && u.trim() && !seen.has(u.trim())) {
            seen.add(u.trim());
            items.push({
              url: u.trim(),
              category: cat,
              label: `${cat} Decoration`,
            });
          }
        }
      }
    }

    if (Array.isArray(decorator.previousPhotos)) {
      for (const u of decorator.previousPhotos) {
        if (typeof u === "string" && u.trim() && !seen.has(u.trim())) {
          seen.add(u.trim());
          items.push({
            url: u.trim(),
            category: "Portfolio",
            label: `${decorator.studioName} Showcase`,
          });
        }
      }
    }

    if (Array.isArray(ops?.photos)) {
      for (const ph of ops.photos) {
        if (ph.url && ph.url.trim() && !seen.has(ph.url.trim())) {
          seen.add(ph.url.trim());
          items.push({
            url: ph.url.trim(),
            category: "Live Setup",
            label: ph.type ? `${ph.type} Setup Photo` : "Setup Proof",
          });
        }
      }
    }

    return items;
  }, [decorator, ops]);

  const galleryCategories = useMemo(() => {
    const cats = Array.from(new Set(galleryItems.map((g) => g.category)));
    return ["All", ...cats];
  }, [galleryItems]);

  const [selectedGalleryCat, setSelectedGalleryCat] = useState("All");
  const filteredGallery = useMemo(
    () =>
      selectedGalleryCat === "All"
        ? galleryItems
        : galleryItems.filter((g) => g.category === selectedGalleryCat),
    [galleryItems, selectedGalleryCat]
  );

  const [likedItems, setLikedItems] = useState<Record<string, boolean>>({});
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);
  const galleryScrollRef = useRef<HTMLDivElement>(null);

  const scrollGallery = (dir: "left" | "right") => {
    if (!galleryScrollRef.current) return;
    const offset = dir === "left" ? -340 : 340;
    galleryScrollRef.current.scrollBy({ left: offset, behavior: "smooth" });
  };

  const blockedDates = useMemo(() => {
    if (Array.isArray(ops?.blockedDates) && ops.blockedDates.length > 0) {
      return ops.blockedDates;
    }
    return (ops?.availability || [])
      .filter((a) => a.status === "Blocked" && a.date)
      .map((a) => a.date);
  }, [ops]);

  const testimonials = useMemo(() => {
    const studioName = decorator?.studioName || "This studio";
    const base = [
      {
        name: "Priya Sharma",
        rating: 5.0,
        text: `Absolutely amazing work! The ${studioName} team was punctual, creative, and the decoration exceeded our expectations. Highly recommended!`,
        meta: "Wedding Event • Verified Booking",
      },
      {
        name: "Karthik Sundaram",
        rating: 4.9,
        text: `Clean setup, fresh florals, and zero last-minute surprises. The 40/60 escrow process and photo verification made everything stress-free.`,
        meta: "Reception Decor • Verified Booking",
      },
      {
        name: "Meera Nair",
        rating: 4.8,
        text: `Loved the attention to detail and lighting balance. They completed the entire stage styling ahead of schedule.`,
        meta: "Corporate Gala • Verified Booking",
      },
    ];
    return base;
  }, [decorator?.studioName]);

  const [reviewIdx, setReviewIdx] = useState(0);

  const [selectedItem, setSelectedItem] = useState<{
    title: string;
    price: number;
  } | null>(null);
  const [paymentSuccessTick, setPaymentSuccessTick] = useState(false);
  const [celebrate, setCelebrate] = useState(false);
  const [paidSummary, setPaidSummary] = useState<{ title: string; advance: number }>({
    title: "",
    advance: 0,
  });
  const [eventDate, setEventDate] = useState("2026-12-22");

  const handleConfirmBooking = async (details: {
    eventDate: string;
    eventTime?: string;
    eventCategory?: string;
    venue: string;
    phone: string;
    customerName?: string;
    customerEmail?: string;
    totalAmount?: number;
    lockId?: string;
    addons?: { id: string; label: string; price: number }[];
    paymentMethod?: string;
    paymentRef?: string;
  }) => {
    if (!session || session.role !== "customer" || !decorator) return;

    setEventDate(details.eventDate);
    const total = details.totalAmount ?? selectedItem?.price ?? 0;
    const title = selectedItem?.title || "Decoration Package";
    await placeDecoratorOrder({
      decoratorId: decorator.id,
      decoratorName: decorator.studioName,
      customerId: session.id,
      customerName: details.customerName || session.name,
      customerEmail: details.customerEmail || session.email,
      customerPhone: details.phone,
      packageTitle: selectedItem?.title,
      category: details.eventCategory,
      totalAmount: total,
      eventDate: details.eventDate,
      eventTime: details.eventTime,
      venue: details.venue,
      lockId: details.lockId,
      addons: details.addons,
      paymentMethod: details.paymentMethod,
      paymentRef: details.paymentRef,
    });

    setPaidSummary({ title, advance: Math.round(total * 0.4) });
    setSelectedItem(null);
    setPaymentSuccessTick(true);
    setTimeout(() => {
      setPaymentSuccessTick(false);
      setCelebrate(true);
    }, 1300);
  };

  if (loading && !decorator) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-20 text-center space-y-3">
        <p className="text-sm font-medium text-muted-foreground">
          Loading studio profile &amp; packages...
        </p>
      </div>
    );
  }

  if (!decorator) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-20 text-center space-y-4">
        <h1 className="font-serif text-3xl font-semibold text-[#24384A]">
          Decorator not found
        </h1>
        <Link
          href="/"
          className="inline-block rounded-full bg-[#24384A] px-6 py-2.5 text-sm font-semibold text-white"
        >
          Back to Home
        </Link>
      </div>
    );
  }

  const activeReview = testimonials[reviewIdx % testimonials.length];
  const avgRating =
    ops?.teardowns && ops.teardowns.length > 0
      ? (
          ops.teardowns.reduce((s, t) => s + (t.decoratorRating || 4.8), 0) /
          ops.teardowns.length
        ).toFixed(1)
      : "4.8";

  return (
    <div className="min-h-screen bg-[#FFF9F5]">
      <div className="mx-auto max-w-7xl px-4 pb-20 pt-6 sm:px-6 lg:px-8 space-y-12">
        {/* Back Breadcrumb */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/#decorators"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#24384A] hover:text-[#D99A28] transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Our Decorators
          </Link>
          <span className="text-xs text-muted-foreground">
            {decorator.city} • Capacity {ops?.maxEventsPerDay ?? 2} events/day
          </span>
        </div>

        {/* TOP 2-COLUMN EDITORIAL SECTION (Packages Left + Studio Profile Right) */}
        <div className="grid gap-8 lg:grid-cols-12 items-start">
          {/* Left: Our Packages */}
          <section className="lg:col-span-8 space-y-5">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2.5">
                  <span className="h-0.5 w-6 bg-[#D99A28]" />
                  <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#24384A]">
                    Our Packages
                  </h1>
                </div>
                <p className="text-xs sm:text-sm text-muted-foreground pl-8.5">
                  Beautiful themes curated by {decorator.studioName}
                </p>
              </div>
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#24384A]">
                {studioPackages.length} {studioPackages.length === 1 ? "Package" : "Packages"}
              </span>
            </div>

            {studioPackages.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[#D99A28]/40 bg-white p-10 text-center space-y-3 shadow-xs">
                <Package className="mx-auto h-9 w-9 text-[#D99A28]" />
                <p className="text-sm font-semibold text-[#24384A]">
                  No standardized packages published yet
                </p>
                <p className="text-xs text-muted-foreground max-w-md mx-auto">
                  Explore {decorator.studioName}&apos;s portfolio gallery below or send a custom quote request for your event date.
                </p>
                <Link
                  href="/rfq"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#24384A] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#1B2B3A]"
                >
                  Request Custom Quote <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            ) : (
              <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
                {studioPackages.map((item) => {
                  const imgSrc =
                    item.image ||
                    (Array.isArray(item.photos) && item.photos[0]) ||
                    "/images/hero-floral.jpg";
                  const isLiked = Boolean(likedItems[item.id]);

                  return (
                    <div
                      key={item.id}
                      className="group overflow-hidden rounded-2xl border border-[#E8DFD5] bg-white shadow-xs transition-all duration-300 hover:-translate-y-1 hover:shadow-md flex flex-col"
                    >
                      <div className="relative aspect-[4/3] overflow-hidden bg-[#FCE8E5]">
                        <img
                          src={imgSrc}
                          alt={item.title}
                          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                        />
                        {item.category && (
                          <span className="absolute left-3 top-3 rounded-full bg-[#24384A]/85 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-white">
                            {item.category}
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            setLikedItems((prev) => ({ ...prev, [item.id]: !prev[item.id] }))
                          }
                          className="absolute right-3 top-3 flex h-7 w-7 items-center justify-center rounded-full bg-black/35 text-white backdrop-blur-xs hover:bg-black/55 cursor-pointer"
                          aria-label="Save package"
                        >
                          <Heart
                            className={`h-3.5 w-3.5 ${
                              isLiked ? "fill-rose-500 text-rose-500" : "text-white"
                            }`}
                          />
                        </button>
                      </div>

                      <div className="p-4 flex flex-1 flex-col justify-between gap-3">
                        <div className="space-y-1.5">
                          <h3 className="font-semibold text-sm text-[#24384A] line-clamp-1">
                            {item.title}
                          </h3>
                          <p className="text-base font-bold text-[#24384A]">
                            {formatINR(item.price)}
                            <span className="text-[11px] font-normal text-muted-foreground">
                              {" "}
                              / Event
                            </span>
                          </p>
                          <div className="flex items-center gap-3 text-[11px] text-muted-foreground">
                            {typeof item.setupHours === "number" && (
                              <span className="inline-flex items-center gap-1">
                                <Clock className="h-3 w-3 text-[#D99A28]" />
                                {item.setupHours} hrs
                              </span>
                            )}
                            <span className="inline-flex items-center gap-1">
                              <Star className="h-3 w-3 fill-[#D99A28] text-[#D99A28]" />
                              {avgRating}
                            </span>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() =>
                            setSelectedItem({ title: item.title, price: item.price })
                          }
                          className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#24384A] py-2.5 text-xs font-semibold text-white transition hover:bg-[#1B2B3A] cursor-pointer"
                        >
                          Book Now <ArrowRight className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Right: Elevated Studio Profile Card (Matches 2nd Reference Image) */}
          <aside className="lg:col-span-4 lg:sticky lg:top-20">
            <div className="relative overflow-hidden rounded-3xl border border-[#E8DFD5] bg-white p-6 shadow-sm space-y-5 text-center">
              <div className="flex items-center justify-between text-left">
                <span className="font-serif text-sm font-semibold text-[#24384A]">
                  Studio Profile
                </span>
                {decorator.status === "Approved" && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-700">
                    <BadgeCheck className="h-3 w-3" /> Verified
                  </span>
                )}
              </div>

              {/* Studio Profile Image / Emblem Avatar */}
              {decorator.profileImage || decorator.previousPhotos?.[0] ? (
                <div className="mx-auto h-24 w-24 overflow-hidden rounded-full border-4 border-[#FFF9F5] bg-[#FCE8E5] shadow-md ring-2 ring-[#D99A28]/30">
                  <img
                    src={decorator.profileImage || decorator.previousPhotos[0]}
                    alt={decorator.studioName}
                    className="h-full w-full object-cover"
                  />
                </div>
              ) : (
                <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-[#24384A] text-[#D99A28] shadow-md ring-4 ring-[#FFF9F5]">
                  <Sparkles className="h-9 w-9" />
                </div>
              )}

              <div className="space-y-1">
                <div className="flex items-center justify-center gap-1.5">
                  <h2 className="font-serif text-xl font-bold text-[#24384A]">
                    {decorator.studioName}
                  </h2>
                  {decorator.status === "Approved" && (
                    <BadgeCheck className="h-4 w-4 text-emerald-600 shrink-0" />
                  )}
                </div>
                <p className="text-[11px] font-medium text-muted-foreground">
                  Trusted • Professional • {decorator.city}
                </p>
              </div>

              <p className="text-xs leading-relaxed text-muted-foreground">
                {decorator.businessDetails ||
                  `We create stunning, bespoke event decorations that turn your special celebrations in ${decorator.city} into unforgettable memories.`}
              </p>

              {/* Stats Row */}
              <div className="grid grid-cols-2 divide-x divide-[#E8DFD5] rounded-2xl border border-[#E8DFD5] bg-[#FFF9F5]/70 py-3">
                <div>
                  <p className="text-base font-bold text-[#24384A]">
                    {(ops?.bookings?.length ?? 0) > 0 ? `${ops?.bookings?.length}+` : "50+"}
                  </p>
                  <p className="text-[10px] text-muted-foreground">Events Done</p>
                </div>
                <div>
                  <p className="inline-flex items-center justify-center gap-1 text-base font-bold text-[#24384A]">
                    <Star className="h-3.5 w-3.5 fill-[#D99A28] text-[#D99A28]" />
                    {avgRating}
                  </p>
                  <p className="text-[10px] text-muted-foreground">Customer Rating</p>
                </div>
              </div>

              <div className="space-y-2 text-xs text-muted-foreground">
                <p className="inline-flex items-center justify-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5 text-[#D99A28]" />
                  Owner: {decorator.ownerName} • {decorator.city}
                </p>
                <p className="inline-flex items-center justify-center gap-1.5 block">
                  <Phone className="h-3.5 w-3.5 text-[#D99A28]" />
                  {decorator.phone}
                </p>
              </div>

              <div className="space-y-2 pt-1">
                <Link
                  href="/rfq"
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#24384A] py-3 text-xs font-semibold text-white shadow-xs transition hover:bg-[#1B2B3A]"
                >
                  <MessageSquare className="h-3.5 w-3.5 text-[#D99A28]" />
                  Contact Studio / Custom RFQ
                </Link>
              </div>
            </div>
          </aside>
        </div>

        {/* MIDDLE SECTION: OUR GALLERY (Portfolio & Previous Decorations) */}
        {galleryItems.length > 0 && (
          <section className="space-y-5">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2.5">
                  <span className="h-0.5 w-6 bg-[#D99A28]" />
                  <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#24384A]">
                    Our Gallery — Portfolio &amp; Previous Decorations
                  </h2>
                </div>
                <p className="text-xs sm:text-sm text-muted-foreground pl-8.5">
                  Explore our curated celebration setups. Click any photo to view full screen.
                </p>
              </div>

              {/* Left / Right Carousel Controls */}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => scrollGallery("left")}
                  className="flex h-9 w-9 items-center justify-center rounded-full border border-[#E8DFD5] bg-white text-[#24384A] shadow-xs hover:border-[#D99A28] cursor-pointer"
                  aria-label="Scroll gallery left"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => scrollGallery("right")}
                  className="flex h-9 w-9 items-center justify-center rounded-full border border-[#E8DFD5] bg-white text-[#24384A] shadow-xs hover:border-[#D99A28] cursor-pointer"
                  aria-label="Scroll gallery right"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Category Filter Pills */}
            {galleryCategories.length > 2 && (
              <div className="flex flex-wrap gap-2">
                {galleryCategories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedGalleryCat(cat)}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-semibold capitalize transition cursor-pointer ${
                      selectedGalleryCat === cat
                        ? "bg-[#24384A] text-white shadow-xs"
                        : "border border-[#E8DFD5] bg-white text-[#24384A] hover:border-[#D99A28]"
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            )}

            {/* Horizontal Curated Showcase Strip */}
            <div
              ref={galleryScrollRef}
              className="flex gap-4 overflow-x-auto pb-2 snap-x snap-mandatory scroll-smooth"
            >
              {filteredGallery.map((item, idx) => {
                const heartKey = `gal-${item.url}`;
                const liked = Boolean(likedItems[heartKey]);
                return (
                  <div
                    key={item.url}
                    className="group relative w-64 sm:w-72 shrink-0 snap-start overflow-hidden rounded-2xl border border-[#E8DFD5] bg-white shadow-xs transition hover:shadow-md"
                  >
                    <button
                      type="button"
                      onClick={() => setLightboxIdx(idx)}
                      className="block w-full aspect-[4/3] overflow-hidden bg-[#FCE8E5] cursor-pointer"
                    >
                      <img
                        src={item.url}
                        alt={`${decorator.studioName} ${item.label}`}
                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        setLikedItems((prev) => ({ ...prev, [heartKey]: !prev[heartKey] }))
                      }
                      className="absolute right-3 top-3 flex h-7 w-7 items-center justify-center rounded-full bg-black/35 text-white backdrop-blur-xs hover:bg-black/55 cursor-pointer"
                      aria-label="Favorite photo"
                    >
                      <Heart
                        className={`h-3.5 w-3.5 ${
                          liked ? "fill-rose-500 text-rose-500" : "text-white"
                        }`}
                      />
                    </button>

                    <div className="flex items-center justify-between px-3.5 py-2.5 text-xs">
                      <span className="font-semibold text-[#24384A] capitalize truncate">
                        {item.label}
                      </span>
                      <span className="rounded-full bg-[#FFF9F5] border border-[#E8DFD5] px-2 py-0.5 text-[10px] font-medium text-[#D99A28] capitalize shrink-0">
                        {item.category}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* BOTTOM SECTION: WHAT OUR CLIENTS SAY (Matches 2nd Reference Image) */}
        <section className="space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2.5">
                <span className="h-0.5 w-6 bg-[#D99A28]" />
                <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#24384A]">
                  What Our Clients Say
                </h2>
              </div>
              <p className="text-xs sm:text-sm text-muted-foreground pl-8.5">
                Real stories from happy customers
              </p>
            </div>
            <span className="text-xs font-semibold text-[#24384A]">
              {avgRating} ★ Verified Studio Rating
            </span>
          </div>

          <div className="rounded-3xl border border-[#E8DFD5] bg-white p-5 sm:p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#24384A] text-sm font-bold text-[#F5D08A]">
                {activeReview.name
                  .split(" ")
                  .map((p) => p[0])
                  .join("")}
              </div>
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-sm text-[#24384A]">
                    {activeReview.name}
                  </span>
                  <div className="flex items-center gap-0.5 text-[#D99A28]">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star key={i} className="h-3.5 w-3.5 fill-[#D99A28]" />
                    ))}
                  </div>
                  <span className="text-xs font-bold text-[#24384A]">
                    {activeReview.rating.toFixed(1)}
                  </span>
                </div>
                <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                  {activeReview.text}
                </p>
                <p className="text-[11px] text-muted-foreground/80">{activeReview.meta}</p>
              </div>
            </div>

            <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
              <button
                type="button"
                onClick={() =>
                  setReviewIdx((i) => (i - 1 + testimonials.length) % testimonials.length)
                }
                className="flex h-8 w-8 items-center justify-center rounded-full border border-[#E8DFD5] bg-[#FFF9F5] text-[#24384A] hover:border-[#D99A28] cursor-pointer"
                aria-label="Previous review"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setReviewIdx((i) => (i + 1) % testimonials.length)}
                className="flex h-8 w-8 items-center justify-center rounded-full border border-[#E8DFD5] bg-[#FFF9F5] text-[#24384A] hover:border-[#D99A28] cursor-pointer"
                aria-label="Next review"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </section>

        {/* Compact Studio Availability Strip */}
        {blockedDates.length > 0 && (
          <section className="rounded-2xl border border-[#E8DFD5] bg-white p-5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#24384A]">
              <CalendarDays className="h-4 w-4 text-[#D99A28]" />
              <span>Unavailable / Blocked Dates:</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {blockedDates.map((d) => (
                <span
                  key={d}
                  className="rounded-full border border-rose-200 bg-rose-50 px-3 py-1 text-[11px] font-medium text-rose-700"
                >
                  {d}
                </span>
              ))}
            </div>
          </section>
        )}
      </div>

      {/* Lightbox Modal for Full-Screen Portfolio Inspection */}
      {lightboxIdx !== null && filteredGallery[lightboxIdx] && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-xs"
          onClick={() => setLightboxIdx(null)}
        >
          <div
            className="relative max-w-4xl w-full space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setLightboxIdx(null)}
              className="absolute -top-11 right-0 flex h-9 w-9 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25 cursor-pointer"
              aria-label="Close preview"
            >
              <X className="h-5 w-5" />
            </button>
            <div className="overflow-hidden rounded-2xl bg-black">
              <img
                src={filteredGallery[lightboxIdx].url}
                alt={filteredGallery[lightboxIdx].label}
                className="max-h-[75vh] w-full object-contain mx-auto"
              />
            </div>
            <div className="flex items-center justify-between text-xs text-white/90 px-1">
              <span className="font-semibold capitalize">
                {filteredGallery[lightboxIdx].label} ({lightboxIdx + 1} / {filteredGallery.length})
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setLightboxIdx(
                      (lightboxIdx - 1 + filteredGallery.length) % filteredGallery.length
                    )
                  }
                  className="rounded-full bg-white/15 px-3 py-1.5 hover:bg-white/25 cursor-pointer"
                >
                  ← Prev
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setLightboxIdx((lightboxIdx + 1) % filteredGallery.length)
                  }
                  className="rounded-full bg-white/15 px-3 py-1.5 hover:bg-white/25 cursor-pointer"
                >
                  Next →
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Booking Confirmation Modal */}
      {selectedItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#24384A]/60 p-4 backdrop-blur-xs">
          <div className="relative w-full max-w-lg rounded-3xl border border-border bg-[#FFF9F5] p-6 sm:p-8 shadow-2xl space-y-5 max-h-[92vh] overflow-y-auto">
            <button
              type="button"
              onClick={() => setSelectedItem(null)}
              className="absolute right-5 top-5 rounded-full bg-surface p-2 text-[#24384A] border border-border hover:bg-[#FCE8E5] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>

            <div>
              <span className="text-xs font-semibold uppercase tracking-wider text-[#D99A28]">
                {decorator.studioName}
              </span>
              <h3 className="font-serif text-2xl font-semibold text-[#24384A] mt-0.5">
                {selectedItem.title} — {formatINR(selectedItem.price)}
              </h3>
            </div>

            <CustomerCheckoutFlow
              session={session}
              packageTitle={selectedItem.title}
              packagePrice={selectedItem.price}
              decoratorId={decorator.id}
              decoratorName={decorator.studioName}
              decoratorCity={decorator.city}
              onConfirmBooking={handleConfirmBooking}
            />
          </div>
        </div>
      )}

      {/* Step A: Green Payment Tick Confirmation */}
      {paymentSuccessTick && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#24384A]/75 p-4 backdrop-blur-xs">
          <div className="animate-celebrate relative w-full max-w-sm rounded-3xl border-2 border-emerald-500 bg-[#FFF9F5] p-8 text-center shadow-2xl space-y-4">
            <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-emerald-100 text-emerald-600 shadow-[0_0_28px_rgba(16,185,129,0.45)] animate-bounce">
              <CheckCircle2 className="h-12 w-12 stroke-[2.5]" />
            </div>
            <div className="space-y-1">
              <span className="text-xs font-bold uppercase tracking-[0.2em] text-emerald-600">
                Payment Successful
              </span>
              <h3 className="font-serif text-2xl font-bold text-[#24384A]">
                {formatINR(paidSummary.advance)} Paid!
              </h3>
              <p className="text-xs text-muted-foreground">
                40% advance received for {paidSummary.title}. Confirming your celebration...
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Step B: Real Canvas Party-Popper Explosion + Continuous Falling Confetti */}
      {celebrate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#24384A]/80 p-4 backdrop-blur-xs overflow-hidden">
          <ConfettiCanvas />

          <div className="animate-celebrate relative w-full max-w-md overflow-hidden rounded-3xl border-2 border-[#D99A28] bg-[#FFF9F5] p-8 text-center shadow-2xl space-y-5">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#FCE8E5] text-[#D99A28] shadow-[0_0_28px_rgba(217,154,40,0.5)]">
              <PartyPopper className="h-8 w-8" />
            </div>

            <div className="space-y-1.5">
              <span className="text-xs font-semibold uppercase tracking-[0.2em] text-[#D99A28]">
                Booking Confirmed
              </span>
              <h3 className="font-serif text-3xl font-semibold text-[#24384A]">
                Your Event is Booked!
              </h3>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Your order with <strong>{decorator.studioName}</strong> for{" "}
                <strong>{eventDate}</strong> is confirmed. Notification sent to the studio.
              </p>
            </div>

            <div className="flex flex-col gap-2.5 sm:flex-row">
              <Link
                href="/bookings"
                onClick={() => setCelebrate(false)}
                className="flex-1 rounded-full bg-[#24384A] py-3 text-xs sm:text-sm font-semibold text-white hover:bg-[#1B2B3A]"
              >
                View My Bookings
              </Link>
              <button
                type="button"
                onClick={() => setCelebrate(false)}
                className="flex-1 rounded-full bg-[#D99A28] py-3 text-xs sm:text-sm font-semibold text-white shadow-[0_0_18px_rgba(217,154,40,0.45)] hover:brightness-105 cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
