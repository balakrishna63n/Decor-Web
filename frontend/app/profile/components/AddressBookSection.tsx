"use client";

import { useState } from "react";
import {
  CheckCircle2,
  Edit3,
  Home,
  Loader2,
  MapPin,
  Plus,
  Star,
  Trash2,
} from "lucide-react";
import { CustomerAddress } from "../types";

interface AddressBookSectionProps {
  addresses: CustomerAddress[];
  onSaveAddresses: (nextAddresses: CustomerAddress[]) => Promise<{ ok: boolean; error?: string }>;
}

interface AddressFormState {
  label: string;
  houseNumber: string;
  streetName: string;
  city: string;
  state: string;
  pincode: string;
  country: string;
  isDefault: boolean;
}

const EMPTY_FORM: AddressFormState = {
  label: "Home",
  houseNumber: "",
  streetName: "",
  city: "",
  state: "",
  pincode: "",
  country: "India",
  isDefault: false,
};

export default function AddressBookSection({
  addresses,
  onSaveAddresses,
}: AddressBookSectionProps) {
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<AddressFormState>(EMPTY_FORM);
  const [errors, setErrors] = useState<Partial<Record<keyof AddressFormState, string>>>({});
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const openAddForm = () => {
    setEditingId(null);
    setForm({ ...EMPTY_FORM, isDefault: addresses.length === 0 });
    setErrors({});
    setFeedback(null);
    setShowForm(true);
  };

  const openEditForm = (addr: CustomerAddress) => {
    setEditingId(addr.id);
    setForm({
      label: addr.label || "Home",
      houseNumber: addr.houseNumber,
      streetName: addr.streetName,
      city: addr.city,
      state: addr.state,
      pincode: addr.pincode,
      country: addr.country || "India",
      isDefault: Boolean(addr.isDefault),
    });
    setErrors({});
    setFeedback(null);
    setShowForm(true);
  };

  const validate = (): boolean => {
    const next: Partial<Record<keyof AddressFormState, string>> = {};
    if (!form.houseNumber.trim()) next.houseNumber = "House / Flat number is required.";
    if (!form.streetName.trim()) next.streetName = "Street name is required.";
    if (!form.city.trim()) next.city = "City is required.";
    if (!form.state.trim()) next.state = "State is required.";
    if (!/^\d{6}$/.test(form.pincode.trim())) {
      next.pincode = "Enter a valid 6-digit pincode.";
    }
    if (!form.country.trim()) next.country = "Country is required.";
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (!validate()) return;

    const id = editingId || `addr-${Date.now()}`;
    const shouldBeDefault = form.isDefault || addresses.length === 0;

    let nextAddresses: CustomerAddress[];
    if (editingId) {
      nextAddresses = addresses.map((a) =>
        a.id === editingId
          ? {
              id,
              label: form.label.trim() || "Home",
              houseNumber: form.houseNumber.trim(),
              streetName: form.streetName.trim(),
              city: form.city.trim(),
              state: form.state.trim(),
              pincode: form.pincode.trim(),
              country: form.country.trim(),
              isDefault: shouldBeDefault,
            }
          : shouldBeDefault
          ? { ...a, isDefault: false }
          : a
      );
    } else {
      const base = shouldBeDefault
        ? addresses.map((a) => ({ ...a, isDefault: false }))
        : [...addresses];
      nextAddresses = [
        ...base,
        {
          id,
          label: form.label.trim() || "Home",
          houseNumber: form.houseNumber.trim(),
          streetName: form.streetName.trim(),
          city: form.city.trim(),
          state: form.state.trim(),
          pincode: form.pincode.trim(),
          country: form.country.trim(),
          isDefault: shouldBeDefault,
        },
      ];
    }

    setSaving(true);
    const res = await onSaveAddresses(nextAddresses);
    setSaving(false);

    if (res.ok) {
      setShowForm(false);
      setEditingId(null);
      setFeedback({
        type: "success",
        text: editingId ? "Address updated successfully." : "New address added successfully.",
      });
    } else {
      setFeedback({ type: "error", text: res.error || "Failed to save address." });
    }
  };

  const handleDelete = async (id: string) => {
    setFeedback(null);
    let next = addresses.filter((a) => a.id !== id);
    if (next.length > 0 && !next.some((a) => a.isDefault)) {
      next = next.map((a, idx) => (idx === 0 ? { ...a, isDefault: true } : a));
    }
    setSaving(true);
    const res = await onSaveAddresses(next);
    setSaving(false);
    if (res.ok) {
      setFeedback({ type: "success", text: "Address removed." });
    } else {
      setFeedback({ type: "error", text: res.error || "Could not delete address." });
    }
  };

  const handleSetDefault = async (id: string) => {
    setFeedback(null);
    const next = addresses.map((a) => ({ ...a, isDefault: a.id === id }));
    setSaving(true);
    const res = await onSaveAddresses(next);
    setSaving(false);
    if (res.ok) {
      setFeedback({ type: "success", text: "Default address updated." });
    } else {
      setFeedback({ type: "error", text: res.error || "Could not update default address." });
    }
  };

  return (
    <div className="rounded-3xl border border-border bg-surface p-5 sm:p-7 shadow-xs space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
        <div>
          <h2 className="font-serif text-xl sm:text-2xl font-semibold text-[#24384A]">
            Address Details
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            Save your home or event venue addresses and choose a default address.
          </p>
        </div>

        {!showForm && (
          <button
            type="button"
            onClick={openAddForm}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#24384A] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#1B2B3A] cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5 text-[#D99A28]" />
            Add Address
          </button>
        )}
      </div>

      {feedback && (
        <div
          className={`flex items-center gap-2 rounded-xl border px-4 py-3 text-xs font-medium ${
            feedback.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-rose-200 bg-rose-50 text-rose-800"
          }`}
        >
          {feedback.type === "success" && <CheckCircle2 className="h-4 w-4 shrink-0" />}
          {feedback.text}
        </div>
      )}

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="rounded-2xl border border-border bg-[#FFF9F5] p-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h3 className="font-serif text-lg font-semibold text-[#24384A]">
              {editingId ? "Edit Address" : "Add New Address"}
            </h3>
            <span className="text-[11px] text-muted-foreground">All fields marked * are required</span>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[#24384A]">Address Label</label>
              <select
                value={form.label}
                onChange={(e) => setForm((f) => ({ ...f, label: e.target.value }))}
                className="w-full rounded-xl border border-border bg-white px-3.5 py-2.5 text-sm text-[#24384A] outline-none focus:border-[#D99A28]"
              >
                <option value="Home">Home</option>
                <option value="Work">Work</option>
                <option value="Venue">Event Venue</option>
                <option value="Other">Other</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[#24384A]">
                House / Flat Number <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                value={form.houseNumber}
                onChange={(e) => {
                  setForm((f) => ({ ...f, houseNumber: e.target.value }));
                  if (errors.houseNumber) setErrors((p) => ({ ...p, houseNumber: undefined }));
                }}
                placeholder="e.g., Flat 4B, Lotus Residency"
                className="w-full rounded-xl border border-border bg-white px-3.5 py-2.5 text-sm text-[#24384A] outline-none focus:border-[#D99A28]"
              />
              {errors.houseNumber && (
                <p className="text-[11px] text-rose-600">{errors.houseNumber}</p>
              )}
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <label className="text-xs font-semibold text-[#24384A]">
                Street Name <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                value={form.streetName}
                onChange={(e) => {
                  setForm((f) => ({ ...f, streetName: e.target.value }));
                  if (errors.streetName) setErrors((p) => ({ ...p, streetName: undefined }));
                }}
                placeholder="e.g., 12th Main Road, Anna Nagar"
                className="w-full rounded-xl border border-border bg-white px-3.5 py-2.5 text-sm text-[#24384A] outline-none focus:border-[#D99A28]"
              />
              {errors.streetName && (
                <p className="text-[11px] text-rose-600">{errors.streetName}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[#24384A]">
                City <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                value={form.city}
                onChange={(e) => {
                  setForm((f) => ({ ...f, city: e.target.value }));
                  if (errors.city) setErrors((p) => ({ ...p, city: undefined }));
                }}
                placeholder="Chennai"
                className="w-full rounded-xl border border-border bg-white px-3.5 py-2.5 text-sm text-[#24384A] outline-none focus:border-[#D99A28]"
              />
              {errors.city && <p className="text-[11px] text-rose-600">{errors.city}</p>}
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[#24384A]">
                State <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                value={form.state}
                onChange={(e) => {
                  setForm((f) => ({ ...f, state: e.target.value }));
                  if (errors.state) setErrors((p) => ({ ...p, state: undefined }));
                }}
                placeholder="Tamil Nadu"
                className="w-full rounded-xl border border-border bg-white px-3.5 py-2.5 text-sm text-[#24384A] outline-none focus:border-[#D99A28]"
              />
              {errors.state && <p className="text-[11px] text-rose-600">{errors.state}</p>}
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[#24384A]">
                Pincode <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                maxLength={6}
                value={form.pincode}
                onChange={(e) => {
                  setForm((f) => ({ ...f, pincode: e.target.value.replace(/\D/g, "") }));
                  if (errors.pincode) setErrors((p) => ({ ...p, pincode: undefined }));
                }}
                placeholder="600040"
                className="w-full rounded-xl border border-border bg-white px-3.5 py-2.5 text-sm text-[#24384A] outline-none focus:border-[#D99A28]"
              />
              {errors.pincode && <p className="text-[11px] text-rose-600">{errors.pincode}</p>}
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[#24384A]">
                Country <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                value={form.country}
                onChange={(e) => {
                  setForm((f) => ({ ...f, country: e.target.value }));
                  if (errors.country) setErrors((p) => ({ ...p, country: undefined }));
                }}
                placeholder="India"
                className="w-full rounded-xl border border-border bg-white px-3.5 py-2.5 text-sm text-[#24384A] outline-none focus:border-[#D99A28]"
              />
              {errors.country && <p className="text-[11px] text-rose-600">{errors.country}</p>}
            </div>
          </div>

          <label className="inline-flex items-center gap-2 text-xs font-medium text-[#24384A] cursor-pointer">
            <input
              type="checkbox"
              checked={form.isDefault}
              onChange={(e) => setForm((f) => ({ ...f, isDefault: e.target.checked }))}
              className="h-4 w-4 rounded border-border accent-[#D99A28]"
            />
            Set as default address
          </label>

          <div className="flex flex-wrap items-center justify-end gap-3 border-t border-border pt-4">
            <button
              type="button"
              disabled={saving}
              onClick={() => {
                setShowForm(false);
                setEditingId(null);
                setErrors({});
              }}
              className="rounded-full border border-border bg-white px-5 py-2 text-xs font-semibold text-[#24384A] hover:bg-[#FCE8E5]/40 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-full bg-[#D99A28] px-6 py-2 text-xs font-semibold text-white shadow-xs hover:brightness-105 disabled:opacity-60 cursor-pointer"
            >
              {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {saving ? "Saving..." : editingId ? "Update Address" : "Save Address"}
            </button>
          </div>
        </form>
      )}

      {addresses.length === 0 && !showForm ? (
        <div className="rounded-2xl border border-dashed border-border bg-[#FFF9F5]/60 p-10 text-center space-y-3">
          <MapPin className="mx-auto h-8 w-8 text-[#D99A28]/70" />
          <p className="font-serif text-lg font-semibold text-[#24384A]">No saved addresses yet</p>
          <p className="text-xs text-muted-foreground max-w-sm mx-auto">
            Add your home or event venue address for faster checkout and custom decor requests.
          </p>
          <button
            type="button"
            onClick={openAddForm}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#D99A28] px-5 py-2 text-xs font-semibold text-white hover:brightness-105 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Your First Address
          </button>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {addresses.map((addr) => (
            <div
              key={addr.id}
              className={`flex flex-col justify-between rounded-2xl border p-4 sm:p-5 transition-all ${
                addr.isDefault
                  ? "border-[#D99A28] bg-[#FFF9F5] shadow-xs"
                  : "border-border bg-white hover:border-[#24384A]/30"
              }`}
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#24384A]">
                    <Home className="h-3.5 w-3.5 text-[#D99A28]" />
                    {addr.label || "Address"}
                  </span>
                  {addr.isDefault && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#FDF5E8] border border-[#E8BC60]/60 px-2.5 py-0.5 text-[10px] font-semibold text-[#B87E1A]">
                      <Star className="h-2.5 w-2.5 fill-[#D99A28] text-[#D99A28]" />
                      Default
                    </span>
                  )}
                </div>

                <p className="text-sm font-medium text-[#24384A] leading-relaxed">
                  {addr.houseNumber}, {addr.streetName}
                </p>
                <p className="text-xs text-muted-foreground">
                  {addr.city}, {addr.state} - {addr.pincode}
                </p>
                <p className="text-xs text-muted-foreground">{addr.country}</p>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
                {!addr.isDefault ? (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => handleSetDefault(addr.id)}
                    className="text-[11px] font-semibold text-[#D99A28] hover:underline disabled:opacity-50 cursor-pointer"
                  >
                    Set as Default
                  </button>
                ) : (
                  <span className="text-[11px] text-muted-foreground">Primary address</span>
                )}

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => openEditForm(addr)}
                    className="inline-flex items-center gap-1 rounded-full border border-border bg-white px-3 py-1 text-[11px] font-semibold text-[#24384A] hover:border-[#24384A] cursor-pointer"
                  >
                    <Edit3 className="h-3 w-3" />
                    Edit
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => handleDelete(addr.id)}
                    className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-3 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-100 cursor-pointer"
                  >
                    <Trash2 className="h-3 w-3" />
                    Delete
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
