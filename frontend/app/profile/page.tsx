"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  CreditCard,
  Heart,
  HelpCircle,
  Lock,
  LogOut,
  MapPin,
  MessageSquareQuote,
  PackageCheck,
  Settings,
  Star,
  Trash2,
  User,
  X,
} from "lucide-react";
import { StoredBooking, useEventContext } from "../components/EventContext";
import ProfileOverviewCard from "./components/ProfileOverviewCard";
import PersonalInfoSection from "./components/PersonalInfoSection";
import AddressBookSection from "./components/AddressBookSection";
import {
  MyBookingsView,
  MyQuotationsView,
  MyReviewsView,
  PaymentHistoryView,
  SavedDecoratorsView,
} from "./components/ActivitySections";
import AccountSettingsSection from "./components/AccountSettingsSection";
import HelpSupportSection from "./components/HelpSupportSection";
import DeleteAccountModal from "./components/DeleteAccountModal";
import {
  CustomerAddress,
  CustomerProfileData,
  CustomerRfq,
  DecoratorQuote,
  NotificationPreferences,
  ProfileSectionKey,
} from "./types";

export default function CustomerProfilePage() {
  const router = useRouter();
  const {
    session,
    loginUser,
    logoutUser,
    deleteAccount,
    updateBookingWorkflow,
    decoratorsList,
  } = useEventContext();

  const [profileInfo, setProfileInfo] = useState<CustomerProfileData | null>(null);
  const [apiBookings, setApiBookings] = useState<StoredBooking[]>([]);
  const [bookingsError, setBookingsError] = useState("");
  const [apiRfqs, setApiRfqs] = useState<CustomerRfq[]>([]);
  const [apiQuotes, setApiQuotes] = useState<DecoratorQuote[]>([]);
  const [rfqsError, setRfqsError] = useState("");
  const [loading, setLoading] = useState(true);

  const [activeSection, setActiveSection] = useState<ProfileSectionKey>("personal");
  const [acceptingQuoteId, setAcceptingQuoteId] = useState<string | null>(null);
  const [refreshingRfqs, setRefreshingRfqs] = useState(false);
  const [actionMessage, setActionMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);

  useEffect(() => {
    if (!session) {
      setLoading(false);
      return;
    }

    let active = true;
    setLoading(true);

    const authQuery = session.id
      ? `id=${encodeURIComponent(session.id)}`
      : `email=${encodeURIComponent(session.email)}`;

    const profilePromise = fetch(`/api/auth?${authQuery}`, { cache: "no-store" })
      .then((res) => res.json())
      .then((data) => {
        if (active && data?.ok && data.user) {
          setProfileInfo(data.user);
        }
      })
      .catch(() => {});

    const params = new URLSearchParams();
    if (session.email) params.set("customerEmail", session.email);
    if (session.id) params.set("customerId", session.id);

    const bookingsPromise =
      session.role === "customer"
        ? fetch(`/api/bookings?${params.toString()}`, { cache: "no-store" })
            .then(async (res) => {
              const data = await res.json().catch(() => null);
              if (active && res.ok && data?.ok && Array.isArray(data.bookings)) {
                setApiBookings(data.bookings);
                setBookingsError("");
              } else if (active) {
                setApiBookings([]);
                setBookingsError(
                  "Unable to load bookings from database. Ensure backend server (port 5000) is running."
                );
              }
            })
            .catch(() => {
              if (active) {
                setApiBookings([]);
                setBookingsError(
                  "Unable to load bookings from database. Ensure backend server (port 5000) is running."
                );
              }
            })
        : Promise.resolve();

    const rfqsPromise =
      session.role === "customer"
        ? fetch(`/api/rfqs?${params.toString()}`, { cache: "no-store" })
            .then(async (res) => {
              const data = await res.json().catch(() => null);
              if (active && res.ok && data?.ok && Array.isArray(data.rfqs)) {
                setApiRfqs(data.rfqs);
                if (Array.isArray(data.quotes)) setApiQuotes(data.quotes);
                setRfqsError("");
              } else if (active) {
                setRfqsError(
                  data?.error ||
                    "Unable to load requests & decorator quotations. Please restart the backend server (port 5000)."
                );
              }
            })
            .catch(() => {
              if (active) {
                setRfqsError(
                  "Unable to load requests & decorator quotations. Please make sure the backend server (port 5000) is running."
                );
              }
            })
        : Promise.resolve();

    Promise.all([profilePromise, bookingsPromise, rfqsPromise]).finally(() => {
      if (active) setLoading(false);
    });

    return () => {
      active = false;
    };
  }, [session?.id, session?.email, session?.role]);

  const mergedProfile: CustomerProfileData = useMemo(
    () => ({
      id: profileInfo?.id || session?.id || "",
      name: profileInfo?.name || session?.name || "Customer",
      email: profileInfo?.email || session?.email || "",
      phone: profileInfo?.phone || "",
      city: profileInfo?.city || "",
      gender: profileInfo?.gender || "",
      dateOfBirth: profileInfo?.dateOfBirth || "",
      profileImage: profileInfo?.profileImage || "",
      verified: profileInfo?.verified ?? true,
      registeredAt: profileInfo?.registeredAt || "",
      addresses: Array.isArray(profileInfo?.addresses) ? profileInfo.addresses : [],
      notificationPreferences: profileInfo?.notificationPreferences,
      savedDecoratorIds: Array.isArray(profileInfo?.savedDecoratorIds)
        ? profileInfo.savedDecoratorIds
        : [],
    }),
    [profileInfo, session]
  );

  const bookings = useMemo(() => {
    if (!session || session.role !== "customer") return [];
    return apiBookings;
  }, [session, apiBookings]);

  const allReplies = useMemo(() => {
    const rfqMap = new Map(apiRfqs.map((r) => [r.id, r]));
    const seen = new Set<string>();
    const items: { rfq: CustomerRfq; quote: DecoratorQuote }[] = [];

    for (const r of apiRfqs) {
      for (const q of r.quotes || []) {
        if (q.id && seen.has(q.id)) continue;
        if (q.id) seen.add(q.id);
        items.push({ rfq: r, quote: q });
      }
    }
    for (const q of apiQuotes) {
      if (q.id && seen.has(q.id)) continue;
      if (q.id) seen.add(q.id);
      const parentRfq: CustomerRfq = rfqMap.get(q.rfqId) || {
        id: q.rfqId || "CRQ",
        eventDate: "",
        city: q.decoratorCity || "",
      };
      items.push({ rfq: parentRfq, quote: q });
    }
    return items;
  }, [apiRfqs, apiQuotes]);

  const refreshCustomerRfqs = useCallback(async () => {
    if (!session || session.role !== "customer") return;
    setRefreshingRfqs(true);
    try {
      const params = new URLSearchParams();
      if (session.email) params.set("customerEmail", session.email);
      if (session.id) params.set("customerId", session.id);
      const res = await fetch(`/api/rfqs?${params.toString()}`, { cache: "no-store" });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.ok && Array.isArray(data.rfqs)) {
        setApiRfqs(data.rfqs);
        if (Array.isArray(data.quotes)) setApiQuotes(data.quotes);
        setRfqsError("");
      } else {
        setRfqsError(
          data?.error ||
            "Unable to refresh quotations. Please restart the backend server (port 5000)."
        );
      }
    } catch {
      // ignore
    } finally {
      setRefreshingRfqs(false);
    }
  }, [session]);

  useEffect(() => {
    if (!session || session.role !== "customer") return;
    const onFocus = () => {
      refreshCustomerRfqs();
    };
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [session, refreshCustomerRfqs]);

  /* ------------------------------------------------------------------------ */
  /* BACKEND PROFILE UPDATE HELPERS                                           */
  /* ------------------------------------------------------------------------ */
  const updateCustomerProfile = async (
    payload: Record<string, unknown>
  ): Promise<{ ok: boolean; error?: string }> => {
    if (!session) return { ok: false, error: "Not authenticated." };
    try {
      const res = await fetch("/api/auth", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: session.id,
          role: session.role,
          ...payload,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        return {
          ok: false,
          error: data?.error || "Failed to update profile in database.",
        };
      }
      if (data.user) {
        setProfileInfo(data.user);
      } else {
        setProfileInfo((prev) => ({ ...(prev || mergedProfile), ...payload }));
      }
      if (
        (typeof payload.name === "string" && payload.name.trim()) ||
        (typeof payload.email === "string" && payload.email.trim())
      ) {
        loginUser({
          ...session,
          name:
            typeof payload.name === "string" && payload.name.trim()
              ? payload.name.trim()
              : session.name,
          email:
            typeof payload.email === "string" && payload.email.trim()
              ? payload.email.trim()
              : session.email,
        });
      }
      return { ok: true };
    } catch {
      return { ok: false, error: "Network error while saving changes." };
    }
  };

  const handlePhotoUploaded = async (photoUrl: string) => {
    const res = await updateCustomerProfile({ profileImage: photoUrl });
    if (res.ok) {
      setActionMessage({ type: "success", text: "Profile photo updated." });
    } else {
      setActionMessage({
        type: "error",
        text: res.error || "Could not save profile photo.",
      });
    }
  };

  const handleSaveAddresses = async (nextAddresses: CustomerAddress[]) => {
    const defaultAddr = nextAddresses.find((a) => a.isDefault) || nextAddresses[0];
    return updateCustomerProfile({
      addresses: nextAddresses,
      ...(defaultAddr?.city ? { city: defaultAddr.city } : {}),
    });
  };

  const handleRemoveSavedDecorator = async (decoratorId: string) => {
    const nextIds = (mergedProfile.savedDecoratorIds || []).filter((id) => id !== decoratorId);
    const res = await updateCustomerProfile({ savedDecoratorIds: nextIds });
    if (res.ok) {
      setActionMessage({ type: "success", text: "Decorator removed from saved list." });
    } else {
      setActionMessage({
        type: "error",
        text: res.error || "Could not update saved decorators.",
      });
    }
  };

  const handleAcceptQuote = async (rfqItem: CustomerRfq, quote: DecoratorQuote) => {
    if (!session) return;
    setAcceptingQuoteId(quote.id);
    setActionMessage(null);
    try {
      await fetch("/api/decorator-ops", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "accept_quote",
          payload: { quoteId: quote.id, rfqId: rfqItem.id },
        }),
      });

      const total = Number(quote.total) || 0;
      const adv40 = Math.round(total * 0.4);
      const rem60 = total - adv40;
      const newBooking: StoredBooking = {
        id: `KL-${Math.floor(1000 + Math.random() * 9000)}`,
        eventTitle: `${rfqItem.eventCategory || rfqItem.eventType || "Custom"} Decor`,
        category: rfqItem.eventCategory || rfqItem.eventType || "Custom RFQ",
        date: rfqItem.eventDate,
        eventDate: rfqItem.eventDate,
        venue: [rfqItem.venueName, rfqItem.venueAddress, rfqItem.city].filter(Boolean).join(", "),
        decoratorId: quote.decoratorId,
        decoratorName: quote.decoratorName || quote.decoratorId,
        customerId: session.id,
        customerName: mergedProfile.name,
        customerEmail: mergedProfile.email,
        customerPhone: mergedProfile.phone || "",
        totalAmount: total,
        advanceAmount: adv40,
        remainingAmount: rem60,
        advancePaid: true,
        contractAccepted: true,
        workflowStage: "Booking Confirmed",
        settled60: false,
        teardownDone: false,
        status: "Confirmed",
        createdAt: new Date().toISOString(),
      };

      const bookRes = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "booking", data: newBooking }),
      });
      const bookData = await bookRes.json().catch(() => null);
      if (bookData?.ok) {
        setApiBookings((prev) => [newBooking, ...prev]);
      }

      setApiRfqs((prev) =>
        prev.map((r) =>
          r.id === rfqItem.id
            ? {
                ...r,
                status: "Accepted",
                quotes: (r.quotes || []).map((q) =>
                  q.id === quote.id ? { ...q, status: "Accepted" } : q
                ),
              }
            : r
        )
      );
      setActionMessage({
        type: "success",
        text: `Accepted quotation from ${quote.decoratorName || quote.decoratorId}.`,
      });
    } catch {
      setActionMessage({
        type: "error",
        text: "Could not accept quotation. Please try again.",
      });
    } finally {
      setAcceptingQuoteId(null);
    }
  };

  const handleLogout = () => {
    logoutUser();
    router.push("/");
  };

  const handleConfirmDeleteAccount = async () => {
    if (!session) return;
    await deleteAccount(session.id, session.role);
    setDeleteModalOpen(false);
    router.push("/");
  };

  if (!session) {
    return (
      <div className="mx-auto max-w-md px-4 py-20 text-center">
        <div className="rounded-3xl border border-border bg-surface p-8 shadow-xs space-y-4">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#FCE8E5] text-[#D99A28]">
            <Lock className="h-6 w-6" />
          </div>
          <h1 className="font-serif text-2xl font-semibold text-[#24384A]">
            Sign in to view My Profile
          </h1>
          <p className="text-xs text-muted-foreground">
            Access your personal details, saved addresses, bookings, and quotations.
          </p>
          <Link
            href="/login"
            className="inline-block w-full rounded-full bg-[#D99A28] py-2.5 text-sm font-semibold text-white hover:brightness-105"
          >
            Go to Login
          </Link>
        </div>
      </div>
    );
  }

  const navGroups: {
    heading: string;
    items: {
      key: ProfileSectionKey;
      label: string;
      icon: typeof User;
      badge?: number;
    }[];
  }[] = [
    {
      heading: "Profile",
      items: [
        { key: "personal", label: "Personal Information", icon: User },
        {
          key: "addresses",
          label: "Address Details",
          icon: MapPin,
          badge: mergedProfile.addresses?.length || 0,
        },
      ],
    },
    {
      heading: "My Activity",
      items: [
        { key: "bookings", label: "My Bookings", icon: PackageCheck, badge: bookings.length },
        {
          key: "quotations",
          label: "My Quotations",
          icon: MessageSquareQuote,
          badge: allReplies.length + apiRfqs.length,
        },
        {
          key: "saved",
          label: "Saved Decorators",
          icon: Heart,
          badge: mergedProfile.savedDecoratorIds?.length || 0,
        },
        { key: "reviews", label: "My Reviews & Ratings", icon: Star },
        { key: "payments", label: "Payment History", icon: CreditCard },
      ],
    },
    {
      heading: "Account & Support",
      items: [
        { key: "settings", label: "Account Settings", icon: Settings },
        { key: "help", label: "Help & Support", icon: HelpCircle },
      ],
    },
  ];

  const allNavItems = navGroups.flatMap((g) => g.items);

  return (
    <div className="mx-auto max-w-7xl px-4 pb-20 pt-8 sm:px-6 lg:px-8 space-y-6">
      {/* 1. Profile Overview Card */}
      <ProfileOverviewCard
        profile={mergedProfile}
        onEditProfile={() => setActiveSection("personal")}
        onPhotoUploaded={handlePhotoUploaded}
      />

      {/* Global Alerts */}
      {(bookingsError || rfqsError) && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800">
          {bookingsError || rfqsError}
        </div>
      )}

      {actionMessage && (
        <div
          className={`flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-xs font-medium ${
            actionMessage.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-rose-200 bg-rose-50 text-rose-800"
          }`}
        >
          <span className="inline-flex items-center gap-2">
            {actionMessage.type === "success" && <CheckCircle2 className="h-4 w-4 shrink-0" />}
            {actionMessage.text}
          </span>
          <button
            type="button"
            onClick={() => setActionMessage(null)}
            className="opacity-70 hover:opacity-100 cursor-pointer"
            aria-label="Dismiss alert"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Mobile / Tablet Horizontal Navigation */}
      <div className="lg:hidden overflow-x-auto pb-1">
        <div className="flex items-center gap-2 min-w-max">
          {allNavItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeSection === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setActiveSection(item.key)}
                className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold transition-all cursor-pointer ${
                  isActive
                    ? "bg-[#24384A] text-white shadow-xs"
                    : "border border-border bg-surface text-[#24384A] hover:bg-[#FCE8E5]/50"
                }`}
              >
                <Icon className={`h-3.5 w-3.5 ${isActive ? "text-[#E8BC60]" : "text-[#D99A28]"}`} />
                <span>{item.label}</span>
                {typeof item.badge === "number" && item.badge > 0 && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                      isActive ? "bg-white/15 text-white" : "bg-[#FDF5E8] text-[#B87E1A]"
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Layout: Desktop Sidebar + Right Content */}
      <div className="grid gap-6 lg:grid-cols-[270px_1fr] items-start">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:block sticky top-24 rounded-3xl border border-border bg-surface p-3.5 shadow-xs space-y-5">
          {navGroups.map((group) => (
            <div key={group.heading} className="space-y-1.5">
              <p className="px-3 text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground">
                {group.heading}
              </p>
              <div className="space-y-1">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeSection === item.key;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => setActiveSection(item.key)}
                      className={`flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-left text-xs font-semibold transition-all cursor-pointer ${
                        isActive
                          ? "bg-[#24384A] text-white shadow-xs"
                          : "text-[#24384A] hover:bg-[#FFF9F5]"
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        <Icon
                          className={`h-4 w-4 ${isActive ? "text-[#E8BC60]" : "text-[#D99A28]"}`}
                        />
                        {item.label}
                      </span>
                      {typeof item.badge === "number" && (
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            isActive
                              ? "bg-white/15 text-white"
                              : "bg-[#FDF5E8] text-[#B87E1A]"
                          }`}
                        >
                          {item.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}

          {/* Account Actions */}
          <div className="border-t border-border pt-4 space-y-1.5">
            <p className="px-3 text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground">
              Account Actions
            </p>
            <button
              type="button"
              onClick={handleLogout}
              className="flex w-full items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-left text-xs font-semibold text-[#24384A] transition-colors hover:bg-[#FFF9F5] cursor-pointer"
            >
              <LogOut className="h-4 w-4 text-[#D99A28]" />
              Logout
            </button>
            <button
              type="button"
              onClick={() => setDeleteModalOpen(true)}
              className="flex w-full items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-left text-xs font-semibold text-rose-600 transition-colors hover:bg-rose-50 cursor-pointer"
            >
              <Trash2 className="h-4 w-4" />
              Delete Account
            </button>
          </div>
        </aside>

        {/* Right Content Area */}
        <section className="min-w-0 space-y-6">
          {activeSection === "personal" && (
            <PersonalInfoSection
              profile={mergedProfile}
              onSave={(updates) => updateCustomerProfile(updates)}
            />
          )}

          {activeSection === "addresses" && (
            <AddressBookSection
              addresses={mergedProfile.addresses || []}
              onSaveAddresses={handleSaveAddresses}
            />
          )}

          {activeSection === "bookings" && (
            <MyBookingsView
              bookings={bookings}
              loading={loading}
              onSignOff={(bookingId) =>
                updateBookingWorkflow(bookingId, { workflowStage: "Customer Sign-Off" })
              }
            />
          )}

          {activeSection === "quotations" && (
            <MyQuotationsView
              rfqs={apiRfqs}
              replies={allReplies}
              loading={loading}
              refreshing={refreshingRfqs}
              acceptingQuoteId={acceptingQuoteId}
              onRefresh={refreshCustomerRfqs}
              onAcceptQuote={handleAcceptQuote}
            />
          )}

          {activeSection === "saved" && (
            <SavedDecoratorsView
              savedIds={mergedProfile.savedDecoratorIds || []}
              decorators={decoratorsList}
              onRemoveSaved={handleRemoveSavedDecorator}
            />
          )}

          {activeSection === "reviews" && <MyReviewsView bookings={bookings} />}

          {activeSection === "payments" && (
            <PaymentHistoryView bookings={bookings} loading={loading} />
          )}

          {activeSection === "settings" && (
            <AccountSettingsSection
              profile={mergedProfile}
              onUpdateEmail={(newEmail) => updateCustomerProfile({ email: newEmail })}
              onUpdatePassword={(currentPassword, newPassword) =>
                updateCustomerProfile({ currentPassword, password: newPassword })
              }
              onUpdateMobile={(newPhone) => updateCustomerProfile({ phone: newPhone })}
              onUpdateNotifications={(prefs: NotificationPreferences) =>
                updateCustomerProfile({ notificationPreferences: prefs })
              }
            />
          )}

          {activeSection === "help" && <HelpSupportSection />}

          {/* Mobile / Tablet Account Actions Card */}
          <div className="lg:hidden rounded-3xl border border-border bg-surface p-4 shadow-xs flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-full border border-border bg-[#FFF9F5] px-4 py-2.5 text-xs font-semibold text-[#24384A] cursor-pointer"
            >
              <LogOut className="h-4 w-4 text-[#D99A28]" />
              Logout
            </button>
            <button
              type="button"
              onClick={() => setDeleteModalOpen(true)}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-full border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-semibold text-rose-600 cursor-pointer"
            >
              <Trash2 className="h-4 w-4" />
              Delete Account
            </button>
          </div>
        </section>
      </div>

      {/* Delete Account Confirmation Modal */}
      <DeleteAccountModal
        open={deleteModalOpen}
        customerEmail={mergedProfile.email}
        onClose={() => setDeleteModalOpen(false)}
        onConfirmDelete={handleConfirmDeleteAccount}
      />
    </div>
  );
}
