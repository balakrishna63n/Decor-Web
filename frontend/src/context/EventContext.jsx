import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { api, resolveMediaUrl, setStoredToken } from "../lib/api.js";

function normalizeDecoratorMedia(dec) {
  if (!dec || typeof dec !== "object") return dec;
  const nextCategoryPhotos = {};
  if (dec.categoryPhotos && typeof dec.categoryPhotos === "object") {
    for (const [tag, urls] of Object.entries(dec.categoryPhotos)) {
      if (Array.isArray(urls)) {
        nextCategoryPhotos[tag] = urls.map(resolveMediaUrl).filter(Boolean);
      }
    }
  }
  return {
    ...dec,
    profileImage: resolveMediaUrl(dec.profileImage),
    bannerImage: resolveMediaUrl(dec.bannerImage),
    featuredPortfolioImage: resolveMediaUrl(dec.featuredPortfolioImage),
    previousPhotos: Array.isArray(dec.previousPhotos)
      ? dec.previousPhotos.map(resolveMediaUrl).filter(Boolean)
      : [],
    categoryPhotos: nextCategoryPhotos,
    gstCertData: resolveMediaUrl(dec.gstCertData),
    panCardData: resolveMediaUrl(dec.panCardData),
    aadhaarCardData: resolveMediaUrl(dec.aadhaarCardData),
  };
}

function normalizePackageMedia(pkg) {
  if (!pkg || typeof pkg !== "object") return pkg;
  return {
    ...pkg,
    image: resolveMediaUrl(pkg.image),
    photos: Array.isArray(pkg.photos) ? pkg.photos.map(resolveMediaUrl).filter(Boolean) : [],
  };
}

function normalizeCategoryMedia(cat) {
  if (!cat || typeof cat !== "object") return cat;
  return {
    ...cat,
    image: resolveMediaUrl(cat.image),
  };
}

const EventContext = createContext(null);

export function EventProvider({ children }) {
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [selectedPackage, setSelectedPackage] = useState(null);
  const [rfq, setRfq] = useState(null);
  const [booking, setBooking] = useState(null);
  const [bookingsList, setBookingsList] = useState([]);

  const [packages, setPackages] = useState([]);
  const [decoratorsList, setDecoratorsList] = useState([]);
  const [customersList, setCustomersList] = useState([]);
  const [categoriesList, setCategoriesList] = useState([]);
  const [decoratorNotifications, setDecoratorNotifications] = useState([]);
  const [publicSettings, setPublicSettings] = useState({
    advancePct: 40,
    balancePct: 60,
    gstPct: 18,
  });

  const [session, setSession] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const clearError = useCallback(() => setError(null), []);

  const loadPublicBootstrap = useCallback(async () => {
    try {
      const data = await api.get("/bootstrap");
      setDecoratorsList(
        Array.isArray(data.decorators) ? data.decorators.map(normalizeDecoratorMedia) : []
      );
      setPackages(Array.isArray(data.packages) ? data.packages.map(normalizePackageMedia) : []);
      setCategoriesList(
        Array.isArray(data.categories) ? data.categories.map(normalizeCategoryMedia) : []
      );
      if (data.publicSettings) {
        setPublicSettings(data.publicSettings);
      }
    } catch (err) {
      setError(err.message || "Failed to load marketplace catalog.");
    }
  }, []);

  const loadAuthenticatedData = useCallback(async (activeSession) => {
    if (!activeSession) {
      setBookingsList([]);
      setCustomersList([]);
      setDecoratorNotifications([]);
      return;
    }

    try {
      if (activeSession.role === "admin") {
        const data = await api.get("/admin/dashboard");
        if (Array.isArray(data.decorators)) {
          setDecoratorsList(data.decorators.map(normalizeDecoratorMedia));
        }
        if (Array.isArray(data.bookings)) {
          setBookingsList(data.bookings);
          setBooking(data.bookings[0] || null);
        }
        if (Array.isArray(data.customers)) setCustomersList(data.customers);
      } else {
        const [bookingsRes, notifsRes] = await Promise.all([
          api.get("/bookings"),
          api.get("/notifications"),
        ]);
        const list = Array.isArray(bookingsRes.bookings) ? bookingsRes.bookings : [];
        setBookingsList(list);
        setBooking(list[0] || null);
        setDecoratorNotifications(
          Array.isArray(notifsRes.notifications) ? notifsRes.notifications : []
        );
      }
    } catch (err) {
      setError(err.message || "Failed to load account data.");
    }
  }, []);

  const refreshStore = useCallback(async () => {
    setLoading(true);
    setError(null);
    await loadPublicBootstrap();
    if (session) {
      await loadAuthenticatedData(session);
    }
    setLoading(false);
  }, [loadAuthenticatedData, loadPublicBootstrap, session]);

  useEffect(() => {
    let active = true;
    async function init() {
      setLoading(true);
      const [, sessionResult] = await Promise.allSettled([
        loadPublicBootstrap(),
        api.get("/auth/session"),
      ]);
      if (!active) return;

      if (sessionResult.status === "fulfilled") {
        const sessionRes = sessionResult.value;
        if (sessionRes?.session) {
          setSession(sessionRes.session);
          await loadAuthenticatedData(sessionRes.session);
        } else {
          setStoredToken("");
        }
      } else {
        const err = sessionResult.reason;
        if (err?.status === 401 || err?.status === 403) {
          setStoredToken("");
        } else if (err?.status !== 401) {
          setError(err?.message || "Failed to verify session.");
        }
      }

      if (active) {
        setAuthReady(true);
        setLoading(false);
      }
    }
    init();
    return () => {
      active = false;
    };
  }, [loadAuthenticatedData, loadPublicBootstrap]);

  const loginWithEndpoint = useCallback(
    async (endpoint, email, password) => {
      setError(null);
      try {
        const res = await api.post(endpoint, { email, password });
        if (res.accessToken) setStoredToken(res.accessToken);
        setSession(res.session);
        await loadAuthenticatedData(res.session);
        return { ok: true, session: res.session, user: res.user };
      } catch (err) {
        return { ok: false, error: err.message || "Invalid email or password." };
      }
    },
    [loadAuthenticatedData]
  );

  const loginCustomer = useCallback(
    (email, password) => loginWithEndpoint("/auth/login/customer", email, password),
    [loginWithEndpoint]
  );

  const loginUnified = useCallback(
    (email, password) => loginWithEndpoint("/auth/login", email, password),
    [loginWithEndpoint]
  );

  const loginDecorator = useCallback(
    (email, password) => loginWithEndpoint("/auth/login/decorator", email, password),
    [loginWithEndpoint]
  );

  const loginAdmin = useCallback(
    (email, password) => loginWithEndpoint("/auth/login/admin", email, password),
    [loginWithEndpoint]
  );

  const registerCustomer = useCallback(
    async (profile) => {
      setError(null);
      const res = await api.post("/auth/register/customer", { profile });
      if (res.accessToken) setStoredToken(res.accessToken);
      setSession(res.session);
      await loadAuthenticatedData(res.session);
      return res.user;
    },
    [loadAuthenticatedData]
  );

  const registerDecorator = useCallback(
    async (profile) => {
      setError(null);
      const res = await api.post("/auth/register/decorator", { profile });
      if (res.accessToken) setStoredToken(res.accessToken);
      setSession(res.session);
      await loadPublicBootstrap();
      await loadAuthenticatedData(res.session);
      return res.user;
    },
    [loadAuthenticatedData, loadPublicBootstrap]
  );

  const loginUser = useCallback((nextSession) => {
    setSession(nextSession);
  }, []);

  const logoutUser = useCallback(async () => {
    try {
      await api.post("/auth/logout");
    } catch (err) {
      console.warn("Logout request failed:", err.message);
    } finally {
      setStoredToken("");
      setSession(null);
      setBookingsList([]);
      setCustomersList([]);
      setDecoratorNotifications([]);
      setBooking(null);
    }
  }, []);

  const updateCredentials = useCallback(async (params) => {
    const { id, password, currentPassword, ...rest } = params;
    if (password) {
      await api.post("/auth/change-password", {
        currentPassword: currentPassword || "",
        newPassword: password,
      });
    }
    if (Object.keys(rest).length > 0 && id) {
      const res = await api.put(`/users/${id}`, rest);
      if (res?.user && session?.id === id) {
        setSession((prev) =>
          prev
            ? {
              ...prev,
              email: res.user.email || prev.email,
              name: res.user.name || res.user.studioName || prev.name,
            }
            : prev
        );
      }
      return res?.user;
    }
    return null;
  }, [session]);

  const deleteAccount = useCallback(
    async (id) => {
      await api.delete(`/users/${id}`);
      if (session?.id === id) {
        setStoredToken("");
        setSession(null);
        setBookingsList([]);
        setCustomersList([]);
      }
    },
    [session]
  );

  const addDecoratorPackage = useCallback(
    async (decoratorId, pkg) => {
      const res = await api.post(`/decorators/${decoratorId}/packages`, pkg);
      if (res?.pkg) {
        setPackages((prev) => [res.pkg, ...prev]);
      }
      return res.pkg;
    },
    []
  );

  const updateDecoratorPackage = useCallback(async (id, updates) => {
    const res = await api.put(`/packages/${id}`, updates);
    if (res?.pkg) {
      setPackages((prev) => prev.map((p) => (p.id === id ? res.pkg : p)));
    }
    return res.pkg;
  }, []);

  const deleteDecoratorPackage = useCallback(async (id) => {
    await api.delete(`/packages/${id}`);
    setPackages((prev) => prev.filter((p) => p.id !== id));
  }, []);

  const approveDecorator = useCallback(async (id, status, reviewNote = "") => {
    await api.put(`/admin/decorators/${id}/kyc-status`, { status, reviewNote });
    setDecoratorsList((prev) =>
      prev.map((d) => (d.id === id ? { ...d, status, reviewNote } : d))
    );
  }, []);

  const deleteDecoratorDocument = useCallback(async (id, docType) => {
    await api.delete(`/admin/decorators/${id}/kyc-documents/${docType}`);
    setDecoratorsList((prev) =>
      prev.map((d) => {
        if (d.id !== id) return d;
        const copy = { ...d };
        if (docType === "gst") {
          copy.gstCertFile = "";
          copy.gstCertData = "";
        } else if (docType === "pan") {
          copy.panCardFile = "";
          copy.panCardData = "";
        } else if (docType === "aadhaar") {
          copy.aadhaarCardFile = "";
          copy.aadhaarCardData = "";
        }
        return copy;
      })
    );
  }, []);

  const deleteDecoratorPhoto = useCallback(async (id, photoUrl) => {
    await api.delete(
      `/admin/decorators/${id}/portfolio-photos/${encodeURIComponent(photoUrl)}`
    );
    setDecoratorsList((prev) =>
      prev.map((d) => {
        if (d.id !== id) return d;
        const prevPhotos = Array.isArray(d.previousPhotos)
          ? d.previousPhotos.filter((u) => u !== photoUrl)
          : [];
        const categoryPhotos = {};
        if (d.categoryPhotos && typeof d.categoryPhotos === "object") {
          for (const [k, urls] of Object.entries(d.categoryPhotos)) {
            categoryPhotos[k] = Array.isArray(urls)
              ? urls.filter((u) => u !== photoUrl)
              : [];
          }
        }
        return { ...d, previousPhotos: prevPhotos, categoryPhotos };
      })
    );
  }, []);

  const addCategory = useCallback(async (cat) => {
    const res = await api.post("/categories", cat);
    if (res?.category) {
      setCategoriesList((prev) => [...prev, res.category]);
    }
    return res.category;
  }, []);

  const updateCategory = useCallback(async (id, updates) => {
    await api.put(`/categories/${id}`, updates);
    setCategoriesList((prev) => prev.map((c) => (c.id === id ? { ...c, ...updates } : c)));
  }, []);

  const deleteCategory = useCallback(async (id) => {
    await api.delete(`/categories/${id}`);
    setCategoriesList((prev) => prev.filter((c) => c.id !== id));
  }, []);

  const updateBookingStatus = useCallback(async (id, status, workflowStage) => {
    const body = workflowStage ? { status, workflowStage } : { status };
    await api.put(`/bookings/${id}/status`, body);
    setBookingsList((prev) =>
      prev.map((b) => (b.id === id ? { ...b, ...body } : b))
    );
  }, []);

  const placeDecoratorOrder = useCallback(async (params) => {
    const total = Number(params.totalAmount) || 0;
    const advPct = publicSettings.advancePct || 40;
    const adv =
      params.advanceAmount !== undefined
        ? Number(params.advanceAmount)
        : Math.round((total * advPct) / 100);
    const rem =
      params.remainingAmount !== undefined ? Number(params.remainingAmount) : total - adv;

    const res = await api.post("/bookings", {
      eventTitle: params.packageTitle || "Custom Event Decoration",
      category: params.category || "Event",
      date: params.eventDate,
      eventDate: params.eventDate,
      startTime: params.startTime || "",
      endTime: params.endTime || "",
      eventTime:
        params.startTime && params.endTime
          ? `${params.startTime} - ${params.endTime}`
          : params.eventTime || "",
      venue: params.venue,
      venueName: params.venueName || "",
      venueAddress: params.venueAddress || "",
      city: params.city || "",
      pincode: params.pincode || "",
      venueLat: params.venueLat ?? null,
      venueLng: params.venueLng ?? null,
      specialInstructions: params.specialInstructions || "",
      decoratorId: params.decoratorId,
      decoratorName: params.decoratorName,
      customerId: params.customerId || session?.id || "",
      customerName: params.customerName || session?.name || "",
      customerEmail: params.customerEmail || session?.email || "",
      customerPhone: params.customerPhone || "",
      packageId: params.packageId || "",
      packageImage: params.packageImage || "",
      basePrice: Number(params.basePrice) || total,
      addonsTotal: Number(params.addonsTotal) || 0,
      transportFee: Number(params.transportFee) || 0,
      taxAmount: Number(params.taxAmount) || 0,
      totalAmount: total,
      advanceAmount: adv,
      remainingAmount: rem,
      advancePaid: true,
      paymentStatus: params.paymentStatus || "Paid",
      contractAccepted: true,
      contractId: params.contractId || "",
      workflowStage: "Booking Confirmed",
      status: "Confirmed",
      lockId: params.lockId || "",
      addons: params.addons || [],
      paymentMethod: params.paymentMethod || "",
      paymentRef: params.paymentRef || "",
    });

    if (res?.booking) {
      setBookingsList((prev) => [res.booking, ...prev]);
      setBooking(res.booking);
    }

    await api.post("/notifications", {
      decoratorId: params.decoratorId,
      decoratorName: params.decoratorName,
      userId: params.decoratorId,
      customerName: params.customerName,
      customerPhone: params.customerPhone,
      eventDate: params.eventDate,
      venue: params.venue,
      read: false,
    });

    return res?.booking;
  }, [publicSettings.advancePct, session]);

  const submitRfq = useCallback((data) => {
    setRfq(data);
  }, []);

  const value = {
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
    decoratorsList,
    registerDecorator,
    approveDecorator,
    deleteDecoratorDocument,
    deleteDecoratorPhoto,
    customersList,
    registerCustomer,
    categoriesList,
    addCategory,
    updateCategory,
    deleteCategory,
    decoratorNotifications,
    publicSettings,
    session,
    authReady,
    loading,
    error,
    clearError,
    refreshStore,
    loginCustomer,
    loginDecorator,
    loginUnified,
    loginAdmin,
    loginUser,
    logoutUser,
    updateCredentials,
    deleteAccount,
    placeDecoratorOrder,
  };

  return <EventContext.Provider value={value}>{children}</EventContext.Provider>;
}

export function useEventContext() {
  const ctx = useContext(EventContext);
  if (!ctx) {
    throw new Error("useEventContext must be used inside <EventProvider>.");
  }
  return ctx;
}
