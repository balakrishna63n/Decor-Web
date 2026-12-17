"use client";

import { use, useState } from "react";
import Link from "next/link";
import { ArrowLeft, PartyPopper, Sparkles, Star, X } from "lucide-react";
import { CATEGORIES, formatINR } from "../../data/marketplace";
import { useEventContext } from "../../components/EventContext";

export default function OccasionPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = use(params);
  const { packages, session, registerCustomer, placeDecoratorOrder } =
    useEventContext();

  const categoryMeta = CATEGORIES.find((c) => c.id === slug);
  const title = categoryMeta?.label || "All Decorations";

  const items =
    slug === "all"
      ? packages
      : packages.filter((p) => p.category === slug);

  const [selectedPkg, setSelectedPkg] = useState<{
    id: string;
    title: string;
    price: number;
    decoratorId: string;
    decoratorName: string;
  } | null>(null);
  const [celebrate, setCelebrate] = useState(false);

  const [custName, setCustName] = useState("");
  const [custPhone, setCustPhone] = useState("");
  const [custEmail, setCustEmail] = useState("");
  const [custPassword, setCustPassword] = useState("");
  const [custCity, setCustCity] = useState("Chennai");
  const [eventDate, setEventDate] = useState("2026-12-22");
  const [venue, setVenue] = useState("");

  const handleBook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPkg) return;

    let customerName = session?.name || custName;
    let customerPhone = custPhone || "+91 98400 00000";

    if (!session || session.role !== "customer") {
      const created = await registerCustomer({
        name: custName,
        email: custEmail,
        password: custPassword,
        phone: custPhone,
        city: custCity,
        eventInterest: selectedPkg.title,
      });
      customerName = created.name;
      customerPhone = created.phone;
    }

    await placeDecoratorOrder({
      decoratorId: selectedPkg.decoratorId,
      decoratorName: selectedPkg.decoratorName,
      customerName,
      customerPhone,
      eventDate,
      venue: venue || `${custCity} Venue`,
    });

    setSelectedPkg(null);
    setCelebrate(true);
  };

  return (
    <div className="mx-auto max-w-7xl px-4 pb-20 pt-8 sm:px-6 lg:px-8 space-y-8">
      {/* Clean Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-5">
        <div className="space-y-1.5">
          <Link
            href="/#collections"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#24384A]/75 hover:text-[#D99A28]"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Occasions
          </Link>
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#24384A]">
            {title}
          </h1>
        </div>

        <Link
          href="/rfq"
          className="inline-flex items-center gap-2 rounded-full bg-[#24384A] px-5 py-2.5 text-xs sm:text-sm font-semibold text-white hover:bg-[#1B2B3A]"
        >
          <Sparkles className="h-4 w-4 text-[#D99A28]" />
          Customize Design
        </Link>
      </div>

      {/* FNP-Style Clean Product Grid */}
      <div className="grid gap-5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
        {items.map((item, idx) => (
          <div
            key={item.id}
            style={{ animationDelay: `${idx * 70}ms` }}
            className="animate-fade-up group flex flex-col overflow-hidden rounded-none border border-border bg-surface shadow-xs transition-all duration-300 hover:-translate-y-1.5 hover:border-[#D99A28] hover:shadow-lg"
          >
            <div className="h-48 overflow-hidden bg-[#FCE8E5]">
              <img
                src={item.image}
                alt={item.title}
                className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
              />
            </div>

            <div className="flex flex-1 flex-col justify-between p-4 gap-3">
              <div className="space-y-1">
                <div className="flex items-start justify-between gap-2">
                  <h2 className="font-semibold text-sm text-[#24384A]">
                    {item.title}
                  </h2>
                  <span className="inline-flex items-center gap-1 bg-[#FCE8E5] px-2 py-0.5 text-[11px] font-semibold text-[#D99A28] shrink-0">
                    <Star className="h-3 w-3 fill-[#D99A28] text-[#D99A28]" />
                    {item.rating}
                  </span>
                </div>
                <p className="font-serif text-xl font-bold text-[#D99A28]">
                  {formatINR(item.price)}
                </p>
              </div>

              <Link
                href={`/occasions/${slug}/${item.id}`}
                className="block w-full rounded-none bg-[#D99A28] py-2.5 text-center text-xs font-semibold text-white shadow-[0_0_16px_rgba(217,154,40,0.4)] transition-all hover:brightness-105 hover:shadow-[0_0_24px_rgba(217,154,40,0.65)]"
              >
                Book Now
              </Link>
            </div>
          </div>
        ))}
      </div>

      {/* Booking Modal */}
      {selectedPkg && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#24384A]/60 p-4 backdrop-blur-xs">
          <div className="relative w-full max-w-lg rounded-3xl border border-border bg-[#FFF9F5] p-6 sm:p-8 shadow-2xl space-y-5">
            <button
              type="button"
              onClick={() => setSelectedPkg(null)}
              className="absolute right-5 top-5 rounded-full bg-surface p-2 text-[#24384A] border border-border hover:bg-[#FCE8E5] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>

            <div>
              <span className="text-xs font-semibold uppercase tracking-wider text-[#D99A28]">
                {selectedPkg.decoratorName}
              </span>
              <h3 className="font-serif text-2xl font-semibold text-[#24384A] mt-0.5">
                {selectedPkg.title} — {formatINR(selectedPkg.price)}
              </h3>
            </div>

            <form onSubmit={handleBook} className="space-y-3.5">
              {(!session || session.role !== "customer") && (
                <div className="grid gap-3 sm:grid-cols-2">
                  <input
                    type="text"
                    value={custName}
                    onChange={(e) => setCustName(e.target.value)}
                    placeholder="Your Name"
                    className="h-10 rounded-xl border border-border bg-white px-3 text-sm outline-none"
                    required
                  />
                  <input
                    type="tel"
                    value={custPhone}
                    onChange={(e) => setCustPhone(e.target.value)}
                    placeholder="Phone Number"
                    className="h-10 rounded-xl border border-border bg-white px-3 text-sm outline-none"
                    required
                  />
                  <input
                    type="email"
                    value={custEmail}
                    onChange={(e) => setCustEmail(e.target.value)}
                    placeholder="Email ID"
                    className="h-10 rounded-xl border border-border bg-white px-3 text-sm outline-none"
                    required
                  />
                  <input
                    type="password"
                    value={custPassword}
                    onChange={(e) => setCustPassword(e.target.value)}
                    placeholder="Create Password"
                    className="h-10 rounded-xl border border-border bg-white px-3 text-sm outline-none"
                    required
                  />
                  <input
                    type="text"
                    value={custCity}
                    onChange={(e) => setCustCity(e.target.value)}
                    placeholder="City"
                    className="h-10 rounded-xl border border-border bg-white px-3 text-sm outline-none sm:col-span-2"
                    required
                  />
                </div>
              )}

              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  type="date"
                  value={eventDate}
                  onChange={(e) => setEventDate(e.target.value)}
                  className="h-10 rounded-xl border border-border bg-white px-3 text-sm outline-none"
                  required
                />
                <input
                  type="text"
                  value={venue}
                  onChange={(e) => setVenue(e.target.value)}
                  placeholder="Event Venue / Hall"
                  className="h-10 rounded-xl border border-border bg-white px-3 text-sm outline-none"
                  required
                />
              </div>

              <button
                type="submit"
                className="w-full rounded-full bg-[#D99A28] py-3 text-sm font-semibold text-white shadow-[0_0_18px_rgba(217,154,40,0.45)] hover:brightness-105 cursor-pointer"
              >
                Confirm Booking
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Confetti Celebration Pop-up */}
      {celebrate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#24384A]/65 p-4 backdrop-blur-xs overflow-hidden">
          <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden">
            {Array.from({ length: 24 }).map((_, idx) => (
              <span
                key={idx}
                className="absolute top-0 h-3 w-2 rounded-xs animate-bounce"
                style={{
                  left: `${(idx * 4.2) % 100}%`,
                  top: `${(idx * 13) % 75}%`,
                  backgroundColor:
                    idx % 3 === 0 ? "#D99A28" : idx % 3 === 1 ? "#FCE8E5" : "#FFF9F5",
                  transform: `rotate(${idx * 35}deg)`,
                  animationDuration: `${0.9 + (idx % 4) * 0.25}s`,
                }}
              />
            ))}
          </div>

          <div className="animate-celebrate relative w-full max-w-md overflow-hidden rounded-3xl border-2 border-[#D99A28] bg-[#FFF9F5] p-8 text-center shadow-2xl space-y-5">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#FCE8E5] text-[#D99A28]">
              <PartyPopper className="h-8 w-8" />
            </div>

            <div className="space-y-1.5">
              <span className="text-xs font-semibold uppercase tracking-[0.2em] text-[#D99A28]">
                Booking Confirmed
              </span>
              <h3 className="font-serif text-3xl font-semibold text-[#24384A]">
                Your Event is Booked!
              </h3>
              <p className="text-xs text-muted-foreground">
                Order confirmed for <strong>{eventDate}</strong>. Notification sent to the decorator.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setCelebrate(false)}
              className="w-full rounded-full bg-[#D99A28] py-3 text-sm font-semibold text-white hover:brightness-105 cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
