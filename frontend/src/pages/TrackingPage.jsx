import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  Calendar,
  Camera,
  CheckCircle2,
  Clock,
  Lock,
  MapPin,
  Phone,
  ShieldCheck,
  Truck,
} from "lucide-react";
import { api } from "../lib/api.js";
import { formatINR } from "../lib/format.js";
import { useEventContext } from "../context/EventContext.jsx";

const STAGE_ORDER = [
  "Booking Confirmed",
  "Prepare Event",
  "GPS Check-in",
  "Upload Photos",
  "Customer Sign-Off",
  "Remaining 60% Payment Settlement",
  "Teardown",
];

export default function TrackingPage() {
  const location = useLocation();
  const currentUrl = `${location.pathname}${location.search}${location.hash}`;
  const { session, bookingsList } = useEventContext();
  const [activeBooking, setActiveBooking] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!session) {
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    api
      .get("/bookings")
      .then((res) => {
        if (!active) return;
        const list = Array.isArray(res.bookings) ? res.bookings : [];
        setActiveBooking(list[0] || bookingsList[0] || null);
      })
      .catch((err) => {
        if (active) setError(err.message || "Failed to load tracking details.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [session, bookingsList]);

  if (!session) {
    return (
      <div className="mx-auto max-w-md px-4 py-20 text-center">
        <div className="rounded-3xl border border-border bg-surface p-8 shadow-xs space-y-4">
          <Lock className="mx-auto h-10 w-10 text-[#9E3024]" />
          <h1 className="font-serif text-2xl font-semibold text-[#20211F]">
            Sign in to Track Your Event
          </h1>
          <p className="text-xs text-muted-foreground">
            Live setup tracking is available for your confirmed bookings.
          </p>
          <Link
            to="/login"
            state={{ from: currentUrl }}
            className="inline-block w-full rounded-full bg-[#9E3024] py-2.5 text-sm font-semibold text-white"
          >
            Go to Login
          </Link>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-20 text-center text-sm text-muted-foreground">
        Loading live tracking status...
      </div>
    );
  }

  if (error) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12">
        <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      </div>
    );
  }

  if (!activeBooking) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-20 text-center space-y-4">
        <h1 className="font-serif text-3xl font-semibold text-[#20211F]">
          No Active Bookings to Track
        </h1>
        <p className="text-sm text-muted-foreground">
          Once you confirm a decoration booking, live setup milestones and photos will appear here.
        </p>
        <Link
          to="/#collections"
          className="inline-flex rounded-full bg-[#9E3024] px-6 py-2.5 text-xs font-semibold text-white"
        >
          Explore Packages
        </Link>
      </div>
    );
  }

  const isAdvancePaid = activeBooking.advancePaid === true;
  const currentStage =
    activeBooking.workflowStage || (isAdvancePaid ? "Booking Confirmed" : "Pending Payment");
  const rawIdx = STAGE_ORDER.indexOf(currentStage);
  const isPendingPayment =
    currentStage === "Pending Payment" ||
    activeBooking.status === "Pending Payment" ||
    activeBooking.paymentStatus === "Pending" ||
    !isAdvancePaid;
  const currentIdx = isPendingPayment || rawIdx === -1 ? -1 : rawIdx;
  const steps = STAGE_ORDER.map((label, idx) => {
    const isDone = currentIdx >= 0 && idx <= currentIdx;
    const isActive = !isPendingPayment && currentIdx >= 0 && idx === currentIdx + 1;
    return {
      key: label,
      label,
      time: isDone ? "Completed" : isActive ? "In Progress" : isPendingPayment ? "Awaiting Payment" : "Upcoming",
      status: isDone ? "done" : isActive ? "active" : "upcoming",
    };
  });

  const photos = Array.isArray(activeBooking.verificationPhotos)
    ? activeBooking.verificationPhotos
    : [];

  return (
    <div className="mx-auto max-w-6xl px-4 pb-16 pt-8 sm:px-6 lg:px-8 space-y-8">
      <div className="rounded-3xl border border-border bg-surface p-6 shadow-xs">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2.5">
              <span className="rounded-full bg-plum-soft px-3 py-0.5 text-xs font-semibold text-plum">
                {activeBooking.id}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-marigold-soft px-3 py-0.5 text-xs font-semibold text-marigold">
                <span className="h-1.5 w-1.5 rounded-full bg-current" />
                {activeBooking.status || currentStage}
              </span>
            </div>
            <h1 className="font-serif text-3xl font-semibold tracking-tight">
              {activeBooking.eventTitle}
            </h1>
            <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground pt-1">
              <span className="inline-flex items-center gap-1">
                <Calendar className="h-3.5 w-3.5 text-plum" />{" "}
                {activeBooking.eventDate || activeBooking.date}
              </span>
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5 text-plum" /> {activeBooking.venue}
              </span>
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3.5 w-3.5 text-plum" /> Live milestone tracking
              </span>
            </div>
          </div>

          <div className="flex flex-col items-start sm:items-end gap-2">
            <div className="text-left sm:text-right">
              <p className="text-xs text-muted-foreground">Package Total</p>
              <p className="font-sans text-2xl font-bold tabular-nums tracking-tight text-plum">
                {formatINR(activeBooking.totalAmount)}
              </p>
            </div>
            <div className="inline-flex items-center gap-2 rounded-full border border-border bg-background px-3.5 py-1.5 text-xs font-medium">
              <Truck className="h-3.5 w-3.5 text-plum" />
              <span>{activeBooking.decoratorName}</span>
              {activeBooking.decoratorPhone && (
                <>
                  <span className="text-muted-foreground">•</span>
                  <Phone className="h-3 w-3 text-sage" />
                  <span>{activeBooking.decoratorPhone}</span>
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-5 rounded-2xl border border-border bg-surface p-6 shadow-xs space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-base">Setup Progress</h2>
            <span className="text-xs font-medium text-muted-foreground">Live</span>
          </div>

          <div className="space-y-5">
            {steps.map((step, index) => {
              const isLast = index === steps.length - 1;
              return (
                <div key={step.key} className="relative flex gap-3.5">
                  {!isLast && (
                    <span
                      className={`absolute left-[11px] top-6 h-[calc(100%-6px)] w-0.5 ${
                        step.status === "done" ? "bg-sage" : "bg-border"
                      }`}
                    />
                  )}
                  <div
                    className={`relative z-10 mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-xs font-bold ${
                      step.status === "done"
                        ? "border-sage bg-sage text-white"
                        : step.status === "active"
                        ? "border-marigold bg-marigold-soft text-marigold"
                        : "border-border bg-background text-muted-foreground"
                    }`}
                  >
                    {step.status === "done" ? "✓" : index + 1}
                  </div>
                  <div className="flex-1 pb-1">
                    <p
                      className={`text-sm font-semibold ${
                        step.status === "upcoming"
                          ? "text-muted-foreground"
                          : "text-foreground"
                      }`}
                    >
                      {step.label}
                    </p>
                    <p className="text-xs text-muted-foreground mt-0.5">{step.time}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-7 rounded-2xl border border-border bg-surface p-6 shadow-xs space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-base flex items-center gap-2">
              <Camera className="h-4 w-4 text-plum" />
              Setup Photo Verification
            </h2>
            <span className="rounded-full bg-sage-soft px-3 py-1 text-xs font-semibold text-sage">
              {photos.filter((p) => p.verified).length}/{photos.length} Verified
            </span>
          </div>

          {photos.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border p-10 text-center text-xs text-muted-foreground">
              Verification photos uploaded by your decorator during setup will appear here.
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-3">
              {photos.map((photo) => (
                <div
                  key={photo.id}
                  className="overflow-hidden rounded-2xl border border-border bg-background flex flex-col"
                >
                  <div className="relative aspect-[4/3] overflow-hidden">
                    <img
                      src={photo.image || photo.url}
                      alt={photo.label || "Verification photo"}
                      className="h-full w-full object-cover"
                    />
                    {photo.verified && (
                      <span className="absolute top-2 right-2 inline-flex items-center gap-1 rounded-full bg-sage px-2 py-0.5 text-[11px] font-semibold text-white shadow-xs">
                        <CheckCircle2 className="h-3 w-3" /> Verified
                      </span>
                    )}
                  </div>
                  <div className="p-3 flex flex-1 flex-col justify-between gap-2.5">
                    <div>
                      <p className="text-xs font-semibold text-foreground">
                        {photo.label || "Setup Check"}
                      </p>
                      <p className="text-[11px] text-muted-foreground">{photo.time || ""}</p>
                    </div>
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-sage">
                      <ShieldCheck className="h-3.5 w-3.5" />{" "}
                      {photo.verified ? "Approved" : "Pending Review"}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
