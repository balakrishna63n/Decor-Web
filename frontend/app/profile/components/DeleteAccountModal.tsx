"use client";

import { useState } from "react";
import { AlertTriangle, Loader2, X } from "lucide-react";

interface DeleteAccountModalProps {
  open: boolean;
  customerEmail: string;
  onClose: () => void;
  onConfirmDelete: () => Promise<void>;
}

export default function DeleteAccountModal({
  open,
  customerEmail,
  onClose,
  onConfirmDelete,
}: DeleteAccountModalProps) {
  const [confirmText, setConfirmText] = useState("");
  const [deleting, setDeleting] = useState(false);

  if (!open) return null;

  const isConfirmed = confirmText.trim().toUpperCase() === "DELETE";

  const handleDelete = async () => {
    if (!isConfirmed) return;
    setDeleting(true);
    try {
      await onConfirmDelete();
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#24384A]/50 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-account-title"
    >
      <div className="w-full max-w-md rounded-3xl border border-border bg-surface p-6 shadow-xl space-y-5 animate-fade-up">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-rose-100 text-rose-600 shrink-0">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <div>
              <h3
                id="delete-account-title"
                className="font-serif text-xl font-semibold text-[#24384A]"
              >
                Delete Account
              </h3>
              <p className="text-xs text-muted-foreground">{customerEmail}</p>
            </div>
          </div>
          <button
            type="button"
            disabled={deleting}
            onClick={onClose}
            className="rounded-full p-1.5 text-muted-foreground hover:bg-[#FFF9F5] hover:text-[#24384A] cursor-pointer"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="rounded-2xl border border-rose-200 bg-rose-50/70 p-4 text-xs text-rose-900 leading-relaxed space-y-1.5">
          <p className="font-semibold">This action is permanent and cannot be undone.</p>
          <p>
            Deleting your account will remove your profile, saved addresses, and preferences from DecorConnect.
          </p>
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-[#24384A]">
            Type <span className="font-mono text-rose-600">DELETE</span> to confirm
          </label>
          <input
            type="text"
            value={confirmText}
            onChange={(e) => setConfirmText(e.target.value)}
            placeholder="DELETE"
            className="w-full rounded-xl border border-border bg-[#FFF9F5] px-3.5 py-2.5 text-sm text-[#24384A] outline-none focus:border-rose-400"
          />
        </div>

        <div className="flex items-center justify-end gap-3 pt-1">
          <button
            type="button"
            disabled={deleting}
            onClick={onClose}
            className="rounded-full border border-border bg-white px-5 py-2 text-xs font-semibold text-[#24384A] hover:bg-[#FFF9F5] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!isConfirmed || deleting}
            onClick={handleDelete}
            className="inline-flex items-center gap-2 rounded-full bg-rose-600 px-5 py-2 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-50 cursor-pointer"
          >
            {deleting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            {deleting ? "Deleting..." : "Delete Account"}
          </button>
        </div>
      </div>
    </div>
  );
}
