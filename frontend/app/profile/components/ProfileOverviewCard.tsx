"use client";

import { useRef, useState } from "react";
import {
  BadgeCheck,
  Camera,
  Edit3,
  Loader2,
  Mail,
  MapPin,
  Phone,
  Sparkles,
  User,
} from "lucide-react";
import Link from "next/link";
import { CustomerProfileData } from "../types";

interface ProfileOverviewCardProps {
  profile: CustomerProfileData;
  onEditProfile: () => void;
  onPhotoUploaded: (photoUrl: string) => Promise<void>;
}

export default function ProfileOverviewCard({
  profile,
  onEditProfile,
  onPhotoUploaded,
}: ProfileOverviewCardProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [photoError, setPhotoError] = useState("");

  const initials = (profile.name || "C")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhotoError("");

    if (!file.type.startsWith("image/")) {
      setPhotoError("Please select a valid image file (JPG, PNG, or WebP).");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setPhotoError("Profile photo must be smaller than 5 MB.");
      return;
    }

    setUploadingPhoto(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.ok && data?.url) {
        await onPhotoUploaded(data.url);
      } else {
        setPhotoError(data?.error || "Could not upload profile photo. Please try again.");
      }
    } catch {
      setPhotoError("Network error while uploading photo.");
    } finally {
      setUploadingPhoto(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  return (
    <div className="rounded-3xl border border-border bg-surface p-5 sm:p-7 shadow-xs transition-all">
      <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-col xs:flex-row sm:flex-row items-start sm:items-center gap-4 sm:gap-5">
          {/* Avatar + Upload */}
          <div className="relative shrink-0 group">
            <div className="h-20 w-20 sm:h-24 sm:w-24 overflow-hidden rounded-2xl border-2 border-[#FCE8E5] bg-[#24384A] text-[#E8BC60] shadow-xs flex items-center justify-center">
              {profile.profileImage ? (
                <img
                  src={profile.profileImage}
                  alt={profile.name || "Customer profile"}
                  className="h-full w-full object-cover"
                />
              ) : initials ? (
                <span className="font-serif text-2xl sm:text-3xl font-semibold tracking-wide">
                  {initials}
                </span>
              ) : (
                <User className="h-8 w-8" />
              )}
            </div>

            <button
              type="button"
              disabled={uploadingPhoto}
              onClick={() => fileInputRef.current?.click()}
              title="Upload or change profile photo"
              className="absolute -bottom-1.5 -right-1.5 flex h-8 w-8 items-center justify-center rounded-full border-2 border-white bg-[#D99A28] text-white shadow-sm transition-transform hover:scale-105 disabled:opacity-60 cursor-pointer"
            >
              {uploadingPhoto ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Camera className="h-3.5 w-3.5" />
              )}
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={handleFileChange}
              className="hidden"
            />
          </div>

          {/* Customer Info */}
          <div className="space-y-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-[#24384A] tracking-tight">
                {profile.name || "Customer"}
              </h1>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                <BadgeCheck className="h-3.5 w-3.5 text-emerald-600" />
                {profile.verified === false ? "Pending Verification" : "Verified Account"}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs sm:text-sm text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <Mail className="h-3.5 w-3.5 text-[#D99A28] shrink-0" />
                <span className="truncate">{profile.email}</span>
              </span>
              {profile.phone ? (
                <span className="inline-flex items-center gap-1.5">
                  <Phone className="h-3.5 w-3.5 text-[#D99A28] shrink-0" />
                  <span>{profile.phone}</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 text-muted-foreground/75 italic">
                  <Phone className="h-3.5 w-3.5 text-[#D99A28]/60 shrink-0" />
                  Add mobile number
                </span>
              )}
              {profile.city && (
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5 text-[#D99A28] shrink-0" />
                  <span>{profile.city}</span>
                </span>
              )}
            </div>

            {photoError && (
              <p className="text-xs font-medium text-rose-600 pt-1">{photoError}</p>
            )}
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onEditProfile}
            className="inline-flex items-center gap-1.5 rounded-full border border-border bg-[#FFF9F5] px-4 py-2.5 text-xs font-semibold text-[#24384A] transition-colors hover:border-[#D99A28] hover:bg-[#FCE8E5]/50 cursor-pointer"
          >
            <Edit3 className="h-3.5 w-3.5 text-[#D99A28]" />
            Edit Profile
          </button>
          <Link
            href="/#decorators"
            className="inline-flex items-center gap-1.5 rounded-full bg-[#24384A] px-5 py-2.5 text-xs font-semibold text-white shadow-xs transition-all hover:bg-[#1B2B3A]"
          >
            <Sparkles className="h-3.5 w-3.5 text-[#D99A28]" />
            Book New Event
          </Link>
        </div>
      </div>
    </div>
  );
}
