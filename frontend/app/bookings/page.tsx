"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  CreditCard,
  Lock,
  MapPin,
  PackageCheck,
  Sparkles,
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

export default function CustomerBookingsPage() {
  const { session, updateBookingWorkflow } = useEventContext();
  const [apiBookings, setApiBookings] = useState<StoredBooking[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterTab, setFilterTab] = useState<"all" | "active" | "completed">("all");

  useEffect(() => {
    const stats = useMemo(() => {
    let totalAdvance = 0;
    let pendingBalance = 0;
    let completedCount = 0;
    for (const b of bookings) {
      const total = Number(b.totalAmount) || 0;
      const adv40 = b.advanceAmount ?? Math.round(total * 0.4);
      const rem60 = b.remainingAmount ?? total - adv40;
      totalAdvance += adv40;
      if (!b.settled60) pendingBalance += rem60;
      if (b.workflowStage === "Teardown" || b.settled60) completedCount += 1;
    }
    return {
      totalCount: bookings.length,
      activeCount: bookings.length - completedCount,
      completedCount,
      totalAdvance,
      pendingBalance,
    };
  }, [bookings]);

  const filteredBookings = useMemo(() => {
    if (filterTab === "all") return bookings;
    return bookings.filter((b) => {
      const isCompleted = b.workflowStage === "Teardown" || Boolean(b.settled60);
      return filterTab === "completed" ? isCompleted : !isCompleted;
    });
  }, [bookings, filterTab]);

  if (!session || session.role !== "customer") {
      setLoading(false);
      return;
    }

    let active = true;
    setLoading(true);
    const params = new URLSearchParams();
    if (session.email) params.set("customerEmail", session.email);
    if (session.id) params.set("customerId", session.id);

    fetch(`/api/bookings?${params.toString()}`, { cache: "no-store" })
      .then((res) => res.json())
      .then((data) => {
        if (active && data.ok && Array.isArray(data.bookings)) {
          setApiBookings(data.bookings);
        }
      })
      .catch(() => {})
      .finally(() => {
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

  const stats = useMemo(() => {
    let totalAdvance = 0;
    let pendingBalance = 0;
    let completedCount = 0;
    for (const b of bookings) {
      const total = Number(b.totalAmount) || 0;
      const adv40 = b.advanceAmount ?? Math.round(total * 0.4);
      const rem60 = b.remainingAmount ?? total - adv40;
      totalAdvance += adv40;
      if (!b.settled60) pendingBalance += rem60;
      if (b.workflowStage === "Teardown" || b.settled60) completedCount += 1;
    }
    return {
      totalCount: bookings.length,
      activeCount: bookings.length - completedCount,
      completedCount,
      totalAdvance,
      pendingBalance,
    };
  }, [bookings]);

  const filteredBookings = useMemo(() => {
    if (filterTab === "all") return bookings;
    return bookings.filter((b) => {
      const isCompleted = b.workflowStage === "Teardown" || Boolean(b.settled60);
      return filterTab === "completed" ? isCompleted : !isCompleted;
    });
  }, [bookings, filterTab]);

  if (!session || session.role !== "customer") {
    return (
      <div className="mx-auto max-w-md px-4 py-20 text-center">
        <div className="rounded-3xl border border-border bg-surface p-8 shadow-xs space-y-4">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#FCE8E5] text-[#D99A28]">
            <Lock className="h-6 w-6" />
          </div>
          <h1 className="font-serif text-2xl font-semibold text-[#24384A]">
            Sign in to view your Bookings
          </h1>
          <p className="text-xs text-muted-foreground leading-relaxed">
            Log in with your customer account to see all your confirmed decoration bookings and status updates.
          </p>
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

  return (
    <div className="mx-auto max-w-6xl px-4 pb-20 pt-8 sm:px-6 lg:px-8 space-y-8">
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-6">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FDF5E8] border border-[#E8BC60]/40 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#B87E1A]">
            Customer Dashboard
          </span>
          <h1 className="mt-2 font-serif text-3xl sm:text-4xl font-semibold text-[#24384A]">
            My Bookings
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground mt-1">
            Manage and track all decoration packages booked by{" "}
            <span className="font-semibold text-[#24384A]">{session.name}</span>
          </p>
        </div>
        <Link
          href="/#decorators"
          className="inline-flex items-center gap-2 rounded-full bg-[#24384A] px-5 py-2.5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-[#1B2B3A]"
        >
          <Sparkles className="h-3.5 w-3.5 text-[#D99A28]" />
          Book Another Event
        </Link>
      </div>

      {/* Summary Stats Strip */}
      {bookings.length > 0 && (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <div className="rounded-2xl border border-border bg-surface p-4 shadow-xs">
            <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
              Total Bookings
            </p>
            <p className="mt-1 font-serif text-2xl font-semibold text-[#24384A]">
              {stats.totalCount}
            </p>
          </div>
          <div className="rounded-2xl border border-border bg-surface p-4 shadow-xs">
            <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
              Active Events
            </p>
            <p className="mt-1 font-serif text-2xl font-semibold text-[#D99A28]">
              {stats.activeCount}
            </p>
          </div>
          <div className="rounded-2xl border border-border bg-surface p-4 shadow-xs">
            <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
              Advance Paid (40%)
            </p>
            <p className="mt-1 font-serif text-2xl font-semibold text-emerald-700">
              {formatINR(stats.totalAdvance)}
            </p>
          </div>
          <div className="rounded-2xl border border-border bg-surface p-4 shadow-xs">
            <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
              Balance on Sign-Off
            </p>
            <p className="mt-1 font-serif text-2xl font-semibold text-[#24384A]">
              {formatINR(stats.pendingBalance)}
            </p>
          </div>
        </div>
      )}

      {/* Filter Tabs */}
      {bookings.length > 0 && (
        <div className="flex items-center gap-2">
          {(
            [
              { key: "all", label: `All (${stats.totalCount})` },
              { key: "active", label: `Active (${stats.activeCount})` },
              { key: "completed", label: `Completed (${stats.completedCount})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setFilterTab(tab.key)}
              className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                filterTab === tab.key
                  ? "bg-[#24384A] text-white shadow-xs"
                  : "border border-border bg-surface text-muted-foreground hover:text-[#24384A]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      )}

      {loading && bookings.length === 0 ? (
        <div className="rounded-2xl border border-border bg-surface p-10 text-center text-sm text-muted-foreground">
          Loading your bookings...
        </div>
      ) : bookings.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-border bg-surface p-12 text-center space-y-3">
          <PackageCheck className="mx-auto h-10 w-10 text-[#D99A28]/70" />
          <p className="font-serif text-xl font-semibold text-[#24384A]">
            No bookings yet
          </p>
          <p className="text-xs text-muted-foreground max-w-sm mx-auto">
            You haven&apos;t booked any decoration packages yet. Browse our curated collections to get started.
          </p>
          <Link
            href="/#collections"
            className="inline-flex items-center gap-1.5 rounded-full bg-[#D99A28] px-6 py-2.5 text-xs font-semibold text-white shadow-xs hover:brightness-105"
          >
            Explore Packages
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      ) : filteredBookings.length === 0 ? (
        <div className="rounded-2xl border border-border bg-surface p-8 text-center text-xs text-muted-foreground">
          No {filterTab} bookings found.
        </div>
      ) : (
        <div className="grid gap-6 md:grid-cols-2">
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
                className="flex flex-col justify-between rounded-2xl border border-border bg-surface p-6 shadow-xs transition-shadow hover:shadow-md space-y-5"
              >
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <span className="inline-block rounded-md bg-[#FFF9F5] border border-border px-2 py-0.5 text-[10px] font-mono font-semibold text-muted-foreground">
                        {b.id}
                      </span>
                      <h2 className="mt-1.5 font-serif text-xl font-semibold text-[#24384A]">
                        {b.eventTitle}
                      </h2>
                      <p className="text-xs font-medium text-[#D99A28] mt-0.5">
                        Studio: {b.decoratorName}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-full bg-[#FDF5E8] border border-[#E8BC60]/50 px-3 py-1 text-[11px] font-semibold text-[#24384A]">
                      {currentStage}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-muted-foreground border-t border-border pt-3.5">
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
                    <div className="rounded-xl border border-border bg-[#FFF9F5] p-3.5 text-xs space-y-1.5">
                      <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#24384A] pb-1">
                        <CreditCard className="h-3.5 w-3.5 text-[#D99A28]" />
                        Payment Summary
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">40% Advance Paid</span>
                        <span className="font-semibold text-emerald-700">
                          {formatINR(adv40)}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">
                          60% Balance {b.settled60 ? "(Settled)" : "(On Sign-Off)"}
                        </span>
                        <span className="font-semibold text-[#24384A]">
                          {formatINR(rem60)}
                        </span>
                      </div>
                      <div className="flex justify-between border-t border-border pt-1.5 font-bold text-[#24384A]">
                        <span>Package Total</span>
                        <span className="text-[#D99A28]">{formatINR(total)}</span>
                      </div>
                    </div>
                  )}

                  {/* Progress Bar */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-medium text-[#24384A]">
                        Step {stageIdx + 1} of {WORKFLOW_STAGES.length}: {currentStage}
                      </span>
                      <span className="font-semibold text-[#D99A28]">{progressPct}%</span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-[#FFF9F5] border border-border">
                      <div
                        className="h-full rounded-full bg-[#D99A28] transition-all"
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <Link
                    href="/tracking"
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full border border-border bg-white py-2 px-4 text-xs font-semibold text-[#24384A] hover:border-[#24384A] transition-colors"
                  >
                    Track Live Setup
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
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-[#24384A] py-2 px-4 text-xs font-semibold text-white hover:bg-[#1B2B3A] cursor-pointer"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5 text-[#D99A28]" />
                      Complete Sign-Off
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
