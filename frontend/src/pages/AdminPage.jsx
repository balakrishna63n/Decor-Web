import { useCallback, useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  AlertCircle,
  CheckCircle2,
  ChevronRight,
  Clock,
  ExternalLink,
  FileText,
  Layers,
  LayoutDashboard,
  Lock,
  LogOut,
  Mail,
  MapPin,
  Menu,
  Phone,
  Plus,
  Scale,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { api, uploadFile } from "../lib/api.js";
import { formatINR } from "../lib/format.js";
import { useEventContext } from "../context/EventContext.jsx";
import AdminSidebar, { getAdminNavItems } from "../components/AdminSidebar.jsx";
import DecoratorRegistrationPage from "./DecoratorRegistrationPage.jsx";

export default function AdminPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const {
    session,
    logoutUser,
    categoriesList,
    addCategory,
    deleteCategory,
  } = useEventContext();

  const [tab, setTab] = useState(location.state?.tab || "dashboard");

  useEffect(() => {
    if (location.state?.tab) {
      setTab(location.state.tab);
    }
  }, [location.state?.tab]);
  const [kycFilter, setKycFilter] = useState("All");
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  // Category form
  const [catLabel, setCatLabel] = useState("");
  const [catSlug, setCatSlug] = useState("");
  const [catSlugEdited, setCatSlugEdited] = useState(false);
  const [catImage, setCatImage] = useState("");

  // Super Admin governance forms
  const [commPct, setCommPct] = useState(12);
  const [advPct, setAdvPct] = useState(40);
  const [gstPct, setGstPct] = useState(18);
  const [settlementDays, setSettlementDays] = useState(2);

  const [disputeBookingId, setDisputeBookingId] = useState("");
  const [disputeReason, setDisputeReason] = useState("");
  const [disputeAmount, setDisputeAmount] = useState("");

  const [escrowBookingId, setEscrowBookingId] = useState("");
  const [escrowAction, setEscrowAction] = useState("release_60");
  const [escrowReason, setEscrowReason] = useState("");

  const [policyTargetId, setPolicyTargetId] = useState("");
  const [policyType, setPolicyType] = useState("Cancellation Waiver");
  const [policyJustification, setPolicyJustification] = useState("");

  const isSuperAdmin = session?.role === "admin" && session?.adminRole === "super_admin";

  const loadDashboard = useCallback(async () => {
    if (!session || session.role !== "admin") {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError("");
    try {
      const res = await api.get("/admin/dashboard");
      setData(res);
      if (res.commissionConfig) {
        setCommPct(res.commissionConfig.platformCommissionPct ?? 12);
        setAdvPct(res.commissionConfig.advancePct ?? 40);
        setGstPct(res.commissionConfig.gstPct ?? 18);
        setSettlementDays(res.commissionConfig.settlementDays ?? 2);
      }
    } catch (err) {
      setError(err.message || "Failed to load admin dashboard.");
    } finally {
      setLoading(false);
    }
  }, [session]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  useEffect(() => {
    if (!notice) return undefined;
    const t = setTimeout(() => setNotice(""), 3000);
    return () => clearTimeout(t);
  }, [notice]);

  const handleAddCategory = async (e) => {
    e.preventDefault();
    setError("");
    setNotice("");
    if (!catImage) {
      setError("Please upload a cover image for the category.");
      return;
    }
    const cleanLabel = catLabel.trim();
    const derivedSlug = (catSlug.trim() || cleanLabel)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");
    if (!cleanLabel || !derivedSlug) {
      setError("Please enter a valid category name.");
      return;
    }
    try {
      await addCategory({
        label: cleanLabel,
        slug: derivedSlug,
        image: catImage,
        active: true,
      });
      setCatLabel("");
      setCatSlug("");
      setCatSlugEdited(false);
      setCatImage("");
      setNotice("Category added.");
    } catch (err) {
      setError(err.message || "Failed to add category.");
    }
  };

  const handleSaveCommission = async (e) => {
    e.preventDefault();
    setError("");
    setNotice("");
    try {
      await api.put("/admin/settings/commission", {
        platformCommissionPct: Number(commPct),
        advancePct: Number(advPct),
        gstPct: Number(gstPct),
        settlementDays: Number(settlementDays),
      });
      setNotice("Commission settings saved.");
      await loadDashboard();
    } catch (err) {
      setError(err.message || "Failed to update commission settings.");
    }
  };

  const handleCreateDispute = async (e) => {
    e.preventDefault();
    setError("");
    try {
      await api.post("/admin/disputes", {
        bookingId: disputeBookingId.trim(),
        reason: disputeReason.trim(),
        amount: Number(disputeAmount) || 0,
      });
      setDisputeBookingId("");
      setDisputeReason("");
      setDisputeAmount("");
      setNotice("Dispute logged.");
      await loadDashboard();
    } catch (err) {
      setError(err.message || "Failed to create dispute.");
    }
  };

  const handleResolveDispute = async (disputeId, status) => {
    try {
      await api.put(`/admin/disputes/${encodeURIComponent(disputeId)}`, {
        status,
        resolutionNote: `Marked ${status} by Super Admin`,
      });
      setNotice(`Dispute ${disputeId} marked ${status}.`);
      await loadDashboard();
    } catch (err) {
      setError(err.message || "Failed to resolve dispute.");
    }
  };

  const handleEscrowOverride = async (e) => {
    e.preventDefault();
    try {
      await api.post(
        `/admin/bookings/${encodeURIComponent(escrowBookingId.trim())}/escrow-overrides`,
        {
          action: escrowAction,
          reason: escrowReason.trim(),
        }
      );
      setEscrowBookingId("");
      setEscrowReason("");
      setNotice("Escrow override applied.");
      await loadDashboard();
    } catch (err) {
      setError(err.message || "Failed to apply escrow override.");
    }
  };

  const [togglingId, setTogglingId] = useState("");

  const handleToggleCustomerActive = async (customer) => {
    const nextActive = customer.active === false;
    setTogglingId(customer.id);
    setError("");
    setNotice("");
    try {
      await api.put(`/admin/customers/${encodeURIComponent(customer.id)}/status`, {
        active: nextActive,
      });
      setData((prev) =>
        prev
          ? {
              ...prev,
              customers: (prev.customers || []).map((c) =>
                c.id === customer.id ? { ...c, active: nextActive } : c
              ),
            }
          : prev
      );
      setNotice(
        `${customer.name || customer.email} is now ${nextActive ? "Active" : "Inactive"}.`
      );
    } catch (err) {
      setError(err.message || "Failed to update customer status.");
    } finally {
      setTogglingId("");
    }
  };

  const handleToggleDecoratorActive = async (decorator) => {
    const nextActive = decorator.active === false;
    setTogglingId(decorator.id);
    setError("");
    setNotice("");
    try {
      await api.put(`/admin/decorators/${encodeURIComponent(decorator.id)}/active-status`, {
        active: nextActive,
      });
      setData((prev) =>
        prev
          ? {
              ...prev,
              decorators: (prev.decorators || []).map((d) =>
                d.id === decorator.id ? { ...d, active: nextActive } : d
              ),
            }
          : prev
      );
      setNotice(
        `${decorator.studioName || decorator.email} is now ${nextActive ? "Active" : "Inactive"}.`
      );
    } catch (err) {
      setError(err.message || "Failed to update decorator status.");
    } finally {
      setTogglingId("");
    }
  };

  const handlePolicyException = async (e) => {
    e.preventDefault();
    try {
      await api.post("/admin/policy-exceptions", {
        targetId: policyTargetId.trim(),
        policyType: policyType.trim(),
        justification: policyJustification.trim(),
      });
      setPolicyTargetId("");
      setPolicyJustification("");
      setNotice("Policy exception recorded.");
      await loadDashboard();
    } catch (err) {
      setError(err.message || "Failed to create policy exception.");
    }
  };

  if (!session || session.role !== "admin") {
    return (
      <div className="min-h-screen bg-[#F5F7FA] flex items-center justify-center px-4">
        <div className="max-w-md w-full rounded-2xl border border-[#24384A]/10 bg-white p-8 shadow-sm space-y-4 text-center">
          <Lock className="mx-auto h-10 w-10 text-[#D99A28]" />
          <h1 className="font-serif text-2xl font-semibold text-[#24384A]">
            Admin Authentication Required
          </h1>
          <p className="text-xs text-[#24384A]/65">
            Sign in with a verified Super Admin or Operations Admin account.
          </p>
          <Link
            to="/login/admin"
            className="inline-block w-full rounded-xl bg-[#24384A] py-2.5 text-sm font-semibold text-white"
          >
            Go to Admin Login
          </Link>
        </div>
      </div>
    );
  }

  const sla = data?.slaMetrics || {};
  const decorators = data?.decorators || [];
  const bookings = data?.bookings || [];
  const customers = data?.customers || [];
  const disputes = data?.disputes || [];
  const escrowOverrides = data?.escrowOverrides || [];
  const policyExceptions = data?.policyExceptions || [];

  const pendingDecorators = decorators.filter((d) => d.status === "Pending");
  const sortedDecorators = [...decorators].sort((a, b) => {
    if (a.status === "Pending" && b.status !== "Pending") return -1;
    if (a.status !== "Pending" && b.status === "Pending") return 1;
    return 0;
  });
  const filteredDecorators =
    kycFilter === "All"
      ? sortedDecorators
      : sortedDecorators.filter((d) => (d.status || "Pending") === kycFilter);

  const renderDecoratorProfileCard = (dec) => {
    const displayName = dec.studioName || dec.ownerName || dec.fullName || "Decorator";
    const avatarUrl =
      dec.profileImage ||
      (Array.isArray(dec.previousPhotos) && dec.previousPhotos[0]) ||
      "";
    const initials = displayName
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0].toUpperCase())
      .join("");
    const tags = Array.isArray(dec.portfolioTags) ? dec.portfolioTags : [];

    return (
      <div
        key={dec.id}
        className="min-w-0 rounded-2xl border border-[#24384A]/10 bg-white shadow-2xs hover:border-[#24384A]/25 hover:shadow-sm transition-all flex flex-col justify-between overflow-hidden"
      >
        <div className="p-4 sm:p-5 space-y-4">
          {/* Profile Header */}
          <div className="flex items-start justify-between gap-2.5 sm:gap-3">
            <div className="flex items-center gap-3 min-w-0 flex-1">
              {avatarUrl ? (
                <img
                  src={avatarUrl}
                  alt={displayName}
                  className="h-12 w-12 rounded-full object-cover border border-[#24384A]/15 shrink-0"
                />
              ) : (
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#24384A] text-sm font-bold text-[#D99A28]">
                  {initials || "DC"}
                </div>
              )}
              <div className="min-w-0">
                <h4 className="font-semibold text-sm text-[#24384A] truncate">
                  {displayName}
                </h4>
                <p className="text-xs text-[#24384A]/60 truncate">
                  {dec.ownerName || dec.fullName || displayName}
                </p>
              </div>
            </div>

            <span
              className={`shrink-0 inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-semibold border ${
                dec.status === "Approved"
                  ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                  : dec.status === "Rejected"
                  ? "bg-red-50 text-red-700 border-red-200"
                  : "bg-amber-50 text-amber-800 border-amber-200"
              }`}
            >
              {dec.status === "Pending" && <Clock className="h-2.5 w-2.5" />}
              {dec.status || "Pending"}
            </span>
          </div>

          {/* Profile Details */}
          <div className="space-y-1.5 text-xs text-[#24384A]/75 pt-1 border-t border-[#24384A]/8">
            <p className="flex items-center gap-2 truncate">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-[#D99A28]" />
              <span className="truncate">
                {dec.baseLocation || dec.city || "Location not specified"}
                {dec.serviceRadiusKm ? ` (${dec.serviceRadiusKm} KM)` : ""}
              </span>
            </p>
            <p className="flex items-center gap-2 truncate">
              <Mail className="h-3.5 w-3.5 shrink-0 text-[#24384A]/45" />
              <span className="truncate">{dec.email}</span>
            </p>
            {(dec.mobileNumber || dec.phone) && (
              <p className="flex items-center gap-2 truncate">
                <Phone className="h-3.5 w-3.5 shrink-0 text-[#24384A]/45" />
                <span>{dec.mobileNumber || dec.phone}</span>
              </p>
            )}
          </div>

          {/* Category Tags */}
          {tags.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {tags.slice(0, 3).map((tag) => (
                <span
                  key={tag}
                  className="rounded-md bg-[#F8FAFC] border border-[#24384A]/10 px-2 py-0.5 text-[10px] font-medium text-[#24384A]/75"
                >
                  {tag}
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Card Footer */}
        <div className="border-t border-[#24384A]/8 bg-[#F8FAFC]/70 px-4 sm:px-5 py-3 flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] font-mono text-[#24384A]/50 truncate">
            {dec.createdAt || dec.id}
          </span>
          <button
            type="button"
            onClick={() => navigate(`/admin/kyc/${encodeURIComponent(dec.id)}`)}
            className="shrink-0 inline-flex items-center gap-1 rounded-xl border border-[#D99A28]/35 bg-[#D99A28]/12 backdrop-blur-md px-3.5 py-1.5 text-xs font-semibold text-[#9A6710] shadow-[inset_0_1px_0_rgba(255,255,255,0.65),0_2px_8px_-2px_rgba(217,154,40,0.18)] hover:bg-[#D99A28]/22 hover:border-[#D99A28]/60 active:scale-[0.98] transition-all cursor-pointer"
          >
            Review KYC
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    );
  };

  const navItems = getAdminNavItems(isSuperAdmin, {
    pendingKycCount: pendingDecorators.length,
    bookingsCount: bookings.length,
    decoratorsCount: decorators.length,
    customersCount: customers.length,
    disputesCount: disputes.length,
  });

  const activeNav = navItems.find((item) => item.key === tab) || navItems[0];

  return (
    <div className="min-h-screen w-full overflow-x-hidden lg:h-screen lg:overflow-hidden bg-[#F5F7FA] text-[#24384A] flex">
      <AdminSidebar
        navItems={navItems}
        activeTab={tab}
        onSelectTab={setTab}
        isSuperAdmin={isSuperAdmin}
        sessionEmail={session.email}
        logoutUser={logoutUser}
        mobileNavOpen={mobileNavOpen}
        onCloseMobileNav={() => setMobileNavOpen(false)}
      />

      {/* Main Content Area (scrolls independently on desktop) */}
      <div className="flex-1 min-w-0 w-full overflow-x-hidden flex flex-col lg:h-full lg:overflow-y-auto">
        <header className="sticky top-0 z-20 border-b border-[#24384A]/10 bg-white/95 backdrop-blur-md px-3.5 sm:px-8 py-3.5 sm:py-4 flex items-center justify-between gap-3 sm:gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden shrink-0 rounded-lg border border-[#24384A]/15 p-2 text-[#24384A]"
              aria-label="Open menu"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="min-w-0">
              <h2 className="font-serif text-xl sm:text-2xl font-semibold text-[#24384A] leading-tight truncate">
                {activeNav.label}
              </h2>
              <p className="text-[11px] text-[#24384A]/55 truncate">
                DecorConnect Governance &amp; Operations Console
              </p>
            </div>
          </div>

          <span className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-[#24384A]/12 bg-[#F8FAFC] px-3 py-1 text-[11px] font-semibold text-[#24384A]/75">
            <ShieldCheck className="h-3.5 w-3.5 text-[#D99A28]" />
            {isSuperAdmin ? "Super Admin Access" : "Operations Access"}
          </span>
        </header>

        <main className="flex-1 min-w-0 p-3.5 sm:p-8 max-w-6xl w-full mx-auto space-y-5 sm:space-y-6">
          {error && (
            <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
              <AlertCircle className="h-4 w-4 shrink-0" /> {error}
            </div>
          )}

          {loading ? (
            <div className="rounded-2xl border border-[#24384A]/10 bg-white p-12 text-center text-sm text-[#24384A]/60">
              Loading governance metrics...
            </div>
          ) : tab === "dashboard" ? (
            <div className="space-y-6">
              <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
                {[
                  { label: "Total Bookings", value: sla.totalBookings ?? 0 },
                  { label: "Completed", value: sla.completedBookings ?? 0 },
                  { label: "Active Setups", value: sla.activeSetups ?? 0 },
                  { label: "Pending KYC", value: sla.pendingKyc ?? 0, highlight: true },
                ].map((card) => (
                  <div
                    key={card.label}
                    className={`rounded-2xl border bg-white p-4 sm:p-5 shadow-2xs ${
                      card.highlight && Number(card.value) > 0
                        ? "border-[#D99A28]/50 bg-[#FDF5E8]/40"
                        : "border-[#24384A]/10"
                    }`}
                  >
                    <p className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider text-[#24384A]/55">
                      {card.label}
                    </p>
                    <p className="font-sans text-2xl sm:text-3xl font-bold tabular-nums tracking-tight text-[#24384A] mt-1.5">
                      {card.value}
                    </p>
                  </div>
                ))}
              </div>

              {/* Decorator Profiles Card Grid */}
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-[#24384A]">
                      Decorator Profiles ({decorators.length})
                    </h3>
                    <p className="text-xs text-[#24384A]/60">
                      Review submitted KYC documents and portfolio details.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setTab("kyc")}
                    className="text-xs font-semibold text-[#D99A28] hover:underline cursor-pointer"
                  >
                    Manage KYC ({decorators.length})
                  </button>
                </div>

                {sortedDecorators.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-[#24384A]/15 bg-white p-8 text-center text-xs text-[#24384A]/55">
                    No decorator profiles registered yet.
                  </div>
                ) : (
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {sortedDecorators.map((dec) => renderDecoratorProfileCard(dec))}
                  </div>
                )}
              </div>
            </div>
          ) : tab === "kyc" ? (
            <div className="space-y-5">
              {/* Filter Pills */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-4">
                {[
                  {
                    key: "All",
                    count: sortedDecorators.length,
                    dotClass: "bg-[#24384A]",
                    activeBorder: "border-[#24384A] ring-1 ring-[#24384A]/10",
                  },
                  {
                    key: "Pending",
                    count: sortedDecorators.filter((d) => (d.status || "Pending") === "Pending").length,
                    dotClass: "bg-[#D99A28]",
                    activeBorder: "border-[#D99A28] ring-1 ring-[#D99A28]/15",
                  },
                  {
                    key: "Approved",
                    count: sortedDecorators.filter((d) => d.status === "Approved").length,
                    dotClass: "bg-emerald-500",
                    activeBorder: "border-emerald-500 ring-1 ring-emerald-500/15",
                  },
                  {
                    key: "Rejected",
                    count: sortedDecorators.filter((d) => d.status === "Rejected").length,
                    dotClass: "bg-red-500",
                    activeBorder: "border-red-500 ring-1 ring-red-500/15",
                  },
                ].map(({ key: statusKey, count, dotClass, activeBorder }) => {
                  const active = kycFilter === statusKey;
                  return (
                    <button
                      key={statusKey}
                      type="button"
                      onClick={() => setKycFilter(statusKey)}
                      className={`group flex items-center justify-between rounded-xl border bg-white px-4 py-3 sm:px-5 sm:py-3.5 text-xs sm:text-sm transition-all cursor-pointer ${
                        active
                          ? `${activeBorder} font-semibold text-[#24384A] shadow-sm`
                          : "border-[#24384A]/10 font-medium text-[#24384A]/65 hover:border-[#24384A]/25 hover:text-[#24384A]"
                      }`}
                    >
                      <span className="inline-flex items-center gap-2.5">
                        <span className={`h-2 w-2 rounded-full ${dotClass}`} />
                        <span>{statusKey}</span>
                      </span>
                      <span
                        className={`text-xs font-semibold tabular-nums ${
                          active ? "text-[#24384A]" : "text-[#24384A]/45 group-hover:text-[#24384A]/70"
                        }`}
                      >
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>

              {filteredDecorators.length === 0 ? (
                <div className="rounded-2xl border border-[#24384A]/10 bg-white p-10 text-center text-xs text-[#24384A]/60">
                  No decorator applications in &ldquo;{kycFilter}&rdquo; status.
                </div>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {filteredDecorators.map((dec) => renderDecoratorProfileCard(dec))}
                </div>
              )}
            </div>
          ) : tab === "create-decorator" ? (
            <DecoratorRegistrationPage embedded onSuccess={loadDashboard} />
          ) : tab === "categories" ? (
            <div className="space-y-6">
              <form
                onSubmit={handleAddCategory}
                className="rounded-2xl border border-[#24384A]/10 bg-white p-5 flex flex-wrap gap-3 items-center shadow-2xs"
              >
                <input
                  value={catLabel}
                  onChange={(e) => {
                    const val = e.target.value;
                    setCatLabel(val);
                    if (!catSlugEdited) {
                      setCatSlug(
                        val
                          .toLowerCase()
                          .replace(/[^a-z0-9]+/g, "-")
                          .replace(/^-+|-+$/g, "")
                      );
                    }
                  }}
                  placeholder="Category Name (e.g., Wedding, Birthday) *"
                  className="h-10 w-full sm:flex-1 sm:min-w-48 rounded-xl border border-[#24384A]/15 bg-[#F8FAFC] px-3 text-xs outline-none focus:border-[#D99A28]"
                  required
                />
                <input
                  value={catSlug}
                  onChange={(e) => {
                    setCatSlugEdited(true);
                    setCatSlug(e.target.value);
                  }}
                  placeholder="Category Slug (e.g., wedding) *"
                  className="h-10 w-full sm:w-44 rounded-xl border border-[#24384A]/15 bg-[#F8FAFC] px-3 text-xs font-mono outline-none focus:border-[#D99A28]"
                  required
                />
                <label className="rounded-xl border border-dashed border-[#24384A]/25 bg-[#F8FAFC] px-3 py-2 text-xs font-medium cursor-pointer hover:border-[#D99A28]">
                  {catImage ? "Image Ready" : "Upload Cover"}
                  <input
                    type="file"
                    accept="image/*"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      try {
                        setCatImage(await uploadFile(f));
                      } catch (err) {
                        setError(err.message || "Upload failed.");
                      }
                    }}
                    className="hidden"
                  />
                </label>
                <button
                  type="submit"
                  className="rounded-xl bg-[#D99A28] px-5 py-2.5 text-xs font-semibold text-white cursor-pointer hover:brightness-105"
                >
                  Add Category
                </button>
              </form>

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {categoriesList.map((c) => (
                  <div
                    key={c.id}
                    className="overflow-hidden rounded-2xl border border-[#24384A]/10 bg-white flex items-center justify-between p-3.5 gap-3 shadow-2xs"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <img src={c.image} alt={c.label} className="h-12 w-12 rounded-xl object-cover shrink-0" />
                      <div className="min-w-0">
                        <p className="font-semibold text-xs text-[#24384A] truncate">{c.label}</p>
                        <p className="text-[11px] text-[#24384A]/55">{c.slug}</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => deleteCategory(c.id)}
                      className="rounded-lg border border-red-200 p-2 text-red-600 hover:bg-red-50 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          ) : tab === "bookings" ? (
            <>
              {/* Mobile Separate Cards View */}
              <div className="md:hidden space-y-3">
                {bookings.length === 0 ? (
                  <div className="rounded-2xl border border-[#24384A]/10 bg-white p-8 text-center text-xs text-[#24384A]/55 shadow-2xs">
                    No bookings found.
                  </div>
                ) : (
                  bookings.map((b) => (
                    <div
                      key={b.id}
                      className="rounded-2xl border border-[#24384A]/10 bg-white p-4 space-y-2.5 shadow-2xs"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <span className="inline-block font-mono text-[10px] text-[#24384A]/55">
                            {b.id}
                          </span>
                          <p className="font-semibold text-sm text-[#24384A] leading-snug">
                            {b.eventTitle}
                          </p>
                        </div>
                        <span className="shrink-0 rounded-lg border border-[#D99A28]/25 bg-[#FDF5E8] px-2.5 py-1 font-sans text-xs font-bold tabular-nums tracking-tight text-[#9A6710]">
                          {formatINR(b.totalAmount)}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#24384A]/75">
                        <span className="truncate">
                          <strong className="font-medium text-[#24384A]">Studio:</strong>{" "}
                          {b.decoratorName}
                        </span>
                        <span className="shrink-0 text-[11px] text-[#24384A]/65">
                          {b.eventDate || b.date}
                        </span>
                      </div>

                      <div>
                        <span className="inline-flex items-center rounded-full border border-[#24384A]/12 bg-[#F8FAFC] px-2.5 py-0.5 text-[11px] font-semibold text-[#24384A]">
                          {b.workflowStage || b.status}
                        </span>
                      </div>
                    </div>
                  ))
                )}
              </div>

              {/* Desktop Table View */}
              <div className="hidden md:block rounded-2xl border border-[#24384A]/10 bg-white overflow-x-auto shadow-2xs">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#24384A]/10 bg-[#F8FAFC] text-[#24384A]/65">
                    <tr>
                      <th className="p-3.5 font-semibold">ID</th>
                      <th className="p-3.5 font-semibold">Event</th>
                      <th className="p-3.5 font-semibold">Studio</th>
                      <th className="p-3.5 font-semibold">Date</th>
                      <th className="p-3.5 font-semibold">Amount</th>
                      <th className="p-3.5 font-semibold">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#24384A]/8">
                    {bookings.map((b) => (
                      <tr key={b.id} className="hover:bg-[#F8FAFC]/60">
                        <td className="p-3.5 font-mono">{b.id}</td>
                        <td className="p-3.5 font-semibold text-[#24384A]">{b.eventTitle}</td>
                        <td className="p-3.5">{b.decoratorName}</td>
                        <td className="p-3.5">{b.eventDate || b.date}</td>
                        <td className="p-3.5 font-sans font-bold tabular-nums tracking-tight text-[#24384A]">
                          {formatINR(b.totalAmount)}
                        </td>
                        <td className="p-3.5">{b.workflowStage || b.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          ) : tab === "decorators" ? (
            <>
              {/* Mobile Separate Cards View */}
              <div className="md:hidden space-y-3">
                {decorators.map((d) => {
                  const isActive = d.active !== false;
                  return (
                    <div
                      key={d.id}
                      className="rounded-2xl border border-[#24384A]/10 bg-white p-4 space-y-2.5 shadow-2xs"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-semibold text-sm text-[#24384A] truncate">
                            {d.studioName || d.ownerName || "Decorator"}
                          </p>
                          <p className="text-xs text-[#24384A]/65 truncate">{d.email}</p>
                        </div>
                        <span
                          className={`shrink-0 inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-semibold border ${
                            isActive
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                              : "bg-red-50 text-red-700 border-red-200"
                          }`}
                        >
                          {isActive ? "Active" : "Inactive"}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#24384A]/70">
                        <span>{d.city || "—"}</span>
                        <span>KYC: {d.status || "Pending"}</span>
                      </div>
                      <div className="flex items-center gap-2 pt-1">
                        <button
                          type="button"
                          disabled={togglingId === d.id || isActive}
                          onClick={() => handleToggleDecoratorActive(d)}
                          className={`flex-1 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                            isActive
                              ? "bg-emerald-600 text-white opacity-90 cursor-default"
                              : "border border-emerald-300 bg-emerald-50 text-emerald-700 hover:bg-emerald-600 hover:text-white"
                          }`}
                        >
                          Active
                        </button>
                        <button
                          type="button"
                          disabled={togglingId === d.id || !isActive}
                          onClick={() => handleToggleDecoratorActive(d)}
                          className={`flex-1 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                            !isActive
                              ? "bg-red-600 text-white opacity-90 cursor-default"
                              : "border border-red-200 bg-red-50 text-red-700 hover:bg-red-600 hover:text-white"
                          }`}
                        >
                          Inactive
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Desktop Table View */}
              <div className="hidden md:block rounded-2xl border border-[#24384A]/10 bg-white overflow-x-auto shadow-2xs">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#24384A]/10 bg-[#F8FAFC] text-[#24384A]/65">
                    <tr>
                      <th className="p-3.5 font-semibold">Studio</th>
                      <th className="p-3.5 font-semibold">Email</th>
                      <th className="p-3.5 font-semibold">City</th>
                      <th className="p-3.5 font-semibold">KYC</th>
                      <th className="p-3.5 font-semibold">Status</th>
                      <th className="p-3.5 font-semibold text-right">Access</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#24384A]/8">
                    {decorators.map((d) => {
                      const isActive = d.active !== false;
                      return (
                        <tr key={d.id} className="hover:bg-[#F8FAFC]/60">
                          <td className="p-3.5 font-semibold text-[#24384A]">
                            {d.studioName || d.ownerName || "Decorator"}
                          </td>
                          <td className="p-3.5">{d.email}</td>
                          <td className="p-3.5">{d.city || "—"}</td>
                          <td className="p-3.5">{d.status || "Pending"}</td>
                          <td className="p-3.5">
                            <span
                              className={`inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-semibold border ${
                                isActive
                                  ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                  : "bg-red-50 text-red-700 border-red-200"
                              }`}
                            >
                              {isActive ? "Active" : "Inactive"}
                            </span>
                          </td>
                          <td className="p-3.5 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={togglingId === d.id || isActive}
                                onClick={() => handleToggleDecoratorActive(d)}
                                className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                                  isActive
                                    ? "bg-emerald-600 text-white opacity-90 cursor-default"
                                    : "border border-emerald-300 bg-emerald-50 text-emerald-700 hover:bg-emerald-600 hover:text-white"
                                }`}
                              >
                                Active
                              </button>
                              <button
                                type="button"
                                disabled={togglingId === d.id || !isActive}
                                onClick={() => handleToggleDecoratorActive(d)}
                                className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                                  !isActive
                                    ? "bg-red-600 text-white opacity-90 cursor-default"
                                    : "border border-red-200 bg-red-50 text-red-700 hover:bg-red-600 hover:text-white"
                                }`}
                              >
                                Inactive
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          ) : tab === "users" && isSuperAdmin ? (
            <>
              {/* Mobile Separate Cards View */}
              <div className="md:hidden space-y-3">
                {customers.map((c) => {
                  const isActive = c.active !== false;
                  return (
                    <div
                      key={c.id}
                      className="rounded-2xl border border-[#24384A]/10 bg-white p-4 space-y-2.5 shadow-2xs"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-semibold text-sm text-[#24384A] truncate">{c.name}</p>
                          <p className="text-xs text-[#24384A]/65 truncate">{c.email}</p>
                        </div>
                        <span
                          className={`shrink-0 inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-semibold border ${
                            isActive
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                              : "bg-red-50 text-red-700 border-red-200"
                          }`}
                        >
                          {isActive ? "Active" : "Inactive"}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#24384A]/70">
                        <span>{c.city || "—"}</span>
                        <span>{c.phone || "—"}</span>
                      </div>
                      <div className="flex items-center gap-2 pt-1">
                        <button
                          type="button"
                          disabled={togglingId === c.id || isActive}
                          onClick={() => handleToggleCustomerActive(c)}
                          className={`flex-1 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                            isActive
                              ? "bg-emerald-600 text-white opacity-90 cursor-default"
                              : "border border-emerald-300 bg-emerald-50 text-emerald-700 hover:bg-emerald-600 hover:text-white"
                          }`}
                        >
                          Active
                        </button>
                        <button
                          type="button"
                          disabled={togglingId === c.id || !isActive}
                          onClick={() => handleToggleCustomerActive(c)}
                          className={`flex-1 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                            !isActive
                              ? "bg-red-600 text-white opacity-90 cursor-default"
                              : "border border-red-200 bg-red-50 text-red-700 hover:bg-red-600 hover:text-white"
                          }`}
                        >
                          Inactive
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Desktop Table View */}
              <div className="hidden md:block rounded-2xl border border-[#24384A]/10 bg-white overflow-x-auto shadow-2xs">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#24384A]/10 bg-[#F8FAFC] text-[#24384A]/65">
                    <tr>
                      <th className="p-3.5 font-semibold">Name</th>
                      <th className="p-3.5 font-semibold">Email</th>
                      <th className="p-3.5 font-semibold">City</th>
                      <th className="p-3.5 font-semibold">Phone</th>
                      <th className="p-3.5 font-semibold">Status</th>
                      <th className="p-3.5 font-semibold text-right">Access</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#24384A]/8">
                    {customers.map((c) => {
                      const isActive = c.active !== false;
                      return (
                        <tr key={c.id} className="hover:bg-[#F8FAFC]/60">
                          <td className="p-3.5 font-semibold text-[#24384A]">{c.name}</td>
                          <td className="p-3.5">{c.email}</td>
                          <td className="p-3.5">{c.city || "—"}</td>
                          <td className="p-3.5">{c.phone || "—"}</td>
                          <td className="p-3.5">
                            <span
                              className={`inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-semibold border ${
                                isActive
                                  ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                  : "bg-red-50 text-red-700 border-red-200"
                              }`}
                            >
                              {isActive ? "Active" : "Inactive"}
                            </span>
                          </td>
                          <td className="p-3.5 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={togglingId === c.id || isActive}
                                onClick={() => handleToggleCustomerActive(c)}
                                className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                                  isActive
                                    ? "bg-emerald-600 text-white opacity-90 cursor-default"
                                    : "border border-emerald-300 bg-emerald-50 text-emerald-700 hover:bg-emerald-600 hover:text-white"
                                }`}
                              >
                                Active
                              </button>
                              <button
                                type="button"
                                disabled={togglingId === c.id || !isActive}
                                onClick={() => handleToggleCustomerActive(c)}
                                className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                                  !isActive
                                    ? "bg-red-600 text-white opacity-90 cursor-default"
                                    : "border border-red-200 bg-red-50 text-red-700 hover:bg-red-600 hover:text-white"
                                }`}
                              >
                                Inactive
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          ) : tab === "commission" && isSuperAdmin ? (
            <form
              onSubmit={handleSaveCommission}
              className="rounded-2xl border border-[#24384A]/10 bg-white p-6 max-w-xl space-y-4 shadow-2xs"
            >
              <h2 className="font-serif text-xl font-semibold text-[#24384A]">
                Platform Commission &amp; Settlement Config
              </h2>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="text-xs font-semibold space-y-1">
                  <span>Platform Commission (%)</span>
                  <input
                    type="number"
                    value={commPct}
                    onChange={(e) => setCommPct(e.target.value)}
                    className="h-10 w-full rounded-xl border border-[#24384A]/15 bg-[#F8FAFC] px-3"
                  />
                </label>
                <label className="text-xs font-semibold space-y-1">
                  <span>Advance Percentage (%)</span>
                  <input
                    type="number"
                    value={advPct}
                    onChange={(e) => setAdvPct(e.target.value)}
                    className="h-10 w-full rounded-xl border border-[#24384A]/15 bg-[#F8FAFC] px-3"
                  />
                </label>
                <label className="text-xs font-semibold space-y-1">
                  <span>GST (%)</span>
                  <input
                    type="number"
                    value={gstPct}
                    onChange={(e) => setGstPct(e.target.value)}
                    className="h-10 w-full rounded-xl border border-[#24384A]/15 bg-[#F8FAFC] px-3"
                  />
                </label>
                <label className="text-xs font-semibold space-y-1">
                  <span>Settlement Days</span>
                  <input
                    type="number"
                    value={settlementDays}
                    onChange={(e) => setSettlementDays(e.target.value)}
                    className="h-10 w-full rounded-xl border border-[#24384A]/15 bg-[#F8FAFC] px-3"
                  />
                </label>
              </div>
              <button
                type="submit"
                className="rounded-xl bg-[#24384A] px-6 py-2.5 text-xs font-semibold text-white cursor-pointer hover:bg-[#1B2B3A]"
              >
                Save Settings
              </button>
            </form>
          ) : tab === "disputes" && isSuperAdmin ? (
            <div className="space-y-6">
              <form
                onSubmit={handleCreateDispute}
                className="rounded-2xl border border-[#24384A]/10 bg-white p-5 grid gap-3 sm:grid-cols-4 shadow-2xs"
              >
                <input
                  value={disputeBookingId}
                  onChange={(e) => setDisputeBookingId(e.target.value)}
                  placeholder="Booking ID *"
                  className="h-10 rounded-xl border border-[#24384A]/15 bg-[#F8FAFC] px-3 text-xs"
                  required
                />
                <input
                  value={disputeReason}
                  onChange={(e) => setDisputeReason(e.target.value)}
                  placeholder="Reason *"
                  className="h-10 rounded-xl border border-[#24384A]/15 bg-[#F8FAFC] px-3 text-xs sm:col-span-2"
                  required
                />
                <div className="flex gap-2">
                  <input
                    type="number"
                    value={disputeAmount}
                    onChange={(e) => setDisputeAmount(e.target.value)}
                    placeholder="INR"
                    className="h-10 w-24 rounded-xl border border-[#24384A]/15 bg-[#F8FAFC] px-3 text-xs"
                  />
                  <button
                    type="submit"
                    className="flex-1 rounded-xl bg-[#D99A28] px-3 text-xs font-semibold text-white cursor-pointer"
                  >
                    Log Dispute
                  </button>
                </div>
              </form>

              <div className="space-y-3">
                {disputes.map((d) => (
                  <div
                    key={d.id}
                    className="rounded-2xl border border-[#24384A]/10 bg-white p-4 flex flex-wrap items-center justify-between gap-3 shadow-2xs"
                  >
                    <div>
                      <p className="text-xs font-bold text-[#24384A]">
                        {d.id} · Booking {d.bookingId} ({d.status})
                      </p>
                      <p className="text-xs text-[#24384A]/65">{d.reason}</p>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => handleResolveDispute(d.id, "Settled")}
                        className="rounded-lg bg-emerald-600 px-3 py-1.5 text-[11px] font-semibold text-white cursor-pointer"
                      >
                        Settle
                      </button>
                      <button
                        type="button"
                        onClick={() => handleResolveDispute(d.id, "Refunded")}
                        className="rounded-lg bg-[#24384A] px-3 py-1.5 text-[11px] font-semibold text-white cursor-pointer"
                      >
                        Refund
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : isSuperAdmin ? (
            <div className="grid gap-6 md:grid-cols-2">
              <form
                onSubmit={handleEscrowOverride}
                className="rounded-2xl border border-[#24384A]/10 bg-white p-5 space-y-3 shadow-2xs"
              >
                <h2 className="font-serif text-lg font-semibold text-[#24384A]">Escrow Override</h2>
                <input
                  value={escrowBookingId}
                  onChange={(e) => setEscrowBookingId(e.target.value)}
                  placeholder="Booking ID *"
                  className="h-10 w-full rounded-xl border border-[#24384A]/15 bg-[#F8FAFC] px-3 text-xs"
                  required
                />
                <select
                  value={escrowAction}
                  onChange={(e) => setEscrowAction(e.target.value)}
                  className="h-10 w-full rounded-xl border border-[#24384A]/15 bg-[#F8FAFC] px-3 text-xs"
                >
                  <option value="release_60">Release 60% Balance</option>
                  <option value="hold_escrow">Hold Escrow</option>
                </select>
                <input
                  value={escrowReason}
                  onChange={(e) => setEscrowReason(e.target.value)}
                  placeholder="Reason *"
                  className="h-10 w-full rounded-xl border border-[#24384A]/15 bg-[#F8FAFC] px-3 text-xs"
                  required
                />
                <button
                  type="submit"
                  className="rounded-xl bg-[#24384A] px-5 py-2 text-xs font-semibold text-white cursor-pointer"
                >
                  Apply Override
                </button>
                <p className="text-[11px] text-[#24384A]/55">
                  Logged overrides: {escrowOverrides.length}
                </p>
              </form>

              <form
                onSubmit={handlePolicyException}
                className="rounded-2xl border border-[#24384A]/10 bg-white p-5 space-y-3 shadow-2xs"
              >
                <h2 className="font-serif text-lg font-semibold text-[#24384A]">Policy Exception</h2>
                <input
                  value={policyTargetId}
                  onChange={(e) => setPolicyTargetId(e.target.value)}
                  placeholder="Target Booking / Decorator ID *"
                  className="h-10 w-full rounded-xl border border-[#24384A]/15 bg-[#F8FAFC] px-3 text-xs"
                  required
                />
                <input
                  value={policyType}
                  onChange={(e) => setPolicyType(e.target.value)}
                  placeholder="Policy Type *"
                  className="h-10 w-full rounded-xl border border-[#24384A]/15 bg-[#F8FAFC] px-3 text-xs"
                  required
                />
                <input
                  value={policyJustification}
                  onChange={(e) => setPolicyJustification(e.target.value)}
                  placeholder="Justification *"
                  className="h-10 w-full rounded-xl border border-[#24384A]/15 bg-[#F8FAFC] px-3 text-xs"
                  required
                />
                <button
                  type="submit"
                  className="rounded-xl bg-[#D99A28] px-5 py-2 text-xs font-semibold text-white cursor-pointer"
                >
                  Record Exception
                </button>
                <p className="text-[11px] text-[#24384A]/55">
                  Active exceptions: {policyExceptions.length}
                </p>
              </form>
            </div>
          ) : null}
        </main>
      </div>

      {/* Floating Toast Notice */}
      {notice && (
        <div className="fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-xl border border-emerald-200 bg-white px-4 py-3 text-xs font-semibold text-emerald-800 shadow-lg">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          <span>{notice}</span>
        </div>
      )}
    </div>
  );
}
