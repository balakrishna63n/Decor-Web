"use client";

import { use, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Check,
  PartyPopper,
  ShieldCheck,
  Star,
} from "lucide-react";
import { formatINR } from "../../../data/marketplace";
import { useEventContext } from "../../../components/EventContext";
import ConfettiCanvas from "../../../components/ConfettiCanvas";
import CustomerCheckoutFlow from "../../../components/CustomerCheckoutFlow";

export default function DecorationDetailPage({
  params,
}: {
  params: Promise<{ slug: string; id: string }>;
}) {
  const { slug, id } = use(params);
  const {
    packages,
    decoratorsList,
    session,
    registerCustomer,
    placeDecoratorOrder,
  } = useEventContext();

  const item = packages.find((p) => p.id === id) || packages[0];
  const approvedDecorators = decoratorsList.filter((d) => d.status === "Approved");

  const [selectedDecoratorId, setSelectedDecoratorId] = useState(
    (item?.decoratorId && approvedDecorators.some((d) => d.id === item.decoratorId)
      ? item.decoratorId
      : approvedDecorators[0]?.id) || ""
  );
  const [eventDate, setEventDate] = useState("2026-12-22");
  const [venue, setVenue] = useState("");
  const [custName, setCustName] = useState("");
  const [custPhone, setCustPhone] = useState("");
  const [custEmail, setCustEmail] = useState("");
  const [custPassword, setCustPassword] = useState("");
  const [custCity, setCustCity] = useState("Chennai");
  const [celebrate, setCelebrate] = useState(false);

  if (!item) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-20 text-center space-y-4">
        <h1 className="font-serif text-3xl font-semibold text-[#24384A]">
          Decoration not found
        </h1>
        <Link
          href={`/occasions/${slug}`}
          className="inline-block rounded-full bg-[#24384A] px-6 py-2.5 text-sm font-semibold text-white"
        >
          Back
        </Link>
      </div>
    );
  }

  const selectedDecorator = approvedDecorators.find(
    (d) => d.id === selectedDecoratorId
  );

  const handleConfirm = async (details: {
    eventDate: string;
    venue: string;
    phone: string;
  }) => {
    if (!session || session.role !== "customer") return;
    if (!selectedDecorator) return;

    setEventDate(details.eventDate);
    await placeDecoratorOrder({
      decoratorId: selectedDecorator.id,
      decoratorName: selectedDecorator.studioName,
      customerId: session.id,
      customerName: session.name,
      customerEmail: session.email,
      customerPhone: details.phone,
      packageId: item.id,
      packageTitle: item.title,
      category: item.category,
      totalAmount: item.price,
      eventDate: details.eventDate,
      venue: details.venue,
    });

    setCelebrate(true);
  };

  return (
    <div className="mx-auto max-w-6xl px-4 pb-20 pt-8 sm:px-6 lg:px-8 space-y-8">
      <Link
        href={`/occasions/${slug}`}
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#24384A]/75 hover:text-[#D99A28]"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> Back to Occasion
      </Link>

      {/* FNP-Style 2-Column Product Detail */}
      <div className="grid gap-10 lg:grid-cols-12 items-start">
        {/* Left: Large Product Photo & Inclusions */}
        <div className="lg:col-span-6 space-y-5">
          <div className="overflow-hidden rounded-none border border-border bg-[#FCE8E5] shadow-sm aspect-[4/3]">
            <img
              src={item.image}
              alt={item.title}
              className="h-full w-full object-cover"
            />
          </div>

          <div className="rounded-none border border-border bg-surface p-5 space-y-3">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[#D99A28]">
              What&apos;s Included
            </h2>
            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs text-[#24384A]">
              {(Array.isArray(item.includes) && item.includes.length > 0
                ? item.includes
                : Array.isArray((item as unknown as { additionalServices?: string[] }).additionalServices) &&
                  (item as unknown as { additionalServices?: string[] }).additionalServices!.length > 0
                ? (item as unknown as { additionalServices: string[] }).additionalServices
                : [
                    "Custom floral & backdrop setup",
                    "Professional on-site installation",
                    "Timely post-event teardown",
                  ]
              ).map((inc) => (
                <li key={inc} className="flex items-center gap-2">
                  <Check className="h-3.5 w-3.5 text-[#D99A28] shrink-0" />
                  <span>{inc}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Right: Price, Decorator Selection & Booking Form */}
        <div className="lg:col-span-6 rounded-none border border-border bg-surface p-6 sm:p-8 shadow-xs space-y-6">
          <div className="space-y-2 border-b border-border pb-5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#D99A28]">
                {item.category}
              </span>
              <span className="inline-flex items-center gap-1 bg-[#FCE8E5] px-2.5 py-0.5 text-xs font-semibold text-[#D99A28]">
                <Star className="h-3 w-3 fill-[#D99A28] text-[#D99A28]" />
                {item.rating ?? "4.9"}
              </span>
            </div>

            <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#24384A]">
              {item.title}
            </h1>

            <p className="font-serif text-3xl font-bold text-[#D99A28]">
              {formatINR(item.price)}
            </p>
          </div>

          <CustomerCheckoutFlow
            session={session}
            packageTitle={item.title}
            packagePrice={item.price}
            decoratorId={selectedDecoratorId}
            decoratorName={selectedDecorator?.studioName || "Verified Studio"}
            decoratorCity={selectedDecorator?.city || "Chennai"}
            decorators={approvedDecorators}
            selectedDecoratorId={selectedDecoratorId}
            onSelectDecoratorId={setSelectedDecoratorId}
            onConfirmBooking={handleConfirm}
          />
        </div>
      </div>

      {/* Real Canvas Party-Popper Explosion + Continuous Falling Confetti */}
      {celebrate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#24384A]/80 p-4 backdrop-blur-xs overflow-hidden">
          <ConfettiCanvas />

          <div className="animate-celebrate relative w-full max-w-md rounded-none border-2 border-[#D99A28] bg-[#FFF9F5] p-8 text-center shadow-2xl space-y-5">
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
                Booked <strong>{item.title}</strong> with{" "}
                <strong>{selectedDecorator?.studioName}</strong> for{" "}
                <strong>{eventDate}</strong>.
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                setCelebrate(false);
                window.location.assign("/");
              }}
              className="w-full rounded-none bg-[#D99A28] py-3 text-sm font-semibold text-white hover:brightness-105 cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
