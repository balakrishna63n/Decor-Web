import { useEffect, useLayoutEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  Clock,
  CreditCard,
  FileDown,
  Lock,
  ShieldCheck,
} from "lucide-react";
import { api } from "../lib/api.js";
import { formatINR } from "../lib/format.js";
import { downloadBookingContractPdf } from "../lib/contractPdf.js";
import { useEventContext } from "../context/EventContext.jsx";
import ConfettiCanvas from "../components/ConfettiCanvas.jsx";

const BOOKING_STEPS = [
  { step: 1, title: "Customer Info" },
  { step: 2, title: "Schedule & Venue" },
  { step: 3, title: "Add-ons" },
  { step: 4, title: "Contract & Pay" },
];

const INPUT_CLASS =
  "h-11 w-full rounded-xl border border-[#DDD5C8] bg-[#F4EFE5]/50 px-3.5 text-sm text-[#20211F] placeholder:text-[#20211F]/40 outline-none transition-all focus:border-[#9E3024] focus:bg-white focus:ring-2 focus:ring-[#9E3024]/15";

function formatCountdown(ms) {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const m = String(Math.floor(totalSec / 60)).padStart(2, "0");
  const s = String(totalSec % 60).padStart(2, "0");
  return `${m}:${s}`;
}

export default function BookPackagePage() {
  const { packageId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const currentUrl = `${location.pathname}${location.search}${location.hash}`;
  const { packages, decoratorsList, session, publicSettings, placeDecoratorOrder } =
    useEventContext();

  const pkg = packages.find((p) => p.id === packageId);
  const decorator = decoratorsList.find((d) => d.id === pkg?.decoratorId);

  const advPct = publicSettings?.advancePct || 40;
  const gstPct = publicSettings?.gstPct ?? 18;

  const draftKey = `decor_booking_draft_${packageId}`;

  const [initialDraft] = useState(() => {
    try {
      const raw = localStorage.getItem(`decor_booking_draft_${packageId}`);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });

  const [currentStep, setCurrentStep] = useState(initialDraft?.currentStep || 1);

  // Customer auto-filled fields
  const [customerName, setCustomerName] = useState(initialDraft?.customerName || "");
  const [customerEmail, setCustomerEmail] = useState(initialDraft?.customerEmail || "");
  const [customerPhone, setCustomerPhone] = useState(initialDraft?.customerPhone || "");

  // Event & Venue fields
  const [eventDate, setEventDate] = useState(initialDraft?.eventDate || "");
  const [startTime, setStartTime] = useState(initialDraft?.startTime || "");
  const [endTime, setEndTime] = useState(initialDraft?.endTime || "");
  const [venueName, setVenueName] = useState(initialDraft?.venueName || "");
  const [venueAddress, setVenueAddress] = useState(initialDraft?.venueAddress || "");
  const [city, setCity] = useState(initialDraft?.city || "");
  const [pincode, setPincode] = useState(initialDraft?.pincode || "");

  // Add-ons & instructions
  const [selectedAddons, setSelectedAddons] = useState(
    Array.isArray(initialDraft?.selectedAddons) ? initialDraft.selectedAddons : []
  );
  const [specialInstructions, setSpecialInstructions] = useState(
    initialDraft?.specialInstructions || ""
  );

  // Slot lock, timer, contract & payment
  const [lockInfo, setLockInfo] = useState(null);
  const [remainingMs, setRemainingMs] = useState(0);
  const [locking, setLocking] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState("UPI");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [confirmedBooking, setConfirmedBooking] = useState(null);

  const [contractId] = useState(
    () => `CNT-${Date.now().toString(36).toUpperCase()}`
  );

  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, [packageId]);

  useEffect(() => {
    if (!session) return;
    setCustomerName((prev) => prev || session.name || "");
    setCustomerEmail((prev) => prev || session.email || "");
    if (session.id) {
      api
        .get(`/users/${encodeURIComponent(session.id)}`)
        .then((res) => {
          const u = res?.user;
          if (u?.name) setCustomerName((prev) => prev || u.name);
          if (u?.email) setCustomerEmail((prev) => prev || u.email);
          if (u?.phone) setCustomerPhone((prev) => prev || u.phone);
          if (u?.city) setCity((prev) => prev || u.city);
        })
        .catch((err) => {
          console.warn("Could not prefill booking customer details:", err?.message || "Unknown error");
        });
    }
  }, [session]);

  // 10-minute slot lock countdown & automatic release on expiry
  useEffect(() => {
    if (!lockInfo?.expiresAt || confirmedBooking) return undefined;

    const releaseExpired = async (lockId) => {
      try {
        await api.delete(`/slot-locks/${encodeURIComponent(lockId)}`);
      } catch (err) {
        console.warn("Could not release expired slot lock:", err?.message || "Unknown error");
      }
      setLockInfo(null);
      setRemainingMs(0);
      setError("Payment timer expired (10:00). The slot lock has been released—please re-check availability.");
    };

    const tick = () => {
      const diff = new Date(lockInfo.expiresAt).getTime() - Date.now();
      if (diff <= 0) {
        releaseExpired(lockInfo.lockId);
        return false;
      }
      setRemainingMs(diff);
      return true;
    };

    if (!tick()) return undefined;
    const timer = setInterval(() => {
      if (!tick()) clearInterval(timer);
    }, 1000);
    return () => clearInterval(timer);
  }, [lockInfo, confirmedBooking]);

  const availableAddons = useMemo(() => {
    if (!pkg || !Array.isArray(pkg.additionalServices)) return [];
    return pkg.additionalServices
      .filter((a) => a && (a.name || a.title))
      .map((a, idx) => ({
        id: a.id || `addon-${idx}`,
        name: a.name || a.title,
        price: Number(a.price) || 0,
      }));
  }, [pkg]);

  const basePrice = Number(pkg?.price) || 0;
  const addonsTotal = selectedAddons.reduce((sum, a) => sum + (Number(a.price) || 0), 0);
  const transportFee = Number(pkg?.transportFee) || 0;
  const subtotal = basePrice + addonsTotal + transportFee;
  const taxAmount = Math.round((subtotal * gstPct) / 100);
  const totalAmount = subtotal + taxAmount;
  const advanceAmount = Math.round((totalAmount * advPct) / 100);
  const remainingAmount = totalAmount - advanceAmount;

  const pkgImage = pkg?.image || pkg?.photos?.[0] || "/images/wedding-1.jpg";
  const decoratorName = pkg?.decoratorName || decorator?.studioName || "Verified Studio";

  const toggleAddon = (addon) => {
    setSelectedAddons((prev) =>
      prev.some((a) => a.id === addon.id)
        ? prev.filter((a) => a.id !== addon.id)
        : [...prev, addon]
    );
  };

  const handleCheckAndLockSlot = async () => {
    if (!session) {
      navigate("/login", { state: { from: currentUrl } });
      return;
    }
    if (!eventDate) {
      setError("Please select an Event Date first.");
      return;
    }
    if (!city.trim() || !pincode.trim()) {
      setError("Please enter City and Pincode to verify service radius.");
      return;
    }
    setLocking(true);
    setError("");
    try {
      const res = await api.post("/slot-locks", {
        decoratorId: pkg.decoratorId,
        eventDate,
        city: city.trim(),
        pincode: pincode.trim(),
      });
      setLockInfo(res);
      setRemainingMs(Math.max(0, new Date(res.expiresAt).getTime() - Date.now()));
    } catch (err) {
      setLockInfo(null);
      setError(err?.message || "Slot unavailable for the selected date or location.");
    } finally {
      setLocking(false);
    }
  };

  const handleReleaseSlot = async () => {
    if (!lockInfo?.lockId) return;
    try {
      await api.delete(`/slot-locks/${encodeURIComponent(lockInfo.lockId)}`);
    } catch (err) {
      console.warn("Could not release slot lock:", err?.message || "Unknown error");
      setError("Could not release the slot lock on the server, but your local selection has been cleared.");
    }
    setLockInfo(null);
    setRemainingMs(0);
  };

  const handleDownloadContract = () => {
    downloadBookingContractPdf({
      contractId,
      customerName: customerName.trim(),
      customerEmail: customerEmail.trim(),
      customerPhone: customerPhone.trim(),
      decoratorName,
      packageTitle: pkg.title,
      category: pkg.category || "Event",
      eventDate: eventDate || "TBD",
      startTime,
      endTime,
      venueName: venueName.trim(),
      venueAddress: venueAddress.trim(),
      city: city.trim(),
      pincode: pincode.trim(),
      basePrice,
      addonsTotal,
      transportFee,
      taxAmount,
      totalAmount,
      advanceAmount,
      remainingAmount,
      specialInstructions: specialInstructions.trim(),
    });
  };

  const saveDraft = (nextStep) => {
    try {
      localStorage.setItem(
        draftKey,
        JSON.stringify({
          currentStep: nextStep,
          customerName,
          customerEmail,
          customerPhone,
          eventDate,
          startTime,
          endTime,
          venueName,
          venueAddress,
          city,
          pincode,
          selectedAddons,
          specialInstructions,
        })
      );
    } catch {
      // Ignore storage errors
    }
  };

  const handleNextStep = async () => {
    setError("");
    if (currentStep === 1) {
      if (!customerName.trim() || !customerEmail.trim() || !customerPhone.trim()) {
        setError("Customer name, email, and mobile number are required.");
        return;
      }
      saveDraft(2);
      setCurrentStep(2);
      return;
    }

    if (currentStep === 2) {
      if (
        !eventDate ||
        !startTime ||
        !endTime ||
        !venueName.trim() ||
        !venueAddress.trim() ||
        !city.trim() ||
        !pincode.trim()
      ) {
        setError("Please fill event date, start/end time, venue name, address, city, and pincode.");
        return;
      }
      if (!lockInfo?.lockId || remainingMs <= 0) {
        setLocking(true);
        try {
          const res = await api.post("/slot-locks", {
            decoratorId: pkg.decoratorId,
            eventDate,
            city: city.trim(),
            pincode: pincode.trim(),
          });
          setLockInfo(res);
          setRemainingMs(Math.max(0, new Date(res.expiresAt).getTime() - Date.now()));
        } catch (err) {
          setLockInfo(null);
          setError(err?.message || "Slot unavailable for the selected date or location.");
          return;
        } finally {
          setLocking(false);
        }
      }
      saveDraft(3);
      setCurrentStep(3);
      return;
    }

    if (currentStep === 3) {
      saveDraft(4);
      setCurrentStep(4);
    }
  };

  const handleConfirmBooking = async (e) => {
    e.preventDefault();
    if (!session) {
      navigate("/login", { state: { from: currentUrl } });
      return;
    }
    if (
      !customerName.trim() ||
      !customerEmail.trim() ||
      !customerPhone.trim() ||
      !eventDate ||
      !startTime ||
      !endTime ||
      !venueName.trim() ||
      !venueAddress.trim() ||
      !city.trim() ||
      !pincode.trim()
    ) {
      setError("Please fill all required customer, date/time, and venue fields.");
      return;
    }
    if (!lockInfo?.lockId || remainingMs <= 0) {
      setError("Please check availability and lock the slot before paying the advance.");
      return;
    }
    if (!acceptedTerms) {
      setError("Please accept the Booking Terms & Cancellation Policy.");
      return;
    }

    setSubmitting(true);
    setError("");
    try {
      const paymentRef = `PAY-${Date.now().toString(36).toUpperCase()}`;
      const created = await placeDecoratorOrder({
        decoratorId: pkg.decoratorId,
        decoratorName,
        customerId: session.id,
        customerName: customerName.trim(),
        customerEmail: customerEmail.trim(),
        customerPhone: customerPhone.trim(),
        packageId: pkg.id,
        packageTitle: pkg.title,
        packageImage: pkgImage,
        category: pkg.category,
        eventDate,
        startTime,
        endTime,
        venue: `${venueName.trim()}, ${venueAddress.trim()}, ${city.trim()} - ${pincode.trim()}`,
        venueName: venueName.trim(),
        venueAddress: venueAddress.trim(),
        city: city.trim(),
        pincode: pincode.trim(),
        addons: selectedAddons,
        specialInstructions: specialInstructions.trim(),
        basePrice,
        addonsTotal,
        transportFee,
        taxAmount,
        totalAmount,
        advanceAmount,
        remainingAmount,
        paymentMethod,
        paymentRef,
        contractId,
        lockId: lockInfo.lockId,
      });
      try {
        localStorage.removeItem(draftKey);
      } catch {
        // Ignore storage errors
      }
      setConfirmedBooking(created);
    } catch (err) {
      setError(err?.message || "Payment or booking confirmation failed.");
    } finally {
      setSubmitting(false);
    }
  };

  if (!pkg) {
    return (
      <div className="mx-auto min-h-[calc(100vh-4rem)] max-w-4xl px-4 py-20 text-center space-y-4">
        <h1 className="font-serif text-3xl font-semibold text-[#20211F]">Package Not Found</h1>
        <Link
          to="/occasions/all"
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#9E3024] px-5 py-2.5 text-xs font-semibold text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Browse Packages
        </Link>
      </div>
    );
  }

  if (confirmedBooking) {
    return (
      <div className="mx-auto min-h-[calc(100vh-4rem)] max-w-2xl px-3.5 py-10 sm:px-4 sm:py-14 space-y-6">
        <ConfettiCanvas />
        <div className="rounded-2xl border border-emerald-200 bg-white p-5 sm:p-8 text-center shadow-sm space-y-5">
          <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-600" />
          <div className="space-y-1">
            <h1 className="font-serif text-2xl sm:text-3xl leading-tight font-semibold text-[#20211F]">
              {confirmedBooking.advancePaid ? "Booking Confirmed" : "Booking Saved — Pending Payment"}
            </h1>
            <p className="text-xs text-muted-foreground">
              Booking ID:{" "}
              <span className="font-mono font-semibold text-[#20211F]">
                {confirmedBooking.id}
              </span>
            </p>
          </div>

          <div className="rounded-xl border border-[#DDD5C8] bg-[#F4EFE5] p-4 text-left text-xs space-y-2.5">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-0.5 sm:gap-3">
              <span className="text-muted-foreground">Package</span>
              <span className="font-semibold text-[#20211F] sm:text-right break-words">
                {confirmedBooking.eventTitle}
              </span>
            </div>
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-0.5 sm:gap-3">
              <span className="text-muted-foreground">Decorator</span>
              <span className="font-semibold text-[#20211F] sm:text-right break-words">
                {confirmedBooking.decoratorName}
              </span>
            </div>
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-0.5 sm:gap-3">
              <span className="text-muted-foreground">Date &amp; Time</span>
              <span className="font-semibold tabular-nums text-[#20211F] sm:text-right">
                {confirmedBooking.eventDate} • {confirmedBooking.eventTime}
              </span>
            </div>
            <div className="flex items-center justify-between gap-3 pt-1 border-t border-[#DDD5C8]/70">
              <span className="text-muted-foreground">
                {confirmedBooking.advancePaid ? `${advPct}% Advance Paid` : `${advPct}% Advance Due`}
              </span>
              <span className={`shrink-0 font-semibold tabular-nums ${confirmedBooking.advancePaid ? "text-emerald-700" : "text-[#9E3024]"}`}>
                {formatINR(confirmedBooking.advanceAmount)}
              </span>
            </div>
            <div className="flex items-start sm:items-center justify-between gap-3">
              <span className="text-muted-foreground leading-snug">
                {100 - advPct}% Remaining (on sign-off)
              </span>
              <span className="shrink-0 font-semibold tabular-nums text-[#20211F]">
                {formatINR(confirmedBooking.remainingAmount)}
              </span>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row justify-center gap-2.5 sm:gap-3 pt-1">
            <button
              type="button"
              onClick={handleDownloadContract}
              className="inline-flex w-full sm:w-auto items-center justify-center gap-1.5 rounded-xl border border-[#DDD5C8] px-5 py-2.5 text-xs font-semibold text-[#20211F] hover:bg-[#F4EFE5] cursor-pointer"
            >
              <FileDown className="h-3.5 w-3.5 text-[#9E3024]" /> Download Contract PDF
            </button>
            <Link
              to="/bookings"
              className="inline-flex w-full sm:w-auto items-center justify-center gap-1.5 rounded-xl bg-[#9E3024] px-6 py-2.5 text-xs font-semibold text-white hover:bg-[#80251C] transition-colors"
            >
              View My Bookings
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-[#F4EFE5]/50 pb-20">
      <div className="mx-auto max-w-6xl px-4 pt-6 sm:px-6 lg:px-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            to={`/occasions/${pkg.category || "all"}/${pkg.id}`}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#20211F]/75 hover:text-[#9E3024]"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Package
          </Link>
          {lockInfo?.lockId && remainingMs > 0 && (
            <div className="inline-flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-1.5 text-xs font-semibold text-amber-900">
              <Clock className="h-3.5 w-3.5 text-[#9E3024]" />
              Slot Locked: <span className="font-mono">{formatCountdown(remainingMs)}</span>
            </div>
          )}
        </div>

        <div>
          <h1 className="font-serif text-3xl font-semibold text-[#20211F]">Complete Your Booking</h1>
          <p className="text-xs text-muted-foreground mt-1">
            {decoratorName} • {pkg.title}
          </p>
        </div>

        {/* Stepper */}
        {session && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {BOOKING_STEPS.map((s) => (
              <button
                key={s.step}
                type="button"
                disabled={s.step > currentStep}
                onClick={() => s.step < currentStep && setCurrentStep(s.step)}
                className={`rounded-xl border px-3 py-2.5 text-center transition-all ${
                  currentStep === s.step
                    ? "border-[#9E3024] bg-[#FDF5E8] text-[#20211F]"
                    : s.step < currentStep
                    ? "border-emerald-200 bg-emerald-50 text-emerald-800 cursor-pointer"
                    : "border-[#DDD5C8] bg-white text-[#20211F]/50 cursor-default"
                }`}
              >
                <p className="text-xs font-semibold">
                  {s.step}. {s.title}
                </p>
              </button>
            ))}
          </div>
        )}

        {!session ? (
          <div className="rounded-2xl border border-[#DDD5C8] bg-white p-8 text-center space-y-4">
            <Lock className="mx-auto h-9 w-9 text-[#9E3024]" />
            <h2 className="font-serif text-2xl font-semibold text-[#20211F]">
              Sign in to Book This Package
            </h2>
            <p className="text-xs text-muted-foreground">
              Your profile details will be auto-filled once signed in.
            </p>
            <Link
              to="/login"
              state={{ from: currentUrl }}
              className="inline-block rounded-xl bg-[#9E3024] px-6 py-2.5 text-xs font-semibold text-white"
            >
              Sign In / Register
            </Link>
          </div>
        ) : (
          <form onSubmit={handleConfirmBooking} className="grid gap-8 lg:grid-cols-12 items-start">
            {/* Left Column: Step-by-Step Booking Fields */}
            <div className="lg:col-span-7 space-y-6">
              {error && (
                <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              {/* Step 1: Customer & Package Info */}
              {currentStep === 1 && (
                <section className="rounded-2xl border border-[#DDD5C8] bg-white p-6 shadow-xs space-y-4">
                  <h2 className="font-serif text-xl font-semibold text-[#20211F]">
                    1. Customer &amp; Studio Details
                  </h2>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <label className="block text-xs font-semibold text-[#20211F]">
                        Customer Name <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="text"
                        value={customerName}
                        onChange={(e) => setCustomerName(e.target.value)}
                        className={INPUT_CLASS}
                        required
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="block text-xs font-semibold text-[#20211F]">
                        Mobile Number <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="tel"
                        value={customerPhone}
                        onChange={(e) => setCustomerPhone(e.target.value)}
                        placeholder="10-digit mobile number"
                        className={INPUT_CLASS}
                        required
                      />
                    </div>
                    <div className="sm:col-span-2 space-y-1.5">
                      <label className="block text-xs font-semibold text-[#20211F]">
                        Email Address <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="email"
                        value={customerEmail}
                        onChange={(e) => setCustomerEmail(e.target.value)}
                        className={INPUT_CLASS}
                        required
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="block text-xs font-semibold text-[#20211F]">
                        Decorator Studio
                      </label>
                      <input type="text" value={decoratorName} readOnly className={`${INPUT_CLASS} opacity-80`} />
                    </div>
                    <div className="space-y-1.5">
                      <label className="block text-xs font-semibold text-[#20211F]">
                        Selected Package
                      </label>
                      <input type="text" value={pkg.title} readOnly className={`${INPUT_CLASS} opacity-80`} />
                    </div>
                  </div>
                </section>
              )}

              {/* Step 2: Event Date, Time & Venue */}
              {currentStep === 2 && (
                <section className="rounded-2xl border border-[#DDD5C8] bg-white p-6 shadow-xs space-y-4">
                  <h2 className="font-serif text-xl font-semibold text-[#20211F]">
                    2. Event Schedule &amp; Venue
                  </h2>
                  <div className="grid gap-4 sm:grid-cols-3">
                    <div className="space-y-1.5">
                      <label className="block text-xs font-semibold text-[#20211F]">
                        Event Date <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="date"
                        value={eventDate}
                        onChange={(e) => {
                          setEventDate(e.target.value);
                          if (lockInfo) handleReleaseSlot();
                        }}
                        className={INPUT_CLASS}
                        required
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="block text-xs font-semibold text-[#20211F]">
                        Start Time <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="time"
                        value={startTime}
                        onChange={(e) => setStartTime(e.target.value)}
                        className={INPUT_CLASS}
                        required
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="block text-xs font-semibold text-[#20211F]">
                        End Time <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="time"
                        value={endTime}
                        onChange={(e) => setEndTime(e.target.value)}
                        className={INPUT_CLASS}
                        required
                      />
                    </div>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="sm:col-span-2 space-y-1.5">
                      <label className="block text-xs font-semibold text-[#20211F]">
                        Venue Name <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="text"
                        value={venueName}
                        onChange={(e) => setVenueName(e.target.value)}
                        placeholder="e.g., Grand Ballroom"
                        className={INPUT_CLASS}
                        required
                      />
                    </div>
                    <div className="sm:col-span-2 space-y-1.5">
                      <label className="block text-xs font-semibold text-[#20211F]">
                        Full Venue Address <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="text"
                        value={venueAddress}
                        onChange={(e) => setVenueAddress(e.target.value)}
                        placeholder="Street, area, landmark"
                        className={INPUT_CLASS}
                        required
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="block text-xs font-semibold text-[#20211F]">
                        City <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="text"
                        value={city}
                        onChange={(e) => {
                          setCity(e.target.value);
                          if (lockInfo) handleReleaseSlot();
                        }}
                        placeholder="City"
                        className={INPUT_CLASS}
                        required
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="block text-xs font-semibold text-[#20211F]">
                        Pincode <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="text"
                        value={pincode}
                        onChange={(e) => {
                          setPincode(e.target.value);
                          if (lockInfo) handleReleaseSlot();
                        }}
                        placeholder="Pincode"
                        className={INPUT_CLASS}
                        required
                      />
                    </div>
                  </div>

                  <div className="border-t border-[#DDD5C8] pt-4 flex flex-wrap items-center justify-between gap-3">
                    <div className="text-xs text-muted-foreground">
                      {lockInfo?.lockId
                        ? `Slot ${lockInfo.lockId} reserved for ${formatCountdown(remainingMs)}`
                        : "Verify availability, service radius & daily booking limit"}
                    </div>
                    <button
                      type="button"
                      disabled={locking || !eventDate}
                      onClick={handleCheckAndLockSlot}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[#20211F] px-4 py-2 text-xs font-semibold text-[#20211F] hover:bg-[#20211F] hover:text-white disabled:opacity-50 cursor-pointer"
                    >
                      <CalendarDays className="h-3.5 w-3.5 text-[#9E3024]" />
                      {locking
                        ? "Checking..."
                        : lockInfo
                        ? "Slot Locked"
                        : "Check Availability & Lock Slot"}
                    </button>
                  </div>
                </section>
              )}

              {/* Step 3: Add-ons & Special Instructions */}
              {currentStep === 3 && (
                <section className="rounded-2xl border border-[#DDD5C8] bg-white p-6 shadow-xs space-y-4">
                  <h2 className="font-serif text-xl font-semibold text-[#20211F]">
                    3. Add-ons &amp; Instructions
                  </h2>

                  {availableAddons.length > 0 ? (
                    <div className="space-y-2">
                      <p className="text-xs font-semibold text-[#20211F]">Available Package Add-ons</p>
                      <div className="grid gap-2.5 sm:grid-cols-2">
                        {availableAddons.map((addon) => {
                          const checked = selectedAddons.some((a) => a.id === addon.id);
                          return (
                            <label
                              key={addon.id}
                              className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-xs cursor-pointer transition-colors ${
                                checked
                                  ? "border-[#9E3024] bg-[#FDF5E8]"
                                  : "border-[#DDD5C8] bg-[#F4EFE5]/40"
                              }`}
                            >
                              <span className="flex items-center gap-2 font-medium text-[#20211F]">
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() => toggleAddon(addon)}
                                  className="accent-[#D99A28]"
                                />
                                {addon.name}
                              </span>
                              <span className="font-semibold text-[#20211F]">
                                +{formatINR(addon.price)}
                              </span>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  ) : (
                    <p className="text-xs text-muted-foreground">
                      No optional add-ons listed for this package.
                    </p>
                  )}

                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-[#20211F]">
                      Special Instructions (Optional)
                    </label>
                    <textarea
                      rows={3}
                      value={specialInstructions}
                      onChange={(e) => setSpecialInstructions(e.target.value)}
                      placeholder="Color preferences, entry timing, or venue access notes..."
                      className="w-full rounded-xl border border-[#DDD5C8] bg-[#F4EFE5]/50 p-3.5 text-sm text-[#20211F] placeholder:text-[#20211F]/40 outline-none focus:border-[#9E3024] focus:bg-white"
                    />
                  </div>
                </section>
              )}

              {/* Step 4: Terms, Contract PDF & Advance Payment */}
              {currentStep === 4 && (
                <section className="rounded-2xl border border-[#DDD5C8] bg-white p-4 sm:p-6 shadow-xs space-y-5">
                  <h2 className="font-serif text-xl font-semibold text-[#20211F]">
                    4. Contract &amp; 40% Advance Payment
                  </h2>

                  <div className="rounded-xl border border-[#DDD5C8] bg-[#F4EFE5] p-3.5 sm:p-4 text-xs text-[#20211F]/80 space-y-2">
                    <p className="font-semibold text-[#20211F] flex items-center gap-1.5">
                      <ShieldCheck className="h-4 w-4 text-[#9E3024] shrink-0" />
                      Booking Terms &amp; Cancellation Policy
                    </p>
                    <ul className="list-disc pl-4 space-y-1">
                      <li>Slot is held for 10 minutes pending 40% advance payment.</li>
                      <li>14+ days prior: 80% advance refund · 7–13 days: 50% · &lt;7 days: non-refundable.</li>
                      <li>Remaining 60% is settled after setup verification &amp; sign-off.</li>
                    </ul>
                    <label className="flex items-start gap-2 pt-2 font-semibold text-[#20211F] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={acceptedTerms}
                        onChange={(e) => setAcceptedTerms(e.target.checked)}
                        className="accent-[#D99A28] mt-0.5 shrink-0"
                      />
                      <span>I accept the Booking Terms &amp; Cancellation Policy</span>
                    </label>
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
                    <span className="text-xs font-semibold text-[#20211F] flex items-center gap-1.5">
                      <CreditCard className="h-4 w-4 text-[#9E3024]" /> Payment Method
                    </span>
                    <select
                      value={paymentMethod}
                      onChange={(e) => setPaymentMethod(e.target.value)}
                      className="h-10 w-full sm:w-auto rounded-xl border border-[#DDD5C8] bg-white px-3 text-xs font-medium text-[#20211F] outline-none"
                    >
                      <option value="UPI">UPI</option>
                      <option value="Card">Credit / Debit Card</option>
                      <option value="NetBanking">NetBanking</option>
                    </select>
                  </div>

                  <button
                    type="button"
                    onClick={handleDownloadContract}
                    className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#DDD5C8] bg-white px-3 py-2.5 text-xs font-semibold text-[#20211F] hover:bg-[#F4EFE5] cursor-pointer"
                  >
                    <FileDown className="h-3.5 w-3.5 shrink-0 text-[#9E3024]" />
                    <span>Generate &amp; Download Contract (PDF)</span>
                  </button>
                </section>
              )}

              {/* Step Navigation */}
              <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-3 pt-2">
                {currentStep > 1 ? (
                  <button
                    type="button"
                    onClick={() => {
                      setError("");
                      setCurrentStep((s) => Math.max(1, s - 1));
                    }}
                    className="inline-flex w-full sm:w-auto items-center justify-center gap-1.5 rounded-xl border border-[#DDD5C8] bg-white px-5 py-2.5 text-xs font-semibold text-[#20211F] hover:bg-[#F4EFE5] cursor-pointer"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" /> Back
                  </button>
                ) : (
                  <div className="hidden sm:block" />
                )}

                {currentStep < 4 ? (
                  <button
                    type="button"
                    disabled={locking}
                    onClick={handleNextStep}
                    className="inline-flex w-full sm:w-auto items-center justify-center gap-1.5 rounded-xl bg-[#9E3024] px-6 py-2.5 text-xs font-semibold text-white hover:bg-[#80251C] disabled:opacity-50 cursor-pointer"
                  >
                    {locking ? "Checking Availability..." : "Save & Next"}
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                ) : (
                  <button
                    type="submit"
                    disabled={submitting || !lockInfo?.lockId || remainingMs <= 0 || !acceptedTerms}
                    className="w-full sm:w-auto rounded-xl bg-[#9E3024] px-5 sm:px-7 py-3 text-center text-[13px] sm:text-sm leading-snug font-semibold text-white shadow-sm hover:bg-[#80251C] disabled:opacity-50 cursor-pointer"
                  >
                    {submitting
                      ? "Processing Payment..."
                      : `Pay ${formatINR(advanceAmount)} Advance & Confirm Booking`}
                  </button>
                )}
              </div>
            </div>

            {/* Right Column: Sticky Booking Summary */}
            <aside className="lg:col-span-5">
              <div className="sticky top-24 rounded-2xl border border-[#DDD5C8] bg-white p-4 sm:p-6 shadow-xs space-y-5">
                <h2 className="font-serif text-xl font-semibold text-[#20211F]">
                  Booking Summary
                </h2>

                <div className="flex items-center gap-3.5 border-b border-[#DDD5C8] pb-4">
                  <img
                    src={pkgImage}
                    alt={pkg.title}
                    className="h-20 w-20 shrink-0 rounded-xl object-cover border border-[#DDD5C8]"
                  />
                  <div className="min-w-0">
                    <p className="truncate font-serif text-base font-semibold text-[#20211F]">
                      {pkg.title}
                    </p>
                    <p className="text-xs text-muted-foreground">{decoratorName}</p>
                    <p className="font-sans text-sm font-bold tabular-nums text-[#9E3024] mt-1">
                      {formatINR(basePrice)}
                    </p>
                  </div>
                </div>

                <div className="space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-muted-foreground">Base Package Price</span>
                    <span className="shrink-0 font-medium tabular-nums text-[#20211F]">{formatINR(basePrice)}</span>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-muted-foreground">Add-on Charges</span>
                    <span className="shrink-0 font-medium tabular-nums text-[#20211F]">{formatINR(addonsTotal)}</span>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-muted-foreground">Transport</span>
                    <span className="shrink-0 font-medium tabular-nums text-[#20211F]">{formatINR(transportFee)}</span>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-muted-foreground">Applicable Taxes ({gstPct}% GST)</span>
                    <span className="shrink-0 font-medium tabular-nums text-[#20211F]">{formatINR(taxAmount)}</span>
                  </div>
                  <div className="flex items-center justify-between gap-3 border-t border-[#DDD5C8] pt-2.5 text-sm font-bold text-[#20211F]">
                    <span>Total Amount</span>
                    <span className="shrink-0 tabular-nums">{formatINR(totalAmount)}</span>
                  </div>
                  <div className="flex items-center justify-between gap-3 text-emerald-700 font-semibold">
                    <span>{advPct}% Advance (Pay Now)</span>
                    <span className="shrink-0 tabular-nums">{formatINR(advanceAmount)}</span>
                  </div>
                  <div className="flex items-start justify-between gap-3 text-muted-foreground">
                    <span className="leading-snug">{100 - advPct}% Remaining (On Sign-Off)</span>
                    <span className="shrink-0 font-medium tabular-nums text-[#20211F]">{formatINR(remainingAmount)}</span>
                  </div>
                </div>
              </div>
            </aside>
          </form>
        )}
      </div>
    </div>
  );
}
