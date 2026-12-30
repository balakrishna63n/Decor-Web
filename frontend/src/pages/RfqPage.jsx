import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Check,
  CheckCircle2,
  FileText,
  ImagePlus,
  Loader2,
  LocateFixed,
  Lock,
  MapPin,
  Send,
  Trash2,
  Wallet,
} from "lucide-react";
import { api, uploadFile } from "../lib/api.js";
import { formatINR } from "../lib/format.js";
import { useEventContext } from "../context/EventContext.jsx";

const STEPS = [
  { step: 1, title: "Event Details", subtitle: "Select your celebration type and date.", icon: CalendarDays },
  { step: 2, title: "Venue", subtitle: "Share location details and setup dimensions.", icon: MapPin },
  { step: 3, title: "Requirements", subtitle: "Describe your vision and add inspiration photos.", icon: FileText },
  { step: 4, title: "Budget & Contact", subtitle: "Set your budget range and confirm contact info.", icon: Wallet },
];

const INPUT_CLASS =
  "h-11 w-full rounded-xl border border-[#DDD5C8] bg-[#F4EFE5]/45 px-3.5 text-sm text-[#20211F] placeholder:text-[#20211F]/40 outline-none transition-all focus:border-[#9E3024] focus:bg-white focus:ring-2 focus:ring-[#9E3024]/15";

export default function RfqPage({
  embedded = false,
  onSubmitted,
  onViewQuotes,
  onBackToRfqs,
} = {}) {
  const navigate = useNavigate();
  const location = useLocation();
  const currentUrl = `${location.pathname}${location.search}${location.hash}`;
  const { session, categoriesList, submitRfq } = useEventContext();
  const activeCategories = categoriesList.filter((c) => c.active !== false);
  const [currentStep, setCurrentStep] = useState(1);
  const stepEnteredAtRef = useRef(Date.now());

  const [eventCategory, setEventCategory] = useState("");

  useEffect(() => {
    if (activeCategories.length > 0 && !activeCategories.some((c) => c.label === eventCategory)) {
      setEventCategory(activeCategories[0].label);
    }
  }, [activeCategories, eventCategory]);
  const [eventDate, setEventDate] = useState("");
  const [eventTime, setEventTime] = useState("");

  const [venueName, setVenueName] = useState("");
  const [venueAddress, setVenueAddress] = useState("");
  const [city, setCity] = useState("");
  const [pincode, setPincode] = useState("");
  const [venueLat, setVenueLat] = useState("");
  const [venueLng, setVenueLng] = useState("");
  const [lengthFt, setLengthFt] = useState("");
  const [widthFt, setWidthFt] = useState("");

  const [requirements, setRequirements] = useState("");
  const [moodboardImages, setMoodboardImages] = useState([]);
  const [venueImages, setVenueImages] = useState([]);
  const [uploading, setUploading] = useState(false);

  const [minBudget, setMinBudget] = useState("");
  const [maxBudget, setMaxBudget] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);

  useEffect(() => {
    if (!session) return;
    setCustomerName((prev) => prev || session.name || "");
    setCustomerEmail((prev) => prev || session.email || "");

    if (session.id) {
      api
        .get(`/users/${encodeURIComponent(session.id)}`)
        .then((res) => {
          if (res?.user?.phone) setCustomerPhone((prev) => prev || res.user.phone);
          if (res?.user?.city) setCity((prev) => prev || res.user.city);
        })
        .catch((err) => {
          console.warn("Could not prefill customer details:", err.message);
        });
    }
  }, [session]);

  const handleUpload = async (files, target) => {
    if (!files?.length) return;
    setUploading(true);
    setError("");
    try {
      const urls = [];
      for (const file of Array.from(files).slice(0, 6)) {
        const url = await uploadFile(file, { folder: "rfqs" });
        if (url) urls.push(url);
      }
      if (target === "moodboard") {
        setMoodboardImages((prev) => [...prev, ...urls].slice(0, 6));
      } else {
        setVenueImages((prev) => [...prev, ...urls].slice(0, 6));
      }
    } catch (err) {
      setError(err.message || "Failed to upload images.");
    } finally {
      setUploading(false);
    }
  };

  const detectLocation = () => {
    if (!navigator.geolocation) {
      setError("Geolocation is not supported by your browser.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setVenueLat(pos.coords.latitude.toFixed(6));
        setVenueLng(pos.coords.longitude.toFixed(6));
        setError("");
      },
      () => setError("Unable to retrieve your location. Please enter coordinates manually.")
    );
  };

  const validateStep = (step) => {
    if (step === 1 && (!eventCategory.trim() || !eventDate.trim())) {
      return "Event Category and Event Date are required.";
    }
    if (step === 2) {
      if (!venueAddress.trim() || !city.trim() || !pincode.trim()) {
        return "Venue address, city, and pincode are required.";
      }
      if (!lengthFt || Number(lengthFt) <= 0 || !widthFt || Number(widthFt) <= 0) {
        return "Valid venue length and width (in feet) are required.";
      }
    }
    if (step === 3 && !requirements.trim()) {
      return "Please describe your decoration requirements.";
    }
    if (step === 4) {
      if (minBudget && maxBudget && Number(minBudget) > Number(maxBudget)) {
        return "Minimum budget cannot exceed maximum budget.";
      }
      if (!customerName.trim() || !customerEmail.trim() || !customerPhone.trim()) {
        return "Customer name, email, and phone number are required.";
      }
    }
    return "";
  };

  const handleNext = () => {
    const msg = validateStep(currentStep);
    if (msg) {
      setError(msg);
      return;
    }
    setError("");
    stepEnteredAtRef.current = Date.now();
    setCurrentStep((s) => Math.min(4, s + 1));
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleBack = () => {
    setError("");
    stepEnteredAtRef.current = Date.now();
    setCurrentStep((s) => Math.max(1, s - 1));
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSubmit = async () => {
    if (currentStep !== 4 || submitting || uploading) return;
    if (Date.now() - stepEnteredAtRef.current < 250) return;

    const msg = validateStep(4);
    if (msg) {
      setError(msg);
      return;
    }
    if (!session || session.role !== "customer") {
      navigate("/login", { state: { from: currentUrl } });
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      const payload = {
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
      };
      const res = await api.post("/rfqs", payload);
      submitRfq(res.rfq);
      setResult(res);
      onSubmitted?.(res.rfq);
    } catch (err) {
      setError(err.message || "Failed to submit custom request.");
    } finally {
      setSubmitting(false);
    }
  };

  if (!session) {
    return (
      <div className="min-h-[calc(100vh-4rem)] bg-[#F4EFE5] px-4 py-20">
        <div className="mx-auto max-w-md rounded-3xl border border-[#DDD5C8] bg-white p-8 text-center shadow-[0_12px_36px_-18px_rgba(32,33,31,0.16)] space-y-4">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#F4EFE5] text-[#9E3024] border border-[#DDD5C8]">
            <Lock className="h-6 w-6" />
          </div>
          <h1 className="font-serif text-2xl font-semibold text-[#20211F]">
            Sign in to Request a Quote
          </h1>
          <p className="text-xs leading-relaxed text-[#20211F]/65">
            Log in or create a Customer account to submit your custom decoration request and receive tailored quotations.
          </p>
          <Link
            to="/login"
            state={{ from: currentUrl }}
            className="inline-flex w-full items-center justify-center rounded-xl bg-[#9E3024] py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#80251C]"
          >
            Sign In / Register
          </Link>
        </div>
      </div>
    );
  }

  if (result) {
    const card = (
      <div className="mx-auto max-w-xl rounded-3xl border border-[#DDD5C8] bg-white p-6 sm:p-10 text-center shadow-[0_12px_36px_-18px_rgba(32,33,31,0.16)] space-y-5">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-50 border border-emerald-200">
          <CheckCircle2 className="h-8 w-8 text-emerald-600" />
        </div>
        <div className="space-y-1.5">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#C99A36]">
            Request Confirmed
          </p>
          <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-[#20211F]">
            Custom Request Submitted
          </h1>
        </div>
        <div className="inline-flex items-center gap-2 rounded-full border border-[#DDD5C8] bg-[#F4EFE5]/70 px-4 py-1.5 text-xs text-[#20211F]/75">
          Request ID:
          <span className="font-mono font-bold text-[#20211F]">{result.rfq?.id}</span>
        </div>
        <p className="text-sm leading-relaxed text-[#20211F]/75">
          Automatically matched with{" "}
          <strong className="font-sans font-bold tabular-nums text-[#9E3024]">
            {result.matchedCount || 0}
          </strong>{" "}
          verified {result.matchedCount === 1 ? "studio" : "studios"} near {result.rfq?.city}.
        </p>
        <div className="flex flex-col sm:flex-row justify-center gap-2.5 sm:gap-3 pt-2">
          {embedded ? (
            <>
              <button
                type="button"
                onClick={() => (onViewQuotes ? onViewQuotes() : onBackToRfqs?.())}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#9E3024] px-6 py-2.5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-[#80251C] cursor-pointer"
              >
                View Quotations
              </button>
              <button
                type="button"
                onClick={() => onBackToRfqs?.()}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#DDD5C8] bg-white px-6 py-2.5 text-xs font-semibold text-[#20211F] transition-colors hover:border-[#9E3024] hover:text-[#9E3024] cursor-pointer"
              >
                My Custom Requests
              </button>
            </>
          ) : (
            <>
              <Link
                to="/bids"
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#9E3024] px-6 py-2.5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-[#80251C]"
              >
                View Quotations
              </Link>
              <Link
                to="/profile"
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#DDD5C8] bg-white px-6 py-2.5 text-xs font-semibold text-[#20211F] transition-colors hover:border-[#9E3024] hover:text-[#9E3024]"
              >
                Go to Profile
              </Link>
            </>
          )}
        </div>
      </div>
    );

    if (embedded) {
      return <div className="py-4">{card}</div>;
    }

    return <div className="min-h-[calc(100vh-4rem)] bg-[#F4EFE5] px-4 py-16">{card}</div>;
  }

  const activeStepMeta = STEPS.find((s) => s.step === currentStep) || STEPS[0];
  const ActiveStepIcon = activeStepMeta.icon;
  const computedArea =
    Number(lengthFt) > 0 && Number(widthFt) > 0
      ? Math.round(Number(lengthFt) * Number(widthFt))
      : 0;

  return (
    <div className={embedded ? "space-y-6" : "min-h-screen bg-[#F4EFE5] pb-20 pt-6 sm:pt-10"}>
      <div className={embedded ? "max-w-3xl space-y-5 sm:space-y-6" : "mx-auto max-w-3xl px-4 sm:px-6 space-y-6"}>
        {!embedded && (
          <div className="text-left space-y-1.5">
            <span className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#C99A36]">
              <span className="h-px w-6 bg-[#C99A36]" aria-hidden="true" />
              Bespoke Styling
            </span>
            <h1 className="font-serif text-[28px] sm:text-4xl font-semibold text-[#20211F]">
              Custom Event Request
            </h1>
            <p className="text-sm text-[#20211F]/65">
              Share your event vision and venue details to receive tailored quotations from verified studios.
            </p>
          </div>
        )}

        {/* Modern Progress Stepper */}
        <div className="overflow-hidden rounded-2xl border border-[#DDD5C8] bg-white shadow-xs">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 p-3 sm:p-4">
            {STEPS.map((s) => {
              const isActive = currentStep === s.step;
              const isDone = s.step < currentStep;
              return (
                <div
                  key={s.step}
                  className={`flex min-h-[48px] items-center gap-2.5 rounded-xl border px-3 py-2 transition-all ${
                    isActive
                      ? "border-[#9E3024]/40 bg-[#F4EFE5]/70 text-[#20211F]"
                      : isDone
                      ? "border-emerald-200 bg-emerald-50/70 text-emerald-900"
                      : "border-transparent bg-transparent text-[#20211F]/45"
                  }`}
                >
                  <span
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold tabular-nums transition-colors ${
                      isActive
                        ? "bg-[#9E3024] text-white shadow-2xs"
                        : isDone
                        ? "bg-emerald-600 text-white"
                        : "bg-[#F4EFE5] text-[#20211F]/50 border border-[#DDD5C8]"
                    }`}
                  >
                    {isDone ? <Check className="h-3.5 w-3.5" /> : s.step}
                  </span>
                  <p className="text-[11px] sm:text-xs font-semibold leading-tight truncate">
                    {s.title}
                  </p>
                </div>
              );
            })}
          </div>
          <div className="h-1 w-full bg-[#F4EFE5]">
            <div
              className="h-full bg-[#9E3024] transition-all duration-300 ease-out"
              style={{ width: `${(currentStep / STEPS.length) * 100}%` }}
            />
          </div>
        </div>

        {error && (
          <div className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700 shadow-2xs">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <form
          onSubmit={(e) => e.preventDefault()}
          noValidate
          className="rounded-3xl border border-[#DDD5C8] bg-white p-5 sm:p-8 shadow-[0_12px_36px_-18px_rgba(32,33,31,0.16)] space-y-6"
        >
          {/* Current Step Header */}
          <div className="flex items-start gap-3.5 pb-4 border-b border-[#DDD5C8]/75">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F4EFE5] text-[#9E3024] border border-[#DDD5C8]/80">
              <ActiveStepIcon className="h-5 w-5" />
            </span>
            <div className="space-y-0.5">
              <h2 className="font-serif text-xl sm:text-2xl font-semibold text-[#20211F] leading-tight">
                {activeStepMeta.title}
              </h2>
              <p className="text-xs sm:text-sm text-[#20211F]/60">
                {activeStepMeta.subtitle}
              </p>
            </div>
          </div>

          {currentStep === 1 && (
            <div className="grid gap-5 sm:grid-cols-2">
              <div className="sm:col-span-2 space-y-1.5">
                <label className="block text-xs font-semibold text-[#20211F]">
                  Event Category <span className="text-[#9E3024]">*</span>
                </label>
                <select
                  value={eventCategory}
                  onChange={(e) => setEventCategory(e.target.value)}
                  className={INPUT_CLASS}
                  required
                >
                  {activeCategories.length === 0 ? (
                    <option value="">No categories available</option>
                  ) : (
                    activeCategories.map((c) => (
                      <option key={c.id} value={c.label}>
                        {c.label}
                      </option>
                    ))
                  )}
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[#20211F]">
                  Event Date <span className="text-[#9E3024]">*</span>
                </label>
                <input
                  type="date"
                  value={eventDate}
                  onChange={(e) => setEventDate(e.target.value)}
                  className={INPUT_CLASS}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[#20211F]">Event Time</label>
                <input
                  type="time"
                  value={eventTime}
                  onChange={(e) => setEventTime(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
            </div>
          )}

          {currentStep === 2 && (
            <div className="grid gap-5 sm:grid-cols-2">
              <div className="sm:col-span-2 space-y-1.5">
                <label className="block text-xs font-semibold text-[#20211F]">Venue / Hall Name</label>
                <input
                  value={venueName}
                  onChange={(e) => setVenueName(e.target.value)}
                  placeholder="e.g., Grand Palace Hall"
                  className={INPUT_CLASS}
                />
              </div>
              <div className="sm:col-span-2 space-y-1.5">
                <label className="block text-xs font-semibold text-[#20211F]">
                  Venue Address <span className="text-[#9E3024]">*</span>
                </label>
                <input
                  value={venueAddress}
                  onChange={(e) => setVenueAddress(e.target.value)}
                  placeholder="Street, area, landmark"
                  className={INPUT_CLASS}
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[#20211F]">
                  City <span className="text-[#9E3024]">*</span>
                </label>
                <input
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="City"
                  className={INPUT_CLASS}
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[#20211F]">
                  Pincode <span className="text-[#9E3024]">*</span>
                </label>
                <input
                  value={pincode}
                  onChange={(e) => setPincode(e.target.value)}
                  placeholder="Pincode"
                  className={INPUT_CLASS}
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[#20211F]">
                  Length (ft) <span className="text-[#9E3024]">*</span>
                </label>
                <input
                  type="number"
                  value={lengthFt}
                  onChange={(e) => setLengthFt(e.target.value)}
                  placeholder="e.g., 40"
                  className={`${INPUT_CLASS} tabular-nums`}
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[#20211F]">
                  Width (ft) <span className="text-[#9E3024]">*</span>
                </label>
                <input
                  type="number"
                  value={widthFt}
                  onChange={(e) => setWidthFt(e.target.value)}
                  placeholder="e.g., 30"
                  className={`${INPUT_CLASS} tabular-nums`}
                />
              </div>
              <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-3 pt-1">
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={detectLocation}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#DDD5C8] bg-[#F4EFE5]/70 px-4 py-2 text-xs font-semibold text-[#20211F] transition-colors hover:border-[#9E3024] hover:text-[#9E3024] cursor-pointer"
                  >
                    <LocateFixed className="h-3.5 w-3.5 text-[#9E3024]" /> Detect GPS Location
                  </button>
                  {venueLat && venueLng && (
                    <span className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-[11px] font-semibold tabular-nums text-emerald-700">
                      {venueLat}, {venueLng}
                    </span>
                  )}
                </div>
                {computedArea > 0 && (
                  <span className="inline-flex items-center rounded-full border border-[#DDD5C8] bg-[#F4EFE5] px-3 py-1 text-[11px] font-semibold tabular-nums text-[#20211F]/80">
                    Total Area: {computedArea.toLocaleString("en-IN")} sq ft
                  </span>
                )}
              </div>
            </div>
          )}

          {currentStep === 3 && (
            <div className="space-y-5">
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[#20211F]">
                  Decoration Requirements <span className="text-[#9E3024]">*</span>
                </label>
                <textarea
                  value={requirements}
                  onChange={(e) => setRequirements(e.target.value)}
                  rows={4}
                  placeholder="Color palette, floral theme, lighting, stage setup..."
                  className="w-full rounded-xl border border-[#DDD5C8] bg-[#F4EFE5]/45 p-3.5 text-sm text-[#20211F] placeholder:text-[#20211F]/40 outline-none transition-all focus:border-[#9E3024] focus:bg-white focus:ring-2 focus:ring-[#9E3024]/15"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2.5">
                  <label className="flex flex-col items-center justify-center gap-1.5 rounded-2xl border-2 border-dashed border-[#DDD5C8] bg-[#F4EFE5]/40 p-5 text-center transition-colors hover:border-[#9E3024] hover:bg-[#F4EFE5]/70 cursor-pointer">
                    <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-[#9E3024] shadow-2xs border border-[#DDD5C8]">
                      <ImagePlus className="h-4 w-4" />
                    </span>
                    <span className="text-xs font-semibold text-[#20211F]">
                      {uploading ? "Uploading..." : "Moodboard Photos"}
                    </span>
                    <span className="text-[11px] text-[#20211F]/50">Up to 6 images</span>
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      onChange={(e) => handleUpload(e.target.files, "moodboard")}
                      className="hidden"
                    />
                  </label>
                  {moodboardImages.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {moodboardImages.map((u, i) => (
                        <div
                          key={`${u}-${i}`}
                          className="group relative h-16 w-16 overflow-hidden rounded-xl border border-[#DDD5C8] shadow-2xs"
                        >
                          <img src={u} alt="Moodboard" className="h-full w-full object-cover" />
                          <button
                            type="button"
                            onClick={() =>
                              setMoodboardImages((prev) => prev.filter((_, idx) => idx !== i))
                            }
                            aria-label="Remove moodboard photo"
                            className="absolute right-1 top-1 rounded-full bg-black/65 p-1 text-white transition-colors hover:bg-[#9E3024] cursor-pointer"
                          >
                            <Trash2 className="h-2.5 w-2.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="space-y-2.5">
                  <label className="flex flex-col items-center justify-center gap-1.5 rounded-2xl border-2 border-dashed border-[#DDD5C8] bg-[#F4EFE5]/40 p-5 text-center transition-colors hover:border-[#9E3024] hover:bg-[#F4EFE5]/70 cursor-pointer">
                    <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-[#9E3024] shadow-2xs border border-[#DDD5C8]">
                      <ImagePlus className="h-4 w-4" />
                    </span>
                    <span className="text-xs font-semibold text-[#20211F]">
                      {uploading ? "Uploading..." : "Venue Photos"}
                    </span>
                    <span className="text-[11px] text-[#20211F]/50">Up to 6 images</span>
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      onChange={(e) => handleUpload(e.target.files, "venue")}
                      className="hidden"
                    />
                  </label>
                  {venueImages.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {venueImages.map((u, i) => (
                        <div
                          key={`${u}-${i}`}
                          className="group relative h-16 w-16 overflow-hidden rounded-xl border border-[#DDD5C8] shadow-2xs"
                        >
                          <img src={u} alt="Venue" className="h-full w-full object-cover" />
                          <button
                            type="button"
                            onClick={() =>
                              setVenueImages((prev) => prev.filter((_, idx) => idx !== i))
                            }
                            aria-label="Remove venue photo"
                            className="absolute right-1 top-1 rounded-full bg-black/65 p-1 text-white transition-colors hover:bg-[#9E3024] cursor-pointer"
                          >
                            <Trash2 className="h-2.5 w-2.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {currentStep === 4 && (
            <div className="space-y-6">
              <div className="space-y-4">
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#20211F]/55">
                  Estimated Budget
                </p>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-[#20211F]">
                      Min Budget (INR)
                    </label>
                    <div className="relative">
                      <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-semibold text-[#20211F]/45">
                        ₹
                      </span>
                      <input
                        type="number"
                        value={minBudget}
                        onChange={(e) => setMinBudget(e.target.value)}
                        placeholder="e.g. 25000"
                        className={`${INPUT_CLASS} pl-8 tabular-nums`}
                      />
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-[#20211F]">
                      Max Budget (INR)
                    </label>
                    <div className="relative">
                      <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-semibold text-[#20211F]/45">
                        ₹
                      </span>
                      <input
                        type="number"
                        value={maxBudget}
                        onChange={(e) => setMaxBudget(e.target.value)}
                        placeholder="e.g. 75000"
                        className={`${INPUT_CLASS} pl-8 tabular-nums`}
                      />
                    </div>
                  </div>
                </div>
                {(minBudget || maxBudget) && (
                  <div className="inline-flex flex-wrap items-center gap-2 rounded-xl border border-[#DDD5C8] bg-[#F4EFE5]/70 px-3.5 py-2 text-xs text-[#20211F]/75">
                    <span>Budget Range:</span>
                    <span className="font-sans font-bold tabular-nums text-[#9E3024]">
                      {formatINR(minBudget || 0)} – {formatINR(maxBudget || minBudget || 0)}
                    </span>
                  </div>
                )}
              </div>

              <div className="space-y-4 border-t border-[#DDD5C8]/75 pt-5">
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#20211F]/55">
                  Contact Information
                </p>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-[#20211F]">
                      Your Name <span className="text-[#9E3024]">*</span>
                    </label>
                    <input
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="Full name"
                      className={INPUT_CLASS}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-[#20211F]">
                      Mobile Number <span className="text-[#9E3024]">*</span>
                    </label>
                    <input
                      type="tel"
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="10-digit mobile number"
                      className={`${INPUT_CLASS} tabular-nums`}
                    />
                  </div>
                  <div className="sm:col-span-2 space-y-1.5">
                    <label className="block text-xs font-semibold text-[#20211F]">
                      Email Address <span className="text-[#9E3024]">*</span>
                    </label>
                    <input
                      type="email"
                      value={customerEmail}
                      onChange={(e) => setCustomerEmail(e.target.value)}
                      placeholder="you@example.com"
                      className={INPUT_CLASS}
                    />
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-[#C99A36]/35 bg-[#F4EFE5]/60 px-4 py-3 text-xs leading-relaxed text-[#20211F]/75">
                Please enter your budget range and review your contact details. Your request will only be sent when you click <strong className="font-semibold text-[#20211F]">Submit Request</strong>.
              </div>
            </div>
          )}

          <div className="flex items-center justify-between gap-3 pt-5 border-t border-[#DDD5C8]/75">
            {currentStep > 1 ? (
              <button
                key="rfq-back-btn"
                type="button"
                onClick={handleBack}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#DDD5C8] bg-white px-5 py-2.5 text-xs font-semibold text-[#20211F] transition-colors hover:border-[#9E3024] hover:text-[#9E3024] cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5" /> Back
              </button>
            ) : (
              <div />
            )}

            {currentStep < 4 ? (
              <button
                key="rfq-next-btn"
                type="button"
                onClick={handleNext}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#9E3024] px-6 py-2.5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-[#80251C] cursor-pointer"
              >
                Next <ArrowRight className="h-3.5 w-3.5" />
              </button>
            ) : (
              <button
                key="rfq-submit-btn"
                type="button"
                onClick={handleSubmit}
                disabled={submitting || uploading}
                className="inline-flex items-center gap-2 rounded-xl bg-[#9E3024] px-7 py-2.5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-[#80251C] disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
              >
                {submitting ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Send className="h-3.5 w-3.5" />
                )}
                {submitting ? "Submitting..." : "Submit Request"}
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
