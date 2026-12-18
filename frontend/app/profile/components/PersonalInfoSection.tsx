"use client";

import { useEffect, useState } from "react";
import { Calendar, CheckCircle2, Loader2, Mail, Phone, User, X } from "lucide-react";
import { CustomerProfileData } from "../types";

interface PersonalInfoSectionProps {
  profile: CustomerProfileData;
  onSave: (updates: {
    name: string;
    email: string;
    phone: string;
    gender: string;
    dateOfBirth: string;
  }) => Promise<{ ok: boolean; error?: string }>;
}

interface FieldErrors {
  name?: string;
  email?: string;
  phone?: string;
  dateOfBirth?: string;
}

export default function PersonalInfoSection({
  profile,
  onSave,
}: PersonalInfoSectionProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [name, setName] = useState(profile.name || "");
  const [email, setEmail] = useState(profile.email || "");
  const [phone, setPhone] = useState(profile.phone || "");
  const [gender, setGender] = useState(profile.gender || "");
  const [dateOfBirth, setDateOfBirth] = useState(profile.dateOfBirth || "");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);

  useEffect(() => {
    setName(profile.name || "");
    setEmail(profile.email || "");
    setPhone(profile.phone || "");
    setGender(profile.gender || "");
    setDateOfBirth(profile.dateOfBirth || "");
  }, [profile]);

  const validate = (): boolean => {
    const next: FieldErrors = {};
    if (!name.trim() || name.trim().length < 2) {
      next.name = "Full name must be at least 2 characters.";
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!email.trim() || !emailRegex.test(email.trim())) {
      next.email = "Please enter a valid email address.";
    }
    const digitsOnly = phone.replace(/\D/g, "");
    if (!phone.trim() || digitsOnly.length < 10 || digitsOnly.length > 13) {
      next.phone = "Please enter a valid 10-digit mobile number.";
    }
    if (dateOfBirth) {
      const dob = new Date(dateOfBirth);
      if (Number.isNaN(dob.getTime()) || dob > new Date()) {
        next.dateOfBirth = "Date of birth cannot be in the future.";
      }
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleCancel = () => {
    setName(profile.name || "");
    setEmail(profile.email || "");
    setPhone(profile.phone || "");
    setGender(profile.gender || "");
    setDateOfBirth(profile.dateOfBirth || "");
    setErrors({});
    setFeedback(null);
    setIsEditing(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (!validate()) return;

    setSaving(true);
    const res = await onSave({
      name: name.trim(),
      email: email.trim(),
      phone: phone.trim(),
      gender,
      dateOfBirth,
    });
    setSaving(false);

    if (res.ok) {
      setFeedback({ type: "success", text: "Personal information updated successfully." });
      setIsEditing(false);
    } else {
      setFeedback({
        type: "error",
        text: res.error || "Unable to save changes. Please try again.",
      });
    }
  };

  return (
    <div className="rounded-3xl border border-border bg-surface p-5 sm:p-7 shadow-xs space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
        <div>
          <h2 className="font-serif text-xl sm:text-2xl font-semibold text-[#24384A]">
            Personal Information
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            Manage your personal details used across bookings and custom requests.
          </p>
        </div>

        {!isEditing && (
          <button
            type="button"
            onClick={() => {
              setFeedback(null);
              setIsEditing(true);
            }}
            className="rounded-full bg-[#24384A] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#1B2B3A] cursor-pointer"
          >
            Edit Details
          </button>
        )}
      </div>

      {feedback && (
        <div
          className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-xs font-medium ${
            feedback.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-rose-200 bg-rose-50 text-rose-800"
          }`}
        >
          <span className="inline-flex items-center gap-2">
            {feedback.type === "success" && <CheckCircle2 className="h-4 w-4 shrink-0" />}
            {feedback.text}
          </span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="opacity-70 hover:opacity-100 cursor-pointer"
            aria-label="Dismiss message"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-2">
          {/* Full Name */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[#24384A] flex items-center gap-1.5">
              <User className="h-3.5 w-3.5 text-[#D99A28]" />
              Full Name <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              value={name}
              disabled={!isEditing}
              onChange={(e) => {
                setName(e.target.value);
                if (errors.name) setErrors((prev) => ({ ...prev, name: undefined }));
              }}
              placeholder="Enter your full name"
              className="w-full rounded-xl border border-border bg-[#FFF9F5]/60 px-3.5 py-2.5 text-sm text-[#24384A] outline-none transition-colors focus:border-[#D99A28] focus:bg-white disabled:opacity-75 disabled:cursor-not-allowed"
            />
            {errors.name && <p className="text-[11px] font-medium text-rose-600">{errors.name}</p>}
          </div>

          {/* Email Address */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[#24384A] flex items-center gap-1.5">
              <Mail className="h-3.5 w-3.5 text-[#D99A28]" />
              Email Address <span className="text-rose-500">*</span>
            </label>
            <input
              type="email"
              value={email}
              disabled={!isEditing}
              onChange={(e) => {
                setEmail(e.target.value);
                if (errors.email) setErrors((prev) => ({ ...prev, email: undefined }));
              }}
              placeholder="you@example.com"
              className="w-full rounded-xl border border-border bg-[#FFF9F5]/60 px-3.5 py-2.5 text-sm text-[#24384A] outline-none transition-colors focus:border-[#D99A28] focus:bg-white disabled:opacity-75 disabled:cursor-not-allowed"
            />
            {errors.email && (
              <p className="text-[11px] font-medium text-rose-600">{errors.email}</p>
            )}
          </div>

          {/* Mobile Number */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[#24384A] flex items-center gap-1.5">
              <Phone className="h-3.5 w-3.5 text-[#D99A28]" />
              Mobile Number <span className="text-rose-500">*</span>
            </label>
            <input
              type="tel"
              value={phone}
              disabled={!isEditing}
              onChange={(e) => {
                setPhone(e.target.value);
                if (errors.phone) setErrors((prev) => ({ ...prev, phone: undefined }));
              }}
              placeholder="+91 98400 00000"
              className="w-full rounded-xl border border-border bg-[#FFF9F5]/60 px-3.5 py-2.5 text-sm text-[#24384A] outline-none transition-colors focus:border-[#D99A28] focus:bg-white disabled:opacity-75 disabled:cursor-not-allowed"
            />
            {errors.phone && (
              <p className="text-[11px] font-medium text-rose-600">{errors.phone}</p>
            )}
          </div>

          {/* Gender (Optional) */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[#24384A]">
              Gender <span className="text-[11px] font-normal text-muted-foreground">(Optional)</span>
            </label>
            <select
              value={gender}
              disabled={!isEditing}
              onChange={(e) => setGender(e.target.value)}
              className="w-full rounded-xl border border-border bg-[#FFF9F5]/60 px-3.5 py-2.5 text-sm text-[#24384A] outline-none transition-colors focus:border-[#D99A28] focus:bg-white disabled:opacity-75 disabled:cursor-not-allowed"
            >
              <option value="">Prefer not to say</option>
              <option value="Female">Female</option>
              <option value="Male">Male</option>
              <option value="Non-binary">Non-binary</option>
              <option value="Other">Other</option>
            </select>
          </div>

          {/* Date of Birth (Optional) */}
          <div className="space-y-1.5 sm:col-span-2 md:col-span-1">
            <label className="text-xs font-semibold text-[#24384A] flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5 text-[#D99A28]" />
              Date of Birth{" "}
              <span className="text-[11px] font-normal text-muted-foreground">(Optional)</span>
            </label>
            <input
              type="date"
              value={dateOfBirth}
              disabled={!isEditing}
              max={new Date().toISOString().split("T")[0]}
              onChange={(e) => {
                setDateOfBirth(e.target.value);
                if (errors.dateOfBirth) setErrors((prev) => ({ ...prev, dateOfBirth: undefined }));
              }}
              className="w-full rounded-xl border border-border bg-[#FFF9F5]/60 px-3.5 py-2.5 text-sm text-[#24384A] outline-none transition-colors focus:border-[#D99A28] focus:bg-white disabled:opacity-75 disabled:cursor-not-allowed"
            />
            {errors.dateOfBirth && (
              <p className="text-[11px] font-medium text-rose-600">{errors.dateOfBirth}</p>
            )}
          </div>
        </div>

        {isEditing && (
          <div className="flex flex-wrap items-center justify-end gap-3 border-t border-border pt-4">
            <button
              type="button"
              disabled={saving}
              onClick={handleCancel}
              className="rounded-full border border-border bg-white px-5 py-2 text-xs font-semibold text-[#24384A] transition-colors hover:bg-[#FFF9F5] disabled:opacity-60 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-full bg-[#D99A28] px-6 py-2 text-xs font-semibold text-white shadow-xs transition-all hover:brightness-105 disabled:opacity-60 cursor-pointer"
            >
              {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {saving ? "Saving Changes..." : "Save Changes"}
            </button>
          </div>
        )}
      </form>
    </div>
  );
}
