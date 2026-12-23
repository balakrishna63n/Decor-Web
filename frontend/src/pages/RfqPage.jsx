import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ImagePlus,
  Loader2,
  LocateFixed,
  Trash2,
} from "lucide-react";
import { api, uploadFile } from "../lib/api.js";
import { formatINR } from "../lib/format.js";
import { useEventContext } from "../context/EventContext.jsx";

const STEPS = [
  { step: 1, title: "Event Details" },
  { step: 2, title: "Venue" },
  { step: 3, title: "Requirements" },
  { step: 4, title: "Budget & Contact" },
];

const INPUT_CLASS =
  "h-11 w-full rounded-xl border border-[#24384A]/15 bg-[#FFF9F5]/50 px-3.5 text-sm text-[#24384A] placeholder:text-[#24384A]/40 outline-none transition-all focus:border-[#D99A28] focus:bg-white focus:ring-2 focus:ring-[#D99A28]/15";

export default function RfqPage() {
  const { session, categoriesList, submitRfq } = useEventContext();
  const [currentStep, setCurrentStep] = useState(1);

  const [eventCategory, setEventCategory] = useState("Wedding");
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
        const url = await uploadFile(file);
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
    setCurrentStep((s) => Math.min(4, s + 1));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const msg = validateStep(4);
    if (msg) {
      setError(msg);
      return;
    }
    if (!session || session.role !== "customer") {
      setError("Please sign in with a Customer account before submitting a request.");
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
    } catch (err) {
      setError(err.message || "Failed to submit custom request.");
    } finally {
      setSubmitting(false);
    }
  };

  if (result) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16">
        <div className="rounded-3xl border border-emerald-200 bg-surface p-8 text-center shadow-sm space-y-4">
          <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-600" />
          <h1 className="font-serif text-3xl font-semibold text-[#24384A]">
            Custom Request Submitted!
          </h1>
          <p className="text-xs text-muted-foreground">
            Request ID: <span className="font-mono font-bold text-[#24384A]">{result.rfq?.id}</span>
          </p>
          <p className="text-sm text-[#24384A]">
            Automatically matched with{" "}
            <strong className="text-[#D99A28]">{result.matchedCount || 0}</strong> verified{" "}
            {result.matchedCount === 1 ? "studio" : "studios"} near {result.rfq?.city}.
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <Link
              to="/bids"
              className="rounded-full bg-[#24384A] px-6 py-2.5 text-xs font-semibold text-white"
            >
              View Quotations
            </Link>
            <Link
              to="/profile"
              className="rounded-full border border-border px-6 py-2.5 text-xs font-semibold text-[#24384A]"
            >
              Go to Profile
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-4 pb-20 pt-10 sm:px-6 space-y-6">
      <div className="text-center space-y-1">
        <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#24384A]">
          Custom Event Request
        </h1>
      </div>

      {/* Stepper */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        {STEPS.map((s) => (
          <div
            key={s.step}
            className={`rounded-xl border px-3 py-2.5 text-center transition-all ${
              currentStep === s.step
                ? "border-[#D99A28] bg-[#FDF5E8] text-[#24384A]"
                : s.step < currentStep
                ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                : "border-[#24384A]/10 bg-white text-[#24384A]/55"
            }`}
          >
            <p className="text-xs font-semibold">
              {s.step}. {s.title}
            </p>
          </div>
        ))}
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-[#24384A]/10 bg-white p-6 sm:p-8 shadow-sm space-y-6"
      >
        {currentStep === 1 && (
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2 space-y-1.5">
              <label className="block text-xs font-semibold text-[#24384A]">
                Event Category <span className="text-red-500">*</span>
              </label>
              <select
                value={eventCategory}
                onChange={(e) => setEventCategory(e.target.value)}
                className={INPUT_CLASS}
              >
                <option value="Wedding">Wedding</option>
                <option value="Birthday">Birthday</option>
                <option value="Engagement">Engagement / Haldi</option>
                <option value="Corporate">Corporate Event</option>
                <option value="Reception">Reception</option>
                {categoriesList.map((c) => (
                  <option key={c.id} value={c.label}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-[#24384A]">
                Event Date <span className="text-red-500">*</span>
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
              <label className="block text-xs font-semibold text-[#24384A]">Event Time</label>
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
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2 space-y-1.5">
              <label className="block text-xs font-semibold text-[#24384A]">Venue / Hall Name</label>
              <input
                value={venueName}
                onChange={(e) => setVenueName(e.target.value)}
                placeholder="e.g., Grand Palace Hall"
                className={INPUT_CLASS}
              />
            </div>
            <div className="sm:col-span-2 space-y-1.5">
              <label className="block text-xs font-semibold text-[#24384A]">
                Venue Address <span className="text-red-500">*</span>
              </label>
              <input
                value={venueAddress}
                onChange={(e) => setVenueAddress(e.target.value)}
                placeholder="Street, area, landmark"
                className={INPUT_CLASS}
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-[#24384A]">
                City <span className="text-red-500">*</span>
              </label>
              <input
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="City"
                className={INPUT_CLASS}
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-[#24384A]">
                Pincode <span className="text-red-500">*</span>
              </label>
              <input
                value={pincode}
                onChange={(e) => setPincode(e.target.value)}
                placeholder="Pincode"
                className={INPUT_CLASS}
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-[#24384A]">
                Length (ft) <span className="text-red-500">*</span>
              </label>
              <input
                type="number"
                value={lengthFt}
                onChange={(e) => setLengthFt(e.target.value)}
                placeholder="e.g., 40"
                className={INPUT_CLASS}
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-[#24384A]">
                Width (ft) <span className="text-red-500">*</span>
              </label>
              <input
                type="number"
                value={widthFt}
                onChange={(e) => setWidthFt(e.target.value)}
                placeholder="e.g., 30"
                className={INPUT_CLASS}
              />
            </div>
            <div className="sm:col-span-2 flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick={detectLocation}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#24384A]/15 bg-[#FFF9F5] px-4 py-2 text-xs font-semibold text-[#24384A] hover:border-[#D99A28] cursor-pointer"
              >
                <LocateFixed className="h-3.5 w-3.5 text-[#D99A28]" /> Detect GPS Location
              </button>
              {venueLat && venueLng && (
                <span className="text-[11px] text-emerald-700 font-medium">
                  {venueLat}, {venueLng}
                </span>
              )}
            </div>
          </div>
        )}

        {currentStep === 3 && (
          <div className="space-y-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-[#24384A]">
                Decoration Requirements <span className="text-red-500">*</span>
              </label>
              <textarea
                value={requirements}
                onChange={(e) => setRequirements(e.target.value)}
                rows={4}
                placeholder="Color palette, floral theme, lighting, stage setup..."
                className="w-full rounded-xl border border-[#24384A]/15 bg-[#FFF9F5]/50 p-3.5 text-sm text-[#24384A] placeholder:text-[#24384A]/40 outline-none transition-all focus:border-[#D99A28] focus:bg-white focus:ring-2 focus:ring-[#D99A28]/15"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <label className="flex items-center justify-center gap-2 rounded-xl border-2 border-dashed border-[#24384A]/20 bg-[#FFF9F5]/50 p-4 text-xs font-semibold text-[#24384A] hover:border-[#D99A28] cursor-pointer">
                  <ImagePlus className="h-4 w-4 text-[#D99A28]" />
                  <span>{uploading ? "Uploading..." : "Moodboard Photos"}</span>
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={(e) => handleUpload(e.target.files, "moodboard")}
                    className="hidden"
                  />
                </label>
                <div className="flex flex-wrap gap-2">
                  {moodboardImages.map((u, i) => (
                    <div key={`${u}-${i}`} className="relative h-14 w-14 overflow-hidden border border-[#24384A]/15">
                      <img src={u} alt="Moodboard" className="h-full w-full object-cover" />
                      <button
                        type="button"
                        onClick={() => setMoodboardImages((prev) => prev.filter((_, idx) => idx !== i))}
                        className="absolute right-0.5 top-0.5 bg-black/60 p-0.5 text-white cursor-pointer"
                      >
                        <Trash2 className="h-2.5 w-2.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <label className="flex items-center justify-center gap-2 rounded-xl border-2 border-dashed border-[#24384A]/20 bg-[#FFF9F5]/50 p-4 text-xs font-semibold text-[#24384A] hover:border-[#D99A28] cursor-pointer">
                  <ImagePlus className="h-4 w-4 text-[#D99A28]" />
                  <span>{uploading ? "Uploading..." : "Venue Photos"}</span>
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={(e) => handleUpload(e.target.files, "venue")}
                    className="hidden"
                  />
                </label>
                <div className="flex flex-wrap gap-2">
                  {venueImages.map((u, i) => (
                    <div key={`${u}-${i}`} className="relative h-14 w-14 overflow-hidden border border-[#24384A]/15">
                      <img src={u} alt="Venue" className="h-full w-full object-cover" />
                      <button
                        type="button"
                        onClick={() => setVenueImages((prev) => prev.filter((_, idx) => idx !== i))}
                        className="absolute right-0.5 top-0.5 bg-black/60 p-0.5 text-white cursor-pointer"
                      >
                        <Trash2 className="h-2.5 w-2.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {currentStep === 4 && (
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-[#24384A]">Min Budget (INR)</label>
              <input
                type="number"
                value={minBudget}
                onChange={(e) => setMinBudget(e.target.value)}
                placeholder="e.g. 25000"
                className={INPUT_CLASS}
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-[#24384A]">Max Budget (INR)</label>
              <input
                type="number"
                value={maxBudget}
                onChange={(e) => setMaxBudget(e.target.value)}
                placeholder="e.g. 75000"
                className={INPUT_CLASS}
              />
            </div>
            {(minBudget || maxBudget) && (
              <p className="sm:col-span-2 text-xs font-medium text-[#24384A]/70">
                Budget Range: {formatINR(minBudget || 0)} – {formatINR(maxBudget || minBudget || 0)}
              </p>
            )}
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-[#24384A]">
                Your Name <span className="text-red-500">*</span>
              </label>
              <input
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Full name"
                className={INPUT_CLASS}
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-[#24384A]">
                Mobile Number <span className="text-red-500">*</span>
              </label>
              <input
                type="tel"
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                placeholder="10-digit mobile number"
                className={INPUT_CLASS}
              />
            </div>
            <div className="sm:col-span-2 space-y-1.5">
              <label className="block text-xs font-semibold text-[#24384A]">
                Email Address <span className="text-red-500">*</span>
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
        )}

        <div className="flex items-center justify-between pt-4 border-t border-[#24384A]/10">
          {currentStep > 1 ? (
            <button
              type="button"
              onClick={() => setCurrentStep((s) => Math.max(1, s - 1))}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#24384A]/20 px-5 py-2.5 text-xs font-semibold text-[#24384A] hover:bg-[#FFF9F5] cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Back
            </button>
          ) : (
            <div />
          )}

          {currentStep < 4 ? (
            <button
              type="button"
              onClick={handleNext}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#24384A] px-6 py-2.5 text-xs font-semibold text-white hover:bg-[#1B2B3A] cursor-pointer"
            >
              Next <ArrowRight className="h-3.5 w-3.5" />
            </button>
          ) : (
            <button
              type="submit"
              disabled={submitting || uploading}
              className="inline-flex items-center gap-2 rounded-xl bg-[#D99A28] px-7 py-2.5 text-xs font-semibold text-white shadow-sm hover:brightness-105 disabled:opacity-60 cursor-pointer"
            >
              {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {submitting ? "Submitting..." : "Submit Request"}
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
