"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  CreditCard,
  FileText,
  Lock,
  Mail,
  MapPin,
  MessageSquareQuote,
  PackageCheck,
  Phone,
  RefreshCw,
  Send,
  Sparkles,
  User,
} from "lucide-react";
import { formatINR } from "../data/marketplace";
import { StoredBooking, useEventContext, WorkflowStage } from "../components/EventContext";

const WORKFLOW_STAGES: WorkflowStage[] = [
  "Booking Confirmed",
  "Prepare Event",
  "GPS Check-in",
  "Upload Photos",
  "Customer Sign-Off",
  "Remaining 60% Payment Settlement",
  "Teardown",
];

interface CustomerProfileInfo {
  id?: string;
  name?: string;
  email?: string;
  phone?: string;
  city?: string;
}

interface DecoratorQuote {
  id: string;
  decoratorId: string;
  decoratorName?: string;
  decoratorCity?: string;
  rfqId: string;
  materialCost?: number;
  labourCost?: number;
  transportCost?: number;
  taxes?: number;
  total: number;
  replyMessage?: string;
  status?: string;
  createdAt?: string;
}

interface CustomerRfq {
  id: string;
  eventCategory?: string;
  eventType?: string;
  eventDate: string;
  eventTime?: string;
  venueName?: string;
  venueAddress?: string;
  city: string;
  pincode?: string;
  dimensions?: string;
  requirements?: string;
  minBudget?: number;
  maxBudget?: number;
  budget?: number;
  status?: string;
  submittedAt?: string;
  matchedCount?: number;
  quotes?: DecoratorQuote[];
}

type ProfileSection = "bookings" | "crq" | "replies";

export default function CustomerProfilePage() {
  const { session, updateBookingWorkflow } = useEventContext();
  const [profileInfo, setProfileInfo] = useState<CustomerProfileInfo | null>(null);
  const [apiBookings, setApiBookings] = useState<StoredBooking[]>([]);
  const [bookingsError, setBookingsError] = useState("");
  const [apiRfqs, setApiRfqs] = useState<CustomerRfq[]>([]);
  const [apiQuotes, setApiQuotes] = useState<DecoratorQuote[]>([]);
  const [rfqsError, setRfqsError] = useState("");
  const [loading, setLoading] = useState(true);
  const [activeSection, setActiveSection] = useState<ProfileSection>("bookings");
  const [filterTab, setFilterTab] = useState<"all" | "active" | "completed">("all");
  const [acceptingQuoteId, setAcceptingQuoteId] = useState<string | null>(null);
  const [refreshingRfqs, setRefreshingRfqs] = useState(false);
  const [actionMessage, setActionMessage] = useState("");

  useEffect(() => {
    if (!session) {
      setLoading(false);
      return;
    }

    let active = true;
    setLoading(true);

    const profilePromise = session.email
      ? fetch(`/api/auth?email=${encodeURIComponent(session.email)}`, { cache: "no-store" })
          .then((res) => res.json())
          .then((data) => {
            if (active && data.ok && data.user) {
              setProfileInfo(data.user);
            }
          })
          .catch(() => {})
      : Promise.resolve();

    const params = new URLSearchParams();
    if (session.email) params.set("customerEmail", session.email);
    if (session.id) params.set("customerId", session.id);

    const bookingsPromise =
      session.role === "customer"
        ? fetch(`/api/bookings?${params.toString()}`, { cache: "no-store" })
            .then(async (res) => {
              const data = await res.json().catch(() => null);
              if (active && res.ok && data?.ok && Array.isArray(data.bookings)) {
                setApiBookings(data.bookings);
                setBookingsError("");
              } else if (active) {
                setApiBookings([]);
                setBookingsError("Unable to load bookings from database. Ensure backend server (port 5000) is running.");
              }
            })
            .catch(() => {
              if (active) {
                setApiBookings([]);
                setBookingsError("Unable to load bookings from database. Ensure backend server (port 5000) is running.");
              }
            })
        : Promise.resolve();

    const rfqsPromise =
      session.role === "customer"
        ? fetch(`/api/rfqs?${params.toString()}`, { cache: "no-store" })
            .then(async (res) => {
              const data = await res.json().catch(() => null);
              if (active && res.ok && data?.ok && Array.isArray(data.rfqs)) {
                setApiRfqs(data.rfqs);
                if (Array.isArray(data.quotes)) setApiQuotes(data.quotes);
                setRfqsError("");
              } else if (active) {
                setRfqsError(
                  data?.error ||
                    "Unable to load requests & decorator quotations. Please restart the backend server (port 5000)."
                );
              }
            })
            .catch(() => {
              if (active) {
                setRfqsError(
                  "Unable to load requests & decorator quotations. Please make sure the backend server (port 5000) is running."
                );
              }
            })
        : Promise.resolve();

    Promise.all([profilePromise, bookingsPromise, rfqsPromise]).finally(() => {
      if (active) setLoading(false);
    });

    return () => {
      active = false;
    };
  }, [session]);

  const bookings = useMemo(() => {
    if (!session || session.role !== "customer") return [];
    return apiBookings;
  }, [session, apiBookings]);

  const filteredBookings = useMemo(() => {
    if (filterTab === "all") return bookings;
    return bookings.filter((b) => {
      const isCompleted = b.workflowStage === "Teardown" || Boolean(b.settled60);
      return filterTab === "completed" ? isCompleted : !isCompleted;
    });
  }, [bookings, filterTab]);

  const allReplies = useMemo(() => {
    const rfqMap = new Map(apiRfqs.map((r) => [r.id, r]));
    const seen = new Set<string>();
    const items: { rfq: CustomerRfq; quote: DecoratorQuote }[] = [];

    for (const r of apiRfqs) {
      for (const q of r.quotes || []) {
        if (q.id && seen.has(q.id)) continue;
        if (q.id) seen.add(q.id);
        items.push({ rfq: r, quote: q });
      }
    }
    for (const q of apiQuotes) {
      if (q.id && seen.has(q.id)) continue;
      if (q.id) seen.add(q.id);
      const parentRfq: CustomerRfq = rfqMap.get(q.rfqId) || {
        id: q.rfqId || "CRQ",
        eventDate: "",
        city: q.decoratorCity || "",
      };
      items.push({ rfq: parentRfq, quote: q });
    }
    return items;
  }, [apiRfqs, apiQuotes]);

  const refreshCustomerRfqs = async () => {
    if (!session || session.role !== "customer") return;
    setRefreshingRfqs(true);
    try {
      const params = new URLSearchParams();
      if (session.email) params.set("customerEmail", session.email);
      if (session.id) params.set("customerId", session.id);
      const res = await fetch(`/api/rfqs?${params.toString()}`, { cache: "no-store" });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.ok && Array.isArray(data.rfqs)) {
        setApiRfqs(data.rfqs);
        if (Array.isArray(data.quotes)) setApiQuotes(data.quotes);
        setRfqsError("");
      } else {
        setRfqsError(
          data?.error ||
            "Unable to refresh quotations. Please restart the backend server (port 5000)."
        );
      }
    } catch {
      // ignore
    } finally {
      setRefreshingRfqs(false);
    }
  };

  useEffect(() => {
    if (!session || session.role !== "customer") return;
    const onFocus = () => {
      refreshCustomerRfqs();
    };
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [session]);

  const handleAcceptQuote = async (rfqItem: CustomerRfq, quote: DecoratorQuote) => {
    if (!session) return;
    setAcceptingQuoteId(quote.id);
    setActionMessage("");
    try {
      await fetch("/api/decorator-ops", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "accept_quote",
          payload: { quoteId: quote.id, rfqId: rfqItem.id },
        }),
      });

      const total = Number(quote.total) || 0;
      const adv40 = Math.round(total * 0.4);
      const rem60 = total - adv40;
      const newBooking: StoredBooking = {
        id: `KL-${Math.floor(1000 + Math.random() * 9000)}`,
        eventTitle: `${rfqItem.eventCategory || rfqItem.eventType || "Custom"} Decor`,
        category: rfqItem.eventCategory || rfqItem.eventType || "Custom RFQ",
        date: rfqItem.eventDate,
        eventDate: rfqItem.eventDate,
        venue: [rfqItem.venueName, rfqItem.venueAddress, rfqItem.city].filter(Boolean).join(", "),
        decoratorId: quote.decoratorId,
        decoratorName: quote.decoratorName || quote.decoratorId,
        customerId: session.id,
        customerName: profileInfo?.name || session.name,
        customerEmail: profileInfo?.email || session.email,
        customerPhone: profileInfo?.phone || "",
        totalAmount: total,
        advanceAmount: adv40,
        remainingAmount: rem60,
        advancePaid: true,
        contractAccepted: true,
        workflowStage: "Booking Confirmed",
        settled60: false,
        teardownDone: false,
        status: "Confirmed",
        createdAt: new Date().toISOString(),
      };

      const bookRes = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "booking", data: newBooking }),
      });
      const bookData = await bookRes.json().catch(() => null);
      if (bookData?.ok) {
        setApiBookings((prev) => [newBooking, ...prev]);
      }

      setApiRfqs((prev) =>
        prev.map((r) =>
          r.id === rfqItem.id
            ? {
                ...r,
                status: "Accepted",
                quotes: (r.quotes || []).map((q) =>
                  q.id === quote.id ? { ...q, status: "Accepted" } : q
                ),
              }
            : r
        )
      );
      setActionMessage(`Accepted quotation from ${quote.decoratorName || quote.decoratorId}.`);
    } catch {
      setActionMessage("Could not accept quotation. Please try again.");
    } finally {
      setAcceptingQuoteId(null);
    }
  };

  if (!session) {
    return (
      <div className="mx-auto max-w-md px-4 py-20 text-center">
        <div className="rounded-3xl border border-border bg-surface p-8 shadow-xs space-y-4">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#FCE8E5] text-[#D99A28]">
            <Lock className="h-6 w-6" />
          </div>
          <h1 className="font-serif text-2xl font-semibold text-[#24384A]">
            Sign in to view My Profile
          </h1>
          <Link
            href="/login"
            className="inline-block w-full rounded-full bg-[#D99A28] py-2.5 text-sm font-semibold text-white hover:brightness-105"
          >
            Go to Login
          </Link>
        </div>
      </div>
    );
  }

  const navItems: {
    key: ProfileSection;
    label: string;
    count: number;
    icon: typeof PackageCheck;
  }[] = [
    { key: "bookings", label: "My Bookings", count: bookings.length, icon: PackageCheck },
    { key: "crq", label: "Sent Requests (CRQ)", count: apiRfqs.length, icon: FileText },
    {
      key: "replies",
      label: "Decorator Quotations",
      count: allReplies.length,
      icon: MessageSquareQuote,
    },
  ];

  return (
    <div className="mx-auto max-w-6xl px-4 pb-20 pt-8 sm:px-6 lg:px-8 space-y-6">
      {/* Compact Profile Header */}
      <div className="rounded-2xl border border-border bg-surface p-5 sm:p-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#24384A] text-[#E8BC60] shrink-0">
              <User className="h-6 w-6" />
            </div>
            <div>
              <h1 className="font-serif text-2xl font-semibold text-[#24384A]">
                {profileInfo?.name || session.name}
              </h1>
              <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-1.5">
                  <Mail className="h-3.5 w-3.5 text-[#D99A28]" />
                  {profileInfo?.email || session.email}
                </span>
                {profileInfo?.phone && (
                  <span className="inline-flex items-center gap-1.5">
                    <Phone className="h-3.5 w-3.5 text-[#D99A28]" />
                    {profileInfo.phone}
                  </span>
                )}
                {profileInfo?.city && (
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5 text-[#D99A28]" />
                    {profileInfo.city}
                  </span>
                )}
              </div>
            </div>
          </div>

          <Link
            href="/#decorators"
            className="inline-flex items-center gap-2 rounded-full bg-[#24384A] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#1B2B3A]"
          >
            <Sparkles className="h-3.5 w-3.5 text-[#D99A28]" />
            Book New Event
          </Link>
        </div>
      </div>

      {(bookingsError || rfqsError) && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800">
          {bookingsError || rfqsError}
        </div>
      )}

      {actionMessage && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800">
          {actionMessage}
        </div>
      )}

      {/* Left Sidebar Headings + Right Side Answers */}
      <div className="grid gap-6 lg:grid-cols-[260px_1fr] items-start">
        {/* Left Navigation */}
        <aside className="rounded-2xl border border-border bg-surface p-2.5 shadow-xs space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeSection === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setActiveSection(item.key)}
                className={`flex w-full items-center justify-between rounded-xl px-3.5 py-3 text-left text-xs font-semibold transition-all cursor-pointer ${
                  isActive
                    ? "bg-[#24384A] text-white shadow-xs"
                    : "text-[#24384A] hover:bg-[#FFF9F5]"
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon
                    className={`h-4 w-4 ${isActive ? "text-[#E8BC60]" : "text-[#D99A28]"}`}
                  />
                  {item.label}
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                    isActive
                      ? "bg-white/15 text-white"
                      : "bg-[#FDF5E8] text-[#B87E1A]"
                  }`}
                >
                  {item.count}
                </span>
              </button>
            );
          })}
        </aside>

        {/* Right Content Area */}
        <section className="min-w-0 space-y-4">
          {/* 1. MY BOOKINGS */}
          {activeSection === "bookings" && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-serif text-xl font-semibold text-[#24384A]">
                  My Bookings
                </h2>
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
                        className={`rounded-full px-3.5 py-1 text-xs font-semibold cursor-pointer ${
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
                <div className="rounded-2xl border border-border bg-surface p-8 text-center text-xs text-muted-foreground">
                  Loading bookings...
                </div>
              ) : filteredBookings.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-border bg-surface p-10 text-center space-y-3">
                  <PackageCheck className="mx-auto h-8 w-8 text-[#D99A28]/70" />
                  <p className="font-serif text-lg font-semibold text-[#24384A]">
                    No bookings found
                  </p>
                  <Link
                    href="/#collections"
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#D99A28] px-5 py-2 text-xs font-semibold text-white"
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
                    const progressPct = Math.round(
                      ((stageIdx + 1) / WORKFLOW_STAGES.length) * 100
                    );

                    return (
                      <div
                        key={b.id}
                        className="flex flex-col justify-between rounded-2xl border border-border bg-surface p-5 shadow-xs space-y-4"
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
                              <p className="text-xs font-medium text-[#D99A28]">
                                {b.decoratorName}
                              </p>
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
                                <span className="font-semibold text-[#24384A]">
                                  {formatINR(rem60)}
                                </span>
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
                              <span className="font-semibold text-[#D99A28]">
                                {progressPct}%
                              </span>
                            </div>
                            <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#FFF9F5] border border-border">
                              <div
                                className="h-full rounded-full bg-[#D99A28]"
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
                              onClick={() =>
                                updateBookingWorkflow(b.id, {
                                  workflowStage: "Customer Sign-Off",
                                })
                              }
                              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-[#24384A] py-2 px-3 text-xs font-semibold text-white cursor-pointer"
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
          )}

          {/* 2. SENT REQUESTS (CRQ) */}
          {activeSection === "crq" && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-serif text-xl font-semibold text-[#24384A]">
                  Sent Requests (CRQ)
                </h2>
                <Link
                  href="/rfq"
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#24384A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1B2B3A]"
                >
                  <Send className="h-3.5 w-3.5 text-[#E8BC60]" />
                  New Request
                </Link>
              </div>

              {loading ? (
                <div className="rounded-2xl border border-border bg-surface p-8 text-center text-xs text-muted-foreground">
                  Loading requests...
                </div>
              ) : apiRfqs.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-border bg-surface p-10 text-center space-y-3">
                  <FileText className="mx-auto h-8 w-8 text-[#D99A28]/70" />
                  <p className="font-serif text-lg font-semibold text-[#24384A]">
                    No requests sent yet
                  </p>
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
                  {apiRfqs.map((r) => {
                    const budgetLabel =
                      r.minBudget || r.maxBudget
                        ? `${formatINR(r.minBudget || 0)} – ${formatINR(r.maxBudget || r.minBudget || 0)}`
                        : r.budget
                        ? formatINR(r.budget)
                        : "Flexible";

                    return (
                      <div
                        key={r.id}
                        className="rounded-2xl border border-border bg-surface p-5 shadow-xs space-y-3"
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
                            onClick={() => setActiveSection("replies")}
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
          )}

          {/* 3. DECORATOR REPLIES & QUOTATIONS */}
          {activeSection === "replies" && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-serif text-xl font-semibold text-[#24384A]">
                  Decorator Quotations
                </h2>
                <button
                  type="button"
                  onClick={refreshCustomerRfqs}
                  disabled={refreshingRfqs}
                  className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-4 py-1.5 text-xs font-semibold text-[#24384A] hover:border-[#D99A28] disabled:opacity-60 cursor-pointer"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 text-[#D99A28] ${refreshingRfqs ? "animate-spin" : ""}`}
                  />
                  {refreshingRfqs ? "Refreshing..." : "Refresh"}
                </button>
              </div>

              {loading ? (
                <div className="rounded-2xl border border-border bg-surface p-8 text-center text-xs text-muted-foreground">
                  Loading decorator replies...
                </div>
              ) : allReplies.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-border bg-surface p-10 text-center space-y-2">
                  <MessageSquareQuote className="mx-auto h-8 w-8 text-[#D99A28]/70" />
                  <p className="font-serif text-lg font-semibold text-[#24384A]">
                    No decorator replies yet
                  </p>
                </div>
              ) : (
                <div className="grid gap-4 md:grid-cols-2">
                  {allReplies.map(({ rfq, quote }) => {
                    const isAccepted = quote.status === "Accepted";
                    return (
                      <div
                        key={quote.id}
                        className={`flex flex-col justify-between rounded-2xl border p-5 shadow-xs space-y-4 ${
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
                                <p className="text-[11px] text-muted-foreground">
                                  {quote.decoratorCity}
                                </p>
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
                            onClick={() => handleAcceptQuote(rfq, quote)}
                            className="w-full rounded-full bg-[#24384A] py-2 text-xs font-semibold text-white hover:bg-[#1B2B3A] disabled:opacity-60 cursor-pointer"
                          >
                            {acceptingQuoteId === quote.id
                              ? "Accepting..."
                              : "Accept Quotation & Book"}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
