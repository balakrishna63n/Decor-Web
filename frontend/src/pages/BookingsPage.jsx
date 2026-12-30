import { useEffect, useMemo, useState } from "react";
import { Link, useLocation } from "react-router-dom";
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
import { api } from "../lib/api.js";
import { formatINR } from "../lib/format.js";
import { useEventContext } from "../context/EventContext.jsx";

const WORKFLOW_STAGES = [
  "Booking Confirmed",
  "Prepare Event",
  "GPS Check-in",
  "Upload Photos",
  "Customer Sign-Off",
  "Remaining 60% Payment Settlement",
  "Teardown",
];

export default function BookingsPage() {
  const location = useLocation();
  const currentUrl = `${location.pathname}${location.search}${location.hash}`;
  const { session, publicSettings } = useEventContext();
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filterTab, setFilterTab] = useState("all");
  const [updatingId, setUpdatingId] = useState(null);

  const advPct = publicSettings?.advancePct || 40;
  const balPct = 100 - advPct;

  useEffect(() => {
    if (!session || session.role !== "customer") {
      setLoading(false);
      return;
    }

    let active = true;
    setLoading(true);
    setError("");

    api
      .get(`/bookings?customerId=${encodeURIComponent(session.id)}`)
      .then((data) => {
        if (active && Array.isArray(data.bookings)) {
          setBookings(data.bookings);
        }
      })
      .catch((err) => {
        if (active) setError(err.message || "Failed to load bookings.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [session]);

  const stats = useMemo(() => {
    let totalAdvance = 0;
    let pendingBalance = 0;
    let completedCount = 0;
    for (const b of bookings) {
      const total = Number(b.totalAmount) || 0;
      const adv = b.advanceAmount ?? Math.round((total * advPct) / 100);
      const rem = b.remainingAmount ?? total - adv;
      if (b.advancePaid === true) {
        totalAdvance += adv;
      }
      if (!b.settled60) pendingBalance += rem;
      const isPending =
        b.workflowStage === "Pending Payment" ||
        b.status === "Pending Payment" ||
        b.paymentStatus === "Pending" ||
        b.advancePaid !== true;
      if (
        !isPending &&
        (b.workflowStage === "Teardown" || b.settled60 || b.status === "Completed")
      ) {
        completedCount += 1;
      }
    }
    return {
      totalCount: bookings.length,
      activeCount: bookings.length - completedCount,
      completedCount,
      totalAdvance,
      pendingBalance,
    };
  }, [bookings, advPct]);

  const filteredBookings = useMemo(() => {
    if (filterTab === "all") return bookings;
    return bookings.filter((b) => {
      const isCompleted =
        b.workflowStage === "Teardown" || Boolean(b.settled60) || b.status === "Completed";
      return filterTab === "completed" ? isCompleted : !isCompleted;
    });
  }, [bookings, filterTab]);

  const handleSignOff = async (bookingId) => {
    setUpdatingId(bookingId);
    setError("");
    try {
      await api.post(`/bookings/${bookingId}/signoff`, { note: "Approved by customer" });
      setBookings((prev) =>
        prev.map((b) =>
          b.id === bookingId
            ? { ...b, workflowStage: "Customer Sign-Off", status: "Signed Off" }
            : b
        )
      );
    } catch (err) {
      setError(err.message || "Failed to complete sign-off.");
    } finally {
      setUpdatingId(null);
    }
  };

  if (!session || session.role !== "customer") {
    return (
      <div className="mx-auto max-w-md px-4 py-20 text-center">
        <div className="rounded-3xl border border-border bg-surface p-8 shadow-xs space-y-4">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#F4EFE5] text-[#9E3024]">
            <Lock className="h-6 w-6" />
          </div>
          <h1 className="font-serif text-2xl font-semibold text-[#20211F]">
            Sign in to view your Bookings
          </h1>
          <p className="text-xs text-muted-foreground leading-relaxed">
            Log in with your customer account to see all your confirmed decoration bookings and status updates.
          </p>
          <Link
            to="/login"
            state={{ from: currentUrl }}
            className="inline-block w-full rounded-full bg-[#9E3024] py-2.5 text-sm font-semibold text-white hover:brightness-105"
          >
            Go to Login
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 pb-20 pt-8 sm:px-6 lg:px-8 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-6">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FDF5E8] border border-[#E8BC60]/40 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#B87E1A]">
            Customer Dashboard
          </span>
          <h1 className="mt-2 font-serif text-3xl sm:text-4xl font-semibold text-[#20211F]">
            My Bookings
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground mt-1">
            Manage and track all decoration packages booked by{" "}
            <span className="font-semibold text-[#20211F]">{session.name}</span>
          </p>
        </div>
        <Link
          to="/#decorators"
          className="inline-flex items-center gap-2 rounded-full bg-[#9E3024] px-5 py-2.5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-[#80251C]"
        >
          <Sparkles className="h-3.5 w-3.5 text-[#9E3024]" />
          Book Another Event
        </Link>
      </div>

      {error && (
        <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
          {error}
        </div>
      )}

      {bookings.length > 0 && (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <div className="rounded-2xl border border-border bg-surface p-4 shadow-xs">
            <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
              Total Bookings
            </p>
            <p className="mt-1 font-sans text-2xl font-bold tabular-nums tracking-tight text-[#20211F]">
              {stats.totalCount}
            </p>
          </div>
          <div className="rounded-2xl border border-border bg-surface p-4 shadow-xs">
            <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
              Active Events
            </p>
            <p className="mt-1 font-sans text-2xl font-bold tabular-nums tracking-tight text-[#9E3024]">
              {stats.activeCount}
            </p>
          </div>
          <div className="rounded-2xl border border-border bg-surface p-4 shadow-xs">
            <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
              Advance Paid ({advPct}%)
            </p>
            <p className="mt-1 font-sans text-2xl font-bold tabular-nums tracking-tight text-emerald-700">
              {formatINR(stats.totalAdvance)}
            </p>
          </div>
          <div className="rounded-2xl border border-border bg-surface p-4 shadow-xs">
            <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
              Balance on Sign-Off
            </p>
            <p className="mt-1 font-sans text-2xl font-bold tabular-nums tracking-tight text-[#20211F]">
              {formatINR(stats.pendingBalance)}
            </p>
          </div>
        </div>
      )}

      {bookings.length > 0 && (
        <div className="flex items-center gap-2">
          {[
            { key: "all", label: `All (${stats.totalCount})` },
            { key: "active", label: `Active (${stats.activeCount})` },
            { key: "completed", label: `Completed (${stats.completedCount})` },
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setFilterTab(tab.key)}
              className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                filterTab === tab.key
                  ? "bg-[#9E3024] text-white shadow-xs"
                  : "border border-border bg-surface text-muted-foreground hover:text-[#20211F]"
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
          <PackageCheck className="mx-auto h-10 w-10 text-[#9E3024]/70" />
          <p className="font-serif text-xl font-semibold text-[#20211F]">No bookings yet</p>
          <p className="text-xs text-muted-foreground max-w-sm mx-auto">
            You haven&apos;t booked any decoration packages yet. Browse our curated collections to get started.
          </p>
          <Link
            to="/#collections"
            className="inline-flex items-center gap-1.5 rounded-full bg-[#9E3024] px-6 py-2.5 text-xs font-semibold text-white shadow-xs hover:brightness-105"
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
            const adv = b.advanceAmount ?? Math.round((total * advPct) / 100);
            const rem = b.remainingAmount ?? total - adv;
            const isAdvancePaid = b.advancePaid === true;
            const currentStage =
              b.workflowStage || (isAdvancePaid ? "Booking Confirmed" : "Pending Payment");
            const rawStageIdx = WORKFLOW_STAGES.indexOf(currentStage);
            const isPendingPayment =
              currentStage === "Pending Payment" ||
              b.status === "Pending Payment" ||
              b.paymentStatus === "Pending" ||
              !isAdvancePaid;
            const stageIdx = isPendingPayment || rawStageIdx === -1 ? -1 : rawStageIdx;
            const progressPct =
              stageIdx >= 0 ? Math.round(((stageIdx + 1) / WORKFLOW_STAGES.length) * 100) : 0;

            return (
              <div
                key={b.id}
                className="flex flex-col justify-between rounded-2xl border border-border bg-surface p-6 shadow-xs transition-shadow hover:shadow-md space-y-5"
              >
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <span className="inline-block rounded-md bg-[#F4EFE5] border border-border px-2 py-0.5 text-[10px] font-mono font-semibold text-muted-foreground">
                        {b.id}
                      </span>
                      <h2 className="mt-1.5 font-serif text-xl font-semibold text-[#20211F]">
                        {b.eventTitle}
                      </h2>
                      <p className="text-xs font-medium text-[#9E3024] mt-0.5">
                        Studio: {b.decoratorName}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-full bg-[#FDF5E8] border border-[#E8BC60]/50 px-3 py-1 text-[11px] font-semibold text-[#20211F]">
                      {isPendingPayment ? "Pending Payment" : currentStage}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-muted-foreground border-t border-border pt-3.5">
                    <p className="flex items-center gap-1.5">
                      <CalendarDays className="h-3.5 w-3.5 text-[#9E3024] shrink-0" />
                      <span>{b.eventDate || b.date}</span>
                    </p>
                    <p className="flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5 text-[#9E3024] shrink-0" />
                      <span className="truncate">{b.venue}</span>
                    </p>
                  </div>

                  {total > 0 && (
                    <div className="rounded-xl border border-border bg-[#F4EFE5] p-3.5 text-xs space-y-1.5">
                      <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#20211F] pb-1">
                        <CreditCard className="h-3.5 w-3.5 text-[#9E3024]" />
                        Payment Summary
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">
                          {advPct}% {isAdvancePaid ? "Advance Paid" : "Advance Due"}
                        </span>
                        <span
                          className={`font-semibold ${
                            isAdvancePaid ? "text-emerald-700" : "text-[#9E3024]"
                          }`}
                        >
                          {formatINR(adv)}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">
                          {balPct}% Balance {b.settled60 ? "(Settled)" : "(On Sign-Off)"}
                        </span>
                        <span className="font-semibold text-[#20211F]">{formatINR(rem)}</span>
                      </div>
                      <div className="flex justify-between border-t border-border pt-1.5 font-bold text-[#20211F]">
                        <span>Package Total</span>
                        <span className="text-[#9E3024]">{formatINR(total)}</span>
                      </div>
                    </div>
                  )}

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-medium text-[#20211F]">
                        {stageIdx >= 0
                          ? `Step ${stageIdx + 1} of ${WORKFLOW_STAGES.length}: ${currentStage}`
                          : isPendingPayment
                          ? "Awaiting advance payment confirmation"
                          : currentStage}
                      </span>
                      <span className="font-semibold text-[#9E3024]">{progressPct}%</span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-[#F4EFE5] border border-border">
                      <div
                        className="h-full rounded-full bg-[#9E3024] transition-all"
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <Link
                    to="/tracking"
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full border border-border bg-white py-2 px-4 text-xs font-semibold text-[#20211F] hover:border-[#9E3024] transition-colors"
                  >
                    Track Live Setup
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                  {currentStage === "Upload Photos" && (
                    <button
                      type="button"
                      disabled={updatingId === b.id}
                      onClick={() => handleSignOff(b.id)}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-[#9E3024] py-2 px-4 text-xs font-semibold text-white hover:bg-[#80251C] disabled:opacity-60 cursor-pointer"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5 text-[#9E3024]" />
                      {updatingId === b.id ? "Saving..." : "Complete Sign-Off"}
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
