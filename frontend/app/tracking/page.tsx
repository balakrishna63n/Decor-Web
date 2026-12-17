"use client";

import {
  Calendar,
  Camera,
  CheckCircle2,
  Clock,
  MapPin,
  Phone,
  ShieldCheck,
  Truck,
} from "lucide-react";
import { formatINR } from "../data/marketplace";
import { useEventContext } from "../components/EventContext";

export default function TrackingPage() {
  const { booking, verifyPhoto } = useEventContext();

  const verifiedCount = booking.verificationPhotos.filter((p) => p.verified).length;
  const totalPhotos = booking.verificationPhotos.length;

  return (
    <div className="mx-auto max-w-6xl px-4 pb-16 pt-8 sm:px-6 lg:px-8 space-y-8">
      {/* Top Status Card */}
      <div className="rounded-3xl border border-border bg-surface p-6 shadow-xs">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2.5">
              <span className="rounded-full bg-plum-soft px-3 py-0.5 text-xs font-semibold text-plum">
                {booking.id}
              </span>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-0.5 text-xs font-semibold ${
                  booking.status === "Completed"
                    ? "bg-sage-soft text-sage"
                    : "bg-marigold-soft text-marigold"
                }`}
              >
                <span className="h-1.5 w-1.5 rounded-full bg-current" />
                {booking.status}
              </span>
            </div>
            <h1 className="font-serif text-3xl font-semibold tracking-tight">
              {booking.eventTitle}
            </h1>
            <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground pt-1">
              <span className="inline-flex items-center gap-1">
                <Calendar className="h-3.5 w-3.5 text-plum" /> {booking.date}
              </span>
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5 text-plum" /> {booking.venue}
              </span>
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3.5 w-3.5 text-plum" /> {booking.eta}
              </span>
            </div>
          </div>

          <div className="flex flex-col items-start sm:items-end gap-2">
            <div className="text-left sm:text-right">
              <p className="text-xs text-muted-foreground">Total • 50% Paid</p>
              <p className="font-serif text-2xl font-bold text-plum">
                {formatINR(booking.totalAmount)}
              </p>
            </div>
            <div className="inline-flex items-center gap-2 rounded-full border border-border bg-background px-3.5 py-1.5 text-xs font-medium">
              <Truck className="h-3.5 w-3.5 text-plum" />
              <span>{booking.decoratorName}</span>
              <span className="text-muted-foreground">•</span>
              <Phone className="h-3 w-3 text-sage" />
              <span>{booking.decoratorPhone}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Timeline + Verification Grid */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Live Progress Timeline */}
        <div className="lg:col-span-5 rounded-2xl border border-border bg-surface p-6 shadow-xs space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-base">Setup Progress</h2>
            <span className="text-xs font-medium text-muted-foreground">Live</span>
          </div>

          <div className="space-y-5">
            {booking.steps.map((step, index) => {
              const isLast = index === booking.steps.length - 1;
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

        {/* Completed Decoration Photo Verification */}
        <div className="lg:col-span-7 rounded-2xl border border-border bg-surface p-6 shadow-xs space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-base flex items-center gap-2">
              <Camera className="h-4 w-4 text-plum" />
              Setup Photo Verification
            </h2>
            <span className="rounded-full bg-sage-soft px-3 py-1 text-xs font-semibold text-sage">
              {verifiedCount}/{totalPhotos} Verified
            </span>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            {booking.verificationPhotos.map((photo) => (
              <div
                key={photo.id}
                className="overflow-hidden rounded-2xl border border-border bg-background flex flex-col"
              >
                <div className="relative aspect-[4/3] overflow-hidden">
                  <img
                    src={photo.image}
                    alt={photo.label}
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
                    <p className="text-xs font-semibold text-foreground">{photo.label}</p>
                    <p className="text-[11px] text-muted-foreground">{photo.time}</p>
                  </div>

                  {photo.verified ? (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-sage">
                      <ShieldCheck className="h-3.5 w-3.5" /> Approved
                    </span>
                  ) : (
                    <button
                      onClick={() => verifyPhoto(photo.id)}
                      className="w-full rounded-full bg-plum py-1.5 text-xs font-semibold text-white transition-colors hover:bg-plum-hover cursor-pointer"
                    >
                      Verify Photo
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
