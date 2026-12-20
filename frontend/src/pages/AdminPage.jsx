import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  AlertCircle,
  CheckCircle2,
  FileText,
  Layers,
  LayoutDashboard,
  Lock,
  LogOut,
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

export default function AdminPage() {
  const navigate = useNavigate();
  const {
    session,
    logoutUser,
    categoriesList,
    addCategory,
    deleteCategory,
  } = useEventContext();

  const [tab, setTab] = useState("dashboard");
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  // KYC Modal
  const [selectedDec, setSelectedDec] = useState(null);
  const [reviewNote, setReviewNote] = useState("");

  // Category form
  const [catLabel, setCatLabel] = useState("");
  const [catSlug, setCatSlug] = useState("wedding");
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

  const handleKycStatus = async (decoratorId, status) => {
    setError("");
    setNotice("");
    try {
      await api.patch(`/admin/decorators/${encodeURIComponent(decoratorId)}/kyc-status`, {
        status,
        reviewNote: reviewNote.trim(),
      });
      setNotice(`Decorator marked as ${status}.`);
      setSelectedDec(null);
      setReviewNote("");
      await loadDashboard();
    } catch (err) {
      setError(err.message || "Failed to update KYC status.");
    }
  };

  const handleDeleteDoc = async (decoratorId, docType) => {
    try {
      await api.delete(
        `/admin/decorators/${encodeURIComponent(decoratorId)}/kyc-documents/${docType}`
      );
      setNotice(`${docType.toUpperCase()} document removed.`);
      await loadDashboard();
    } catch (err) {
      setError(err.message || "Failed to delete document.");
    }
  };

  const handleDeletePhoto = async (decoratorId, photoUrl) => {
    try {
      await api.delete(
        `/admin/decorators/${encodeURIComponent(decoratorId)}/portfolio-photos/${encodeURIComponent(photoUrl)}`
      );
      setNotice("Portfolio photo removed.");
      await loadDashboard();
    } catch (err) {
      setError(err.message || "Failed to delete photo.");
    }
  };

  const handleAddCategory = async (e) => {
    e.preventDefault();
    setError("");
    setNotice("");
    if (!catImage) {
      setError("Please upload a cover image for the category.");
      return;
    }
    try {
      await addCategory({
        label: catLabel.trim(),
        slug: catSlug,
        image: catImage,
        active: true,
      });
      setCatLabel("");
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
      setNotice("Commission & settlement configuration saved.");
      await loadDashboard();
    } catch (err) {
      setError(err.message || "Failed to save commission settings.");
    }
  };

  const handleCreateDispute = async (e) => {
    e.preventDefault();
    setError("");
    setNotice("");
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
      await api.patch(`/admin/disputes/${encodeURIComponent(disputeId)}`, {
        status,
        resolutionNote: `Marked ${status} by ${session.email}`,
      });
      setNotice(`Dispute updated to ${status}.`);
      await loadDashboard();
    } catch (err) {
      setError(err.message || "Failed to update dispute.");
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
      <div className="mx-auto max-w-md px-4 py-20 text-center">
        <div className="rounded-3xl border border-border bg-surface p-8 shadow-xs space-y-4">
          <Lock className="mx-auto h-10 w-10 text-[#D99A28]" />
          <h1 className="font-serif text-2xl font-semibold text-[#24384A]">
            Admin Authentication Required
          </h1>
          <p className="text-xs text-muted-foreground">
            Sign in with a verified Super Admin or Operations Admin account.
          </p>
          <Link
            to="/login/admin"
            className="inline-block w-full rounded-full bg-[#24384A] py-2.5 text-sm font-semibold text-white"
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

  const tabs = [
    { key: "dashboard", label: "Overview", icon: LayoutDashboard },
    { key: "kyc", label: `Decorator KYC (${decorators.length})`, icon: ShieldCheck },
    { key: "categories", label: "Categories", icon: Layers },
    { key: "bookings", label: `Bookings (${bookings.length})`, icon: FileText },
    ...(isSuperAdmin
      ? [
          { key: "users", label: `Users (${customers.length})`, icon: Users },
          { key: "commission", label: "Commission", icon: Settings },
          { key: "disputes", label: `Disputes (${disputes.length})`, icon: Scale },
          { key: "escrow", label: "Escrow & Policy", icon: ShieldAlert },
        ]
      : []),
  ];

  return (
    <div className="min-h-screen bg-[#FFF9F5]">
      <header className="border-b border-border bg-[#24384A] text-white px-4 sm:px-8 py-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#D99A28]">
            {isSuperAdmin ? "Super Admin Console" : "Operations Admin Console"}
          </p>
          <h1 className="font-serif text-2xl font-semibold">DecorConnect Governance</h1>
        </div>
        <div className="flex items-center gap-3 text-xs">
          <span className="text-white/80">{session.email}</span>
          <Link to="/" className="rounded-full border border-white/25 px-3.5 py-1.5 hover:bg-white/10">
            Storefront
          </Link>
          <button
            type="button"
            onClick={async () => {
              await logoutUser();
              navigate("/");
            }}
            className="inline-flex items-center gap-1 rounded-full bg-[#D99A28] px-3.5 py-1.5 font-semibold text-white cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" /> Logout
          </button>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        <div className="flex flex-wrap gap-2">
          {tabs.map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold cursor-pointer ${
                tab === key
                  ? "bg-[#24384A] text-white"
                  : "border border-border bg-white text-muted-foreground hover:text-[#24384A]"
              }`}
            >
              <Icon className="h-3.5 w-3.5" /> {label}
            </button>
          ))}
        </div>

        {error && (
          <div className="flex items-center gap-2 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
            <AlertCircle className="h-4 w-4 shrink-0" /> {error}
          </div>
        )}
        {notice && (
          <div className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800">
            <CheckCircle2 className="h-4 w-4 shrink-0" /> {notice}
          </div>
        )}

        {loading ? (
          <div className="rounded-2xl border border-border bg-white p-10 text-center text-sm text-muted-foreground">
            Loading governance metrics...
          </div>
        ) : tab === "dashboard" ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {[
              { label: "Total Bookings", value: sla.totalBookings ?? 0 },
              { label: "Completed", value: sla.completedBookings ?? 0 },
              { label: "Active Setups", value: sla.activeSetups ?? 0 },
              { label: "Pending KYC", value: sla.pendingKyc ?? 0 },
              { label: "SLA Compliance", value: `${sla.slaCompliancePct ?? 100}%` },
            ].map((card) => (
              <div key={card.label} className="rounded-2xl border border-border bg-white p-5">
                <p className="text-[11px] uppercase tracking-wider text-muted-foreground">
                  {card.label}
                </p>
                <p className="font-serif text-3xl font-bold text-[#24384A] mt-1">{card.value}</p>
              </div>
            ))}
          </div>
        ) : tab === "kyc" ? (
          <div className="grid gap-4 md:grid-cols-2">
            {decorators.map((dec) => (
              <div
                key={dec.id}
                className="rounded-2xl border border-border bg-white p-5 flex items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <h3 className="font-semibold text-sm text-[#24384A]">{dec.studioName}</h3>
                  <p className="text-xs text-muted-foreground">
                    {dec.ownerName} • {dec.city} • {dec.email}
                  </p>
                  <span
                    className={`inline-block rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                      dec.status === "Approved"
                        ? "bg-emerald-100 text-emerald-800"
                        : dec.status === "Rejected"
                        ? "bg-red-100 text-red-700"
                        : "bg-amber-100 text-amber-800"
                    }`}
                  >
                    {dec.status}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedDec(dec);
                    setReviewNote(dec.reviewNote || "");
                  }}
                  className="rounded-full bg-[#24384A] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
                >
                  Review KYC
                </button>
              </div>
            ))}
          </div>
        ) : tab === "categories" ? (
          <div className="space-y-6">
            <form
              onSubmit={handleAddCategory}
              className="rounded-2xl border border-border bg-white p-5 flex flex-wrap gap-3 items-center"
            >
              <input
                value={catLabel}
                onChange={(e) => setCatLabel(e.target.value)}
                placeholder="Category Label *"
                className="h-10 flex-1 min-w-48 rounded-xl border border-border bg-[#FFF9F5] px-3 text-xs outline-none"
                required
              />
              <select
                value={catSlug}
                onChange={(e) => setCatSlug(e.target.value)}
                className="h-10 rounded-xl border border-border bg-[#FFF9F5] px-3 text-xs outline-none"
              >
                <option value="wedding">wedding</option>
                <option value="birthday">birthday</option>
                <option value="haldi">haldi</option>
                <option value="corporate">corporate</option>
                <option value="reception">reception</option>
              </select>
              <label className="rounded-xl border border-dashed border-border bg-[#FFF9F5] px-3 py-2 text-xs cursor-pointer">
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
                className="rounded-full bg-[#D99A28] px-5 py-2 text-xs font-semibold text-white cursor-pointer"
              >
                Add Category
              </button>
            </form>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {categoriesList.map((c) => (
                <div
                  key={c.id}
                  className="overflow-hidden rounded-2xl border border-border bg-white flex items-center justify-between p-3 gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <img src={c.image} alt={c.label} className="h-12 w-12 rounded-xl object-cover shrink-0" />
                    <div className="min-w-0">
                      <p className="font-semibold text-xs text-[#24384A] truncate">{c.label}</p>
                      <p className="text-[11px] text-muted-foreground">{c.slug}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => deleteCategory(c.id)}
                    className="rounded-full border border-red-200 p-2 text-red-600 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        ) : tab === "bookings" ? (
          <div className="rounded-2xl border border-border bg-white overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border bg-[#FFF9F5] text-muted-foreground">
                <tr>
                  <th className="p-3">ID</th>
                  <th className="p-3">Event</th>
                  <th className="p-3">Studio</th>
                  <th className="p-3">Date</th>
                  <th className="p-3">Amount</th>
                  <th className="p-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {bookings.map((b) => (
                  <tr key={b.id}>
                    <td className="p-3 font-mono">{b.id}</td>
                    <td className="p-3 font-semibold text-[#24384A]">{b.eventTitle}</td>
                    <td className="p-3">{b.decoratorName}</td>
                    <td className="p-3">{b.eventDate || b.date}</td>
                    <td className="p-3 font-semibold">{formatINR(b.totalAmount)}</td>
                    <td className="p-3">{b.workflowStage || b.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : tab === "users" && isSuperAdmin ? (
          <div className="rounded-2xl border border-border bg-white overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border bg-[#FFF9F5] text-muted-foreground">
                <tr>
                  <th className="p-3">Name</th>
                  <th className="p-3">Email</th>
                  <th className="p-3">City</th>
                  <th className="p-3">Phone</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {customers.map((c) => (
                  <tr key={c.id}>
                    <td className="p-3 font-semibold text-[#24384A]">{c.name}</td>
                    <td className="p-3">{c.email}</td>
                    <td className="p-3">{c.city || "—"}</td>
                    <td className="p-3">{c.phone || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : tab === "commission" && isSuperAdmin ? (
          <form
            onSubmit={handleSaveCommission}
            className="rounded-2xl border border-border bg-white p-6 max-w-xl space-y-4"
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
                  className="h-10 w-full rounded-xl border border-border bg-[#FFF9F5] px-3"
                />
              </label>
              <label className="text-xs font-semibold space-y-1">
                <span>Advance Percentage (%)</span>
                <input
                  type="number"
                  value={advPct}
                  onChange={(e) => setAdvPct(e.target.value)}
                  className="h-10 w-full rounded-xl border border-border bg-[#FFF9F5] px-3"
                />
              </label>
              <label className="text-xs font-semibold space-y-1">
                <span>GST (%)</span>
                <input
                  type="number"
                  value={gstPct}
                  onChange={(e) => setGstPct(e.target.value)}
                  className="h-10 w-full rounded-xl border border-border bg-[#FFF9F5] px-3"
                />
              </label>
              <label className="text-xs font-semibold space-y-1">
                <span>Settlement Days</span>
                <input
                  type="number"
                  value={settlementDays}
                  onChange={(e) => setSettlementDays(e.target.value)}
                  className="h-10 w-full rounded-xl border border-border bg-[#FFF9F5] px-3"
                />
              </label>
            </div>
            <button
              type="submit"
              className="rounded-full bg-[#24384A] px-6 py-2.5 text-xs font-semibold text-white cursor-pointer"
            >
              Save Settings
            </button>
          </form>
        ) : tab === "disputes" && isSuperAdmin ? (
          <div className="space-y-6">
            <form
              onSubmit={handleCreateDispute}
              className="rounded-2xl border border-border bg-white p-5 grid gap-3 sm:grid-cols-4"
            >
              <input
                value={disputeBookingId}
                onChange={(e) => setDisputeBookingId(e.target.value)}
                placeholder="Booking ID *"
                className="h-10 rounded-xl border border-border bg-[#FFF9F5] px-3 text-xs"
                required
              />
              <input
                value={disputeReason}
                onChange={(e) => setDisputeReason(e.target.value)}
                placeholder="Reason *"
                className="h-10 rounded-xl border border-border bg-[#FFF9F5] px-3 text-xs sm:col-span-2"
                required
              />
              <div className="flex gap-2">
                <input
                  type="number"
                  value={disputeAmount}
                  onChange={(e) => setDisputeAmount(e.target.value)}
                  placeholder="INR"
                  className="h-10 w-24 rounded-xl border border-border bg-[#FFF9F5] px-3 text-xs"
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
                  className="rounded-2xl border border-border bg-white p-4 flex flex-wrap items-center justify-between gap-3"
                >
                  <div>
                    <p className="text-xs font-bold text-[#24384A]">
                      {d.id} • Booking {d.bookingId} ({d.status})
                    </p>
                    <p className="text-xs text-muted-foreground">{d.reason}</p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => handleResolveDispute(d.id, "Settled")}
                      className="rounded-full bg-emerald-600 px-3 py-1 text-[11px] font-semibold text-white cursor-pointer"
                    >
                      Settle
                    </button>
                    <button
                      type="button"
                      onClick={() => handleResolveDispute(d.id, "Refunded")}
                      className="rounded-full bg-[#24384A] px-3 py-1 text-[11px] font-semibold text-white cursor-pointer"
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
              className="rounded-2xl border border-border bg-white p-5 space-y-3"
            >
              <h2 className="font-serif text-lg font-semibold text-[#24384A]">Escrow Override</h2>
              <input
                value={escrowBookingId}
                onChange={(e) => setEscrowBookingId(e.target.value)}
                placeholder="Booking ID *"
                className="h-10 w-full rounded-xl border border-border bg-[#FFF9F5] px-3 text-xs"
                required
              />
              <select
                value={escrowAction}
                onChange={(e) => setEscrowAction(e.target.value)}
                className="h-10 w-full rounded-xl border border-border bg-[#FFF9F5] px-3 text-xs"
              >
                <option value="release_60">Release 60% Balance</option>
                <option value="hold_escrow">Hold Escrow</option>
              </select>
              <input
                value={escrowReason}
                onChange={(e) => setEscrowReason(e.target.value)}
                placeholder="Reason *"
                className="h-10 w-full rounded-xl border border-border bg-[#FFF9F5] px-3 text-xs"
                required
              />
              <button
                type="submit"
                className="rounded-full bg-[#24384A] px-5 py-2 text-xs font-semibold text-white cursor-pointer"
              >
                Apply Override
              </button>
              <p className="text-[11px] text-muted-foreground">
                Logged overrides: {escrowOverrides.length}
              </p>
            </form>

            <form
              onSubmit={handlePolicyException}
              className="rounded-2xl border border-border bg-white p-5 space-y-3"
            >
              <h2 className="font-serif text-lg font-semibold text-[#24384A]">Policy Exception</h2>
              <input
                value={policyTargetId}
                onChange={(e) => setPolicyTargetId(e.target.value)}
                placeholder="Target Booking / Decorator ID *"
                className="h-10 w-full rounded-xl border border-border bg-[#FFF9F5] px-3 text-xs"
                required
              />
              <input
                value={policyType}
                onChange={(e) => setPolicyType(e.target.value)}
                placeholder="Policy Type *"
                className="h-10 w-full rounded-xl border border-border bg-[#FFF9F5] px-3 text-xs"
                required
              />
              <input
                value={policyJustification}
                onChange={(e) => setPolicyJustification(e.target.value)}
                placeholder="Justification *"
                className="h-10 w-full rounded-xl border border-border bg-[#FFF9F5] px-3 text-xs"
                required
              />
              <button
                type="submit"
                className="rounded-full bg-[#D99A28] px-5 py-2 text-xs font-semibold text-white cursor-pointer"
              >
                Record Exception
              </button>
              <p className="text-[11px] text-muted-foreground">
                Active exceptions: {policyExceptions.length}
              </p>
            </form>
          </div>
        ) : null}
      </div>

      {/* KYC Review Modal */}
      {selectedDec && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#24384A]/60 p-4 backdrop-blur-xs">
          <div className="relative w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-3xl border border-border bg-white p-6 space-y-5 shadow-2xl">
            <button
              type="button"
              onClick={() => setSelectedDec(null)}
              className="absolute right-5 top-5 rounded-full border border-border p-1.5 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>

            <div>
              <h2 className="font-serif text-2xl font-semibold text-[#24384A]">
                {selectedDec.studioName}
              </h2>
              <p className="text-xs text-muted-foreground">
                {selectedDec.ownerName} • {selectedDec.email} • {selectedDec.phone}
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-3 text-xs">
              {[
                { key: "gst", label: "GST", value: selectedDec.gst, url: selectedDec.gstCertData },
                { key: "pan", label: "PAN", value: selectedDec.pan, url: selectedDec.panCardData },
                {
                  key: "aadhaar",
                  label: "Aadhaar",
                  value: selectedDec.aadhaar,
                  url: selectedDec.aadhaarCardData,
                },
              ].map((doc) => (
                <div key={doc.key} className="rounded-xl border border-border p-3 space-y-1.5">
                  <p className="font-semibold text-[#24384A]">{doc.label}</p>
                  <p className="font-mono text-[11px]">{doc.value || "—"}</p>
                  <div className="flex items-center justify-between pt-1">
                    {doc.url ? (
                      <a
                        href={doc.url}
                        target="_blank"
                        rel="noreferrer"
                        className="text-[#D99A28] font-semibold underline"
                      >
                        View
                      </a>
                    ) : (
                      <span className="text-muted-foreground">No file</span>
                    )}
                    {doc.url && (
                      <button
                        type="button"
                        onClick={() => handleDeleteDoc(selectedDec.id, doc.key)}
                        className="text-red-600 cursor-pointer"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {Array.isArray(selectedDec.previousPhotos) && selectedDec.previousPhotos.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-semibold text-[#24384A]">Portfolio Photos</p>
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                  {selectedDec.previousPhotos.map((u) => (
                    <div key={u} className="relative aspect-square rounded-xl overflow-hidden border border-border">
                      <img src={u} alt="Portfolio" className="h-full w-full object-cover" />
                      <button
                        type="button"
                        onClick={() => handleDeletePhoto(selectedDec.id, u)}
                        className="absolute right-1 top-1 rounded-full bg-black/60 p-1 text-white cursor-pointer"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <textarea
              value={reviewNote}
              onChange={(e) => setReviewNote(e.target.value)}
              placeholder="Optional review note..."
              rows={2}
              className="w-full rounded-xl border border-border bg-[#FFF9F5] p-3 text-xs outline-none"
            />

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => handleKycStatus(selectedDec.id, "Rejected")}
                className="rounded-full bg-red-600 px-5 py-2 text-xs font-semibold text-white cursor-pointer"
              >
                Reject
              </button>
              <button
                type="button"
                onClick={() => handleKycStatus(selectedDec.id, "Approved")}
                className="rounded-full bg-emerald-600 px-5 py-2 text-xs font-semibold text-white cursor-pointer"
              >
                Approve Studio
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
