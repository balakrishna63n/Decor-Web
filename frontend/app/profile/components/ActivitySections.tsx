"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Bookmark,
  CalendarDays,
  CheckCircle2,
  CreditCard,
  FileText,
  Heart,
  MapPin,
  MessageSquareQuote,
  PackageCheck,
  RefreshCw,
  Send,
  Star,
  Trash2,
} from "lucide-react";
import { formatINR } from "../../data/marketplace";
import {
  DecoratorProfile,
  StoredBooking,
  WorkflowStage,
} from "../../components/EventContext";
import { CustomerRfq, DecoratorQuote } from "../types";

const WORKFLOW_STAGES: WorkflowStage[] = [
  "Booking Confirmed",
  "Prepare Event",
  "GPS Check-in",
  "Upload Photos",
  "Customer Sign-Off",
  "Remaining 60% Payment Settlement",
  "Teardown",
];

/* -------------------------------------------------------------------------- */
/* 1. MY BOOKINGS                                                             */
/* -------------------------------------------------------------------------- */
export function MyBookingsView({
  bookings,
  loading,
  onSignOff,
}: {
  bookings: StoredBooking[];
  loading: boolean;
  onSignOff: (bookingId: string) => void;
}) {
  const [filterTab, setFilterTab] = useState<"all" | "active" | "completed">("all");

  const filteredBookings = useMemo(() => {
    if (filterTab === "all") return bookings;
    return bookings.filter((b) => {
      const isCompleted = b.workflowStage === "Teardown" || Boolean(b.settled60);
      return filterTab === "completed" ? isCompleted : !isCompleted;
    });
  }, [bookings, filterTab]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-serif text-xl sm:text-2xl font-semibold text-[#24384A]">
            My Bookings
          </h2>
          <p className="text-xs text-muted-foreground">
            Track live event setup stages, advance payments, and milestone sign-offs.
          </p>
        </div>

        {bookings.length > 0 && (
          <div className="flex items-center gap-1.5">
            {(
              [
                { key: "all", label: "All" },
                { key: "active", label: "Active" },
                { key: "completed", label: "Completed" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setFilterTab(tab.key)}
                className={`rounded-full px-3.5 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                  filterTab === tab.key
                    ? "bg-[#24384A] text-white"
                    : "border border-border bg-surface text-muted-foreground hover:text-[#24384A]"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {loading ? (
        <div className="rounded-3xl border border-border bg-surface p-8 text-center text-xs text-muted-foreground">
          Loading bookings...
        </div>
      ) : filteredBookings.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-border bg-surface p-10 text-center space-y-3">
          <PackageCheck className="mx-auto h-8 w-8 text-[#D99A28]/70" />
          <p className="font-serif text-lg font-semibold text-[#24384A]">
            No bookings found
          </p>
          <p className="text-xs text-muted-foreground max-w-sm mx-auto">
            Explore curated decor packages or request custom quotations from verified studios.
          </p>
          <Link
            href="/#collections"
            className="inline-flex items-center gap-1.5 rounded-full bg-[#D99A28] px-5 py-2 text-xs font-semibold text-white hover:brightness-105"
          >
            Explore Packages
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filteredBookings.map((b) => {
            const total = Number(b.totalAmount) || 0;
            const adv40 = b.advanceAmount ?? Math.round(total * 0.4);
            const rem60 = b.remainingAmount ?? total - adv40;
            const currentStage = b.workflowStage || "Booking Confirmed";
            const stageIdx = Math.max(0, WORKFLOW_STAGES.indexOf(currentStage));
            const progressPct = Math.round(((stageIdx + 1) / WORKFLOW_STAGES.length) * 100);

            return (
              <div
                key={b.id}
                className="flex flex-col justify-between rounded-3xl border border-border bg-surface p-5 shadow-xs space-y-4 transition-all hover:border-[#24384A]/25"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="inline-block rounded bg-[#FFF9F5] border border-border px-2 py-0.5 text-[10px] font-mono font-semibold text-muted-foreground">
                        {b.id}
                      </span>
                      <h3 className="mt-1 font-serif text-lg font-semibold text-[#24384A]">
                        {b.eventTitle}
                      </h3>
                      <p className="text-xs font-medium text-[#D99A28]">{b.decoratorName}</p>
                    </div>
                    <span className="shrink-0 rounded-full bg-[#FDF5E8] border border-[#E8BC60]/50 px-2.5 py-0.5 text-[10px] font-semibold text-[#24384A]">
                      {currentStage}
                    </span>
                  </div>

                  <div className="space-y-1 text-xs text-muted-foreground border-t border-border pt-2.5">
                    <p className="flex items-center gap-1.5">
                      <CalendarDays className="h-3.5 w-3.5 text-[#D99A28] shrink-0" />
                      <span>{b.eventDate || b.date}</span>
                    </p>
                    <p className="flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5 text-[#D99A28] shrink-0" />
                      <span className="truncate">{b.venue}</span>
                    </p>
                  </div>

                  {total > 0 && (
                    <div className="rounded-xl border border-border bg-[#FFF9F5] p-3 text-xs space-y-1">
                      <div className="flex justify-between">
                        <span className="text-muted-foreground flex items-center gap-1">
                          <CreditCard className="h-3 w-3 text-[#D99A28]" />
                          40% Advance
                        </span>
                        <span className="font-semibold text-emerald-700">
                          {formatINR(adv40)}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">
                          60% Balance {b.settled60 ? "(Settled)" : ""}
                        </span>
                        <span className="font-semibold text-[#24384A]">{formatINR(rem60)}</span>
                      </div>
                      <div className="flex justify-between border-t border-border pt-1 font-bold text-[#24384A]">
                        <span>Total</span>
                        <span className="text-[#D99A28]">{formatINR(total)}</span>
                      </div>
                    </div>
                  )}

                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px]">
                      <span className="text-[#24384A] font-medium">
                        Step {stageIdx + 1}/{WORKFLOW_STAGES.length}
                      </span>
                      <span className="font-semibold text-[#D99A28]">{progressPct}%</span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#FFF9F5] border border-border">
                      <div
                        className="h-full rounded-full bg-[#D99A28] transition-all"
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <Link
                    href="/tracking"
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full border border-border bg-white py-2 px-3 text-xs font-semibold text-[#24384A] hover:border-[#24384A]"
                  >
                    Track Setup
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                  {currentStage === "Upload Photos" && (
                    <button
                      type="button"
                      onClick={() => onSignOff(b.id)}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-[#24384A] py-2 px-3 text-xs font-semibold text-white cursor-pointer hover:bg-[#1B2B3A]"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5 text-[#D99A28]" />
                      Sign-Off
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 2. MY QUOTATIONS (SENT REQUESTS + DECORATOR REPLIES)                       */
/* -------------------------------------------------------------------------- */
export function MyQuotationsView({
  rfqs,
  replies,
  loading,
  refreshing,
  acceptingQuoteId,
  onRefresh,
  onAcceptQuote,
}: {
  rfqs: CustomerRfq[];
  replies: { rfq: CustomerRfq; quote: DecoratorQuote }[];
  loading: boolean;
  refreshing: boolean;
  acceptingQuoteId: string | null;
  onRefresh: () => void;
  onAcceptQuote: (rfq: CustomerRfq, quote: DecoratorQuote) => void;
}) {
  const [subTab, setSubTab] = useState<"quotes" | "requests">(
    replies.length > 0 ? "quotes" : "requests"
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-serif text-xl sm:text-2xl font-semibold text-[#24384A]">
            My Quotations &amp; Requests
          </h2>
          <p className="text-xs text-muted-foreground">
            Compare custom quotes from decorators and manage your submitted requests.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onRefresh}
            disabled={refreshing}
            className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-4 py-1.5 text-xs font-semibold text-[#24384A] hover:border-[#D99A28] disabled:opacity-60 cursor-pointer"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 text-[#D99A28] ${refreshing ? "animate-spin" : ""}`}
            />
            {refreshing ? "Refreshing..." : "Refresh"}
          </button>
          <Link
            href="/rfq"
            className="inline-flex items-center gap-1.5 rounded-full bg-[#24384A] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#1B2B3A]"
          >
            <Send className="h-3.5 w-3.5 text-[#E8BC60]" />
            New Request
          </Link>
        </div>
      </div>

      {/* Sub-tabs */}
      <div className="flex items-center gap-2 border-b border-border pb-3">
        <button
          type="button"
          onClick={() => setSubTab("quotes")}
          className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
            subTab === "quotes"
              ? "bg-[#24384A] text-white"
              : "border border-border bg-surface text-[#24384A] hover:bg-[#FFF9F5]"
          }`}
        >
          Decorator Quotations ({replies.length})
        </button>
        <button
          type="button"
          onClick={() => setSubTab("requests")}
          className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
            subTab === "requests"
              ? "bg-[#24384A] text-white"
              : "border border-border bg-surface text-[#24384A] hover:bg-[#FFF9F5]"
          }`}
        >
          Sent Requests ({rfqs.length})
        </button>
      </div>

      {loading ? (
        <div className="rounded-3xl border border-border bg-surface p-8 text-center text-xs text-muted-foreground">
          Loading quotations...
        </div>
      ) : subTab === "quotes" ? (
        replies.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-border bg-surface p-10 text-center space-y-2">
            <MessageSquareQuote className="mx-auto h-8 w-8 text-[#D99A28]/70" />
            <p className="font-serif text-lg font-semibold text-[#24384A]">
              No decorator quotations yet
            </p>
            <p className="text-xs text-muted-foreground">
              Once decorators respond to your custom requests, their quotes will appear here.
            </p>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {replies.map(({ rfq, quote }) => {
              const isAccepted = quote.status === "Accepted";
              return (
                <div
                  key={quote.id}
                  className={`flex flex-col justify-between rounded-3xl border p-5 shadow-xs space-y-4 ${
                    isAccepted
                      ? "border-emerald-300 bg-emerald-50/30"
                      : "border-border bg-surface"
                  }`}
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="rounded bg-[#FFF9F5] border border-border px-2 py-0.5 text-[10px] font-mono font-semibold text-muted-foreground">
                          {rfq.id} • {rfq.eventCategory || rfq.eventType}
                        </span>
                        <h3 className="mt-1.5 text-base font-semibold text-[#24384A]">
                          {quote.decoratorName || quote.decoratorId}
                        </h3>
                        {quote.decoratorCity && (
                          <p className="text-[11px] text-muted-foreground">{quote.decoratorCity}</p>
                        )}
                      </div>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                          isAccepted
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-[#FDF5E8] text-[#B87E1A]"
                        }`}
                      >
                        {quote.status || "Submitted"}
                      </span>
                    </div>

                    {quote.replyMessage && (
                      <div className="rounded-xl bg-[#FFF9F5] border border-border/70 p-3 text-xs text-[#24384A] leading-relaxed">
                        {quote.replyMessage}
                      </div>
                    )}

                    <div className="rounded-xl border border-border/80 bg-[#FFF9F5]/60 p-3 text-xs space-y-1">
                      {typeof quote.materialCost === "number" && (
                        <div className="flex justify-between text-muted-foreground">
                          <span>Material</span>
                          <span>{formatINR(quote.materialCost)}</span>
                        </div>
                      )}
                      {typeof quote.labourCost === "number" && (
                        <div className="flex justify-between text-muted-foreground">
                          <span>Labour</span>
                          <span>{formatINR(quote.labourCost)}</span>
                        </div>
                      )}
                      {typeof quote.transportCost === "number" && (
                        <div className="flex justify-between text-muted-foreground">
                          <span>Transport</span>
                          <span>{formatINR(quote.transportCost)}</span>
                        </div>
                      )}
                      {typeof quote.taxes === "number" && (
                        <div className="flex justify-between text-muted-foreground">
                          <span>Taxes</span>
                          <span>{formatINR(quote.taxes)}</span>
                        </div>
                      )}
                      <div className="flex justify-between border-t border-border pt-1.5 font-bold text-[#24384A]">
                        <span>Total Quotation</span>
                        <span className="text-[#D99A28]">{formatINR(quote.total)}</span>
                      </div>
                    </div>
                  </div>

                  {!isAccepted && rfq.status !== "Accepted" && (
                    <button
                      type="button"
                      disabled={acceptingQuoteId === quote.id}
                      onClick={() => onAcceptQuote(rfq, quote)}
                      className="w-full rounded-full bg-[#24384A] py-2.5 text-xs font-semibold text-white hover:bg-[#1B2B3A] disabled:opacity-60 cursor-pointer"
                    >
                      {acceptingQuoteId === quote.id ? "Accepting..." : "Accept Quotation & Book"}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )
      ) : rfqs.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-border bg-surface p-10 text-center space-y-3">
          <FileText className="mx-auto h-8 w-8 text-[#D99A28]/70" />
          <p className="font-serif text-lg font-semibold text-[#24384A]">No requests sent yet</p>
          <Link
            href="/rfq"
            className="inline-flex items-center gap-1.5 rounded-full bg-[#D99A28] px-5 py-2 text-xs font-semibold text-white"
          >
            Send Custom Request
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {rfqs.map((r) => {
            const budgetLabel =
              r.minBudget || r.maxBudget
                ? `${formatINR(r.minBudget || 0)} – ${formatINR(r.maxBudget || r.minBudget || 0)}`
                : r.budget
                ? formatINR(r.budget)
                : "Flexible";

            return (
              <div
                key={r.id}
                className="rounded-3xl border border-border bg-surface p-5 shadow-xs space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="rounded bg-[#FFF9F5] border border-border px-2 py-0.5 text-[10px] font-mono font-semibold text-muted-foreground">
                        {r.id}
                      </span>
                      <span className="rounded-full bg-[#FDF5E8] border border-[#E8BC60]/50 px-2.5 py-0.5 text-[10px] font-semibold text-[#24384A]">
                        {r.status || "Submitted"}
                      </span>
                    </div>
                    <h3 className="mt-1.5 font-serif text-lg font-semibold text-[#24384A]">
                      {r.eventCategory || r.eventType || "Custom Event"}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSubTab("quotes")}
                    className="rounded-full border border-border bg-[#FFF9F5] px-3 py-1 text-[11px] font-semibold text-[#24384A] hover:border-[#D99A28] cursor-pointer"
                  >
                    {r.quotes?.length || 0} Quotes
                  </button>
                </div>

                <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                  <span className="inline-flex items-center gap-1">
                    <CalendarDays className="h-3.5 w-3.5 text-[#D99A28]" />
                    {r.eventDate} {r.eventTime ? `• ${r.eventTime}` : ""}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-[#D99A28]" />
                    {[r.venueName, r.city, r.pincode].filter(Boolean).join(", ")}
                  </span>
                  {r.dimensions && <span>{r.dimensions}</span>}
                  <span>Budget: {budgetLabel}</span>
                </div>

                {r.requirements && (
                  <p className="rounded-xl bg-[#FFF9F5] border border-border/70 px-3.5 py-2.5 text-xs text-[#24384A]">
                    {r.requirements}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 3. SAVED DECORATORS                                                        */
/* -------------------------------------------------------------------------- */
export function SavedDecoratorsView({
  savedIds,
  decorators,
  onRemoveSaved,
}: {
  savedIds: string[];
  decorators: DecoratorProfile[];
  onRemoveSaved: (decoratorId: string) => Promise<void>;
}) {
  const savedDecorators = useMemo(() => {
    const idSet = new Set(savedIds);
    return decorators.filter((d) => idSet.has(d.id));
  }, [savedIds, decorators]);

  return (
    <div className="rounded-3xl border border-border bg-surface p-5 sm:p-7 shadow-xs space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
        <div>
          <h2 className="font-serif text-xl sm:text-2xl font-semibold text-[#24384A]">
            Saved Decorators
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            Studios you have bookmarked for upcoming celebrations.
          </p>
        </div>
        <Link
          href="/#decorators"
          className="inline-flex items-center gap-1.5 rounded-full border border-border bg-[#FFF9F5] px-4 py-2 text-xs font-semibold text-[#24384A] hover:border-[#D99A28]"
        >
          Browse Decorators
          <ArrowRight className="h-3.5 w-3.5 text-[#D99A28]" />
        </Link>
      </div>

      {savedDecorators.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-[#FFF9F5]/60 p-10 text-center space-y-3">
          <Heart className="mx-auto h-8 w-8 text-[#D99A28]/70" />
          <p className="font-serif text-lg font-semibold text-[#24384A]">
            No saved decorators yet
          </p>
          <p className="text-xs text-muted-foreground max-w-sm mx-auto">
            Explore our verified decoration studios and save your favorites to compare styles later.
          </p>
          <Link
            href="/#decorators"
            className="inline-flex items-center gap-1.5 rounded-full bg-[#D99A28] px-5 py-2 text-xs font-semibold text-white hover:brightness-105"
          >
            Discover Studios
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {savedDecorators.map((dec) => (
            <div
              key={dec.id}
              className="flex flex-col justify-between rounded-2xl border border-border bg-[#FFF9F5]/50 p-4 space-y-3"
            >
              <div className="flex items-start gap-3">
                <div className="h-14 w-14 rounded-xl overflow-hidden bg-[#24384A] shrink-0 flex items-center justify-center text-[#E8BC60]">
                  {dec.profileImage || dec.previousPhotos?.[0] ? (
                    <img
                      src={dec.profileImage || dec.previousPhotos[0]}
                      alt={dec.studioName}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <Bookmark className="h-5 w-5" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <h3 className="font-serif text-lg font-semibold text-[#24384A] truncate">
                    {dec.studioName}
                  </h3>
                  <p className="text-xs text-muted-foreground flex items-center gap-1">
                    <MapPin className="h-3 w-3 text-[#D99A28]" />
                    {dec.city}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 border-t border-border pt-3">
                <Link
                  href={`/decorators/${dec.id}`}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#24384A] hover:text-[#D99A28]"
                >
                  View Studio
                  <ArrowRight className="h-3 w-3" />
                </Link>
                <button
                  type="button"
                  onClick={() => onRemoveSaved(dec.id)}
                  className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-3 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-100 cursor-pointer"
                >
                  <Trash2 className="h-3 w-3" />
                  Remove
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 4. MY REVIEWS & RATINGS                                                    */
/* -------------------------------------------------------------------------- */
export function MyReviewsView({ bookings }: { bookings: StoredBooking[] }) {
  const completedBookings = useMemo(
    () =>
      bookings.filter(
        (b) => b.workflowStage === "Teardown" || b.workflowStage === "Customer Sign-Off" || b.settled60
      ),
    [bookings]
  );

  return (
    <div className="rounded-3xl border border-border bg-surface p-5 sm:p-7 shadow-xs space-y-5">
      <div className="border-b border-border pb-4">
        <h2 className="font-serif text-xl sm:text-2xl font-semibold text-[#24384A]">
          My Reviews &amp; Ratings
        </h2>
        <p className="text-xs text-muted-foreground mt-0.5">
          Reviews and feedback from your completed event bookings.
        </p>
      </div>

      {completedBookings.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-[#FFF9F5]/60 p-10 text-center space-y-3">
          <Star className="mx-auto h-8 w-8 text-[#D99A28]/70" />
          <p className="font-serif text-lg font-semibold text-[#24384A]">
            No reviews submitted yet
          </p>
          <p className="text-xs text-muted-foreground max-w-sm mx-auto">
            Once you complete an event booking and sign off on the setup, your completed events will appear here.
          </p>
          <Link
            href="/tracking"
            className="inline-flex items-center gap-1.5 rounded-full border border-border bg-white px-5 py-2 text-xs font-semibold text-[#24384A] hover:border-[#D99A28]"
          >
            View Setup Tracking
            <ArrowRight className="h-3.5 w-3.5 text-[#D99A28]" />
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {completedBookings.map((b) => (
            <div
              key={b.id}
              className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border bg-[#FFF9F5]/60 p-4"
            >
              <div>
                <span className="text-[10px] font-mono font-semibold text-muted-foreground">
                  {b.id} • {b.eventDate || b.date}
                </span>
                <h3 className="font-serif text-base font-semibold text-[#24384A]">
                  {b.eventTitle} — {b.decoratorName}
                </h3>
                <p className="text-xs text-muted-foreground">{b.venue}</p>
              </div>
              <Link
                href={b.decoratorId ? `/decorators/${b.decoratorId}` : "/tracking"}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#24384A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1B2B3A]"
              >
                View Decorator Studio
                <ArrowRight className="h-3.5 w-3.5 text-[#D99A28]" />
              </Link>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 5. PAYMENT HISTORY (DERIVED FROM REAL BOOKINGS)                            */
/* -------------------------------------------------------------------------- */
export function PaymentHistoryView({
  bookings,
  loading,
}: {
  bookings: StoredBooking[];
  loading: boolean;
}) {
  const paymentRows = useMemo(() => {
    const rows: {
      id: string;
      bookingId: string;
      eventTitle: string;
      decoratorName: string;
      date: string;
      milestone: string;
      amount: number;
      status: "Paid" | "Pending";
    }[] = [];

    for (const b of bookings) {
      const total = Number(b.totalAmount) || 0;
      if (total <= 0) continue;
      const adv40 = b.advanceAmount ?? Math.round(total * 0.4);
      const rem60 = b.remainingAmount ?? total - adv40;
      const dateStr = b.createdAt
        ? new Date(b.createdAt).toLocaleDateString("en-IN", {
            day: "2-digit",
            month: "short",
            year: "numeric",
          })
        : b.eventDate || b.date;

      rows.push({
        id: `${b.id}-adv`,
        bookingId: b.id,
        eventTitle: b.eventTitle,
        decoratorName: b.decoratorName,
        date: dateStr,
        milestone: "40% Advance Deposit",
        amount: adv40,
        status: b.advancePaid === false ? "Pending" : "Paid",
      });

      rows.push({
        id: `${b.id}-rem`,
        bookingId: b.id,
        eventTitle: b.eventTitle,
        decoratorName: b.decoratorName,
        date: b.eventDate || b.date,
        milestone: "60% Post-Setup Balance",
        amount: rem60,
        status: b.settled60 ? "Paid" : "Pending",
      });
    }
    return rows;
  }, [bookings]);

  return (
    <div className="rounded-3xl border border-border bg-surface p-5 sm:p-7 shadow-xs space-y-5">
      <div className="border-b border-border pb-4">
        <h2 className="font-serif text-xl sm:text-2xl font-semibold text-[#24384A]">
          Payment History
        </h2>
        <p className="text-xs text-muted-foreground mt-0.5">
          Transparent 40% advance and 60% post-setup milestone records from your bookings.
        </p>
      </div>

      {loading ? (
        <div className="p-8 text-center text-xs text-muted-foreground">
          Loading payment records...
        </div>
      ) : paymentRows.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-[#FFF9F5]/60 p-10 text-center space-y-3">
          <CreditCard className="mx-auto h-8 w-8 text-[#D99A28]/70" />
          <p className="font-serif text-lg font-semibold text-[#24384A]">
            No payment transactions yet
          </p>
          <p className="text-xs text-muted-foreground max-w-sm mx-auto">
            Your booking advance deposits and balance settlements will be listed here automatically.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {paymentRows.map((row) => (
            <div
              key={row.id}
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-border bg-[#FFF9F5]/60 p-4"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded bg-white border border-border px-2 py-0.5 text-[10px] font-mono font-semibold text-muted-foreground">
                    {row.bookingId}
                  </span>
                  <span className="text-xs font-semibold text-[#24384A]">{row.milestone}</span>
                </div>
                <p className="text-xs text-muted-foreground">
                  {row.eventTitle} • {row.decoratorName} • {row.date}
                </p>
              </div>

              <div className="flex items-center justify-between sm:justify-end gap-3">
                <span className="font-semibold text-sm text-[#24384A]">
                  {formatINR(row.amount)}
                </span>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                    row.status === "Paid"
                      ? "bg-emerald-100 text-emerald-800"
                      : "bg-[#FDF5E8] text-[#B87E1A]"
                  }`}
                >
                  {row.status}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
