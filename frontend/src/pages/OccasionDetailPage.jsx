import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  CreditCard,
  Lock,
  MapPin,
  ShieldCheck,
  Star,
} from "lucide-react";
import { api } from "../lib/api.js";
import { formatINR } from "../lib/format.js";
import { useEventContext } from "../context/EventContext.jsx";
import ConfettiCanvas from "../components/ConfettiCanvas.jsx";

export default function OccasionDetailPage() {
  const { slug = "all", id } = useParams();
  const navigate = useNavigate();
  const { packages, decoratorsList, session, publicSettings, placeDecoratorOrder } =
    useEventContext();

  const pkg = packages.find((p) => p.id === id);
  const decorator = decoratorsList.find((d) => d.id === pkg?.decoratorId);
  const advPct = publicSettings?.advancePct || 40;

  const [eventDate, setEventDate] = useState("");
  const [venue, setVenue] = useState("");
  const [phone, setPhone] = useState("");
  const [lockInfo, setLockInfo] = useState(null);
  const [locking, setLocking] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [celebrate, setCelebrate] = useState(false);

  useEffect(() => {
    if (!session?.id) return;
    api
      .get(`/users/${encodeURIComponent(session.id)}`)
      .then((res) => {
        if (res?.user?.phone) setPhone((prev) => prev || res.user.phone);
      })
      .catch((err) => {
        console.warn("Could not prefill user phone:", err.message);
      });
  }, [session]);

  if (!pkg) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-20 text-center space-y-4">
        <h1 className="font-serif text-3xl font-semibold text-[#24384A]">Package Not Found</h1>
        <Link
          to={`/occasions/${slug}`}
          className="inline-flex items-center gap-1.5 rounded-full bg-[#24384A] px-5 py-2.5 text-xs font-semibold text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Occasions
        </Link>
      </div>
    );
  }

  const totalAmount = Number(pkg.price) || 0;
  const advanceAmount = Math.round((totalAmount * advPct) / 100);
  const balanceAmount = totalAmount - advanceAmount;

  const handleLockSlot = async () => {
    if (!session) {
      navigate("/login");
      return;
    }
    if (!eventDate) {
      setError("Please select an event date first.");
      return;
    }
    setLocking(true);
    setError("");
    try {
      const res = await api.post("/slot-locks", {
        decoratorId: pkg.decoratorId,
        eventDate,
      });
      setLockInfo(res);
    } catch (err) {
      setError(err.message || "Could not lock slot for this date.");
    } finally {
      setLocking(false);
    }
  };

  const handleConfirm = async (e) => {
    e.preventDefault();
    if (!session) {
      navigate("/login");
      return;
    }
    if (!eventDate || !venue.trim() || !phone.trim()) {
      setError("Event date, venue, and phone number are required.");
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      await placeDecoratorOrder({
        decoratorId: pkg.decoratorId,
        decoratorName: pkg.decoratorName || decorator?.studioName || "Verified Studio",
        customerId: session.id,
        customerName: session.name,
        customerEmail: session.email,
        customerPhone: phone.trim(),
        packageId: pkg.id,
        packageTitle: pkg.title,
        category: pkg.category,
        totalAmount,
        eventDate,
        venue: venue.trim(),
        lockId: lockInfo?.lockId || "",
      });
      setCelebrate(true);
    } catch (err) {
      setError(err.message || "Failed to confirm booking.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 pb-20 pt-8 sm:px-6 lg:px-8 space-y-8">
      {celebrate && <ConfettiCanvas />}

      <Link
        to={`/occasions/${slug}`}
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#24384A]/75 hover:text-[#D99A28]"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> Back to {slug === "all" ? "Collections" : slug}
      </Link>

      <div className="grid gap-8 lg:grid-cols-12">
        <div className="lg:col-span-7 space-y-5">
          <div className="overflow-hidden rounded-3xl border border-border bg-surface shadow-sm">
            <img
              src={pkg.image || pkg.photos?.[0] || "/images/wedding-1.jpg"}
              alt={pkg.title}
              className="h-80 sm:h-96 w-full object-cover"
            />
          </div>

          <div className="rounded-3xl border border-border bg-surface p-6 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#D99A28]">
                  {pkg.decoratorName} • {pkg.location}
                </span>
                <h1 className="font-serif text-3xl font-semibold text-[#24384A] mt-1">
                  {pkg.title}
                </h1>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full bg-[#FCE8E5] px-3 py-1 text-xs font-semibold text-[#D99A28]">
                <Star className="h-3.5 w-3.5 fill-[#D99A28]" /> {pkg.rating || "4.9"}
              </span>
            </div>

            {Array.isArray(pkg.includes) && pkg.includes.length > 0 && (
              <div className="border-t border-border pt-4 space-y-2">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-[#24384A]">
                  What&apos;s Included
                </h2>
                <ul className="grid gap-2 sm:grid-cols-2 text-xs text-muted-foreground">
                  {pkg.includes.map((inc) => (
                    <li key={inc} className="flex items-center gap-2">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                      {inc}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>

        <div className="lg:col-span-5">
          <div className="sticky top-24 rounded-3xl border border-border bg-surface p-6 shadow-sm space-y-5">
            <div className="flex items-baseline justify-between border-b border-border pb-4">
              <div>
                <p className="text-[11px] uppercase tracking-wider text-muted-foreground">
                  Package Price
                </p>
                <p className="font-serif text-3xl font-bold text-[#24384A]">
                  {formatINR(totalAmount)}
                </p>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700">
                <ShieldCheck className="h-3.5 w-3.5" /> Verified Studio
              </span>
            </div>

            <div className="rounded-2xl bg-[#FFF9F5] border border-border p-4 text-xs space-y-1.5">
              <div className="flex items-center gap-1.5 font-semibold text-[#24384A] pb-1">
                <CreditCard className="h-3.5 w-3.5 text-[#D99A28]" /> Milestone Payment Plan
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">{advPct}% Advance (to lock date)</span>
                <span className="font-semibold text-emerald-700">{formatINR(advanceAmount)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">
                  {100 - advPct}% Balance (on sign-off)
                </span>
                <span className="font-semibold text-[#24384A]">{formatINR(balanceAmount)}</span>
              </div>
            </div>

            {error && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                {error}
              </div>
            )}

            {celebrate ? (
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-center space-y-3">
                <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600" />
                <h3 className="font-serif text-2xl font-semibold text-[#24384A]">
                  Booking Confirmed!
                </h3>
                <p className="text-xs text-muted-foreground">
                  Your slot has been reserved and the studio has been notified.
                </p>
                <Link
                  to="/bookings"
                  className="inline-block w-full rounded-full bg-[#24384A] py-2.5 text-xs font-semibold text-white"
                >
                  View My Bookings
                </Link>
              </div>
            ) : !session ? (
              <div className="rounded-2xl border border-border bg-[#FFF9F5] p-5 text-center space-y-3">
                <Lock className="mx-auto h-7 w-7 text-[#D99A28]" />
                <p className="text-xs text-muted-foreground">
                  Please sign in to lock your date and confirm this booking.
                </p>
                <Link
                  to="/login"
                  className="inline-block w-full rounded-full bg-[#D99A28] py-2.5 text-xs font-semibold text-white"
                >
                  Sign In / Register
                </Link>
              </div>
            ) : (
              <form onSubmit={handleConfirm} className="space-y-3.5">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[#24384A] flex items-center gap-1.5">
                    <CalendarDays className="h-3.5 w-3.5 text-[#D99A28]" /> Event Date
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="date"
                      value={eventDate}
                      onChange={(e) => {
                        setEventDate(e.target.value);
                        setLockInfo(null);
                      }}
                      className="h-10 flex-1 rounded-xl border border-border bg-white px-3 text-sm outline-none"
                      required
                    />
                    <button
                      type="button"
                      disabled={locking || !eventDate}
                      onClick={handleLockSlot}
                      className="rounded-xl border border-[#24384A] px-3 text-xs font-semibold text-[#24384A] hover:bg-[#24384A] hover:text-white transition-colors disabled:opacity-50 cursor-pointer"
                    >
                      {locking ? "Locking..." : lockInfo ? "Locked" : "Lock Slot"}
                    </button>
                  </div>
                  {lockInfo?.lockId && (
                    <p className="text-[11px] font-medium text-emerald-700">
                      Slot reserved ({lockInfo.lockId}). Complete booking before expiry.
                    </p>
                  )}
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[#24384A] flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5 text-[#D99A28]" /> Venue / Hall Address
                  </label>
                  <input
                    type="text"
                    value={venue}
                    onChange={(e) => setVenue(e.target.value)}
                    placeholder="Enter event venue and city"
                    className="h-10 w-full rounded-xl border border-border bg-white px-3 text-sm outline-none"
                    required
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[#24384A]">Contact Phone</label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98400 00000"
                    className="h-10 w-full rounded-xl border border-border bg-white px-3 text-sm outline-none"
                    required
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full rounded-full bg-[#D99A28] py-3 text-sm font-semibold text-white shadow-md hover:brightness-105 disabled:opacity-60 cursor-pointer"
                >
                  {submitting
                    ? "Confirming Booking..."
                    : `Pay ${formatINR(advanceAmount)} Advance & Book`}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
