import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Eye,
  FileText,
  Loader2,
  Lock,
  Menu,
  ShieldCheck,
  Trash2,
  X,
  XCircle,
} from "lucide-react";
import { api, resolveMediaUrl } from "../lib/api.js";
import { useEventContext } from "../context/EventContext.jsx";
import AdminSidebar, { getAdminNavItems } from "../components/AdminSidebar.jsx";

export default function AdminKycReviewPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { session, authReady, logoutUser } = useEventContext();

  const [decorator, setDecorator] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [reviewNote, setReviewNote] = useState("");
  const [savingAction, setSavingAction] = useState("");
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [navCounts, setNavCounts] = useState({});

  // Full-screen Lightbox Viewer for KYC docs & portfolio images
  const [previewItem, setPreviewItem] = useState(null); // { title, url, isPdf }

  const loadDecorator = useCallback(async () => {
    if (!authReady) return;
    if (!session || session.role !== "admin") {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError("");
    try {
      const res = await api.get("/admin/dashboard");
      const allDecorators = res.decorators || [];
      setNavCounts({
        pendingKycCount: allDecorators.filter((d) => (d.status || "Pending") === "Pending").length,
        bookingsCount: (res.bookings || []).length,
        decoratorsCount: allDecorators.length,
        customersCount: (res.customers || []).length,
        disputesCount: (res.disputes || []).length,
      });
      const found = allDecorators.find((d) => d.id === id);
      if (!found) {
        setError("Decorator application not found.");
        setDecorator(null);
      } else {
        setDecorator(found);
        setReviewNote(found.reviewNote || "");
      }
    } catch (err) {
      setError(err?.message || "Failed to load decorator KYC details.");
    } finally {
      setLoading(false);
    }
  }, [authReady, id, session]);

  useEffect(() => {
    loadDecorator();
  }, [loadDecorator]);

  useEffect(() => {
    if (!notice) return undefined;
    const t = setTimeout(() => setNotice(""), 3000);
    return () => clearTimeout(t);
  }, [notice]);

  const handleKycStatus = async (status) => {
    if (!decorator) return;
    setError("");
    setNotice("");
    setSavingAction(status);
    try {
      await api.put(`/admin/decorators/${encodeURIComponent(decorator.id)}/kyc-status`, {
        status,
        reviewNote: reviewNote.trim(),
      });
      setNotice(`Decorator marked as ${status}.`);
      await loadDecorator();
    } catch (err) {
      setError(err?.message || "Failed to update KYC status.");
    } finally {
      setSavingAction("");
    }
  };

  const handleDeleteDoc = async (docType) => {
    if (!decorator) return;
    setError("");
    try {
      await api.delete(
        `/admin/decorators/${encodeURIComponent(decorator.id)}/kyc-documents/${docType}`
      );
      setNotice(`${docType.toUpperCase()} document removed.`);
      await loadDecorator();
    } catch (err) {
      setError(err?.message || "Failed to remove document.");
    }
  };

  const handleDeletePhoto = async (photoUrl) => {
    if (!decorator) return;
    setError("");
    try {
      await api.delete(
        `/admin/decorators/${encodeURIComponent(decorator.id)}/portfolio-photos/${encodeURIComponent(photoUrl)}`
      );
      setNotice("Portfolio photo removed.");
      await loadDecorator();
    } catch (err) {
      setError(err?.message || "Failed to remove photo.");
    }
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F4EFE5] flex items-center justify-center px-4">
        <div className="max-w-md w-full rounded-2xl border border-[#DDD5C8] bg-white p-8 shadow-sm text-center text-sm text-[#20211F]/70">
          Restoring admin session...
        </div>
      </div>
    );
  }

  if (!session || session.role !== "admin") {
    return (
      <div className="min-h-screen bg-[#F4EFE5] flex items-center justify-center px-4">
        <div className="max-w-md w-full rounded-2xl border border-[#DDD5C8] bg-white p-8 text-center shadow-sm space-y-4">
          <Lock className="mx-auto h-10 w-10 text-[#9E3024]" />
          <h1 className="font-serif text-2xl font-semibold text-[#20211F]">
            Admin Authentication Required
          </h1>
          <p className="text-xs text-[#20211F]/65">
            Sign in with an Admin account to review decorator KYC applications.
          </p>
          <Link
            to="/login/admin"
            className="inline-block w-full rounded-xl bg-[#9E3024] py-2.5 text-sm font-semibold text-white hover:bg-[#80251C] transition-colors"
          >
            Go to Admin Login
          </Link>
        </div>
      </div>
    );
  }

  const portfolioPhotos =
    Array.isArray(decorator?.previousPhotos) && decorator.previousPhotos.length > 0
      ? decorator.previousPhotos
      : decorator?.categoryPhotos && typeof decorator.categoryPhotos === "object"
      ? Array.from(new Set(Object.values(decorator.categoryPhotos).flat().filter(Boolean)))
      : [];

  const portfolioTags =
    Array.isArray(decorator?.portfolioTags) && decorator.portfolioTags.length > 0
      ? decorator.portfolioTags
      : decorator?.categoryPhotos && typeof decorator.categoryPhotos === "object"
      ? Object.keys(decorator.categoryPhotos)
      : [];

  const formRows = [];
  if (decorator) {
    const pushText = (label, value, mono = false) => {
      if (value === undefined || value === null || String(value).trim() === "") return;
      formRows.push({ type: "text", label, value: String(value).trim(), mono });
    };
    const pushDoc = (label, docKey, url, title, fileName = "") => {
      const resolved = resolveMediaUrl(url);
      if (!resolved) return;
      formRows.push({ type: "doc", label, docKey, url: resolved, title, fileName });
    };

    pushText("Name / Studio", decorator.fullName || decorator.ownerName || decorator.studioName);
    pushText("Email", decorator.email);
    pushText("Mobile", decorator.mobileNumber || decorator.phone, true);
    pushText("Business Details", decorator.businessDetails);

    pushText("PAN Number", decorator.pan, true);
    pushDoc("PAN Card", "pan", decorator.panCardData, "PAN Card", decorator.panCardFile);

    pushText("Aadhaar Number", decorator.aadhaar, true);
    pushDoc("Aadhaar Card", "aadhaar", decorator.aadhaarCardData, "Aadhaar Card", decorator.aadhaarCardFile);

    pushText("GST Number", decorator.gst, true);
    pushDoc("GST Certificate", "gst", decorator.gstCertData, "GST Certificate", decorator.gstCertFile);

    pushText("Account Holder", decorator.bankAccountName);
    pushText("Bank Name", decorator.bankName);
    pushText("Account Number", decorator.bankAccountNumber, true);
    pushText("IFSC Code", decorator.ifsc, true);
    pushText("Bank Status", decorator.bankVerificationStatus);

    pushText("Location", decorator.baseLocation || decorator.city);
    if (decorator.serviceRadiusKm) {
      pushText("Service Radius", `${decorator.serviceRadiusKm} KM`);
    }
    if (portfolioTags.length > 0) {
      pushText("Categories", portfolioTags.join(", "));
    }
    if (portfolioPhotos.length > 0) {
      formRows.push({
        type: "portfolio",
        label: "Portfolio Photos",
        photos: portfolioPhotos.map((u) => ({ raw: u, resolved: resolveMediaUrl(u) })),
      });
    }
  }

  const isSuperAdmin = session?.role === "admin" && session?.adminRole === "super_admin";
  const navItems = getAdminNavItems(isSuperAdmin, navCounts);

  return (
    <div className="min-h-screen w-full overflow-x-hidden lg:h-screen lg:overflow-hidden bg-[#F4EFE5] text-[#20211F] flex">
      <AdminSidebar
        navItems={navItems}
        activeTab="kyc"
        onSelectTab={(key) => navigate("/admin", { state: { tab: key } })}
        isSuperAdmin={isSuperAdmin}
        sessionEmail={session?.email || ""}
        logoutUser={logoutUser}
        mobileNavOpen={mobileNavOpen}
        onCloseMobileNav={() => setMobileNavOpen(false)}
      />

      <div className="flex-1 min-w-0 w-full overflow-x-hidden flex flex-col lg:h-full lg:overflow-y-auto">
        {/* Sticky Top Bar */}
        <header className="sticky top-0 z-30 border-b border-[#DDD5C8] bg-white/95 backdrop-blur-md px-3.5 sm:px-8 py-3 sm:py-4 flex items-center justify-between gap-2.5 sm:gap-4">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden shrink-0 rounded-xl border border-[#DDD5C8] bg-white p-2 text-[#20211F] cursor-pointer hover:bg-[#F4EFE5]"
              aria-label="Open menu"
            >
              <Menu className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => navigate("/admin", { state: { tab: "kyc" } })}
              aria-label="Back to Decorator KYC"
              className="shrink-0 inline-flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-xl border border-[#DDD5C8] bg-[#F8FAFC] text-[#20211F] hover:bg-[#20211F] hover:text-white transition-colors cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>

            <div className="min-w-0">
              <h1 className="font-serif text-lg sm:text-2xl font-semibold text-[#20211F] leading-tight truncate">
                {decorator?.studioName || decorator?.ownerName || "KYC Application"}
              </h1>
              <p className="text-[11px] text-[#20211F]/55 truncate">KYC Review</p>
            </div>
          </div>

          {decorator && (
            <span
              className={`shrink-0 inline-flex items-center gap-1 rounded-full px-2.5 sm:px-3 py-1 text-[10.5px] sm:text-xs font-semibold border whitespace-nowrap ${
                decorator.status === "Approved"
                  ? "bg-emerald-50 border-emerald-200 text-emerald-700"
                  : decorator.status === "Rejected"
                  ? "bg-red-50 border-red-200 text-red-700"
                  : "bg-amber-50 border-amber-200 text-amber-800"
              }`}
            >
              {decorator.status === "Approved" ? (
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
              ) : decorator.status === "Rejected" ? (
                <XCircle className="h-3.5 w-3.5 shrink-0" />
              ) : (
                <Clock className="h-3.5 w-3.5 shrink-0" />
              )}
              <span>{decorator.status || "Pending"}</span>
            </span>
          )}
        </header>

        <main className="mx-auto w-full max-w-7xl px-3.5 py-4 sm:px-8 sm:py-6 space-y-5 sm:space-y-6">
          {error && (
            <div className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}
          {notice && (
            <div className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800">
              <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{notice}</span>
            </div>
          )}

          {loading ? (
            <div className="rounded-2xl border border-[#DDD5C8] bg-white p-12 text-center text-sm text-[#20211F]/60 flex flex-col items-center gap-3">
              <Loader2 className="h-6 w-6 animate-spin text-[#9E3024]" />
              Loading application...
            </div>
          ) : !decorator ? (
            <div className="rounded-2xl border border-[#DDD5C8] bg-white p-10 text-center space-y-4">
              <p className="text-sm font-medium text-[#20211F]/70">
                Application not found.
              </p>
              <button
                type="button"
                onClick={() => navigate("/admin", { state: { tab: "kyc" } })}
                className="rounded-xl bg-[#9E3024] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#80251C] cursor-pointer"
              >
                Back to KYC List
              </button>
            </div>
          ) : (
            <div className="grid gap-5 sm:gap-6 lg:grid-cols-3 items-start">
              {/* Left 2 Columns: Clean Application Details Card */}
              <div className="lg:col-span-2 min-w-0 bg-white border border-[#DDD5C8] rounded-2xl shadow-2xs overflow-hidden">
                <div className="border-b border-[#DDD5C8] bg-[#F4EFE5]/55 px-4 py-4 sm:px-6 sm:py-5 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#C99A36]">
                        KYC Details
                      </p>
                      <h2 className="font-serif text-xl sm:text-2xl font-semibold text-[#20211F] leading-tight">
                        {decorator.studioName || decorator.ownerName || "Decorator Studio"}
                      </h2>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#20211F]/70">
                    <span className="inline-flex items-center gap-1 rounded-full border border-[#DDD5C8] bg-white px-2.5 py-0.5 font-mono break-all">
                      {decorator.id}
                    </span>
                    {decorator.createdAt && (
                      <span className="inline-flex items-center rounded-full border border-[#DDD5C8] bg-white px-2.5 py-0.5 font-medium tabular-nums">
                        {decorator.createdAt}
                      </span>
                    )}
                  </div>
                </div>

                {/* Clean Responsive Detail Rows */}
                <div className="divide-y divide-[#DDD5C8]/75">
                  {formRows.map((row) => (
                    <div
                      key={row.label}
                      className="grid grid-cols-1 sm:grid-cols-[190px_1fr] gap-1 sm:gap-4 px-4 py-3 sm:px-6 sm:py-3.5 items-start text-xs"
                    >
                      <div className="text-[11px] sm:text-xs font-semibold text-[#20211F]/60">
                        {row.label}
                      </div>

                      <div className="min-w-0 text-[#20211F]">
                        {row.type === "text" && (
                          <span
                            className={`block text-[13px] sm:text-xs leading-relaxed break-words ${
                              row.mono
                                ? "font-mono font-semibold tabular-nums break-all"
                                : "font-medium"
                            }`}
                          >
                            {row.value}
                          </span>
                        )}

                        {row.type === "doc" && (
                          <div className="flex flex-wrap items-center gap-2 pt-0.5 sm:pt-0">
                            <button
                              type="button"
                              onClick={async () => {
                                const isPdf =
                                  row.url.toLowerCase().includes(".pdf") ||
                                  String(row.fileName || "").toLowerCase().includes(".pdf") ||
                                  row.url.startsWith("data:application/pdf");
                                setPreviewItem({ title: row.title, url: row.url, isPdf });
                                if (!isPdf && row.url.startsWith("/")) {
                                  try {
                                    const headRes = await fetch(row.url, { method: "HEAD" });
                                    const ct = headRes.headers.get("content-type") || "";
                                    if (ct.toLowerCase().includes("pdf")) {
                                      setPreviewItem((prev) =>
                                        prev && prev.url === row.url
                                          ? { ...prev, isPdf: true }
                                          : prev
                                      );
                                    }
                                  } catch {
                                    // Ignore probe errors
                                  }
                                }
                              }}
                              className="inline-flex items-center gap-1.5 rounded-xl border border-[#DDD5C8] bg-[#F4EFE5]/60 px-3.5 py-2 sm:py-1.5 text-xs font-semibold text-[#20211F] hover:bg-[#20211F] hover:text-white transition-colors cursor-pointer"
                            >
                              <Eye className="h-3.5 w-3.5 text-[#9E3024]" />
                              View
                            </button>

                            <button
                              type="button"
                              onClick={() => handleDeleteDoc(row.docKey)}
                              className="inline-flex items-center gap-1 rounded-xl border border-red-200 px-3 py-2 sm:py-1.5 text-[11px] font-semibold text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                            >
                              <Trash2 className="h-3 w-3" />
                              Remove
                            </button>
                          </div>
                        )}

                        {row.type === "portfolio" && (
                          <div className="flex flex-wrap gap-2 pt-0.5 sm:pt-0">
                            {row.photos.map(({ raw, resolved }, idx) => (
                              <div
                                key={`${raw}-${idx}`}
                                className="inline-flex items-center rounded-xl border border-[#DDD5C8] bg-[#F4EFE5]/50 overflow-hidden"
                              >
                                <button
                                  type="button"
                                  onClick={() =>
                                    setPreviewItem({
                                      title: `Portfolio Photo ${idx + 1}`,
                                      url: resolved,
                                      isPdf: false,
                                    })
                                  }
                                  className="inline-flex items-center gap-1.5 px-3 py-2 sm:py-1.5 text-xs font-semibold text-[#20211F] hover:bg-[#20211F] hover:text-white transition-colors cursor-pointer"
                                >
                                  <Eye className="h-3.5 w-3.5 text-[#9E3024]" />
                                  Photo {idx + 1}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeletePhoto(raw)}
                                  aria-label={`Remove portfolio photo ${idx + 1}`}
                                  className="border-l border-[#DDD5C8] px-2.5 py-2 sm:py-1.5 text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                                >
                                  <Trash2 className="h-3 w-3" />
                                </button>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Right Column: Sticky Admin Decision Panel */}
              <aside className="lg:col-span-1 min-w-0">
                <div className="lg:sticky lg:top-24 rounded-2xl border border-[#DDD5C8] bg-white p-4 sm:p-6 shadow-2xs space-y-4">
                  <div className="flex items-center gap-2.5 border-b border-[#DDD5C8]/80 pb-3">
                    <ShieldCheck className="h-5 w-5 shrink-0 text-[#9E3024]" />
                    <div>
                      <h2 className="text-sm font-bold text-[#20211F]">KYC Decision</h2>
                      <p className="text-[11px] text-[#20211F]/55">
                        Approve or reject this studio
                      </p>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="kyc-review-note"
                      className="block text-xs font-semibold text-[#20211F]"
                    >
                      Note (Optional)
                    </label>
                    <textarea
                      id="kyc-review-note"
                      rows={3}
                      value={reviewNote}
                      onChange={(e) => setReviewNote(e.target.value)}
                      placeholder="Add remarks or rejection reason..."
                      className="w-full rounded-xl border border-[#DDD5C8] bg-[#F4EFE5]/45 p-3 text-xs text-[#20211F] outline-none focus:border-[#9E3024] focus:bg-white focus:ring-2 focus:ring-[#9E3024]/15"
                    />
                  </div>

                  <div className="flex flex-col gap-2.5 pt-1">
                    {decorator.status !== "Approved" && (
                      <button
                        type="button"
                        disabled={Boolean(savingAction)}
                        onClick={() => handleKycStatus("Approved")}
                        className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3 text-xs font-semibold text-white shadow-2xs hover:bg-emerald-700 disabled:opacity-60 transition-colors cursor-pointer"
                      >
                        {savingAction === "Approved" ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <CheckCircle2 className="h-4 w-4" />
                        )}
                        Approve Studio
                      </button>
                    )}

                    {decorator.status !== "Rejected" && (
                      <button
                        type="button"
                        disabled={Boolean(savingAction)}
                        onClick={() => handleKycStatus("Rejected")}
                        className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-red-200 bg-red-50 py-3 text-xs font-semibold text-red-700 hover:bg-red-600 hover:text-white disabled:opacity-60 transition-colors cursor-pointer"
                      >
                        {savingAction === "Rejected" ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <XCircle className="h-4 w-4" />
                        )}
                        Reject Application
                      </button>
                    )}
                  </div>
                </div>
              </aside>
            </div>
          )}
        </main>
      </div>

      {/* Full-Screen Document / Image Lightbox Viewer */}
      {previewItem && (
        <div
          className="fixed inset-0 z-50 flex flex-col bg-black/85 backdrop-blur-xs"
          onClick={() => setPreviewItem(null)}
        >
          <div
            className="flex items-center justify-between gap-2 px-3.5 sm:px-6 py-3 sm:py-4 text-white border-b border-white/10"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2 min-w-0">
              <FileText className="h-4 w-4 shrink-0 text-[#C99A36]" />
              <span className="text-xs sm:text-sm font-semibold truncate">{previewItem.title}</span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <a
                href={previewItem.url}
                target="_blank"
                rel="noreferrer"
                className="rounded-lg border border-white/25 px-2.5 sm:px-3 py-1.5 text-[11px] sm:text-xs font-semibold hover:bg-white/10 whitespace-nowrap"
              >
                <span className="hidden sm:inline">Open in New Tab</span>
                <span className="sm:hidden">Open</span>
              </a>
              <button
                type="button"
                onClick={() => setPreviewItem(null)}
                aria-label="Close viewer"
                className="rounded-lg bg-white/10 p-2 hover:bg-white/20 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div
            className="flex-1 flex items-center justify-center p-3.5 sm:p-8 overflow-auto"
            onClick={(e) => e.stopPropagation()}
          >
            {previewItem.isPdf ? (
              <iframe
                src={previewItem.url}
                title={previewItem.title}
                className="h-full w-full max-w-5xl rounded-xl bg-white"
              />
            ) : (
              <img
                src={previewItem.url}
                alt={previewItem.title}
                onError={() =>
                  setPreviewItem((prev) => (prev ? { ...prev, isPdf: true } : prev))
                }
                className="max-h-[85vh] max-w-full rounded-xl object-contain shadow-2xl"
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
}
