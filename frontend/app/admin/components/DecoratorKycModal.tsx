"use client";

import { useState } from "react";
import {
  Building2,
  Check,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FileCheck2,
  FileText,
  KeyRound,
  Landmark,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  Trash2,
  User,
  X,
  ZoomIn,
} from "lucide-react";
import { DecoratorProfile } from "../../components/EventContext";

interface DecoratorKycModalProps {
  decorator: DecoratorProfile;
  initialFocus?: "gst" | "pan" | "aadhaar" | "portfolio";
  onClose: () => void;
  onDecision: (
    id: string,
    status: "Approved" | "Rejected",
    reviewNote?: string
  ) => void;
  onDeleteDocument: (id: string, docType: "gst" | "pan" | "aadhaar") => Promise<void>;
  onDeletePhoto: (id: string, photoUrl: string) => Promise<void>;
  onDeleteDecorator: (id: string) => Promise<void>;
}

interface DocItem {
  key: "gst" | "pan" | "aadhaar";
  label: string;
  docNumber: string;
  fileName?: string;
  dataUrl?: string;
}

function isImageData(val?: string) {
  if (!val) return false;
  return (
    val.startsWith("data:image/") ||
    /\.(png|jpe?g|webp|gif|svg)(\?.*)?$/i.test(val)
  );
}

function isPdfData(val?: string) {
  if (!val) return false;
  return val.startsWith("data:application/pdf") || /\.pdf(\?.*)?$/i.test(val);
}

export default function DecoratorKycModal({
  decorator,
  initialFocus,
  onClose,
  onDecision,
  onDeleteDocument,
  onDeletePhoto,
  onDeleteDecorator,
}: DecoratorKycModalProps) {
  const [reviewNote, setReviewNote] = useState(decorator.reviewNote || "");
  const [showPassword, setShowPassword] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [lightboxSrc, setLightboxSrc] = useState<{
    src: string;
    title: string;
  } | null>(null);

  const documents: DocItem[] = [
    {
      key: "gst",
      label: "GST Certificate",
      docNumber: decorator.gst || "Not provided",
      fileName: decorator.gstCertFile,
      dataUrl: decorator.gstCertData,
    },
    {
      key: "pan",
      label: "PAN Card",
      docNumber: decorator.pan || "Not provided",
      fileName: decorator.panCardFile,
      dataUrl: decorator.panCardData,
    },
    {
      key: "aadhaar",
      label: "Aadhaar Card",
      docNumber: decorator.aadhaar || "Not provided",
      fileName: decorator.aadhaarCardFile,
      dataUrl: decorator.aadhaarCardData,
    },
  ];

  const isDocFocused =
    initialFocus === "gst" ||
    initialFocus === "pan" ||
    initialFocus === "aadhaar";
  const isPortfolioFocused = initialFocus === "portfolio";
  const visibleDocuments = isDocFocused
    ? documents.filter((d) => d.key === initialFocus)
    : documents;
  const focusedTitle =
    initialFocus === "gst"
      ? "GST Certificate"
      : initialFocus === "pan"
      ? "PAN Card"
      : initialFocus === "aadhaar"
      ? "Aadhaar Card"
      : initialFocus === "portfolio"
      ? "Portfolio Images"
      : "KYC Verification";

  const categoryEntries = Object.entries(decorator.categoryPhotos || {}).filter(
    ([, urls]) => Array.isArray(urls) && urls.length > 0
  );

  // Simple minimal viewer when clicking View Documents / View Image for a single item
  if (isDocFocused || isPortfolioFocused) {
    const singleDoc = isDocFocused ? visibleDocuments[0] : null;
    const isImg = isImageData(singleDoc?.dataUrl);
    const isPdf = isPdfData(singleDoc?.dataUrl);

    return (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
        onClick={onClose}
      >
        <div
          className="relative flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-border bg-white shadow-2xl"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex-1 overflow-y-auto p-4">
            {isDocFocused && singleDoc ? (
              <div className="flex min-h-[320px] items-center justify-center rounded-xl border border-border bg-[#FFF9F5] overflow-hidden">
                {isImg && singleDoc.dataUrl ? (
                  <img
                    src={singleDoc.dataUrl}
                    alt={singleDoc.label}
                    className="max-h-[70vh] w-auto object-contain"
                  />
                ) : isPdf && singleDoc.dataUrl ? (
                  <iframe
                    src={singleDoc.dataUrl}
                    title={singleDoc.label}
                    className="h-[70vh] w-full border-0"
                  />
                ) : (
                  <div className="flex flex-col items-center gap-2 p-8 text-center text-muted-foreground">
                    <FileText className="h-10 w-10 opacity-40" />
                    <p className="text-xs">No document uploaded</p>
                  </div>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {decorator.previousPhotos.length > 0 ? (
                  decorator.previousPhotos.map((src, idx) => (
                    <div
                      key={`${src}-${idx}`}
                      className="overflow-hidden rounded-xl border border-border bg-[#FFF9F5]"
                    >
                      <img
                        src={src}
                        alt={`Portfolio ${idx + 1}`}
                        className="h-44 w-full object-cover"
                      />
                    </div>
                  ))
                ) : (
                  <div className="col-span-full flex flex-col items-center gap-2 p-8 text-center text-muted-foreground">
                    <FileText className="h-10 w-10 opacity-40" />
                    <p className="text-xs">No portfolio images</p>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="flex justify-end border-t border-border bg-white px-4 py-3">
            <button
              type="button"
              onClick={onClose}
              className="rounded-full border border-border bg-white px-5 py-1.5 text-xs font-semibold text-[#24384A] hover:bg-gray-100 cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-3 sm:p-6 backdrop-blur-xs">
      <div className="relative flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-3xl border border-border bg-white shadow-2xl">
        {/* Modal Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-[#FFF9F5] px-6 py-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#24384A] text-white">
              <ShieldCheck className="h-5 w-5 text-[#D99A28]" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="truncate font-serif text-xl font-semibold text-[#24384A]">
                  {decorator.studioName}
                </h2>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                    decorator.status === "Approved"
                      ? "bg-emerald-100 text-emerald-700 border border-emerald-200"
                      : decorator.status === "Rejected"
                      ? "bg-red-100 text-red-700 border border-red-200"
                      : "bg-[#24384A] text-white"
                  }`}
                >
                  {decorator.status}
                </span>
              </div>
              <p className="text-xs text-muted-foreground">
                {focusedTitle} • {decorator.ownerName} •{" "}
                {decorator.createdAt || "Recently"}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-border bg-white text-[#24384A] hover:bg-[#FCE8E5] cursor-pointer"
            aria-label="Close KYC modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* 1. Studio & Bank Summary (only when viewing full profile, not single doc/portfolio) */}
          {!initialFocus && (
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="rounded-2xl border border-border bg-[#FFF9F5] p-4 space-y-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#D99A28] flex items-center gap-1.5">
                <Building2 className="h-3.5 w-3.5" /> Studio, Account & Contact Details
              </p>
              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div className="flex items-center gap-1.5 text-[#24384A]">
                  <User className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                  <span className="truncate">
                    <span className="text-muted-foreground">Name:</span>{" "}
                    <span className="font-semibold">{decorator.ownerName}</span>
                  </span>
                </div>
                <div className="flex items-center gap-1.5 text-[#24384A]">
                  <Building2 className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                  <span className="truncate">
                    <span className="text-muted-foreground">Store:</span>{" "}
                    <span className="font-semibold">{decorator.studioName}</span>
                  </span>
                </div>
                <div className="flex items-center gap-1.5 text-[#24384A]">
                  <Mail className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                  <span className="truncate font-medium">{decorator.email}</span>
                </div>
                <div className="flex items-center justify-between gap-1.5 text-[#24384A]">
                  <span className="flex items-center gap-1.5 truncate">
                    <KeyRound className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                    <span className="font-mono font-medium">
                      {showPassword ? decorator.password || "—" : "••••••••"}
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowPassword((p) => !p)}
                    className="text-muted-foreground hover:text-[#24384A] cursor-pointer"
                    title={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                  </button>
                </div>
                <div className="flex items-center gap-1.5 text-[#24384A]">
                  <Phone className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                  <span className="font-medium">{decorator.phone}</span>
                </div>
                <div className="flex items-center gap-1.5 text-[#24384A]">
                  <MapPin className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                  <span className="font-medium">{decorator.city}</span>
                </div>
                {decorator.businessDetails && (
                  <p className="col-span-2 mt-1 rounded-xl border border-border bg-white p-2.5 text-xs text-muted-foreground leading-relaxed">
                    {decorator.businessDetails}
                  </p>
                )}
              </div>
            </div>

            <div className="rounded-2xl border border-border bg-[#FFF9F5] p-4 space-y-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#D99A28] flex items-center gap-1.5">
                <Landmark className="h-3.5 w-3.5" /> Bank & Settlement Account
              </p>
              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div>
                  <span className="text-muted-foreground block">Bank Name</span>
                  <span className="font-semibold text-[#24384A]">
                    {decorator.bankName || "—"}
                  </span>
                </div>
                <div>
                  <span className="text-muted-foreground block">IFSC Code</span>
                  <span className="font-semibold text-[#24384A]">
                    {decorator.ifsc || "—"}
                  </span>
                </div>
                <div>
                  <span className="text-muted-foreground block">
                    Account Holder
                  </span>
                  <span className="font-semibold text-[#24384A]">
                    {decorator.bankAccountName || "—"}
                  </span>
                </div>
                <div>
                  <span className="text-muted-foreground block">
                    Account Number
                  </span>
                  <span className="font-semibold text-[#24384A]">
                    {decorator.bankAccountNumber || "—"}
                  </span>
                </div>
              </div>
            </div>
          </div>
          )}

          {/* 2. KYC Documents */}
          {!isPortfolioFocused && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[#24384A] flex items-center gap-2">
                <FileCheck2 className="h-4 w-4 text-[#D99A28]" />
                {isDocFocused ? focusedTitle : "Uploaded KYC Documents"}
              </h3>
              <span className="text-xs text-muted-foreground">
                Click any image to inspect full-size or download PDF
              </span>
            </div>

            <div className={`grid gap-4 ${isDocFocused ? "grid-cols-1 max-w-xl mx-auto" : "md:grid-cols-3"}`}>
              {visibleDocuments.map((doc) => {
                const hasPreview = Boolean(doc.dataUrl);
                const isImg = isImageData(doc.dataUrl);
                const isPdf = isPdfData(doc.dataUrl);
                const ext = isPdf ? "pdf" : "jpg";
                const downloadName =
                  doc.fileName ||
                  `${decorator.studioName.replace(/\s+/g, "_")}_${doc.key}.${ext}`;

                return (
                  <div
                    key={doc.key}
                    className={`flex flex-col justify-between rounded-2xl border p-3.5 space-y-3 ${
                      initialFocus === doc.key
                        ? "border-[#D99A28] bg-[#FFF9F5] ring-2 ring-[#D99A28]/30"
                        : "border-border bg-[#FFF9F5]"
                    }`}
                  >
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[#24384A]">
                          {doc.label}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                            hasPreview
                              ? "bg-[#FCE8E5] text-[#D99A28]"
                              : doc.fileName
                              ? "bg-[#24384A]/10 text-[#24384A]"
                              : "bg-gray-100 text-gray-500"
                          }`}
                        >
                          {hasPreview
                            ? "Uploaded"
                            : doc.fileName
                            ? "Filename Only"
                            : "Not Uploaded"}
                        </span>
                      </div>
                      <p className="text-xs font-mono text-[#24384A]">
                        {doc.docNumber}
                      </p>
                      {doc.fileName && (
                        <p className="truncate text-[11px] text-muted-foreground">
                          File: {doc.fileName}
                        </p>
                      )}
                    </div>

                    {/* Document Preview Box */}
                    <div className="relative h-44 w-full overflow-hidden rounded-xl border border-border bg-white flex items-center justify-center">
                      {isImg && doc.dataUrl ? (
                        <button
                          type="button"
                          onClick={() =>
                            setLightboxSrc({
                              src: doc.dataUrl!,
                              title: `${decorator.studioName} — ${doc.label} (${doc.docNumber})`,
                            })
                          }
                          className="group relative h-full w-full cursor-pointer"
                        >
                          <img
                            src={doc.dataUrl}
                            alt={doc.label}
                            className="h-full w-full object-contain p-1 transition group-hover:scale-[1.02]"
                          />
                          <span className="absolute bottom-2 right-2 inline-flex items-center gap-1 rounded-full bg-[#24384A]/85 px-2.5 py-1 text-[10px] font-semibold text-white opacity-90 group-hover:opacity-100">
                            <ZoomIn className="h-3 w-3" /> Zoom
                          </span>
                        </button>
                      ) : isPdf && doc.dataUrl ? (
                        <iframe
                          src={doc.dataUrl}
                          title={doc.label}
                          className="h-full w-full border-0"
                        />
                      ) : doc.dataUrl ? (
                        <div className="flex flex-col items-center gap-2 p-4 text-center">
                          <FileText className="h-8 w-8 text-[#D99A28]" />
                          <p className="text-xs font-medium text-[#24384A]">
                            Document Attached
                          </p>
                        </div>
                      ) : (
                        <div className="flex flex-col items-center gap-1.5 p-4 text-center text-muted-foreground">
                          <FileText className="h-7 w-7 opacity-40" />
                          <p className="text-[11px]">
                            {doc.fileName
                              ? "File name recorded; no binary preview"
                              : "No file uploaded"}
                          </p>
                        </div>
                      )}
                    </div>

                    {/* Document Actions */}
                    {(doc.dataUrl || doc.fileName) && (
                      <div className="flex items-center gap-1.5">
                        {doc.dataUrl && (
                          isImg ? (
                            <button
                              type="button"
                              onClick={() =>
                                setLightboxSrc({
                                  src: doc.dataUrl!,
                                  title: `${decorator.studioName} — ${doc.label}`,
                                })
                              }
                              className="inline-flex flex-1 items-center justify-center gap-1 rounded-full border border-border bg-white py-1.5 text-[11px] font-semibold text-[#24384A] hover:bg-[#FCE8E5] cursor-pointer"
                            >
                              <ExternalLink className="h-3 w-3" /> Full View
                            </button>
                          ) : (
                            <a
                              href={doc.dataUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex flex-1 items-center justify-center gap-1 rounded-full border border-border bg-white py-1.5 text-[11px] font-semibold text-[#24384A] hover:bg-[#FCE8E5]"
                            >
                              <ExternalLink className="h-3 w-3" /> Open
                            </a>
                          )
                        )}
                        {doc.dataUrl && (
                          <a
                            href={doc.dataUrl}
                            download={downloadName}
                            className="inline-flex flex-1 items-center justify-center gap-1 rounded-full bg-[#24384A] py-1.5 text-[11px] font-semibold text-white hover:bg-[#1B2B3A]"
                          >
                            <Download className="h-3 w-3" /> Download
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() => onDeleteDocument(decorator.id, doc.key)}
                          title={`Delete ${doc.label}`}
                          className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-red-200 bg-red-50 text-red-600 hover:bg-red-100 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
          )}

          {/* 3. Portfolio & Category Photos */}
          {(!initialFocus || isPortfolioFocused) && (
          <div
            className={`space-y-3 rounded-2xl ${
              initialFocus === "portfolio" ? "ring-2 ring-[#D99A28]/30 p-3 bg-[#FFF9F5]/60" : ""
            }`}
          >
            <h3 className="text-sm font-semibold text-[#24384A]">
              Portfolio & Past Event Photos ({decorator.previousPhotos.length})
            </h3>

            {categoryEntries.length > 0 ? (
              <div className="space-y-3">
                {categoryEntries.map(([category, urls]) => (
                  <div
                    key={category}
                    className="rounded-2xl border border-border bg-[#FFF9F5] p-3.5 space-y-2"
                  >
                    <p className="text-xs font-semibold text-[#24384A]">
                      {category} ({urls.length})
                    </p>
                    <div className="flex flex-wrap gap-2.5">
                      {urls.map((src, idx) => (
                        <div
                          key={`${category}-${idx}`}
                          className="group relative h-24 w-32 overflow-hidden rounded-xl border border-border bg-white"
                        >
                          <button
                            type="button"
                            onClick={() =>
                              setLightboxSrc({
                                src,
                                title: `${decorator.studioName} — ${category} #${idx + 1}`,
                              })
                            }
                            className="h-full w-full cursor-pointer"
                          >
                            <img
                              src={src}
                              alt={`${category} ${idx + 1}`}
                              className="h-full w-full object-cover transition group-hover:scale-105"
                            />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeletePhoto(decorator.id, src)}
                            title="Delete photo"
                            className="absolute top-1.5 right-1.5 inline-flex h-6 w-6 items-center justify-center rounded-full bg-red-600/90 text-white opacity-0 group-hover:opacity-100 transition cursor-pointer"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            ) : decorator.previousPhotos.length > 0 ? (
              <div className="flex flex-wrap gap-2.5 rounded-2xl border border-border bg-[#FFF9F5] p-3.5">
                {decorator.previousPhotos.map((src, idx) => (
                  <div
                    key={`${src}-${idx}`}
                    className="group relative h-24 w-32 overflow-hidden rounded-xl border border-border bg-white"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setLightboxSrc({
                          src,
                          title: `${decorator.studioName} — Portfolio #${idx + 1}`,
                        })
                      }
                      className="h-full w-full cursor-pointer"
                    >
                      <img
                        src={src}
                        alt={`Portfolio ${idx + 1}`}
                        className="h-full w-full object-cover transition group-hover:scale-105"
                      />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeletePhoto(decorator.id, src)}
                      title="Delete photo"
                      className="absolute top-1.5 right-1.5 inline-flex h-6 w-6 items-center justify-center rounded-full bg-red-600/90 text-white opacity-0 group-hover:opacity-100 transition cursor-pointer"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <p className="rounded-2xl border border-border bg-[#FFF9F5] p-4 text-xs text-muted-foreground">
                No portfolio photos uploaded.
              </p>
            )}
          </div>
          )}

          {/* 4. Admin Verification Remarks */}
          {!initialFocus && (
          <div className="rounded-2xl border border-border bg-[#FFF9F5] p-4 space-y-2">
            <label className="text-xs font-semibold text-[#24384A] block">
              Admin Verification Remarks / Rejection Reason (stored in MongoDB)
            </label>
            <textarea
              rows={2}
              value={reviewNote}
              onChange={(e) => setReviewNote(e.target.value)}
              placeholder="e.g., GST & PAN verified against studio details. Approved for live marketplace."
              className="w-full rounded-xl border border-border bg-white p-3 text-xs outline-none focus:border-[#D99A28]"
            />
            {decorator.reviewedAt && (
              <p className="text-[11px] text-muted-foreground">
                Last reviewed: {new Date(decorator.reviewedAt).toLocaleString()}
              </p>
            )}
          </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-border bg-[#FFF9F5] px-6 py-4">
          <div>
            {confirmDelete ? (
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-red-700">
                  Delete this decorator & all KYC data?
                </span>
                <button
                  type="button"
                  onClick={async () => {
                    await onDeleteDecorator(decorator.id);
                    onClose();
                  }}
                  className="rounded-full bg-red-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-red-700 cursor-pointer"
                >
                  Confirm Delete
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="rounded-full border border-border bg-white px-3 py-1.5 text-xs font-semibold text-[#24384A] cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="inline-flex items-center gap-1.5 rounded-full border border-red-200 bg-red-50 px-4 py-2 text-xs font-semibold text-red-700 hover:bg-red-100 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" /> Delete Decorator
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="rounded-full border border-border bg-white px-5 py-2 text-xs font-semibold text-[#24384A] hover:bg-gray-50 cursor-pointer"
            >
              Close
            </button>
            <button
              type="button"
              onClick={() => {
                onDecision(decorator.id, "Rejected", reviewNote);
                onClose();
              }}
              disabled={decorator.status === "Rejected"}
              className={`inline-flex items-center gap-1.5 rounded-full px-5 py-2 text-xs font-semibold transition cursor-pointer ${
                decorator.status === "Rejected"
                  ? "bg-red-600 text-white opacity-90"
                  : "border border-red-200 bg-red-50 text-red-700 hover:bg-red-600 hover:text-white"
              }`}
            >
              <X className="h-3.5 w-3.5" />
              {decorator.status === "Rejected" ? "Rejected" : "Reject"}
            </button>
            <button
              type="button"
              onClick={() => {
                onDecision(decorator.id, "Approved", reviewNote);
                onClose();
              }}
              disabled={decorator.status === "Approved"}
              className={`inline-flex items-center gap-1.5 rounded-full px-6 py-2 text-xs font-semibold text-white transition cursor-pointer ${
                decorator.status === "Approved"
                  ? "bg-emerald-600 opacity-95"
                  : "bg-emerald-600 hover:bg-emerald-700"
              }`}
            >
              <Check className="h-3.5 w-3.5" />
              {decorator.status === "Approved" ? "Approved" : "Approve"}
            </button>
          </div>
        </div>
      </div>

      {/* Full-Screen Image Lightbox */}
      {lightboxSrc && (
        <div
          className="fixed inset-0 z-60 flex flex-col items-center justify-center bg-black/85 p-4"
          onClick={() => setLightboxSrc(null)}
        >
          <div
            className="relative max-h-[88vh] max-w-4xl w-full flex flex-col items-center gap-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex w-full items-center justify-between text-white">
              <p className="text-sm font-medium truncate">{lightboxSrc.title}</p>
              <button
                type="button"
                onClick={() => setLightboxSrc(null)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <img
              src={lightboxSrc.src}
              alt={lightboxSrc.title}
              className="max-h-[78vh] w-auto rounded-2xl object-contain bg-white/5 shadow-2xl"
            />
          </div>
        </div>
      )}
    </div>
  );
}
