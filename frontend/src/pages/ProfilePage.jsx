import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  ArrowUpDown,
  BadgeCheck,
  CalendarDays,
  Camera,
  CheckCircle2,
  CreditCard,
  ExternalLink,
  FileText,
  LayoutDashboard,
  Lock,
  LogOut,
  MapPin,
  Menu,
  MessageSquareQuote,
  PackageCheck,
  Plus,
  RefreshCw,
  Shield,
  ShieldCheck,
  Sparkles,
  Trash2,
  User,
  X,
} from "lucide-react";
import { api } from "../lib/api.js";
import { formatINR } from "../lib/format.js";
import { useEventContext } from "../context/EventContext.jsx";
import BrandLogo from "../components/BrandLogo.jsx";
import RfqPage from "./RfqPage.jsx";

const WORKFLOW_STAGES = [
  "Booking Confirmed",
  "Prepare Event",
  "GPS Check-in",
  "Upload Photos",
  "Customer Sign-Off",
  "Remaining 60% Payment Settlement",
  "Teardown",
];

export default function ProfilePage() {
  const navigate = useNavigate();
  const location = useLocation();
  const currentUrl = `${location.pathname}${location.search}${location.hash}`;
  const { session, authReady, publicSettings, logoutUser, updateCredentials, deleteAccount } =
    useEventContext();

  const advPct = publicSettings?.advancePct || 40;
  const balPct = 100 - advPct;

  const [tab, setTab] = useState("overview");
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [profile, setProfile] = useState(null);
  const [bookings, setBookings] = useState([]);
  const [rfqs, setRfqs] = useState([]);
  const [selectedBookingId, setSelectedBookingId] = useState("");
  const [quoteSortBy, setQuoteSortBy] = useState("price");
  const [acceptingQuoteId, setAcceptingQuoteId] = useState("");
  const [signingOffId, setSigningOffId] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  // Edit state
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [city, setCity] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [saving, setSaving] = useState(false);

  const loadAccountData = useCallback(
    async (silent = false) => {
      if (!authReady) return;
      if (!session) {
        setLoading(false);
        return;
      }
      if (!silent) setLoading(true);
      setError("");
      try {
        const [userRes, bookingsRes, rfqsRes] = await Promise.all([
          api.get(`/users/${encodeURIComponent(session.id)}`),
          api.get(`/bookings`),
          session.role === "customer"
            ? api.get(`/customers/${encodeURIComponent(session.id)}/rfqs`)
            : Promise.resolve({ rfqs: [] }),
        ]);
        const u = userRes.user || null;
        setProfile(u);
        setName(u?.name || session.name || "");
        setPhone(u?.phone || "");
        setCity(u?.city || "");
        setBookings(Array.isArray(bookingsRes.bookings) ? bookingsRes.bookings : []);
        setRfqs(Array.isArray(rfqsRes.rfqs) ? rfqsRes.rfqs : []);
      } catch (err) {
        setError(err.message || "Failed to load profile.");
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [authReady, session]
  );

  useEffect(() => {
    loadAccountData();
  }, [loadAccountData]);

  useEffect(() => {
    if (!notice) return undefined;
    const t = setTimeout(() => setNotice(""), 3500);
    return () => clearTimeout(t);
  }, [notice]);

  const flattenedQuotes = useMemo(() => {
    const items = [];
    for (const r of rfqs) {
      for (const q of r.quotes || []) {
        items.push({ rfq: r, quote: q });
      }
    }
    return items.sort((a, b) => {
      if (quoteSortBy === "price") {
        return (Number(a.quote.total) || 0) - (Number(b.quote.total) || 0);
      }
      return (b.quote.createdAt || "").localeCompare(a.quote.createdAt || "");
    });
  }, [rfqs, quoteSortBy]);

  const stats = useMemo(() => {
    const activeEvents = bookings.filter(
      (b) => b.workflowStage !== "Teardown" && !b.settled60 && b.status !== "Completed"
    ).length;
    return {
      totalBookings: bookings.length,
      activeEvents,
      totalRfqs: rfqs.length,
      totalQuotes: flattenedQuotes.length,
    };
  }, [bookings, rfqs, flattenedQuotes]);

  const selectedBooking = useMemo(
    () => bookings.find((b) => b.id === selectedBookingId) || null,
    [bookings, selectedBookingId]
  );

  const openTab = (nextTab) => {
    setTab(nextTab);
    if (nextTab !== "bookings") setSelectedBookingId("");
    setMobileNavOpen(false);
    setError("");
    setNotice("");
  };

  const openBookingDetail = (bookingId) => {
    setSelectedBookingId(bookingId);
    setTab("bookings");
    setMobileNavOpen(false);
    setError("");
    setNotice("");
  };

  const handleSignOff = async (bookingId) => {
    setSigningOffId(bookingId);
    setError("");
    setNotice("");
    try {
      await api.post(`/bookings/${encodeURIComponent(bookingId)}/signoff`, {
        note: "Approved by customer",
      });
      setBookings((prev) =>
        prev.map((b) =>
          b.id === bookingId
            ? { ...b, workflowStage: "Customer Sign-Off", status: "Signed Off" }
            : b
        )
      );
      setNotice("Customer sign-off completed.");
    } catch (err) {
      setError(err.message || "Failed to complete sign-off.");
    } finally {
      setSigningOffId("");
    }
  };

  const handleAcceptQuote = async (rfqItem, quote) => {
    if (!session) return;
    setAcceptingQuoteId(quote.id);
    setError("");
    setNotice("");
    try {
      await api.post(
        `/rfqs/${encodeURIComponent(rfqItem.id)}/quotes/${encodeURIComponent(quote.id)}/accept`
      );
      const total = Number(quote.total) || 0;
      const adv = Math.round((total * advPct) / 100);
      const rem = total - adv;

      await api.post("/bookings", {
        rfqId: rfqItem.id,
        quoteId: quote.id,
        contractAccepted: true,
      });

      await loadAccountData(true);
      setTab("bookings");
      setSelectedBookingId("");
      setNotice("Quotation accepted! Booking created with Pending Payment status.");
    } catch (err) {
      setError(err.message || "Failed to accept quotation. Please try again.");
    } finally {
      setAcceptingQuoteId("");
    }
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    if (!session) return;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const updated = await updateCredentials({
        id: session.id,
        name: name.trim(),
        phone: phone.trim(),
        city: city.trim(),
      });
      if (updated) setProfile(updated);
      setNotice("Profile updated successfully.");
    } catch (err) {
      setError(err.message || "Failed to update profile.");
    } finally {
      setSaving(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (!session) return;
    if (newPassword.length < 8 || !/[A-Za-z]/.test(newPassword) || !/\d/.test(newPassword)) {
      setError("New password must be at least 8 characters and include a letter and a number.");
      return;
    }
    setSaving(true);
    setError("");
    setNotice("");
    try {
      await updateCredentials({
        id: session.id,
        currentPassword,
        password: newPassword,
      });
      setCurrentPassword("");
      setNewPassword("");
      setNotice("Password updated successfully.");
    } catch (err) {
      setError(err.message || "Failed to change password.");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteAccount = async () => {
    if (!session) return;
    const confirmed = window.confirm(
      "Are you sure you want to permanently delete your account? This cannot be undone."
    );
    if (!confirmed) return;
    try {
      await deleteAccount(session.id);
      navigate("/");
    } catch (err) {
      setError(err.message || "Failed to delete account.");
    }
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F4EFE5] flex items-center justify-center px-4">
        <div className="max-w-md w-full rounded-2xl border border-[#DDD5C8] bg-white p-8 shadow-sm text-center text-sm text-[#20211F]/70">
          Restoring your session...
        </div>
      </div>
    );
  }

  if (!session) {
    return (
      <div className="min-h-screen bg-[#F4EFE5] flex items-center justify-center px-4 py-12">
        <div className="max-w-md w-full rounded-2xl border border-[#DDD5C8] bg-white p-8 text-center shadow-sm space-y-4">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#F4EFE5] text-[#9E3024] border border-[#DDD5C8]">
            <Lock className="h-5 w-5" />
          </div>
          <h1 className="font-serif text-2xl font-semibold text-[#20211F]">
            Sign in to View Your Profile
          </h1>
          <p className="text-xs text-[#20211F]/65">
            Access your event bookings, custom quotation requests, and account settings.
          </p>
          <div className="space-y-2.5 pt-1">
            <Link
              to="/login"
              state={{ from: currentUrl }}
              className="inline-flex w-full items-center justify-center rounded-xl bg-[#9E3024] py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#80251C]"
            >
              Go to Login
            </Link>
            <Link
              to="/"
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#DDD5C8] py-2 text-xs font-semibold text-[#20211F]/75 hover:bg-[#F4EFE5]"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Back to Home
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const navItems = [
    { key: "overview", label: "Overview", icon: LayoutDashboard },
    { key: "bookings", label: "My Bookings", icon: PackageCheck, count: bookings.length },
    { key: "rfqs", label: "Custom Requests", icon: FileText, count: rfqs.length },
    { key: "quotes", label: "Quotations", icon: MessageSquareQuote, count: flattenedQuotes.length },
    { key: "new-rfq", label: "New Request", icon: Plus },
    { key: "profile", label: "Personal Info", icon: User },
    { key: "security", label: "Security", icon: Shield },
  ];

  const activeNav = navItems.find((item) => item.key === tab) || navItems[0];
  const headerTitle =
    tab === "bookings" && selectedBooking ? "Booking Details" : activeNav.label;
  const displayName = profile?.name || session.name || "Customer";
  const displayEmail = profile?.email || session.email || "";

  const sidebarContent = (
    <div className="flex min-h-full h-full flex-col justify-between border-r border-[#DDD5C8] bg-white text-[#20211F]">
      <div className="p-5 space-y-6">
        <div className="flex items-center justify-between gap-2">
          <div className="space-y-1.5 min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#C99A36]">
              Customer Portal
            </p>
            <BrandLogo variant="light" size="sm" />
          </div>
          <button
            type="button"
            onClick={() => setMobileNavOpen(false)}
            className="lg:hidden rounded-lg p-1.5 text-[#20211F]/70 hover:bg-[#F4EFE5] cursor-pointer"
            aria-label="Close menu"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav className="space-y-1">
          {navItems.map(({ key, label, icon: Icon, count }) => {
            const active = tab === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => openTab(key)}
                className={`flex w-full items-center justify-between rounded-[10px] px-3.5 py-2.5 text-xs font-semibold transition-colors cursor-pointer ${
                  active
                    ? "bg-[#9E3024] text-white shadow-xs"
                    : "text-[#20211F]/75 hover:bg-[#F4EFE5] hover:text-[#20211F]"
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon
                    className={`h-4 w-4 shrink-0 ${active ? "text-white" : "text-[#20211F]/55"}`}
                  />
                  <span>{label}</span>
                </span>
                {typeof count === "number" && (
                  <span
                    className={`text-[11px] tabular-nums ${
                      active ? "text-white/85" : "text-[#20211F]/50"
                    }`}
                  >
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      <div className="border-t border-[#DDD5C8] p-4 space-y-3">
        <div className="flex items-center gap-2.5 px-1">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#9E3024] text-white font-serif text-sm font-bold">
            {displayName.charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold text-[#20211F]">{displayName}</p>
            <p className="truncate text-[10px] text-[#20211F]/55">{displayEmail}</p>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Link
            to="/"
            className="inline-flex items-center justify-center gap-1 rounded-[10px] border border-[#9E3024]/40 bg-white py-2 text-[11px] font-semibold text-[#9E3024] hover:bg-[#F4EFE5] transition-colors"
          >
            <ExternalLink className="h-3 w-3" />
            Storefront
          </Link>
          <button
            type="button"
            onClick={async () => {
              navigate("/", { replace: true });
              await logoutUser();
            }}
            className="inline-flex items-center justify-center gap-1 rounded-[10px] bg-[#9E3024] py-2 text-[11px] font-semibold text-white hover:bg-[#80251C] transition-colors cursor-pointer"
          >
            <LogOut className="h-3 w-3" />
            Logout
          </button>
        </div>
      </div>
    </div>
  );

  const inputClass =
    "h-11 w-full rounded-xl border border-[#DDD5C8] bg-[#F4EFE5]/50 px-3.5 text-sm text-[#20211F] placeholder:text-[#20211F]/40 outline-none transition-all focus:border-[#9E3024] focus:bg-white focus:ring-2 focus:ring-[#9E3024]/15";

  const renderBookingDetail = (b) => {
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
    const isClosed =
      !isPendingPayment &&
      (currentStage === "Teardown" || b.status === "Completed" || b.status === "Closed");
    const progressPct =
      stageIdx >= 0 ? Math.round(((stageIdx + 1) / WORKFLOW_STAGES.length) * 100) : 0;
    const photos = Array.isArray(b.verificationPhotos) ? b.verificationPhotos : [];

    return (
      <div className="space-y-5">
        <button
          type="button"
          onClick={() => setSelectedBookingId("")}
          className="inline-flex items-center gap-1.5 rounded-full border border-[#DDD5C8] bg-white px-4 py-1.5 text-xs font-semibold text-[#20211F]/80 shadow-2xs transition-colors hover:border-[#9E3024] hover:text-[#9E3024] cursor-pointer"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to My Bookings
        </button>

        {/* Summary Card */}
        <div className="rounded-2xl border border-[#DDD5C8] bg-white p-4 sm:p-6 shadow-2xs space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 border-b border-[#DDD5C8]/75 pb-4">
            <div className="space-y-1.5 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-md bg-[#F4EFE5] border border-[#DDD5C8] px-2 py-0.5 text-[10px] font-mono font-semibold text-[#20211F]/70">
                  {b.id}
                </span>
                <span className="rounded-full bg-[#FDF5E8] border border-[#E8BC60]/40 px-2.5 py-0.5 text-[11px] font-semibold text-[#B87E1A]">
                  {currentStage}
                </span>
              </div>
              <h3 className="font-serif text-xl sm:text-2xl font-semibold text-[#20211F] break-words">
                {b.eventTitle}
              </h3>
              {b.decoratorName && (
                <p className="text-xs font-semibold text-[#9E3024]">
                  Studio: {b.decoratorName}
                </p>
              )}
            </div>

            <div className="text-left sm:text-right shrink-0">
              <p className="text-[10px] uppercase tracking-wider text-[#20211F]/55">Package Total</p>
              <p className="font-sans text-2xl font-bold tabular-nums text-[#20211F]">
                {formatINR(total)}
              </p>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 text-xs text-[#20211F]/75">
            <p className="flex items-center gap-2">
              <CalendarDays className="h-4 w-4 shrink-0 text-[#9E3024]" />
              <span className="tabular-nums">
                {b.eventDate || b.date}
                {b.eventTime ? ` • ${b.eventTime}` : ""}
              </span>
            </p>
            <p className="flex items-start gap-2 break-words">
              <MapPin className="h-4 w-4 shrink-0 mt-0.5 text-[#9E3024]" />
              <span className="min-w-0 break-words">{b.venue || "Venue TBD"}</span>
            </p>
          </div>

          {total > 0 && (
            <div className="rounded-xl border border-[#DDD5C8] bg-[#F4EFE5]/70 p-4 text-xs space-y-2">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#20211F] pb-1">
                <CreditCard className="h-3.5 w-3.5 text-[#9E3024]" />
                Payment Summary
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-[#20211F]/70">
                  {advPct}% {isAdvancePaid ? "Advance Paid" : "Advance Due"}
                </span>
                <span
                  className={`shrink-0 font-semibold tabular-nums ${
                    isAdvancePaid ? "text-emerald-700" : "text-[#9E3024]"
                  }`}
                >
                  {formatINR(adv)}
                </span>
              </div>
              <div className="flex items-start justify-between gap-3">
                <span className="text-[#20211F]/70 leading-snug">
                  {balPct}% Balance {b.settled60 ? "(Settled)" : "(On Sign-Off)"}
                </span>
                <span className="shrink-0 font-semibold tabular-nums text-[#20211F]">
                  {formatINR(rem)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-3 border-t border-[#DDD5C8] pt-2 font-bold text-[#20211F]">
                <span>Total Amount</span>
                <span className="shrink-0 tabular-nums text-[#9E3024]">{formatINR(total)}</span>
              </div>
            </div>
          )}

          {currentStage === "Upload Photos" && (
            <div className="pt-1">
              <button
                type="button"
                disabled={signingOffId === b.id}
                onClick={() => handleSignOff(b.id)}
                className="inline-flex w-full sm:w-auto items-center justify-center gap-1.5 rounded-xl bg-[#9E3024] px-5 py-2.5 text-xs font-semibold text-white shadow-2xs transition-colors hover:bg-[#80251C] disabled:opacity-60 cursor-pointer"
              >
                <CheckCircle2 className="h-4 w-4" />
                {signingOffId === b.id ? "Completing Sign-Off..." : "Complete Customer Sign-Off"}
              </button>
            </div>
          )}
        </div>

        {/* Live Setup Progress */}
        <div className="rounded-2xl border border-[#DDD5C8] bg-white p-4 sm:p-6 shadow-2xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="font-serif text-lg font-semibold text-[#20211F]">Setup Progress</h4>
            <span className="text-xs font-semibold tabular-nums text-[#9E3024]">{progressPct}%</span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-[#F4EFE5] border border-[#DDD5C8]">
            <div
              className="h-full rounded-full bg-[#9E3024] transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>

          <ol className="pt-2">
            {WORKFLOW_STAGES.map((stage, idx) => {
              const done = stageIdx >= 0 && (idx <= stageIdx || isClosed);
              const active = !isPendingPayment && stageIdx >= 0 && idx === stageIdx + 1 && !isClosed;
              const isLast = idx === WORKFLOW_STAGES.length - 1;
              return (
                <li key={stage} className="relative flex gap-3.5 sm:gap-4">
                  {!isLast && (
                    <span
                      aria-hidden="true"
                      className={`absolute left-[13px] top-7 bottom-0 w-0.5 ${
                        done ? "bg-emerald-500" : "bg-[#DDD5C8]"
                      }`}
                    />
                  )}
                  <div
                    className={`relative z-10 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 text-xs font-bold tabular-nums transition-colors ${
                      done
                        ? "border-emerald-600 bg-emerald-600 text-white"
                        : active
                        ? "border-[#9E3024] bg-[#FDF5E8] text-[#9E3024] ring-4 ring-[#9E3024]/10"
                        : "border-[#DDD5C8] bg-[#F4EFE5]/70 text-[#20211F]/45"
                    }`}
                  >
                    {done ? "✓" : idx + 1}
                  </div>
                  <div className={`min-w-0 flex-1 ${isLast ? "pb-0" : "pb-5"}`}>
                    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 pt-0.5">
                      <p
                        className={`text-sm font-semibold leading-snug ${
                          done || active ? "text-[#20211F]" : "text-[#20211F]/45"
                        }`}
                      >
                        {stage}
                      </p>
                      <span
                        className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                          done
                            ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                            : active
                            ? "bg-[#FDF5E8] text-[#9E3024] border border-[#9E3024]/30"
                            : "bg-[#F4EFE5] text-[#20211F]/45 border border-[#DDD5C8]/70"
                        }`}
                      >
                        {done ? "Completed" : active ? "In Progress" : "Upcoming"}
                      </span>
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>
        </div>

        {/* Verification Photos */}
        <div className="rounded-2xl border border-[#DDD5C8] bg-white p-4 sm:p-6 shadow-2xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="font-serif text-lg font-semibold text-[#20211F] inline-flex items-center gap-2">
              <Camera className="h-4 w-4 text-[#9E3024]" />
              Setup Verification Photos
            </h4>
            <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-semibold tabular-nums text-emerald-700">
              {photos.filter((p) => p.verified).length}/{photos.length} Verified
            </span>
          </div>

          {photos.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#DDD5C8] bg-[#F4EFE5]/40 p-8 text-center text-xs text-[#20211F]/55">
              Verification photos uploaded by your decorator during setup will appear here.
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3">
              {photos.map((photo) => (
                <div
                  key={photo.id}
                  className="overflow-hidden rounded-xl border border-[#DDD5C8] bg-[#F4EFE5]/30 flex flex-col"
                >
                  <div className="relative aspect-[4/3] overflow-hidden">
                    <img
                      src={photo.image || photo.url}
                      alt={photo.label || "Verification photo"}
                      className="h-full w-full object-cover"
                    />
                    {photo.verified && (
                      <span className="absolute top-2 right-2 inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-semibold text-white">
                        <CheckCircle2 className="h-3 w-3" /> Verified
                      </span>
                    )}
                  </div>
                  <div className="p-3 space-y-1">
                    <p className="text-xs font-semibold text-[#20211F]">
                      {photo.label || "Setup Check"}
                    </p>
                    <p className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                      <ShieldCheck className="h-3.5 w-3.5" />
                      {photo.verified ? "Approved" : "Pending Review"}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen lg:h-screen lg:overflow-hidden bg-[#F4EFE5] text-[#20211F] flex">
      {/* Desktop Fixed Left Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 lg:h-full bg-white">
        {sidebarContent}
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/50"
            onClick={() => setMobileNavOpen(false)}
          />
          <aside className="relative z-10 w-64 max-w-[80vw] h-full">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col lg:h-full lg:overflow-y-auto">
        <header className="sticky top-0 z-20 border-b border-[#DDD5C8] bg-white/95 backdrop-blur-md px-3.5 sm:px-8 py-3.5 sm:py-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden rounded-lg border border-[#DDD5C8] bg-white p-2 text-[#20211F] shrink-0 cursor-pointer hover:bg-[#F4EFE5]"
              aria-label="Open menu"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="min-w-0">
              <h2 className="truncate font-serif text-lg sm:text-2xl font-semibold text-[#20211F] leading-tight">
                {headerTitle}
              </h2>
              <p className="truncate text-[11px] text-[#20211F]/55">
                {displayName} · Customer Workspace
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => openTab("new-rfq")}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[#9E3024] px-3 sm:px-4 py-2 text-[11px] sm:text-xs font-semibold text-white shadow-2xs transition-colors hover:bg-[#80251C] whitespace-nowrap cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5 shrink-0" />
            <span className="hidden sm:inline">Custom Request</span>
            <span className="sm:hidden">Request</span>
          </button>
        </header>

        <main className="flex-1 min-w-0 p-3.5 sm:p-8 max-w-6xl w-full mx-auto space-y-5 sm:space-y-6">
          {error && (
            <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}
          {notice && (
            <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800">
              <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{notice}</span>
            </div>
          )}

          {loading ? (
            <div className="rounded-2xl border border-[#DDD5C8] bg-white p-12 text-center text-sm text-[#20211F]/60">
              Loading account data...
            </div>
          ) : tab === "new-rfq" ? (
            <RfqPage
              embedded
              onSubmitted={() => loadAccountData(true)}
              onViewQuotes={() => openTab("quotes")}
              onBackToRfqs={() => openTab("rfqs")}
            />
          ) : tab === "overview" ? (
            <div className="space-y-6">
              {/* KPI Metrics */}
              <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
                {[
                  { label: "Total Bookings", value: stats.totalBookings },
                  { label: "Active Events", value: stats.activeEvents, highlight: true },
                  { label: "Custom Requests", value: stats.totalRfqs },
                  { label: "Quotes Received", value: stats.totalQuotes },
                ].map((card) => (
                  <div
                    key={card.label}
                    className={`rounded-2xl border bg-white p-4 sm:p-5 shadow-2xs ${
                      card.highlight && card.value > 0
                        ? "border-[#9E3024]/40 bg-[#FDF5E8]/40"
                        : "border-[#DDD5C8]"
                    }`}
                  >
                    <p className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider text-[#20211F]/55">
                      {card.label}
                    </p>
                    <p className="font-sans text-2xl sm:text-3xl font-bold tabular-nums tracking-tight text-[#20211F] mt-1.5">
                      {card.value}
                    </p>
                  </div>
                ))}
              </div>

              {/* Quick Actions */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
                <button
                  type="button"
                  onClick={() => openTab("new-rfq")}
                  className="group flex items-center justify-between rounded-2xl border border-[#DDD5C8] bg-white p-4 text-left shadow-2xs transition-all hover:border-[#9E3024] cursor-pointer"
                >
                  <div className="space-y-0.5 min-w-0">
                    <p className="text-xs font-semibold text-[#20211F]">Send Custom Request</p>
                    <p className="text-[11px] text-[#20211F]/55 truncate">Get tailored studio quotes</p>
                  </div>
                  <Sparkles className="h-4 w-4 text-[#9E3024] shrink-0 transition-transform group-hover:scale-110" />
                </button>
                <button
                  type="button"
                  onClick={() => openTab("quotes")}
                  className="group flex items-center justify-between rounded-2xl border border-[#DDD5C8] bg-white p-4 text-left shadow-2xs transition-all hover:border-[#9E3024] cursor-pointer"
                >
                  <div className="space-y-0.5 min-w-0">
                    <p className="text-xs font-semibold text-[#20211F]">Compare Quotes</p>
                    <p className="text-[11px] text-[#20211F]/55 truncate">Review studio quotations</p>
                  </div>
                  <ArrowRight className="h-4 w-4 text-[#9E3024] shrink-0 transition-transform group-hover:translate-x-0.5" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    bookings.length > 0 ? openBookingDetail(bookings[0].id) : openTab("bookings")
                  }
                  className="group flex items-center justify-between rounded-2xl border border-[#DDD5C8] bg-white p-4 text-left shadow-2xs transition-all hover:border-[#9E3024] cursor-pointer"
                >
                  <div className="space-y-0.5 min-w-0">
                    <p className="text-xs font-semibold text-[#20211F]">Track Live Setup</p>
                    <p className="text-[11px] text-[#20211F]/55 truncate">Check event progress</p>
                  </div>
                  <ArrowRight className="h-4 w-4 text-[#9E3024] shrink-0 transition-transform group-hover:translate-x-0.5" />
                </button>
              </div>

              {/* Recent Bookings Preview */}
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-serif text-lg sm:text-xl font-semibold text-[#20211F]">
                    Recent Bookings
                  </h3>
                  {bookings.length > 0 && (
                    <button
                      type="button"
                      onClick={() => openTab("bookings")}
                      className="text-xs font-semibold text-[#9E3024] hover:underline cursor-pointer"
                    >
                      View All →
                    </button>
                  )}
                </div>
                {bookings.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-[#DDD5C8] bg-white p-8 text-center text-xs text-[#20211F]/60">
                    No bookings yet.{" "}
                    <Link to="/#collections" className="text-[#9E3024] font-semibold underline">
                      Browse packages
                    </Link>
                  </div>
                ) : (
                  <div className="grid gap-4 md:grid-cols-2">
                    {bookings.slice(0, 2).map((b) => (
                      <div
                        key={b.id}
                        className="rounded-2xl border border-[#DDD5C8] bg-white p-4 sm:p-5 space-y-2.5 shadow-2xs min-w-0 overflow-hidden"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-[10px] font-mono text-[#20211F]/55">{b.id}</p>
                            <h4 className="font-serif text-base sm:text-lg font-semibold text-[#20211F] break-words">
                              {b.eventTitle}
                            </h4>
                          </div>
                          <span className="rounded-full bg-[#FDF5E8] border border-[#E8BC60]/40 px-2.5 py-0.5 text-[10px] font-semibold text-[#B87E1A] shrink-0">
                            {b.workflowStage || b.status}
                          </span>
                        </div>
                        <p className="text-xs text-[#20211F]/65 flex items-center gap-1.5">
                          <CalendarDays className="h-3.5 w-3.5 shrink-0 text-[#9E3024]" />
                          <span className="tabular-nums">{b.eventDate || b.date}</span>
                        </p>
                        <div className="flex items-center justify-between pt-2.5 border-t border-[#DDD5C8]/75 text-xs">
                          <span className="font-sans font-bold tabular-nums text-[#20211F]">
                            {formatINR(b.totalAmount)}
                          </span>
                          <button
                            type="button"
                            onClick={() => openBookingDetail(b.id)}
                            className="text-[#9E3024] font-semibold hover:underline cursor-pointer"
                          >
                            View Details →
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Recent Custom Requests Preview */}
              {rfqs.length > 0 && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-serif text-lg sm:text-xl font-semibold text-[#20211F]">
                      Recent Custom Requests
                    </h3>
                    <button
                      type="button"
                      onClick={() => openTab("rfqs")}
                      className="text-xs font-semibold text-[#9E3024] hover:underline cursor-pointer"
                    >
                      View All →
                    </button>
                  </div>
                  <div className="space-y-3">
                    {rfqs.slice(0, 2).map((r) => (
                      <div
                        key={r.id}
                        className="rounded-2xl border border-[#DDD5C8] bg-white p-4 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <h4 className="font-semibold text-sm text-[#20211F] break-words">
                              {r.eventCategory}
                            </h4>
                            <span className="rounded-full bg-[#FDF5E8] border border-[#E8BC60]/40 px-2 py-0.5 text-[10px] font-semibold text-[#B87E1A]">
                              {r.status}
                            </span>
                          </div>
                          <p className="text-xs text-[#20211F]/60">
                            {r.city} • {r.eventDate} • {(r.quotes || []).length} quotes
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => openTab("quotes")}
                          className="inline-flex shrink-0 items-center justify-center rounded-xl border border-[#9E3024]/35 bg-white px-3.5 py-2 text-xs font-semibold text-[#9E3024] transition-colors hover:bg-[#9E3024] hover:text-white cursor-pointer"
                        >
                          View Quotes →
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : tab === "bookings" ? (
            selectedBooking ? (
              renderBookingDetail(selectedBooking)
            ) : (
              <div className="space-y-4">
                {bookings.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-[#DDD5C8] bg-white p-10 text-center text-xs text-[#20211F]/60">
                    No bookings yet.{" "}
                    <Link to="/#collections" className="text-[#9E3024] font-semibold underline">
                      Browse packages
                    </Link>
                  </div>
                ) : (
                  <div className="grid gap-4 md:grid-cols-2">
                    {bookings.map((b) => (
                      <div
                        key={b.id}
                        className="rounded-2xl border border-[#DDD5C8] bg-white p-4 sm:p-5 shadow-2xs space-y-2.5 min-w-0 overflow-hidden"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-[10px] font-mono text-[#20211F]/55">{b.id}</p>
                            <h3 className="font-serif text-lg font-semibold text-[#20211F] break-words">
                              {b.eventTitle}
                            </h3>
                          </div>
                          <span className="rounded-full bg-[#FDF5E8] border border-[#E8BC60]/40 px-2.5 py-0.5 text-[11px] font-semibold text-[#B87E1A] shrink-0">
                            {b.workflowStage || b.status}
                          </span>
                        </div>
                        <p className="text-xs text-[#20211F]/65 flex items-center gap-1.5">
                          <CalendarDays className="h-3.5 w-3.5 shrink-0 text-[#9E3024]" />
                          <span className="tabular-nums">{b.eventDate || b.date}</span>
                        </p>
                        <p className="text-xs text-[#20211F]/65 flex items-start gap-1.5 break-words">
                          <MapPin className="h-3.5 w-3.5 shrink-0 mt-0.5 text-[#9E3024]" />
                          <span className="min-w-0 break-words">{b.venue}</span>
                        </p>
                        <div className="flex items-center justify-between pt-2.5 border-t border-[#DDD5C8]/75 text-xs">
                          <span className="font-sans font-bold tabular-nums text-[#20211F]">
                            {formatINR(b.totalAmount)}
                          </span>
                          <button
                            type="button"
                            onClick={() => openBookingDetail(b.id)}
                            className="text-[#9E3024] font-semibold hover:underline cursor-pointer"
                          >
                            View Details →
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )
          ) : tab === "rfqs" ? (
            <div className="space-y-4">
              {rfqs.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[#DDD5C8] bg-white p-10 text-center text-xs text-[#20211F]/60 space-y-3">
                  <p>No custom requests yet.</p>
                  <button
                    type="button"
                    onClick={() => openTab("new-rfq")}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#9E3024] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#80251C] cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" /> Submit a Request
                  </button>
                </div>
              ) : (
                <div className="space-y-4">
                  {rfqs.map((r) => (
                    <div
                      key={r.id}
                      className="rounded-2xl border border-[#DDD5C8] bg-white p-4 sm:p-5 shadow-2xs space-y-2.5"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <h3 className="font-semibold text-sm text-[#20211F] break-all">
                          {r.eventCategory} • {r.id}
                        </h3>
                        <span className="rounded-full bg-[#FDF5E8] border border-[#E8BC60]/40 px-2.5 py-0.5 text-[11px] font-semibold text-[#B87E1A] shrink-0">
                          {r.status}
                        </span>
                      </div>
                      <p className="text-xs text-[#20211F]/65">
                        {r.city} • {r.eventDate} • {r.dimensions}
                      </p>
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 text-xs">
                        <span className="text-[#20211F]/60 tabular-nums">
                          {r.matchedCount || 0} studios matched • {(r.quotes || []).length} quotes
                        </span>
                        <button
                          type="button"
                          onClick={() => openTab("quotes")}
                          className="text-[#9E3024] font-semibold hover:underline cursor-pointer"
                        >
                          Compare &amp; Accept Quotes →
                        </button>
                      </div>

                      {Array.isArray(r.quotes) && r.quotes.length > 0 && (
                        <div className="mt-3 space-y-2 border-t border-[#DDD5C8]/75 pt-3">
                          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#20211F]/70">
                            Decorator Quotations
                          </p>
                          <div className="grid gap-2.5 sm:grid-cols-2">
                            {r.quotes.map((q) => (
                              <div
                                key={q.id}
                                className={`rounded-xl border p-3 text-xs space-y-1 ${
                                  q.status === "Accepted"
                                    ? "border-emerald-200 bg-emerald-50/70"
                                    : "border-[#DDD5C8] bg-[#F4EFE5]/60"
                                }`}
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="font-semibold text-[#20211F] truncate">
                                    {q.decoratorName || q.decoratorId}
                                  </span>
                                  <span className="shrink-0 font-sans text-sm font-bold tabular-nums text-[#9E3024]">
                                    {formatINR(q.total)}
                                  </span>
                                </div>
                                {q.replyMessage && (
                                  <p className="text-[11px] text-[#20211F]/65 break-words">
                                    {q.replyMessage}
                                  </p>
                                )}
                                <div className="flex items-center justify-between pt-1">
                                  <span className="text-[10px] font-semibold text-[#B87E1A]">
                                    {q.status || "Submitted"}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => openTab("quotes")}
                                    className="text-[11px] font-semibold text-[#20211F] hover:text-[#9E3024] underline cursor-pointer"
                                  >
                                    {q.status === "Accepted" ? "Accepted" : "Review Quote"}
                                  </button>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : tab === "quotes" ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-[#20211F]/65 tabular-nums">
                  {flattenedQuotes.length}{" "}
                  {flattenedQuotes.length === 1 ? "quotation" : "quotations"} across {rfqs.length}{" "}
                  {rfqs.length === 1 ? "request" : "requests"}
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => loadAccountData(true)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#DDD5C8] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#20211F] hover:border-[#9E3024] cursor-pointer"
                  >
                    <RefreshCw className="h-3.5 w-3.5 text-[#9E3024]" /> Refresh
                  </button>
                  <div className="flex items-center gap-1 rounded-full border border-[#DDD5C8] bg-white p-1">
                    <span className="pl-2 text-[11px] text-[#20211F]/55 hidden sm:inline-flex items-center gap-1">
                      <ArrowUpDown className="h-3 w-3" /> Sort:
                    </span>
                    <button
                      type="button"
                      onClick={() => setQuoteSortBy("price")}
                      className={`rounded-full px-3 py-1 text-[11px] font-semibold transition-all cursor-pointer ${
                        quoteSortBy === "price"
                          ? "bg-[#9E3024] text-white"
                          : "text-[#20211F]/65 hover:text-[#20211F]"
                      }`}
                    >
                      Lowest Price
                    </button>
                    <button
                      type="button"
                      onClick={() => setQuoteSortBy("recent")}
                      className={`rounded-full px-3 py-1 text-[11px] font-semibold transition-all cursor-pointer ${
                        quoteSortBy === "recent"
                          ? "bg-[#9E3024] text-white"
                          : "text-[#20211F]/65 hover:text-[#20211F]"
                      }`}
                    >
                      Most Recent
                    </button>
                  </div>
                </div>
              </div>

              {flattenedQuotes.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[#DDD5C8] bg-white p-10 text-center space-y-3">
                  <FileText className="mx-auto h-9 w-9 text-[#9E3024]/70" />
                  <p className="font-serif text-lg font-semibold text-[#20211F]">
                    {rfqs.length === 0 ? "No custom requests yet" : "Waiting for decorator quotations"}
                  </p>
                  <button
                    type="button"
                    onClick={() => openTab("new-rfq")}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#9E3024] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#80251C] cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" /> New Custom Request
                  </button>
                </div>
              ) : (
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                  {flattenedQuotes.map(({ rfq, quote }) => {
                    const isAccepted = quote.status === "Accepted" || rfq.status === "Accepted";
                    return (
                      <div
                        key={quote.id}
                        className={`flex flex-col justify-between rounded-2xl border bg-white p-4 sm:p-5 shadow-2xs space-y-4 ${
                          quote.status === "Accepted"
                            ? "border-emerald-300 ring-1 ring-emerald-200"
                            : "border-[#DDD5C8]"
                        }`}
                      >
                        <div className="space-y-3">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <span className="inline-block rounded-full bg-[#F4EFE5] px-2.5 py-0.5 text-[10px] font-semibold text-[#9E3024]">
                                {rfq.eventCategory || rfq.eventType} • {rfq.id}
                              </span>
                              <div className="mt-2 flex items-center gap-1.5">
                                <h3 className="font-semibold text-sm text-[#20211F] truncate">
                                  {quote.decoratorName || quote.decoratorId}
                                </h3>
                                <BadgeCheck className="h-4 w-4 text-emerald-600 shrink-0" />
                              </div>
                              <p className="text-[11px] text-[#20211F]/60 flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-0.5">
                                <span className="inline-flex items-center gap-1">
                                  <MapPin className="h-3 w-3" /> {quote.decoratorCity || rfq.city}
                                </span>
                                <span className="inline-flex items-center gap-1 tabular-nums">
                                  <CalendarDays className="h-3 w-3" /> {rfq.eventDate}
                                </span>
                              </p>
                            </div>
                            <span
                              className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                quote.status === "Accepted"
                                  ? "bg-emerald-100 text-emerald-800"
                                  : "bg-[#FDF5E8] text-[#B87E1A]"
                              }`}
                            >
                              {quote.status || "Submitted"}
                            </span>
                          </div>

                          {quote.replyMessage && (
                            <div className="rounded-xl border border-[#DDD5C8] bg-[#F4EFE5]/60 p-3 text-xs text-[#20211F]">
                              <p className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-[#9E3024] mb-1">
                                <MessageSquareQuote className="h-3.5 w-3.5" /> Decorator Reply
                              </p>
                              <p className="leading-relaxed break-words">{quote.replyMessage}</p>
                            </div>
                          )}

                          <div className="flex items-baseline justify-between border-t border-[#DDD5C8]/75 pt-3">
                            <span className="text-xs font-semibold text-[#20211F]">Quoted Total</span>
                            <span className="font-sans text-xl font-bold tabular-nums text-[#9E3024]">
                              {formatINR(quote.total)}
                            </span>
                          </div>
                        </div>

                        {!isAccepted ? (
                          <button
                            type="button"
                            disabled={acceptingQuoteId === quote.id}
                            onClick={() => handleAcceptQuote(rfq, quote)}
                            className="w-full rounded-xl bg-[#9E3024] py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#80251C] disabled:opacity-60 cursor-pointer"
                          >
                            {acceptingQuoteId === quote.id
                              ? "Accepting & Booking..."
                              : "Accept Quotation & Book"}
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => openTab("bookings")}
                            className="w-full rounded-xl bg-emerald-600 py-2.5 text-xs font-semibold text-white hover:bg-emerald-700 cursor-pointer"
                          >
                            {quote.status === "Accepted"
                              ? "Accepted • View Bookings"
                              : "Request Accepted"}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ) : tab === "profile" ? (
            <form
              onSubmit={handleSaveProfile}
              className="rounded-2xl border border-[#DDD5C8] bg-white p-4 sm:p-6 shadow-2xs space-y-5 max-w-2xl"
            >
              <div className="space-y-0.5 border-b border-[#DDD5C8]/75 pb-4">
                <h3 className="font-serif text-xl font-semibold text-[#20211F]">
                  Personal Information
                </h3>
                <p className="text-xs text-[#20211F]/60">
                  Update your name, contact number, and city used for event bookings.
                </p>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-[#20211F]">Full Name</label>
                  <input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className={inputClass}
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-[#20211F]">Phone Number</label>
                  <input
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className={`${inputClass} tabular-nums`}
                  />
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <label className="block text-xs font-semibold text-[#20211F]">City</label>
                  <input
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className={inputClass}
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={saving}
                className="w-full sm:w-auto rounded-xl bg-[#9E3024] px-6 py-2.5 text-xs font-semibold text-white shadow-2xs transition-colors hover:bg-[#80251C] cursor-pointer disabled:opacity-60"
              >
                {saving ? "Saving..." : "Save Changes"}
              </button>
            </form>
          ) : (
            <div className="space-y-6 max-w-2xl">
              <form
                onSubmit={handleChangePassword}
                className="rounded-2xl border border-[#DDD5C8] bg-white p-4 sm:p-6 shadow-2xs space-y-4"
              >
                <div className="space-y-0.5 border-b border-[#DDD5C8]/75 pb-3">
                  <h3 className="font-serif text-xl font-semibold text-[#20211F]">
                    Change Password
                  </h3>
                  <p className="text-xs text-[#20211F]/60">
                    Use at least 8 characters with a letter and a number.
                  </p>
                </div>
                <input
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Current Password"
                  className={inputClass}
                  required
                />
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="New Password (min 8 chars, letter & number)"
                  className={inputClass}
                  required
                />
                <button
                  type="submit"
                  disabled={saving}
                  className="w-full sm:w-auto rounded-xl bg-[#9E3024] px-6 py-2.5 text-xs font-semibold text-white shadow-2xs transition-colors hover:bg-[#80251C] cursor-pointer disabled:opacity-60"
                >
                  Update Password
                </button>
              </form>

              <div className="rounded-2xl border border-red-200 bg-red-50/60 p-4 sm:p-6 space-y-3">
                <h3 className="font-serif text-lg font-semibold text-red-800">Danger Zone</h3>
                <p className="text-xs text-red-700 leading-relaxed">
                  Deleting your account permanently removes your profile data.
                </p>
                <button
                  type="button"
                  onClick={handleDeleteAccount}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 rounded-xl bg-red-600 px-5 py-2.5 text-xs font-semibold text-white cursor-pointer hover:bg-red-700 transition-colors"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Delete My Account
                </button>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
