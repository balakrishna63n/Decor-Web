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
  Pencil,
  Phone,
  Plus,
  Power,
  Scale,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { api, resolveMediaUrl, uploadFile } from "../lib/api.js";
import { formatINR } from "../lib/format.js";
import { useEventContext } from "../context/EventContext.jsx";
import AdminSidebar, { getAdminNavItems } from "../components/AdminSidebar.jsx";
import AdminSettingsPanel from "../components/AdminSettingsPanel.jsx";
import DecoratorRegistrationPage from "./DecoratorRegistrationPage.jsx";

export default function AdminPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const {
    session,
    authReady,
    logoutUser,
    categoriesList,
    packages,
    addCategory,
    updateCategory,
    deleteCategory,
    refreshStore,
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
  const [editingCategoryId, setEditingCategoryId] = useState("");
  const [catLabel, setCatLabel] = useState("");
  const [catSlug, setCatSlug] = useState("");
  const [catSlugEdited, setCatSlugEdited] = useState(false);
  const [catImage, setCatImage] = useState("");
  const [catUploading, setCatUploading] = useState(false);
  const [catSaving, setCatSaving] = useState(false);
  const [categoryToDelete, setCategoryToDelete] = useState(null);
  const [deletingCategory, setDeletingCategory] = useState(false);
  const [decoratorToDelete, setDecoratorToDelete] = useState(null);
  const [deletingDecorator, setDeletingDecorator] = useState(false);

  // Carousel Banner Master Data
  const [banners, setBanners] = useState([]);
  const [editingBannerId, setEditingBannerId] = useState("");
  const [bannerTitle, setBannerTitle] = useState("");
  const [bannerImage, setBannerImage] = useState("");
  const [bannerUploading, setBannerUploading] = useState(false);
  const [bannerRedirectType, setBannerRedirectType] = useState("category");
  const [bannerTargetId, setBannerTargetId] = useState("");
  const [bannerDisplayOrder, setBannerDisplayOrder] = useState(1);
  const [bannerActive, setBannerActive] = useState(true);
  const [bannerSaving, setBannerSaving] = useState(false);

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
    if (!authReady) return;

    if (!session || session.role !== "admin") {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError("");
    try {
      const [res, bannersRes] = await Promise.all([
        api.get("/admin/dashboard"),
        api.get("/banners/admin").catch(() => ({ banners: [] })),
      ]);
      setData(res);
      setBanners(Array.isArray(bannersRes?.banners) ? bannersRes.banners : []);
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
  }, [authReady, session]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  useEffect(() => {
    if (!notice) return undefined;
    const t = setTimeout(() => setNotice(""), 3000);
    return () => clearTimeout(t);
  }, [notice]);

  const resetCategoryForm = () => {
    setEditingCategoryId("");
    setCatLabel("");
    setCatSlug("");
    setCatSlugEdited(false);
    setCatImage("");
  };

  const handleStartEditCategory = (cat) => {
    setError("");
    setNotice("");
    setEditingCategoryId(cat.id);
    setCatLabel(cat.label || "");
    setCatSlug(cat.slug || "");
    setCatSlugEdited(true);
    setCatImage(resolveMediaUrl(cat.image || ""));
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSaveCategory = async (e) => {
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
    setCatSaving(true);
    try {
      if (editingCategoryId) {
        await updateCategory(editingCategoryId, {
          label: cleanLabel,
          slug: derivedSlug,
          image: catImage,
        });
        resetCategoryForm();
        setNotice("Category updated.");
      } else {
        await addCategory({
          label: cleanLabel,
          slug: derivedSlug,
          image: catImage,
          active: true,
        });
        resetCategoryForm();
        setNotice("Category added.");
      }
    } catch (err) {
      setError(
        err.message || (editingCategoryId ? "Failed to update category." : "Failed to add category.")
      );
    } finally {
      setCatSaving(false);
    }
  };

  const handleConfirmDeleteCategory = async () => {
    if (!categoryToDelete) return;
    setDeletingCategory(true);
    setError("");
    setNotice("");
    try {
      await deleteCategory(categoryToDelete.id);
      if (editingCategoryId === categoryToDelete.id) {
        resetCategoryForm();
      }
      setCategoryToDelete(null);
      setNotice("Category deleted.");
    } catch (err) {
      setError(err.message || "Failed to delete category.");
    } finally {
      setDeletingCategory(false);
    }
  };

  const handleConfirmDeleteDecorator = async () => {
    if (!decoratorToDelete) return;
    setDeletingDecorator(true);
    setError("");
    setNotice("");
    try {
      await api.delete(`/admin/decorators/${encodeURIComponent(decoratorToDelete.id)}`);
      const removedName =
        decoratorToDelete.studioName || decoratorToDelete.ownerName || "Decorator";
      setDecoratorToDelete(null);
      setNotice(`${removedName} deleted successfully.`);
      await Promise.all([loadDashboard(), refreshStore?.()]);
    } catch (err) {
      setError(err.message || "Failed to delete decorator.");
    } finally {
      setDeletingDecorator(false);
    }
  };

  const resetBannerForm = () => {
    setEditingBannerId("");
    setBannerTitle("");
    setBannerImage("");
    setBannerRedirectType("category");
    setBannerTargetId("");
    setBannerDisplayOrder((banners?.length || 0) + 1);
    setBannerActive(true);
  };

  const resolveBannerTargetMeta = (type, targetId) => {
    if (type === "category") {
      const cat = categoriesList.find((c) => c.id === targetId || c.slug === targetId);
      return {
        targetSlug: cat?.slug || "",
        targetLabel: cat?.label || "",
      };
    }
    if (type === "package") {
      const pkg = (packages || []).find((p) => p.id === targetId);
      return { targetSlug: "", targetLabel: pkg?.title || "" };
    }
    if (type === "decorator") {
      const dec = (data?.decorators || []).find((d) => d.id === targetId);
      return {
        targetSlug: "",
        targetLabel: dec?.studioName || dec?.ownerName || "",
      };
    }
    return { targetSlug: "", targetLabel: "" };
  };

  const handleSaveBanner = async (e) => {
    e.preventDefault();
    setError("");
    setNotice("");
    const cleanTitle = bannerTitle.trim();
    if (!cleanTitle) {
      setError("Banner title is required.");
      return;
    }
    if (!bannerImage) {
      setError("Please upload a banner image.");
      return;
    }
    if (bannerRedirectType !== "none" && !bannerTargetId) {
      setError(`Please select a ${bannerRedirectType} target for the banner.`);
      return;
    }

    const { targetSlug, targetLabel } = resolveBannerTargetMeta(
      bannerRedirectType,
      bannerTargetId
    );
    const payload = {
      title: cleanTitle,
      image: bannerImage,
      redirectType: bannerRedirectType,
      targetId: bannerRedirectType === "none" ? "" : bannerTargetId,
      targetSlug,
      targetLabel,
      displayOrder: Number(bannerDisplayOrder) || 1,
      active: Boolean(bannerActive),
    };

    setBannerSaving(true);
    try {
      if (editingBannerId) {
        const res = await api.put(`/banners/${editingBannerId}`, payload);
        setBanners((prev) =>
          prev
            .map((b) => (b.id === editingBannerId ? res.banner : b))
            .sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0))
        );
        setNotice("Carousel banner updated.");
      } else {
        const res = await api.post("/banners", payload);
        setBanners((prev) =>
          [...prev, res.banner].sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0))
        );
        setNotice("Carousel banner added.");
      }
      resetBannerForm();
    } catch (err) {
      setError(err.message || "Failed to save carousel banner.");
    } finally {
      setBannerSaving(false);
    }
  };

  const handleEditBanner = (b) => {
    setEditingBannerId(b.id);
    setBannerTitle(b.title || "");
    setBannerImage(b.image || "");
    setBannerRedirectType(b.redirectType || "none");
    setBannerTargetId(b.targetId || "");
    setBannerDisplayOrder(b.displayOrder ?? 1);
    setBannerActive(b.active !== false);
  };

  const handleToggleBannerStatus = async (b) => {
    setError("");
    setNotice("");
    const nextActive = b.active === false;
    try {
      const res = await api.put(`/banners/${b.id}/status`, { active: nextActive });
      setBanners((prev) =>
        prev.map((item) => (item.id === b.id ? res.banner : item))
      );
      setNotice(`Banner ${nextActive ? "activated" : "deactivated"}.`);
    } catch (err) {
      setError(err.message || "Failed to update banner status.");
    }
  };

  const handleDeleteBanner = async (bannerId) => {
    setError("");
    setNotice("");
    try {
      await api.delete(`/banners/${bannerId}`);
      setBanners((prev) => prev.filter((b) => b.id !== bannerId));
      if (editingBannerId === bannerId) {
        resetBannerForm();
      }
      setNotice("Carousel banner deleted.");
    } catch (err) {
      setError(err.message || "Failed to delete carousel banner.");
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
        <div className="max-w-md w-full rounded-2xl border border-[#DDD5C8] bg-white p-8 shadow-sm space-y-4 text-center">
          <Lock className="mx-auto h-10 w-10 text-[#9E3024]" />
          <h1 className="font-serif text-2xl font-semibold text-[#20211F]">
            Admin Authentication Required
          </h1>
          <p className="text-xs text-[#20211F]/65">
            Sign in with a verified Super Admin or Operations Admin account.
          </p>
          <Link
            to="/login/admin"
            className="inline-block w-full rounded-xl bg-[#9E3024] py-2.5 text-sm font-semibold text-white"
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
        className="min-w-0 rounded-2xl border border-[#DDD5C8] bg-white shadow-2xs hover:border-[#9E3024]/25 hover:shadow-sm transition-all flex flex-col justify-between overflow-hidden"
      >
        <div className="p-4 sm:p-5 space-y-4">
          {/* Profile Header */}
          <div className="flex items-start justify-between gap-2.5 sm:gap-3">
            <div className="flex items-center gap-3 min-w-0 flex-1">
              {avatarUrl ? (
                <img
                  src={avatarUrl}
                  alt={displayName}
                  className="h-12 w-12 rounded-full object-cover border border-[#DDD5C8] shrink-0"
                />
              ) : (
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#20211F] text-sm font-bold text-[#9E3024]">
                  {initials || "DC"}
                </div>
              )}
              <div className="min-w-0">
                <h4 className="font-semibold text-sm text-[#20211F] truncate">
                  {displayName}
                </h4>
                <p className="text-xs text-[#20211F]/60 truncate">
                  {dec.ownerName || dec.fullName || displayName}
                </p>
              </div>
            </div>

            <span
              className={`shrink-0 inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-semibold border ${dec.status === "Approved"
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
          <div className="space-y-1.5 text-xs text-[#20211F]/75 pt-1 border-t border-[#20211F]/8">
            <p className="flex items-center gap-2 truncate">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-[#9E3024]" />
              <span className="truncate">
                {dec.baseLocation || dec.city || "Location not specified"}
                {dec.serviceRadiusKm ? ` (${dec.serviceRadiusKm} KM)` : ""}
              </span>
            </p>
            <p className="flex items-center gap-2 truncate">
              <Mail className="h-3.5 w-3.5 shrink-0 text-[#20211F]/45" />
              <span className="truncate">{dec.email}</span>
            </p>
            {(dec.mobileNumber || dec.phone) && (
              <p className="flex items-center gap-2 truncate">
                <Phone className="h-3.5 w-3.5 shrink-0 text-[#20211F]/45" />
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
                  className="rounded-md bg-[#F8FAFC] border border-[#DDD5C8] px-2 py-0.5 text-[10px] font-medium text-[#20211F]/75"
                >
                  {tag}
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Card Footer */}
        <div className="border-t border-[#20211F]/8 bg-[#F8FAFC]/70 px-4 sm:px-5 py-3 flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] font-mono text-[#20211F]/50 truncate">
            {dec.createdAt || dec.id}
          </span>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setDecoratorToDelete(dec)}
              aria-label={`Delete ${displayName}`}
              title="Delete decorator"
              className="inline-flex items-center justify-center rounded-xl border border-red-200 bg-white p-1.5 text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => navigate(`/admin/kyc/${encodeURIComponent(dec.id)}`)}
              className="shrink-0 inline-flex items-center gap-1 rounded-xl border border-[#9E3024]/35 bg-[#9E3024]/12 backdrop-blur-md px-3.5 py-1.5 text-xs font-semibold text-[#9A6710] shadow-[inset_0_1px_0_rgba(255,255,255,0.65),0_2px_8px_-2px_rgba(217,154,40,0.18)] hover:bg-[#9E3024]/22 hover:border-[#9E3024]/60 active:scale-[0.98] transition-all cursor-pointer"
            >
              Review KYC
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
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
    <div className="min-h-screen w-full overflow-x-hidden lg:h-screen lg:overflow-hidden bg-[#F4EFE5] text-[#20211F] flex">
      <AdminSidebar
        navItems={navItems}
        activeTab={tab}
        onSelectTab={setTab}
        isSuperAdmin={isSuperAdmin}
        sessionEmail={data?.admin?.email || session.email}
        logoutUser={logoutUser}
        mobileNavOpen={mobileNavOpen}
        onCloseMobileNav={() => setMobileNavOpen(false)}
      />

      {/* Main Content Area (scrolls independently on desktop) */}
      <div className="flex-1 min-w-0 w-full overflow-x-hidden flex flex-col lg:h-full lg:overflow-y-auto">
        <header className="sticky top-0 z-20 border-b border-[#DDD5C8] bg-white/95 backdrop-blur-md px-3.5 sm:px-8 py-3.5 sm:py-4 flex items-center justify-between gap-3 sm:gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden shrink-0 rounded-lg border border-[#DDD5C8] p-2 text-[#20211F]"
              aria-label="Open menu"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="min-w-0">
              <h2 className="font-serif text-xl sm:text-2xl font-semibold text-[#20211F] leading-tight truncate">
                {activeNav.label}
              </h2>
              <p className="text-[11px] text-[#20211F]/55 truncate">
                FindTheKnot Governance &amp; Operations Console
              </p>
            </div>
          </div>

          <span className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-[#20211F]/12 bg-[#F8FAFC] px-3 py-1 text-[11px] font-semibold text-[#20211F]/75">
            <ShieldCheck className="h-3.5 w-3.5 text-[#9E3024]" />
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
            <div className="rounded-2xl border border-[#DDD5C8] bg-white p-12 text-center text-sm text-[#20211F]/60">
              Loading governance metrics...
            </div>
          ) : tab === "dashboard" ? (
            <div className="space-y-6">
              <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-5">
                {[
                  { label: "Total Bookings", value: sla.totalBookings ?? 0 },
                  { label: "Completed", value: sla.completedBookings ?? 0 },
                  { label: "Active Setups", value: sla.activeSetups ?? 0 },
                  { label: "Pending KYC", value: sla.pendingKyc ?? 0, highlight: true },
                  {
                    label: "SLA Compliance",
                    value: `${sla.slaCompliancePct ?? 100}%`,
                    subtext:
                      sla.overdueBookings > 0
                        ? `${sla.overdueBookings} overdue`
                        : "On track",
                    alert: Number(sla.slaCompliancePct ?? 100) < 100,
                    spanFullMobile: true,
                  },
                ].map((card) => (
                  <div
                    key={card.label}
                    className={`rounded-2xl border bg-white p-4 sm:p-5 shadow-2xs ${card.spanFullMobile ? "col-span-2 lg:col-span-1" : ""} ${(card.highlight && Number(card.value) > 0) || card.alert
                      ? "border-[#9E3024]/50 bg-[#FDF5E8]/40"
                      : "border-[#DDD5C8]"
                      }`}
                  >
                    <p className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider text-[#20211F]/55">
                      {card.label}
                    </p>
                    <p className="font-sans text-2xl sm:text-3xl font-bold tabular-nums tracking-tight text-[#20211F] mt-1.5">
                      {card.value}
                    </p>
                    {card.subtext && (
                      <p
                        className={`mt-1 text-[11px] font-medium ${card.alert ? "text-[#9E3024]" : "text-emerald-700"
                          }`}
                      >
                        {card.subtext}
                      </p>
                    )}
                  </div>
                ))}
              </div>

              {/* Decorator Profiles Card Grid */}
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-[#20211F]">
                      Decorator Profiles ({decorators.length})
                    </h3>
                    <p className="text-xs text-[#20211F]/60">
                      Review submitted KYC documents and portfolio details.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setTab("kyc")}
                    className="text-xs font-semibold text-[#9E3024] hover:underline cursor-pointer"
                  >
                    Manage KYC ({decorators.length})
                  </button>
                </div>

                {sortedDecorators.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-[#DDD5C8] bg-white p-8 text-center text-xs text-[#20211F]/55">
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
                    activeBorder: "border-[#20211F] ring-1 ring-[#20211F]/10",
                  },
                  {
                    key: "Pending",
                    count: sortedDecorators.filter((d) => (d.status || "Pending") === "Pending").length,
                    activeBorder: "border-[#9E3024] ring-1 ring-[#9E3024]/15",
                  },
                  {
                    key: "Approved",
                    count: sortedDecorators.filter((d) => d.status === "Approved").length,
                    activeBorder: "border-emerald-500 ring-1 ring-emerald-500/15",
                  },
                  {
                    key: "Rejected",
                    count: sortedDecorators.filter((d) => d.status === "Rejected").length,
                    activeBorder: "border-red-500 ring-1 ring-red-500/15",
                  },
                ].map(({ key: statusKey, count, activeBorder }) => {
                  const active = kycFilter === statusKey;
                  return (
                    <button
                      key={statusKey}
                      type="button"
                      onClick={() => setKycFilter(statusKey)}
                      className={`group flex items-center justify-between rounded-xl border bg-white px-4 py-3 sm:px-5 sm:py-3.5 text-xs sm:text-sm transition-all cursor-pointer ${active
                        ? `${activeBorder} font-semibold text-[#20211F] shadow-sm`
                        : "border-[#DDD5C8] font-medium text-[#20211F]/65 hover:border-[#9E3024]/25 hover:text-[#20211F]"
                        }`}
                    >
                      <span>{statusKey}</span>
                      <span
                        className={`text-xs font-semibold tabular-nums ${active ? "text-[#20211F]" : "text-[#20211F]/45 group-hover:text-[#20211F]/70"
                          }`}
                      >
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>

              {filteredDecorators.length === 0 ? (
                <div className="rounded-2xl border border-[#DDD5C8] bg-white p-10 text-center text-xs text-[#20211F]/60">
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
            <div className="space-y-5 sm:space-y-6">
              <form
                onSubmit={handleSaveCategory}
                className="rounded-2xl border border-[#DDD5C8] bg-white p-4 sm:p-5 space-y-4 shadow-2xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-[#20211F]">
                      {editingCategoryId ? "Edit Category" : "Add Category"}
                    </h3>
                    <p className="text-[11px] text-[#20211F]/55">
                      {editingCategoryId
                        ? "Update the name, slug, or cover image for this category."
                        : "Add a new occasion category shown across the storefront."}
                    </p>
                  </div>
                  {editingCategoryId && (
                    <button
                      type="button"
                      onClick={resetCategoryForm}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#DDD5C8] bg-white px-3 py-1.5 text-[11px] font-semibold text-[#20211F]/75 hover:bg-[#F4EFE5] cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" /> Cancel Edit
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-12 sm:items-center">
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
                    className="h-10 w-full sm:col-span-5 rounded-xl border border-[#DDD5C8] bg-[#F8FAFC] px-3 text-xs outline-none focus:border-[#9E3024] focus:bg-white"
                    required
                  />
                  <input
                    value={catSlug}
                    onChange={(e) => {
                      setCatSlugEdited(true);
                      setCatSlug(e.target.value);
                    }}
                    placeholder="Category Slug (e.g., wedding) *"
                    className="h-10 w-full sm:col-span-3 rounded-xl border border-[#DDD5C8] bg-[#F8FAFC] px-3 text-xs font-mono outline-none focus:border-[#9E3024] focus:bg-white"
                    required
                  />
                  <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5 sm:col-span-4">
                    <label className="inline-flex flex-1 sm:flex-none items-center justify-center gap-2 rounded-xl border border-dashed border-[#20211F]/25 bg-[#F8FAFC] px-3.5 py-2.5 text-xs font-medium text-[#20211F] cursor-pointer hover:border-[#9E3024] whitespace-nowrap">
                      {catImage ? (
                        <>
                          <img
                            src={catImage}
                            alt="Preview"
                            className="h-5 w-5 rounded object-cover shrink-0 border border-[#DDD5C8]"
                          />
                          <span>{catUploading ? "Uploading..." : "Change Cover"}</span>
                        </>
                      ) : (
                        <span>{catUploading ? "Uploading..." : "Upload Cover"}</span>
                      )}
                      <input
                        type="file"
                        accept="image/*"
                        disabled={catUploading}
                        onChange={async (e) => {
                          const f = e.target.files?.[0];
                          e.target.value = "";
                          if (!f) return;
                          setCatUploading(true);
                          setError("");
                          try {
                            setCatImage(resolveMediaUrl(await uploadFile(f, { folder: "categories" })));
                          } catch (err) {
                            setError(err.message || "Upload failed.");
                          } finally {
                            setCatUploading(false);
                          }
                        }}
                        className="hidden"
                      />
                    </label>
                    <button
                      type="submit"
                      disabled={catSaving || catUploading}
                      className="flex-1 sm:flex-none rounded-xl bg-[#9E3024] px-5 py-2.5 text-xs font-semibold text-white cursor-pointer hover:bg-[#80251C] disabled:opacity-60 whitespace-nowrap transition-colors"
                    >
                      {catSaving
                        ? "Saving..."
                        : editingCategoryId
                        ? "Save Changes"
                        : "Add Category"}
                    </button>
                  </div>
                </div>
              </form>

              {categoriesList.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[#DDD5C8] bg-white p-10 text-center text-xs text-[#20211F]/55">
                  No categories added yet.
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
                  {categoriesList.map((c) => {
                    const isEditing = editingCategoryId === c.id;
                    return (
                      <div
                        key={c.id}
                        className={`overflow-hidden rounded-2xl border bg-white flex items-center justify-between p-3.5 gap-3 shadow-2xs transition-colors ${
                          isEditing
                            ? "border-[#9E3024] ring-1 ring-[#9E3024]/25"
                            : "border-[#DDD5C8]"
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <img
                            src={resolveMediaUrl(c.image)}
                            alt={c.label}
                            className="h-12 w-12 rounded-xl object-cover shrink-0 border border-[#DDD5C8]/70 bg-[#F4EFE5]"
                          />
                          <div className="min-w-0">
                            <p className="font-semibold text-xs sm:text-[13px] text-[#20211F] truncate">
                              {c.label}
                            </p>
                            <p className="text-[11px] font-mono text-[#20211F]/55 truncate">
                              {c.slug}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleStartEditCategory(c)}
                            aria-label={`Edit ${c.label}`}
                            title="Edit category"
                            className="rounded-lg border border-[#DDD5C8] p-2 text-[#20211F]/75 hover:border-[#9E3024] hover:bg-[#F4EFE5] hover:text-[#9E3024] transition-colors cursor-pointer"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setCategoryToDelete(c)}
                            aria-label={`Delete ${c.label}`}
                            title="Delete category"
                            className="rounded-lg border border-red-200 p-2 text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ) : tab === "banners" ? (
            <div className="space-y-6">
              <form
                onSubmit={handleSaveBanner}
                className="rounded-2xl border border-[#DDD5C8] bg-white p-5 space-y-4 shadow-2xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-[#20211F]">
                      {editingBannerId ? "Edit Carousel Banner" : "Add Carousel Banner"}
                    </h3>
                    <p className="text-[11px] text-[#20211F]/55">
                      Manage promotional carousel banners for the mobile app.
                    </p>
                  </div>
                  {editingBannerId && (
                    <button
                      type="button"
                      onClick={resetBannerForm}
                      className="rounded-lg border border-[#DDD5C8] px-3 py-1.5 text-xs font-semibold text-[#20211F] hover:bg-[#F4EFE5] cursor-pointer"
                    >
                      Cancel Edit
                    </button>
                  )}
                </div>

                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <div className="space-y-1 sm:col-span-2">
                    <label className="block text-[11px] font-semibold text-[#20211F]">
                      Banner Title *
                    </label>
                    <input
                      value={bannerTitle}
                      onChange={(e) => setBannerTitle(e.target.value)}
                      placeholder="e.g., Grand Royal Wedding Collection"
                      className="h-10 w-full rounded-xl border border-[#DDD5C8] bg-[#F8FAFC] px-3 text-xs outline-none focus:border-[#9E3024]"
                      required
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block text-[11px] font-semibold text-[#20211F]">
                      Redirect Type
                    </label>
                    <select
                      value={bannerRedirectType}
                      onChange={(e) => {
                        setBannerRedirectType(e.target.value);
                        setBannerTargetId("");
                      }}
                      className="h-10 w-full rounded-xl border border-[#DDD5C8] bg-[#F8FAFC] px-3 text-xs outline-none focus:border-[#9E3024]"
                    >
                      <option value="category">Category</option>
                      <option value="package">Package</option>
                      <option value="decorator">Decorator</option>
                      <option value="none">No Redirect</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="block text-[11px] font-semibold text-[#20211F]">
                      Display Order
                    </label>
                    <input
                      type="number"
                      min="1"
                      value={bannerDisplayOrder}
                      onChange={(e) => setBannerDisplayOrder(e.target.value)}
                      className="h-10 w-full rounded-xl border border-[#DDD5C8] bg-[#F8FAFC] px-3 text-xs outline-none focus:border-[#9E3024]"
                    />
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 items-end">
                  {bannerRedirectType !== "none" && (
                    <div className="space-y-1">
                      <label className="block text-[11px] font-semibold text-[#20211F] capitalize">
                        Select {bannerRedirectType} *
                      </label>
                      <select
                        value={bannerTargetId}
                        onChange={(e) => setBannerTargetId(e.target.value)}
                        className="h-10 w-full rounded-xl border border-[#DDD5C8] bg-[#F8FAFC] px-3 text-xs outline-none focus:border-[#9E3024]"
                        required
                      >
                        <option value="">Choose {bannerRedirectType}...</option>
                        {bannerRedirectType === "category" &&
                          categoriesList.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.label} ({c.slug})
                            </option>
                          ))}
                        {bannerRedirectType === "package" &&
                          (packages || []).map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.title}
                            </option>
                          ))}
                        {bannerRedirectType === "decorator" &&
                          decorators.map((d) => (
                            <option key={d.id} value={d.id}>
                              {d.studioName || d.ownerName || d.email}
                            </option>
                          ))}
                      </select>
                    </div>
                  )}

                  <div className="space-y-1">
                    <label className="block text-[11px] font-semibold text-[#20211F]">
                      Banner Image *
                    </label>
                    <label className="flex h-10 items-center justify-center rounded-xl border border-dashed border-[#20211F]/25 bg-[#F8FAFC] px-3 text-xs font-medium cursor-pointer hover:border-[#9E3024]">
                      {bannerUploading
                        ? "Uploading..."
                        : bannerImage
                          ? "Change Banner Image"
                          : "Upload Banner Image"}
                      <input
                        type="file"
                        accept="image/*"
                        onChange={async (e) => {
                          const f = e.target.files?.[0];
                          e.target.value = "";
                          if (!f) return;
                          setBannerUploading(true);
                          setError("");
                          try {
                            setBannerImage(await uploadFile(f, { folder: "banners" }));
                          } catch (err) {
                            setError(err.message || "Banner upload failed.");
                          } finally {
                            setBannerUploading(false);
                          }
                        }}
                        className="hidden"
                      />
                    </label>
                  </div>

                  <div className="flex items-center justify-between gap-3">
                    <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#20211F] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={bannerActive}
                        onChange={(e) => setBannerActive(e.target.checked)}
                        className="h-4 w-4 accent-[#9E3024]"
                      />
                      Active
                    </label>
                    <button
                      type="submit"
                      disabled={bannerSaving || bannerUploading}
                      className="rounded-xl bg-[#9E3024] px-5 py-2.5 text-xs font-semibold text-white cursor-pointer hover:bg-[#80251C] disabled:opacity-60"
                    >
                      {bannerSaving
                        ? "Saving..."
                        : editingBannerId
                          ? "Update Banner"
                          : "Add Banner"}
                    </button>
                  </div>
                </div>

                {bannerImage && (
                  <div className="pt-1">
                    <img
                      src={resolveMediaUrl(bannerImage)}
                      alt="Banner preview"
                      className="h-28 w-full max-w-md rounded-xl border border-[#DDD5C8] object-cover"
                    />
                  </div>
                )}
              </form>

              {banners.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[#DDD5C8] bg-white p-8 text-center text-xs text-[#20211F]/55">
                  No carousel banners configured yet.
                </div>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {banners.map((b) => (
                    <div
                      key={b.id}
                      className="overflow-hidden rounded-2xl border border-[#DDD5C8] bg-white flex flex-col justify-between shadow-2xs"
                    >
                      <div className="relative h-36 w-full bg-[#F4EFE5]">
                        <img
                          src={resolveMediaUrl(b.image)}
                          alt={b.title}
                          className="h-full w-full object-cover"
                        />
                        <span className="absolute left-3 top-3 rounded-full bg-white/95 px-2.5 py-0.5 text-[10px] font-bold text-[#20211F] shadow-2xs">
                          Order #{b.displayOrder ?? 1}
                        </span>
                        <span
                          className={`absolute right-3 top-3 rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${b.active !== false
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-slate-200 text-slate-700"
                            }`}
                        >
                          {b.active !== false ? "Active" : "Inactive"}
                        </span>
                      </div>

                      <div className="p-4 space-y-3">
                        <div>
                          <p className="font-semibold text-sm text-[#20211F] truncate">
                            {b.title}
                          </p>
                          <p className="text-[11px] text-[#20211F]/60 mt-0.5 capitalize">
                            {b.redirectType === "none"
                              ? "No redirect"
                              : `${b.redirectType}: ${b.targetLabel || b.targetId}`}
                          </p>
                        </div>

                        <div className="flex items-center gap-2 pt-1 border-t border-[#DDD5C8]/60">
                          <button
                            type="button"
                            onClick={() => handleToggleBannerStatus(b)}
                            className={`flex-1 inline-flex items-center justify-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold cursor-pointer transition-colors ${b.active !== false
                              ? "border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100"
                              : "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                              }`}
                          >
                            <Power className="h-3 w-3" />
                            {b.active !== false ? "Deactivate" : "Activate"}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleEditBanner(b)}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#DDD5C8] px-2.5 py-1.5 text-[11px] font-semibold text-[#20211F] hover:bg-[#F4EFE5] cursor-pointer"
                          >
                            <Pencil className="h-3 w-3" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteBanner(b.id)}
                            aria-label="Delete banner"
                            className="rounded-lg border border-red-200 p-1.5 text-red-600 hover:bg-red-50 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : tab === "bookings" ? (
            <>
              {/* Mobile Separate Cards View */}
              <div className="md:hidden space-y-3">
                {bookings.length === 0 ? (
                  <div className="rounded-2xl border border-[#DDD5C8] bg-white p-8 text-center text-xs text-[#20211F]/55 shadow-2xs">
                    No bookings found.
                  </div>
                ) : (
                  bookings.map((b) => (
                    <div
                      key={b.id}
                      className="rounded-2xl border border-[#DDD5C8] bg-white p-4 space-y-2.5 shadow-2xs"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <span className="inline-block font-mono text-[10px] text-[#20211F]/55">
                            {b.id}
                          </span>
                          <p className="font-semibold text-sm text-[#20211F] leading-snug">
                            {b.eventTitle}
                          </p>
                        </div>
                        <span className="shrink-0 rounded-lg border border-[#9E3024]/25 bg-[#FDF5E8] px-2.5 py-1 font-sans text-xs font-bold tabular-nums tracking-tight text-[#9A6710]">
                          {formatINR(b.totalAmount)}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#20211F]/75">
                        <span className="truncate">
                          <strong className="font-medium text-[#20211F]">Studio:</strong>{" "}
                          {b.decoratorName}
                        </span>
                        <span className="shrink-0 text-[11px] text-[#20211F]/65">
                          {b.eventDate || b.date}
                        </span>
                      </div>

                      <div>
                        <span className="inline-flex items-center rounded-full border border-[#20211F]/12 bg-[#F8FAFC] px-2.5 py-0.5 text-[11px] font-semibold text-[#20211F]">
                          {b.workflowStage || b.status}
                        </span>
                      </div>
                    </div>
                  ))
                )}
              </div>

              {/* Desktop Table View */}
              <div className="hidden md:block rounded-2xl border border-[#DDD5C8] bg-white overflow-x-auto shadow-2xs">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#DDD5C8] bg-[#F8FAFC] text-[#20211F]/65">
                    <tr>
                      <th className="p-3.5 font-semibold">ID</th>
                      <th className="p-3.5 font-semibold">Event</th>
                      <th className="p-3.5 font-semibold">Studio</th>
                      <th className="p-3.5 font-semibold">Date</th>
                      <th className="p-3.5 font-semibold">Amount</th>
                      <th className="p-3.5 font-semibold">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#20211F]/8">
                    {bookings.map((b) => (
                      <tr key={b.id} className="hover:bg-[#F8FAFC]/60">
                        <td className="p-3.5 font-mono">{b.id}</td>
                        <td className="p-3.5 font-semibold text-[#20211F]">{b.eventTitle}</td>
                        <td className="p-3.5">{b.decoratorName}</td>
                        <td className="p-3.5">{b.eventDate || b.date}</td>
                        <td className="p-3.5 font-sans font-bold tabular-nums tracking-tight text-[#20211F]">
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
                      className="rounded-2xl border border-[#DDD5C8] bg-white p-4 space-y-2.5 shadow-2xs"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-semibold text-sm text-[#20211F] truncate">
                            {d.studioName || d.ownerName || "Decorator"}
                          </p>
                          <p className="text-xs text-[#20211F]/65 truncate">{d.email}</p>
                        </div>
                        <span
                          className={`shrink-0 inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-semibold border ${isActive
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                            : "bg-red-50 text-red-700 border-red-200"
                            }`}
                        >
                          {isActive ? "Active" : "Inactive"}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#20211F]/70">
                        <span>{d.city || "—"}</span>
                        <span>KYC: {d.status || "Pending"}</span>
                      </div>
                      <div className="flex items-center gap-2 pt-1">
                        <button
                          type="button"
                          disabled={togglingId === d.id || isActive}
                          onClick={() => handleToggleDecoratorActive(d)}
                          className={`flex-1 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition-colors cursor-pointer ${isActive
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
                          className={`flex-1 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition-colors cursor-pointer ${!isActive
                            ? "bg-red-600 text-white opacity-90 cursor-default"
                            : "border border-red-200 bg-red-50 text-red-700 hover:bg-red-600 hover:text-white"
                            }`}
                        >
                          Inactive
                        </button>
                        <button
                          type="button"
                          onClick={() => setDecoratorToDelete(d)}
                          aria-label={`Delete ${d.studioName || d.ownerName || "Decorator"}`}
                          title="Delete decorator"
                          className="rounded-lg border border-red-200 bg-white p-1.5 text-red-600 hover:bg-red-50 transition-colors cursor-pointer shrink-0"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Desktop Table View */}
              <div className="hidden md:block rounded-2xl border border-[#DDD5C8] bg-white overflow-x-auto shadow-2xs">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#DDD5C8] bg-[#F8FAFC] text-[#20211F]/65">
                    <tr>
                      <th className="p-3.5 font-semibold">Studio</th>
                      <th className="p-3.5 font-semibold">Email</th>
                      <th className="p-3.5 font-semibold">City</th>
                      <th className="p-3.5 font-semibold">KYC</th>
                      <th className="p-3.5 font-semibold">Status</th>
                      <th className="p-3.5 font-semibold text-right">Access</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#20211F]/8">
                    {decorators.map((d) => {
                      const isActive = d.active !== false;
                      return (
                        <tr key={d.id} className="hover:bg-[#F8FAFC]/60">
                          <td className="p-3.5 font-semibold text-[#20211F]">
                            {d.studioName || d.ownerName || "Decorator"}
                          </td>
                          <td className="p-3.5">{d.email}</td>
                          <td className="p-3.5">{d.city || "—"}</td>
                          <td className="p-3.5">{d.status || "Pending"}</td>
                          <td className="p-3.5">
                            <span
                              className={`inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-semibold border ${isActive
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
                                className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${isActive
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
                                className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${!isActive
                                  ? "bg-red-600 text-white opacity-90 cursor-default"
                                  : "border border-red-200 bg-red-50 text-red-700 hover:bg-red-600 hover:text-white"
                                  }`}
                              >
                                Inactive
                              </button>
                              <button
                                type="button"
                                onClick={() => setDecoratorToDelete(d)}
                                aria-label={`Delete ${d.studioName || d.ownerName || "Decorator"}`}
                                title="Delete decorator"
                                className="rounded-lg border border-red-200 bg-white p-1.5 text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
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
                      className="rounded-2xl border border-[#DDD5C8] bg-white p-4 space-y-2.5 shadow-2xs"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-semibold text-sm text-[#20211F] truncate">{c.name}</p>
                          <p className="text-xs text-[#20211F]/65 truncate">{c.email}</p>
                        </div>
                        <span
                          className={`shrink-0 inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-semibold border ${isActive
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                            : "bg-red-50 text-red-700 border-red-200"
                            }`}
                        >
                          {isActive ? "Active" : "Inactive"}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#20211F]/70">
                        <span>{c.city || "—"}</span>
                        <span>{c.phone || "—"}</span>
                      </div>
                      <div className="flex items-center gap-2 pt-1">
                        <button
                          type="button"
                          disabled={togglingId === c.id || isActive}
                          onClick={() => handleToggleCustomerActive(c)}
                          className={`flex-1 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition-colors cursor-pointer ${isActive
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
                          className={`flex-1 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition-colors cursor-pointer ${!isActive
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
              <div className="hidden md:block rounded-2xl border border-[#DDD5C8] bg-white overflow-x-auto shadow-2xs">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#DDD5C8] bg-[#F8FAFC] text-[#20211F]/65">
                    <tr>
                      <th className="p-3.5 font-semibold">Name</th>
                      <th className="p-3.5 font-semibold">Email</th>
                      <th className="p-3.5 font-semibold">City</th>
                      <th className="p-3.5 font-semibold">Phone</th>
                      <th className="p-3.5 font-semibold">Status</th>
                      <th className="p-3.5 font-semibold text-right">Access</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#20211F]/8">
                    {customers.map((c) => {
                      const isActive = c.active !== false;
                      return (
                        <tr key={c.id} className="hover:bg-[#F8FAFC]/60">
                          <td className="p-3.5 font-semibold text-[#20211F]">{c.name}</td>
                          <td className="p-3.5">{c.email}</td>
                          <td className="p-3.5">{c.city || "—"}</td>
                          <td className="p-3.5">{c.phone || "—"}</td>
                          <td className="p-3.5">
                            <span
                              className={`inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-semibold border ${isActive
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
                                className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${isActive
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
                                className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${!isActive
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
              className="rounded-2xl border border-[#DDD5C8] bg-white p-6 max-w-xl space-y-4 shadow-2xs"
            >
              <h2 className="font-serif text-xl font-semibold text-[#20211F]">
                Platform Commission &amp; Settlement Config
              </h2>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="text-xs font-semibold space-y-1">
                  <span>Platform Commission (%)</span>
                  <input
                    type="number"
                    value={commPct}
                    onChange={(e) => setCommPct(e.target.value)}
                    className="h-10 w-full rounded-xl border border-[#DDD5C8] bg-[#F8FAFC] px-3"
                  />
                </label>
                <label className="text-xs font-semibold space-y-1">
                  <span>Advance Percentage (%)</span>
                  <input
                    type="number"
                    value={advPct}
                    onChange={(e) => setAdvPct(e.target.value)}
                    className="h-10 w-full rounded-xl border border-[#DDD5C8] bg-[#F8FAFC] px-3"
                  />
                </label>
                <label className="text-xs font-semibold space-y-1">
                  <span>GST (%)</span>
                  <input
                    type="number"
                    value={gstPct}
                    onChange={(e) => setGstPct(e.target.value)}
                    className="h-10 w-full rounded-xl border border-[#DDD5C8] bg-[#F8FAFC] px-3"
                  />
                </label>
                <label className="text-xs font-semibold space-y-1">
                  <span>Settlement Days</span>
                  <input
                    type="number"
                    value={settlementDays}
                    onChange={(e) => setSettlementDays(e.target.value)}
                    className="h-10 w-full rounded-xl border border-[#DDD5C8] bg-[#F8FAFC] px-3"
                  />
                </label>
              </div>
              <button
                type="submit"
                className="rounded-xl bg-[#9E3024] px-6 py-2.5 text-xs font-semibold text-white cursor-pointer hover:bg-[#80251C]"
              >
                Save Settings
              </button>
            </form>
          ) : tab === "disputes" && isSuperAdmin ? (
            <div className="space-y-6">
              <form
                onSubmit={handleCreateDispute}
                className="rounded-2xl border border-[#DDD5C8] bg-white p-5 grid gap-3 sm:grid-cols-4 shadow-2xs"
              >
                <input
                  value={disputeBookingId}
                  onChange={(e) => setDisputeBookingId(e.target.value)}
                  placeholder="Booking ID *"
                  className="h-10 rounded-xl border border-[#DDD5C8] bg-[#F8FAFC] px-3 text-xs"
                  required
                />
                <input
                  value={disputeReason}
                  onChange={(e) => setDisputeReason(e.target.value)}
                  placeholder="Reason *"
                  className="h-10 rounded-xl border border-[#DDD5C8] bg-[#F8FAFC] px-3 text-xs sm:col-span-2"
                  required
                />
                <div className="flex gap-2">
                  <input
                    type="number"
                    value={disputeAmount}
                    onChange={(e) => setDisputeAmount(e.target.value)}
                    placeholder="INR"
                    className="h-10 w-24 rounded-xl border border-[#DDD5C8] bg-[#F8FAFC] px-3 text-xs"
                  />
                  <button
                    type="submit"
                    className="flex-1 rounded-xl bg-[#9E3024] px-3 text-xs font-semibold text-white cursor-pointer"
                  >
                    Log Dispute
                  </button>
                </div>
              </form>

              <div className="space-y-3">
                {disputes.map((d) => (
                  <div
                    key={d.id}
                    className="rounded-2xl border border-[#DDD5C8] bg-white p-4 flex flex-wrap items-center justify-between gap-3 shadow-2xs"
                  >
                    <div>
                      <p className="text-xs font-bold text-[#20211F]">
                        {d.id} · Booking {d.bookingId} ({d.status})
                      </p>
                      <p className="text-xs text-[#20211F]/65">{d.reason}</p>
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
                        className="rounded-lg bg-[#9E3024] px-3 py-1.5 text-[11px] font-semibold text-white cursor-pointer"
                      >
                        Refund
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : tab === "escrow" && isSuperAdmin ? (
            <div className="grid gap-6 md:grid-cols-2">
              <form
                onSubmit={handleEscrowOverride}
                className="rounded-2xl border border-[#DDD5C8] bg-white p-5 space-y-3 shadow-2xs"
              >
                <h2 className="font-serif text-lg font-semibold text-[#20211F]">Escrow Override</h2>
                <input
                  value={escrowBookingId}
                  onChange={(e) => setEscrowBookingId(e.target.value)}
                  placeholder="Booking ID *"
                  className="h-10 w-full rounded-xl border border-[#DDD5C8] bg-[#F8FAFC] px-3 text-xs"
                  required
                />
                <select
                  value={escrowAction}
                  onChange={(e) => setEscrowAction(e.target.value)}
                  className="h-10 w-full rounded-xl border border-[#DDD5C8] bg-[#F8FAFC] px-3 text-xs"
                >
                  <option value="release_60">Release 60% Balance</option>
                  <option value="hold_escrow">Hold Escrow</option>
                </select>
                <input
                  value={escrowReason}
                  onChange={(e) => setEscrowReason(e.target.value)}
                  placeholder="Reason *"
                  className="h-10 w-full rounded-xl border border-[#DDD5C8] bg-[#F8FAFC] px-3 text-xs"
                  required
                />
                <button
                  type="submit"
                  className="rounded-xl bg-[#9E3024] px-5 py-2 text-xs font-semibold text-white cursor-pointer"
                >
                  Apply Override
                </button>
                <p className="text-[11px] text-[#20211F]/55">
                  Logged overrides: {escrowOverrides.length}
                </p>
              </form>

              <form
                onSubmit={handlePolicyException}
                className="rounded-2xl border border-[#DDD5C8] bg-white p-5 space-y-3 shadow-2xs"
              >
                <h2 className="font-serif text-lg font-semibold text-[#20211F]">Policy Exception</h2>
                <input
                  value={policyTargetId}
                  onChange={(e) => setPolicyTargetId(e.target.value)}
                  placeholder="Target Booking / Decorator ID *"
                  className="h-10 w-full rounded-xl border border-[#DDD5C8] bg-[#F8FAFC] px-3 text-xs"
                  required
                />
                <input
                  value={policyType}
                  onChange={(e) => setPolicyType(e.target.value)}
                  placeholder="Policy Type *"
                  className="h-10 w-full rounded-xl border border-[#DDD5C8] bg-[#F8FAFC] px-3 text-xs"
                  required
                />
                <input
                  value={policyJustification}
                  onChange={(e) => setPolicyJustification(e.target.value)}
                  placeholder="Justification *"
                  className="h-10 w-full rounded-xl border border-[#DDD5C8] bg-[#F8FAFC] px-3 text-xs"
                  required
                />
                <button
                  type="submit"
                  className="rounded-xl bg-[#9E3024] px-5 py-2 text-xs font-semibold text-white cursor-pointer"
                >
                  Record Exception
                </button>
                <p className="text-[11px] text-[#20211F]/55">
                  Active exceptions: {policyExceptions.length}
                </p>
              </form>
            </div>
          ) : tab === "settings" ? (
            <AdminSettingsPanel
              sessionEmail={data?.admin?.email || session.email}
              onNotify={(msg) => setNotice(msg)}
              onUpdated={async () => {
                await Promise.all([loadDashboard(), refreshStore()]);
              }}
            />
          ) : null}
        </main>
      </div>

      {/* Custom Category Delete Confirmation Modal */}
      {categoryToDelete && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4"
          onClick={() => !deletingCategory && setCategoryToDelete(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-category-title"
            className="w-full max-w-sm rounded-2xl border border-[#DDD5C8] bg-white p-5 sm:p-6 shadow-xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-red-50 border border-red-200 text-red-600">
                  <Trash2 className="h-5 w-5" />
                </span>
                <div>
                  <h3
                    id="delete-category-title"
                    className="font-serif text-lg font-semibold text-[#20211F] leading-tight"
                  >
                    Delete Category?
                  </h3>
                  <p className="text-[11px] text-[#20211F]/55">
                    This action cannot be undone.
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={deletingCategory}
                onClick={() => setCategoryToDelete(null)}
                aria-label="Close modal"
                className="rounded-lg p-1 text-[#20211F]/55 hover:bg-[#F4EFE5] hover:text-[#20211F] cursor-pointer disabled:opacity-50"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex items-center gap-3 rounded-xl border border-[#DDD5C8] bg-[#F4EFE5]/60 p-3">
              <img
                src={resolveMediaUrl(categoryToDelete.image)}
                alt={categoryToDelete.label}
                className="h-11 w-11 rounded-lg object-cover shrink-0 border border-[#DDD5C8]"
              />
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#20211F] truncate">
                  {categoryToDelete.label}
                </p>
                <p className="text-[11px] font-mono text-[#20211F]/55 truncate">
                  {categoryToDelete.slug}
                </p>
              </div>
            </div>

            <p className="text-xs leading-relaxed text-[#20211F]/70">
              Are you sure you want to permanently remove this category from FindTheKnot?
            </p>

            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={deletingCategory}
                onClick={() => setCategoryToDelete(null)}
                className="w-full sm:w-auto rounded-xl border border-[#DDD5C8] bg-white px-4 py-2.5 text-xs font-semibold text-[#20211F] hover:bg-[#F4EFE5] disabled:opacity-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deletingCategory}
                onClick={handleConfirmDeleteCategory}
                className="w-full sm:w-auto rounded-xl bg-red-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-60 cursor-pointer transition-colors"
              >
                {deletingCategory ? "Deleting..." : "Delete Category"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Custom Decorator Delete Confirmation Modal */}
      {decoratorToDelete && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4"
          onClick={() => !deletingDecorator && setDecoratorToDelete(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-decorator-title"
            className="w-full max-w-sm rounded-2xl border border-[#DDD5C8] bg-white p-5 sm:p-6 shadow-xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-red-50 border border-red-200 text-red-600">
                  <Trash2 className="h-5 w-5" />
                </span>
                <div>
                  <h3
                    id="delete-decorator-title"
                    className="font-serif text-lg font-semibold text-[#20211F] leading-tight"
                  >
                    Delete Decorator?
                  </h3>
                  <p className="text-[11px] text-[#20211F]/55">
                    This action cannot be undone.
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={deletingDecorator}
                onClick={() => setDecoratorToDelete(null)}
                aria-label="Close modal"
                className="rounded-lg p-1 text-[#20211F]/55 hover:bg-[#F4EFE5] hover:text-[#20211F] cursor-pointer disabled:opacity-50"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex items-center gap-3 rounded-xl border border-[#DDD5C8] bg-[#F4EFE5]/60 p-3">
              {decoratorToDelete.profileImage ? (
                <img
                  src={resolveMediaUrl(decoratorToDelete.profileImage)}
                  alt={decoratorToDelete.studioName || decoratorToDelete.ownerName || "Decorator"}
                  className="h-11 w-11 rounded-full object-cover shrink-0 border border-[#DDD5C8]"
                />
              ) : (
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#20211F] text-xs font-bold text-[#F4EFE5]">
                  {(decoratorToDelete.studioName || decoratorToDelete.ownerName || "DC")
                    .slice(0, 2)
                    .toUpperCase()}
                </div>
              )}
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#20211F] truncate">
                  {decoratorToDelete.studioName || decoratorToDelete.ownerName || "Decorator"}
                </p>
                <p className="text-[11px] text-[#20211F]/60 truncate">
                  {decoratorToDelete.email}
                </p>
              </div>
            </div>

            <p className="text-xs leading-relaxed text-[#20211F]/70">
              Are you sure you want to permanently remove this decorator studio and its packages from FindTheKnot?
            </p>

            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={deletingDecorator}
                onClick={() => setDecoratorToDelete(null)}
                className="w-full sm:w-auto rounded-xl border border-[#DDD5C8] bg-white px-4 py-2.5 text-xs font-semibold text-[#20211F] hover:bg-[#F4EFE5] disabled:opacity-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deletingDecorator}
                onClick={handleConfirmDeleteDecorator}
                className="w-full sm:w-auto rounded-xl bg-red-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-60 cursor-pointer transition-colors"
              >
                {deletingDecorator ? "Deleting..." : "Delete Decorator"}
              </button>
            </div>
          </div>
        </div>
      )}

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
