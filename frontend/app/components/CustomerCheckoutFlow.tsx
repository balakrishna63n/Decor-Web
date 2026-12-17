"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  CreditCard,
  Download,
  FileText,
  LocateFixed,
  Lock,
  MapPin,
  Plus,
  ShieldCheck,
} from "lucide-react";
import { formatINR } from "../data/marketplace";
import { AuthSession, DecoratorProfile, useEventContext } from "./EventContext";

export interface AddonItem {
  id: string;
  label: string;
  price: number;
}

interface CustomerCheckoutFlowProps {
  session: AuthSession | null;
  packageTitle: string;
  packagePrice: number;
  packageImage?: string;
  packageCategory?: string;
  availableAddons?: AddonItem[];
  decoratorId?: string;
  decoratorName: string;
  decoratorCity?: string;
  decorators?: DecoratorProfile[];
  selectedDecoratorId?: string;
  onSelectDecoratorId?: (id: string) => void;
  onConfirmBooking: (details: {
    eventDate: string;
    eventTime?: string;
    eventCategory?: string;
    venue: string;
    venueName?: string;
    city?: string;
    pincode?: string;
    lat?: string;
    lng?: string;
    phone: string;
    customerName?: string;
    customerEmail?: string;
    addons?: AddonItem[];
    totalAmount?: number;
    advanceAmount?: number;
    remainingAmount?: number;
    lockId?: string;
    paymentMethod?: string;
    paymentRef?: string;
  }) => Promise<void>;
}

const DEFAULT_ADDONS: AddonItem[] = [
  { id: "addon-arch", label: "Floral Entrance Arch", price: 3500 },
  { id: "addon-lights", label: "Warm Fairy & Spot Lights", price: 2500 },
  { id: "addon-photo", label: "Selfie Backdrop & Props", price: 3000 },
];

const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

type CheckoutStep = 1 | 2 | 3 | 4;

/** Generates a valid minimal PDF 1.4 binary containing the contract lines. */
function buildPdfBlob(lines: string[]): Blob {
  const escapePdf = (s: string) =>
    s.replace(/[^\x20-\x7E]/g, " ").replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");

  const streamLines = [
    "BT",
    "/F1 11 Tf",
    "50 760 Td",
    "16 TL",
    ...lines.map((line, idx) =>
      idx === 0 ? `(${escapePdf(line)}) Tj` : `T* (${escapePdf(line)}) Tj`
    ),
    "ET",
  ].join("\n");

  const objects: string[] = [
    "1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n",
    "2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n",
    "3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >> endobj\n",
    `4 0 obj << /Length ${streamLines.length} >> stream\n${streamLines}\nendstream endobj\n`,
    "5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj\n",
  ];

  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(pdf.length);
    pdf += obj;
  }
  const xrefPos = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i < offsets.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer << /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF`;
  return new Blob([pdf], { type: "application/pdf" });
}

export default function CustomerCheckoutFlow({
  session,
  packageTitle,
  packagePrice,
  packageImage,
  packageCategory = "Wedding",
  availableAddons = DEFAULT_ADDONS,
  decoratorId,
  decoratorName,
  decoratorCity = "Chennai",
  decorators,
  selectedDecoratorId,
  onSelectDecoratorId,
  onConfirmBooking,
}: CustomerCheckoutFlowProps) {
  const { bookingsList } = useEventContext();
  const activeDecoratorId = decoratorId || selectedDecoratorId || "";

  const now = new Date();
  const currentYear = now.getFullYear();
  const todayStr = `${currentYear}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;

  const [step, setStep] = useState<CheckoutStep>(1);
  const [bookingError, setBookingError] = useState("");

  // 2. Package Customization
  const [selectedAddonIds, setSelectedAddonIds] = useState<string[]>([]);
  const selectedAddons = useMemo(
    () => availableAddons.filter((a) => selectedAddonIds.includes(a.id)),
    [availableAddons, selectedAddonIds]
  );
  const addonsTotal = useMemo(
    () => selectedAddons.reduce((sum, a) => sum + a.price, 0),
    [selectedAddons]
  );
  const totalAmount = packagePrice + addonsTotal;
  const advance40 = Math.round(totalAmount * 0.4);
  const remaining60 = totalAmount - advance40;

  // 3. Event Details
  const [eventCategory, setEventCategory] = useState(packageCategory);
  const [eventDate, setEventDate] = useState(todayStr);
  const [eventTime, setEventTime] = useState("10:00");

  // 4. Venue Details + Interactive Map
  const [venueName, setVenueName] = useState("");
  const [venueAddress, setVenueAddress] = useState("");
  const [city, setCity] = useState(decoratorCity);
  const [pincode, setPincode] = useState("");
  const [lat, setLat] = useState("13.0827");
  const [lng, setLng] = useState("80.2707");
  const [locating, setLocating] = useState(false);

  // 5. Customer Details (auto-fetched)
  const [customerName, setCustomerName] = useState(session?.name || "");
  const [customerEmail, setCustomerEmail] = useState(session?.email || "");
  const [phone, setPhone] = useState("");

  useEffect(() => {
    if (!session?.email) return;
    setCustomerName((p) => p || session.name);
    setCustomerEmail((p) => p || session.email);
    fetch(`/api/auth?email=${encodeURIComponent(session.email)}`, { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (d.ok && d.user) {
          if (d.user.name) setCustomerName((p) => p || d.user.name);
          if (d.user.phone) setPhone((p) => p || d.user.phone);
        }
      })
      .catch(() => {});
  }, [session]);

  // 7. Backend Availability
  const [calYear, setCalYear] = useState(currentYear);
  const [calMonth, setCalMonth] = useState(now.getMonth());
  const [blockedDates, setBlockedDates] = useState<string[]>([]);
  const [apiBookedCounts, setApiBookedCounts] = useState<Record<string, number>>({});
  const [maxEventsPerDay, setMaxEventsPerDay] = useState(2);
  const [loadedDecoratorId, setLoadedDecoratorId] = useState("");
  const loadingAvailability = Boolean(activeDecoratorId && loadedDecoratorId !== activeDecoratorId);

  useEffect(() => {
    if (!activeDecoratorId) return;
    let cancelled = false;
    fetch(`/api/decorator-ops?decoratorId=${encodeURIComponent(activeDecoratorId)}`, {
      cache: "no-store",
    })
      .then((r) => r.json())
      .then((data) => {
        if (cancelled || !data?.ok) return;
        const blocked: string[] = Array.isArray(data.blockedDates)
          ? data.blockedDates
          : Array.isArray(data.availability)
          ? data.availability.map((a: { date?: string }) => a?.date || "").filter(Boolean)
          : [];
        setBlockedDates(blocked);
        if (typeof data.maxEventsPerDay === "number") setMaxEventsPerDay(data.maxEventsPerDay);
        if (data.bookedCountByDate && typeof data.bookedCountByDate === "object") {
          setApiBookedCounts(data.bookedCountByDate as Record<string, number>);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoadedDecoratorId(activeDecoratorId);
      });
    return () => {
      cancelled = true;
    };
  }, [activeDecoratorId]);

  const bookedCountByDate = useMemo(() => {
    const counts: Record<string, number> = { ...apiBookedCounts };
    if (!activeDecoratorId) return counts;
    for (const b of bookingsList) {
      if (b.decoratorId !== activeDecoratorId) continue;
      const d = b.eventDate || b.date;
      if (d && counts[d] === undefined) counts[d] = 1;
    }
    return counts;
  }, [apiBookedCounts, bookingsList, activeDecoratorId]);

  const isDateBlocked = (dStr: string) => blockedDates.includes(dStr);
  const isDateFull = (dStr: string) =>
    !isDateBlocked(dStr) && (bookedCountByDate[dStr] || 0) >= maxEventsPerDay;
  const isDateUnavailable = (dStr: string) =>
    dStr < todayStr || isDateBlocked(dStr) || isDateFull(dStr);

  const selectedDateStatus = useMemo(() => {
    if (!eventDate) return null;
    if (eventDate < todayStr) return { ok: false, reason: "Past date unavailable." };
    if (isDateBlocked(eventDate)) return { ok: false, reason: "Blocked by studio." };
    if (isDateFull(eventDate)) return { ok: false, reason: "Fully booked." };
    const used = bookedCountByDate[eventDate] || 0;
    const left = Math.max(0, maxEventsPerDay - used);
    return { ok: true, reason: `${left} slot${left === 1 ? "" : "s"} left` };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eventDate, blockedDates, bookedCountByDate, maxEventsPerDay, todayStr]);

  const calendarDays = useMemo(() => {
    const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
    const firstWeekday = new Date(calYear, calMonth, 1).getDay();
    const days = Array.from({ length: daysInMonth }, (_, i) => {
      const day = i + 1;
      const dateStr = `${calYear}-${String(calMonth + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
      return { day, dateStr };
    });
    return { firstWeekday, days };
  }, [calYear, calMonth]);

  // 8. Server-Side 10-Minute Slot Lock
  const [lockId, setLockId] = useState("");
  const [lockingSlot, setLockingSlot] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(600);

  useEffect(() => {
    if (!lockId) return;
    const timer = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setLockId("");
          setBookingError("10-minute slot lock expired. Please re-lock your slot.");
          setStep(2);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [lockId]);

  // 9. PDF Contract
  const [contractAccepted, setContractAccepted] = useState(false);

  // 10. 40% Advance Payment
  const [paymentMethod, setPaymentMethod] = useState<"UPI" | "Card" | "NetBanking">("UPI");
  const [paymentRefInput, setPaymentRefInput] = useState("");
  const [paying, setPaying] = useState(false);

  const formatTimer = (secs: number) =>
    `${String(Math.floor(secs / 60)).padStart(2, "0")}:${String(secs % 60).padStart(2, "0")}`;

  if (!session || session.role !== "customer") {
    return (
      <div className="rounded-2xl border border-border bg-white p-6 text-center space-y-3">
        <Lock className="mx-auto h-7 w-7 text-[#D99A28]" />
        <p className="text-sm font-semibold text-[#24384A]">Customer Login Required</p>
        <p className="text-xs text-muted-foreground">
          Sign in as a Customer to customize, lock slot, sign contract, and pay 40% advance.
        </p>
        <Link
          href="/login"
          className="inline-block w-full rounded-full bg-[#D99A28] py-3 text-sm font-semibold text-white hover:brightness-105"
        >
          Login as Customer
        </Link>
      </div>
    );
  }

  const handleUseCurrentLocation = () => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setBookingError("Geolocation is not supported in this browser.");
      return;
    }
    setLocating(true);
    setBookingError("");
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const nextLat = pos.coords.latitude.toFixed(6);
        const nextLng = pos.coords.longitude.toFixed(6);
        setLat(nextLat);
        setLng(nextLng);
        try {
          const res = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${nextLat}&lon=${nextLng}`
          );
          const geo = await res.json();
          if (geo?.display_name) setVenueAddress(geo.display_name);
          const addr = geo?.address || {};
          if (addr.city || addr.town || addr.village) {
            setCity(addr.city || addr.town || addr.village);
          }
          if (addr.postcode) setPincode(addr.postcode);
        } catch {
          // Keep coordinates even if reverse geocoding is offline
        } finally {
          setLocating(false);
        }
      },
      () => {
        setLocating(false);
        setBookingError("Unable to detect location. Enter venue address manually.");
      }
    );
  };

  const handleAcquireLock = async () => {
    setBookingError("");
    setLockingSlot(true);
    try {
      const res = await fetch("/api/slot-locks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          decoratorId: activeDecoratorId,
          eventDate,
          customerId: session.id,
          customerEmail: session.email,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setBookingError(data.error || "Slot unavailable.");
        return;
      }
      setLockId(data.lockId);
      const secs = data.expiresAt
        ? Math.max(1, Math.floor((new Date(data.expiresAt).getTime() - Date.now()) / 1000))
        : 600;
      setSecondsLeft(secs);
      setStep(3);
    } catch {
      setBookingError("Failed to lock slot. Try again.");
    } finally {
      setLockingSlot(false);
    }
  };

  const handleDownloadPdfContract = () => {
    const lines = [
      "DECORCONNECT - DIGITAL SERVICE CONTRACT",
      "------------------------------------------------------------",
      `Decorator Studio : ${decoratorName} (${decoratorCity})`,
      `Customer         : ${customerName} | ${customerEmail} | ${phone}`,
      `Package          : ${packageTitle} (${formatINR(packagePrice)})`,
      `Add-ons          : ${
        selectedAddons.length
          ? selectedAddons.map((a) => `${a.label} (+${formatINR(a.price)})`).join(", ")
          : "None"
      }`,
      `Event            : ${eventCategory} on ${eventDate} at ${eventTime || "TBD"}`,
      `Venue            : ${venueName ? `${venueName}, ` : ""}${venueAddress}, ${city} - ${pincode}`,
      `Total Amount     : ${formatINR(totalAmount)}`,
      `40% Advance      : ${formatINR(advance40)} (Escrow at Booking)`,
      `60% Balance      : ${formatINR(remaining60)} (On Customer Sign-Off)`,
      "------------------------------------------------------------",
      "Service Terms:",
      "1. Slot is reserved upon 40% advance escrow payment.",
      "2. Decorator performs GPS check-in & uploads Before/After photos.",
      "3. Remaining 60% is released only after Customer Sign-Off.",
    ];
    const blob = buildPdfBlob(lines);
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `DecorConnect-Contract-${eventDate}.pdf`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handlePayAndConfirm = async () => {
    setBookingError("");
    if (!lockId || secondsLeft <= 0) {
      setBookingError("Slot lock expired. Please re-lock your slot.");
      setStep(2);
      return;
    }
    if (!paymentRefInput.trim()) {
      setBookingError(
        paymentMethod === "UPI"
          ? "Enter your UPI ID (e.g., name@upi) to pay."
          : paymentMethod === "Card"
          ? "Enter last 4 digits or card reference."
          : "Select bank / enter reference."
      );
      return;
    }

    setPaying(true);
    try {
      const fullVenue = `${venueName ? `${venueName}, ` : ""}${venueAddress}, ${city} - ${pincode}`;
      await onConfirmBooking({
        eventDate,
        eventTime,
        eventCategory,
        venue: fullVenue,
        venueName,
        city,
        pincode,
        lat,
        lng,
        phone,
        customerName,
        customerEmail,
        addons: selectedAddons,
        totalAmount,
        advanceAmount: advance40,
        remainingAmount: remaining60,
        lockId,
        paymentMethod,
        paymentRef: paymentRefInput.trim(),
      });
    } catch (err) {
      setBookingError(
        err instanceof Error ? err.message : "Payment or slot confirmation failed."
      );
    } finally {
      setPaying(false);
    }
  };

  const mapLat = Number(lat) || 13.0827;
  const mapLng = Number(lng) || 80.2707;
  const mapEmbedUrl = `https://www.openstreetmap.org/export/embed.html?bbox=${mapLng - 0.015}%2C${mapLat - 0.012}%2C${mapLng + 0.015}%2C${mapLat + 0.012}&layer=mapnik&marker=${mapLat}%2C${mapLng}`;

  const stepLabels = [
    { num: 1, label: "Details" },
    { num: 2, label: "Summary & Lock" },
    { num: 3, label: "PDF Contract" },
    { num: 4, label: "Pay 40%" },
  ] as const;

  return (
    <div className="space-y-4">
      {/* Compact Stepper */}
      <div className="grid grid-cols-4 gap-1.5">
        {stepLabels.map((s) => (
          <div
            key={s.num}
            className={`rounded-lg px-2 py-1.5 text-center text-[11px] font-semibold transition ${
              step === s.num
                ? "bg-[#24384A] text-white"
                : step > s.num
                ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                : "bg-white text-muted-foreground border border-border"
            }`}
          >
            {s.num}. {s.label}
          </div>
        ))}
      </div>

      {/* Price Summary Strip */}
      <div className="rounded-xl border border-border bg-white p-3 text-xs space-y-1">
        <div className="flex justify-between">
          <span className="text-muted-foreground">Total Amount</span>
          <span className="font-bold text-[#24384A]">{formatINR(totalAmount)}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-muted-foreground">40% Advance Now</span>
          <span className="font-bold text-[#D99A28]">{formatINR(advance40)}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-muted-foreground">60% on Sign-Off</span>
          <span className="font-medium text-[#24384A]">{formatINR(remaining60)}</span>
        </div>
      </div>

      {bookingError && (
        <div className="flex items-start gap-2 rounded-xl border border-rose-300 bg-rose-50 px-3 py-2.5 text-xs font-medium text-rose-800">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-rose-600" />
          <span>{bookingError}</span>
        </div>
      )}

      {/* STEP 1: CUSTOMIZE + EVENT + VENUE + CUSTOMER */}
      {step === 1 && (
        <div className="space-y-4">
          {decorators && decorators.length > 0 && onSelectDecoratorId && (
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[#24384A]">Studio</span>
              <select
                value={selectedDecoratorId}
                onChange={(e) => onSelectDecoratorId(e.target.value)}
                className="h-10 w-full rounded-xl border border-border bg-white px-3 text-sm text-[#24384A]"
              >
                {decorators.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.studioName} • {d.city}
                  </option>
                ))}
              </select>
            </label>
          )}

          {/* Package & Add-ons */}
          <div className="rounded-xl border border-border bg-white p-3 space-y-2.5">
            <div className="flex items-center gap-2.5">
              {packageImage && (
                <img
                  src={packageImage}
                  alt={packageTitle}
                  className="h-12 w-14 rounded-lg object-cover shrink-0 border border-border"
                />
              )}
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-semibold text-[#24384A]">{packageTitle}</p>
                <p className="text-[11px] text-muted-foreground">Base: {formatINR(packagePrice)}</p>
              </div>
            </div>

            <div className="border-t border-border pt-2 space-y-1.5">
              <p className="text-[11px] font-semibold text-[#24384A] flex items-center gap-1">
                <Plus className="h-3 w-3 text-[#D99A28]" /> Add-ons
              </p>
              {availableAddons.map((addon) => {
                const checked = selectedAddonIds.includes(addon.id);
                return (
                  <label
                    key={addon.id}
                    className={`flex items-center justify-between rounded-lg border px-2.5 py-1.5 text-xs cursor-pointer ${
                      checked ? "border-[#D99A28] bg-[#FDF5E8]/70" : "border-border bg-[#FFF9F5]"
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setSelectedAddonIds((prev) =>
                            checked ? prev.filter((id) => id !== addon.id) : [...prev, addon.id]
                          )
                        }
                        className="accent-[#D99A28]"
                      />
                      <span className="text-[#24384A]">{addon.label}</span>
                    </span>
                    <span className="font-semibold text-[#D99A28]">+{formatINR(addon.price)}</span>
                  </label>
                );
              })}
            </div>
          </div>

          {/* Availability Calendar */}
          {activeDecoratorId && (
            <div className="rounded-xl border border-border bg-white p-3 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#24384A] flex items-center gap-1.5">
                  <CalendarDays className="h-3.5 w-3.5 text-[#D99A28]" />
                  Availability
                </span>
                <span className="text-[11px] text-muted-foreground">
                  {loadingAvailability ? "Checking..." : `Max ${maxEventsPerDay}/day`}
                </span>
              </div>

              <div className="flex items-center justify-between rounded-lg bg-[#FFF9F5] px-2.5 py-1 border border-border">
                <button
                  type="button"
                  onClick={() => {
                    if (calMonth === 0) {
                      setCalMonth(11);
                      setCalYear((y) => y - 1);
                    } else setCalMonth((m) => m - 1);
                  }}
                  className="p-1 text-[#24384A] cursor-pointer"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                </button>
                <span className="text-xs font-semibold text-[#24384A]">
                  {MONTH_NAMES[calMonth]} {calYear}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    if (calMonth === 11) {
                      setCalMonth(0);
                      setCalYear((y) => y + 1);
                    } else setCalMonth((m) => m + 1);
                  }}
                  className="p-1 text-[#24384A] cursor-pointer"
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-medium text-muted-foreground">
                {WEEKDAYS.map((w) => (
                  <div key={w}>{w}</div>
                ))}
              </div>
              <div className="grid grid-cols-7 gap-1">
                {Array.from({ length: calendarDays.firstWeekday }).map((_, i) => (
                  <div key={`e-${i}`} />
                ))}
                {calendarDays.days.map((d) => {
                  const unavail = isDateUnavailable(d.dateStr);
                  const isSelected = eventDate === d.dateStr;
                  return (
                    <button
                      key={d.dateStr}
                      type="button"
                      disabled={unavail}
                      onClick={() => {
                        setEventDate(d.dateStr);
                        setBookingError("");
                      }}
                      className={`h-7 rounded-md text-[11px] font-semibold transition ${
                        isSelected
                          ? "bg-[#24384A] text-white"
                          : unavail
                          ? "bg-rose-50 text-rose-400 line-through cursor-not-allowed"
                          : "bg-emerald-50 text-emerald-700 hover:bg-emerald-100 cursor-pointer"
                      }`}
                    >
                      {d.day}
                    </button>
                  );
                })}
              </div>

              {selectedDateStatus && (
                <p
                  className={`text-[11px] font-semibold ${
                    selectedDateStatus.ok ? "text-emerald-700" : "text-rose-600"
                  }`}
                >
                  {selectedDateStatus.reason}
                </p>
              )}
            </div>
          )}

          {/* Event Details */}
          <div className="grid gap-2.5 sm:grid-cols-3">
            <label className="space-y-1">
              <span className="text-[11px] font-medium text-[#24384A]">Category *</span>
              <select
                value={eventCategory}
                onChange={(e) => setEventCategory(e.target.value)}
                className="h-9 w-full rounded-lg border border-border bg-white px-2.5 text-xs text-[#24384A]"
              >
                <option value="Wedding">Wedding</option>
                <option value="Birthday">Birthday</option>
                <option value="Engagement / Haldi">Engagement / Haldi</option>
                <option value="Corporate">Corporate</option>
                <option value="Reception">Reception</option>
              </select>
            </label>
            <label className="space-y-1">
              <span className="text-[11px] font-medium text-[#24384A]">Event Date *</span>
              <input
                type="date"
                value={eventDate}
                min={todayStr}
                onChange={(e) => setEventDate(e.target.value)}
                className="h-9 w-full rounded-lg border border-border bg-white px-2.5 text-xs text-[#24384A]"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[11px] font-medium text-[#24384A]">Event Time</span>
              <input
                type="time"
                value={eventTime}
                onChange={(e) => setEventTime(e.target.value)}
                className="h-9 w-full rounded-lg border border-border bg-white px-2.5 text-xs text-[#24384A]"
              />
            </label>
          </div>

          {/* Venue Details + Interactive Map */}
          <div className="rounded-xl border border-border bg-white p-3 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#24384A] flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5 text-[#D99A28]" /> Venue Details
              </span>
              <button
                type="button"
                onClick={handleUseCurrentLocation}
                disabled={locating}
                className="inline-flex items-center gap-1 rounded-full border border-border bg-[#FFF9F5] px-2.5 py-1 text-[11px] font-semibold text-[#24384A] hover:border-[#D99A28] cursor-pointer"
              >
                <LocateFixed className="h-3 w-3 text-[#D99A28]" />
                {locating ? "Locating..." : "Use My Current Location"}
              </button>
            </div>

            <div className="grid gap-2 sm:grid-cols-2">
              <input
                type="text"
                value={venueName}
                onChange={(e) => setVenueName(e.target.value)}
                placeholder="Venue Name (e.g., Taj Hall)"
                className="h-9 w-full rounded-lg border border-border bg-[#FFF9F5] px-2.5 text-xs"
              />
              <input
                type="text"
                value={venueAddress}
                onChange={(e) => setVenueAddress(e.target.value)}
                placeholder="Full Venue Address *"
                className="h-9 w-full rounded-lg border border-border bg-[#FFF9F5] px-2.5 text-xs"
              />
              <input
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="City *"
                className="h-9 w-full rounded-lg border border-border bg-[#FFF9F5] px-2.5 text-xs"
              />
              <input
                type="text"
                value={pincode}
                onChange={(e) => setPincode(e.target.value)}
                placeholder="Pincode *"
                className="h-9 w-full rounded-lg border border-border bg-[#FFF9F5] px-2.5 text-xs"
              />
              <input
                type="number"
                step="any"
                value={lat}
                onChange={(e) => setLat(e.target.value)}
                placeholder="Latitude"
                className="h-9 w-full rounded-lg border border-border bg-[#FFF9F5] px-2.5 text-xs"
              />
              <input
                type="number"
                step="any"
                value={lng}
                onChange={(e) => setLng(e.target.value)}
                placeholder="Longitude"
                className="h-9 w-full rounded-lg border border-border bg-[#FFF9F5] px-2.5 text-xs"
              />
            </div>

            <div className="overflow-hidden rounded-lg border border-border">
              <iframe
                title="Venue Map"
                src={mapEmbedUrl}
                className="h-36 w-full border-0"
                loading="lazy"
              />
            </div>
            <p className="text-[10px] text-muted-foreground">
              Note: Adjust address or coordinates manually if venue differs from current location.
            </p>
          </div>

          {/* Customer Details */}
          <div className="grid gap-2 sm:grid-cols-3">
            <input
              type="text"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="Customer Name *"
              className="h-9 w-full rounded-lg border border-border bg-white px-2.5 text-xs"
            />
            <input
              type="email"
              value={customerEmail}
              onChange={(e) => setCustomerEmail(e.target.value)}
              placeholder="Email *"
              className="h-9 w-full rounded-lg border border-border bg-white px-2.5 text-xs"
            />
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="Mobile Number *"
              className="h-9 w-full rounded-lg border border-border bg-white px-2.5 text-xs"
            />
          </div>

          <button
            type="button"
            onClick={() => {
              if (!eventDate || !selectedDateStatus?.ok) {
                setBookingError(selectedDateStatus?.reason || "Select an available date.");
                return;
              }
              if (!venueAddress.trim() || !city.trim() || !pincode.trim()) {
                setBookingError("Venue Address, City, and Pincode are required.");
                return;
              }
              if (!customerName.trim() || !customerEmail.trim() || !phone.trim()) {
                setBookingError("Customer Name, Email, and Mobile Number are required.");
                return;
              }
              setBookingError("");
              setStep(2);
            }}
            className="w-full rounded-full bg-[#D99A28] py-3 text-sm font-semibold text-white hover:brightness-105 cursor-pointer"
          >
            Review Booking Summary
          </button>
        </div>
      )}

      {/* STEP 2: BOOKING SUMMARY + 10-MIN SERVER SLOT LOCK */}
      {step === 2 && (
        <div className="rounded-xl border border-border bg-white p-4 space-y-3">
          <p className="text-xs font-bold uppercase tracking-wider text-[#24384A]">
            Booking Summary
          </p>
          <div className="space-y-1.5 text-xs border-t border-b border-border py-3">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Package</span>
              <span className="font-semibold text-[#24384A]">{packageTitle}</span>
            </div>
            {selectedAddons.length > 0 && (
              <div className="flex justify-between">
                <span className="text-muted-foreground">Add-ons</span>
                <span className="font-medium text-[#24384A] text-right">
                  {selectedAddons.map((a) => a.label).join(", ")}
                </span>
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-muted-foreground">Event</span>
              <span className="font-semibold text-[#24384A]">
                {eventCategory} • {eventDate} ({eventTime || "TBD"})
              </span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-muted-foreground shrink-0">Venue</span>
              <span className="font-medium text-[#24384A] text-right">
                {venueName ? `${venueName}, ` : ""}{venueAddress}, {city} - {pincode}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Customer</span>
              <span className="font-medium text-[#24384A]">
                {customerName} • {phone}
              </span>
            </div>
            <div className="flex justify-between pt-1 font-bold text-[#24384A]">
              <span>Total Amount</span>
              <span className="text-[#D99A28]">{formatINR(totalAmount)}</span>
            </div>
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setStep(1)}
              className="w-1/3 rounded-full border border-border py-2.5 text-xs font-semibold text-[#24384A] cursor-pointer"
            >
              Edit
            </button>
            <button
              type="button"
              disabled={lockingSlot}
              onClick={handleAcquireLock}
              className="flex-1 rounded-full bg-[#24384A] py-2.5 text-xs font-semibold text-white hover:bg-[#1B2B3A] disabled:opacity-60 cursor-pointer"
            >
              {lockingSlot ? "Locking Slot..." : "Lock Slot (10 Mins) & Continue"}
            </button>
          </div>
        </div>
      )}

      {/* STEP 3: PDF SERVICE CONTRACT */}
      {step === 3 && (
        <div className="rounded-xl border border-border bg-white p-4 space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-[#24384A] flex items-center gap-1.5">
              <FileText className="h-4 w-4 text-[#D99A28]" />
              PDF Service Contract
            </p>
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-700">
              <Clock className="h-3 w-3" /> {formatTimer(secondsLeft)}
            </span>
          </div>

          <div className="rounded-lg bg-[#FFF9F5] border border-border p-3 text-xs space-y-1">
            <p><strong>Studio:</strong> {decoratorName}</p>
            <p><strong>Package:</strong> {packageTitle} ({formatINR(totalAmount)})</p>
            <p><strong>Event:</strong> {eventCategory} • {eventDate} {eventTime}</p>
            <p><strong>Terms:</strong> 40% advance at booking, 60% on completion sign-off.</p>
          </div>

          <button
            type="button"
            onClick={handleDownloadPdfContract}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-border bg-[#FFF9F5] py-2 text-xs font-semibold text-[#24384A] hover:border-[#D99A28] cursor-pointer"
          >
            <Download className="h-3.5 w-3.5 text-[#D99A28]" />
            Download PDF Contract
          </button>

          <label className="flex items-center gap-2 text-xs text-[#24384A] cursor-pointer">
            <input
              type="checkbox"
              checked={contractAccepted}
              onChange={(e) => setContractAccepted(e.target.checked)}
              className="accent-[#D99A28]"
            />
            <span>I accept the Service Contract terms.</span>
          </label>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setStep(2)}
              className="w-1/3 rounded-full border border-border py-2.5 text-xs font-semibold text-[#24384A] cursor-pointer"
            >
              Back
            </button>
            <button
              type="button"
              disabled={!contractAccepted}
              onClick={() => setStep(4)}
              className="flex-1 rounded-full bg-[#24384A] py-2.5 text-xs font-semibold text-white disabled:opacity-40 cursor-pointer"
            >
              Proceed to 40% Payment
            </button>
          </div>
        </div>
      )}

      {/* STEP 4: 40% ADVANCE PAYMENT (ESCROW) */}
      {step === 4 && (
        <div className="rounded-xl border border-border bg-white p-4 space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-[#24384A] flex items-center gap-1.5">
              <CreditCard className="h-4 w-4 text-[#D99A28]" />
              Pay 40% Advance ({formatINR(advance40)})
            </p>
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
              <ShieldCheck className="h-3.5 w-3.5" /> Escrow Held
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2">
            {(["UPI", "Card", "NetBanking"] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setPaymentMethod(m)}
                className={`rounded-lg border py-2 text-xs font-semibold cursor-pointer ${
                  paymentMethod === m
                    ? "border-[#D99A28] bg-[#FCE8E5]/60 text-[#24384A]"
                    : "border-border bg-[#FFF9F5] text-muted-foreground"
                }`}
              >
                {m}
              </button>
            ))}
          </div>

          <input
            type="text"
            value={paymentRefInput}
            onChange={(e) => setPaymentRefInput(e.target.value)}
            placeholder={
              paymentMethod === "UPI"
                ? "Enter UPI ID (e.g., name@okaxis)"
                : paymentMethod === "Card"
                ? "Card Last 4 Digits / Ref"
                : "Bank Name / Ref"
            }
            className="h-9 w-full rounded-lg border border-border bg-[#FFF9F5] px-3 text-xs outline-none focus:border-[#D99A28]"
          />

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setStep(3)}
              className="w-1/3 rounded-full border border-border py-2.5 text-xs font-semibold text-[#24384A] cursor-pointer"
            >
              Back
            </button>
            <button
              type="button"
              disabled={paying}
              onClick={handlePayAndConfirm}
              className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-full bg-[#D99A28] py-2.5 text-xs font-semibold text-white hover:brightness-105 disabled:opacity-50 cursor-pointer"
            >
              <CheckCircle2 className="h-4 w-4" />
              {paying ? "Confirming..." : `Pay ${formatINR(advance40)} & Confirm`}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
