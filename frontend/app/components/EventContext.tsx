"use client";

import React, { createContext, useContext, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import {
  BookingRecord,
  CATEGORIES,
  CategoryId,
  DecorPackage,
  INITIAL_BOOKING,
  BidQuote,
  PACKAGES,
} from "../data/marketplace";

export interface RfqSubmission {
  eventType: string;
  eventDate: string;
  city: string;
  lengthFt: string;
  widthFt: string;
  heightFt: string;
  budget: number;
  notes: string;
  images: string[];
}

export interface DecoratorProfile {
  id: string;
  studioName: string;
  ownerName: string;
  email: string;
  password: string;
  phone: string;
  city: string;
  businessDetails?: string;
  profileImage?: string;
  gst: string;
  pan: string;
  aadhaar: string;
  gstCertFile?: string;
  panCardFile?: string;
  aadhaarCardFile?: string;
  gstCertData?: string;
  panCardData?: string;
  aadhaarCardData?: string;
  bankAccountName: string;
  bankAccountNumber: string;
  ifsc: string;
  bankName: string;
  categoryPhotos?: Record<string, string[]>;
  previousPhotos: string[];
  status: "Pending" | "Approved" | "Rejected";
  reviewNote?: string;
  reviewedAt?: string;
  registeredAt?: string;
  createdAt: string;
}

export interface CustomerProfile {
  id: string;
  name: string;
  email: string;
  password: string;
  phone: string;
  city: string;
  eventInterest: string;
  registeredAt: string;
}

export interface AuthSession {
  role: "customer" | "decorator" | "admin";
  adminRole?: "operations_admin" | "super_admin";
  permissions?: string[];
  id: string;
  name: string;
  email: string;
}

const INITIAL_DECORATOR_PROFILES: DecoratorProfile[] = [
  {
    id: "dec-pending-1",
    studioName: "Lotus Bloom Decor",
    ownerName: "Priya Sundaram",
    email: "priya@lotusbloom.in",
    password: "pass123",
    phone: "+91 98402 11890",
    city: "Chennai",
    gst: "33AABCL1234F1Z5",
    pan: "AABCL1234F",
    aadhaar: "4821 9034 7712",
    bankAccountName: "Lotus Bloom Decor Pvt Ltd",
    bankAccountNumber: "50100293847120",
    ifsc: "HDFC0001204",
    bankName: "HDFC Bank",
    previousPhotos: [
      "https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=600&q=80",
      "https://images.unsplash.com/photo-1583939003579-730e3918a45a?auto=format&fit=crop&w=600&q=80",
    ],
    status: "Pending",
    createdAt: "05 Dec 2026",
  },
  {
    id: "d1",
    studioName: "Veda Atelier",
    ownerName: "Arjun Menon",
    email: "veda@decoration.studio",
    password: "pass123",
    phone: "+91 98401 22410",
    city: "Chennai",
    gst: "33AABCV9981K1Z2",
    pan: "AABCV9981K",
    aadhaar: "6190 4421 3098",
    bankAccountName: "Veda Atelier Studio",
    bankAccountNumber: "00482910039481",
    ifsc: "ICIC0000482",
    bankName: "ICICI Bank",
    previousPhotos: [
      "https://images.unsplash.com/photo-1519225421980-715cb0215aed?auto=format&fit=crop&w=600&q=80",
    ],
    status: "Approved",
    createdAt: "01 Dec 2026",
  },
];

const INITIAL_CUSTOMERS: CustomerProfile[] = [
  {
    id: "cust-1",
    name: "Ananya Krishnan",
    email: "ananya@gmail.com",
    password: "pass123",
    phone: "+91 98410 55231",
    city: "Chennai",
    eventInterest: "Wedding",
    registeredAt: "05 Dec 2026",
  },
  {
    id: "cust-2",
    name: "Vikram Rao",
    email: "vikram@techcorp.in",
    password: "pass123",
    phone: "+91 99001 44120",
    city: "Bengaluru",
    eventInterest: "Corporate",
    registeredAt: "04 Dec 2026",
  },
];

export interface ManagedCategoryItem {
  id: string;
  slug: CategoryId;
  label: string;
  image: string;
  active: boolean;
  createdBy: string;
}

export interface DecoratorNotification {
  id: string;
  decoratorId: string;
  decoratorName: string;
  customerName: string;
  customerPhone: string;
  eventDate: string;
  venue: string;
  createdAt: string;
  read: boolean;
}

export type WorkflowStage =
  | "Booking Confirmed"
  | "Prepare Event"
  | "GPS Check-in"
  | "Upload Photos"
  | "Customer Sign-Off"
  | "Remaining 60% Payment Settlement"
  | "Teardown";

export interface StoredBooking {
  id: string;
  eventTitle: string;
  category?: string;
  date: string;
  eventDate?: string;
  venue: string;
  decoratorId?: string;
  decoratorName: string;
  customerId?: string;
  customerName?: string;
  customerEmail?: string;
  customerPhone?: string;
  totalAmount: number;
  advanceAmount?: number;
  remainingAmount?: number;
  advancePaid?: boolean;
  contractAccepted?: boolean;
  workflowStage?: WorkflowStage;
  settled60?: boolean;
  teardownDone?: boolean;
  status: string;
  createdAt?: string;
}

interface EventContextValue {
  selectedCategory: CategoryId;
  setSelectedCategory: (cat: CategoryId) => void;
  selectedPackage: DecorPackage | null;
  setSelectedPackage: (pkg: DecorPackage | null) => void;
  packages: DecorPackage[];
  addDecoratorPackage: (pkg: Omit<DecorPackage, "id" | "rating" | "reviews">) => void;
  updateDecoratorPackage: (id: string, updates: Partial<DecorPackage>) => Promise<void>;
  deleteDecoratorPackage: (id: string) => Promise<void>;
  rfq: RfqSubmission | null;
  submitRfq: (data: RfqSubmission) => void;
  booking: BookingRecord;
  bookingsList: StoredBooking[];
  updateBookingStatus: (id: string, status: string) => Promise<void>;
  updateBookingWorkflow: (id: string, patch: Partial<StoredBooking>) => void;
  acceptBid: (bid: BidQuote) => void;
  bookPackage: (pkg: DecorPackage) => void;
  verifyPhoto: (photoId: string) => void;
  decoratorsList: DecoratorProfile[];
  registerDecorator: (
    profile: Omit<DecoratorProfile, "id" | "status" | "createdAt">
  ) => Promise<DecoratorProfile>;
  approveDecorator: (
    id: string,
    status: "Approved" | "Rejected",
    reviewNote?: string
  ) => void;
  deleteDecoratorDocument: (
    id: string,
    docType: "gst" | "pan" | "aadhaar"
  ) => Promise<void>;
  deleteDecoratorPhoto: (id: string, photoUrl: string) => Promise<void>;
  refreshStore: () => Promise<void>;
  customersList: CustomerProfile[];
  registerCustomer: (
    profile: Omit<CustomerProfile, "id" | "registeredAt">
  ) => Promise<CustomerProfile>;
  session: AuthSession | null;
  loginByCredentials: (
    email: string,
    password: string
  ) => Promise<{ ok: boolean; session?: AuthSession; error?: string }>;
  updateCredentials: (params: {
    id: string;
    role: "admin" | "decorator" | "customer";
    email?: string;
    password?: string;
    name?: string;
  }) => Promise<void>;
  deleteAccount: (id: string, role: "admin" | "decorator" | "customer") => Promise<void>;
  loginUser: (session: AuthSession) => void;
  logoutUser: () => void;
  decoratorNotifications: DecoratorNotification[];
  placeDecoratorOrder: (params: {
    decoratorId: string;
    decoratorName: string;
    customerId?: string;
    customerName: string;
    customerEmail?: string;
    customerPhone: string;
    packageId?: string;
    packageTitle?: string;
    category?: string;
    totalAmount?: number;
    eventDate: string;
    eventTime?: string;
    venue: string;
    lockId?: string;
    addons?: { id: string; label: string; price: number }[];
    paymentMethod?: string;
    paymentRef?: string;
  }) => Promise<void>;
  categoriesList: ManagedCategoryItem[];
  addCategory: (cat: Omit<ManagedCategoryItem, "id">) => Promise<void>;
  updateCategory: (id: string, updates: Partial<ManagedCategoryItem>) => Promise<void>;
  deleteCategory: (id: string) => Promise<void>;
}

const EventContext = createContext<EventContextValue | null>(null);

const STORAGE_KEYS = {
  decorators: "decoration_decorators_v1",
  customers: "decoration_customers_v1",
  packages: "decoration_packages_v1",
  session: "decoration_session_v1",
  adminCreds: "decoration_admin_creds_v1",
  bookings: "decoration_bookings_v1",
};

const isAdminPath = (p: string | null) =>
  p === "/admin" || (p !== null && p.startsWith("/admin/"));

const isDecoratorPath = (p: string | null) =>
  p === "/decorator" || (p !== null && p.startsWith("/decorator/"));

export function EventProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const prevPathnameRef = useRef<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<CategoryId>("all");
  const [selectedPackage, setSelectedPackage] = useState<DecorPackage | null>(null);
  const [rfq, setRfq] = useState<RfqSubmission | null>(null);
  const [booking, setBooking] = useState<BookingRecord>(INITIAL_BOOKING);
  const [bookingsList, setBookingsList] = useState<StoredBooking[]>([]);

  const [packages, setPackages] = useState<DecorPackage[]>(PACKAGES);
  const [decoratorsList, setDecoratorsList] = useState<DecoratorProfile[]>([]);
  const [customersList, setCustomersList] = useState<CustomerProfile[]>(INITIAL_CUSTOMERS);
  const [session, setSession] = useState<AuthSession | null>(null);
  const sessionRef = useRef<AuthSession | null>(null);
  useEffect(() => {
    sessionRef.current = session;
  }, [session]);
  const [decoratorNotifications, setDecoratorNotifications] = useState<
    DecoratorNotification[]
  >([]);
  const [categoriesList, setCategoriesList] = useState<ManagedCategoryItem[]>(
    CATEGORIES.map((c, idx) => ({
      id: `${c.id}-${idx}`,
      slug: c.id,
      label: c.label,
      image: c.image,
      active: true,
      createdBy: "admin",
    }))
  );
  const [adminCreds, setAdminCreds] = useState({
    id: "admin-1",
    name: "Admin",
    email: "admin@decoration.studio",
    password: "admin123",
  });

  const refreshStore = async () => {
    try {
      const res = await fetch("/api/store", { cache: "no-store" });
      const data = await res.json();
      if (!data?.ok) return;
      if (Array.isArray(data.decorators)) {
        setDecoratorsList(data.decorators);
        try {
          localStorage.setItem(STORAGE_KEYS.decorators, JSON.stringify(data.decorators));
        } catch {}
      }
      if (data.customers?.length) setCustomersList(data.customers);
      if (data.packages?.length) setPackages(data.packages);
      if (data.booking) setBooking(data.booking);
      if (Array.isArray(data.bookings)) {
        setBookingsList((prev) => {
          const cleanPrev = prev.filter((b) => b.id !== "KL-8492");
          const cleanServer = (data.bookings as StoredBooking[]).filter((b) => b.id !== "KL-8492");
          const localMap = new Map(cleanPrev.map((b) => [b.id, b]));
          const merged = cleanServer.map((b) => ({
            ...b,
            ...(localMap.get(b.id) || {}),
            ...b,
          }));
          try {
            localStorage.setItem(STORAGE_KEYS.bookings, JSON.stringify(merged));
          } catch {}
          return merged;
        });
      }
      if (data.notifications?.length) setDecoratorNotifications(data.notifications);
    } catch {}
  };

  useEffect(() => {
    try {
      try {
        localStorage.removeItem(STORAGE_KEYS.decorators);
      } catch {}
      const savedCust = localStorage.getItem(STORAGE_KEYS.customers);
      if (savedCust) setCustomersList(JSON.parse(savedCust));
      const savedPkg = localStorage.getItem(STORAGE_KEYS.packages);
      if (savedPkg) setPackages(JSON.parse(savedPkg));
      const currentPath =
        typeof window !== "undefined" ? window.location.pathname : pathname;
      const savedSess = localStorage.getItem(STORAGE_KEYS.session);
      const parsedSess: AuthSession | null = savedSess ? JSON.parse(savedSess) : null;
      const shouldClearAdmin =
        !isAdminPath(currentPath) &&
        (parsedSess?.role === "admin" ||
          localStorage.getItem("decoration_admin_auth") === "true" ||
          document.cookie.includes("decoration_admin_auth=true"));
      const shouldClearDecorator =
        !isDecoratorPath(currentPath) && parsedSess?.role === "decorator";

      if (shouldClearAdmin || shouldClearDecorator) {
        localStorage.removeItem(STORAGE_KEYS.session);
        if (shouldClearAdmin) {
          localStorage.removeItem("decoration_admin_auth");
          localStorage.removeItem("decoration_admin_email");
          document.cookie = "decoration_admin_auth=; path=/; max-age=0";
        }
      } else if (parsedSess) {
        setSession(parsedSess);
      }
      const savedAdmin = localStorage.getItem(STORAGE_KEYS.adminCreds);
      if (savedAdmin) setAdminCreds(JSON.parse(savedAdmin));
      try {
        localStorage.removeItem(STORAGE_KEYS.bookings);
      } catch {}
    } catch {}

    // Hydrate from MongoDB API when available
    refreshStore();

    fetch("/api/categories")
      .then((r) => r.json())
      .then((data) => {
        if (data?.ok && data.categories?.length) {
          setCategoriesList(data.categories);
        }
      })
      .catch(() => {});
  }, []);

  const persistDecorators = (next: DecoratorProfile[]) => {
    setDecoratorsList(next);
    try {
      localStorage.setItem(STORAGE_KEYS.decorators, JSON.stringify(next));
    } catch {}
  };

  const persistCustomers = (next: CustomerProfile[]) => {
    setCustomersList(next);
    try {
      localStorage.setItem(STORAGE_KEYS.customers, JSON.stringify(next));
    } catch {}
  };

  const persistPackages = (next: DecorPackage[]) => {
    setPackages(next);
    try {
      localStorage.setItem(STORAGE_KEYS.packages, JSON.stringify(next));
    } catch {}
  };

  const loginUser = (nextSession: AuthSession) => {
    setSession(nextSession);
    try {
      localStorage.setItem(STORAGE_KEYS.session, JSON.stringify(nextSession));
      if (nextSession.role === "admin") {
        localStorage.setItem("decoration_admin_auth", "true");
        document.cookie = "decoration_admin_auth=true; path=/; max-age=86400";
      }
    } catch {}
  };

  const logoutUser = () => {
    setSession(null);
    try {
      localStorage.removeItem(STORAGE_KEYS.session);
      localStorage.removeItem("decoration_admin_auth");
      localStorage.removeItem("decoration_admin_email");
      document.cookie = "decoration_admin_auth=; path=/; max-age=0";
    } catch {}
  };

  useEffect(() => {
    const prevPath = prevPathnameRef.current;
    prevPathnameRef.current = pathname;
    if (!prevPath || prevPath === pathname) return;

    if (isAdminPath(prevPath) && !isAdminPath(pathname)) {
      const hasAdminCookie =
        typeof document !== "undefined" &&
        document.cookie.includes("decoration_admin_auth=true");
      const hasAdminLocal =
        typeof window !== "undefined" &&
        localStorage.getItem("decoration_admin_auth") === "true";
      if (sessionRef.current?.role === "admin" || hasAdminCookie || hasAdminLocal) {
        logoutUser();
      }
    }

    if (isDecoratorPath(prevPath) && !isDecoratorPath(pathname)) {
      if (sessionRef.current?.role === "decorator") {
        logoutUser();
      }
    }
  }, [pathname]);

  useEffect(() => {
    const handlePageShow = (event: PageTransitionEvent) => {
      if (!event.persisted) return;
      const currentPath = window.location.pathname;
      const savedSess = localStorage.getItem(STORAGE_KEYS.session);
      const parsedSess: AuthSession | null = savedSess ? JSON.parse(savedSess) : null;
      if (!isAdminPath(currentPath) && parsedSess?.role === "admin") {
        logoutUser();
        return;
      }
      if (!isDecoratorPath(currentPath) && parsedSess?.role === "decorator") {
        logoutUser();
        return;
      }
      setSession(parsedSess);
    };
    window.addEventListener("pageshow", handlePageShow);
    return () => window.removeEventListener("pageshow", handlePageShow);
  }, []);

  const loginByCredentials = async (email: string, password: string) => {
    const cleanEmail = email.trim();
    try {
      const res = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "login", email: cleanEmail, password }),
      });
      const data = await res.json();
      if (data?.ok && data?.session) {
        loginUser(data.session);
        return { ok: true, session: data.session as AuthSession };
      }
      if (!data?.fallback) {
        return { ok: false, error: data?.error || "Invalid email or password" };
      }
    } catch {}

    // Local fallback when MongoDB server is offline
    if (
      cleanEmail.toLowerCase() === adminCreds.email.toLowerCase() &&
      password === adminCreds.password
    ) {
      const s: AuthSession = {
        role: "admin",
        adminRole: "super_admin",
        permissions: [
          "dashboard",
          "decorator_kyc",
          "category_management",
          "portfolio_verification",
          "sla_monitoring",
          "commission_control",
          "dispute_settlement",
          "escrow_override",
          "policy_exceptions",
          "account_settings",
        ],
        id: adminCreds.id,
        name: adminCreds.name,
        email: adminCreds.email,
      };
      loginUser(s);
      return { ok: true, session: s };
    }

    const dec = decoratorsList.find(
      (d) => d.email.toLowerCase() === cleanEmail.toLowerCase()
    );
    if (dec && (!dec.password || dec.password === password)) {
      if (dec.status === "Rejected") {
        return {
          ok: false,
          error: "Your decorator application was rejected by Admin.",
        };
      }
      const s: AuthSession = {
        role: "decorator",
        id: dec.id,
        name: dec.studioName,
        email: dec.email,
      };
      loginUser(s);
      return { ok: true, session: s };
    }

    const cust = customersList.find(
      (c) => c.email.toLowerCase() === cleanEmail.toLowerCase()
    );
    if (cust && (!cust.password || cust.password === password)) {
      const s: AuthSession = {
        role: "customer",
        id: cust.id,
        name: cust.name,
        email: cust.email,
      };
      loginUser(s);
      return { ok: true, session: s };
    }

    return { ok: false, error: "Invalid email or password" };
  };

  const updateCredentials = async (params: {
    id: string;
    role: "admin" | "decorator" | "customer";
    email?: string;
    password?: string;
    name?: string;
  }) => {
    await fetch("/api/auth", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(params),
    }).catch(() => {});

    if (params.role === "admin") {
      const next = {
        ...adminCreds,
        email: params.email?.trim() || adminCreds.email,
        password: params.password?.trim() || adminCreds.password,
        name: params.name?.trim() || adminCreds.name,
      };
      setAdminCreds(next);
      try {
        localStorage.setItem(STORAGE_KEYS.adminCreds, JSON.stringify(next));
      } catch {}
    } else if (params.role === "decorator") {
      persistDecorators(
        decoratorsList.map((d) =>
          d.id === params.id
            ? {
                ...d,
                email: params.email?.trim() || d.email,
                password: params.password?.trim() || d.password,
                studioName: params.name?.trim() || d.studioName,
              }
            : d
        )
      );
    }

    if (session && session.id === params.id) {
      loginUser({
        ...session,
        email: params.email?.trim() || session.email,
        name: params.name?.trim() || session.name,
      });
    }
  };

  const deleteAccount = async (
    id: string,
    role: "admin" | "decorator" | "customer"
  ) => {
    await fetch("/api/auth", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, role }),
    }).catch(() => {});

    if (role === "decorator") {
      persistDecorators(decoratorsList.filter((d) => d.id !== id));
    } else if (role === "customer") {
      persistCustomers(customersList.filter((c) => c.id !== id));
    }
    if (session?.id === id) logoutUser();
  };

  const registerDecorator = async (
    profile: Omit<DecoratorProfile, "id" | "status" | "createdAt">
  ) => {
    const created: DecoratorProfile = {
      ...profile,
      id: `dec-${Date.now()}`,
      status: "Pending",
      createdAt: new Date().toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      }),
    };
    const res = await fetch("/api/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "register", role: "decorator", profile: created }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.ok) {
      throw new Error(data.error || "Failed to save registration to MongoDB.");
    }
    persistDecorators([created, ...decoratorsList]);
    return created;
  };

  const deleteDecoratorDocument = async (
    id: string,
    docType: "gst" | "pan" | "aadhaar"
  ) => {
    persistDecorators(
      decoratorsList.map((d) => {
        if (d.id !== id) return d;
        if (docType === "gst") {
          return { ...d, gstCertFile: "", gstCertData: "" };
        }
        if (docType === "pan") {
          return { ...d, panCardFile: "", panCardData: "" };
        }
        return { ...d, aadhaarCardFile: "", aadhaarCardData: "" };
      })
    );
    await fetch("/api/decorators", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, action: "delete_doc", docType }),
    }).catch(() => {});
  };

  const deleteDecoratorPhoto = async (id: string, photoUrl: string) => {
    persistDecorators(
      decoratorsList.map((d) => {
        if (d.id !== id) return d;
        const nextPrev = d.previousPhotos.filter((u) => u !== photoUrl);
        const nextCat: Record<string, string[]> = {};
        if (d.categoryPhotos) {
          for (const [k, urls] of Object.entries(d.categoryPhotos)) {
            nextCat[k] = urls.filter((u) => u !== photoUrl);
          }
        }
        return { ...d, previousPhotos: nextPrev, categoryPhotos: nextCat };
      })
    );
    await fetch("/api/decorators", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, action: "delete_photo", photoUrl }),
    }).catch(() => {});
  };

  const approveDecorator = (
    id: string,
    status: "Approved" | "Rejected",
    reviewNote?: string
  ) => {
    const reviewedAt = new Date().toISOString();
    persistDecorators(
      decoratorsList.map((d) =>
        d.id === id
          ? {
              ...d,
              status,
              reviewedAt,
              ...(typeof reviewNote === "string" ? { reviewNote: reviewNote.trim() } : {}),
            }
          : d
      )
    );
    fetch("/api/decorators", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status, reviewNote }),
    }).catch(() => {});
  };

  const registerCustomer = async (
    profile: Omit<CustomerProfile, "id" | "registeredAt">
  ) => {
    const created: CustomerProfile = {
      ...profile,
      id: `cust-${Date.now()}`,
      registeredAt: "09 Dec 2026",
    };
    persistCustomers([created, ...customersList]);
    await fetch("/api/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "register", role: "customer", profile: created }),
    }).catch(() => {});
    loginUser({
      role: "customer",
      id: created.id,
      name: created.name,
      email: created.email,
    });
    return created;
  };

  const addDecoratorPackage = (
    pkg: Omit<DecorPackage, "id" | "rating" | "reviews">
  ) => {
    const created: DecorPackage = {
      ...pkg,
      id: `pkg-${Date.now()}`,
      rating: 5.0,
      reviews: 1,
    };
    persistPackages([created, ...packages]);
    fetch("/api/packages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(created),
    }).catch(() => {});
  };

  const updateDecoratorPackage = async (
    id: string,
    updates: Partial<DecorPackage>
  ) => {
    persistPackages(packages.map((p) => (p.id === id ? { ...p, ...updates } : p)));
    await fetch("/api/packages", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, updates }),
    }).catch(() => {});
  };

  const deleteDecoratorPackage = async (id: string) => {
    persistPackages(packages.filter((p) => p.id !== id));
    await fetch("/api/packages", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    }).catch(() => {});
  };

  const submitRfq = (data: RfqSubmission) => {
    setRfq(data);
    fetch("/api/bookings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "rfq", data }),
    }).catch(() => {});
  };

  const acceptBid = (bid: BidQuote) => {
    const nextBooking: BookingRecord = {
      ...booking,
      id: `KL-${Math.floor(1000 + Math.random() * 9000)}`,
      eventTitle: rfq?.eventType ? `Custom ${rfq.eventType} Decor` : "Custom Bespoke Decor",
      category: rfq?.eventType || "Custom RFQ",
      date: rfq?.eventDate || "18 Dec 2026 • 10:00 AM",
      venue: rfq?.city ? `${rfq.city} Venue` : booking.venue,
      decoratorName: bid.decoratorName,
      totalAmount: bid.price,
      paidAmount: Math.round(bid.price * 0.5),
      status: "Confirmed",
      eta: bid.turnaround,
      steps: [
        { key: "booked", label: "Bid Accepted & Confirmed", time: "Just now", status: "done" },
        { key: "dispatched", label: "Team & Florals Dispatched", time: "Scheduled", status: "active" },
        { key: "arrived", label: "Arrived at Venue", time: "Pending", status: "upcoming" },
        { key: "setup", label: "Stage & Floral Setup", time: "Pending", status: "upcoming" },
        { key: "verified", label: "Final Photo Handover", time: "Pending", status: "upcoming" },
      ],
    };
    setBooking(nextBooking);
    fetch("/api/bookings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "booking", data: nextBooking }),
    }).catch(() => {});
  };

  const bookPackage = (pkg: DecorPackage) => {
    setSelectedPackage(pkg);
    const nextBooking: BookingRecord = {
      ...booking,
      id: `KL-${Math.floor(1000 + Math.random() * 9000)}`,
      eventTitle: pkg.title,
      category: pkg.category.charAt(0).toUpperCase() + pkg.category.slice(1),
      date: `${pkg.availableDates[0]} • 09:00 AM`,
      venue: `${pkg.location} Venue`,
      decoratorName: pkg.decoratorName,
      totalAmount: pkg.price,
      paidAmount: Math.round(pkg.price * 0.5),
      status: "Confirmed",
      eta: `${pkg.setupHours}h setup window`,
      steps: [
        { key: "booked", label: "Package Booked", time: "Just now", status: "done" },
        { key: "dispatched", label: "Team & Florals Dispatched", time: "Scheduled", status: "active" },
        { key: "arrived", label: "Arrived at Venue", time: "Pending", status: "upcoming" },
        { key: "setup", label: "Stage & Floral Setup", time: "Pending", status: "upcoming" },
        { key: "verified", label: "Final Photo Handover", time: "Pending", status: "upcoming" },
      ],
    };
    setBooking(nextBooking);
    fetch("/api/bookings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "booking", data: nextBooking }),
    }).catch(() => {});
  };

  const verifyPhoto = (photoId: string) => {
    setBooking((prev) => {
      const updatedPhotos = prev.verificationPhotos.map((p) =>
        p.id === photoId ? { ...p, verified: true } : p
      );
      const allVerified = updatedPhotos.every((p) => p.verified);
      return {
        ...prev,
        status: allVerified ? "Completed" : prev.status,
        steps: allVerified
          ? prev.steps.map((s) => ({ ...s, status: "done" as const }))
          : prev.steps,
        verificationPhotos: updatedPhotos,
      };
    });
  };

  const persistBookings = (next: StoredBooking[]) => {
    setBookingsList(next);
    try {
      localStorage.setItem(STORAGE_KEYS.bookings, JSON.stringify(next));
    } catch {}
  };

  const updateBookingWorkflow = (id: string, patch: Partial<StoredBooking>) => {
    setBookingsList((prev) => {
      const next = prev.map((b) => (b.id === id ? { ...b, ...patch } : b));
      try {
        localStorage.setItem(STORAGE_KEYS.bookings, JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const updateBookingStatus = async (id: string, status: string) => {
    setBookingsList((prev) => {
      const next = prev.map((b) => (b.id === id ? { ...b, status } : b));
      try {
        localStorage.setItem(STORAGE_KEYS.bookings, JSON.stringify(next));
      } catch {}
      return next;
    });
    await fetch("/api/bookings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status }),
    }).catch(() => {});
  };

  const placeDecoratorOrder = async (params: {
    decoratorId: string;
    decoratorName: string;
    customerId?: string;
    customerName: string;
    customerEmail?: string;
    customerPhone: string;
    packageId?: string;
    packageTitle?: string;
    category?: string;
    totalAmount?: number;
    eventDate: string;
    eventTime?: string;
    venue: string;
    lockId?: string;
    addons?: { id: string; label: string; price: number }[];
    paymentMethod?: string;
    paymentRef?: string;
  }) => {
    const total = Number(params.totalAmount) || 0;
    const advanceAmount = Math.round(total * 0.4);
    const remainingAmount = total - advanceAmount;

    const newBooking: StoredBooking = {
      id: `BK-${Date.now().toString().slice(-6)}`,
      eventTitle: params.packageTitle || "Custom Event Decoration",
      category: params.category || "Event",
      date: params.eventDate,
      eventDate: params.eventDate,
      venue: params.venue,
      decoratorId: params.decoratorId,
      decoratorName: params.decoratorName,
      customerId: params.customerId || "",
      customerName: params.customerName,
      customerEmail: params.customerEmail || "",
      customerPhone: params.customerPhone,
      totalAmount: total,
      advanceAmount,
      remainingAmount,
      advancePaid: true,
      contractAccepted: true,
      workflowStage: "Booking Confirmed",
      settled60: false,
      teardownDone: false,
      status: "Confirmed",
      createdAt: new Date().toISOString(),
      ...(params.lockId ? { lockId: params.lockId } : {}),
      ...(params.eventTime ? { eventTime: params.eventTime } : {}),
      ...(params.addons ? { addons: params.addons } : {}),
      ...(params.paymentMethod ? { paymentMethod: params.paymentMethod } : {}),
      ...(params.paymentRef ? { paymentRef: params.paymentRef } : {}),
    };

    const bookingRes = await fetch("/api/bookings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "booking", data: newBooking }),
    })
      .then((r) => r.json())
      .catch(() => ({ ok: false, fallback: true }));

    if (bookingRes && bookingRes.ok === false && !bookingRes.fallback) {
      throw new Error(bookingRes.error || "Selected date is unavailable for booking.");
    }

    persistBookings([newBooking, ...bookingsList]);

    const notif: DecoratorNotification = {
      id: `notif-${Date.now()}`,
      decoratorId: params.decoratorId,
      decoratorName: params.decoratorName,
      customerName: params.customerName,
      customerPhone: params.customerPhone,
      eventDate: params.eventDate,
      venue: params.venue,
      createdAt: "Just now",
      read: false,
    };
    setDecoratorNotifications((prev) => {
      const next = [notif, ...prev];
      try {
        localStorage.setItem("decoration_notifications_v1", JSON.stringify(next));
      } catch {}
      return next;
    });

    await fetch("/api/bookings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "notification", data: notif }),
    }).catch(() => {});
  };

  const addCategory = async (cat: Omit<ManagedCategoryItem, "id">) => {
    const created: ManagedCategoryItem = { ...cat, id: `cat-${Date.now()}` };
    setCategoriesList((prev) => [...prev, created]);
    await fetch("/api/categories", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(created),
    }).catch(() => {});
  };

  const updateCategory = async (
    id: string,
    updates: Partial<ManagedCategoryItem>
  ) => {
    setCategoriesList((prev) =>
      prev.map((c) => (c.id === id ? { ...c, ...updates } : c))
    );
    await fetch("/api/categories", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, updates }),
    }).catch(() => {});
  };

  const deleteCategory = async (id: string) => {
    setCategoriesList((prev) => prev.filter((c) => c.id !== id));
    await fetch("/api/categories", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    }).catch(() => {});
  };

  return (
    <EventContext.Provider
      value={{
        selectedCategory,
        setSelectedCategory,
        selectedPackage,
        setSelectedPackage,
        packages,
        addDecoratorPackage,
        updateDecoratorPackage,
        deleteDecoratorPackage,
        rfq,
        submitRfq,
        booking,
        bookingsList,
        updateBookingStatus,
        updateBookingWorkflow,
        acceptBid,
        bookPackage,
        verifyPhoto,
        decoratorsList,
        registerDecorator,
        approveDecorator,
        deleteDecoratorDocument,
        deleteDecoratorPhoto,
        refreshStore,
        customersList,
        registerCustomer,
        session,
        loginByCredentials,
        updateCredentials,
        deleteAccount,
        loginUser,
        logoutUser,
        decoratorNotifications,
        placeDecoratorOrder,
        categoriesList,
        addCategory,
        updateCategory,
        deleteCategory,
      }}
    >
      {children}
    </EventContext.Provider>
  );
}

export function useEventContext() {
  const ctx = useContext(EventContext);
  if (!ctx) throw new Error("useEventContext must be used inside EventProvider");
  return ctx;
}
