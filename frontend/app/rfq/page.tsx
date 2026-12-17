"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Check,
  CheckCircle2,
  Clock,
  FileText,
  ImagePlus,
  Loader2,
  LocateFixed,
  MapPin,
  Ruler,
  Sparkles,
  Trash2,
  User,
  Wallet,
} from "lucide-react";
import { formatINR } from "../data/marketplace";
import { useEventContext } from "../components/EventContext";

interface SubmittedRfqResult {
  rfq: {
    id: string;
    status: string;
    submittedAt: string;
    eventCategory: string;
    eventDate: string;
    city: string;
    pincode: string;
  };
  matchedCount: number;
  matchedDecorators: {
    decoratorId: string;
    studioName: string;
    distanceKm: number;
  }[];
}

type RfqStep = 1 | 2 | 3 | 4;

const STEPS: { step: RfqStep; title: string; subtitle: string }[] = [
  { step: 1, title: "Event Details", subtitle: "Category, Date & Time" },
  { step: 2, title: "Venue Details", subtitle: "Address & Dimensions" },
  { step: 3, title: "Decoration Requirements", subtitle: "Notes & Photos" },
  { step: 4, title: "Budget & Contact", subtitle: "Range & Customer Info" },
];

export default function RfqPage() {
  const { session, categoriesList, submitRfq } = useEventContext();
  const [currentStep, setCurrentStep] = useState<RfqStep>(1);
  const [completedSteps, setCompletedSteps] = useState<number[]>([]);

  // A. Event Details
  const [eventCategory, setEventCategory] = useState("Wedding");
  const [eventDate, setEventDate] = useState("");
  const [eventTime, setEventTime] = useState("");

  // B. Venue Details
  const [venueName, setVenueName] = useState("");
  const [venueAddress, setVenueAddress] = useState("");
  const [city, setCity] = useState("");
  const [pincode, setPincode] = useState("");
  const [venueLat, setVenueLat] = useState("");
  const [venueLng, setVenueLng] = useState("");
  const [lengthFt, setLengthFt] = useState("");
  const [widthFt, setWidthFt] = useState("");

  // C. Decoration Requirements
  const [requirements, setRequirements] = useState("");
  const [moodboardImages, setMoodboardImages] = useState<string[]>([]);
  const [venueImages, setVenueImages] = useState<string[]>([]);
  const [uploadingMoodboard, setUploadingMoodboard] = useState(false);
  const [uploadingVenue, setUploadingVenue] = useState(false);

  // D. Budget
  const [minBudget, setMinBudget] = useState("");
  const [maxBudget, setMaxBudget] = useState("");

  // E. Customer Details
  const [customerName, setCustomerName] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");

  // UI States
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<SubmittedRfqResult | null>(null);

  // Auto-fill customer details from logged-in account
  useEffect(() => {
    if (!session) return;
    if (session.name && !customerName) setCustomerName(session.name);
    if (session.email && !customerEmail) setCustomerEmail(session.email);

    if (session.email) {
      fetch(`/api/auth?email=${encodeURIComponent(session.email)}`, { cache: "no-store" })
        .then((res) => res.json())
        .then((data) => {
          if (data.ok && data.user) {
            if (data.user.name) setCustomerName((prev) => prev || data.user.name);
            if (data.user.email) setCustomerEmail((prev) => prev || data.user.email);
            if (data.user.phone) setCustomerPhone((prev) => prev || data.user.phone);
            if (data.user.city) setCity((prev) => prev || data.user.city);
          }
        })
        .catch(() => {});
    }
  }, [session]);

  const uploadImages = async (
    files: FileList | null,
    target: "moodboard" | "venue"
  ) => {
    if (!files || files.length === 0) return;
    const setBusy = target === "moodboard" ? setUploadingMoodboard : setUploadingVenue;
    const setList = target === "moodboard" ? setMoodboardImages : setVenueImages;

    setBusy(true);
    setError("");
    try {
      const uploadedUrls: string[] = [];
      for (const file of Array.from(files).slice(0, 6)) {
        const fd = new FormData();
        fd.append("file", file);
        const res = await fetch("/api/upload", { method: "POST", body: fd });
        const data = await res.json();
        if (data.ok && data.url) {
          uploadedUrls.push(data.url);
        }
      }
      if (uploadedUrls.length > 0) {
        setList((prev) => [...prev, ...uploadedUrls].slice(0, 6));
      }
    } catch {
      setError("Failed to upload image(s). Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const detectLocation = () => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setError("Geolocation is not supported by your browser.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setVenueLat(pos.coords.latitude.toFixed(6));
        setVenueLng(pos.coords.longitude.toFixed(6));
        setError("");
      },
      () => {
        setError("Unable to retrieve your location. Please enter coordinates manually.");
      }
    );
  };

  const validateStep = (step: RfqStep): string => {
    if (step === 1) {
      if (!eventCategory.trim()) return "Please select an Event Category.";
      if (!eventDate.trim()) return "Please select an Event Date.";
    }
    if (step === 2) {
      if (!venueAddress.trim()) return "Venue Address is required.";
      if (!city.trim()) return "City is required.";
      if (!pincode.trim()) return "Pincode is required.";
      if (!lengthFt || Number(lengthFt) <= 0)
        return "Please enter a valid Venue Length (in feet).";
      if (!widthFt || Number(widthFt) <= 0)
        return "Please enter a valid Venue Width (in feet).";
    }
    if (step === 3) {
      if (!requirements.trim()) return "Please enter your Decoration Requirements.";
    }
    if (step === 4) {
      if (minBudget && maxBudget && Number(minBudget) > Number(maxBudget))
        return "Minimum Budget cannot exceed Maximum Budget.";
      if (!customerName.trim()) return "Customer Name is required.";
      if (!customerEmail.trim()) return "Email Address is required.";
      if (!customerPhone.trim()) return "Mobile Number is required.";
    }
    return "";
  };

  const handleNext = () => {
    const err = validateStep(currentStep);
    if (err) {
      setError(err);
      return;
    }
    setError("");
    setCompletedSteps((prev) => (prev.includes(currentStep) ? prev : [...prev, currentStep]));
    if (currentStep < 4) {
      setCurrentStep((currentStep + 1) as RfqStep);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const handlePrevious = () => {
    setError("");
    if (currentStep > 1) {
      setCurrentStep((currentStep - 1) as RfqStep);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const err = validateStep(4);
    if (err) {
      setError(err);
      return;
    }

    if (!session || session.role !== "customer") {
      setError("Please register and log in with a Customer account before submitting your request.");
      return;
    }

    setError("");
    setSubmitting(true);
    try {
      const res = await fetch("/api/rfqs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerId: session?.id || "",
          eventCategory,
          eventDate,
          eventTime,
          venueName,
          venueAddress,
          city,
          pincode,
          venueLat,
          venueLng,
          lengthFt,
          widthFt,
          requirements,
          moodboardImages,
          venueImages,
          minBudget,
          maxBudget,
          customerName,
          customerEmail,
          customerPhone,
        }),
      });

      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        setError(
          data?.error ||
            (res.status >= 500
              ? "Backend server is not reachable (port 5000). Please start the backend server and try again."
              : "Failed to submit Customer Request.")
        );
        setSubmitting(false);
        return;
      }

      submitRfq({
        eventType: eventCategory,
        eventDate,
        city,
        lengthFt,
        widthFt,
        heightFt: "",
        budget: Number(maxBudget || minBudget || 0),
        notes: requirements,
        images: moodboardImages,
      });

      setResult({
        rfq: data.rfq,
        matchedCount: data.matchedCount ?? 0,
        matchedDecorators: data.matchedDecorators || [],
      });
    } catch {
      setError("Could not reach the backend server (port 5000). Please make sure the backend is running and try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const categoryOptions =
    categoriesList.length > 0
      ? categoriesList.filter((c) => c.active).map((c) => c.label)
      : ["Wedding", "Birthday", "Engagement / Haldi", "Corporate", "Reception"];

  const fieldCls =
    "h-10 w-full rounded-lg border border-[#94A3B8] bg-white px-3 text-sm font-medium text-[#0F172A] placeholder:text-slate-500 outline-none transition-colors focus:border-[#24384A] focus:ring-2 focus:ring-[#24384A]/15";
  const labelCls = "block text-xs font-semibold text-[#0F172A]";

  if (result) {
    return (
      <div className="mx-auto max-w-xl px-4 py-12 sm:px-6">
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-8 shadow-sm text-center space-y-6">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
            <CheckCircle2 className="h-7 w-7" />
          </div>

          <div className="space-y-2">
            <span className="inline-block rounded-full border border-emerald-300 bg-emerald-50 px-3.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-emerald-800">
              {result.rfq.status}
            </span>
            <h1 className="font-serif text-3xl font-semibold text-[#24384A]">
              Customer Request Submitted
            </h1>
            <p className="text-xs sm:text-sm text-muted-foreground">
              {result.rfq.eventCategory} on{" "}
              <strong className="text-[#24384A]">{result.rfq.eventDate}</strong> •{" "}
              {result.rfq.city} ({result.rfq.pincode})
            </p>
          </div>

          {result.matchedCount > 0 ? (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50/60 p-4 text-left space-y-2.5">
              <p className="text-xs font-semibold text-emerald-800">
                Your request has been sent to {result.matchedCount} matching studio
                {result.matchedCount > 1 ? "s" : ""} near your venue:
              </p>
              <ul className="space-y-1 text-xs text-emerald-900">
                {result.matchedDecorators.map((d) => (
                  <li key={d.decoratorId} className="flex items-center justify-between">
                    <span className="font-medium">{d.studioName}</span>
                    <span className="text-emerald-700">{d.distanceKm} km away</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <div className="rounded-lg border border-amber-200 bg-amber-50/80 p-4 text-xs text-amber-900 leading-relaxed">
              Your request has been saved. No approved decorators currently cover{" "}
              <strong>
                {result.rfq.city} ({result.rfq.pincode})
              </strong>{" "}
              within their configured service radius.
            </div>
          )}

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => {
                setResult(null);
                setCurrentStep(1);
                setCompletedSteps([]);
              }}
              className="rounded-md bg-[#24384A] px-6 py-2.5 text-xs font-semibold text-white hover:bg-[#1B2B3A] cursor-pointer"
            >
              Submit Another Request
            </button>
            <Link
              href="/profile"
              className="rounded-md bg-[#D99A28] px-5 py-2.5 text-xs font-semibold text-white hover:brightness-105"
            >
              View in My Profile
            </Link>
            <Link
              href="/"
              className="rounded-md border border-[#CBD5E1] bg-white px-5 py-2.5 text-xs font-semibold text-[#24384A] hover:bg-slate-50"
            >
              Back to Home
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-4 pb-20 pt-8 sm:px-6 lg:px-8 space-y-6">
      {/* Formal Portal Header */}
      <div className="rounded-2xl bg-[#24384A] px-6 py-5 sm:px-7 shadow-sm text-white">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3.5">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/10 text-[#E8BC60] shrink-0">
              <FileText className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-widest text-[#E8BC60]">
                Custom Request (CRQ)
              </p>
              <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-white">
                Send Decoration Request
              </h1>
            </div>
          </div>
          <span className="rounded-full border border-white/20 bg-white/10 px-3.5 py-1 text-xs font-semibold text-white">
            Step {currentStep} of 4
          </span>
        </div>
      </div>

      {/* Horizontal Step-by-Step Line Stepper */}
      <div className="rounded-2xl border border-[#CBD5E1] bg-white px-4 py-4 sm:px-6 shadow-xs overflow-x-auto">
        <div className="flex min-w-[540px] items-center justify-between">
          {STEPS.map((item, idx) => {
            const isCompleted = completedSteps.includes(item.step) && currentStep !== item.step;
            const isActive = currentStep === item.step;
            const canClick = isCompleted || item.step < currentStep;

            return (
              <div key={item.step} className="flex flex-1 items-center">
                <button
                  type="button"
                  disabled={!canClick && !isActive}
                  onClick={() => {
                    if (canClick) {
                      setError("");
                      setCurrentStep(item.step);
                    }
                  }}
                  className={`flex items-center gap-2.5 text-left transition-colors ${
                    canClick ? "cursor-pointer" : "cursor-default"
                  }`}
                >
                  <span
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-xs font-bold transition-all ${
                      isCompleted
                        ? "border-emerald-700 bg-emerald-700 text-white"
                        : isActive
                        ? "border-[#24384A] bg-[#24384A] text-white ring-4 ring-[#24384A]/15"
                        : "border-[#94A3B8] bg-slate-100 text-slate-700"
                    }`}
                  >
                    {isCompleted ? <Check className="h-4 w-4" /> : item.step}
                  </span>
                  <div className="min-w-0">
                    <p
                      className={`text-xs font-bold whitespace-nowrap ${
                        isActive
                          ? "text-[#24384A]"
                          : isCompleted
                          ? "text-emerald-700"
                          : "text-slate-700"
                      }`}
                    >
                      {item.title}
                    </p>
                    <p className="text-[10px] text-slate-600 whitespace-nowrap">
                      {item.subtitle}
                    </p>
                  </div>
                </button>

                {idx < STEPS.length - 1 && (
                  <div
                    className={`mx-3 h-[2px] flex-1 transition-colors ${
                      completedSteps.includes(item.step) ? "bg-emerald-500" : "bg-[#E2E8F0]"
                    }`}
                  />
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Validation / Error Banner */}
      {error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-rose-300 bg-rose-50 px-4 py-3 text-xs sm:text-sm font-medium text-rose-800"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-rose-600" />
            <span>{error}</span>
          </div>
          {(!session || session.role !== "customer") && (
            <Link
              href="/login"
              className="rounded-md bg-[#24384A] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#1B2B3A]"
            >
              Register / Login
            </Link>
          )}
        </div>
      )}

      {/* Login Required Notice if Customer is not signed in */}
      {(!session || session.role !== "customer") && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-900">
          <span>
            <strong>Account Required:</strong> Please register and sign in as a Customer before submitting your request.
          </span>
          <Link
            href="/login"
            className="rounded-md bg-[#D99A28] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#C88E26]"
          >
            Register / Login Now
          </Link>
        </div>
      )}

      {/* Structured Form Card */}
      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-[#94A3B8]/80 bg-white shadow-sm overflow-hidden"
      >
        {/* STEP 1: EVENT DETAILS */}
        {currentStep === 1 && (
          <div className="divide-y divide-[#E2E8F0]">
            <div className="bg-slate-50 px-5 py-3.5 sm:px-7 flex items-center justify-between">
              <h2 className="text-sm font-bold uppercase tracking-wide text-[#24384A] flex items-center gap-2">
                <CalendarDays className="h-4 w-4 text-[#D99A28]" />
                Section 1: Event Details
              </h2>
              <span className="text-[11px] text-slate-500">
                Fields marked <span className="text-rose-600 font-bold">*</span> are mandatory
              </span>
            </div>

            <div className="p-5 sm:p-7 grid gap-5 sm:grid-cols-2">
              <div className="space-y-1.5 sm:col-span-2">
                <label className={labelCls}>
                  Event Category <span className="text-rose-600">*</span>
                </label>
                <select
                  value={eventCategory}
                  onChange={(e) => setEventCategory(e.target.value)}
                  className={fieldCls}
                >
                  {categoryOptions.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className={labelCls}>
                  Event Date <span className="text-rose-600">*</span>
                </label>
                <input
                  type="date"
                  value={eventDate}
                  onChange={(e) => setEventDate(e.target.value)}
                  className={fieldCls}
                />
              </div>

              <div className="space-y-1.5">
                <label className={labelCls}>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5 text-slate-400" />
                    Event Time (Optional)
                  </span>
                </label>
                <input
                  type="time"
                  value={eventTime}
                  onChange={(e) => setEventTime(e.target.value)}
                  className={fieldCls}
                />
              </div>
            </div>
          </div>
        )}

        {/* STEP 2: VENUE DETAILS */}
        {currentStep === 2 && (
          <div className="divide-y divide-[#E2E8F0]">
            <div className="bg-slate-50 px-5 py-3.5 sm:px-7 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold uppercase tracking-wide text-[#24384A] flex items-center gap-2">
                <MapPin className="h-4 w-4 text-[#D99A28]" />
                Section 2: Venue Details
              </h2>
              <button
                type="button"
                onClick={detectLocation}
                className="inline-flex items-center gap-1.5 rounded border border-[#CBD5E1] bg-white px-3 py-1 text-xs font-semibold text-[#24384A] hover:bg-slate-100 cursor-pointer"
              >
                <LocateFixed className="h-3.5 w-3.5 text-[#D99A28]" />
                Detect GPS Coordinates
              </button>
            </div>

            <div className="p-5 sm:p-7 grid gap-5 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label className={labelCls}>Venue Name</label>
                <input
                  type="text"
                  value={venueName}
                  onChange={(e) => setVenueName(e.target.value)}
                  placeholder="e.g., Taj Coromandel Ballroom"
                  className={fieldCls}
                />
              </div>

              <div className="space-y-1.5">
                <label className={labelCls}>
                  Venue Address <span className="text-rose-600">*</span>
                </label>
                <input
                  type="text"
                  value={venueAddress}
                  onChange={(e) => setVenueAddress(e.target.value)}
                  placeholder="Door No., Street, Landmark, Area"
                  className={fieldCls}
                />
              </div>

              <div className="space-y-1.5">
                <label className={labelCls}>
                  City <span className="text-rose-600">*</span>
                </label>
                <input
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="e.g., Chennai"
                  className={fieldCls}
                />
              </div>

              <div className="space-y-1.5">
                <label className={labelCls}>
                  Pincode <span className="text-rose-600">*</span>
                </label>
                <input
                  type="text"
                  value={pincode}
                  onChange={(e) => setPincode(e.target.value)}
                  placeholder="e.g., 600001"
                  className={fieldCls}
                />
              </div>

              <div className="space-y-1.5">
                <label className={labelCls}>Venue Latitude (Optional)</label>
                <input
                  type="number"
                  step="any"
                  value={venueLat}
                  onChange={(e) => setVenueLat(e.target.value)}
                  placeholder="e.g., 13.0827"
                  className={fieldCls}
                />
              </div>

              <div className="space-y-1.5">
                <label className={labelCls}>Venue Longitude (Optional)</label>
                <input
                  type="number"
                  step="any"
                  value={venueLng}
                  onChange={(e) => setVenueLng(e.target.value)}
                  placeholder="e.g., 80.2707"
                  className={fieldCls}
                />
              </div>

              <div className="space-y-1.5">
                <label className={labelCls}>
                  <span className="inline-flex items-center gap-1">
                    <Ruler className="h-3.5 w-3.5 text-[#D99A28]" />
                    Venue Length (in feet) <span className="text-rose-600">*</span>
                  </span>
                </label>
                <input
                  type="number"
                  min={1}
                  value={lengthFt}
                  onChange={(e) => setLengthFt(e.target.value)}
                  placeholder="e.g., 30"
                  className={fieldCls}
                />
              </div>

              <div className="space-y-1.5">
                <label className={labelCls}>
                  <span className="inline-flex items-center gap-1">
                    <Ruler className="h-3.5 w-3.5 text-[#D99A28]" />
                    Venue Width (in feet) <span className="text-rose-600">*</span>
                  </span>
                </label>
                <input
                  type="number"
                  min={1}
                  value={widthFt}
                  onChange={(e) => setWidthFt(e.target.value)}
                  placeholder="e.g., 20"
                  className={fieldCls}
                />
              </div>
            </div>
          </div>
        )}

        {/* STEP 3: DECORATION REQUIREMENTS */}
        {currentStep === 3 && (
          <div className="divide-y divide-[#E2E8F0]">
            <div className="bg-slate-50 px-5 py-3.5 sm:px-7">
              <h2 className="text-sm font-bold uppercase tracking-wide text-[#24384A] flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-[#D99A28]" />
                Section 3: Decoration Requirements
              </h2>
            </div>

            <div className="p-5 sm:p-7 space-y-6">
              <div className="space-y-1.5">
                <label className={labelCls}>
                  Decoration Requirements <span className="text-rose-600">*</span>
                </label>
                <textarea
                  rows={4}
                  value={requirements}
                  onChange={(e) => setRequirements(e.target.value)}
                  placeholder="Specify theme, floral preferences, stage backdrop, entrance arch, seating/lighting details..."
                  className="w-full rounded-lg border border-[#94A3B8] bg-white p-3 text-sm font-medium text-[#0F172A] placeholder:text-slate-500 outline-none transition-colors focus:border-[#24384A] focus:ring-2 focus:ring-[#24384A]/15"
                />
              </div>

              <div className="grid gap-6 sm:grid-cols-2">
                {/* Reference Moodboard Images */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className={labelCls}>Reference Moodboard Images</span>
                    <span className="text-[11px] text-slate-500">
                      {moodboardImages.length}/6
                    </span>
                  </div>
                  <label className="flex cursor-pointer flex-col items-center justify-center rounded-md border border-dashed border-[#94A3B8] bg-slate-50 px-4 py-5 text-center transition-colors hover:border-[#24384A]">
                    {uploadingMoodboard ? (
                      <Loader2 className="h-5 w-5 animate-spin text-[#24384A] mb-1" />
                    ) : (
                      <ImagePlus className="h-5 w-5 text-[#24384A] mb-1" />
                    )}
                    <span className="text-xs font-semibold text-[#1E293B]">
                      {uploadingMoodboard ? "Uploading..." : "Upload Moodboard Photos"}
                    </span>
                    <span className="text-[11px] text-slate-500">JPG, PNG (Max 6)</span>
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      onChange={(e) => uploadImages(e.target.files, "moodboard")}
                      className="hidden"
                    />
                  </label>

                  {moodboardImages.length > 0 && (
                    <div className="grid grid-cols-3 gap-2">
                      {moodboardImages.map((src, idx) => (
                        <div
                          key={`${src}-${idx}`}
                          className="group relative aspect-square overflow-hidden rounded border border-[#CBD5E1]"
                        >
                          <img
                            src={src}
                            alt={`Moodboard ${idx + 1}`}
                            className="h-full w-full object-cover"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setMoodboardImages((prev) => prev.filter((_, i) => i !== idx))
                            }
                            className="absolute top-1 right-1 rounded-full bg-black/70 p-1 text-white opacity-0 transition-opacity group-hover:opacity-100 cursor-pointer"
                            aria-label="Remove moodboard image"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Venue Images */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className={labelCls}>Venue Images</span>
                    <span className="text-[11px] text-slate-500">{venueImages.length}/6</span>
                  </div>
                  <label className="flex cursor-pointer flex-col items-center justify-center rounded-md border border-dashed border-[#94A3B8] bg-slate-50 px-4 py-5 text-center transition-colors hover:border-[#24384A]">
                    {uploadingVenue ? (
                      <Loader2 className="h-5 w-5 animate-spin text-[#24384A] mb-1" />
                    ) : (
                      <ImagePlus className="h-5 w-5 text-[#24384A] mb-1" />
                    )}
                    <span className="text-xs font-semibold text-[#1E293B]">
                      {uploadingVenue ? "Uploading..." : "Upload Venue Photos"}
                    </span>
                    <span className="text-[11px] text-slate-500">JPG, PNG (Max 6)</span>
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      onChange={(e) => uploadImages(e.target.files, "venue")}
                      className="hidden"
                    />
                  </label>

                  {venueImages.length > 0 && (
                    <div className="grid grid-cols-3 gap-2">
                      {venueImages.map((src, idx) => (
                        <div
                          key={`${src}-${idx}`}
                          className="group relative aspect-square overflow-hidden rounded border border-[#CBD5E1]"
                        >
                          <img
                            src={src}
                            alt={`Venue ${idx + 1}`}
                            className="h-full w-full object-cover"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setVenueImages((prev) => prev.filter((_, i) => i !== idx))
                            }
                            className="absolute top-1 right-1 rounded-full bg-black/70 p-1 text-white opacity-0 transition-opacity group-hover:opacity-100 cursor-pointer"
                            aria-label="Remove venue image"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* STEP 4: BUDGET & CUSTOMER DETAILS */}
        {currentStep === 4 && (
          <div className="divide-y divide-[#E2E8F0]">
            <div className="bg-slate-50 px-5 py-3.5 sm:px-7">
              <h2 className="text-sm font-bold uppercase tracking-wide text-[#24384A] flex items-center gap-2">
                <Wallet className="h-4 w-4 text-[#D99A28]" />
                Section 4: Budget &amp; Customer Details
              </h2>
            </div>

            <div className="p-5 sm:p-7 space-y-7">
              {/* Budget Sub-section */}
              <div className="space-y-4">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#24384A] border-b border-[#CBD5E1] pb-2">
                  Budget Range
                </h3>
                <div className="grid gap-5 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <label className={labelCls}>Minimum Budget (₹)</label>
                    <input
                      type="number"
                      min={0}
                      value={minBudget}
                      onChange={(e) => setMinBudget(e.target.value)}
                      placeholder="e.g., 25000"
                      className={fieldCls}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className={labelCls}>Maximum Budget (₹)</label>
                    <input
                      type="number"
                      min={0}
                      value={maxBudget}
                      onChange={(e) => setMaxBudget(e.target.value)}
                      placeholder="e.g., 65000"
                      className={fieldCls}
                    />
                  </div>
                </div>
                {(minBudget || maxBudget) && (
                  <p className="text-xs text-slate-600">
                    Declared Budget Range:{" "}
                    <strong className="text-[#24384A]">
                      {minBudget ? formatINR(Number(minBudget)) : "₹0"} –{" "}
                      {maxBudget ? formatINR(Number(maxBudget)) : "Flexible"}
                    </strong>
                  </p>
                )}
              </div>

              {/* Customer Details Sub-section */}
              <div className="space-y-4">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#24384A] border-b border-[#CBD5E1] pb-2 flex items-center gap-1.5">
                  <User className="h-3.5 w-3.5 text-[#D99A28]" />
                  Customer Contact Details
                </h3>
                <div className="grid gap-5 sm:grid-cols-3">
                  <div className="space-y-1.5">
                    <label className={labelCls}>
                      Customer Name <span className="text-rose-600">*</span>
                    </label>
                    <input
                      type="text"
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="Full Name"
                      className={fieldCls}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className={labelCls}>
                      Email <span className="text-rose-600">*</span>
                    </label>
                    <input
                      type="email"
                      value={customerEmail}
                      onChange={(e) => setCustomerEmail(e.target.value)}
                      placeholder="you@example.com"
                      className={fieldCls}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className={labelCls}>
                      Mobile Number <span className="text-rose-600">*</span>
                    </label>
                    <input
                      type="tel"
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="10-digit mobile number"
                      className={fieldCls}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Footer Navigation Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E2E8F0] bg-slate-50 px-5 py-4 sm:px-7">
          <button
            type="button"
            onClick={handlePrevious}
            disabled={currentStep === 1}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#CBD5E1] bg-white px-4 py-2 text-xs font-semibold text-[#24384A] hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Previous
          </button>

          {currentStep < 4 ? (
            <button
              type="button"
              onClick={handleNext}
              disabled={uploadingMoodboard || uploadingVenue}
              className="inline-flex items-center gap-1.5 rounded-md bg-[#24384A] px-6 py-2.5 text-xs font-semibold text-white shadow-2xs hover:bg-[#1B2B3A] disabled:opacity-50 cursor-pointer"
            >
              Save &amp; Next
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          ) : (
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 rounded-md bg-[#D99A28] px-7 py-2.5 text-xs font-semibold text-white shadow-2xs hover:bg-[#C88E26] disabled:opacity-60 cursor-pointer"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Submitting Request...
                </>
              ) : (
                <>
                  Submit Customer Request
                  <CheckCircle2 className="h-4 w-4" />
                </>
              )}
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
