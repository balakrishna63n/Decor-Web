"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Activity,
  BarChart3,
  Check,
  Eye,
  FileText,
  FileWarning,
  FolderKanban,
  Gavel,
  ImagePlus,
  IndianRupee,
  LogOut,
  Percent,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Settings,
  ShieldCheck,
  Trash2,
  Unlock,
  Upload,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { CategoryId, INITIAL_BIDS, fileToDataUrl, formatINR, uploadFileToShortPath } from "../data/marketplace";
import { useEventContext } from "../components/EventContext";
import DecoratorKycModal from "./components/DecoratorKycModal";
import {
  CommissionConfig,
  CommissionControlPanel,
  DisputeRecord,
  DisputeSettlementPanel,
  EscrowOverridePanel,
  EscrowOverrideRecord,
  PolicyExceptionRecord,
  PolicyExceptionsPanel,
  SlaMetrics,
  SlaMonitoringPanel,
} from "./components/AdminRbacSections";

type AdminTab =
  | "create-decorator"
  | "monitor-bookings"
  | "verify-kyc"
  | "manage-users-categories"
  | "sla-monitoring"
  | "commission-control"
  | "dispute-settlement"
  | "escrow-override"
  | "policy-exceptions"
  | "manage-refunds"
  | "account-settings";

interface AdminBookingRow {
  id: string;
  event: string;
  category?: string;
  client: string;
  clientEmail?: string;
  clientPhone?: string;
  venue?: string;
  decorator: string;
  date: string;
  amount: number;
  status: "Confirmed" | "Setup In Progress" | "Completed";
}

interface RefundRow {
  id: string;
  bookingId: string;
  customer: string;
  reason: string;
  amount: number;
  date: string;
  status: "Pending" | "Approved" | "Declined";
}

interface ManagedCategory {
  id: string;
  name: string;
  packagesCount: number;
  active: boolean;
}

const INITIAL_REFUNDS: RefundRow[] = [
  {
    id: "RF-204",
    bookingId: "KL-8432",
    customer: "Sanjay Verma",
    reason: "Venue date rescheduled",
    amount: 14000,
    date: "09 Dec 2026",
    status: "Pending",
  },
  {
    id: "RF-201",
    bookingId: "KL-8410",
    customer: "Divya Menon",
    reason: "Package downgraded to standard",
    amount: 6500,
    date: "07 Dec 2026",
    status: "Pending",
  },
  {
    id: "RF-198",
    bookingId: "KL-8388",
    customer: "Kiran Patel",
    reason: "Duplicate advance payment",
    amount: 22000,
    date: "03 Dec 2026",
    status: "Approved",
  },
];

const INITIAL_CATEGORIES: ManagedCategory[] = [
  { id: "cat-1", name: "Wedding", packagesCount: 148, active: true },
  { id: "cat-2", name: "Birthday", packagesCount: 112, active: true },
  { id: "cat-3", name: "Corporate", packagesCount: 64, active: true },
  { id: "cat-4", name: "Haldi & Mehendi", packagesCount: 89, active: true },
  { id: "cat-5", name: "Reception", packagesCount: 76, active: true },
  { id: "cat-6", name: "Anniversary", packagesCount: 41, active: true },
  { id: "cat-7", name: "Baby Shower", packagesCount: 35, active: true },
];

export default function AdminDashboardPage() {
  const router = useRouter();
  const {
    decoratorsList,
    approveDecorator,
    deleteDecoratorDocument,
    deleteDecoratorPhoto,
    registerDecorator,
    refreshStore,
    customersList,
    session,
    updateCredentials,
    deleteAccount,
    categoriesList,
    addCategory,
    updateCategory,
    deleteCategory,
    packages,
    bookingsList,
    updateBookingStatus,
    addDecoratorPackage,
    updateDecoratorPackage,
    deleteDecoratorPackage,
  } = useEventContext();

  const [itemCatSlug, setItemCatSlug] = useState<CategoryId>("wedding");
  const [itemTitle, setItemTitle] = useState("");
  const [itemPrice, setItemPrice] = useState("25000");
  const [itemImg, setItemImg] = useState("/images/wedding-1.jpg");
  const [itemNotice, setItemNotice] = useState("");
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [editCatLabel, setEditCatLabel] = useState("");
  const [editingPkgId, setEditingPkgId] = useState<string | null>(null);
  const [editPkgTitle, setEditPkgTitle] = useState("");
  const [editPkgPrice, setEditPkgPrice] = useState("");

  const [authorized, setAuthorized] = useState(true);
  const [activeTab, setActiveTab] = useState<AdminTab>("monitor-bookings");
  const [bookings, setBookings] = useState<AdminBookingRow[]>([]);
  const [bookingSearch, setBookingSearch] = useState("");
  const [bookingStatusFilter, setBookingStatusFilter] = useState<
    "All" | "Confirmed" | "Setup In Progress" | "Completed"
  >("All");
  const [loadingBookings, setLoadingBookings] = useState(false);
  const [refunds, setRefunds] = useState<RefundRow[]>(INITIAL_REFUNDS);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [newCategorySlug, setNewCategorySlug] = useState<CategoryId>("wedding");
  const [newCategoryImg, setNewCategoryImg] = useState("/images/wedding-1.jpg");

  // KYC Verification Viewer & Filters
  const [selectedKycDecoratorId, setSelectedKycDecoratorId] = useState<string | null>(null);
  const [kycModalFocus, setKycModalFocus] = useState<
    "gst" | "pan" | "aadhaar" | "portfolio" | undefined
  >(undefined);
  const [deleteConfirmTarget, setDeleteConfirmTarget] = useState<{
    id: string;
    studioName: string;
    ownerName: string;
  } | null>(null);
  const [revealedPasswords, setRevealedPasswords] = useState<Record<string, boolean>>({});
  const [kycStatusFilter, setKycStatusFilter] = useState<
    "All" | "Pending" | "Approved" | "Rejected"
  >("All");
  const [kycSearch, setKycSearch] = useState("");
  const [syncingKyc, setSyncingKyc] = useState(false);

  const selectedKycDecorator =
    decoratorsList.find((d) => d.id === selectedKycDecoratorId) || null;

  // Create Decorator Form State
  const [studioName, setStudioName] = useState("");
  const [ownerName, setOwnerName] = useState("");
  const [decEmail, setDecEmail] = useState("");
  const [decPassword, setDecPassword] = useState("");
  const [decPhone, setDecPhone] = useState("");
  const [decCity, setDecCity] = useState("");
  const [decBusinessDetails, setDecBusinessDetails] = useState("");
  const [profileImage, setProfileImage] = useState("");
  const [gst, setGst] = useState("");
  const [pan, setPan] = useState("");
  const [aadhaar, setAadhaar] = useState("");
  const [gstCertFile, setGstCertFile] = useState("");
  const [gstCertData, setGstCertData] = useState("");
  const [panCardFile, setPanCardFile] = useState("");
  const [panCardData, setPanCardData] = useState("");
  const [aadhaarCardFile, setAadhaarCardFile] = useState("");
  const [aadhaarCardData, setAadhaarCardData] = useState("");
  const [bankName, setBankName] = useState("");
  const [bankAccountName, setBankAccountName] = useState("");
  const [bankAccountNumber, setBankAccountNumber] = useState("");
  const [ifsc, setIfsc] = useState("");
  const [selectedPortfolioTag, setSelectedPortfolioTag] = useState("Wedding Decoration");
  const [categoryPhotos, setCategoryPhotos] = useState<Record<string, string[]>>({});
  const [previousPhotos, setPreviousPhotos] = useState<string[]>([]);
  const [createdNotice, setCreatedNotice] = useState("");
  const [createdSuccessStudio, setCreatedSuccessStudio] = useState<string | null>(null);
  const [createDecError, setCreateDecError] = useState("");
  const [creatingDec, setCreatingDec] = useState(false);
  const [createDecStep, setCreateDecStep] = useState<1 | 2 | 3 | 4>(1);

  // Admin Account Settings & RBAC Governance State
  const [adminEmailInput, setAdminEmailInput] = useState("");
  const [adminPassInput, setAdminPassInput] = useState("");
  const [credsSaved, setCredsSaved] = useState("");
  const [verifiedAdminRole, setVerifiedAdminRole] = useState<"operations_admin" | "super_admin">(
    session?.adminRole || "super_admin"
  );
  const [slaMetrics, setSlaMetrics] = useState<SlaMetrics | null>(null);
  const [commissionConfig, setCommissionConfig] = useState<CommissionConfig | null>(null);
  const [disputes, setDisputes] = useState<DisputeRecord[]>([]);
  const [escrowOverrides, setEscrowOverrides] = useState<EscrowOverrideRecord[]>([]);
  const [policyExceptions, setPolicyExceptions] = useState<PolicyExceptionRecord[]>([]);
  const [loadingGovernance, setLoadingGovernance] = useState(false);

  const adminAuthHeaders: Record<string, string> = {
    ...(session?.id ? { "x-admin-id": session.id } : {}),
    ...(session?.email ? { "x-admin-email": session.email } : {}),
  };

  const loadGovernanceData = async () => {
    if (!session?.id && !session?.email) return;
    setLoadingGovernance(true);
    try {
      const res = await fetch("/api/admin-governance", {
        cache: "no-store",
        headers: adminAuthHeaders,
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.ok) {
        if (data.admin?.adminRole) setVerifiedAdminRole(data.admin.adminRole);
        if (data.slaMetrics) setSlaMetrics(data.slaMetrics);
        if (data.commissionConfig) setCommissionConfig(data.commissionConfig);
        if (Array.isArray(data.disputes)) setDisputes(data.disputes);
        if (Array.isArray(data.escrowOverrides)) setEscrowOverrides(data.escrowOverrides);
        if (Array.isArray(data.policyExceptions)) setPolicyExceptions(data.policyExceptions);
      }
    } catch {
      // ignore
    } finally {
      setLoadingGovernance(false);
    }
  };

  useEffect(() => {
    if (session?.adminRole) {
      setVerifiedAdminRole(session.adminRole);
    }
  }, [session?.adminRole]);

  useEffect(() => {
    const checkAuth = () => {
      const hasLocal =
        typeof window !== "undefined" &&
        localStorage.getItem("decoration_admin_auth") === "true";
      const hasCookie =
        typeof document !== "undefined" &&
        document.cookie.includes("decoration_admin_auth=true");
      const isAuthed = hasLocal || hasCookie;
      setAuthorized(isAuthed);
      if (isAuthed) {
        refreshStore();
        loadGovernanceData();
      }
    };

    checkAuth();

    const handlePageShow = (event: PageTransitionEvent) => {
      if (event.persisted) checkAuth();
    };
    window.addEventListener("pageshow", handlePageShow);
    return () => window.removeEventListener("pageshow", handlePageShow);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const mapBookingsToRows = (list: typeof bookingsList): AdminBookingRow[] =>
    list.map((b) => ({
      id: b.id,
      event: b.eventTitle || "Event Decoration",
      category: b.category || "",
      client: b.customerName || "Customer",
      clientEmail: b.customerEmail || "",
      clientPhone: b.customerPhone || "",
      venue: b.venue || "",
      decorator: b.decoratorName || "Studio",
      date: b.eventDate || b.date || "",
      amount: Number(b.totalAmount) || 0,
      status:
        b.status === "Setup In Progress" || b.status === "Completed"
          ? b.status
          : "Confirmed",
    }));

  const loadAdminBookings = async () => {
    setLoadingBookings(true);
    try {
      const res = await fetch("/api/bookings", { cache: "no-store" });
      const data = await res.json();
      if (data.ok && Array.isArray(data.bookings)) {
        setBookings(mapBookingsToRows(data.bookings));
      }
    } catch {
      if (bookingsList.length > 0) {
        setBookings(mapBookingsToRows(bookingsList));
      }
    } finally {
      setLoadingBookings(false);
    }
  };

  useEffect(() => {
    if (authorized && activeTab === "verify-kyc") {
      refreshStore();
    }
    if (authorized && activeTab === "monitor-bookings") {
      loadAdminBookings();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authorized, activeTab]);

  useEffect(() => {
    if (bookingsList.length > 0 && bookings.length === 0) {
      setBookings(mapBookingsToRows(bookingsList));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bookingsList]);

  const handleLogout = () => {
    if (typeof window !== "undefined") {
      localStorage.removeItem("decoration_admin_auth");
      localStorage.removeItem("decoration_admin_email");
      localStorage.removeItem("decoration_session_v1");
      document.cookie = "decoration_admin_auth=; path=/; max-age=0";
      window.location.assign("/");
      return;
    }
    router.push("/");
  };

  const handleCreateCategoryPhotoUpload = async (
    tag: string,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    const uploaded: string[] = [];
    for (const file of Array.from(files)) {
      const shortUrl = await uploadFileToShortPath(file);
      if (shortUrl) uploaded.push(shortUrl);
    }
    if (uploaded.length > 0) {
      setCategoryPhotos((prev) => ({
        ...prev,
        [tag]: [...(prev[tag] || []), ...uploaded].slice(0, 4),
      }));
      setPreviousPhotos((prev) => [...prev, ...uploaded].slice(0, 12));
    }
    e.target.value = "";
  };

  const removeCreateCategoryPhoto = (tag: string, idx: number) => {
    const targetUrl = (categoryPhotos[tag] || [])[idx];
    setCategoryPhotos((prev) => ({
      ...prev,
      [tag]: (prev[tag] || []).filter((_, i) => i !== idx),
    }));
    if (targetUrl) {
      setPreviousPhotos((prev) => prev.filter((url) => url !== targetUrl));
    }
  };

  const handleCreateDecorator = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateDecError("");
    if (!gstCertFile || !panCardFile || !aadhaarCardFile) {
      setCreateDecError("Please upload GST Certificate, PAN Card, and Aadhaar Card.");
      return;
    }
    if (previousPhotos.length === 0) {
      setCreateDecError("Please upload at least one category decoration photo.");
      return;
    }
    setCreatingDec(true);
    try {
      const created = await registerDecorator({
        studioName: studioName.trim(),
        ownerName: ownerName.trim(),
        email: decEmail.trim(),
        password: decPassword,
        phone: decPhone.trim(),
        city: decCity.trim(),
        businessDetails: decBusinessDetails.trim(),
        profileImage,
        gst: gst.trim(),
        pan: pan.trim(),
        aadhaar: aadhaar.trim(),
        gstCertFile,
        gstCertData,
        panCardFile,
        panCardData,
        aadhaarCardFile,
        aadhaarCardData,
        bankName: bankName.trim(),
        bankAccountName: bankAccountName.trim(),
        bankAccountNumber: bankAccountNumber.trim(),
        ifsc: ifsc.trim(),
        categoryPhotos,
        previousPhotos,
      });
      // Keep admin session active after creating decorator
      if (typeof window !== "undefined") {
        localStorage.setItem("decoration_admin_auth", "true");
      }
      setStudioName("");
      setOwnerName("");
      setDecEmail("");
      setDecPassword("");
      setDecPhone("");
      setDecCity("");
      setDecBusinessDetails("");
      setProfileImage("");
      setGst("");
      setPan("");
      setAadhaar("");
      setGstCertFile("");
      setGstCertData("");
      setPanCardFile("");
      setPanCardData("");
      setAadhaarCardFile("");
      setAadhaarCardData("");
      setBankName("");
      setBankAccountName("");
      setBankAccountNumber("");
      setIfsc("");
      setCategoryPhotos({});
      setPreviousPhotos([]);
      setCreateDecStep(1);
      setCreatedSuccessStudio(created.studioName);
      setCreatedNotice(`${created.studioName} has been registered successfully.`);
      setTimeout(() => setCreatedNotice(""), 5000);
    } catch (err) {
      setCreateDecError(
        err instanceof Error ? err.message : "Unable to register decorator. Please try again."
      );
    } finally {
      setCreatingDec(false);
    }
  };

  const handleNextCreateDecStep = () => {
    setCreateDecError("");
    if (createDecStep === 1) {
      if (
        !ownerName.trim() ||
        !studioName.trim() ||
        !decEmail.trim() ||
        !decPhone.trim() ||
        !decPassword.trim() ||
        !decCity.trim() ||
        !decBusinessDetails.trim()
      ) {
        setCreateDecError("Please fill in all required Basic & Studio Details before continuing.");
        return;
      }
      setCreateDecStep(2);
      return;
    }
    if (createDecStep === 2) {
      if (!gst.trim() || !pan.trim() || !aadhaar.trim()) {
        setCreateDecError("Please enter GST, PAN, and Aadhaar numbers before continuing.");
        return;
      }
      setCreateDecStep(3);
      return;
    }
    if (createDecStep === 3) {
      if (
        !bankName.trim() ||
        !bankAccountName.trim() ||
        !bankAccountNumber.trim() ||
        !ifsc.trim()
      ) {
        setCreateDecError("Please complete all Bank & Settlement details before continuing.");
        return;
      }
      setCreateDecStep(4);
    }
  };

  if (!authorized) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-[#FFF9F5] px-4 text-center">
        <p className="font-serif text-2xl font-semibold text-[#24384A]">
          Admin sign-in required
        </p>
        <a
          href="/login"
          className="rounded-full bg-[#24384A] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#1B2B3A]"
        >
          Go to Login
        </a>
      </div>
    );
  }

  const pendingKycCount = decoratorsList.filter((d) => d.status === "Pending").length;
  const pendingRefundCount = refunds.filter((r) => r.status === "Pending").length;
  const totalRevenue = bookings.reduce((sum, b) => sum + b.amount, 0);

  const isSuperAdmin = verifiedAdminRole === "super_admin";

  const ALL_SIDEBAR_ITEMS: {
    id: AdminTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
    superOnly?: boolean;
  }[] = [
    { id: "monitor-bookings", label: "Monitor Bookings", icon: BarChart3 },
    { id: "create-decorator", label: "Create Decorator", icon: UserPlus },
    {
      id: "verify-kyc",
      label: "Verify KYC & Portfolio",
      icon: ShieldCheck,
      badge: pendingKycCount,
    },
    { id: "sla-monitoring", label: "SLA Monitoring", icon: Activity },
    {
      id: "manage-users-categories",
      label: "Manage Users & Categories",
      icon: Users,
    },
    {
      id: "commission-control",
      label: "Commission Control",
      icon: Percent,
      superOnly: true,
    },
    {
      id: "dispute-settlement",
      label: "Dispute Settlement",
      icon: Gavel,
      badge: disputes.filter((d) => d.status === "Open").length,
      superOnly: true,
    },
    {
      id: "escrow-override",
      label: "Escrow Override",
      icon: Unlock,
      superOnly: true,
    },
    {
      id: "policy-exceptions",
      label: "Policy Exceptions",
      icon: FileWarning,
      superOnly: true,
    },
    {
      id: "manage-refunds",
      label: "Manage Refund Requests",
      icon: RotateCcw,
      badge: pendingRefundCount,
      superOnly: true,
    },
    { id: "account-settings", label: "Account Settings", icon: Settings },
  ];

  const SIDEBAR_ITEMS = ALL_SIDEBAR_ITEMS.filter(
    (item) => !item.superOnly || isSuperAdmin
  );

  return (
    <div className="min-h-screen bg-[#FFF9F5] lg:flex">
      {/* Left Sidebar */}
      <aside className="flex w-full flex-col justify-between bg-[#24384A] text-white lg:w-72 lg:shrink-0">
        <div className="p-6 space-y-8">
          {/* Brand */}
          <div className="flex items-center gap-2.5 border-b border-white/15 pb-5">
            <div className="h-8 w-8 rounded-xl bg-[#D99A28]" />
            <div>
              <span className="font-serif text-2xl font-semibold tracking-tight text-[#FFF9F5]">
                DecorConnect
              </span>
              <p className="text-[10px] uppercase tracking-[0.2em] text-[#D99A28]">
                {isSuperAdmin ? "Super Admin Console" : "Operations Admin"}
              </p>
            </div>
          </div>

          {/* Navigation Headings */}
          <nav className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 lg:grid-cols-1">
            {SIDEBAR_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`flex items-center justify-between rounded-xl px-3.5 py-2.5 text-left text-xs sm:text-sm font-medium transition-all cursor-pointer ${
                    isActive
                      ? "bg-[#D99A28] text-white shadow-sm"
                      : "text-white/80 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  <span className="flex items-center gap-2.5 truncate">
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {typeof item.badge === "number" && item.badge > 0 && (
                    <span
                      className={`ml-2 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        isActive
                          ? "bg-[#24384A] text-white"
                          : "bg-[#FCE8E5] text-[#24384A]"
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom Sign Out */}
        <div className="border-t border-white/15 p-5 flex items-center justify-between">
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold text-[#FFF9F5]">
              {session?.email || "admin@decoration.studio"}
            </p>
            <p className="text-[11px] text-white/60">Administrator</p>
          </div>
          <button
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 rounded-full border border-white/20 px-3 py-1.5 text-xs font-semibold text-[#FCE8E5] hover:bg-white/10 cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5 text-[#D99A28]" />
            Out
          </button>
        </div>
      </aside>

      {/* Right Content Panel */}
      <main className="flex-1 p-5 sm:p-8 lg:p-10 space-y-8 overflow-y-auto">
        {/* Section Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-5">
          <div>
            <h1 className="font-serif text-3xl font-semibold text-[#24384A]">
              {SIDEBAR_ITEMS.find((i) => i.id === activeTab)?.label}
            </h1>
            <p className="text-xs text-muted-foreground mt-1">
              Manage studio operations, approvals, analytics, and customer requests
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="rounded-full bg-[#FCE8E5] px-3.5 py-1.5 text-xs font-semibold text-[#24384A]">
              {decoratorsList.length} Studios
            </span>
            <span className="rounded-full bg-[#24384A] px-3.5 py-1.5 text-xs font-semibold text-white">
              {formatINR(totalRevenue)} Volume
            </span>
          </div>
        </div>

        {/* 1. CREATE DECORATOR */}
        {activeTab === "create-decorator" && (
          <div className="w-full overflow-hidden rounded-xl border border-gray-300 bg-white shadow-xs">
            {/* Clean Bordered Form Header */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-200 bg-white px-6 py-4">
              <div>
                <h2 className="text-base font-semibold text-[#24384A]">
                  Decorator Studio Registration Form
                </h2>
                <p className="text-xs text-gray-500 mt-0.5">
                  Official Partner Onboarding &amp; KYC Verification Entry
                </p>
              </div>
              {createdNotice && (
                <span className="rounded-md border border-emerald-200 bg-emerald-50 px-3.5 py-1.5 text-xs font-semibold text-emerald-700">
                  {createdNotice}
                </span>
              )}
            </div>

            {createdNotice && (
              <div className="mx-6 mt-5 flex items-center justify-between gap-3 rounded-md border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800">
                <span>{createdNotice}</span>
                <button
                  type="button"
                  onClick={() => setCreatedNotice("")}
                  className="text-emerald-700 hover:text-emerald-900 cursor-pointer"
                >
                  Dismiss
                </button>
              </div>
            )}

            {createDecError && (
              <div className="mx-6 mt-5 rounded-md border border-red-300 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-700">
                {createDecError}
              </div>
            )}

            <div className="px-6 pt-6 pb-4 border-b border-border bg-[#FFF9F5]/60">
              <div className="flex items-center justify-between">
                {[
                  { num: 1 as const, label: "Studio Details" },
                  { num: 2 as const, label: "KYC & Docs" },
                  { num: 3 as const, label: "Bank Details" },
                  { num: 4 as const, label: "Portfolio" },
                ].map((s, idx, arr) => {
                  const isCompleted = createDecStep > s.num;
                  const isActive = createDecStep === s.num;
                  return (
                    <div key={s.num} className="flex items-center flex-1 last:flex-none">
                      <button
                        type="button"
                        onClick={() => {
                          if (s.num <= createDecStep) {
                            setCreateDecError("");
                            setCreateDecStep(s.num);
                          }
                        }}
                        className="flex flex-col items-center gap-1.5 group cursor-pointer"
                      >
                        <span
                          className={`flex h-9 w-9 items-center justify-center rounded-full text-xs font-bold transition-all duration-300 ${
                            isCompleted
                              ? "bg-emerald-500 text-white shadow-[0_0_16px_rgba(16,185,129,0.7)] ring-2 ring-emerald-300"
                              : isActive
                              ? "bg-[#24384A] text-white ring-4 ring-[#D99A28]/30"
                              : "bg-white text-gray-400 border border-gray-300"
                          }`}
                        >
                          {isCompleted ? <Check className="h-4 w-4" /> : `S${s.num}`}
                        </span>
                        <span
                          className={`text-[11px] font-semibold whitespace-nowrap ${
                            isCompleted
                              ? "text-emerald-600"
                              : isActive
                              ? "text-[#24384A]"
                              : "text-gray-400"
                          }`}
                        >
                          Step {s.num}: {s.label}
                        </span>
                      </button>

                      {idx < arr.length - 1 && (
                        <div className="flex-1 px-2 sm:px-4 -mt-5">
                          <div
                            className={`h-1 w-full rounded-full transition-all duration-300 ${
                              createDecStep > s.num
                                ? "bg-emerald-500 shadow-[0_0_10px_rgba(16,185,129,0.65)]"
                                : "bg-gray-200"
                            }`}
                          />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            <form onSubmit={handleCreateDecorator} autoComplete="off" className="divide-y divide-gray-200">
              {/* Section 1: Basic & Studio Details */}
              {createDecStep === 1 && (
              <div className="p-6 space-y-4">
                <div className="flex items-center gap-2 border-b border-gray-200 pb-2">
                  <span className="inline-flex h-5 w-5 items-center justify-center rounded bg-[#24384A] text-[11px] font-bold text-white">
                    1
                  </span>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#24384A]">
                    Basic &amp; Studio Details
                  </h3>
                </div>

                <div className="grid gap-4 md:grid-cols-3">
                  <div className="space-y-1">
                    <label className="block text-xs font-semibold text-[#24384A]">
                      Full Name (Owner Name) <span className="text-red-600">*</span>
                    </label>
                    <input
                      type="text"
                      value={ownerName}
                      onChange={(e) => setOwnerName(e.target.value)}
                      placeholder="e.g. Priya Sundaram"
                      className="h-9 w-full rounded-md border border-gray-300 bg-white px-3 text-sm text-[#24384A] outline-none focus:border-[#24384A] focus:ring-1 focus:ring-[#24384A]/20"
                      required
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-xs font-semibold text-[#24384A]">
                      Studio / Business Name <span className="text-red-600">*</span>
                    </label>
                    <input
                      type="text"
                      value={studioName}
                      onChange={(e) => setStudioName(e.target.value)}
                      placeholder="e.g. Lotus Bloom Decor"
                      className="h-9 w-full rounded-md border border-gray-300 bg-white px-3 text-sm text-[#24384A] outline-none focus:border-[#24384A] focus:ring-1 focus:ring-[#24384A]/20"
                      required
                    />
                  </div>
                  <div className="space-y-1 sm:col-span-2">
                    <label className="block text-xs font-semibold text-[#24384A]">
                      Upload Your Image
                    </label>
                    <label className="flex cursor-pointer items-center justify-between gap-3 rounded-md border border-dashed border-gray-300 bg-[#FFF9F5]/60 px-3 py-2 transition-colors hover:border-[#D99A28]">
                      <div className="flex items-center gap-3 min-w-0">
                        {profileImage ? (
                          <img
                            src={profileImage}
                            alt="Decorator profile preview"
                            className="h-10 w-10 rounded-full object-cover border border-[#D99A28]/50 shrink-0"
                          />
                        ) : (
                          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#FCE8E5] text-[#24384A] shrink-0">
                            <Upload className="h-4 w-4" />
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="truncate text-xs font-semibold text-[#24384A]">
                            {profileImage ? "Profile image uploaded" : "Choose decorator / studio profile image"}
                          </p>
                          <p className="text-[11px] text-muted-foreground">
                            JPG, PNG, or WEBP — displayed on the decorator card &amp; profile
                          </p>
                        </div>
                      </div>
                      <span className="shrink-0 rounded-full bg-[#24384A] px-3 py-1 text-[11px] font-semibold text-white">
                        {profileImage ? "Change" : "Upload"}
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={async (e) => {
                          const f = e.target.files?.[0];
                          if (!f) return;
                          const url = await uploadFileToShortPath(f);
                          if (url) setProfileImage(url);
                        }}
                      />
                    </label>
                  </div>
                  <div className="space-y-1">
                    <label className="block text-xs font-semibold text-[#24384A]">
                      Email Address <span className="text-red-600">*</span>
                    </label>
                    <input
                      type="email"
                      name="decorator_studio_email"
                      autoComplete="off"
                      readOnly
                      onFocus={(e) => {
                        e.currentTarget.readOnly = false;
                      }}
                      value={decEmail}
                      onChange={(e) => setDecEmail(e.target.value)}
                      placeholder="studio@gmail.com"
                      className="h-9 w-full rounded-md border border-gray-300 bg-white px-3 text-sm text-[#24384A] outline-none focus:border-[#24384A] focus:ring-1 focus:ring-[#24384A]/20"
                      required
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-xs font-semibold text-[#24384A]">
                      Mobile Number <span className="text-red-600">*</span>
                    </label>
                    <input
                      type="tel"
                      value={decPhone}
                      onChange={(e) => setDecPhone(e.target.value)}
                      placeholder="+91 98400 12345"
                      className="h-9 w-full rounded-md border border-gray-300 bg-white px-3 text-sm text-[#24384A] outline-none focus:border-[#24384A] focus:ring-1 focus:ring-[#24384A]/20"
                      required
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-xs font-semibold text-[#24384A]">
                      Password <span className="text-red-600">*</span>
                    </label>
                    <input
                      type="password"
                      name="decorator_studio_password"
                      autoComplete="new-password"
                      readOnly
                      onFocus={(e) => {
                        e.currentTarget.readOnly = false;
                      }}
                      value={decPassword}
                      onChange={(e) => setDecPassword(e.target.value)}
                      placeholder="Create account password"
                      className="h-9 w-full rounded-md border border-gray-300 bg-white px-3 text-sm text-[#24384A] outline-none focus:border-[#24384A] focus:ring-1 focus:ring-[#24384A]/20"
                      required
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-xs font-semibold text-[#24384A]">
                      City <span className="text-red-600">*</span>
                    </label>
                    <input
                      type="text"
                      value={decCity}
                      onChange={(e) => setDecCity(e.target.value)}
                      placeholder="e.g. Chennai"
                      className="h-9 w-full rounded-md border border-gray-300 bg-white px-3 text-sm text-[#24384A] outline-none focus:border-[#24384A] focus:ring-1 focus:ring-[#24384A]/20"
                      required
                    />
                  </div>
                  <div className="md:col-span-3 space-y-1">
                    <label className="block text-xs font-semibold text-[#24384A]">
                      Business Details &amp; Services Offered <span className="text-red-600">*</span>
                    </label>
                    <textarea
                      rows={2}
                      value={decBusinessDetails}
                      onChange={(e) => setDecBusinessDetails(e.target.value)}
                      placeholder="Describe studio experience, team size, and specialization..."
                      className="w-full rounded-md border border-gray-300 bg-white p-2.5 text-sm text-[#24384A] outline-none focus:border-[#24384A] focus:ring-1 focus:ring-[#24384A]/20"
                      required
                    />
                  </div>
                </div>
              </div>
              )}

              {/* Section 2: KYC Numbers & Document Uploads */}
              {createDecStep === 2 && (
              <div className="p-6 space-y-4">
                <div className="flex items-center gap-2 border-b border-gray-200 pb-2">
                  <span className="inline-flex h-5 w-5 items-center justify-center rounded bg-[#24384A] text-[11px] font-bold text-white">
                    2
                  </span>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#24384A]">
                    KYC Verification &amp; Document Uploads
                  </h3>
                </div>

                <div className="grid gap-4 md:grid-cols-3">
                  <div className="space-y-2 rounded-md border border-gray-200 bg-gray-50/70 p-3.5">
                    <label className="block text-xs font-semibold text-[#24384A]">
                      GST Number <span className="text-red-600">*</span>
                    </label>
                    <input
                      type="text"
                      value={gst}
                      onChange={(e) => setGst(e.target.value)}
                      placeholder="33AABCU9603R1ZM"
                      className="h-9 w-full rounded-md border border-gray-300 bg-white px-3 text-xs font-mono text-[#24384A] outline-none focus:border-[#24384A]"
                      required
                    />
                    <label className="flex h-9 items-center justify-between gap-2 rounded-md border border-dashed border-gray-400 bg-white px-2.5 text-[11px] font-medium text-[#24384A] cursor-pointer hover:bg-gray-50">
                      <span className="flex items-center gap-1.5 truncate">
                        <Upload className="h-3.5 w-3.5 shrink-0 text-[#24384A]" />
                        <span className="truncate">{gstCertFile || "Upload GST Certificate *"}</span>
                      </span>
                      {gstCertFile && (
                        <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700">
                          Uploaded
                        </span>
                      )}
                      <input
                        type="file"
                        accept="image/*,.pdf"
                        onChange={async (e) => {
                          const f = e.target.files?.[0];
                          if (!f) return;
                          setGstCertFile(f.name);
                          setGstCertData(await uploadFileToShortPath(f));
                        }}
                        className="hidden"
                      />
                    </label>
                  </div>

                  <div className="space-y-2 rounded-md border border-gray-200 bg-gray-50/70 p-3.5">
                    <label className="block text-xs font-semibold text-[#24384A]">
                      PAN Card Number <span className="text-red-600">*</span>
                    </label>
                    <input
                      type="text"
                      value={pan}
                      onChange={(e) => setPan(e.target.value)}
                      placeholder="AABCU9603R"
                      className="h-9 w-full rounded-md border border-gray-300 bg-white px-3 text-xs font-mono text-[#24384A] outline-none focus:border-[#24384A]"
                      required
                    />
                    <label className="flex h-9 items-center justify-between gap-2 rounded-md border border-dashed border-gray-400 bg-white px-2.5 text-[11px] font-medium text-[#24384A] cursor-pointer hover:bg-gray-50">
                      <span className="flex items-center gap-1.5 truncate">
                        <Upload className="h-3.5 w-3.5 shrink-0 text-[#24384A]" />
                        <span className="truncate">{panCardFile || "Upload PAN Card *"}</span>
                      </span>
                      {panCardFile && (
                        <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700">
                          Uploaded
                        </span>
                      )}
                      <input
                        type="file"
                        accept="image/*,.pdf"
                        onChange={async (e) => {
                          const f = e.target.files?.[0];
                          if (!f) return;
                          setPanCardFile(f.name);
                          setPanCardData(await uploadFileToShortPath(f));
                        }}
                        className="hidden"
                      />
                    </label>
                  </div>

                  <div className="space-y-2 rounded-md border border-gray-200 bg-gray-50/70 p-3.5">
                    <label className="block text-xs font-semibold text-[#24384A]">
                      Aadhaar Card Number <span className="text-red-600">*</span>
                    </label>
                    <input
                      type="text"
                      value={aadhaar}
                      onChange={(e) => setAadhaar(e.target.value)}
                      placeholder="4821 9034 7712"
                      className="h-9 w-full rounded-md border border-gray-300 bg-white px-3 text-xs font-mono text-[#24384A] outline-none focus:border-[#24384A]"
                      required
                    />
                    <label className="flex h-9 items-center justify-between gap-2 rounded-md border border-dashed border-gray-400 bg-white px-2.5 text-[11px] font-medium text-[#24384A] cursor-pointer hover:bg-gray-50">
                      <span className="flex items-center gap-1.5 truncate">
                        <Upload className="h-3.5 w-3.5 shrink-0 text-[#24384A]" />
                        <span className="truncate">{aadhaarCardFile || "Upload Aadhaar Card *"}</span>
                      </span>
                      {aadhaarCardFile && (
                        <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700">
                          Uploaded
                        </span>
                      )}
                      <input
                        type="file"
                        accept="image/*,.pdf"
                        onChange={async (e) => {
                          const f = e.target.files?.[0];
                          if (!f) return;
                          setAadhaarCardFile(f.name);
                          setAadhaarCardData(await uploadFileToShortPath(f));
                        }}
                        className="hidden"
                      />
                    </label>
                  </div>
                </div>
              </div>
              )}

              {/* Section 3: Bank & Settlement Details */}
              {createDecStep === 3 && (
              <div className="p-6 space-y-4">
                <div className="flex items-center gap-2 border-b border-gray-200 pb-2">
                  <span className="inline-flex h-5 w-5 items-center justify-center rounded bg-[#24384A] text-[11px] font-bold text-white">
                    3
                  </span>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#24384A]">
                    Bank &amp; Settlement Details
                  </h3>
                </div>

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <div className="space-y-1">
                    <label className="block text-xs font-semibold text-[#24384A]">
                      Bank Name <span className="text-red-600">*</span>
                    </label>
                    <input
                      type="text"
                      value={bankName}
                      onChange={(e) => setBankName(e.target.value)}
                      placeholder="e.g. HDFC Bank"
                      className="h-9 w-full rounded-md border border-gray-300 bg-white px-3 text-sm text-[#24384A] outline-none focus:border-[#24384A]"
                      required
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-xs font-semibold text-[#24384A]">
                      Account Holder Name <span className="text-red-600">*</span>
                    </label>
                    <input
                      type="text"
                      value={bankAccountName}
                      onChange={(e) => setBankAccountName(e.target.value)}
                      placeholder="e.g. Lotus Bloom Decor"
                      className="h-9 w-full rounded-md border border-gray-300 bg-white px-3 text-sm text-[#24384A] outline-none focus:border-[#24384A]"
                      required
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-xs font-semibold text-[#24384A]">
                      Bank Account Number <span className="text-red-600">*</span>
                    </label>
                    <input
                      type="text"
                      value={bankAccountNumber}
                      onChange={(e) => setBankAccountNumber(e.target.value)}
                      placeholder="e.g. 50100293847120"
                      className="h-9 w-full rounded-md border border-gray-300 bg-white px-3 text-sm font-mono text-[#24384A] outline-none focus:border-[#24384A]"
                      required
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-xs font-semibold text-[#24384A]">
                      IFSC Code <span className="text-red-600">*</span>
                    </label>
                    <input
                      type="text"
                      value={ifsc}
                      onChange={(e) => setIfsc(e.target.value)}
                      placeholder="e.g. HDFC0001204"
                      className="h-9 w-full rounded-md border border-gray-300 bg-white px-3 text-sm font-mono text-[#24384A] outline-none focus:border-[#24384A]"
                      required
                    />
                  </div>
                </div>
              </div>
              )}

              {/* Section 4: Category Portfolio Photos */}
              {createDecStep === 4 && (
              <div className="p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-200 pb-2">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex h-5 w-5 items-center justify-center rounded bg-[#24384A] text-[11px] font-bold text-white">
                      4
                    </span>
                    <h3 className="text-xs font-bold uppercase tracking-wider text-[#24384A]">
                      Category Portfolio Photos
                    </h3>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={selectedPortfolioTag}
                      onChange={(e) => setSelectedPortfolioTag(e.target.value)}
                      className="h-9 rounded-md border border-gray-300 bg-white px-3 text-xs font-medium text-[#24384A] outline-none focus:border-[#24384A]"
                    >
                      <option value="Wedding Decoration">Wedding Decoration</option>
                      <option value="Birthday Decoration">Birthday Decoration</option>
                      <option value="Haldi Decoration">Haldi Decoration</option>
                      <option value="Corporate Decoration">Corporate Decoration</option>
                    </select>

                    <label className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-md border border-[#24384A] bg-[#24384A] px-3.5 text-xs font-semibold text-white hover:bg-[#1B2B3A]">
                      <ImagePlus className="h-3.5 w-3.5" />
                      Upload {selectedPortfolioTag}
                      <input
                        type="file"
                        multiple
                        accept="image/*"
                        onChange={(e) => handleCreateCategoryPhotoUpload(selectedPortfolioTag, e)}
                        className="hidden"
                      />
                    </label>
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {[
                    "Wedding Decoration",
                    "Birthday Decoration",
                    "Haldi Decoration",
                    "Corporate Decoration",
                  ].map((tag) => {
                    const imgs = categoryPhotos[tag] || [];
                    const isUploaded = imgs.length > 0;
                    return (
                      <div
                        key={tag}
                        className="rounded-md border border-gray-200 bg-gray-50/70 p-3 text-xs space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-[#24384A] truncate">{tag}</span>
                          {isUploaded ? (
                            <span className="shrink-0 rounded bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                              Uploaded ({imgs.length})
                            </span>
                          ) : (
                            <span className="shrink-0 text-[10px] text-gray-500">Pending</span>
                          )}
                        </div>
                        {isUploaded && (
                          <div className="flex flex-wrap gap-2">
                            {imgs.map((src, i) => (
                              <div key={i} className="relative group">
                                <img
                                  src={src}
                                  alt={`${tag} ${i + 1}`}
                                  className="h-12 w-12 rounded border border-gray-300 object-cover"
                                />
                                <button
                                  type="button"
                                  onClick={() => removeCreateCategoryPhoto(tag, i)}
                                  aria-label={`Remove ${tag} photo ${i + 1}`}
                                  className="absolute -top-1.5 -right-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-red-600 text-white shadow-xs hover:bg-red-700 cursor-pointer"
                                >
                                  <Trash2 className="h-2.5 w-2.5" />
                                </button>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
              )}

              {/* Official Form Action Footer */}
              <div className="flex flex-wrap items-center justify-between gap-3 bg-gray-50 px-6 py-4">
                <p className="text-[11px] text-gray-500">
                  Step {createDecStep} of 4 • Fields marked with{" "}
                  <span className="font-semibold text-red-600">*</span> are mandatory.
                </p>
                <div className="flex items-center gap-2.5">
                  {createDecStep > 1 && (
                    <button
                      type="button"
                      onClick={() => {
                        setCreateDecError("");
                        setCreateDecStep((prev) => (prev > 1 ? ((prev - 1) as 1 | 2 | 3 | 4) : prev));
                      }}
                      className="rounded-md border border-gray-300 bg-white px-4 py-2.5 text-xs font-semibold text-[#24384A] hover:bg-gray-100 cursor-pointer transition"
                    >
                      Back
                    </button>
                  )}
                  {createDecStep < 4 ? (
                    <button
                      type="button"
                      onClick={handleNextCreateDecStep}
                      className="rounded-md bg-[#D99A28] px-6 py-2.5 text-xs font-semibold uppercase tracking-wide text-white hover:brightness-105 cursor-pointer transition"
                    >
                      Next Step →
                    </button>
                  ) : (
                    <button
                      type="submit"
                      disabled={creatingDec}
                      className="rounded-md bg-emerald-600 px-6 py-2.5 text-xs font-semibold uppercase tracking-wide text-white shadow-[0_0_14px_rgba(16,185,129,0.45)] hover:bg-emerald-700 disabled:opacity-50 cursor-pointer transition"
                    >
                      {creatingDec ? "Submitting..." : "Submit & Create Decorator"}
                    </button>
                  )}
                </div>
              </div>
            </form>
          </div>
        )}

        {/* 2. MONITOR BOOKINGS (Database Bookings, No Bar Chart) */}
        {activeTab === "monitor-bookings" && (() => {
          const confirmedCount = bookings.filter((b) => b.status === "Confirmed").length;
          const completedCount = bookings.filter((b) => b.status === "Completed").length;
          const q = bookingSearch.trim().toLowerCase();
          const filteredBookings = bookings.filter((b) => {
            if (bookingStatusFilter !== "All" && b.status !== bookingStatusFilter) {
              return false;
            }
            if (!q) return true;
            return (
              b.id.toLowerCase().includes(q) ||
              b.event.toLowerCase().includes(q) ||
              b.client.toLowerCase().includes(q) ||
              (b.clientEmail || "").toLowerCase().includes(q) ||
              b.decorator.toLowerCase().includes(q) ||
              (b.venue || "").toLowerCase().includes(q)
            );
          });

          return (
            <div className="space-y-6">
              {/* KPI Row */}
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-2xl border border-border bg-surface p-5 shadow-xs">
                  <p className="text-xs text-muted-foreground">Total Bookings</p>
                  <p className="font-serif text-3xl font-bold text-[#24384A] mt-1">
                    {bookings.length}
                  </p>
                </div>
                <div className="rounded-2xl border border-border bg-surface p-5 shadow-xs">
                  <p className="text-xs text-muted-foreground">Confirmed</p>
                  <p className="font-serif text-3xl font-bold text-[#24384A] mt-1">
                    {confirmedCount}
                  </p>
                </div>
                <div className="rounded-2xl border border-border bg-surface p-5 shadow-xs">
                  <p className="text-xs text-muted-foreground">Completed</p>
                  <p className="font-serif text-3xl font-bold text-[#D99A28] mt-1">
                    {completedCount}
                  </p>
                </div>
                <div className="rounded-2xl bg-[#24384A] p-5 text-white shadow-xs">
                  <p className="text-xs text-white/75 flex items-center justify-between">
                    Booking Volume <IndianRupee className="h-4 w-4 text-[#D99A28]" />
                  </p>
                  <p className="font-serif text-3xl font-bold text-[#FCE8E5] mt-1">
                    {formatINR(totalRevenue)}
                  </p>
                </div>
              </div>

              {/* Bookings Table */}
              <div className="overflow-hidden rounded-2xl border border-border bg-surface shadow-xs">
                <div className="border-b border-border px-4 sm:px-6 py-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="font-semibold text-base text-[#24384A]">
                        Customer Bookings
                      </h2>
                      <p className="text-xs text-muted-foreground">
                        Live booking records stored in MongoDB
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="rounded-full bg-[#FCE8E5] px-3 py-1 text-xs font-semibold text-[#24384A]">
                        {filteredBookings.length} {filteredBookings.length === 1 ? "booking" : "bookings"}
                      </span>
                      <button
                        type="button"
                        onClick={loadAdminBookings}
                        disabled={loadingBookings}
                        className="inline-flex items-center gap-1.5 rounded-full border border-border bg-white px-3 py-1.5 text-xs font-semibold text-[#24384A] hover:bg-[#FFF9F5] cursor-pointer disabled:opacity-60"
                      >
                        <RefreshCw className={`h-3.5 w-3.5 ${loadingBookings ? "animate-spin" : ""}`} />
                        Refresh
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="relative w-full sm:max-w-xs">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                      <input
                        type="text"
                        value={bookingSearch}
                        onChange={(e) => setBookingSearch(e.target.value)}
                        placeholder="Search ID, event, customer, decorator..."
                        className="h-9 w-full rounded-xl border border-border bg-white pl-8 pr-3 text-xs outline-none focus:border-[#D99A28]"
                      />
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {(["All", "Confirmed", "Setup In Progress", "Completed"] as const).map((st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => setBookingStatusFilter(st)}
                          className={`rounded-full px-3 py-1 text-xs font-semibold transition cursor-pointer ${
                            bookingStatusFilter === st
                              ? "bg-[#24384A] text-white"
                              : "bg-[#FFF9F5] text-[#24384A] border border-border hover:border-[#D99A28]"
                          }`}
                        >
                          {st}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {loadingBookings && bookings.length === 0 ? (
                  <div className="p-8 text-center text-xs text-muted-foreground">
                    Loading bookings from database...
                  </div>
                ) : filteredBookings.length === 0 ? (
                  <div className="p-8 text-center text-xs text-muted-foreground">
                    No bookings found.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="bg-[#FFF9F5] text-xs uppercase tracking-wider text-muted-foreground">
                        <tr>
                          <th className="px-5 py-3.5 font-semibold">ID</th>
                          <th className="px-5 py-3.5 font-semibold">Event / Package</th>
                          <th className="px-5 py-3.5 font-semibold">Customer</th>
                          <th className="px-5 py-3.5 font-semibold">Decorator</th>
                          <th className="px-5 py-3.5 font-semibold">Date &amp; Venue</th>
                          <th className="px-5 py-3.5 font-semibold">Amount</th>
                          <th className="px-5 py-3.5 font-semibold">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {filteredBookings.map((row) => (
                          <tr key={row.id} className="hover:bg-[#FFF9F5]/70">
                            <td className="px-5 py-4 font-mono text-xs font-semibold text-[#24384A]">
                              {row.id}
                            </td>
                            <td className="px-5 py-4">
                              <p className="font-semibold text-[#24384A]">{row.event}</p>
                              {row.category && (
                                <span className="text-[11px] capitalize text-muted-foreground">
                                  {row.category}
                                </span>
                              )}
                            </td>
                            <td className="px-5 py-4">
                              <p className="font-medium text-[#24384A]">{row.client}</p>
                              {(row.clientPhone || row.clientEmail) && (
                                <p className="text-[11px] text-muted-foreground">
                                  {row.clientPhone || row.clientEmail}
                                </p>
                              )}
                            </td>
                            <td className="px-5 py-4 text-[#24384A]">{row.decorator}</td>
                            <td className="px-5 py-4">
                              <p className="text-xs font-medium text-[#24384A]">{row.date || "—"}</p>
                              {row.venue && (
                                <p className="text-[11px] text-muted-foreground">{row.venue}</p>
                              )}
                            </td>
                            <td className="px-5 py-4 font-semibold text-[#D99A28]">
                              {formatINR(row.amount)}
                            </td>
                            <td className="px-5 py-4">
                              <select
                                value={row.status}
                                onChange={(e) => {
                                  const nextStatus = e.target.value as AdminBookingRow["status"];
                                  setBookings((prev) =>
                                    prev.map((b) =>
                                      b.id === row.id ? { ...b, status: nextStatus } : b
                                    )
                                  );
                                  updateBookingStatus(row.id, nextStatus);
                                }}
                                className="rounded-full border border-border bg-[#FCE8E5]/70 px-3 py-1 text-xs font-semibold text-[#24384A] outline-none cursor-pointer"
                              >
                                <option value="Confirmed">Confirmed</option>
                                <option value="Setup In Progress">Setup In Progress</option>
                                <option value="Completed">Completed</option>
                              </select>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          );
        })()}

        {/* 3. VERIFY KYC DOCUMENTS */}
        {activeTab === "verify-kyc" && (() => {
          const counts = {
            All: decoratorsList.length,
            Pending: decoratorsList.filter((d) => d.status === "Pending").length,
            Approved: decoratorsList.filter((d) => d.status === "Approved").length,
            Rejected: decoratorsList.filter((d) => d.status === "Rejected").length,
          };
          const query = kycSearch.trim().toLowerCase();
          const filteredDecorators = decoratorsList.filter((dec) => {
            if (kycStatusFilter !== "All" && dec.status !== kycStatusFilter) {
              return false;
            }
            if (!query) return true;
            return (
              dec.studioName.toLowerCase().includes(query) ||
              dec.ownerName.toLowerCase().includes(query) ||
              dec.city.toLowerCase().includes(query) ||
              dec.email.toLowerCase().includes(query) ||
              dec.gst.toLowerCase().includes(query) ||
              dec.pan.toLowerCase().includes(query)
            );
          });

          return (
            <div className="space-y-5">
              {/* Filter & Sync Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-surface p-4 shadow-xs">
                <div className="flex flex-wrap items-center gap-2">
                  {(["All", "Pending", "Approved", "Rejected"] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setKycStatusFilter(st)}
                      className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                        kycStatusFilter === st
                          ? "bg-[#24384A] text-white"
                          : "bg-[#FFF9F5] text-[#24384A] border border-border hover:bg-[#FCE8E5]"
                      }`}
                    >
                      {st} ({counts[st]})
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                    <input
                      type="text"
                      value={kycSearch}
                      onChange={(e) => setKycSearch(e.target.value)}
                      placeholder="Search studio, owner, GST, city..."
                      className="h-9 w-56 sm:w-64 rounded-full border border-border bg-[#FFF9F5] pl-8 pr-3 text-xs outline-none focus:border-[#D99A28]"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      setSyncingKyc(true);
                      await refreshStore();
                      setSyncingKyc(false);
                    }}
                    disabled={syncingKyc}
                    className="inline-flex h-9 items-center gap-1.5 rounded-full border border-border bg-white px-3.5 text-xs font-semibold text-[#24384A] hover:bg-[#FCE8E5] disabled:opacity-50 cursor-pointer"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${syncingKyc ? "animate-spin" : ""}`} />
                    {syncingKyc ? "Syncing..." : "Sync DB"}
                  </button>
                </div>
              </div>

              {filteredDecorators.length === 0 ? (
                <div className="rounded-2xl border border-border bg-surface p-10 text-center text-sm text-muted-foreground">
                  No decorator registrations match the current filter.
                </div>
              ) : (
                <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
                  {filteredDecorators.map((dec) => {
                    const hasGstDoc = Boolean(dec.gstCertData || dec.gstCertFile);
                    const hasPanDoc = Boolean(dec.panCardData || dec.panCardFile);
                    const hasAadhaarDoc = Boolean(dec.aadhaarCardData || dec.aadhaarCardFile);
                    const decPackages = packages.filter((p) => p.decoratorId === dec.id);

                    return (
                      <div
                        key={dec.id}
                        className="flex flex-col overflow-hidden rounded-2xl border border-border bg-white shadow-xs transition hover:shadow-md"
                      >
                        <div className="flex flex-1 flex-col p-4 space-y-3.5">
                          {/* Card Header */}
                          <div className="flex items-start justify-between gap-2.5">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#24384A] text-xs font-bold text-[#D99A28]">
                                {dec.studioName?.charAt(0)?.toUpperCase() || "D"}
                              </div>
                              <div className="min-w-0">
                                <h3 className="font-serif font-semibold text-sm text-[#24384A] truncate">
                                  {dec.studioName}
                                </h3>
                                <p className="text-[11px] text-muted-foreground truncate">
                                  {dec.ownerName} • {dec.city}
                                </p>
                              </div>
                            </div>
                            <span
                              className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                                dec.status === "Approved"
                                  ? "bg-emerald-100 text-emerald-700 border border-emerald-200"
                                  : dec.status === "Rejected"
                                  ? "bg-red-100 text-red-700 border border-red-200"
                                  : "bg-[#24384A] text-white"
                              }`}
                            >
                              {dec.status}
                            </span>
                          </div>

                          {/* Published Packages by this Decorator */}
                          <div className="rounded-xl border border-border bg-[#FFF9F5] p-3 space-y-2">
                            <div className="flex items-center justify-between">
                              <span className="text-[10px] font-semibold uppercase tracking-wide text-[#24384A]/75">
                                Published Packages
                              </span>
                              <span className="rounded-full bg-[#FCE8E5] px-2 py-0.5 text-[10px] font-semibold text-[#24384A]">
                                {decPackages.length}
                              </span>
                            </div>
                            {decPackages.length === 0 ? (
                              <p className="text-[11px] text-muted-foreground">
                                No packages published yet.
                              </p>
                            ) : (
                              <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                                {decPackages.map((pkg) => (
                                  <div
                                    key={pkg.id}
                                    className="flex items-center justify-between gap-2 rounded-lg border border-border bg-white p-1.5 text-[11px]"
                                  >
                                    <div className="flex items-center gap-2 min-w-0">
                                      <img
                                        src={pkg.image || "/images/hero-floral.jpg"}
                                        alt={pkg.title}
                                        className="h-8 w-10 shrink-0 rounded object-cover bg-[#FCE8E5]"
                                      />
                                      <div className="min-w-0">
                                        <p className="font-semibold text-[#24384A] truncate">
                                          {pkg.title}
                                        </p>
                                        <p className="text-[10px] text-muted-foreground capitalize truncate">
                                          {pkg.category}
                                        </p>
                                      </div>
                                    </div>
                                    <span className="font-bold text-[#D99A28] shrink-0">
                                      {formatINR(pkg.price)}
                                    </span>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>

                          {/* Neat 2-Column Details Grid */}
                          <div className="grid grid-cols-2 gap-x-3 gap-y-2 rounded-xl border border-border bg-[#FFF9F5] p-3 text-[11px]">
                            <div className="min-w-0">
                              <span className="text-[10px] uppercase tracking-wide text-muted-foreground block">
                                Name
                              </span>
                              <span className="font-semibold text-[#24384A] truncate block">
                                {dec.ownerName}
                              </span>
                            </div>
                            <div className="min-w-0">
                              <span className="text-[10px] uppercase tracking-wide text-muted-foreground block">
                                Store Name
                              </span>
                              <span className="font-semibold text-[#24384A] truncate block">
                                {dec.studioName}
                              </span>
                            </div>
                            <div className="min-w-0">
                              <span className="text-[10px] uppercase tracking-wide text-muted-foreground block">
                                Email
                              </span>
                              <span className="font-medium text-[#24384A] truncate block">
                                {dec.email}
                              </span>
                            </div>
                            <div className="min-w-0">
                              <span className="text-[10px] uppercase tracking-wide text-muted-foreground block">
                                Password
                              </span>
                              <div className="flex items-center justify-between gap-1">
                                <span className="font-mono font-medium text-[#24384A] truncate">
                                  {revealedPasswords[dec.id] ? dec.password || "—" : "••••••••"}
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setRevealedPasswords((prev) => ({
                                      ...prev,
                                      [dec.id]: !prev[dec.id],
                                    }))
                                  }
                                  className="text-[10px] font-semibold text-[#D99A28] hover:underline cursor-pointer shrink-0"
                                >
                                  {revealedPasswords[dec.id] ? "Hide" : "Show"}
                                </button>
                              </div>
                            </div>
                            <div className="min-w-0">
                              <span className="text-[10px] uppercase tracking-wide text-muted-foreground block">
                                Phone
                              </span>
                              <span className="font-medium text-[#24384A] truncate block">
                                {dec.phone}
                              </span>
                            </div>
                            <div className="min-w-0">
                              <span className="text-[10px] uppercase tracking-wide text-muted-foreground block">
                                City
                              </span>
                              <span className="font-medium text-[#24384A] truncate block">
                                {dec.city}
                              </span>
                            </div>
                            <div className="min-w-0">
                              <span className="text-[10px] uppercase tracking-wide text-muted-foreground block">
                                GST
                              </span>
                              <span className="font-mono font-medium text-[#24384A] truncate block">
                                {dec.gst || "—"}
                              </span>
                            </div>
                            <div className="min-w-0">
                              <span className="text-[10px] uppercase tracking-wide text-muted-foreground block">
                                PAN
                              </span>
                              <span className="font-mono font-medium text-[#24384A] truncate block">
                                {dec.pan || "—"}
                              </span>
                            </div>
                            <div className="min-w-0">
                              <span className="text-[10px] uppercase tracking-wide text-muted-foreground block">
                                Aadhaar
                              </span>
                              <span className="font-mono font-medium text-[#24384A] truncate block">
                                {dec.aadhaar || "—"}
                              </span>
                            </div>
                            <div className="min-w-0">
                              <span className="text-[10px] uppercase tracking-wide text-muted-foreground block">
                                Bank
                              </span>
                              <span className="font-medium text-[#24384A] truncate block">
                                {dec.bankName || "—"}
                              </span>
                            </div>
                            <div className="min-w-0">
                              <span className="text-[10px] uppercase tracking-wide text-muted-foreground block">
                                IFSC
                              </span>
                              <span className="font-mono font-medium text-[#24384A] truncate block">
                                {dec.ifsc || "—"}
                              </span>
                            </div>
                            <div className="min-w-0">
                              <span className="text-[10px] uppercase tracking-wide text-muted-foreground block">
                                Account
                              </span>
                              <span className="font-medium text-[#24384A] truncate block">
                                {dec.bankAccountNumber || "—"}
                              </span>
                            </div>
                          </div>

                        {/* Structured Document & Portfolio Action Rows */}
                        <div className="divide-y divide-border rounded-xl border border-border bg-[#FFF9F5] text-xs">
                          <div className="flex items-center justify-between gap-2 px-3 py-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <span
                                className={`h-2 w-2 rounded-full shrink-0 ${
                                  hasGstDoc ? "bg-emerald-500" : "bg-gray-300"
                                }`}
                              />
                              <span className="font-semibold text-[#24384A]">GST</span>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                setKycModalFocus("gst");
                                setSelectedKycDecoratorId(dec.id);
                              }}
                              className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#24384A]/20 bg-white px-3 py-1 text-[11px] font-semibold text-[#24384A] hover:bg-[#24384A] hover:text-white transition cursor-pointer"
                            >
                              <Eye className="h-3 w-3" /> View Documents
                            </button>
                          </div>

                          <div className="flex items-center justify-between gap-2 px-3 py-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <span
                                className={`h-2 w-2 rounded-full shrink-0 ${
                                  hasPanDoc ? "bg-emerald-500" : "bg-gray-300"
                                }`}
                              />
                              <span className="font-semibold text-[#24384A]">PAN Card</span>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                setKycModalFocus("pan");
                                setSelectedKycDecoratorId(dec.id);
                              }}
                              className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#24384A]/20 bg-white px-3 py-1 text-[11px] font-semibold text-[#24384A] hover:bg-[#24384A] hover:text-white transition cursor-pointer"
                            >
                              <Eye className="h-3 w-3" /> View Documents
                            </button>
                          </div>

                          <div className="flex items-center justify-between gap-2 px-3 py-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <span
                                className={`h-2 w-2 rounded-full shrink-0 ${
                                  hasAadhaarDoc ? "bg-emerald-500" : "bg-gray-300"
                                }`}
                              />
                              <span className="font-semibold text-[#24384A]">Aadhaar Doc</span>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                setKycModalFocus("aadhaar");
                                setSelectedKycDecoratorId(dec.id);
                              }}
                              className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#24384A]/20 bg-white px-3 py-1 text-[11px] font-semibold text-[#24384A] hover:bg-[#24384A] hover:text-white transition cursor-pointer"
                            >
                              <Eye className="h-3 w-3" /> View Documents
                            </button>
                          </div>

                          <div className="flex items-center justify-between gap-2 px-3 py-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <span
                                className={`h-2 w-2 rounded-full shrink-0 ${
                                  dec.previousPhotos.length > 0 ? "bg-emerald-500" : "bg-gray-300"
                                }`}
                              />
                              <span className="font-semibold text-[#24384A]">Portfolio</span>
                              <span className="text-[11px] text-muted-foreground">
                                {dec.previousPhotos.length} photos
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                setKycModalFocus("portfolio");
                                setSelectedKycDecoratorId(dec.id);
                              }}
                              className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#24384A]/20 bg-white px-3 py-1 text-[11px] font-semibold text-[#24384A] hover:bg-[#24384A] hover:text-white transition cursor-pointer"
                            >
                              <Eye className="h-3 w-3" /> View Image
                            </button>
                          </div>
                        </div>

                        {dec.previousPhotos.length > 0 && (
                          <div className="flex gap-2 overflow-x-auto">
                            {dec.previousPhotos.slice(0, 5).map((src, i) => (
                              <button
                                key={`${src}-${i}`}
                                type="button"
                                onClick={() => {
                                  setKycModalFocus("portfolio");
                                  setSelectedKycDecoratorId(dec.id);
                                }}
                                className="shrink-0 cursor-pointer"
                                title="Click to view portfolio images"
                              >
                                <img
                                  src={src}
                                  alt="Previous work"
                                  className="h-14 w-18 rounded-lg border border-border object-cover hover:opacity-90"
                                />
                              </button>
                            ))}
                          </div>
                        )}

                        {dec.reviewNote && (
                          <p className="rounded-xl border border-border bg-[#FFF9F5] px-3 py-2 text-[11px] text-muted-foreground">
                            <span className="font-semibold text-[#24384A]">Admin Note:</span>{" "}
                            {dec.reviewNote}
                          </p>
                        )}

                        <div className="mt-auto flex items-center gap-2 pt-2 border-t border-border/60">
                          <button
                            onClick={() => approveDecorator(dec.id, "Approved")}
                            disabled={dec.status === "Approved"}
                            className={`inline-flex flex-1 items-center justify-center gap-1 rounded-full py-2 text-xs font-semibold text-white transition cursor-pointer ${
                              dec.status === "Approved"
                                ? "bg-emerald-600 opacity-95"
                                : "bg-emerald-600 hover:bg-emerald-700"
                            }`}
                          >
                            <Check className="h-3.5 w-3.5" />
                            {dec.status === "Approved" ? "Approved" : "Approve"}
                          </button>
                          <button
                            onClick={() => approveDecorator(dec.id, "Rejected")}
                            disabled={dec.status === "Rejected"}
                            className={`inline-flex flex-1 items-center justify-center gap-1 rounded-full py-2 text-xs font-semibold transition cursor-pointer ${
                              dec.status === "Rejected"
                                ? "bg-red-600 text-white opacity-95"
                                : "border border-red-200 bg-red-50 text-red-700 hover:bg-red-600 hover:text-white"
                            }`}
                          >
                            <X className="h-3.5 w-3.5" />
                            {dec.status === "Rejected" ? "Rejected" : "Reject"}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setDeleteConfirmTarget({
                                id: dec.id,
                                studioName: dec.studioName,
                                ownerName: dec.ownerName,
                              })
                            }
                            title="Delete Decorator & KYC Data"
                            aria-label="Delete Decorator"
                            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-red-200 bg-red-50 text-red-600 hover:bg-red-600 hover:text-white transition cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {selectedKycDecorator && (
                <DecoratorKycModal
                  decorator={selectedKycDecorator}
                  initialFocus={kycModalFocus}
                  onClose={() => {
                    setSelectedKycDecoratorId(null);
                    setKycModalFocus(undefined);
                  }}
                  onDecision={(id, status, reviewNote) =>
                    approveDecorator(id, status, reviewNote)
                  }
                  onDeleteDocument={deleteDecoratorDocument}
                  onDeletePhoto={deleteDecoratorPhoto}
                  onDeleteDecorator={(id) => deleteAccount(id, "decorator")}
                />
              )}

              {deleteConfirmTarget && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
                  <div className="w-full max-w-md rounded-3xl border border-border bg-white p-6 shadow-2xl space-y-4">
                    <div className="flex items-start gap-3">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-red-50 text-red-600 border border-red-200">
                        <Trash2 className="h-5 w-5" />
                      </div>
                      <div className="min-w-0">
                        <h3 className="font-serif text-lg font-semibold text-[#24384A]">
                          Delete Decorator Account
                        </h3>
                        <p className="mt-1 text-xs text-muted-foreground leading-relaxed">
                          Are you sure you want to permanently remove{" "}
                          <span className="font-semibold text-[#24384A]">
                            {deleteConfirmTarget.studioName}
                          </span>{" "}
                          ({deleteConfirmTarget.ownerName}) and all uploaded KYC
                          documents from the system? This action cannot be undone.
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-end gap-2.5 pt-2">
                      <button
                        type="button"
                        onClick={() => setDeleteConfirmTarget(null)}
                        className="rounded-full border border-border bg-white px-5 py-2 text-xs font-semibold text-[#24384A] hover:bg-gray-50 cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          const targetId = deleteConfirmTarget.id;
                          setDeleteConfirmTarget(null);
                          await deleteAccount(targetId, "decorator");
                        }}
                        className="inline-flex items-center gap-1.5 rounded-full bg-red-600 px-5 py-2 text-xs font-semibold text-white hover:bg-red-700 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" /> Delete Permanently
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          );
        })()}

        {/* 4. MANAGE USERS & 7 CATEGORIES */}
        {activeTab === "manage-users-categories" && (
          <div className="space-y-8">
            {/* Categories Manager (GET / POST / PUT / DELETE -> MongoDB) */}
            <div className="rounded-2xl border border-border bg-surface p-6 shadow-xs space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-semibold text-base text-[#24384A] flex items-center gap-2">
                  <FolderKanban className="h-4 w-4 text-[#D99A28]" />
                  Event Categories ({categoriesList.length})
                </h2>
              </div>

              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!newCategoryName.trim()) return;
                  await addCategory({
                    slug: newCategorySlug,
                    label: newCategoryName.trim(),
                    image: newCategoryImg,
                    active: true,
                    createdBy: "admin",
                  });
                  setNewCategoryName("");
                }}
                className="grid gap-3 sm:grid-cols-4 items-center rounded-xl border border-border bg-[#FFF9F5] p-3.5"
              >
                <input
                  type="text"
                  value={newCategoryName}
                  onChange={(e) => setNewCategoryName(e.target.value)}
                  placeholder="Category Name (e.g., Baby Shower)"
                  className="h-9 rounded-xl border border-border bg-white px-3 text-xs outline-none focus:border-[#D99A28]"
                  required
                />
                <select
                  value={newCategorySlug}
                  onChange={(e) => setNewCategorySlug(e.target.value as CategoryId)}
                  className="h-9 rounded-xl border border-border bg-white px-3 text-xs outline-none"
                >
                  <option value="wedding">Wedding</option>
                  <option value="birthday">Birthday</option>
                  <option value="haldi">Engagement / Haldi</option>
                  <option value="corporate">Corporate</option>
                  <option value="reception">Reception</option>
                </select>
                <label className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border border-border bg-white px-3 text-xs font-semibold text-[#24384A] cursor-pointer hover:bg-[#FCE8E5]">
                  <ImagePlus className="h-3.5 w-3.5 text-[#D99A28]" /> Upload Image
                  <input
                    type="file"
                    accept="image/*"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (f) setNewCategoryImg(await fileToDataUrl(f));
                    }}
                    className="hidden"
                  />
                </label>
                <button
                  type="submit"
                  className="inline-flex h-9 items-center justify-center gap-1 rounded-full bg-[#D99A28] px-4 text-xs font-semibold text-white cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" /> Create Category
                </button>
              </form>

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {categoriesList.map((cat) => (
                  <div
                    key={cat.id}
                    className="overflow-hidden rounded-xl border border-border bg-[#FFF9F5] flex items-center justify-between p-3 gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <img
                        src={cat.image}
                        alt={cat.label}
                        className="h-12 w-14 rounded-lg object-cover shrink-0"
                      />
                      <div className="min-w-0">
                        {editingCatId === cat.id ? (
                          <div className="flex items-center gap-1.5">
                            <input
                              type="text"
                              value={editCatLabel}
                              onChange={(e) => setEditCatLabel(e.target.value)}
                              className="h-7 w-28 rounded-lg border border-border bg-white px-2 text-xs outline-none"
                            />
                            <button
                              type="button"
                              onClick={async () => {
                                if (editCatLabel.trim()) {
                                  await updateCategory(cat.id, { label: editCatLabel.trim() });
                                }
                                setEditingCatId(null);
                              }}
                              className="rounded-lg bg-[#D99A28] px-2 py-1 text-[10px] font-semibold text-white cursor-pointer"
                            >
                              Save
                            </button>
                          </div>
                        ) : (
                          <>
                            <p className="truncate text-sm font-semibold text-[#24384A]">
                              {cat.label}
                            </p>
                            <p className="text-[11px] text-muted-foreground capitalize">
                              by {cat.createdBy}
                            </p>
                          </>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingCatId(cat.id);
                          setEditCatLabel(cat.label);
                        }}
                        className="rounded-full border border-border bg-white px-2 py-1 text-[10px] font-semibold text-[#24384A] hover:bg-[#FCE8E5] cursor-pointer"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => updateCategory(cat.id, { active: !cat.active })}
                        className={`rounded-full px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                          cat.active
                            ? "bg-[#FCE8E5] text-[#D99A28]"
                            : "bg-[#24384A]/15 text-[#24384A]"
                        }`}
                      >
                        {cat.active ? "Active" : "Paused"}
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteCategory(cat.id)}
                        className="p-1 text-muted-foreground hover:text-[#24384A] cursor-pointer"
                        aria-label="Delete category"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Add Decoration Image & Price inside a Category */}
            <div className="rounded-2xl border border-border bg-surface p-6 shadow-xs space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-semibold text-base text-[#24384A]">
                  Add Decoration Image & Price to Category
                </h2>
                {itemNotice && (
                  <span className="rounded-full bg-[#FCE8E5] px-3 py-1 text-xs font-semibold text-[#D99A28]">
                    {itemNotice}
                  </span>
                )}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!itemTitle.trim()) return;
                  addDecoratorPackage({
                    title: itemTitle.trim(),
                    category: itemCatSlug === "all" ? "wedding" : itemCatSlug,
                    theme: "Curated",
                    location: "Chennai",
                    price: Number(itemPrice),
                    decoratorId: "d1",
                    decoratorName: "Decoration Studio",
                    availableDates: ["2026-12-18", "2026-12-24"],
                    image: itemImg,
                    includes: ["Full Setup"],
                    setupHours: 4,
                  });
                  setItemTitle("");
                  setItemNotice("Added to Explore Now gallery (MongoDB)");
                  setTimeout(() => setItemNotice(""), 3000);
                }}
                className="grid gap-3 sm:grid-cols-5 items-center rounded-xl border border-border bg-[#FFF9F5] p-3.5"
              >
                <select
                  value={itemCatSlug}
                  onChange={(e) => setItemCatSlug(e.target.value as CategoryId)}
                  className="h-9 rounded-xl border border-border bg-white px-3 text-xs outline-none"
                >
                  {categoriesList.map((c) => (
                    <option key={c.id} value={c.slug}>
                      {c.label}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={itemTitle}
                  onChange={(e) => setItemTitle(e.target.value)}
                  placeholder="Decoration Name"
                  className="h-9 rounded-xl border border-border bg-white px-3 text-xs outline-none"
                  required
                />
                <input
                  type="number"
                  value={itemPrice}
                  onChange={(e) => setItemPrice(e.target.value)}
                  placeholder="Price (₹)"
                  className="h-9 rounded-xl border border-border bg-white px-3 text-xs outline-none"
                  required
                />
                <label className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border border-border bg-white px-3 text-xs font-semibold text-[#24384A] cursor-pointer hover:bg-[#FCE8E5]">
                  <ImagePlus className="h-3.5 w-3.5 text-[#D99A28]" /> Image
                  <input
                    type="file"
                    accept="image/*"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (f) setItemImg(await fileToDataUrl(f));
                    }}
                    className="hidden"
                  />
                </label>
                <button
                  type="submit"
                  className="h-9 rounded-full bg-[#24384A] px-4 text-xs font-semibold text-white cursor-pointer hover:bg-[#1B2B3A]"
                >
                  Add Item
                </button>
              </form>

              {/* Visible List of Created Items with Update & Delete */}
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 pt-2">
                {packages.map((pkg) => (
                  <div
                    key={pkg.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-border bg-[#FFF9F5] p-3"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <img
                        src={pkg.image}
                        alt={pkg.title}
                        className="h-12 w-14 rounded-lg object-cover shrink-0"
                      />
                      <div className="min-w-0">
                        {editingPkgId === pkg.id ? (
                          <div className="space-y-1">
                            <input
                              type="text"
                              value={editPkgTitle}
                              onChange={(e) => setEditPkgTitle(e.target.value)}
                              className="h-7 w-full rounded border border-border bg-white px-2 text-xs"
                            />
                            <input
                              type="number"
                              value={editPkgPrice}
                              onChange={(e) => setEditPkgPrice(e.target.value)}
                              className="h-7 w-full rounded border border-border bg-white px-2 text-xs"
                            />
                          </div>
                        ) : (
                          <>
                            <p className="truncate text-xs font-semibold text-[#24384A]">
                              {pkg.title}
                            </p>
                            <p className="text-[11px] text-[#D99A28] font-bold">
                              {formatINR(pkg.price)}
                            </p>
                            <p className="text-[10px] text-muted-foreground capitalize">
                              {pkg.category}
                            </p>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-col gap-1 shrink-0">
                      {editingPkgId === pkg.id ? (
                        <button
                          type="button"
                          onClick={async () => {
                            await updateDecoratorPackage(pkg.id, {
                              title: editPkgTitle.trim() || pkg.title,
                              price: Number(editPkgPrice) || pkg.price,
                            });
                            setEditingPkgId(null);
                            setItemNotice("Updated in MongoDB");
                            setTimeout(() => setItemNotice(""), 2500);
                          }}
                          className="rounded-full bg-[#D99A28] px-2.5 py-1 text-[10px] font-semibold text-white cursor-pointer"
                        >
                          Save
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingPkgId(pkg.id);
                            setEditPkgTitle(pkg.title);
                            setEditPkgPrice(String(pkg.price));
                          }}
                          className="rounded-full border border-border bg-white px-2.5 py-1 text-[10px] font-semibold text-[#24384A] hover:bg-[#FCE8E5] cursor-pointer"
                        >
                          Edit
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => deleteDecoratorPackage(pkg.id)}
                        className="rounded-full border border-border bg-white px-2.5 py-1 text-[10px] font-semibold text-[#24384A]/70 hover:text-[#D99A28] cursor-pointer"
                      >
                        Del
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Registered Customers Table */}
            <div className="overflow-hidden rounded-2xl border border-border bg-surface shadow-xs">
              <div className="border-b border-border px-6 py-4 flex items-center justify-between">
                <h2 className="font-semibold text-base text-[#24384A]">
                  Registered Customers ({customersList.length})
                </h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-[#FFF9F5] text-xs uppercase tracking-wider text-muted-foreground">
                    <tr>
                      <th className="px-6 py-3 font-semibold">Name</th>
                      <th className="px-6 py-3 font-semibold">Email</th>
                      <th className="px-6 py-3 font-semibold">Phone</th>
                      <th className="px-6 py-3 font-semibold">City</th>
                      <th className="px-6 py-3 font-semibold">Interest</th>
                      <th className="px-6 py-3 font-semibold">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {customersList.map((c) => (
                      <tr key={c.id} className="hover:bg-[#FFF9F5]/70">
                        <td className="px-6 py-3.5 font-semibold text-[#24384A]">{c.name}</td>
                        <td className="px-6 py-3.5 text-muted-foreground">{c.email}</td>
                        <td className="px-6 py-3.5 text-[#24384A]">{c.phone}</td>
                        <td className="px-6 py-3.5 text-muted-foreground">{c.city}</td>
                        <td className="px-6 py-3.5">
                          <span className="rounded-full bg-[#FCE8E5] px-2.5 py-0.5 text-xs font-semibold text-[#D99A28]">
                            {c.eventInterest}
                          </span>
                        </td>
                        <td className="px-6 py-3.5">
                          <button
                            onClick={() => deleteAccount(c.id, "customer")}
                            className="inline-flex items-center gap-1 text-xs font-medium text-[#24384A]/70 hover:text-[#D99A28] cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" /> Remove
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* 5. MANAGE REFUND REQUESTS */}
        {activeTab === "manage-refunds" && (
          <div className="overflow-hidden rounded-2xl border border-border bg-surface shadow-xs">
            <div className="border-b border-border px-6 py-4 flex items-center justify-between">
              <h2 className="font-semibold text-base text-[#24384A] flex items-center gap-2">
                <FileText className="h-4 w-4 text-[#D99A28]" />
                Refund Requests ({refunds.length})
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-[#FFF9F5] text-xs uppercase tracking-wider text-muted-foreground">
                  <tr>
                    <th className="px-6 py-3.5 font-semibold">Refund ID</th>
                    <th className="px-6 py-3.5 font-semibold">Booking</th>
                    <th className="px-6 py-3.5 font-semibold">Customer</th>
                    <th className="px-6 py-3.5 font-semibold">Reason</th>
                    <th className="px-6 py-3.5 font-semibold">Amount</th>
                    <th className="px-6 py-3.5 font-semibold">Status</th>
                    <th className="px-6 py-3.5 font-semibold">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {refunds.map((rf) => (
                    <tr key={rf.id} className="hover:bg-[#FFF9F5]/70">
                      <td className="px-6 py-4 font-semibold text-[#24384A]">{rf.id}</td>
                      <td className="px-6 py-4 text-muted-foreground">{rf.bookingId}</td>
                      <td className="px-6 py-4 font-medium text-[#24384A]">{rf.customer}</td>
                      <td className="px-6 py-4 text-muted-foreground">{rf.reason}</td>
                      <td className="px-6 py-4 font-semibold text-[#D99A28]">
                        {formatINR(rf.amount)}
                      </td>
                      <td className="px-6 py-4">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            rf.status === "Approved"
                              ? "bg-[#FCE8E5] text-[#D99A28]"
                              : rf.status === "Declined"
                              ? "bg-[#24384A]/15 text-[#24384A]"
                              : "bg-[#24384A] text-white"
                          }`}
                        >
                          {rf.status}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() =>
                              setRefunds((prev) =>
                                prev.map((r) =>
                                  r.id === rf.id ? { ...r, status: "Approved" } : r
                                )
                              )
                            }
                            disabled={rf.status === "Approved"}
                            className="rounded-full bg-[#D99A28] px-3 py-1 text-xs font-semibold text-white disabled:opacity-40 cursor-pointer"
                          >
                            Approve
                          </button>
                          <button
                            onClick={() =>
                              setRefunds((prev) =>
                                prev.map((r) =>
                                  r.id === rf.id ? { ...r, status: "Declined" } : r
                                )
                              )
                            }
                            disabled={rf.status === "Declined"}
                            className="rounded-full border border-[#24384A]/25 px-3 py-1 text-xs font-semibold text-[#24384A] disabled:opacity-40 cursor-pointer"
                          >
                            Decline
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* 6. ACCOUNT SETTINGS */}
        {/* TAB: SLA MONITORING (Operations Admin + Super Admin) */}
        {activeTab === "sla-monitoring" && (
          <SlaMonitoringPanel
            metrics={slaMetrics}
            loading={loadingGovernance}
            onRefresh={loadGovernanceData}
          />
        )}

        {/* TAB: COMMISSION CONTROL (Super Admin ONLY) */}
        {activeTab === "commission-control" && isSuperAdmin && (
          <CommissionControlPanel
            config={commissionConfig}
            headers={adminAuthHeaders}
            onUpdated={(next) => setCommissionConfig(next)}
          />
        )}

        {/* TAB: DISPUTE SETTLEMENT (Super Admin ONLY) */}
        {activeTab === "dispute-settlement" && isSuperAdmin && (
          <DisputeSettlementPanel
            disputes={disputes}
            headers={adminAuthHeaders}
            onReload={loadGovernanceData}
          />
        )}

        {/* TAB: ESCROW OVERRIDE (Super Admin ONLY) */}
        {activeTab === "escrow-override" && isSuperAdmin && (
          <EscrowOverridePanel
            overrides={escrowOverrides}
            headers={adminAuthHeaders}
            onReload={loadGovernanceData}
          />
        )}

        {/* TAB: POLICY EXCEPTIONS (Super Admin ONLY) */}
        {activeTab === "policy-exceptions" && isSuperAdmin && (
          <PolicyExceptionsPanel
            exceptions={policyExceptions}
            headers={adminAuthHeaders}
            onReload={loadGovernanceData}
          />
        )}

        {activeTab === "account-settings" && (
          <div className="max-w-xl rounded-2xl border border-border bg-surface p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-semibold text-base text-[#24384A]">
                  Admin Account Settings
                </h2>
                <p className="text-xs text-muted-foreground">
                  Current login: {session?.email || "admin@decoration.studio"}
                </p>
              </div>
              {credsSaved && (
                <span className="rounded-full bg-[#FCE8E5] px-3 py-1 text-xs font-semibold text-[#D99A28]">
                  {credsSaved}
                </span>
              )}
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await updateCredentials({
                  id: "admin-1",
                  role: "admin",
                  email: adminEmailInput || undefined,
                  password: adminPassInput || undefined,
                });
                setAdminEmailInput("");
                setAdminPassInput("");
                setCredsSaved("Credentials updated in MongoDB");
                setTimeout(() => setCredsSaved(""), 3000);
              }}
              className="space-y-3"
            >
              <input
                type="text"
                value={adminEmailInput}
                onChange={(e) => setAdminEmailInput(e.target.value)}
                placeholder="New Username / Email"
                className="h-10 w-full rounded-xl border border-border bg-[#FFF9F5] px-3 text-sm outline-none focus:border-[#D99A28]"
              />
              <input
                type="password"
                value={adminPassInput}
                onChange={(e) => setAdminPassInput(e.target.value)}
                placeholder="New Password"
                className="h-10 w-full rounded-xl border border-border bg-[#FFF9F5] px-3 text-sm outline-none focus:border-[#D99A28]"
              />
              <button
                type="submit"
                className="w-full rounded-full bg-[#24384A] py-2.5 text-sm font-semibold text-white hover:bg-[#1B2B3A] cursor-pointer"
              >
                Update Admin Login
              </button>
            </form>
          </div>
        )}
      </main>

      {/* Success! Modal after creating a decorator */}
      {createdSuccessStudio && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#24384A]/50 p-4 backdrop-blur-xs">
          <div className="relative w-full max-w-sm rounded-3xl bg-white p-8 text-center shadow-2xl space-y-5">
            <button
              type="button"
              onClick={() => setCreatedSuccessStudio(null)}
              aria-label="Close"
              className="absolute right-4 top-4 rounded-full p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-600 cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="relative mx-auto flex h-24 w-24 items-center justify-center">
              <span className="absolute -left-2 top-3 h-2.5 w-2.5 rounded-full bg-emerald-200" />
              <span className="absolute right-1 top-1 h-2 w-2 rounded-full bg-emerald-300" />
              <span className="absolute -bottom-1 left-4 h-1.5 w-1.5 rounded-full bg-emerald-200" />
              <span className="absolute right-0 bottom-4 h-2 w-2 rounded-full bg-emerald-200" />
              <div className="flex h-20 w-20 items-center justify-center rounded-full bg-gradient-to-br from-emerald-400 to-green-600 ring-8 ring-emerald-100 shadow-[0_0_24px_rgba(16,185,129,0.45)]">
                <Check className="h-10 w-10 stroke-[3] text-white" />
              </div>
            </div>

            <div className="space-y-1.5">
              <h3 className="text-2xl font-bold text-[#0F1E2E]">Success!</h3>
              <p className="text-sm text-gray-500 leading-relaxed">
                Your decorator <strong className="text-[#24384A]">{createdSuccessStudio}</strong> has been created successfully.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setCreatedSuccessStudio(null)}
              className="w-full rounded-xl bg-emerald-600 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 cursor-pointer transition"
            >
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
