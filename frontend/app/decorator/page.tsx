"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  BadgeCheck,
  Bell,
  Building2,
  CalendarDays,
  Camera,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Clock,
  Download,
  FileSpreadsheet,
  FileText,
  Inbox,
  IndianRupee,
  LayoutDashboard,
  Lock,
  LogOut,
  MapPin,
  Menu,
  PackagePlus,
  Pencil,
  Receipt,
  Save,
  ShieldCheck,
  Star,
  Trash2,
  Upload,
  User,
  X,
} from "lucide-react";
import { formatINR } from "../data/marketplace";
import { StoredBooking, useEventContext, WorkflowStage } from "../components/EventContext";

const DECORATOR_WORKFLOW_STAGES: WorkflowStage[] = [
  "Booking Confirmed",
  "Prepare Event",
  "GPS Check-in",
  "Upload Photos",
  "Customer Sign-Off",
  "Remaining 60% Payment Settlement",
  "Teardown",
];

type StepId =
  | "overview"
  | "profile"
  | "packages"
  | "calendar"
  | "inbox"
  | "quotes"
  | "booking"
  | "execution"
  | "photos"
  | "signoff"
  | "teardown"
  | "ledger"
  | "reports";

const WORKFLOW_STEPS: { id: StepId; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "profile", label: "Profile", icon: User },
  { id: "packages", label: "Packages", icon: PackagePlus },
  { id: "calendar", label: "Calendar", icon: CalendarDays },
  { id: "inbox", label: "Leads", icon: Inbox },
  { id: "quotes", label: "Quotes", icon: Receipt },
  { id: "booking", label: "Bookings", icon: Lock },
  { id: "execution", label: "Check-in", icon: MapPin },
  { id: "photos", label: "Photos", icon: Camera },
  { id: "signoff", label: "Sign-off", icon: CheckCircle2 },
  { id: "teardown", label: "Teardown", icon: ClipboardCheck },
  { id: "ledger", label: "Payouts", icon: FileText },
  { id: "reports", label: "Reports", icon: FileSpreadsheet },
];

const PACKAGE_TEMPLATES = [
  {
    title: "Minimalist Haldi Setup",
    category: "haldi",
    price: 18500,
    setupHours: 3,
    addons: "Brass Urli (+₹2,500), Marigold Garland (+₹3,000)",
    image: "https://images.unsplash.com/photo-1583939003579-730e3918a45a?auto=format&fit=crop&w=500&q=80",
  },
  {
    title: "First Birthday Balloon & Neon Backdrop",
    category: "birthday",
    price: 14500,
    setupHours: 2.5,
    addons: "Custom Neon Name (+₹3,200), Cake Plinths (+₹1,800)",
    image: "https://images.unsplash.com/photo-1530103862676-de8c9debad1d?auto=format&fit=crop&w=500&q=80",
  },
  {
    title: "Corporate Stage Styling",
    category: "corporate",
    price: 42000,
    setupHours: 5,
    addons: "LED Podium (+₹6,500), Stage Wash Lights (+₹4,500)",
    image: "https://images.unsplash.com/photo-1511578314322-379afb476865?auto=format&fit=crop&w=500&q=80",
  },
];

export default function DecoratorPartnerDashboard() {
  const router = useRouter();
  const {
    session,
    logoutUser,
    decoratorsList,
    categoriesList,
    bookingsList,
    decoratorNotifications,
    updateBookingWorkflow,
    refreshStore,
  } = useEventContext();
  const decoratorId = session?.role === "decorator" ? session.id : null;
  const activeDecProfile = decoratorId
    ? decoratorsList.find((d) => d.id === decoratorId)
    : undefined;
  const [activeStep, setActiveStep] = useState<StepId>("overview");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [showNotifs, setShowNotifs] = useState(false);
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);

  // 1. Profile & Registered Details
  const [studioName, setStudioName] = useState("");
  const [ownerName, setOwnerName] = useState("");
  const [email, setEmail] = useState("");
  const [mobile, setMobile] = useState("");
  const [city, setCity] = useState("");
  const [businessDetails, setBusinessDetails] = useState("");
  const [gstNumber, setGstNumber] = useState("");
  const [panNumber, setPanNumber] = useState("");
  const [aadhaarNumber, setAadhaarNumber] = useState("");
  const [gstCertData, setGstCertData] = useState("");
  const [panCardData, setPanCardData] = useState("");
  const [aadhaarCardData, setAadhaarCardData] = useState("");
  const [bankAccountName, setBankAccountName] = useState("");
  const [bankAccountNumber, setBankAccountNumber] = useState("");
  const [ifsc, setIfsc] = useState("");
  const [bankName, setBankName] = useState("");
  const [serviceRadiusKm, setServiceRadiusKm] = useState(25);
  const [portfolioTags, setPortfolioTags] = useState<string[]>([]);
  const [portfolioImages, setPortfolioImages] = useState<string[]>([]);
  const [kycStatus, setKycStatus] = useState<"Pending" | "Approved" | "Rejected">("Pending");
  const [reviewNote, setReviewNote] = useState("");
  const [registeredAt, setRegisteredAt] = useState("");

  // 2. Packages (no pre-filled values)
  const [packages, setPackages] = useState<
    { id: string; title: string; category: string; price: number; setupHours: number; addons: string; image: string }[]
  >([]);
  const [pkgTitle, setPkgTitle] = useState("");
  const [pkgCategory, setPkgCategory] = useState("");
  const [pkgPrice, setPkgPrice] = useState("");
  const [pkgAddons, setPkgAddons] = useState("");
  const [pkgSetupHours, setPkgSetupHours] = useState("");
  const [pkgImage, setPkgImage] = useState("");
  const [pkgImageName, setPkgImageName] = useState("");
  const [uploadingPkgImage, setUploadingPkgImage] = useState(false);
  const pkgFileInputRef = useRef<HTMLInputElement>(null);

  // 3. Calendar & Capacity
  const currentYear = new Date().getFullYear();
  const [calendarYear, setCalendarYear] = useState(currentYear);
  const [calendarMonth, setCalendarMonth] = useState(new Date().getMonth());
  const [blockedDates, setBlockedDates] = useState<string[]>(["2026-12-25"]);
  const [maxEventsPerDay, setMaxEventsPerDay] = useState(2);

  // 4. Lead Inbox (RFQs)
  type LeadRfq = {
    id: string;
    customerName: string;
    customerEmail?: string;
    customerPhone?: string;
    eventCategory?: string;
    eventType: string;
    eventDate: string;
    eventTime?: string;
    venueName?: string;
    venueAddress?: string;
    city: string;
    pincode?: string;
    distanceKm: number;
    dimensions: string;
    budget: number;
    minBudget?: number;
    maxBudget?: number;
    requirements: string;
    moodboardImages: string[];
    venueImages?: string[];
    submittedAt?: string;
    status?: string;
  };
  const [rfqs, setRfqs] = useState<LeadRfq[]>([]);
  const [selectedRfqId, setSelectedRfqId] = useState("");
  const [viewingRfq, setViewingRfq] = useState<LeadRfq | null>(null);
  const [loadingRfqs, setLoadingRfqs] = useState(false);

  // 5. Quote Builder
  const [materialCost, setMaterialCost] = useState("");
  const [labourCost, setLabourCost] = useState("");
  const [transportCost, setTransportCost] = useState("");
  const [taxRate, setTaxRate] = useState("");
  const [quoteMessage, setQuoteMessage] = useState("");
  const [submittedQuotes, setSubmittedQuotes] = useState<
    {
      id: string;
      rfqId: string;
      total: number;
      status: string;
      replyMessage?: string;
      createdAt?: string;
    }[]
  >([]);

  // 6. Booking & Contract
  const [apiStudioBookings, setApiStudioBookings] = useState<StoredBooking[]>([]);
  const studioBookings = useMemo(() => {
    if (!decoratorId) return [];
    return apiStudioBookings;
  }, [decoratorId, apiStudioBookings]);

  const bookedCountByDate = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const b of studioBookings) {
      const d = b.eventDate || b.date;
      if (d) {
        counts[d] = (counts[d] || 0) + 1;
      }
    }
    return counts;
  }, [studioBookings]);

  const totalAdvanceReceived = useMemo(
    () =>
      studioBookings.reduce(
        (sum, b) => sum + (b.advanceAmount ?? Math.round((Number(b.totalAmount) || 0) * 0.4)),
        0
      ),
    [studioBookings]
  );

  const totalPending60 = useMemo(
    () =>
      studioBookings
        .filter((b) => !b.settled60)
        .reduce((sum, b) => {
          const total = Number(b.totalAmount) || 0;
          const adv = b.advanceAmount ?? Math.round(total * 0.4);
          return sum + (b.remainingAmount ?? total - adv);
        }, 0),
    [studioBookings]
  );

  const totalSettled60 = useMemo(
    () =>
      studioBookings
        .filter((b) => b.settled60)
        .reduce((sum, b) => {
          const total = Number(b.totalAmount) || 0;
          const adv = b.advanceAmount ?? Math.round(total * 0.4);
          return sum + (b.remainingAmount ?? total - adv);
        }, 0),
    [studioBookings]
  );

  const [slotLockedUntil, setSlotLockedUntil] = useState<string | null>(null);
  const [contractGenerated, setContractGenerated] = useState(false);
  const [advancePaid, setAdvancePaid] = useState(false);
  const [bookingConfirmed, setBookingConfirmed] = useState(false);

  // 7. Pre-Event & GPS Check-in
  const [reminder48hSent, setReminder48hSent] = useState(true);
  const [gpsDistanceM, setGpsDistanceM] = useState(115);
  const [gpsCheckedInAt, setGpsCheckedInAt] = useState<string | null>(null);

  // 8. Before / After Photos
  const [beforePhotos, setBeforePhotos] = useState<{ url: string; ts: string }[]>([]);
  const [afterPhotos, setAfterPhotos] = useState<{ url: string; ts: string }[]>([]);

  // 9. Customer Sign-Off & 60% Payment
  const [customerSignedOff, setCustomerSignedOff] = useState(false);
  const [escrowReleased, setEscrowReleased] = useState(false);

  // 10. Teardown Closure
  const [propsRetrieved, setPropsRetrieved] = useState(false);
  const [teardownConfirmed, setTeardownConfirmed] = useState(false);
  const [customerRating, setCustomerRating] = useState(5);
  const [decoratorRating, setDecoratorRating] = useState(5);

  const notify = (msg: string) => {
    setStatusMsg(msg);
    setTimeout(() => setStatusMsg(null), 3500);
  };

  const applyDecoratorRecord = (dec: Record<string, unknown>) => {
    if (typeof dec.studioName === "string") setStudioName(dec.studioName);
    if (typeof dec.ownerName === "string") setOwnerName(dec.ownerName);
    if (typeof dec.email === "string") setEmail(dec.email);
    if (typeof dec.phone === "string") setMobile(dec.phone);
    if (typeof dec.city === "string") setCity(dec.city);
    if (typeof dec.businessDetails === "string") setBusinessDetails(dec.businessDetails);
    if (typeof dec.gst === "string") setGstNumber(dec.gst);
    if (typeof dec.pan === "string") setPanNumber(dec.pan);
    if (typeof dec.aadhaar === "string") setAadhaarNumber(dec.aadhaar);
    if (typeof dec.gstCertData === "string") setGstCertData(dec.gstCertData);
    if (typeof dec.panCardData === "string") setPanCardData(dec.panCardData);
    if (typeof dec.aadhaarCardData === "string") setAadhaarCardData(dec.aadhaarCardData);
    if (typeof dec.bankAccountName === "string") setBankAccountName(dec.bankAccountName);
    if (typeof dec.bankAccountNumber === "string") setBankAccountNumber(dec.bankAccountNumber);
    if (typeof dec.ifsc === "string") setIfsc(dec.ifsc);
    if (typeof dec.bankName === "string") setBankName(dec.bankName);
    if (typeof dec.serviceRadiusKm === "number") setServiceRadiusKm(dec.serviceRadiusKm);
    if (Array.isArray(dec.portfolioTags)) setPortfolioTags(dec.portfolioTags.map(String));
    if (Array.isArray(dec.previousPhotos)) setPortfolioImages(dec.previousPhotos.map(String));
    if (dec.status === "Pending" || dec.status === "Approved" || dec.status === "Rejected") {
      setKycStatus(dec.status);
    }
    if (typeof dec.reviewNote === "string") setReviewNote(dec.reviewNote);
    if (typeof dec.registeredAt === "string") setRegisteredAt(dec.registeredAt);
  };

  useEffect(() => {
    if (activeDecProfile) {
      applyDecoratorRecord(activeDecProfile as unknown as Record<string, unknown>);
    }
  }, [activeDecProfile]);

  useEffect(() => {
    if (!decoratorId) return;
    fetch(`/api/decorator-ops?decoratorId=${encodeURIComponent(decoratorId)}`)
      .then((r) => r.json())
      .then((data) => {
        if (!data.ok) return;
        if (data.decorator) {
          applyDecoratorRecord(data.decorator);
        }
        if (Array.isArray(data.packages)) {
          setPackages(
            data.packages.map((p: Record<string, unknown>) => ({
              id: String(p.id || ""),
              title: String(p.title || "Custom Decor Package"),
              category: String(p.category || "haldi"),
              price: Number(p.price) || 0,
              setupHours: Number(p.setupHours) || 3,
              addons: String(
                p.addons ||
                  (Array.isArray(p.additionalServices) ? p.additionalServices.join(", ") : "")
              ),
              image: String(
                p.image ||
                  (Array.isArray(p.photos) && p.photos[0]) ||
                  PACKAGE_TEMPLATES[0].image
              ),
            }))
          );
        }
        if (Array.isArray(data.availability)) {
          setBlockedDates(
            data.availability
              .filter((a: { date?: string; status?: string }) => a.date && a.status === "Blocked")
              .map((a: { date: string }) => a.date)
          );
        }
        if (Array.isArray(data.quotes)) setSubmittedQuotes(data.quotes);
        if (Array.isArray(data.bookings)) {
          setApiStudioBookings(data.bookings);
        }
        if (Array.isArray(data.photos)) {
          setBeforePhotos(
            data.photos
              .filter((ph: { type?: string }) => ph.type === "before")
              .map((ph: { url?: string; ts?: string }) => ({
                url: ph.url || "",
                ts: ph.ts || "",
              }))
              .filter((ph: { url: string }) => Boolean(ph.url))
          );
          setAfterPhotos(
            data.photos
              .filter((ph: { type?: string }) => ph.type === "after")
              .map((ph: { url?: string; ts?: string }) => ({
                url: ph.url || "",
                ts: ph.ts || "",
              }))
              .filter((ph: { url: string }) => Boolean(ph.url))
          );
        }
        if (Array.isArray(data.checkins) && data.checkins.length > 0) {
          setGpsCheckedInAt(data.checkins[data.checkins.length - 1].timestamp || null);
        }
        if (Array.isArray(data.signoffs) && data.signoffs.length > 0) {
          setCustomerSignedOff(true);
        }
        if (Array.isArray(data.teardowns) && data.teardowns.length > 0) {
          setTeardownConfirmed(true);
        }
        if (Array.isArray(data.rfqs)) {
          setRfqs(data.rfqs);
          if (data.rfqs.length > 0) {
            setSelectedRfqId((prev) => prev || data.rfqs[0].id);
          }
        }
        if (typeof data.maxEventsPerDay === "number") setMaxEventsPerDay(data.maxEventsPerDay);
      })
      .catch(() => {});

    setLoadingRfqs(true);
    fetch(`/api/rfqs?decoratorId=${encodeURIComponent(decoratorId)}`, {
      cache: "no-store",
      headers: { "x-decorator-id": decoratorId },
    })
      .then((res) => res.json())
      .then((data) => {
        if (data.ok && Array.isArray(data.rfqs)) {
          setRfqs(data.rfqs);
          if (data.rfqs.length > 0) {
            setSelectedRfqId((prev) => prev || data.rfqs[0].id);
          }
        }
      })
      .catch(() => {})
      .finally(() => setLoadingRfqs(false));
  }, [decoratorId]);

  const materialCostNum = Number(materialCost) || 0;
  const labourCostNum = Number(labourCost) || 0;
  const transportCostNum = Number(transportCost) || 0;
  const taxRateNum = Number(taxRate) || 0;
  const quoteSubtotal = materialCostNum + labourCostNum + transportCostNum;
  const quoteTaxes = Math.round((quoteSubtotal * taxRateNum) / 100);
  const quoteTotal = quoteSubtotal + quoteTaxes;

  const advance40 = Math.round(quoteTotal * 0.4);
  const remaining60 = quoteTotal - advance40;
  const platformCommission = Math.round(quoteTotal * 0.1);
  const gstTcs = Math.round(quoteTotal * 0.01);
  const netSettlement = quoteTotal - platformCommission - gstTcs;

  const MONTH_NAMES = [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
  ];
  const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

  const calendarMeta = useMemo(() => {
    const daysInMonth = new Date(calendarYear, calendarMonth + 1, 0).getDate();
    const firstWeekday = new Date(calendarYear, calendarMonth, 1).getDay();
    const days = Array.from({ length: daysInMonth }, (_, i) => {
      const day = i + 1;
      const dateObj = new Date(calendarYear, calendarMonth, day);
      const weekday = WEEKDAYS[dateObj.getDay()];
      const dateStr = `${calendarYear}-${String(calendarMonth + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
      return { day, weekday, dateStr };
    });
    return { daysInMonth, firstWeekday, days };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [calendarYear, calendarMonth]);

  const goToPrevMonth = () => {
    if (calendarMonth === 0) {
      if (calendarYear > currentYear - 1) {
        setCalendarMonth(11);
        setCalendarYear((y) => y - 1);
      }
    } else {
      setCalendarMonth((m) => m - 1);
    }
  };

  const goToNextMonth = () => {
    if (calendarMonth === 11) {
      if (calendarYear < currentYear + 2) {
        setCalendarMonth(0);
        setCalendarYear((y) => y + 1);
      }
    } else {
      setCalendarMonth((m) => m + 1);
    }
  };

  const postOp = async (action: string, payload: Record<string, unknown>) => {
    try {
      const res = await fetch("/api/decorator-ops", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, payload }),
      });
      return await res.json().catch(() => ({ ok: res.ok }));
    } catch {
      return { ok: false, error: "Network error" };
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (kycStatus !== "Approved") {
      notify("Profile editing unlocks after Admin approves your registration.");
      return;
    }
    setSavingProfile(true);
    try {
      const res = await fetch("/api/decorators", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: decoratorId,
          updates: {
            studioName,
            ownerName,
            email,
            phone: mobile,
            city,
            businessDetails,
            serviceRadiusKm: Number(serviceRadiusKm) || 25,
            gst: gstNumber,
            pan: panNumber,
            aadhaar: aadhaarNumber,
            bankAccountName,
            bankAccountNumber,
            ifsc,
            bankName,
            portfolioTags,
          },
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        notify(data.error || "Failed to update profile.");
        return;
      }
      if (data.decorator) {
        applyDecoratorRecord(data.decorator);
      }
      await refreshStore();
      setIsEditingProfile(false);
      notify("Profile updated and saved to MongoDB.");
    } catch {
      notify("Network error while updating profile.");
    } finally {
      setSavingProfile(false);
    }
  };

  const handlePackageImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPkgImage(true);
    setPkgImageName(file.name);
    let url = "";
    try {
      const formData = new FormData();
      formData.append("file", file);
      const upRes = await fetch("/api/upload", { method: "POST", body: formData });
      const upData = await upRes.json();
      if (upRes.ok && upData.ok && upData.url) {
        url = upData.url;
      }
    } catch {
      // Will fallback to Data URL below
    }
    if (!url) {
      url = await new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onload = () => resolve(typeof reader.result === "string" ? reader.result : "");
        reader.onerror = () => resolve("");
        reader.readAsDataURL(file);
      });
    }
    if (url) {
      setPkgImage(url);
      notify(`Selected image: ${file.name}`);
    } else {
      setPkgImageName("");
      notify("Could not read selected file. Please try another image.");
    }
    setUploadingPkgImage(false);
  };

  const handleDeletePackage = async (pkgId: string) => {
    try {
      const res = await fetch("/api/packages", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: pkgId }),
      });
      const data = await res.json();
      if (data.ok) {
        setPackages((prev) => prev.filter((p) => p.id !== pkgId));
        await refreshStore();
        notify("Package deleted.");
      }
    } catch {
      notify("Failed to delete package.");
    }
  };

  const handleCreatePackage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (kycStatus !== "Approved") {
      notify("Admin KYC approval is required before publishing packages.");
      return;
    }
    if (!pkgTitle.trim() || !pkgCategory || !pkgPrice || !pkgSetupHours) {
      notify("Please fill in Decoration Name, Category, Price, and Setup Duration.");
      return;
    }
    if (!pkgImage) {
      notify("Please choose a decoration image file before publishing.");
      return;
    }
    const newPkg = {
      id: `pkg-${Date.now()}`,
      decoratorId,
      decoratorName: studioName,
      title: pkgTitle.trim(),
      category: pkgCategory,
      price: Number(pkgPrice),
      setupHours: Number(pkgSetupHours),
      addons: pkgAddons.trim(),
      additionalServices: pkgAddons
        ? pkgAddons.split(",").map((s) => s.trim()).filter(Boolean)
        : [],
      image: pkgImage,
      photos: [pkgImage],
    };
    const res = await fetch("/api/packages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(newPkg),
    }).catch(() => null);
    if (!res || !res.ok) {
      if (res?.status === 403) {
        notify("Blocked: Admin approval required.");
      } else {
        notify("Failed to publish package. Please try again.");
      }
      return;
    }
    setPackages((prev) => [newPkg, ...prev]);
    setPkgTitle("");
    setPkgCategory("");
    setPkgPrice("");
    setPkgSetupHours("");
    setPkgAddons("");
    setPkgImage("");
    setPkgImageName("");
    if (pkgFileInputRef.current) {
      pkgFileInputRef.current.value = "";
    }
    await refreshStore();
    notify("Package published to storefront & Admin.");
  };

  const toggleDateBlock = async (dateStr: string) => {
    const booked = bookedCountByDate[dateStr] || 0;
    if (booked >= maxEventsPerDay && !blockedDates.includes(dateStr)) {
      notify(`Capacity full (${booked}/${maxEventsPerDay} events) — overbooking prevented.`);
      return;
    }
    setBlockedDates((prev) =>
      prev.includes(dateStr) ? prev.filter((d) => d !== dateStr) : [...prev, dateStr]
    );
    await postOp("toggle_availability", { decoratorId, date: dateStr, status: "Blocked" });
  };

  const handleSubmitQuote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRfqId) {
      notify("Please select a Customer Request (CRQ / RFQ) from Lead Inbox first.");
      return;
    }
    if (quoteTotal <= 0) {
      notify("Please enter your quotation price amounts before submitting.");
      return;
    }
    const q = {
      id: `Q-${Date.now()}`,
      decoratorId,
      decoratorName: studioName || decoratorId,
      rfqId: selectedRfqId,
      materialCost: materialCostNum,
      labourCost: labourCostNum,
      transportCost: transportCostNum,
      taxes: quoteTaxes,
      total: quoteTotal,
      replyMessage: quoteMessage.trim(),
      status: "Submitted",
      createdAt: new Date().toISOString(),
    };
    const res = await postOp("submit_quote", q);
    if (!res?.ok) {
      notify(res?.error || "Failed to submit quotation to backend. Please try again.");
      return;
    }
    const savedQuote = (res.data as typeof q) || q;
    setSubmittedQuotes((prev) => [savedQuote, ...prev]);
    setRfqs((prev) =>
      prev.map((r) =>
        r.id === selectedRfqId
          ? { ...r, assignmentStatus: "Quoted", status: r.status === "Submitted" ? "Quoted" : r.status }
          : r
      )
    );
    setMaterialCost("");
    setLabourCost("");
    setTransportCost("");
    setTaxRate("");
    setQuoteMessage("");
    notify(`Quotation (${formatINR(quoteTotal)}) saved to database & sent to customer for ${selectedRfqId}.`);
  };

  const handleGpsCheckin = async () => {
    if (gpsDistanceM > 200) {
      notify("GPS Check-in blocked: Must be within 200 metres of the venue.");
      return;
    }
    const ts = new Date().toLocaleTimeString();
    setGpsCheckedInAt(ts);
    await postOp("gps_checkin", { decoratorId, distanceM: gpsDistanceM, timestamp: ts });
    notify(`GPS Check-in verified (${gpsDistanceM}m from venue).`);
  };

  const handlePhotoUpload = async (type: "before" | "after", e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    let url = URL.createObjectURL(file);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const upRes = await fetch("/api/upload", { method: "POST", body: formData });
      const upData = await upRes.json();
      if (upData.ok && upData.url) {
        url = upData.url;
      }
    } catch {
      // Fallback to object URL for local preview if upload fails
    }
    const ts = new Date().toLocaleString();
    if (type === "before") setBeforePhotos((prev) => [...prev, { url, ts }]);
    else setAfterPhotos((prev) => [...prev, { url, ts }]);
    await postOp("upload_photo", { decoratorId, type, ts, url, fileName: file.name });
    notify(`Timestamped ${type} photo uploaded.`);
  };

  const matchingRfqs = rfqs;
  const studioNotifs = decoratorNotifications.filter(
    (n) => !decoratorId || n.decoratorId === decoratorId
  );
  const totalStudioGmv = useMemo(
    () => studioBookings.reduce((sum, b) => sum + (Number(b.totalAmount) || 0), 0),
    [studioBookings]
  );

  if (!decoratorId) {
    return (
      <div className="min-h-screen bg-[#FFF9F5] text-[#24384A] flex items-center justify-center p-4">
        <div className="w-full max-w-md rounded-3xl border border-border bg-white p-8 text-center shadow-sm space-y-4">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#FCE8E5] text-[#D99A28]">
            <Lock className="h-6 w-6" />
          </div>
          <h1 className="font-serif text-2xl font-semibold">Decorator Sign-In Required</h1>
          <p className="text-xs text-muted-foreground leading-relaxed">
            Please sign in with your registered Decorator account to view your profile, approval status, and packages.
          </p>
          <button
            type="button"
            onClick={() => router.push("/login")}
            className="w-full rounded-xl bg-[#D99A28] py-2.5 text-sm font-semibold text-white hover:brightness-105 cursor-pointer"
          >
            Go to Sign In
          </button>
        </div>
      </div>
    );
  }

  const activeLabel = WORKFLOW_STEPS.find((s) => s.id === activeStep)?.label || "Overview";
  const kycTone =
    kycStatus === "Approved"
      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
      : kycStatus === "Rejected"
      ? "bg-rose-50 text-rose-700 border-rose-200"
      : "bg-amber-50 text-amber-700 border-amber-200";

  return (
    <div className="min-h-screen bg-[#F4F6F9] text-[#1E293B] lg:flex">
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/40 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Official Left Navigation Rail */}
      <aside
        className={`${
          mobileMenuOpen ? "fixed inset-y-0 left-0 z-40 flex" : "hidden"
        } w-64 shrink-0 flex-col bg-[#1B2E42] text-white border-r border-[#122030] lg:sticky lg:top-0 lg:flex lg:h-screen`}
      >
        <div className="px-5 py-4 border-b border-white/15 bg-[#152436]">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-md bg-[#D99A28] text-xs font-bold text-[#152436]">
              D
            </div>
            <div className="min-w-0">
              <p className="font-serif text-lg font-semibold leading-tight tracking-wide">
                Decoration Portal
              </p>
              <p className="truncate text-[11px] text-white/70">
                {studioName || "Decorator Partner"}
              </p>
            </div>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto px-2.5 py-4 space-y-1">
          {WORKFLOW_STEPS.map((item) => {
            const Icon = item.icon;
            const active = activeStep === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveStep(item.id);
                  setMobileMenuOpen(false);
                }}
                className={`flex w-full items-center gap-2.5 rounded-r-md border-l-4 px-3 py-2 text-left text-[13px] transition-colors cursor-pointer ${
                  active
                    ? "border-[#D99A28] bg-white/12 font-semibold text-white"
                    : "border-transparent text-white/75 hover:bg-white/8 hover:text-white"
                }`}
              >
                <Icon className={`h-4 w-4 shrink-0 ${active ? "text-[#F5C45E]" : "text-white/60"}`} />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="border-t border-white/15 bg-[#152436] p-3">
          <button
            type="button"
            onClick={() => {
              logoutUser();
              router.push("/");
            }}
            className="flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-left text-[13px] font-medium text-rose-200 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
          >
            <LogOut className="h-4 w-4 shrink-0" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      <div className="min-w-0 flex-1 flex flex-col">
        {/* Top Portal Header */}
        <header className="sticky top-0 z-20 border-b border-[#D6DCE5] bg-white px-4 py-3 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="rounded-md border border-[#D6DCE5] p-2 lg:hidden cursor-pointer"
                aria-label="Open menu"
              >
                <Menu className="h-4 w-4" />
              </button>
              <div>
                <p className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
                  Partner Console / {activeLabel}
                </p>
                <h1 className="font-serif text-xl font-bold text-[#1B2E42] leading-tight">
                  {activeLabel}
                </h1>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="hidden sm:block text-right">
                <p className="text-xs font-semibold text-[#1B2E42]">
                  {ownerName || studioName || "Partner"}
                </p>
                <p className="text-[11px] text-slate-500">
                  ID: {decoratorId} {city ? `• ${city}` : ""}
                </p>
              </div>

              <div className="relative">
                <button
                  type="button"
                  onClick={() => setShowNotifs((v) => !v)}
                  className="relative flex h-9 w-9 items-center justify-center rounded-md border border-[#D6DCE5] bg-[#F8FAFC] hover:border-[#D99A28] cursor-pointer"
                  aria-label="Notifications"
                >
                  <Bell className="h-4 w-4 text-[#1B2E42]" />
                  {studioNotifs.length > 0 && (
                    <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-rose-600 text-[9px] font-bold text-white">
                      {studioNotifs.length}
                    </span>
                  )}
                </button>
                {showNotifs && (
                  <div className="absolute right-0 top-11 z-40 w-72 rounded-md border border-[#D6DCE5] bg-white p-2 shadow-lg">
                    {studioNotifs.length === 0 ? (
                      <p className="px-2 py-3 text-xs text-slate-500">No new notifications</p>
                    ) : (
                      <div className="max-h-60 space-y-1 overflow-y-auto">
                        {studioNotifs.slice(0, 6).map((n) => (
                          <button
                            key={n.id}
                            type="button"
                            onClick={() => {
                              setActiveStep("booking");
                              setShowNotifs(false);
                            }}
                            className="w-full rounded px-2.5 py-2 text-left text-xs hover:bg-[#F4F6F9] cursor-pointer"
                          >
                            <p className="font-semibold text-[#1B2E42]">{n.customerName}</p>
                            <p className="text-slate-500">{n.eventDate} · {n.venue}</p>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              <span className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-semibold ${kycTone}`}>
                {kycStatus === "Approved" ? <BadgeCheck className="h-3.5 w-3.5" /> : <Clock className="h-3.5 w-3.5" />}
                {kycStatus}
              </span>
            </div>
          </div>
        </header>

        {statusMsg && (
          <div className="fixed bottom-5 right-5 z-50 max-w-sm rounded-md border border-[#1B2E42] bg-[#1B2E42] px-4 py-3 text-xs font-medium text-white shadow-xl">
            {statusMsg}
          </div>
        )}

        {/* Full-Width Workspace Container (Zero wasted side space) */}
        <main className="w-full flex-1 space-y-5 p-4 sm:p-6 lg:p-7">

          {/* Overview */}
          {activeStep === "overview" && (
            <div className="space-y-5">
              {/* Official Account Summary Bar */}
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-[#D6DCE5] bg-white px-5 py-4 border-l-4 border-l-[#1B2E42]">
                <div>
                  <h2 className="font-serif text-xl font-bold text-[#1B2E42]">
                    {studioName || "Decorator Partner Studio"}
                  </h2>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Authorized Representative: <strong>{ownerName || "—"}</strong> • City: <strong>{city || "—"}</strong> • Service Radius: <strong>{serviceRadiusKm} km</strong>
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setActiveStep("profile")}
                    className="rounded-md border border-[#D6DCE5] bg-[#F8FAFC] px-3.5 py-2 text-xs font-semibold text-[#1B2E42] hover:border-[#1B2E42] cursor-pointer"
                  >
                    View Studio Details
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveStep("calendar")}
                    className="rounded-md border border-[#D6DCE5] bg-[#F8FAFC] px-3.5 py-2 text-xs font-semibold text-[#1B2E42] hover:border-[#1B2E42] cursor-pointer"
                  >
                    Manage Calendar
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveStep("packages")}
                    className="rounded-md bg-[#1B2E42] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#152436] cursor-pointer"
                  >
                    + Add Package
                  </button>
                </div>
              </div>

              {/* 4 Full-Width KPI Cards */}
              <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                {[
                  { label: "Total Bookings", value: String(studioBookings.length), sub: `40% Advance: ${formatINR(totalAdvanceReceived)}`, accent: "border-t-[#1B2E42]", icon: CalendarDays },
                  { label: "Total Revenue (GMV)", value: formatINR(totalStudioGmv), sub: `${packages.length} Active Packages`, accent: "border-t-[#D99A28]", icon: IndianRupee },
                  { label: "Pending Leads (RFQs)", value: String(matchingRfqs.length), sub: `Within ${serviceRadiusKm} km`, accent: "border-t-emerald-600", icon: Inbox },
                  { label: "Pending 60% Payout", value: formatINR(totalPending60), sub: `Settled: ${formatINR(totalSettled60)}`, accent: "border-t-sky-700", icon: Receipt },
                ].map((kpi) => {
                  const KIcon = kpi.icon;
                  return (
                    <div
                      key={kpi.label}
                      className={`rounded-lg border border-[#D6DCE5] border-t-4 ${kpi.accent} bg-white p-4`}
                    >
                      <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
                        <span>{kpi.label}</span>
                        <KIcon className="h-4 w-4 text-[#1B2E42]" />
                      </div>
                      <p className="mt-2 text-2xl font-bold tabular-nums text-[#1B2E42]">
                        {kpi.value}
                      </p>
                      <p className="mt-1 text-[11px] text-slate-500">{kpi.sub}</p>
                    </div>
                  );
                })}
              </div>

              {/* Full-Width 2-Column Data Tables */}
              <div className="grid gap-5 xl:grid-cols-2">
                {/* Upcoming Bookings Table */}
                <div className="rounded-lg border border-[#D6DCE5] bg-white overflow-hidden">
                  <div className="flex items-center justify-between border-b border-[#D6DCE5] bg-[#F8FAFC] px-4 py-3">
                    <h3 className="text-sm font-bold text-[#1B2E42]">Upcoming Bookings</h3>
                    <button
                      type="button"
                      onClick={() => setActiveStep("booking")}
                      className="text-xs font-semibold text-[#1B2E42] hover:underline cursor-pointer"
                    >
                      View All →
                    </button>
                  </div>
                  {studioBookings.length === 0 ? (
                    <p className="py-8 text-center text-xs text-slate-500">No bookings yet</p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="border-b border-[#D6DCE5] bg-[#F8FAFC]/60 text-[11px] uppercase text-slate-500">
                          <tr>
                            <th className="px-4 py-2.5">Event</th>
                            <th className="px-4 py-2.5">Date</th>
                            <th className="px-4 py-2.5">Venue</th>
                            <th className="px-4 py-2.5 text-right">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E5E9F0]">
                          {studioBookings.slice(0, 5).map((b) => (
                            <tr key={b.id} className="hover:bg-[#F8FAFC]">
                              <td className="px-4 py-2.5 font-semibold text-[#1B2E42]">{b.eventTitle}</td>
                              <td className="px-4 py-2.5 text-slate-600 whitespace-nowrap">{b.eventDate || b.date}</td>
                              <td className="px-4 py-2.5 text-slate-600">{b.venue || city}</td>
                              <td className="px-4 py-2.5 text-right">
                                <span className="inline-block rounded bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                                  {b.status || "Confirmed"}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                {/* Recent Leads Table */}
                <div className="rounded-lg border border-[#D6DCE5] bg-white overflow-hidden">
                  <div className="flex items-center justify-between border-b border-[#D6DCE5] bg-[#F8FAFC] px-4 py-3">
                    <h3 className="text-sm font-bold text-[#1B2E42]">Recent RFQ Leads</h3>
                    <button
                      type="button"
                      onClick={() => setActiveStep("inbox")}
                      className="text-xs font-semibold text-[#1B2E42] hover:underline cursor-pointer"
                    >
                      View All →
                    </button>
                  </div>
                  {matchingRfqs.length === 0 ? (
                    <p className="py-8 text-center text-xs text-slate-500">No leads yet</p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="border-b border-[#D6DCE5] bg-[#F8FAFC]/60 text-[11px] uppercase text-slate-500">
                          <tr>
                            <th className="px-4 py-2.5">Lead / Event</th>
                            <th className="px-4 py-2.5">City</th>
                            <th className="px-4 py-2.5">Budget</th>
                            <th className="px-4 py-2.5 text-right">Action</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E5E9F0]">
                          {matchingRfqs.slice(0, 5).map((r) => (
                            <tr key={r.id} className="hover:bg-[#F8FAFC]">
                              <td className="px-4 py-2.5 font-semibold text-[#1B2E42]">
                                {r.eventType} <span className="font-normal text-slate-500">• {r.customerName}</span>
                              </td>
                              <td className="px-4 py-2.5 text-slate-600">{r.city}</td>
                              <td className="px-4 py-2.5 font-medium text-[#1B2E42]">{formatINR(r.budget)}</td>
                              <td className="px-4 py-2.5 text-right">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedRfqId(r.id);
                                    setActiveStep("quotes");
                                  }}
                                  className="rounded bg-[#1B2E42] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#152436] cursor-pointer"
                                >
                                  Quote
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* 1. Profile (Registered Details & Post-Approval Editing) */}
          {activeStep === "profile" && (
            <section className="rounded-2xl border border-border bg-white p-4 sm:p-6 shadow-xs space-y-6">
              <div className="flex items-center justify-between gap-3 border-b border-border pb-4">
                <h2 className="font-serif text-xl font-semibold">Studio Details</h2>
                <div className="flex items-center gap-2.5">
                  {kycStatus === "Approved" && !isEditingProfile && (
                    <button
                      type="button"
                      onClick={() => setIsEditingProfile(true)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#24384A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1B2B3A] cursor-pointer"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      Edit Profile
                    </button>
                  )}
                </div>
              </div>

              {kycStatus !== "Approved" && (
                <div
                  className={`rounded-xl border p-3.5 text-xs font-medium ${
                    kycStatus === "Rejected"
                      ? "border-rose-200 bg-rose-50 text-rose-800"
                      : "border-amber-200 bg-amber-50 text-amber-800"
                  }`}
                >
                  {kycStatus === "Rejected" ? (
                    <>
                      Registration rejected.{reviewNote ? ` ${reviewNote}` : ""}
                    </>
                  ) : (
                    <>
                      Pending admin approval. Editing unlocks once approved.
                    </>
                  )}
                </div>
              )}

              {isEditingProfile && kycStatus === "Approved" ? (
                <form onSubmit={handleSaveProfile} className="space-y-5">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <label className="space-y-1 text-xs font-medium">
                      <span className="text-muted-foreground">Studio Name</span>
                      <input
                        required
                        value={studioName}
                        onChange={(e) => setStudioName(e.target.value)}
                        className="w-full rounded-xl border border-border px-3 py-2 text-sm outline-none focus:border-[#D99A28]"
                      />
                    </label>
                    <label className="space-y-1 text-xs font-medium">
                      <span className="text-muted-foreground">Owner Name</span>
                      <input
                        required
                        value={ownerName}
                        onChange={(e) => setOwnerName(e.target.value)}
                        className="w-full rounded-xl border border-border px-3 py-2 text-sm outline-none focus:border-[#D99A28]"
                      />
                    </label>
                    <label className="space-y-1 text-xs font-medium">
                      <span className="text-muted-foreground">Email</span>
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className="w-full rounded-xl border border-border px-3 py-2 text-sm outline-none focus:border-[#D99A28]"
                      />
                    </label>
                    <label className="space-y-1 text-xs font-medium">
                      <span className="text-muted-foreground">Phone Number</span>
                      <input
                        required
                        value={mobile}
                        onChange={(e) => setMobile(e.target.value)}
                        className="w-full rounded-xl border border-border px-3 py-2 text-sm outline-none focus:border-[#D99A28]"
                      />
                    </label>
                    <label className="space-y-1 text-xs font-medium">
                      <span className="text-muted-foreground">City</span>
                      <input
                        required
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                        className="w-full rounded-xl border border-border px-3 py-2 text-sm outline-none focus:border-[#D99A28]"
                      />
                    </label>
                    <label className="space-y-1 text-xs font-medium">
                      <span className="text-muted-foreground">Service Radius (km)</span>
                      <input
                        type="number"
                        min={1}
                        value={serviceRadiusKm}
                        onChange={(e) => setServiceRadiusKm(Number(e.target.value) || 25)}
                        className="w-full rounded-xl border border-border px-3 py-2 text-sm outline-none focus:border-[#D99A28]"
                      />
                    </label>
                    <label className="space-y-1 text-xs font-medium sm:col-span-2">
                      <span className="text-muted-foreground">Business Details</span>
                      <textarea
                        rows={3}
                        value={businessDetails}
                        onChange={(e) => setBusinessDetails(e.target.value)}
                        className="w-full rounded-xl border border-border px-3 py-2 text-sm outline-none focus:border-[#D99A28]"
                      />
                    </label>
                    <label className="space-y-1 text-xs font-medium">
                      <span className="text-muted-foreground">GST Number</span>
                      <input
                        value={gstNumber}
                        onChange={(e) => setGstNumber(e.target.value)}
                        className="w-full rounded-xl border border-border px-3 py-2 text-sm outline-none focus:border-[#D99A28]"
                      />
                    </label>
                    <label className="space-y-1 text-xs font-medium">
                      <span className="text-muted-foreground">PAN Number</span>
                      <input
                        value={panNumber}
                        onChange={(e) => setPanNumber(e.target.value)}
                        className="w-full rounded-xl border border-border px-3 py-2 text-sm outline-none focus:border-[#D99A28]"
                      />
                    </label>
                    <label className="space-y-1 text-xs font-medium">
                      <span className="text-muted-foreground">Aadhaar Number</span>
                      <input
                        value={aadhaarNumber}
                        onChange={(e) => setAadhaarNumber(e.target.value)}
                        className="w-full rounded-xl border border-border px-3 py-2 text-sm outline-none focus:border-[#D99A28]"
                      />
                    </label>
                    <label className="space-y-1 text-xs font-medium">
                      <span className="text-muted-foreground">Bank Name</span>
                      <input
                        value={bankName}
                        onChange={(e) => setBankName(e.target.value)}
                        className="w-full rounded-xl border border-border px-3 py-2 text-sm outline-none focus:border-[#D99A28]"
                      />
                    </label>
                    <label className="space-y-1 text-xs font-medium">
                      <span className="text-muted-foreground">Account Holder Name</span>
                      <input
                        value={bankAccountName}
                        onChange={(e) => setBankAccountName(e.target.value)}
                        className="w-full rounded-xl border border-border px-3 py-2 text-sm outline-none focus:border-[#D99A28]"
                      />
                    </label>
                    <label className="space-y-1 text-xs font-medium">
                      <span className="text-muted-foreground">Bank Account Number</span>
                      <input
                        value={bankAccountNumber}
                        onChange={(e) => setBankAccountNumber(e.target.value)}
                        className="w-full rounded-xl border border-border px-3 py-2 text-sm outline-none focus:border-[#D99A28]"
                      />
                    </label>
                    <label className="space-y-1 text-xs font-medium">
                      <span className="text-muted-foreground">IFSC Code</span>
                      <input
                        value={ifsc}
                        onChange={(e) => setIfsc(e.target.value)}
                        className="w-full rounded-xl border border-border px-3 py-2 text-sm outline-none focus:border-[#D99A28]"
                      />
                    </label>
                  </div>

                  <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => setIsEditingProfile(false)}
                      className="rounded-xl border border-border px-4 py-2 text-xs font-semibold text-[#24384A] hover:bg-[#FFF9F5] cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={savingProfile}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#D99A28] px-5 py-2 text-xs font-semibold text-white hover:brightness-105 cursor-pointer disabled:opacity-60"
                    >
                      <Save className="h-3.5 w-3.5" />
                      {savingProfile ? "Saving..." : "Save Changes"}
                    </button>
                  </div>
                </form>
              ) : (
                <div className="space-y-6">
                  {/* Registered Studio & Contact Details */}
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    <div className="rounded-xl border border-border bg-[#FFF9F5] p-3.5">
                      <p className="text-[11px] text-muted-foreground">Studio Name</p>
                      <p className="text-sm font-semibold mt-0.5">{studioName || "—"}</p>
                    </div>
                    <div className="rounded-xl border border-border bg-[#FFF9F5] p-3.5">
                      <p className="text-[11px] text-muted-foreground">Owner Name</p>
                      <p className="text-sm font-semibold mt-0.5">{ownerName || "—"}</p>
                    </div>
                    <div className="rounded-xl border border-border bg-[#FFF9F5] p-3.5">
                      <p className="text-[11px] text-muted-foreground">Email</p>
                      <p className="text-sm font-semibold mt-0.5 break-all">{email || "—"}</p>
                    </div>
                    <div className="rounded-xl border border-border bg-[#FFF9F5] p-3.5">
                      <p className="text-[11px] text-muted-foreground">Phone</p>
                      <p className="text-sm font-semibold mt-0.5">{mobile || "—"}</p>
                    </div>
                    <div className="rounded-xl border border-border bg-[#FFF9F5] p-3.5">
                      <p className="text-[11px] text-muted-foreground">City &amp; Radius</p>
                      <p className="text-sm font-semibold mt-0.5">
                        {city || "—"} ({serviceRadiusKm} km)
                      </p>
                    </div>
                    <div className="rounded-xl border border-border bg-[#FFF9F5] p-3.5">
                      <p className="text-[11px] text-muted-foreground">Registered On</p>
                      <p className="text-sm font-semibold mt-0.5">
                        {registeredAt ? new Date(registeredAt).toLocaleDateString() : "—"}
                      </p>
                    </div>
                  </div>

                  {businessDetails && (
                    <div className="rounded-xl border border-border bg-[#FFF9F5] p-4">
                      <p className="text-[11px] text-muted-foreground">Business Details</p>
                      <p className="text-sm mt-1 leading-relaxed">{businessDetails}</p>
                    </div>
                  )}

                  {/* KYC & Bank Details */}
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="rounded-xl border border-border bg-[#FFF9F5] p-4 space-y-2">
                      <p className="text-xs font-semibold flex items-center gap-1.5">
                        <ShieldCheck className="h-4 w-4 text-[#D99A28]" />
                        KYC &amp; Tax IDs
                      </p>
                      <div className="space-y-1 text-xs">
                        <p><span className="text-muted-foreground">GST:</span> {gstNumber || "—"}</p>
                        <p><span className="text-muted-foreground">PAN:</span> {panNumber || "—"}</p>
                        <p><span className="text-muted-foreground">Aadhaar:</span> {aadhaarNumber || "—"}</p>
                      </div>
                      {(gstCertData || panCardData || aadhaarCardData) && (
                        <div className="flex flex-wrap gap-2 pt-2">
                          {gstCertData && (
                            <a href={gstCertData} target="_blank" rel="noreferrer" className="rounded-lg border border-border bg-white px-2.5 py-1 text-[11px] font-medium hover:border-[#D99A28]">
                              View GST Doc
                            </a>
                          )}
                          {panCardData && (
                            <a href={panCardData} target="_blank" rel="noreferrer" className="rounded-lg border border-border bg-white px-2.5 py-1 text-[11px] font-medium hover:border-[#D99A28]">
                              View PAN Doc
                            </a>
                          )}
                          {aadhaarCardData && (
                            <a href={aadhaarCardData} target="_blank" rel="noreferrer" className="rounded-lg border border-border bg-white px-2.5 py-1 text-[11px] font-medium hover:border-[#D99A28]">
                              View Aadhaar Doc
                            </a>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="rounded-xl border border-border bg-[#FFF9F5] p-4 space-y-2">
                      <p className="text-xs font-semibold flex items-center gap-1.5">
                        <Building2 className="h-4 w-4 text-[#D99A28]" />
                        Bank Account Details
                      </p>
                      <div className="space-y-1 text-xs">
                        <p><span className="text-muted-foreground">Bank:</span> {bankName || "—"}</p>
                        <p><span className="text-muted-foreground">Holder:</span> {bankAccountName || "—"}</p>
                        <p><span className="text-muted-foreground">Account:</span> {bankAccountNumber || "—"}</p>
                        <p><span className="text-muted-foreground">IFSC:</span> {ifsc || "—"}</p>
                      </div>
                    </div>
                  </div>

                  {/* Portfolio Tags & Photos */}
                  {(portfolioTags.length > 0 || portfolioImages.length > 0) && (
                    <div className="space-y-3">
                      {portfolioTags.length > 0 && (
                        <div className="flex flex-wrap gap-2">
                          {portfolioTags.map((tag) => (
                            <span key={tag} className="rounded-full bg-[#FCE8E5] px-3 py-1 text-xs font-medium text-[#24384A]">
                              {tag}
                            </span>
                          ))}
                        </div>
                      )}
                      {portfolioImages.length > 0 && (
                        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                          {portfolioImages.map((img, idx) => (
                            <div key={`${img}-${idx}`} className="aspect-[4/3] overflow-hidden rounded-xl border border-border bg-[#FCE8E5]">
                              <img src={img} alt={`Portfolio ${idx + 1}`} className="h-full w-full object-cover" />
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </section>
          )}

          {/* 2. Packages (Dedicated Section) */}
          {activeStep === "packages" && (
            <section className="rounded-2xl border border-border bg-white p-4 sm:p-6 shadow-xs space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-serif text-xl font-semibold">Packages</h2>
                <span className="rounded-full bg-[#FCE8E5] px-3 py-1 text-xs font-semibold text-[#24384A]">
                  {packages.length} {packages.length === 1 ? "Package" : "Packages"}
                </span>
              </div>

              {kycStatus !== "Approved" && (
                <div className="rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs font-medium text-amber-800">
                  Package creation unlocks once your account is approved.
                </div>
              )}
              <form onSubmit={handleCreatePackage}>
                <fieldset disabled={kycStatus !== "Approved"} className="grid gap-4 sm:grid-cols-2 disabled:opacity-50">
                  <label className="space-y-1 text-xs font-medium">
                    <span className="text-muted-foreground">Decoration Name *</span>
                    <input
                      required
                      placeholder="e.g. Royal Floral Mandap"
                      value={pkgTitle}
                      onChange={(e) => setPkgTitle(e.target.value)}
                      className="w-full rounded-xl border border-border px-3 py-2 text-sm outline-none focus:border-[#D99A28]"
                    />
                  </label>

                  <label className="space-y-1 text-xs font-medium">
                    <span className="text-muted-foreground">Categories *</span>
                    <select
                      required
                      value={pkgCategory}
                      onChange={(e) => setPkgCategory(e.target.value)}
                      className="w-full rounded-xl border border-border bg-white px-3 py-2 text-sm outline-none focus:border-[#D99A28]"
                    >
                      <option value="">Select Category</option>
                      {(categoriesList.length > 0
                        ? categoriesList.filter((c) => c.active)
                        : [
                            { id: "haldi", slug: "haldi", label: "Haldi" },
                            { id: "birthday", slug: "birthday", label: "Birthday" },
                            { id: "corporate", slug: "corporate", label: "Corporate" },
                            { id: "wedding", slug: "wedding", label: "Wedding" },
                          ]
                      ).map((cat) => (
                        <option key={cat.id} value={cat.slug}>
                          {cat.label}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="space-y-1 text-xs font-medium">
                    <span className="text-muted-foreground">Price (₹) *</span>
                    <input
                      required
                      type="number"
                      min={1}
                      placeholder="Enter package price"
                      value={pkgPrice}
                      onChange={(e) => setPkgPrice(e.target.value)}
                      className="w-full rounded-xl border border-border px-3 py-2 text-sm outline-none focus:border-[#D99A28]"
                    />
                  </label>

                  <label className="space-y-1 text-xs font-medium">
                    <span className="text-muted-foreground">Setup Duration (hours) *</span>
                    <input
                      required
                      type="number"
                      min={0.5}
                      step="0.5"
                      placeholder="e.g. 3"
                      value={pkgSetupHours}
                      onChange={(e) => setPkgSetupHours(e.target.value)}
                      className="w-full rounded-xl border border-border px-3 py-2 text-sm outline-none focus:border-[#D99A28]"
                    />
                  </label>

                  <label className="space-y-1 text-xs font-medium sm:col-span-2">
                    <span className="text-muted-foreground">Additional Add-ons (optional)</span>
                    <input
                      placeholder="e.g. Neon Sign +₹2,500, Brass Lamps +₹1,500"
                      value={pkgAddons}
                      onChange={(e) => setPkgAddons(e.target.value)}
                      className="w-full rounded-xl border border-border px-3 py-2 text-sm outline-none focus:border-[#D99A28]"
                    />
                  </label>

                  <div className="sm:col-span-2 space-y-2">
                    <span className="text-xs font-medium text-muted-foreground block">
                      Decoration Image *
                    </span>
                    <div className="flex flex-col sm:flex-row sm:items-center gap-3 rounded-xl border border-dashed border-border bg-[#FFF9F5] p-3">
                      <label className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#24384A]/20 bg-white px-4 py-2 text-xs font-semibold text-[#24384A] hover:bg-[#FCE8E5] cursor-pointer shrink-0">
                        <Upload className="h-3.5 w-3.5 text-[#D99A28]" />
                        {uploadingPkgImage ? "Uploading..." : "Choose File"}
                        <input
                          ref={pkgFileInputRef}
                          type="file"
                          accept="image/*"
                          onChange={handlePackageImageUpload}
                          className="sr-only"
                        />
                      </label>
                      <span className="text-xs text-muted-foreground truncate">
                        {pkgImageName || "No file chosen"}
                      </span>
                      {pkgImage && (
                        <div className="flex items-center gap-2 sm:ml-auto">
                          <img
                            src={pkgImage}
                            alt="Selected decoration preview"
                            className="h-12 w-16 rounded-lg object-cover border border-border"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              setPkgImage("");
                              setPkgImageName("");
                              if (pkgFileInputRef.current) pkgFileInputRef.current.value = "";
                            }}
                            className="text-xs font-medium text-rose-600 hover:underline cursor-pointer"
                          >
                            Remove
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="sm:col-span-2 flex justify-end pt-1">
                    <button
                      type="submit"
                      disabled={uploadingPkgImage}
                      className="w-full sm:w-auto rounded-xl bg-[#D99A28] px-6 py-2.5 text-xs font-semibold text-white hover:brightness-105 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                    >
                      Publish Package
                    </button>
                  </div>
                </fieldset>
              </form>

              {packages.length === 0 ? (
                <div className="rounded-xl border border-dashed border-border bg-[#FFF9F5] p-6 text-center text-xs text-muted-foreground">
                  No packages yet
                </div>
              ) : (
                <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
                  {packages.map((p) => (
                    <div key={p.id} className="overflow-hidden rounded-xl border border-border bg-[#FFF9F5] flex flex-col justify-between">
                      <div>
                        <img src={p.image} alt={p.title} className="h-36 w-full object-cover" />
                        <div className="p-3.5 space-y-1">
                          <p className="text-sm font-semibold">{p.title}</p>
                          <p className="text-xs text-muted-foreground capitalize">{p.category} • {p.setupHours} hrs setup</p>
                          <p className="text-sm font-bold text-[#D99A28]">{formatINR(p.price)}</p>
                          {p.addons && <p className="text-[11px] text-muted-foreground">Add-ons: {p.addons}</p>}
                        </div>
                      </div>
                      <div className="px-3.5 pb-3.5">
                        <button
                          type="button"
                          onClick={() => handleDeletePackage(p.id)}
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-rose-600 hover:underline cursor-pointer"
                        >
                          <Trash2 className="h-3 w-3" /> Delete Package
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* 3. Calendar & Capacity Manager */}
          {activeStep === "calendar" && (() => {
            const todayStr = `${currentYear}-${String(new Date().getMonth() + 1).padStart(2, "0")}-${String(new Date().getDate()).padStart(2, "0")}`;
            const monthAvailableCount = calendarMeta.days.filter(
              ({ dateStr }) => !blockedDates.includes(dateStr) && (bookedCountByDate[dateStr] || 0) < maxEventsPerDay
            ).length;
            const monthBlockedCount = calendarMeta.days.filter(({ dateStr }) =>
              blockedDates.includes(dateStr)
            ).length;
            const monthFullCount = calendarMeta.days.filter(
              ({ dateStr }) => !blockedDates.includes(dateStr) && (bookedCountByDate[dateStr] || 0) >= maxEventsPerDay
            ).length;

            return (
            <section className="rounded-2xl border border-border bg-white p-5 sm:p-6 shadow-xs space-y-5">
              {/* Header + Max Events Per Day Stepper */}
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-border pb-4">
                <h2 className="font-serif text-xl font-semibold">
                  Calendar · {MONTH_NAMES[calendarMonth]} {calendarYear}
                </h2>

                <div className="flex items-center gap-3 rounded-xl border border-border bg-[#FFF9F5] px-3.5 py-2 self-start sm:self-auto">
                  <span className="text-xs font-semibold text-[#24384A] whitespace-nowrap">
                    Max Events / Day
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        const val = Math.max(1, maxEventsPerDay - 1);
                        setMaxEventsPerDay(val);
                        postOp("set_capacity", { decoratorId, maxEventsPerDay: val });
                      }}
                      className="flex h-7 w-7 items-center justify-center rounded-lg border border-border bg-white text-sm font-bold text-[#24384A] hover:border-[#D99A28] cursor-pointer"
                      aria-label="Decrease max events per day"
                    >
                      −
                    </button>
                    <span className="w-7 text-center text-sm font-bold text-[#24384A]">
                      {maxEventsPerDay}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        const val = Math.min(10, maxEventsPerDay + 1);
                        setMaxEventsPerDay(val);
                        postOp("set_capacity", { decoratorId, maxEventsPerDay: val });
                      }}
                      className="flex h-7 w-7 items-center justify-center rounded-lg border border-border bg-white text-sm font-bold text-[#24384A] hover:border-[#D99A28] cursor-pointer"
                      aria-label="Increase max events per day"
                    >
                      +
                    </button>
                  </div>
                </div>
              </div>

              {/* Summary KPIs for Selected Month */}
              <div className="grid grid-cols-3 gap-3">
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3">
                  <p className="text-[11px] font-medium text-emerald-800">Available Dates</p>
                  <p className="mt-0.5 text-lg sm:text-xl font-bold text-emerald-700">{monthAvailableCount}</p>
                </div>
                <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-3">
                  <p className="text-[11px] font-medium text-rose-800">Blocked Dates</p>
                  <p className="mt-0.5 text-lg sm:text-xl font-bold text-rose-700">{monthBlockedCount}</p>
                </div>
                <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3">
                  <p className="text-[11px] font-medium text-amber-800">Full Capacity</p>
                  <p className="mt-0.5 text-lg sm:text-xl font-bold text-amber-700">{monthFullCount}</p>
                </div>
              </div>

              {/* Month & Year Navigation Controls */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-[#FFF9F5] p-3">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={goToPrevMonth}
                    disabled={calendarYear === currentYear - 1 && calendarMonth === 0}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-white text-[#24384A] hover:border-[#D99A28] disabled:opacity-40 cursor-pointer"
                    aria-label="Previous month"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <select
                    value={calendarMonth}
                    onChange={(e) => setCalendarMonth(Number(e.target.value))}
                    className="rounded-lg border border-border bg-white px-2.5 py-1.5 text-xs font-semibold text-[#24384A]"
                    aria-label="Select month"
                  >
                    {MONTH_NAMES.map((name, idx) => (
                      <option key={name} value={idx}>
                        {name}
                      </option>
                    ))}
                  </select>
                  <select
                    value={calendarYear}
                    onChange={(e) => setCalendarYear(Number(e.target.value))}
                    className="rounded-lg border border-border bg-white px-2.5 py-1.5 text-xs font-semibold text-[#24384A]"
                    aria-label="Select year"
                  >
                    {[currentYear, currentYear + 1, currentYear + 2].map((yr) => (
                      <option key={yr} value={yr}>
                        {yr}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={goToNextMonth}
                    disabled={calendarYear === currentYear + 2 && calendarMonth === 11}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-white text-[#24384A] hover:border-[#D99A28] disabled:opacity-40 cursor-pointer"
                    aria-label="Next month"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setCalendarYear(currentYear);
                      setCalendarMonth(new Date().getMonth());
                    }}
                    className={`rounded-lg border px-2.5 py-1 text-xs font-medium cursor-pointer ${
                      calendarYear === currentYear
                        ? "border-[#D99A28] bg-[#D99A28]/10 text-[#24384A]"
                        : "border-border bg-white text-muted-foreground hover:border-[#D99A28]"
                    }`}
                  >
                    {currentYear} (Current)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setCalendarYear(currentYear + 1);
                      setCalendarMonth(0);
                    }}
                    className={`rounded-lg border px-2.5 py-1 text-xs font-medium cursor-pointer ${
                      calendarYear === currentYear + 1
                        ? "border-[#D99A28] bg-[#D99A28]/10 text-[#24384A]"
                        : "border-border bg-white text-muted-foreground hover:border-[#D99A28]"
                    }`}
                  >
                    {currentYear + 1} (Next Year)
                  </button>
                </div>
              </div>

              {/* Legend */}
              <div className="flex flex-wrap items-center gap-4 text-[11px] text-muted-foreground">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
                  Available
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-rose-500" />
                  Blocked (Unavailable)
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
                  Full Capacity (Overbooking Stopped)
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full ring-2 ring-[#24384A] bg-white" />
                  Today
                </span>
              </div>

              {/* Weekday Headers */}
              <div className="grid grid-cols-7 gap-2 text-center text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                {WEEKDAYS.map((wd) => (
                  <div key={wd} className="py-1">
                    {wd}
                  </div>
                ))}
              </div>

              {/* Calendar Grid */}
              <div className="grid grid-cols-7 gap-2 text-center text-xs">
                {Array.from({ length: calendarMeta.firstWeekday }).map((_, idx) => (
                  <div key={`empty-${idx}`} className="rounded-xl p-2.5" />
                ))}
                {calendarMeta.days.map(({ day, weekday, dateStr }) => {
                  const isBlocked = blockedDates.includes(dateStr);
                  const booked = bookedCountByDate[dateStr] || 0;
                  const isFull = !isBlocked && booked >= maxEventsPerDay;
                  const isToday = dateStr === todayStr;
                  return (
                    <button
                      key={dateStr}
                      type="button"
                      onClick={() => toggleDateBlock(dateStr)}
                      className={`rounded-xl border p-2 sm:p-2.5 transition-all cursor-pointer ${
                        isBlocked
                          ? "border-rose-300 bg-rose-50 text-rose-700 hover:bg-rose-100/70"
                          : isFull
                          ? "border-amber-300 bg-amber-50 text-amber-800"
                          : isToday
                          ? "border-[#24384A] ring-1 ring-[#24384A]/30 bg-emerald-50/50 text-[#24384A] hover:border-[#D99A28]"
                          : "border-emerald-200/80 bg-[#FFF9F5] text-[#24384A] hover:border-[#D99A28] hover:bg-emerald-50/40"
                      }`}
                    >
                      <div className="flex items-baseline justify-center gap-1">
                        <span className="text-sm font-bold">{day}</span>
                        <span className="text-[10px] font-medium opacity-70">{weekday}</span>
                      </div>
                      <div className="mt-1 text-[10px] font-semibold">
                        {isBlocked ? "Blocked" : isFull ? `Full (${booked}/${maxEventsPerDay})` : `${booked}/${maxEventsPerDay} Open`}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Blocked Dates Summary (Date with Day) */}
              {blockedDates.length > 0 && (
                <div className="border-t border-border pt-4 space-y-2">
                  <p className="text-xs font-semibold text-[#24384A]">
                  Blocked dates — tap to unblock
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {[...blockedDates].sort().map((dStr) => {
                      const [y, m, d] = dStr.split("-").map(Number);
                      const label =
                        y && m && d
                          ? new Date(y, m - 1, d).toLocaleDateString("en-IN", {
                              weekday: "short",
                              day: "numeric",
                              month: "short",
                              year: "numeric",
                            })
                          : dStr;
                      return (
                        <button
                          key={dStr}
                          type="button"
                          onClick={() => toggleDateBlock(dStr)}
                          title="Click to unblock"
                          className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-3 py-1 text-[11px] font-medium text-rose-700 hover:bg-rose-100 cursor-pointer"
                        >
                          <span>{label}</span>
                          <X className="h-3 w-3" />
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </section>
            );
          })()}

          {/* 4. Lead Inbox */}
          {activeStep === "inbox" && (
            <section className="rounded-2xl border border-border bg-white p-6 shadow-xs space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-serif text-xl font-semibold text-[#24384A]">Lead Inbox</h2>
                  <p className="text-xs text-muted-foreground">
                    Customer requests automatically matched within your {serviceRadiusKm} km service radius
                  </p>
                </div>
                <span className="rounded-full bg-[#FDF5E8] border border-[#E8BC60]/50 px-3 py-1 text-xs font-semibold text-[#24384A]">
                  {matchingRfqs.length} Matching {matchingRfqs.length === 1 ? "Lead" : "Leads"}
                </span>
              </div>

              {loadingRfqs && matchingRfqs.length === 0 ? (
                <p className="py-10 text-center text-xs text-muted-foreground">Loading matching leads...</p>
              ) : matchingRfqs.length === 0 ? (
                <div className="rounded-xl border border-dashed border-border bg-[#FFF9F5] py-10 px-4 text-center space-y-1">
                  <p className="text-sm font-medium text-[#24384A]">No matching customer requests yet</p>
                  <p className="text-xs text-muted-foreground">
                    New RFQs within {serviceRadiusKm} km of your studio will appear here automatically.
                  </p>
                </div>
              ) : (
                <div className="grid gap-4 md:grid-cols-2">
                  {matchingRfqs.map((r) => {
                    const cat = r.eventCategory || r.eventType;
                    const budgetText =
                      r.minBudget || r.maxBudget
                        ? `${r.minBudget ? formatINR(r.minBudget) : "₹0"} – ${
                            r.maxBudget ? formatINR(r.maxBudget) : "Flexible"
                          }`
                        : formatINR(r.budget || 0);
                    const submittedLabel = r.submittedAt
                      ? new Date(r.submittedAt).toLocaleDateString("en-GB", {
                          day: "2-digit",
                          month: "short",
                          year: "numeric",
                        })
                      : "Recent";

                    return (
                      <div
                        key={r.id}
                        className="flex flex-col justify-between rounded-xl border border-border bg-[#FFF9F5] p-4 space-y-3"
                      >
                        <div className="space-y-2.5">
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div>
                              <span className="font-mono text-[11px] font-semibold text-[#D99A28]">
                                {r.id}
                              </span>
                              <h3 className="font-semibold text-sm text-[#24384A]">
                                {cat} • {r.customerName}
                              </h3>
                            </div>
                            <span className="rounded-full bg-white border border-border px-2.5 py-0.5 text-[11px] font-semibold text-[#24384A]">
                              {r.status || "Submitted"}
                            </span>
                          </div>

                          <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-xs text-muted-foreground">
                            <span>
                              Date: <strong className="text-[#24384A]">{r.eventDate}</strong>
                              {r.eventTime ? ` (${r.eventTime})` : ""}
                            </span>
                            <span>
                              Distance: <strong className="text-emerald-700">{r.distanceKm} km</strong>
                            </span>
                            <span className="col-span-2 truncate">
                              Location:{" "}
                              <strong className="text-[#24384A]">
                                {r.city}
                                {r.pincode ? ` - ${r.pincode}` : ""}
                              </strong>
                            </span>
                            {r.venueAddress && (
                              <span className="col-span-2 truncate">
                                Venue: <strong className="text-[#24384A]">{r.venueAddress}</strong>
                              </span>
                            )}
                            <span>
                              Dimensions: <strong className="text-[#24384A]">{r.dimensions}</strong>
                            </span>
                            <span>
                              Budget: <strong className="text-[#24384A]">{budgetText}</strong>
                            </span>
                            <span className="col-span-2 text-[11px]">
                              Submitted: {submittedLabel}
                            </span>
                          </div>

                          <p className="line-clamp-2 text-xs text-[#24384A]/85 bg-white rounded-lg border border-border/70 p-2.5">
                            {r.requirements}
                          </p>

                          {(r.moodboardImages?.[0] || r.venueImages?.[0]) && (
                            <div className="grid grid-cols-2 gap-2">
                              {r.moodboardImages?.[0] && (
                                <img
                                  src={r.moodboardImages[0]}
                                  alt="Moodboard"
                                  className="h-20 w-full rounded-lg object-cover border border-border"
                                />
                              )}
                              {r.venueImages?.[0] && (
                                <img
                                  src={r.venueImages[0]}
                                  alt="Venue"
                                  className="h-20 w-full rounded-lg object-cover border border-border"
                                />
                              )}
                            </div>
                          )}
                        </div>

                        <div className="flex items-center gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => setViewingRfq(r)}
                            className="flex-1 rounded-xl border border-[#24384A] bg-white py-2 text-xs font-semibold text-[#24384A] hover:bg-[#FFF9F5] cursor-pointer"
                          >
                            View Details
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedRfqId(r.id);
                              setActiveStep("quotes");
                            }}
                            className="flex-1 rounded-xl bg-[#24384A] py-2 text-xs font-semibold text-white hover:bg-[#1B2B3A] cursor-pointer"
                          >
                            Prepare Quote
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* View Complete Customer Request Modal */}
              {viewingRfq && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
                  <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-border bg-white p-6 shadow-xl space-y-5">
                    <div className="flex items-start justify-between gap-3 border-b border-border pb-4">
                      <div>
                        <span className="font-mono text-xs font-semibold text-[#D99A28]">
                          {viewingRfq.id} • {viewingRfq.status || "Submitted"}
                        </span>
                        <h3 className="mt-1 font-serif text-2xl font-semibold text-[#24384A]">
                          {viewingRfq.eventCategory || viewingRfq.eventType} — {viewingRfq.customerName}
                        </h3>
                        {viewingRfq.submittedAt && (
                          <p className="text-[11px] text-muted-foreground mt-0.5">
                            Submitted on {new Date(viewingRfq.submittedAt).toLocaleString()}
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => setViewingRfq(null)}
                        className="rounded-full border border-border px-3 py-1 text-xs font-semibold text-muted-foreground hover:text-[#24384A] cursor-pointer"
                      >
                        Close
                      </button>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2 text-xs">
                      <div className="rounded-xl bg-[#FFF9F5] border border-border p-3 space-y-1">
                        <p className="font-semibold text-[#24384A]">Event &amp; Venue</p>
                        <p>
                          Date &amp; Time:{" "}
                          <strong>
                            {viewingRfq.eventDate}
                            {viewingRfq.eventTime ? ` at ${viewingRfq.eventTime}` : ""}
                          </strong>
                        </p>
                        {viewingRfq.venueName && (
                          <p>
                            Venue Name: <strong>{viewingRfq.venueName}</strong>
                          </p>
                        )}
                        <p>
                          Address: <strong>{viewingRfq.venueAddress || "—"}</strong>
                        </p>
                        <p>
                          Location:{" "}
                          <strong>
                            {viewingRfq.city}
                            {viewingRfq.pincode ? ` - ${viewingRfq.pincode}` : ""} ({viewingRfq.distanceKm} km away)
                          </strong>
                        </p>
                        <p>
                          Dimensions: <strong>{viewingRfq.dimensions}</strong>
                        </p>
                      </div>

                      <div className="rounded-xl bg-[#FFF9F5] border border-border p-3 space-y-1">
                        <p className="font-semibold text-[#24384A]">Budget &amp; Customer</p>
                        <p>
                          Budget:{" "}
                          <strong>
                            {viewingRfq.minBudget || viewingRfq.maxBudget
                              ? `${viewingRfq.minBudget ? formatINR(viewingRfq.minBudget) : "₹0"} – ${
                                  viewingRfq.maxBudget ? formatINR(viewingRfq.maxBudget) : "Flexible"
                                }`
                              : formatINR(viewingRfq.budget || 0)}
                          </strong>
                        </p>
                        <p>
                          Customer: <strong>{viewingRfq.customerName}</strong>
                        </p>
                        {viewingRfq.customerEmail && (
                          <p>
                            Email: <strong>{viewingRfq.customerEmail}</strong>
                          </p>
                        )}
                        {viewingRfq.customerPhone && (
                          <p>
                            Mobile: <strong>{viewingRfq.customerPhone}</strong>
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <p className="text-xs font-semibold text-[#24384A]">Decoration Requirements</p>
                      <p className="rounded-xl border border-border bg-[#FFF9F5] p-3 text-xs leading-relaxed text-[#24384A]">
                        {viewingRfq.requirements}
                      </p>
                    </div>

                    {viewingRfq.moodboardImages && viewingRfq.moodboardImages.length > 0 && (
                      <div className="space-y-2">
                        <p className="text-xs font-semibold text-[#24384A]">
                          Reference Moodboard Images ({viewingRfq.moodboardImages.length})
                        </p>
                        <div className="grid grid-cols-3 gap-2">
                          {viewingRfq.moodboardImages.map((img, i) => (
                            <img
                              key={`${img}-${i}`}
                              src={img}
                              alt={`Moodboard ${i + 1}`}
                              className="h-24 w-full rounded-lg object-cover border border-border"
                            />
                          ))}
                        </div>
                      </div>
                    )}

                    {viewingRfq.venueImages && viewingRfq.venueImages.length > 0 && (
                      <div className="space-y-2">
                        <p className="text-xs font-semibold text-[#24384A]">
                          Venue Images ({viewingRfq.venueImages.length})
                        </p>
                        <div className="grid grid-cols-3 gap-2">
                          {viewingRfq.venueImages.map((img, i) => (
                            <img
                              key={`${img}-${i}`}
                              src={img}
                              alt={`Venue ${i + 1}`}
                              className="h-24 w-full rounded-lg object-cover border border-border"
                            />
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="flex justify-end gap-2 pt-2 border-t border-border">
                      <button
                        type="button"
                        onClick={() => setViewingRfq(null)}
                        className="rounded-full border border-border px-5 py-2 text-xs font-semibold text-[#24384A] cursor-pointer"
                      >
                        Close
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedRfqId(viewingRfq.id);
                          setViewingRfq(null);
                          setActiveStep("quotes");
                        }}
                        className="rounded-full bg-[#D99A28] px-6 py-2 text-xs font-semibold text-white cursor-pointer"
                      >
                        Prepare Quote
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </section>
          )}

          {/* 5. Quote Builder */}
          {activeStep === "quotes" && (
            <section className="rounded-2xl border border-border bg-white p-6 shadow-xs space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-serif text-xl font-semibold">
                  Quote for {selectedRfqId || "Customer Request"}
                </h2>
                {rfqs.length > 0 && (
                  <select
                    value={selectedRfqId}
                    onChange={(e) => setSelectedRfqId(e.target.value)}
                    className="rounded-xl border border-border bg-[#FFF9F5] px-3 py-2 text-xs font-medium text-[#24384A]"
                  >
                    {rfqs.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.id} — {r.eventCategory || r.eventType} ({r.city})
                      </option>
                    ))}
                  </select>
                )}
              </div>
              <form onSubmit={handleSubmitQuote} className="grid gap-4 sm:grid-cols-2">
                <label className="space-y-1 text-xs font-medium">
                  <span>Material Cost (₹)</span>
                  <input type="number" min={0} value={materialCost} onChange={(e) => setMaterialCost(e.target.value)} placeholder="Enter material cost" className="w-full rounded-xl border border-border px-3 py-2 text-sm" />
                </label>
                <label className="space-y-1 text-xs font-medium">
                  <span>Labour Cost (₹)</span>
                  <input type="number" min={0} value={labourCost} onChange={(e) => setLabourCost(e.target.value)} placeholder="Enter labour cost" className="w-full rounded-xl border border-border px-3 py-2 text-sm" />
                </label>
                <label className="space-y-1 text-xs font-medium">
                  <span>Transport Cost (₹)</span>
                  <input type="number" min={0} value={transportCost} onChange={(e) => setTransportCost(e.target.value)} placeholder="Enter transport cost" className="w-full rounded-xl border border-border px-3 py-2 text-sm" />
                </label>
                <label className="space-y-1 text-xs font-medium">
                  <span>GST / Taxes (%)</span>
                  <input type="number" min={0} value={taxRate} onChange={(e) => setTaxRate(e.target.value)} placeholder="e.g. 18" className="w-full rounded-xl border border-border px-3 py-2 text-sm" />
                </label>
                <label className="sm:col-span-2 space-y-1 text-xs font-medium">
                  <span>Reply Message / Quotation Notes to Customer</span>
                  <textarea
                    rows={3}
                    value={quoteMessage}
                    onChange={(e) => setQuoteMessage(e.target.value)}
                    placeholder="Share inclusions, floral/lighting theme notes, setup timeline, or a personal reply to the customer..."
                    className="w-full rounded-xl border border-border px-3 py-2 text-sm"
                  />
                </label>
                <div className="sm:col-span-2 flex items-center justify-between rounded-xl bg-[#FFF9F5] p-4 border border-border">
                  <div className="text-xs space-y-0.5">
                    <div>Taxes: {formatINR(quoteTaxes)}</div>
                    <div className="text-base font-bold text-[#24384A]">Total Quote: {formatINR(quoteTotal)}</div>
                  </div>
                  <button type="submit" className="rounded-xl bg-[#D99A28] px-5 py-2.5 text-xs font-semibold text-white cursor-pointer">
                    Submit Quotation
                  </button>
                </div>
              </form>
              {submittedQuotes.length > 0 && (
                <div className="space-y-3 border-t border-border pt-4">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#24384A]">
                    Sent Quotations ({submittedQuotes.length})
                  </h3>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {submittedQuotes.map((q) => (
                      <div
                        key={q.id}
                        className="rounded-xl border border-border bg-[#FFF9F5] p-3.5 text-xs space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono font-semibold text-[#24384A]">
                            {q.rfqId} • {q.id}
                          </span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                              q.status === "Accepted"
                                ? "bg-emerald-100 text-emerald-800"
                                : "bg-[#FDF5E8] text-[#B87E1A]"
                            }`}
                          >
                            {q.status || "Submitted"}
                          </span>
                        </div>
                        <div className="font-bold text-sm text-[#D99A28]">
                          {formatINR(q.total)}
                        </div>
                        {q.replyMessage && (
                          <p className="text-muted-foreground leading-relaxed">
                            {q.replyMessage}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </section>
          )}

          {/* 6. Studio Bookings & Contract */}
          {activeStep === "booking" && (
            <section className="rounded-2xl border border-border bg-white p-4 sm:p-6 shadow-xs space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
                <h2 className="font-serif text-xl font-semibold">Bookings</h2>
                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-[#FCE8E5] px-3 py-1 text-xs font-semibold text-[#24384A]">
                    {studioBookings.length} {studioBookings.length === 1 ? "Booking" : "Bookings"}
                  </span>
                  <button
                    type="button"
                    onClick={async () => {
                      if (!decoratorId) return;
                      const res = await fetch(
                        `/api/bookings?decoratorId=${encodeURIComponent(decoratorId)}`,
                        { cache: "no-store" }
                      ).catch(() => null);
                      const data = await res?.json().catch(() => null);
                      if (data?.ok && Array.isArray(data.bookings)) {
                        setApiStudioBookings(data.bookings);
                        notify("Studio bookings refreshed.");
                      }
                    }}
                    className="rounded-xl border border-border bg-[#FFF9F5] px-3 py-1.5 text-xs font-semibold text-[#24384A] hover:border-[#D99A28] cursor-pointer"
                  >
                    Refresh
                  </button>
                </div>
              </div>

              {/* Studio 40% Advance & 60% Escrow Summary */}
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4">
                  <p className="text-[11px] font-medium text-emerald-800">
                    40% Advance Received
                  </p>
                  <p className="font-serif text-2xl font-bold text-emerald-700 mt-1">
                    {formatINR(totalAdvanceReceived)}
                  </p>
                </div>
                <div className="rounded-xl border border-border bg-[#FFF9F5] p-4">
                  <p className="text-[11px] font-medium text-muted-foreground">
                    Pending 60% Settlement
                  </p>
                  <p className="font-serif text-2xl font-bold text-[#24384A] mt-1">
                    {formatINR(totalPending60)}
                  </p>
                </div>
                <div className="rounded-xl border border-border bg-[#FFF9F5] p-4">
                  <p className="text-[11px] font-medium text-muted-foreground">
                    Settled 60% Payouts
                  </p>
                  <p className="font-serif text-2xl font-bold text-[#D99A28] mt-1">
                    {formatINR(totalSettled60)}
                  </p>
                </div>
              </div>

              {studioBookings.length === 0 ? (
                <div className="rounded-xl border border-dashed border-border bg-[#FFF9F5] p-8 text-center text-xs text-muted-foreground">
                  No bookings yet
                </div>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2">
                  {studioBookings.map((b) => {
                    const total = Number(b.totalAmount) || 0;
                    const adv40 = b.advanceAmount ?? Math.round(total * 0.4);
                    const rem60 = b.remainingAmount ?? total - adv40;
                    const currentStage = b.workflowStage || "Booking Confirmed";
                    const currentIdx = DECORATOR_WORKFLOW_STAGES.indexOf(currentStage);
                    const nextStage =
                      currentIdx >= 0 && currentIdx < DECORATOR_WORKFLOW_STAGES.length - 1
                        ? DECORATOR_WORKFLOW_STAGES[currentIdx + 1]
                        : null;

                    return (
                      <div
                        key={b.id}
                        className="rounded-xl border border-border bg-[#FFF9F5] p-4 space-y-3"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <span className="font-mono text-[11px] text-muted-foreground">
                              {b.id}
                            </span>
                            <h3 className="font-semibold text-sm text-[#24384A] truncate">
                              {b.eventTitle || "Event Decoration"}
                            </h3>
                            {b.category && (
                              <p className="text-[11px] capitalize text-[#D99A28] font-medium">
                                {b.category}
                              </p>
                            )}
                          </div>
                          <span className="rounded-full bg-[#FCE8E5] px-2.5 py-1 text-[11px] font-semibold text-[#24384A] shrink-0">
                            {currentStage}
                          </span>
                        </div>

                        <div className="space-y-1 text-xs text-muted-foreground border-t border-border pt-2.5">
                          <p>
                            <span className="font-medium text-[#24384A]">Customer:</span>{" "}
                            {b.customerName || "Customer"}
                            {b.customerPhone ? ` • ${b.customerPhone}` : ""}
                          </p>
                          {b.customerEmail && (
                            <p className="truncate">
                              <span className="font-medium text-[#24384A]">Email:</span>{" "}
                              {b.customerEmail}
                            </p>
                          )}
                          <p>
                            <span className="font-medium text-[#24384A]">Date:</span>{" "}
                            {b.eventDate || b.date || "Scheduled"}
                          </p>
                          <p>
                            <span className="font-medium text-[#24384A]">Venue:</span>{" "}
                            {b.venue || city}
                          </p>
                        </div>

                        {total > 0 && (
                          <div className="rounded-lg border border-border bg-white p-2.5 text-xs space-y-1">
                            <div className="flex justify-between">
                              <span className="text-muted-foreground">40% Advance Credited</span>
                              <span className="font-semibold text-emerald-700">
                                {formatINR(adv40)}
                              </span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-muted-foreground">
                                60% Balance {b.settled60 ? "(Settled)" : "(Pending)"}
                              </span>
                              <span className="font-semibold text-[#24384A]">
                                {formatINR(rem60)}
                              </span>
                            </div>
                            <div className="flex justify-between border-t border-border pt-1 font-bold text-[#24384A]">
                              <span>Total Amount</span>
                              <span className="text-[#D99A28]">{formatINR(total)}</span>
                            </div>
                          </div>
                        )}

                        {nextStage ? (
                          <button
                            type="button"
                            onClick={() => {
                              const patch: Partial<StoredBooking> = {
                                workflowStage: nextStage,
                              };
                              if (nextStage === "Remaining 60% Payment Settlement") {
                                patch.settled60 = true;
                                patch.status = "Setup In Progress";
                              }
                              if (nextStage === "Teardown") {
                                patch.teardownDone = true;
                                patch.status = "Completed";
                              }
                              updateBookingWorkflow(b.id, patch);
                              notify(`Booking ${b.id} moved to: ${nextStage}`);
                            }}
                            className="w-full rounded-xl bg-[#24384A] py-2 text-xs font-semibold text-white hover:bg-[#1B2B3A] cursor-pointer"
                          >
                            Next: {nextStage}
                          </button>
                        ) : (
                          <div className="rounded-xl bg-emerald-50 border border-emerald-200 py-2 text-center text-xs font-semibold text-emerald-700">
                            Teardown Completed
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="grid gap-3 sm:grid-cols-2 pt-2 border-t border-border">
                <button
                  type="button"
                  onClick={() => setSlotLockedUntil("10:00 mins active")}
                  className="rounded-xl border border-border bg-[#FFF9F5] p-3 text-left text-xs font-medium cursor-pointer"
                >
                  1. Lock Event Date Slot (10 mins): <strong>{slotLockedUntil || "Click to Lock"}</strong>
                </button>
                <button
                  type="button"
                  onClick={() => setContractGenerated(true)}
                  className="rounded-xl border border-border bg-[#FFF9F5] p-3 text-left text-xs font-medium cursor-pointer"
                >
                  2. Digital PDF Service Contract: <strong>{contractGenerated ? "Generated (PDF Ready)" : "Generate PDF"}</strong>
                </button>
                <button
                  type="button"
                  onClick={() => setAdvancePaid(true)}
                  className="rounded-xl border border-border bg-[#FFF9F5] p-3 text-left text-xs font-medium cursor-pointer"
                >
                  3. 40% Advance Escrow ({formatINR(advance40)}): <strong>{advancePaid ? "Held in Escrow" : "Collect 40% Advance"}</strong>
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    setBookingConfirmed(true);
                    await postOp("lock_and_confirm_booking", {
                      id: `BK-${Date.now().toString().slice(-6)}`,
                      decoratorId,
                      decoratorName: studioName,
                      status: "Confirmed",
                      advance40,
                    });
                    notify("Booking confirmed with 40% escrow.");
                  }}
                  className="rounded-xl bg-[#24384A] p-3 text-xs font-semibold text-white cursor-pointer"
                >
                  {bookingConfirmed ? "Booking Confirmed" : "4. Confirm Booking"}
                </button>
              </div>
            </section>
          )}

          {/* 7. Pre-Event Readiness & Execution */}
          {activeStep === "execution" && (
            <section className="rounded-2xl border border-border bg-white p-6 shadow-xs space-y-4">
              <h2 className="font-serif text-xl font-semibold">GPS Check-in</h2>
              <div className="rounded-xl border border-border bg-[#FFF9F5] p-4 text-xs flex items-center justify-between">
                <span>48-hour reminder</span>
                <button
                  type="button"
                  onClick={() => setReminder48hSent(true)}
                  className="rounded-lg bg-emerald-600 px-3 py-1 text-white font-medium"
                >
                  {reminder48hSent ? "Sent (48h)" : "Send Reminder"}
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-4">
                <label className="text-xs font-medium space-y-1">
                  <span>Distance from venue (metres)</span>
                  <input type="number" value={gpsDistanceM} onChange={(e) => setGpsDistanceM(Number(e.target.value))} className="block w-40 rounded-xl border border-border px-3 py-2 text-sm" />
                </label>
                <button
                  type="button"
                  onClick={handleGpsCheckin}
                  className="rounded-xl bg-[#D99A28] px-5 py-2.5 text-xs font-semibold text-white cursor-pointer mt-4"
                >
                  Check in (within 200m)
                </button>
              </div>
              {gpsCheckedInAt && (
                <p className="text-xs font-medium text-emerald-700">
                  Checked in at {gpsCheckedInAt} ({gpsDistanceM}m from venue).
                </p>
              )}
            </section>
          )}

          {/* 8. Before / After Photos */}
          {activeStep === "photos" && (
            <section className="rounded-2xl border border-border bg-white p-6 shadow-xs space-y-4">
              <h2 className="font-serif text-xl font-semibold">Before & After Photos</h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-xl border border-border bg-[#FFF9F5] p-4 space-y-3">
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span>Before Decoration</span>
                    <Upload className="h-4 w-4 text-[#D99A28]" />
                  </div>
                  <input type="file" accept="image/*" onChange={(e) => handlePhotoUpload("before", e)} className="text-xs" />
                  {beforePhotos.map((p, i) => (
                    <div key={i} className="space-y-1">
                      <img src={p.url} alt="Before" className="h-28 w-full rounded-lg object-cover" />
                      <p className="text-[10px] text-muted-foreground">{p.ts}</p>
                    </div>
                  ))}
                </div>
                <div className="rounded-xl border border-border bg-[#FFF9F5] p-4 space-y-3">
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span>After Decoration</span>
                    <Upload className="h-4 w-4 text-[#D99A28]" />
                  </div>
                  <input type="file" accept="image/*" onChange={(e) => handlePhotoUpload("after", e)} className="text-xs" />
                  {afterPhotos.map((p, i) => (
                    <div key={i} className="space-y-1">
                      <img src={p.url} alt="After" className="h-28 w-full rounded-lg object-cover" />
                      <p className="text-[10px] text-muted-foreground">{p.ts}</p>
                    </div>
                  ))}
                </div>
              </div>
            </section>
          )}

          {/* 9. Customer Sign-Off & 60% Payment */}
          {activeStep === "signoff" && (
            <section className="rounded-2xl border border-border bg-white p-6 shadow-xs space-y-4">
              <h2 className="font-serif text-xl font-semibold">Sign-off & Payout</h2>
              <div className="rounded-xl border border-border bg-[#FFF9F5] p-4 text-xs space-y-1.5">
                <div className="flex justify-between"><span>Remaining 60% Escrow Release</span><strong>{formatINR(remaining60)}</strong></div>
                <div className="flex justify-between"><span>Platform Commission (10%)</span><span>-{formatINR(platformCommission)}</span></div>
                <div className="flex justify-between"><span>GST / TCS (1%)</span><span>-{formatINR(gstTcs)}</span></div>
                <div className="flex justify-between border-t border-border pt-2 text-sm font-bold text-[#24384A]">
                  <span>Net Settlement to {bankName ? `${bankName} (${bankAccountNumber || "••••"})` : "Registered Bank Account"}</span>
                  <span>{formatINR(netSettlement)}</span>
                </div>
              </div>
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => setCustomerSignedOff(true)}
                  className="rounded-xl border border-border px-4 py-2 text-xs font-medium cursor-pointer"
                >
                  {customerSignedOff ? "Sign-off completed" : "Customer sign-off"}
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    setEscrowReleased(true);
                    await postOp("customer_signoff", { decoratorId, bookingId: "BK-101", netSettlement });
                    notify("60% escrow released & net settlement initiated.");
                  }}
                  className="rounded-xl bg-[#24384A] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
                >
                  {escrowReleased ? "Payout sent" : "Release 60% payout"}
                </button>
              </div>
            </section>
          )}

          {/* 10. Teardown Closure */}
          {activeStep === "teardown" && (
            <section className="rounded-2xl border border-border bg-white p-6 shadow-xs space-y-4">
              <h2 className="font-serif text-xl font-semibold">Teardown & Ratings</h2>
              <div className="flex flex-wrap gap-3">
                <button type="button" onClick={() => setPropsRetrieved(true)} className="rounded-xl border border-border px-4 py-2 text-xs font-medium cursor-pointer">
                  {propsRetrieved ? "Props Retrieved" : "Log Prop Retrieval"}
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    setTeardownConfirmed(true);
                    await postOp("confirm_teardown", { decoratorId, bookingId: "BK-101", customerRating, decoratorRating });
                    notify("Teardown confirmed & booking ticket closed.");
                  }}
                  className="rounded-xl bg-[#24384A] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
                >
                  {teardownConfirmed ? "Ticket closed" : "Close ticket"}
                </button>
              </div>
              <div className="grid gap-4 sm:grid-cols-2 pt-2">
                <label className="text-xs font-medium space-y-1">
                  <span className="flex items-center gap-1"><Star className="h-3.5 w-3.5 text-[#D99A28]" /> Customer rating (1-5)</span>
                  <input type="number" min={1} max={5} value={customerRating} onChange={(e) => setCustomerRating(Number(e.target.value))} className="w-24 rounded-xl border border-border px-3 py-1.5 text-sm" />
                </label>
                <label className="text-xs font-medium space-y-1">
                  <span className="flex items-center gap-1"><Star className="h-3.5 w-3.5 text-[#D99A28]" /> Your rating (1-5)</span>
                  <input type="number" min={1} max={5} value={decoratorRating} onChange={(e) => setDecoratorRating(Number(e.target.value))} className="w-24 rounded-xl border border-border px-3 py-1.5 text-sm" />
                </label>
              </div>
            </section>
          )}

          {/* 11. Execution & Payout Ledger */}
          {activeStep === "ledger" && (
            <section className="rounded-2xl border border-border bg-white p-6 shadow-xs space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-serif text-xl font-semibold">Payouts</h2>
                </div>
                <span className="rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-xs font-semibold text-emerald-700">
                  Settled 60%: {formatINR(totalSettled60)}
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-border text-muted-foreground">
                    <tr>
                      <th className="py-2 pr-3">Booking</th>
                      <th className="py-2 pr-3">Event Date</th>
                      <th className="py-2 pr-3">Execution Status</th>
                      <th className="py-2 pr-3">Gross Total</th>
                      <th className="py-2 pr-3">Net Payout (after 11%)</th>
                      <th className="py-2">Documents</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(studioBookings.length > 0
                      ? studioBookings
                      : [
                          {
                            id: "BK-101",
                            eventTitle: selectedRfqId,
                            eventDate: "2026-12-22",
                            workflowStage: teardownConfirmed ? "Teardown" : "Booking Confirmed",
                            totalAmount: quoteTotal,
                            settled60: escrowReleased,
                          } as StoredBooking,
                        ]
                    ).map((bk) => {
                      const gross = Number(bk.totalAmount) || 0;
                      const net = Math.round(gross * 0.89);
                      return (
                        <tr key={bk.id} className="border-b border-border/60">
                          <td className="py-3 pr-3 font-medium">
                            {bk.id} • {bk.eventTitle}
                          </td>
                          <td className="py-3 pr-3 text-muted-foreground">
                            {bk.eventDate || bk.date || "—"}
                          </td>
                          <td className="py-3 pr-3">
                            <span className="rounded-full bg-[#FFF9F5] border border-border px-2 py-0.5 text-[10px] font-semibold">
                              {bk.workflowStage || bk.status || "Active"}
                            </span>
                          </td>
                          <td className="py-3 pr-3">{formatINR(gross)}</td>
                          <td className="py-3 pr-3 font-semibold text-emerald-700">{formatINR(net)}</td>
                          <td className="py-3 flex flex-wrap gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                const content = [
                                  `GST TAX INVOICE — ${studioName || "Decorator Studio"}`,
                                  `Booking ID: ${bk.id}`,
                                  `Event: ${bk.eventTitle}`,
                                  `Gross Amount: ${formatINR(gross)}`,
                                  `Platform Commission (10%): -${formatINR(Math.round(gross * 0.1))}`,
                                  `GST / TCS (1%): -${formatINR(Math.round(gross * 0.01))}`,
                                  `Net Settlement: ${formatINR(net)}`,
                                ].join("\n");
                                const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
                                const url = URL.createObjectURL(blob);
                                const a = document.createElement("a");
                                a.href = url;
                                a.download = `gst-invoice-${bk.id}.txt`;
                                a.click();
                                URL.revokeObjectURL(url);
                                notify(`GST Invoice for ${bk.id} downloaded.`);
                              }}
                              className="inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1 hover:bg-[#FFF9F5] cursor-pointer"
                            >
                              <Download className="h-3 w-3" /> GST Invoice
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                const csv = `Booking ID,Event,Date,Gross,Commission 10%,TCS 1%,Net Settlement\n${bk.id},"${bk.eventTitle}",${bk.eventDate || bk.date || ""},${gross},${Math.round(gross * 0.1)},${Math.round(gross * 0.01)},${net}\n`;
                                const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
                                const url = URL.createObjectURL(blob);
                                const a = document.createElement("a");
                                a.href = url;
                                a.download = `settlement-${bk.id}.csv`;
                                a.click();
                                URL.revokeObjectURL(url);
                                notify(`Settlement Report CSV for ${bk.id} downloaded.`);
                              }}
                              className="inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1 hover:bg-[#FFF9F5] cursor-pointer"
                            >
                              <Download className="h-3 w-3" /> Settlement CSV
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* 12. Reporting */}
          {activeStep === "reports" && (
            <section className="rounded-2xl border border-border bg-white p-6 shadow-xs space-y-4">
              <h2 className="font-serif text-xl font-semibold">Reports</h2>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {[
                  {
                    title: "Daily Booking & GMV",
                    metric: `${formatINR(totalStudioGmv || quoteTotal)} GMV`,
                    sub: `${studioBookings.length} Confirmed • 40% Advance: ${formatINR(totalAdvanceReceived || advance40)}`,
                  },
                  {
                    title: "RFQ Conversion Funnel",
                    metric: `${matchingRfqs.length} RFQs → ${submittedQuotes.length} Bids`,
                    sub: `${studioBookings.length} Confirmed Booking(s)`,
                  },
                  {
                    title: "Escrow & Settlement EOD",
                    metric: `Held: ${formatINR(totalPending60 || advance40)}`,
                    sub: `Released: ${formatINR(totalSettled60 || (escrowReleased ? netSettlement : 0))}`,
                  },
                  {
                    title: "On-Time Execution & SLA",
                    metric: gpsCheckedInAt ? "100% GPS On-Time" : "Ready for Check-in",
                    sub: `${beforePhotos.length + afterPhotos.length} Photos • ${teardownConfirmed ? "Teardown Done" : "Active"}`,
                  },
                  {
                    title: "Decorator Performance",
                    metric: `${customerRating}.0 ★ Rating`,
                    sub: "0 Cancellations • 0 Disputes",
                  },
                  {
                    title: "GST & Tax Ledger",
                    metric: `Commission: ${formatINR(Math.round((totalStudioGmv || quoteTotal) * 0.1))}`,
                    sub: `TCS (1%): ${formatINR(Math.round((totalStudioGmv || quoteTotal) * 0.01))}`,
                  },
                ].map((rep) => (
                  <div key={rep.title} className="rounded-xl border border-border bg-[#FFF9F5] p-4 space-y-1">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-[#24384A]">
                      <IndianRupee className="h-3.5 w-3.5 text-[#D99A28]" />
                      {rep.title}
                    </div>
                    <p className="text-base font-bold">{rep.metric}</p>
                    <p className="text-[11px] text-muted-foreground">{rep.sub}</p>
                  </div>
                ))}
              </div>
            </section>
          )}
        </main>
      </div>
    </div>
  );
}
