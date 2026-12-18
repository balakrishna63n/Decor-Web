"use client";

import { useEffect, useState } from "react";
import {
  Bell,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Mail,
  Phone,
  ShieldAlert,
} from "lucide-react";
import {
  CustomerProfileData,
  DEFAULT_NOTIFICATION_PREFS,
  NotificationPreferences,
} from "../types";

interface AccountSettingsSectionProps {
  profile: CustomerProfileData;
  onUpdateEmail: (newEmail: string) => Promise<{ ok: boolean; error?: string }>;
  onUpdatePassword: (
    currentPassword: string,
    newPassword: string
  ) => Promise<{ ok: boolean; error?: string }>;
  onUpdateMobile: (newPhone: string) => Promise<{ ok: boolean; error?: string }>;
  onUpdateNotifications: (
    prefs: NotificationPreferences
  ) => Promise<{ ok: boolean; error?: string }>;
}

export default function AccountSettingsSection({
  profile,
  onUpdateEmail,
  onUpdatePassword,
  onUpdateMobile,
  onUpdateNotifications,
}: AccountSettingsSectionProps) {
  // Email state
  const [newEmail, setNewEmail] = useState(profile.email || "");
  const [emailSaving, setEmailSaving] = useState(false);
  const [emailFeedback, setEmailFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Mobile state
  const [newPhone, setNewPhone] = useState(profile.phone || "");
  const [phoneSaving, setPhoneSaving] = useState(false);
  const [phoneFeedback, setPhoneFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Password state
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPasswords, setShowPasswords] = useState(false);
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [passwordFeedback, setPasswordFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Notification preferences state
  const [prefs, setPrefs] = useState<NotificationPreferences>(
    profile.notificationPreferences || DEFAULT_NOTIFICATION_PREFS
  );
  const [prefsSaving, setPrefsSaving] = useState(false);
  const [prefsFeedback, setPrefsFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  useEffect(() => {
    setNewEmail(profile.email || "");
    setNewPhone(profile.phone || "");
    if (profile.notificationPreferences) {
      setPrefs(profile.notificationPreferences);
    }
  }, [profile]);

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setEmailFeedback(null);
    const trimmed = newEmail.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setEmailFeedback({ type: "error", text: "Please enter a valid email address." });
      return;
    }
    if (trimmed.toLowerCase() === profile.email.toLowerCase()) {
      setEmailFeedback({ type: "error", text: "This is already your current email address." });
      return;
    }
    setEmailSaving(true);
    const res = await onUpdateEmail(trimmed);
    setEmailSaving(false);
    setEmailFeedback(
      res.ok
        ? { type: "success", text: "Email address updated successfully." }
        : { type: "error", text: res.error || "Could not update email address." }
    );
  };

  const handlePhoneSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPhoneFeedback(null);
    const digits = newPhone.replace(/\D/g, "");
    if (digits.length < 10 || digits.length > 13) {
      setPhoneFeedback({
        type: "error",
        text: "Please enter a valid 10-digit mobile number.",
      });
      return;
    }
    setPhoneSaving(true);
    const res = await onUpdateMobile(newPhone.trim());
    setPhoneSaving(false);
    setPhoneFeedback(
      res.ok
        ? { type: "success", text: "Mobile number updated successfully." }
        : { type: "error", text: res.error || "Could not update mobile number." }
    );
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordFeedback(null);
    if (!currentPassword.trim()) {
      setPasswordFeedback({ type: "error", text: "Please enter your current password." });
      return;
    }
    if (newPassword.trim().length < 6) {
      setPasswordFeedback({
        type: "error",
        text: "New password must be at least 6 characters.",
      });
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordFeedback({
        type: "error",
        text: "New password and confirmation do not match.",
      });
      return;
    }
    setPasswordSaving(true);
    const res = await onUpdatePassword(currentPassword, newPassword.trim());
    setPasswordSaving(false);
    if (res.ok) {
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setPasswordFeedback({ type: "success", text: "Password updated successfully." });
    } else {
      setPasswordFeedback({
        type: "error",
        text: res.error || "Could not update password.",
      });
    }
  };

  const handlePrefsSave = async () => {
    setPrefsFeedback(null);
    setPrefsSaving(true);
    const res = await onUpdateNotifications(prefs);
    setPrefsSaving(false);
    setPrefsFeedback(
      res.ok
        ? { type: "success", text: "Notification preferences saved." }
        : { type: "error", text: res.error || "Could not save preferences." }
    );
  };

  const toggleItems: {
    key: keyof NotificationPreferences;
    label: string;
    desc: string;
  }[] = [
    {
      key: "bookingUpdates",
      label: "Booking & Setup Updates",
      desc: "Alerts for booking confirmation, GPS check-in, and milestone sign-offs.",
    },
    {
      key: "quotationAlerts",
      label: "Decorator Quotation Alerts",
      desc: "Get notified immediately when a decorator replies to your custom request.",
    },
    {
      key: "emailNotifications",
      label: "Email Notifications",
      desc: "Receive invoices, booking summaries, and confirmations via email.",
    },
    {
      key: "smsNotifications",
      label: "SMS / Mobile Alerts",
      desc: "Receive timely event-day updates on your registered mobile number.",
    },
    {
      key: "promotionalOffers",
      label: "Seasonal Offers & Curated Trends",
      desc: "Occasional updates on curated decor collections and seasonal offers.",
    },
  ];

  return (
    <div className="space-y-6">
      <div className="rounded-3xl border border-border bg-surface p-5 sm:p-7 shadow-xs space-y-6">
        <div className="border-b border-border pb-4">
          <h2 className="font-serif text-xl sm:text-2xl font-semibold text-[#24384A]">
            Account Settings
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            Update your login credentials, contact number, and notification preferences.
          </p>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          {/* Change Email */}
          <form
            onSubmit={handleEmailSubmit}
            className="rounded-2xl border border-border bg-[#FFF9F5]/60 p-5 space-y-4"
          >
            <div className="flex items-center gap-2">
              <Mail className="h-4 w-4 text-[#D99A28]" />
              <h3 className="font-serif text-lg font-semibold text-[#24384A]">Change Email</h3>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[#24384A]">Email Address</label>
              <input
                type="email"
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-xl border border-border bg-white px-3.5 py-2.5 text-sm text-[#24384A] outline-none focus:border-[#D99A28]"
              />
            </div>
            {emailFeedback && (
              <p
                className={`text-xs font-medium flex items-center gap-1.5 ${
                  emailFeedback.type === "success" ? "text-emerald-700" : "text-rose-600"
                }`}
              >
                {emailFeedback.type === "success" ? (
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                ) : (
                  <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
                )}
                {emailFeedback.text}
              </p>
            )}
            <button
              type="submit"
              disabled={emailSaving}
              className="inline-flex items-center gap-2 rounded-full bg-[#24384A] px-5 py-2 text-xs font-semibold text-white hover:bg-[#1B2B3A] disabled:opacity-60 cursor-pointer"
            >
              {emailSaving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {emailSaving ? "Updating..." : "Update Email"}
            </button>
          </form>

          {/* Update Mobile Number */}
          <form
            onSubmit={handlePhoneSubmit}
            className="rounded-2xl border border-border bg-[#FFF9F5]/60 p-5 space-y-4"
          >
            <div className="flex items-center gap-2">
              <Phone className="h-4 w-4 text-[#D99A28]" />
              <h3 className="font-serif text-lg font-semibold text-[#24384A]">
                Update Mobile Number
              </h3>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[#24384A]">Mobile Number</label>
              <input
                type="tel"
                value={newPhone}
                onChange={(e) => setNewPhone(e.target.value)}
                placeholder="+91 98400 00000"
                className="w-full rounded-xl border border-border bg-white px-3.5 py-2.5 text-sm text-[#24384A] outline-none focus:border-[#D99A28]"
              />
            </div>
            {phoneFeedback && (
              <p
                className={`text-xs font-medium flex items-center gap-1.5 ${
                  phoneFeedback.type === "success" ? "text-emerald-700" : "text-rose-600"
                }`}
              >
                {phoneFeedback.type === "success" ? (
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                ) : (
                  <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
                )}
                {phoneFeedback.text}
              </p>
            )}
            <button
              type="submit"
              disabled={phoneSaving}
              className="inline-flex items-center gap-2 rounded-full bg-[#24384A] px-5 py-2 text-xs font-semibold text-white hover:bg-[#1B2B3A] disabled:opacity-60 cursor-pointer"
            >
              {phoneSaving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {phoneSaving ? "Updating..." : "Update Mobile"}
            </button>
          </form>
        </div>

        {/* Change Password */}
        <form
          onSubmit={handlePasswordSubmit}
          className="rounded-2xl border border-border bg-[#FFF9F5]/60 p-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-[#D99A28]" />
              <h3 className="font-serif text-lg font-semibold text-[#24384A]">Change Password</h3>
            </div>
            <button
              type="button"
              onClick={() => setShowPasswords((v) => !v)}
              className="inline-flex items-center gap-1 text-xs font-semibold text-muted-foreground hover:text-[#24384A] cursor-pointer"
            >
              {showPasswords ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              {showPasswords ? "Hide" : "Show"}
            </button>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[#24384A]">Current Password</label>
              <input
                type={showPasswords ? "text" : "password"}
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Enter current password"
                className="w-full rounded-xl border border-border bg-white px-3.5 py-2.5 text-sm text-[#24384A] outline-none focus:border-[#D99A28]"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[#24384A]">New Password</label>
              <input
                type={showPasswords ? "text" : "password"}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Minimum 6 characters"
                className="w-full rounded-xl border border-border bg-white px-3.5 py-2.5 text-sm text-[#24384A] outline-none focus:border-[#D99A28]"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[#24384A]">Confirm Password</label>
              <input
                type={showPasswords ? "text" : "password"}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter new password"
                className="w-full rounded-xl border border-border bg-white px-3.5 py-2.5 text-sm text-[#24384A] outline-none focus:border-[#D99A28]"
              />
            </div>
          </div>

          {passwordFeedback && (
            <p
              className={`text-xs font-medium flex items-center gap-1.5 ${
                passwordFeedback.type === "success" ? "text-emerald-700" : "text-rose-600"
              }`}
            >
              {passwordFeedback.type === "success" ? (
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
              ) : (
                <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
              )}
              {passwordFeedback.text}
            </p>
          )}

          <button
            type="submit"
            disabled={passwordSaving}
            className="inline-flex items-center gap-2 rounded-full bg-[#D99A28] px-6 py-2 text-xs font-semibold text-white shadow-xs hover:brightness-105 disabled:opacity-60 cursor-pointer"
          >
            {passwordSaving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            {passwordSaving ? "Updating Password..." : "Change Password"}
          </button>
        </form>

        {/* Notification Preferences */}
        <div className="rounded-2xl border border-border bg-[#FFF9F5]/60 p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Bell className="h-4 w-4 text-[#D99A28]" />
            <h3 className="font-serif text-lg font-semibold text-[#24384A]">
              Notification Preferences
            </h3>
          </div>

          <div className="divide-y divide-border">
            {toggleItems.map((item) => (
              <label
                key={item.key}
                className="flex items-center justify-between gap-4 py-3 cursor-pointer"
              >
                <div>
                  <p className="text-xs sm:text-sm font-semibold text-[#24384A]">{item.label}</p>
                  <p className="text-[11px] text-muted-foreground">{item.desc}</p>
                </div>
                <input
                  type="checkbox"
                  checked={prefs[item.key]}
                  onChange={(e) =>
                    setPrefs((prev) => ({ ...prev, [item.key]: e.target.checked }))
                  }
                  className="h-4 w-4 rounded border-border accent-[#D99A28] shrink-0"
                />
              </label>
            ))}
          </div>

          {prefsFeedback && (
            <p
              className={`text-xs font-medium flex items-center gap-1.5 ${
                prefsFeedback.type === "success" ? "text-emerald-700" : "text-rose-600"
              }`}
            >
              {prefsFeedback.type === "success" ? (
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
              ) : (
                <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
              )}
              {prefsFeedback.text}
            </p>
          )}

          <button
            type="button"
            disabled={prefsSaving}
            onClick={handlePrefsSave}
            className="inline-flex items-center gap-2 rounded-full bg-[#24384A] px-5 py-2 text-xs font-semibold text-white hover:bg-[#1B2B3A] disabled:opacity-60 cursor-pointer"
          >
            {prefsSaving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            {prefsSaving ? "Saving Preferences..." : "Save Preferences"}
          </button>
        </div>
      </div>
    </div>
  );
}
