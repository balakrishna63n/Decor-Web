import { useEffect, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  Phone,
  Save,
  ShieldCheck,
  User,
} from "lucide-react";
import { api, setStoredToken } from "../lib/api.js";

function cleanTenDigits(value) {
  return String(value || "").replace(/\D/g, "").slice(0, 10);
}

export default function AdminSettingsPanel({ sessionEmail = "", onUpdated, onNotify }) {
  const [loading, setLoading] = useState(true);
  const [savingAccount, setSavingAccount] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [accountError, setAccountError] = useState("");
  const [accountSuccess, setAccountSuccess] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [passwordSuccess, setPasswordSuccess] = useState("");

  // Account fields
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [additionalPhones, setAdditionalPhones] = useState(["", "", ""]);
  const [hasPassword, setHasPassword] = useState(true);

  // Password fields
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setAccountError("");
      try {
        const res = await api.get("/admin/settings/account");
        if (!active) return;
        const acc = res?.account || {};
        setName(acc.name || "");
        setEmail(acc.email || sessionEmail || "");
        setPhone(cleanTenDigits(acc.phone || ""));
        const extras = Array.isArray(acc.additionalPhones) ? acc.additionalPhones : [];
        setAdditionalPhones([
          cleanTenDigits(extras[0] || ""),
          cleanTenDigits(extras[1] || ""),
          cleanTenDigits(extras[2] || ""),
        ]);
        setHasPassword(acc.hasPassword !== false);
      } catch (err) {
        if (active) setAccountError(err.message || "Failed to load admin settings.");
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  const handleAdditionalPhoneChange = (idx, value) => {
    const digits = cleanTenDigits(value);
    setAdditionalPhones((prev) => prev.map((item, i) => (i === idx ? digits : item)));
    setAccountError("");
  };

  const handleSaveAccount = async (e) => {
    e.preventDefault();
    setAccountError("");
    setAccountSuccess("");

    const trimmedEmail = email.trim().toLowerCase();
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setAccountError("Please enter a valid admin login email address.");
      return;
    }

    const cleanPrimary = cleanTenDigits(phone);
    if (!/^\d{10}$/.test(cleanPrimary)) {
      setAccountError("Primary mobile number must be exactly 10 digits.");
      return;
    }

    const extra1 = cleanTenDigits(additionalPhones[0]);
    const extra2 = cleanTenDigits(additionalPhones[1]);
    const extra3 = cleanTenDigits(additionalPhones[2]);

    if (!/^\d{10}$/.test(extra1)) {
      setAccountError("Additional number 1 is required and must be exactly 10 digits.");
      return;
    }
    if (extra2 && !/^\d{10}$/.test(extra2)) {
      setAccountError("Additional number 2 must be exactly 10 digits.");
      return;
    }
    if (extra3 && !/^\d{10}$/.test(extra3)) {
      setAccountError("Additional number 3 must be exactly 10 digits.");
      return;
    }

    setSavingAccount(true);
    try {
      const res = await api.put("/admin/settings/account", {
        name: name.trim() || undefined,
        email: trimmedEmail,
        phone: cleanPrimary,
        additionalPhones: [extra1, extra2, extra3],
      });
      if (res?.accessToken) {
        setStoredToken(res.accessToken);
      }
      const acc = res?.account;
      if (acc) {
        setName(acc.name || "");
        setEmail(acc.email || sessionEmail || "");
        setPhone(cleanTenDigits(acc.phone || ""));
        const savedExtras = Array.isArray(acc.additionalPhones) ? acc.additionalPhones : [];
        setAdditionalPhones([
          cleanTenDigits(savedExtras[0] || ""),
          cleanTenDigits(savedExtras[1] || ""),
          cleanTenDigits(savedExtras[2] || ""),
        ]);
      }
      const msg = res?.message || "Admin account settings updated.";
      setAccountSuccess(msg);
      onNotify?.(msg);
      await onUpdated?.(res);
    } catch (err) {
      setAccountError(err.message || "Failed to update admin account settings.");
    } finally {
      setSavingAccount(false);
    }
  };

  const handleSavePassword = async (e) => {
    e.preventDefault();
    setPasswordError("");
    setPasswordSuccess("");

    if (hasPassword && !currentPassword) {
      setPasswordError("Please enter your current password.");
      return;
    }
    if (
      !newPassword ||
      newPassword.length < 8 ||
      newPassword.length > 128 ||
      !/[A-Za-z]/.test(newPassword) ||
      !/\d/.test(newPassword)
    ) {
      setPasswordError("New password must be 8–128 characters and include at least one letter and one number.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError("New password and confirm password do not match.");
      return;
    }

    setSavingPassword(true);
    try {
      const res = await api.post("/admin/settings/account/password", {
        currentPassword: hasPassword ? currentPassword : "",
        newPassword,
        confirmPassword,
      });
      if (res?.accessToken) {
        setStoredToken(res.accessToken);
      }
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setHasPassword(true);
      const msg = res?.message || "Admin password updated successfully.";
      setPasswordSuccess(msg);
      onNotify?.(msg);
    } catch (err) {
      setPasswordError(err.message || "Failed to update admin password.");
    } finally {
      setSavingPassword(false);
    }
  };

  if (loading) {
    return (
      <div className="rounded-2xl border border-[#DDD5C8] bg-white p-10 text-center text-sm text-[#20211F]/60">
        Loading admin settings...
      </div>
    );
  }

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      {/* Card 1: Admin Email & Mobile Numbers */}
      <form
        onSubmit={handleSaveAccount}
        autoComplete="off"
        className="rounded-2xl border border-[#DDD5C8] bg-white p-5 sm:p-6 shadow-2xs space-y-5"
      >
        <div className="flex items-center gap-3 border-b border-[#DDD5C8] pb-3.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FDF5E8] border border-[#E8BC60]/40 text-[#9E3024]">
            <ShieldCheck className="h-4 w-4" />
          </span>
          <h3 className="font-serif text-lg font-semibold text-[#20211F]">
            Account Details
          </h3>
        </div>

        {accountError && (
          <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{accountError}</span>
          </div>
        )}
        {accountSuccess && (
          <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-700">
            <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{accountSuccess}</span>
          </div>
        )}

        <div className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="admin-name" className="block text-xs font-semibold text-[#20211F]">
              Name
            </label>
            <div className="relative">
              <User className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#20211F]/40" />
              <input
                id="admin-name"
                name="admin_display_name"
                type="text"
                autoComplete="off"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Admin name"
                className="h-11 w-full rounded-xl border border-[#DDD5C8] bg-[#F4EFE5]/40 pl-9 pr-3 text-sm text-[#20211F] outline-none focus:border-[#9E3024] focus:bg-white"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="admin-email" className="block text-xs font-semibold text-[#20211F]">
              Email <span className="text-red-500">*</span>
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#20211F]/40" />
              <input
                id="admin-email"
                name="admin_account_email"
                type="email"
                autoComplete="off"
                required
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setAccountError("");
                }}
                placeholder="Enter email"
                className="h-11 w-full rounded-xl border border-[#DDD5C8] bg-[#F4EFE5]/40 pl-9 pr-3 text-sm text-[#20211F] outline-none focus:border-[#9E3024] focus:bg-white"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="admin-phone" className="block text-xs font-semibold text-[#20211F]">
              Mobile Number <span className="text-red-500">*</span>
            </label>
            <div className="relative">
              <Phone className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#20211F]/40" />
              <input
                id="admin-phone"
                name="admin_primary_mobile"
                type="tel"
                autoComplete="off"
                inputMode="numeric"
                maxLength={10}
                pattern="\d{10}"
                required
                value={phone}
                onChange={(e) => {
                  setPhone(cleanTenDigits(e.target.value));
                  setAccountError("");
                }}
                placeholder="10-digit number"
                className="h-11 w-full rounded-xl border border-[#DDD5C8] bg-[#F4EFE5]/40 pl-9 pr-3 text-sm font-mono text-[#20211F] outline-none focus:border-[#9E3024] focus:bg-white"
              />
            </div>
          </div>

          {/* Additional up to 3 phone numbers */}
          <div className="space-y-3 rounded-xl border border-[#DDD5C8] bg-[#F4EFE5]/45 p-4">
            <p className="text-xs font-semibold text-[#20211F]">
              Additional Numbers
            </p>

            {[0, 1, 2].map((idx) => {
              const isRequired = idx === 0;
              return (
                <div key={idx} className="space-y-1">
                  <label
                    htmlFor={`admin-extra-phone-${idx + 1}`}
                    className="block text-[11px] font-semibold text-[#20211F]/80"
                  >
                    Number {idx + 1}{" "}
                    {isRequired ? (
                      <span className="text-red-500">*</span>
                    ) : (
                      <span className="font-normal text-[#20211F]/50">(Optional)</span>
                    )}
                  </label>
                  <input
                    id={`admin-extra-phone-${idx + 1}`}
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    required={isRequired}
                    value={additionalPhones[idx]}
                    onChange={(e) => handleAdditionalPhoneChange(idx, e.target.value)}
                    placeholder="10-digit number"
                    className="h-10 w-full rounded-xl border border-[#DDD5C8] bg-white px-3 text-xs font-mono text-[#20211F] outline-none focus:border-[#9E3024]"
                  />
                </div>
              );
            })}
          </div>
        </div>

        <button
          type="submit"
          disabled={savingAccount}
          className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-[#9E3024] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#80251C] disabled:opacity-60 transition-colors cursor-pointer"
        >
          {savingAccount ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Save className="h-3.5 w-3.5" />
          )}
          {savingAccount ? "Saving..." : "Save Changes"}
        </button>
      </form>

      {/* Card 2: Reset / Create Admin Password */}
      <form
        onSubmit={handleSavePassword}
        className="rounded-2xl border border-[#DDD5C8] bg-white p-5 sm:p-6 shadow-2xs space-y-5 self-start"
      >
        <div className="flex items-center gap-3 border-b border-[#DDD5C8] pb-3.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FDF5E8] border border-[#E8BC60]/40 text-[#9E3024]">
            <Lock className="h-4 w-4" />
          </span>
          <h3 className="font-serif text-lg font-semibold text-[#20211F]">
            {hasPassword ? "Change Password" : "Create Password"}
          </h3>
        </div>

        {passwordError && (
          <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{passwordError}</span>
          </div>
        )}
        {passwordSuccess && (
          <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-700">
            <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{passwordSuccess}</span>
          </div>
        )}

        <div className="space-y-4">
          {hasPassword && (
            <div className="space-y-1.5">
              <label htmlFor="admin-current-pw" className="block text-xs font-semibold text-[#20211F]">
                Current Password <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <input
                  id="admin-current-pw"
                  type={showCurrent ? "text" : "password"}
                  autoComplete="current-password"
                  required
                  value={currentPassword}
                  onChange={(e) => {
                    setCurrentPassword(e.target.value);
                    setPasswordError("");
                  }}
                  placeholder="Current password"
                  className="h-11 w-full rounded-xl border border-[#DDD5C8] bg-[#F4EFE5]/40 pl-3.5 pr-10 text-sm text-[#20211F] outline-none focus:border-[#9E3024] focus:bg-white"
                />
                <button
                  type="button"
                  onClick={() => setShowCurrent((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#20211F]/50 hover:text-[#20211F] cursor-pointer"
                  aria-label={showCurrent ? "Hide password" : "Show password"}
                >
                  {showCurrent ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
          )}

          <div className="space-y-1.5">
            <label htmlFor="admin-new-pw" className="block text-xs font-semibold text-[#20211F]">
              New Password <span className="text-red-500">*</span>
            </label>
            <div className="relative">
              <input
                id="admin-new-pw"
                type={showNew ? "text" : "password"}
                autoComplete="new-password"
                required
                minLength={8}
                maxLength={128}
                value={newPassword}
                onChange={(e) => {
                  setNewPassword(e.target.value);
                  setPasswordError("");
                }}
                placeholder="Min 8 chars (letter & number)"
                className="h-11 w-full rounded-xl border border-[#DDD5C8] bg-[#F4EFE5]/40 pl-3.5 pr-10 text-sm text-[#20211F] outline-none focus:border-[#9E3024] focus:bg-white"
              />
              <button
                type="button"
                onClick={() => setShowNew((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#20211F]/50 hover:text-[#20211F] cursor-pointer"
                aria-label={showNew ? "Hide password" : "Show password"}
              >
                {showNew ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="admin-confirm-pw" className="block text-xs font-semibold text-[#20211F]">
              Confirm Password <span className="text-red-500">*</span>
            </label>
            <div className="relative">
              <input
                id="admin-confirm-pw"
                type={showConfirm ? "text" : "password"}
                autoComplete="new-password"
                required
                minLength={8}
                maxLength={128}
                value={confirmPassword}
                onChange={(e) => {
                  setConfirmPassword(e.target.value);
                  setPasswordError("");
                }}
                placeholder="Confirm password"
                className="h-11 w-full rounded-xl border border-[#DDD5C8] bg-[#F4EFE5]/40 pl-3.5 pr-10 text-sm text-[#20211F] outline-none focus:border-[#9E3024] focus:bg-white"
              />
              <button
                type="button"
                onClick={() => setShowConfirm((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#20211F]/50 hover:text-[#20211F] cursor-pointer"
                aria-label={showConfirm ? "Hide password" : "Show password"}
              >
                {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>
        </div>

        <button
          type="submit"
          disabled={savingPassword}
          className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-[#9E3024] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#80251C] disabled:opacity-60 transition-colors cursor-pointer"
        >
          {savingPassword ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Lock className="h-3.5 w-3.5" />
          )}
          {savingPassword
            ? "Updating..."
            : hasPassword
            ? "Update Password"
            : "Create Password"}
        </button>
      </form>
    </div>
  );
}
