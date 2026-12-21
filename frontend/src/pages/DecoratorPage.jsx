import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  AlertCircle,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  ExternalLink,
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
import { formatINR } from "../lib/format.js";
import { useEventContext } from "../context/EventContext.jsx";

export default function DecoratorPage() {
  const navigate = useNavigate();
  const { session, logoutUser } = useEventContext();

  const [tab, setTab] = useState("overview");
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [workspace, setWorkspace] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  // Package form
  const [pkgTitle, setPkgTitle] = useState("");
  const [pkgCategory, setPkgCategory] = useState("wedding");
  const [pkgPrice, setPkgPrice] = useState("");
  const [pkgLocation, setPkgLocation] = useState("");
  const [pkgImage, setPkgImage] = useState("");

  // Availability & capacity
  const [blockDate, setBlockDate] = useState("");
  const [maxEventsPerDay, setMaxEventsPerDay] = useState(2);

  // Quote modal
  const [quoteRfq, setQuoteRfq] = useState(null);
  const [quoteTotal, setQuoteTotal] = useState("");
  const [quoteMessage, setQuoteMessage] = useState("");

  const loadWorkspace = useCallback(async () => {
    if (!session || session.role !== "decorator") {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError("");
    try {
      const data = await api.get(`/decorators/${encodeURIComponent(session.id)}/workspace`);
      setWorkspace(data);
      setMaxEventsPerDay(data.maxEventsPerDay || 2);
      setPkgLocation(data.decorator?.city || "");
    } catch (err) {
      setError(err.message || "Failed to load decorator workspace.");
    } finally {
      setLoading(false);
    }
  }, [session]);

  useEffect(() => {
    loadWorkspace();
  }, [loadWorkspace]);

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

  const handleCheckIn = async (bookingId) => {
    try {
      await api.post(`/bookings/${encodeURIComponent(bookingId)}/check-ins`, {
        note: "Team arrived at venue",
      });
      await api.patch(`/bookings/${encodeURIComponent(bookingId)}/status`, {
        status: "Setup In Progress",
        workflowStage: "GPS Check-in",
      });
      setNotice("GPS Check-in recorded.");
      await loadWorkspace();
    } catch (err) {
      setError(err.message || "Failed to record check-in.");
    }
  };

  const handleTeardown = async (bookingId) => {
    try {
      await api.post(`/bookings/${encodeURIComponent(bookingId)}/teardown`, {
        note: "Teardown complete",
      });
      setNotice("Teardown confirmed and booking closed.");
      await loadWorkspace();
    } catch (err) {
      setError(err.message || "Failed to confirm teardown.");
    }
  };

  if (!session || session.role !== "decorator") {
    return (
      <div className="min-h-screen bg-[#F5F7FA] flex items-center justify-center px-4">
        <div className="max-w-md w-full rounded-2xl border border-[#24384A]/10 bg-white p-8 shadow-sm space-y-4 text-center">
          <Lock className="mx-auto h-10 w-10 text-[#D99A28]" />
          <h1 className="font-serif text-2xl font-semibold text-[#24384A]">
            Decorator Portal Access
          </h1>
          <p className="text-xs text-[#24384A]/65">
            Please sign in with your Decorator Studio account to manage leads, packages, and bookings.
          </p>
          <Link
            to="/login"
            className="inline-block w-full rounded-xl bg-[#24384A] py-2.5 text-sm font-semibold text-white"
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
  const bookings = workspace?.bookings || [];
  const blockedDates = workspace?.blockedDates || [];

  const navItems = [
    { key: "overview", label: "Overview", icon: LayoutDashboard },
    { key: "leads", label: "Lead Inbox", icon: Inbox, count: rfqs.length },
    { key: "packages", label: "Packages", icon: Package, count: packages.length },
    { key: "bookings", label: "Bookings", icon: ClipboardList, count: bookings.length },
    { key: "availability", label: "Availability", icon: CalendarDays },
  ];

  const activeNav = navItems.find((item) => item.key === tab) || navItems[0];

  const SidebarContent = () => (
    <div className="flex h-full flex-col justify-between bg-[#24384A] text-white">
      <div className="p-5 space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#D99A28]">
              Decorator Studio
            </p>
            <h1 className="font-serif text-xl font-semibold tracking-tight text-white">
              DecorConnect
            </h1>
          </div>
          <button
            type="button"
            onClick={() => setMobileNavOpen(false)}
            className="lg:hidden rounded-lg p-1.5 text-white/70 hover:bg-white/10"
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
                className={`flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-xs font-semibold transition-all cursor-pointer ${
                  active
                    ? "bg-white text-[#24384A] shadow-xs"
                    : "text-white/75 hover:bg-white/10 hover:text-white"
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className={`h-4 w-4 ${active ? "text-[#D99A28]" : "text-white/60"}`} />
                  {label}
                </span>
                {typeof count === "number" && (
                  <span
                    className={`text-[11px] ${
                      active ? "text-[#24384A]/65" : "text-white/45"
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

      <div className="border-t border-white/10 p-4 space-y-3">
        <div className="px-2">
          <p className="text-[10px] uppercase tracking-wider text-white/45">Studio Account</p>
          <p className="truncate text-xs font-medium text-white/90">
            {dec?.studioName || session.name}
          </p>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Link
            to="/"
            className="inline-flex items-center justify-center gap-1 rounded-lg border border-white/15 py-2 text-[11px] font-semibold text-white/85 hover:bg-white/10 transition-colors"
          >
            <ExternalLink className="h-3 w-3" />
            Storefront
          </Link>
          <button
            type="button"
            onClick={async () => {
              await logoutUser();
              navigate("/");
            }}
            className="inline-flex items-center justify-center gap-1 rounded-lg bg-[#D99A28] py-2 text-[11px] font-semibold text-white hover:brightness-105 transition-all cursor-pointer"
          >
            <LogOut className="h-3 w-3" />
            Logout
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F5F7FA] text-[#24384A] flex">
      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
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

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-20 border-b border-[#24384A]/10 bg-white/95 backdrop-blur-md px-4 sm:px-8 py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden rounded-lg border border-[#24384A]/15 p-2 text-[#24384A]"
              aria-label="Open menu"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div>
              <h2 className="font-serif text-xl sm:text-2xl font-semibold text-[#24384A] leading-tight">
                {activeNav.label}
              </h2>
              <p className="text-[11px] text-[#24384A]/55">
                {dec?.studioName || session.name} · Studio Workspace
              </p>
            </div>
          </div>

          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold border ${
              dec?.status === "Approved"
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

        <main className="flex-1 p-4 sm:p-8 max-w-6xl w-full mx-auto space-y-6">
          {error && (
            <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
              <AlertCircle className="h-4 w-4 shrink-0" /> {error}
            </div>
          )}
          {notice && (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800">
              <CheckCircle2 className="h-4 w-4 shrink-0" /> {notice}
            </div>
          )}

          {loading ? (
            <div className="rounded-2xl border border-[#24384A]/10 bg-white p-12 text-center text-sm text-[#24384A]/60">
              Loading workspace...
            </div>
          ) : tab === "overview" ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-2xl border border-[#24384A]/10 bg-white p-5 shadow-2xs">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#24384A]/55">
                  Matched Leads
                </p>
                <p className="font-serif text-3xl font-bold text-[#24384A] mt-1.5">
                  {rfqs.length}
                </p>
              </div>
              <div className="rounded-2xl border border-[#24384A]/10 bg-white p-5 shadow-2xs">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#24384A]/55">
                  Active Packages
                </p>
                <p className="font-serif text-3xl font-bold text-[#D99A28] mt-1.5">
                  {packages.length}
                </p>
              </div>
              <div className="rounded-2xl border border-[#24384A]/10 bg-white p-5 shadow-2xs">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#24384A]/55">
                  Confirmed Bookings
                </p>
                <p className="font-serif text-3xl font-bold text-emerald-700 mt-1.5">
                  {bookings.length}
                </p>
              </div>
              <div className="rounded-2xl border border-[#24384A]/10 bg-white p-5 shadow-2xs">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#24384A]/55">
                  Max Events / Day
                </p>
                <p className="font-serif text-3xl font-bold text-[#24384A] mt-1.5">
                  {maxEventsPerDay}
                </p>
              </div>
            </div>
          ) : tab === "leads" ? (
            <div className="space-y-4">
              {rfqs.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[#24384A]/15 bg-white p-10 text-center text-xs text-[#24384A]/55">
                  No matching RFQs assigned yet.
                </div>
              ) : (
                rfqs.map((r) => (
                  <div
                    key={r.id}
                    className="rounded-2xl border border-[#24384A]/10 bg-white p-5 flex flex-wrap items-center justify-between gap-4 shadow-2xs"
                  >
                    <div className="space-y-1">
                      <span className="text-[10px] font-mono text-[#24384A]/55">{r.id}</span>
                      <h3 className="font-semibold text-sm text-[#24384A]">
                        {r.eventCategory} — {r.city}
                      </h3>
                      <p className="text-xs text-[#24384A]/65">
                        {r.eventDate} • {r.dimensions} • Distance: {r.distanceKm ?? "—"} km
                      </p>
                      <p className="text-xs text-[#24384A]/80 max-w-xl">{r.requirements}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setQuoteRfq(r)}
                      className="rounded-xl bg-[#D99A28] px-5 py-2 text-xs font-semibold text-white cursor-pointer hover:brightness-105"
                    >
                      Send Quote
                    </button>
                  </div>
                ))
              )}
            </div>
          ) : tab === "packages" ? (
            <div className="space-y-6">
              <form
                onSubmit={handleCreatePackage}
                className="rounded-2xl border border-[#24384A]/10 bg-white p-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-5 shadow-2xs"
              >
                <input
                  value={pkgTitle}
                  onChange={(e) => setPkgTitle(e.target.value)}
                  placeholder="Package Title *"
                  className="h-10 rounded-xl border border-[#24384A]/15 bg-[#F8FAFC] px-3 text-xs outline-none focus:border-[#D99A28]"
                  required
                />
                <select
                  value={pkgCategory}
                  onChange={(e) => setPkgCategory(e.target.value)}
                  className="h-10 rounded-xl border border-[#24384A]/15 bg-[#F8FAFC] px-3 text-xs outline-none"
                >
                  <option value="wedding">Wedding</option>
                  <option value="birthday">Birthday</option>
                  <option value="haldi">Engagement / Haldi</option>
                  <option value="corporate">Corporate</option>
                  <option value="reception">Reception</option>
                </select>
                <input
                  type="number"
                  value={pkgPrice}
                  onChange={(e) => setPkgPrice(e.target.value)}
                  placeholder="Price (INR) *"
                  className="h-10 rounded-xl border border-[#24384A]/15 bg-[#F8FAFC] px-3 text-xs outline-none focus:border-[#D99A28]"
                  required
                />
                <label className="flex items-center justify-center rounded-xl border border-dashed border-[#24384A]/25 bg-[#F8FAFC] px-3 text-[11px] font-medium cursor-pointer hover:border-[#D99A28]">
                  {pkgImage ? "Image Ready" : "Upload Cover"}
                  <input
                    type="file"
                    accept="image/*"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      try {
                        const url = await uploadFile(f);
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
                  className="inline-flex items-center justify-center gap-1 rounded-xl bg-[#24384A] px-4 py-2 text-xs font-semibold text-white cursor-pointer hover:bg-[#1B2B3A]"
                >
                  <Plus className="h-3.5 w-3.5" /> Add Package
                </button>
              </form>

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {packages.map((p) => (
                  <div
                    key={p.id}
                    className="overflow-hidden rounded-2xl border border-[#24384A]/10 bg-white flex flex-col justify-between shadow-2xs"
                  >
                    <img
                      src={p.image || "/images/wedding-1.jpg"}
                      alt={p.title}
                      className="h-40 w-full object-cover"
                    />
                    <div className="p-4 flex items-center justify-between gap-2">
                      <div>
                        <h3 className="font-semibold text-sm text-[#24384A]">{p.title}</h3>
                        <p className="text-xs font-bold text-[#D99A28]">{formatINR(p.price)}</p>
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
                <div className="rounded-2xl border border-dashed border-[#24384A]/15 bg-white p-10 text-center text-xs text-[#24384A]/55">
                  No confirmed bookings yet.
                </div>
              ) : (
                bookings.map((b) => (
                  <div
                    key={b.id}
                    className="rounded-2xl border border-[#24384A]/10 bg-white p-5 flex flex-wrap items-center justify-between gap-4 shadow-2xs"
                  >
                    <div className="space-y-1">
                      <p className="text-[10px] font-mono text-[#24384A]/55">{b.id}</p>
                      <h3 className="font-semibold text-sm text-[#24384A]">{b.eventTitle}</h3>
                      <p className="text-xs text-[#24384A]/65 flex items-center gap-2">
                        <CalendarDays className="h-3.5 w-3.5 text-[#D99A28]" /> {b.eventDate || b.date}
                        <MapPin className="h-3.5 w-3.5 text-[#D99A28]" /> {b.venue}
                      </p>
                      <p className="text-xs font-semibold text-[#24384A]">
                        {formatINR(b.totalAmount)} • {b.workflowStage || b.status}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleCheckIn(b.id)}
                        className="rounded-xl bg-[#24384A] px-4 py-1.5 text-xs font-semibold text-white cursor-pointer"
                      >
                        GPS Check-In
                      </button>
                      <button
                        type="button"
                        onClick={() => handleTeardown(b.id)}
                        className="rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-1.5 text-xs font-semibold text-emerald-800 cursor-pointer"
                      >
                        Complete Teardown
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          ) : (
            <div className="grid gap-6 md:grid-cols-2">
              <div className="rounded-2xl border border-[#24384A]/10 bg-white p-5 space-y-4 shadow-2xs">
                <h2 className="font-serif text-xl font-semibold text-[#24384A]">
                  Daily Event Capacity
                </h2>
                <div className="flex gap-2">
                  <input
                    type="number"
                    min={1}
                    max={50}
                    value={maxEventsPerDay}
                    onChange={(e) => setMaxEventsPerDay(e.target.value)}
                    className="h-10 w-28 rounded-xl border border-[#24384A]/15 bg-[#F8FAFC] px-3 text-sm outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleSaveCapacity}
                    className="rounded-xl bg-[#24384A] px-5 py-2 text-xs font-semibold text-white cursor-pointer"
                  >
                    Save Capacity
                  </button>
                </div>
              </div>

              <div className="rounded-2xl border border-[#24384A]/10 bg-white p-5 space-y-4 shadow-2xs">
                <h2 className="font-serif text-xl font-semibold text-[#24384A]">
                  Block / Unblock Date
                </h2>
                <form onSubmit={handleToggleDate} className="flex gap-2">
                  <input
                    type="date"
                    value={blockDate}
                    onChange={(e) => setBlockDate(e.target.value)}
                    className="h-10 flex-1 rounded-xl border border-[#24384A]/15 bg-[#F8FAFC] px-3 text-sm outline-none"
                    required
                  />
                  <button
                    type="submit"
                    className="rounded-xl bg-[#D99A28] px-5 py-2 text-xs font-semibold text-white cursor-pointer"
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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#24384A]/60 p-4 backdrop-blur-xs">
          <form
            onSubmit={handleSubmitQuote}
            className="w-full max-w-md rounded-2xl border border-[#24384A]/10 bg-white p-6 space-y-4 shadow-xl"
          >
            <h2 className="font-serif text-2xl font-semibold text-[#24384A]">
              Submit Quotation ({quoteRfq.id})
            </h2>
            <input
              type="number"
              value={quoteTotal}
              onChange={(e) => setQuoteTotal(e.target.value)}
              placeholder="Total Quoted Amount (INR) *"
              className="h-11 w-full rounded-xl border border-[#24384A]/15 bg-[#F8FAFC] px-3 text-sm outline-none"
              required
            />
            <textarea
              value={quoteMessage}
              onChange={(e) => setQuoteMessage(e.target.value)}
              placeholder="Include deliverables, timeline, and notes..."
              rows={4}
              className="w-full rounded-xl border border-[#24384A]/15 bg-[#F8FAFC] p-3 text-sm outline-none"
              required
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setQuoteRfq(null)}
                className="rounded-xl border border-[#24384A]/15 px-4 py-2 text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-[#D99A28] px-5 py-2 text-xs font-semibold text-white cursor-pointer"
              >
                Send Quotation
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
