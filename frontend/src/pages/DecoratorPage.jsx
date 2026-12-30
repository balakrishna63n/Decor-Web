import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  AlertCircle,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  ExternalLink,
  FileText,
  Inbox,
  LayoutDashboard,
  Lock,
  LogOut,
  MapPin,
  Menu,
  Package,
  Plus,
  ShieldCheck,
  Trash2,
  X,
} from "lucide-react";
import { api, uploadFile } from "../lib/api.js";
import BrandLogo from "../components/BrandLogo.jsx";
import { formatINR } from "../lib/format.js";
import { useEventContext } from "../context/EventContext.jsx";

const BOOKING_STAGES = [
  "Booking Confirmed",
  "Prepare Event",
  "GPS Check-in",
  "Upload Photos",
  "Customer Sign-Off",
  "Remaining 60% Payment Settlement",
  "Teardown",
];

export default function DecoratorPage() {
  const navigate = useNavigate();
  const { session, authReady, logoutUser, categoriesList } = useEventContext();
  const activeCategories = categoriesList.filter((c) => c.active !== false);

  const [tab, setTab] = useState("overview");
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [workspace, setWorkspace] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  // Package form
  const [pkgTitle, setPkgTitle] = useState("");
  const [pkgCategory, setPkgCategory] = useState("");
  const [pkgPrice, setPkgPrice] = useState("");
  const [pkgLocation, setPkgLocation] = useState("");
  const [pkgImage, setPkgImage] = useState("");

  useEffect(() => {
    if (activeCategories.length > 0 && !activeCategories.some((c) => c.slug === pkgCategory)) {
      setPkgCategory(activeCategories[0].slug);
    }
  }, [activeCategories, pkgCategory]);

  // Availability & capacity
  const [blockDate, setBlockDate] = useState("");
  const [maxEventsPerDay, setMaxEventsPerDay] = useState(2);

  // Quote modal
  const [quoteRfq, setQuoteRfq] = useState(null);
  const [quoteTotal, setQuoteTotal] = useState("");
  const [quoteMessage, setQuoteMessage] = useState("");

  const loadWorkspace = useCallback(async (silent = false) => {
    if (!authReady) return;

    if (!session || session.role !== "decorator") {
      setLoading(false);
      return;
    }
    if (!silent) setLoading(true);
    setError("");
    try {
      const data = await api.get(`/decorators/${encodeURIComponent(session.id)}/workspace`);
      setWorkspace(data);
      setMaxEventsPerDay(data.maxEventsPerDay || 2);
      setPkgLocation(data.decorator?.city || "");
    } catch (err) {
      setError(err.message || "Failed to load decorator workspace.");
    } finally {
      if (!silent) setLoading(false);
    }
  }, [authReady, session]);

  useEffect(() => {
    loadWorkspace();
  }, [loadWorkspace]);

  useEffect(() => {
    if (!notice) return undefined;
    const t = setTimeout(() => setNotice(""), 3000);
    return () => clearTimeout(t);
  }, [notice]);

  const handleCreatePackage = async (e) => {
    e.preventDefault();
    if (!session) return;
    setError("");
    setNotice("");
    try {
      await api.post(`/decorators/${encodeURIComponent(session.id)}/packages`, {
        title: pkgTitle.trim(),
        category: pkgCategory,
        price: Number(pkgPrice) || 0,
        location: pkgLocation.trim(),
        image: pkgImage || "/images/wedding-1.jpg",
      });
      setPkgTitle("");
      setPkgPrice("");
      setPkgImage("");
      setNotice("Package published successfully.");
      await loadWorkspace();
    } catch (err) {
      setError(err.message || "Failed to create package.");
    }
  };

  const handleDeletePackage = async (pkgId) => {
    try {
      await api.delete(`/packages/${encodeURIComponent(pkgId)}`);
      setNotice("Package deleted.");
      await loadWorkspace();
    } catch (err) {
      setError(err.message || "Failed to delete package.");
    }
  };

  const handleToggleDate = async (e) => {
    e.preventDefault();
    if (!session || !blockDate) return;
    try {
      await api.put(
        `/decorators/${encodeURIComponent(session.id)}/availability/${encodeURIComponent(blockDate)}`
      );
      setBlockDate("");
      setNotice("Availability updated.");
      await loadWorkspace();
    } catch (err) {
      setError(err.message || "Failed to update availability.");
    }
  };

  const handleSaveCapacity = async () => {
    if (!session) return;
    try {
      await api.put(`/decorators/${encodeURIComponent(session.id)}/capacity`, {
        maxEventsPerDay: Number(maxEventsPerDay),
      });
      setNotice("Daily capacity updated.");
      await loadWorkspace();
    } catch (err) {
      setError(err.message || "Failed to update capacity.");
    }
  };

  const handleSubmitQuote = async (e) => {
    e.preventDefault();
    if (!quoteRfq) return;
    try {
      await api.post(`/rfqs/${encodeURIComponent(quoteRfq.id)}/quotes`, {
        total: Number(quoteTotal) || 0,
        replyMessage: quoteMessage.trim(),
      });
      setQuoteRfq(null);
      setQuoteTotal("");
      setQuoteMessage("");
      setNotice("Quotation submitted to customer.");
      await loadWorkspace();
    } catch (err) {
      setError(err.message || "Failed to submit quotation.");
    }
  };

  const [updatingBookingId, setUpdatingBookingId] = useState("");

  const handleAdvanceBookingStage = async (booking, nextStage, nextStatus) => {
    setUpdatingBookingId(booking.id);
    setError("");
    setNotice("");
    try {
      if (nextStage === "GPS Check-in") {
        await api.post(`/bookings/${encodeURIComponent(booking.id)}/check-ins`, {
          note: "Team arrived at venue",
        });
      }
      if (nextStage === "Teardown") {
        await api.post(`/bookings/${encodeURIComponent(booking.id)}/teardown`, {
          note: "Teardown complete",
        });
      } else {
        await api.put(`/bookings/${encodeURIComponent(booking.id)}/status`, {
          status: nextStatus,
          workflowStage: nextStage,
        });
      }
      setWorkspace((prev) =>
        prev
          ? {
            ...prev,
            bookings: (prev.bookings || []).map((b) =>
              b.id === booking.id
                ? { ...b, workflowStage: nextStage, status: nextStatus }
                : b
            ),
          }
          : prev
      );
      setNotice(`Booking ${booking.id} updated: ${nextStage} completed.`);
      loadWorkspace(true);
    } catch (err) {
      setError(err.message || "Failed to update booking stage.");
    } finally {
      setUpdatingBookingId("");
    }
  };

  const handleUploadEventPhotoAndComplete = async (booking, file) => {
    if (!file) return;
    setUpdatingBookingId(booking.id);
    setError("");
    setNotice("");
    try {
      const url = await uploadFile(file, { folder: "before-after" });
      await api.post(`/bookings/${encodeURIComponent(booking.id)}/event-photos`, {
        url,
        label: "Setup Photo",
      });
      await api.put(`/bookings/${encodeURIComponent(booking.id)}/status`, {
        status: "Photos Uploaded",
        workflowStage: "Upload Photos",
      });
      setWorkspace((prev) =>
        prev
          ? {
            ...prev,
            bookings: (prev.bookings || []).map((b) =>
              b.id === booking.id
                ? { ...b, workflowStage: "Upload Photos", status: "Photos Uploaded" }
                : b
            ),
          }
          : prev
      );
      setNotice(`Setup photo uploaded & Upload Photos completed for ${booking.id}.`);
      loadWorkspace(true);
    } catch (err) {
      setError(err.message || "Failed to upload setup photo.");
    } finally {
      setUpdatingBookingId("");
    }
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F4EFE5] flex items-center justify-center px-4">
        <div className="max-w-md w-full rounded-2xl border border-[#DDD5C8] bg-white p-8 shadow-sm text-center text-sm text-[#20211F]/70">
          Restoring studio session...
        </div>
      </div>
    );
  }

  if (!session || session.role !== "decorator") {
    return (
      <div className="min-h-screen bg-[#F4EFE5] flex items-center justify-center px-4">
        <div className="max-w-md w-full rounded-2xl border border-[#DDD5C8] bg-white p-8 shadow-sm space-y-4 text-center">
          <Lock className="mx-auto h-10 w-10 text-[#9E3024]" />
          <h1 className="font-serif text-2xl font-semibold text-[#20211F]">
            Decorator Portal Access
          </h1>
          <p className="text-xs text-[#20211F]/65">
            Please sign in with your Decorator Studio account to manage leads, packages, and bookings.
          </p>
          <Link
            to="/login"
            className="inline-block w-full rounded-xl bg-[#9E3024] py-2.5 text-sm font-semibold text-white"
          >
            Go to Sign In
          </Link>
        </div>
      </div>
    );
  }

  const dec = workspace?.decorator;
  const packages = workspace?.packages || [];
  const rfqs = workspace?.rfqs || [];
  const quotes = workspace?.quotes || [];
  const bookings = workspace?.bookings || [];
  const blockedDates = workspace?.blockedDates || [];

  const navItems = [
    { key: "overview", label: "Overview", icon: LayoutDashboard },
    { key: "leads", label: "Lead Inbox", icon: Inbox, count: rfqs.length },
    { key: "quotes", label: "Sent Quotations", icon: FileText, count: quotes.length },
    { key: "packages", label: "Packages", icon: Package, count: packages.length },
    { key: "bookings", label: "Bookings", icon: ClipboardList, count: bookings.length },
    { key: "availability", label: "Availability", icon: CalendarDays },
  ];

  const activeNav = navItems.find((item) => item.key === tab) || navItems[0];

  const SidebarContent = () => (
    <div className="flex min-h-full h-full flex-col justify-between border-r border-[#DDD5C8] bg-white text-[#20211F]">
      <div className="p-5 space-y-6">
        <div className="flex items-center justify-between gap-2">
          <div className="space-y-1.5 min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#C99A36]">
              Decorator Studio
            </p>
            <BrandLogo variant="light" size="sm" />
          </div>
          <button
            type="button"
            onClick={() => setMobileNavOpen(false)}
            className="lg:hidden rounded-lg p-1.5 text-[#20211F]/70 hover:bg-[#F4EFE5]"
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
                onClick={() => {
                  setTab(key);
                  setMobileNavOpen(false);
                }}
                className={`flex w-full items-center justify-between rounded-[10px] px-3.5 py-2.5 text-xs font-semibold transition-colors cursor-pointer ${active
                  ? "bg-[#9E3024] text-white shadow-xs"
                  : "text-[#20211F]/75 hover:bg-[#F4EFE5] hover:text-[#20211F]"
                  }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className={`h-4 w-4 ${active ? "text-white" : "text-[#20211F]/55"}`} />
                  {label}
                </span>
                {typeof count === "number" && (
                  <span
                    className={`text-[11px] ${active ? "text-white/85" : "text-[#20211F]/50"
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
        <div className="px-2">
          <p className="text-[10px] uppercase tracking-wider text-[#20211F]/50">Studio Account</p>
          <p className="truncate text-xs font-medium text-[#20211F]">
            {dec?.studioName || session.name}
          </p>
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

  return (
    <div className="min-h-screen lg:h-screen lg:overflow-hidden bg-[#F4EFE5] text-[#20211F] flex">
      {/* Desktop Fixed Left Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 lg:h-full bg-white">
        <SidebarContent />
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/50"
            onClick={() => setMobileNavOpen(false)}
          />
          <aside className="relative z-10 w-64 max-w-[80vw] h-full">
            <SidebarContent />
          </aside>
        </div>
      )}

      {/* Main Content Area (scrolls independently on desktop) */}
      <div className="flex-1 min-w-0 flex flex-col lg:h-full lg:overflow-y-auto">
        <header className="sticky top-0 z-20 border-b border-[#DDD5C8] bg-white/95 backdrop-blur-md px-4 sm:px-8 py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden rounded-lg border border-[#DDD5C8] p-2 text-[#20211F]"
              aria-label="Open menu"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div>
              <h2 className="font-serif text-xl sm:text-2xl font-semibold text-[#20211F] leading-tight">
                {activeNav.label}
              </h2>
              <p className="text-[11px] text-[#20211F]/55">
                {dec?.studioName || session.name} · Studio Workspace
              </p>
            </div>
          </div>

          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold border ${dec?.status === "Approved"
              ? "bg-emerald-50 border-emerald-200 text-emerald-700"
              : dec?.status === "Rejected"
                ? "bg-red-50 border-red-200 text-red-700"
                : "bg-amber-50 border-amber-200 text-amber-800"
              }`}
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            KYC: {dec?.status || "Pending"}
          </span>
        </header>

        <main className="flex-1 min-w-0 p-4 sm:p-8 max-w-6xl w-full mx-auto space-y-6">
          {error && (
            <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
              <AlertCircle className="h-4 w-4 shrink-0" /> {error}
            </div>
          )}

          {loading ? (
            <div className="rounded-2xl border border-[#DDD5C8] bg-white p-12 text-center text-sm text-[#20211F]/60">
              Loading workspace...
            </div>
          ) : tab === "overview" ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-2xl border border-[#DDD5C8] bg-white p-5 shadow-2xs">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#20211F]/55">
                  Matched Leads
                </p>
                <p className="font-serif text-3xl font-bold text-[#20211F] mt-1.5">
                  {rfqs.length}
                </p>
              </div>
              <div className="rounded-2xl border border-[#DDD5C8] bg-white p-5 shadow-2xs">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#20211F]/55">
                  Active Packages
                </p>
                <p className="font-serif text-3xl font-bold text-[#9E3024] mt-1.5">
                  {packages.length}
                </p>
              </div>
              <div className="rounded-2xl border border-[#DDD5C8] bg-white p-5 shadow-2xs">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#20211F]/55">
                  Confirmed Bookings
                </p>
                <p className="font-serif text-3xl font-bold text-emerald-700 mt-1.5">
                  {bookings.length}
                </p>
              </div>
              <div className="rounded-2xl border border-[#DDD5C8] bg-white p-5 shadow-2xs">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#20211F]/55">
                  Max Events / Day
                </p>
                <p className="font-serif text-3xl font-bold text-[#20211F] mt-1.5">
                  {maxEventsPerDay}
                </p>
              </div>
            </div>
          ) : tab === "leads" ? (
            <div className="space-y-4">
              {rfqs.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[#DDD5C8] bg-white p-10 text-center text-xs text-[#20211F]/55">
                  No matching RFQs assigned yet.
                </div>
              ) : (
                rfqs.map((r) => {
                  const existingQuote = quotes.find((q) => q.rfqId === r.id);
                  const budgetText =
                    r.minBudget || r.maxBudget
                      ? `${formatINR(r.minBudget || 0)} – ${formatINR(r.maxBudget || r.minBudget || 0)}`
                      : r.budget
                        ? formatINR(r.budget)
                        : "Not specified";
                  const leadPhotos = [
                    ...(Array.isArray(r.moodboardImages) ? r.moodboardImages : []),
                    ...(Array.isArray(r.venueImages) ? r.venueImages : []),
                  ].filter(Boolean);

                  return (
                    <div
                      key={r.id}
                      className="rounded-2xl border border-[#DDD5C8] bg-white p-5 space-y-3 shadow-2xs"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                        <div className="min-w-0 flex-1 space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-[10px] font-mono text-[#20211F]/55">{r.id}</span>
                            <span className="rounded-full bg-[#FDF5E8] border border-[#E8BC60]/40 px-2.5 py-0.5 text-[10px] font-semibold text-[#B87E1A]">
                              {r.assignmentStatus || r.status || "Submitted"}
                            </span>
                            {existingQuote && (
                              <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-700">
                                Quoted: {formatINR(existingQuote.total)}
                              </span>
                            )}
                          </div>

                          <h3 className="font-semibold text-base text-[#20211F]">
                            {r.eventCategory} — {r.city}
                            {r.pincode ? ` (${r.pincode})` : ""}
                          </h3>

                          <div className="grid gap-1.5 sm:grid-cols-2 text-xs text-[#20211F]/75 pt-0.5">
                            <p>
                              <strong className="text-[#20211F]">Date &amp; Time:</strong>{" "}
                              {r.eventDate}
                              {r.eventTime ? ` • ${r.eventTime}` : ""}
                            </p>
                            <p>
                              <strong className="text-[#20211F]">Dimensions:</strong>{" "}
                              {r.dimensions || "—"}
                            </p>
                            <p className="sm:col-span-2">
                              <strong className="text-[#20211F]">Venue:</strong>{" "}
                              {[r.venueName, r.venueAddress, r.city, r.pincode]
                                .filter(Boolean)
                                .join(", ")}
                            </p>
                            <p>
                              <strong className="text-[#20211F]">Budget:</strong> {budgetText}
                            </p>
                            <p>
                              <strong className="text-[#20211F]">Customer:</strong>{" "}
                              {r.customerName}
                              {r.customerPhone ? ` • ${r.customerPhone}` : ""}
                            </p>
                          </div>

                          <p className="text-xs text-[#20211F]/85 bg-[#F8FAFC] border border-[#DDD5C8] rounded-xl p-3">
                            <strong className="text-[#20211F]">Requirements:</strong>{" "}
                            {r.requirements}
                          </p>

                          {leadPhotos.length > 0 && (
                            <div className="flex flex-wrap gap-2 pt-1">
                              {leadPhotos.map((url, idx) => (
                                <a
                                  key={`${url}-${idx}`}
                                  href={url}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="h-14 w-14 overflow-hidden border border-[#DDD5C8]"
                                >
                                  <img
                                    src={url}
                                    alt={`Reference ${idx + 1}`}
                                    className="h-full w-full object-cover"
                                  />
                                </a>
                              ))}
                            </div>
                          )}
                        </div>

                        <div className="shrink-0">
                          <button
                            type="button"
                            onClick={() => setQuoteRfq(r)}
                            className="rounded-xl bg-[#9E3024] px-5 py-2.5 text-xs font-semibold text-white cursor-pointer hover:brightness-105"
                          >
                            {existingQuote ? "Send Another Quote" : "Send Quote"}
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          ) : tab === "quotes" ? (
            <div className="space-y-4">
              {quotes.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[#DDD5C8] bg-white p-10 text-center text-xs text-[#20211F]/55">
                  No quotations sent yet. Open Lead Inbox to quote on a customer request.
                </div>
              ) : (
                quotes.map((q) => {
                  const linkedRfq = rfqs.find((r) => r.id === q.rfqId);
                  return (
                    <div
                      key={q.id}
                      className="rounded-2xl border border-[#DDD5C8] bg-white p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-2xs"
                    >
                      <div className="min-w-0 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[10px] font-mono text-[#20211F]/55">{q.id}</span>
                          <span className="text-[10px] font-mono text-[#20211F]/55">
                            • RFQ: {q.rfqId}
                          </span>
                          <span
                            className={`rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${q.status === "Accepted"
                              ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                              : "border-[#E8BC60]/40 bg-[#FDF5E8] text-[#B87E1A]"
                              }`}
                          >
                            {q.status || "Submitted"}
                          </span>
                        </div>
                        <h3 className="font-semibold text-sm text-[#20211F]">
                          {linkedRfq
                            ? `${linkedRfq.eventCategory} — ${linkedRfq.city} (${linkedRfq.eventDate})`
                            : `Quotation for ${q.rfqId}`}
                        </h3>
                        {q.replyMessage && (
                          <p className="text-xs text-[#20211F]/75 break-words">{q.replyMessage}</p>
                        )}
                      </div>
                      <div className="shrink-0 text-left sm:text-right">
                        <p className="text-[11px] text-[#20211F]/55">Quoted Total</p>
                        <p className="font-serif text-xl font-bold text-[#9E3024]">
                          {formatINR(q.total)}
                        </p>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          ) : tab === "packages" ? (
            <div className="space-y-6">
              <form
                onSubmit={handleCreatePackage}
                className="rounded-2xl border border-[#DDD5C8] bg-white p-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-5 shadow-2xs"
              >
                <input
                  value={pkgTitle}
                  onChange={(e) => setPkgTitle(e.target.value)}
                  placeholder="Package Title *"
                  className="h-10 rounded-xl border border-[#DDD5C8] bg-[#F8FAFC] px-3 text-xs outline-none focus:border-[#9E3024]"
                  required
                />
                <select
                  value={pkgCategory}
                  onChange={(e) => setPkgCategory(e.target.value)}
                  className="h-10 rounded-xl border border-[#DDD5C8] bg-[#F8FAFC] px-3 text-xs outline-none"
                  required
                >
                  {activeCategories.length === 0 ? (
                    <option value="">No categories available</option>
                  ) : (
                    activeCategories.map((c) => (
                      <option key={c.id} value={c.slug}>
                        {c.label}
                      </option>
                    ))
                  )}
                </select>
                <input
                  type="number"
                  value={pkgPrice}
                  onChange={(e) => setPkgPrice(e.target.value)}
                  placeholder="Price (INR) *"
                  className="h-10 rounded-xl border border-[#DDD5C8] bg-[#F8FAFC] px-3 text-xs outline-none focus:border-[#9E3024]"
                  required
                />
                <label className="flex items-center justify-center rounded-xl border border-dashed border-[#20211F]/25 bg-[#F8FAFC] px-3 text-[11px] font-medium cursor-pointer hover:border-[#9E3024]">
                  {pkgImage ? "Image Ready" : "Upload Cover"}
                  <input
                    type="file"
                    accept="image/*"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      try {
                        const url = await uploadFile(f, { folder: "packages" });
                        setPkgImage(url);
                      } catch (err) {
                        setError(err.message || "Image upload failed.");
                      }
                    }}
                    className="hidden"
                  />
                </label>
                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-1 rounded-xl bg-[#9E3024] px-4 py-2 text-xs font-semibold text-white cursor-pointer hover:bg-[#80251C]"
                >
                  <Plus className="h-3.5 w-3.5" /> Add Package
                </button>
              </form>

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {packages.map((p) => (
                  <div
                    key={p.id}
                    className="overflow-hidden rounded-2xl border border-[#DDD5C8] bg-white flex flex-col justify-between shadow-2xs"
                  >
                    <img
                      src={p.image || "/images/wedding-1.jpg"}
                      alt={p.title}
                      className="h-40 w-full object-cover"
                    />
                    <div className="p-4 flex items-center justify-between gap-2">
                      <div>
                        <h3 className="font-semibold text-sm text-[#20211F]">{p.title}</h3>
                        <p className="text-xs font-bold text-[#9E3024]">{formatINR(p.price)}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeletePackage(p.id)}
                        className="rounded-lg border border-red-200 p-2 text-red-600 hover:bg-red-50 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : tab === "bookings" ? (
            <div className="space-y-4">
              {bookings.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[#DDD5C8] bg-white p-10 text-center text-xs text-[#20211F]/55">
                  No confirmed bookings yet.
                </div>
              ) : (
                bookings.map((b) => {
                  const isAdvancePaid = b.advancePaid === true;
                  const currentStage = b.workflowStage || (isAdvancePaid ? "Booking Confirmed" : "Pending Payment");
                  const rawStageIdx = BOOKING_STAGES.indexOf(currentStage);
                  const isPendingPayment =
                    currentStage === "Pending Payment" ||
                    b.status === "Pending Payment" ||
                    b.paymentStatus === "Pending" ||
                    !isAdvancePaid;
                  const isUnknownStage = rawStageIdx === -1;
                  const currentIdx = isPendingPayment || isUnknownStage ? -1 : rawStageIdx;
                  const isClosed =
                    !isPendingPayment && (currentStage === "Teardown" || b.status === "Closed");
                  const isBusy = updatingBookingId === b.id;

                  return (
                    <div
                      key={b.id}
                      className="rounded-2xl border border-[#DDD5C8] bg-white p-4 sm:p-5 space-y-4 shadow-2xs overflow-hidden"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3.5 sm:gap-4">
                        <div className="min-w-0 flex-1 space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-[10px] font-mono text-[#20211F]/55">{b.id}</span>
                            <span
                              className={`rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${
                                isPendingPayment
                                  ? "bg-amber-50 border-amber-200 text-amber-800"
                                  : "bg-[#FDF5E8] border-[#E8BC60]/40 text-[#B87E1A]"
                              }`}
                            >
                              {isPendingPayment ? "Pending Payment" : currentStage}
                            </span>
                          </div>
                          <h3 className="font-semibold text-sm text-[#20211F]">{b.eventTitle}</h3>
                          <p className="text-xs text-[#20211F]/65 flex flex-wrap items-center gap-x-3 gap-y-1 break-words">
                            <span className="inline-flex items-center gap-1">
                              <CalendarDays className="h-3.5 w-3.5 shrink-0 text-[#9E3024]" />
                              {b.eventDate || b.date}
                              {b.eventTime ? ` (${b.eventTime})` : ""}
                            </span>
                            <span className="inline-flex items-center gap-1 min-w-0">
                              <MapPin className="h-3.5 w-3.5 shrink-0 text-[#9E3024]" />
                              <span className="break-words">{b.venue}</span>
                            </span>
                          </p>
                          <p className="text-xs font-semibold tabular-nums text-[#20211F]">
                            {formatINR(b.totalAmount)} • {isAdvancePaid ? "Advance Paid:" : "Advance Due:"}{" "}
                            <span className={isAdvancePaid ? "text-emerald-700" : "text-[#9E3024]"}>
                              {formatINR(b.advanceAmount)}
                            </span>
                          </p>
                        </div>

                        <div className="flex w-full sm:w-auto sm:shrink-0 flex-wrap items-center gap-2">
                          {isClosed ? (
                            <span className="inline-flex w-full sm:w-auto items-center justify-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-700">
                              <CheckCircle2 className="h-3.5 w-3.5" /> Completed
                            </span>
                          ) : isPendingPayment || isUnknownStage ? (
                            <button
                              type="button"
                              disabled
                              className="w-full sm:w-auto rounded-xl border border-[#DDD5C8] bg-[#F4EFE5] px-4 py-2.5 sm:py-2 text-center text-xs font-semibold text-[#20211F]/60 cursor-not-allowed"
                            >
                              Awaiting Payment
                            </button>
                          ) : currentStage === "Booking Confirmed" ? (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() =>
                                handleAdvanceBookingStage(b, "Prepare Event", "Preparing")
                              }
                              className="w-full sm:w-auto rounded-xl bg-[#9E3024] px-4 py-2.5 sm:py-2 text-center text-xs font-semibold text-white hover:bg-[#80251C] disabled:opacity-50 cursor-pointer"
                            >
                              {isBusy ? "Updating..." : "Complete Prepare Event"}
                            </button>
                          ) : currentStage === "Prepare Event" ? (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() =>
                                handleAdvanceBookingStage(b, "GPS Check-in", "Setup In Progress")
                              }
                              className="w-full sm:w-auto rounded-xl bg-[#9E3024] px-4 py-2.5 sm:py-2 text-center text-xs font-semibold text-white hover:bg-[#80251C] disabled:opacity-50 cursor-pointer"
                            >
                              {isBusy ? "Updating..." : "Complete GPS Check-in"}
                            </button>
                          ) : currentStage === "GPS Check-in" ? (
                            <label className="inline-flex w-full sm:w-auto items-center justify-center gap-1.5 rounded-xl bg-[#9E3024] px-4 py-2.5 sm:py-2 text-center text-xs font-semibold text-white hover:bg-[#80251C] cursor-pointer">
                              <span>
                                {isBusy ? "Uploading..." : "Upload Setup Photo & Complete"}
                              </span>
                              <input
                                type="file"
                                accept="image/*"
                                disabled={isBusy}
                                onChange={(e) => {
                                  const f = e.target.files?.[0];
                                  e.target.value = "";
                                  handleUploadEventPhotoAndComplete(b, f);
                                }}
                                className="hidden"
                              />
                            </label>
                          ) : currentStage === "Upload Photos" ? (
                            <button
                              type="button"
                              disabled
                              className="w-full sm:w-auto rounded-xl border border-[#DDD5C8] bg-[#F4EFE5] px-4 py-2.5 sm:py-2 text-center text-xs font-semibold text-[#20211F]/70 cursor-not-allowed"
                            >
                              Awaiting Customer Sign-Off
                            </button>
                          ) : currentStage === "Customer Sign-Off" ? (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() =>
                                handleAdvanceBookingStage(
                                  b,
                                  "Remaining 60% Payment Settlement",
                                  "Pending Settlement"
                                )
                              }
                              className="w-full sm:w-auto rounded-xl bg-[#9E3024] px-4 py-2.5 sm:py-2 text-center text-xs font-semibold text-white hover:bg-[#80251C] disabled:opacity-50 cursor-pointer"
                            >
                              {isBusy ? "Updating..." : "Complete 60% Settlement"}
                            </button>
                          ) : currentStage === "Remaining 60% Payment Settlement" ? (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleAdvanceBookingStage(b, "Teardown", "Closed")}
                              className="w-full sm:w-auto rounded-xl border border-emerald-300 bg-emerald-600 px-4 py-2.5 sm:py-2 text-center text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
                            >
                              {isBusy ? "Completing..." : "Complete Teardown"}
                            </button>
                          ) : null}
                        </div>
                      </div>

                      {/* Clean Wrapping Step Progress Pills */}
                      <div className="flex flex-col gap-1.5 sm:flex-row sm:flex-wrap sm:items-center sm:gap-2 border-t border-[#DDD5C8] pt-3">
                        {BOOKING_STAGES.map((stage, idx) => {
                          const done = currentIdx >= 0 && (idx <= currentIdx || isClosed);
                          const active = !isPendingPayment && !isUnknownStage && idx === currentIdx + 1 && !isClosed;
                          return (
                            <span
                              key={stage}
                              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 sm:py-1 text-[11px] font-semibold leading-snug ${done
                                ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                                : active
                                  ? "border-[#9E3024] bg-[#FDF5E8] text-[#B87E1A]"
                                  : "border-[#DDD5C8] bg-[#F8FAFC] text-[#20211F]/45"
                                }`}
                            >
                              <span className="shrink-0">{done ? "✓" : `${idx + 1}.`}</span>
                              <span>{stage}</span>
                            </span>
                          );
                        })}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          ) : (
            <div className="grid gap-6 md:grid-cols-2">
              <div className="rounded-2xl border border-[#DDD5C8] bg-white p-5 space-y-4 shadow-2xs">
                <h2 className="font-serif text-xl font-semibold text-[#20211F]">
                  Daily Event Capacity
                </h2>
                <div className="flex gap-2">
                  <input
                    type="number"
                    min={1}
                    max={50}
                    value={maxEventsPerDay}
                    onChange={(e) => setMaxEventsPerDay(e.target.value)}
                    className="h-10 w-28 rounded-xl border border-[#DDD5C8] bg-[#F8FAFC] px-3 text-sm outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleSaveCapacity}
                    className="rounded-xl bg-[#9E3024] px-5 py-2 text-xs font-semibold text-white cursor-pointer"
                  >
                    Save Capacity
                  </button>
                </div>
              </div>

              <div className="rounded-2xl border border-[#DDD5C8] bg-white p-5 space-y-4 shadow-2xs">
                <h2 className="font-serif text-xl font-semibold text-[#20211F]">
                  Block / Unblock Date
                </h2>
                <form onSubmit={handleToggleDate} className="flex gap-2">
                  <input
                    type="date"
                    value={blockDate}
                    onChange={(e) => setBlockDate(e.target.value)}
                    className="h-10 flex-1 rounded-xl border border-[#DDD5C8] bg-[#F8FAFC] px-3 text-sm outline-none"
                    required
                  />
                  <button
                    type="submit"
                    className="rounded-xl bg-[#9E3024] px-5 py-2 text-xs font-semibold text-white cursor-pointer"
                  >
                    Toggle
                  </button>
                </form>
                {blockedDates.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {blockedDates.map((d) => (
                      <span
                        key={d}
                        className="rounded-full bg-red-50 border border-red-200 px-3 py-1 text-[11px] font-semibold text-red-700"
                      >
                        {d}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Quote Submission Modal */}
      {quoteRfq && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#20211F]/60 p-4 backdrop-blur-xs">
          <form
            onSubmit={handleSubmitQuote}
            className="w-full max-w-md rounded-2xl border border-[#DDD5C8] bg-white p-6 space-y-4 shadow-xl"
          >
            <h2 className="font-serif text-2xl font-semibold text-[#20211F]">
              Submit Quotation ({quoteRfq.id})
            </h2>
            <input
              type="number"
              value={quoteTotal}
              onChange={(e) => setQuoteTotal(e.target.value)}
              placeholder="Total Quoted Amount (INR) *"
              className="h-11 w-full rounded-xl border border-[#DDD5C8] bg-[#F8FAFC] px-3 text-sm outline-none"
              required
            />
            <textarea
              value={quoteMessage}
              onChange={(e) => setQuoteMessage(e.target.value)}
              placeholder="Include deliverables, timeline, and notes..."
              rows={4}
              className="w-full rounded-xl border border-[#DDD5C8] bg-[#F8FAFC] p-3 text-sm outline-none"
              required
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setQuoteRfq(null)}
                className="rounded-xl border border-[#DDD5C8] px-4 py-2 text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-[#9E3024] px-5 py-2 text-xs font-semibold text-white cursor-pointer"
              >
                Send Quotation
              </button>
            </div>
          </form>
        </div>
      )}
      {/* Floating Toast Notice (does not shift layout) */}
      {notice && (
        <div className="fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-xl border border-emerald-200 bg-white px-4 py-3 text-xs font-semibold text-emerald-800 shadow-lg">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          <span>{notice}</span>
        </div>
      )}
    </div>
  );
}
