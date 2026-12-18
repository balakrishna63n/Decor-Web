"use client";

import { useState } from "react";
import {
  Activity,
  CheckCircle2,
  FileWarning,
  Gavel,
  Loader2,
  Percent,
  ShieldAlert,
  Unlock,
} from "lucide-react";
import { formatINR } from "../../data/marketplace";

export interface SlaMetrics {
  totalBookings: number;
  completedBookings: number;
  activeSetups: number;
  pendingKyc: number;
  approvedDecorators: number;
  slaCompliancePct: number;
}

export interface CommissionConfig {
  platformCommissionPct: number;
  advancePct: number;
  balancePct: number;
  gstPct: number;
  settlementDays: number;
  updatedBy?: string;
  updatedAt?: string;
}

export interface DisputeRecord {
  id: string;
  bookingId: string;
  party: string;
  reason: string;
  amount: number;
  status: "Open" | "Settled" | "Refunded" | "Dismissed";
  resolutionNote?: string;
  createdAt?: string;
}

export interface EscrowOverrideRecord {
  id: string;
  bookingId: string;
  action: "release_60" | "hold_escrow";
  reason: string;
  overriddenBy?: string;
  createdAt?: string;
}

export interface PolicyExceptionRecord {
  id: string;
  targetId: string;
  policyType: string;
  justification: string;
  status: "Active" | "Revoked";
  approvedBy?: string;
  createdAt?: string;
}

/* -------------------------------------------------------------------------- */
/* 1. SLA MONITORING (Operations Admin + Super Admin)                         */
/* -------------------------------------------------------------------------- */
export function SlaMonitoringPanel({
  metrics,
  loading,
  onRefresh,
}: {
  metrics: SlaMetrics | null;
  loading: boolean;
  onRefresh: () => void;
}) {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-serif text-2xl font-semibold text-[#24384A]">
            SLA Monitoring
          </h2>
          <p className="text-xs text-muted-foreground">
            Live operational service-level metrics across KYC verification, setups, and bookings.
          </p>
        </div>
        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          className="rounded-full border border-border bg-white px-4 py-2 text-xs font-semibold text-[#24384A] hover:border-[#D99A28] disabled:opacity-60 cursor-pointer"
        >
          {loading ? "Refreshing..." : "Refresh SLA Metrics"}
        </button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {[
          {
            label: "SLA Compliance",
            value: `${metrics?.slaCompliancePct ?? 100}%`,
            sub: "On-time operational target",
          },
          {
            label: "Pending KYC Reviews",
            value: String(metrics?.pendingKyc ?? 0),
            sub: "Awaiting Operations Admin review",
          },
          {
            label: "Approved Studios",
            value: String(metrics?.approvedDecorators ?? 0),
            sub: "Active verified decorators",
          },
          {
            label: "Active Event Setups",
            value: String(metrics?.activeSetups ?? 0),
            sub: "Prepare / GPS Check-in / Photos",
          },
          {
            label: "Completed Bookings",
            value: String(metrics?.completedBookings ?? 0),
            sub: "Settled or Teardown complete",
          },
          {
            label: "Total Platform Bookings",
            value: String(metrics?.totalBookings ?? 0),
            sub: "Live database records",
          },
        ].map((card) => (
          <div
            key={card.label}
            className="rounded-2xl border border-border bg-surface p-5 shadow-xs space-y-1.5"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-muted-foreground">{card.label}</span>
              <Activity className="h-4 w-4 text-[#D99A28]" />
            </div>
            <p className="font-serif text-3xl font-semibold text-[#24384A]">{card.value}</p>
            <p className="text-[11px] text-muted-foreground">{card.sub}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 2. COMMISSION CONTROL (Super Admin ONLY)                                   */
/* -------------------------------------------------------------------------- */
export function CommissionControlPanel({
  config,
  headers,
  onUpdated,
}: {
  config: CommissionConfig | null;
  headers: Record<string, string>;
  onUpdated: (next: CommissionConfig) => void;
}) {
  const [commPct, setCommPct] = useState(String(config?.platformCommissionPct ?? 12));
  const [advPct, setAdvPct] = useState(String(config?.advancePct ?? 40));
  const [gstPct, setGstPct] = useState(String(config?.gstPct ?? 18));
  const [settlementDays, setSettlementDays] = useState(String(config?.settlementDays ?? 2));
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    setSaving(true);
    try {
      const res = await fetch("/api/admin-governance/commission", {
        method: "PUT",
        headers: { "Content-Type": "application/json", ...headers },
        body: JSON.stringify({
          platformCommissionPct: Number(commPct),
          advancePct: Number(advPct),
          gstPct: Number(gstPct),
          settlementDays: Number(settlementDays),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.ok) {
        setMsg({ type: "err", text: data?.error || "Failed to update commission settings." });
      } else {
        onUpdated(data.commissionConfig);
        setMsg({ type: "ok", text: "Commission & settlement rules saved to MongoDB." });
      }
    } catch {
      setMsg({ type: "err", text: "Network error while saving commission rules." });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="rounded-3xl border border-border bg-surface p-6 shadow-xs space-y-5 max-w-2xl">
      <div className="flex items-center gap-2.5 border-b border-border pb-4">
        <Percent className="h-5 w-5 text-[#D99A28]" />
        <div>
          <h2 className="font-serif text-2xl font-semibold text-[#24384A]">
            Commission Control
          </h2>
          <p className="text-xs text-muted-foreground">
            Super Admin financial governance for platform fee, advance split, and payout SLA.
          </p>
        </div>
      </div>

      {msg && (
        <div
          className={`rounded-xl border px-4 py-3 text-xs font-medium flex items-center gap-2 ${
            msg.type === "ok"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-rose-200 bg-rose-50 text-rose-800"
          }`}
        >
          {msg.type === "ok" ? <CheckCircle2 className="h-4 w-4" /> : <ShieldAlert className="h-4 w-4" />}
          {msg.text}
        </div>
      )}

      <form onSubmit={handleSave} className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-[#24384A]">Platform Commission (%)</label>
          <input
            type="number"
            min={0}
            max={50}
            value={commPct}
            onChange={(e) => setCommPct(e.target.value)}
            className="w-full rounded-xl border border-border bg-[#FFF9F5] px-3.5 py-2.5 text-sm text-[#24384A]"
          />
        </div>
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-[#24384A]">
            Advance Deposit (%) — Balance {100 - (Number(advPct) || 0)}%
          </label>
          <input
            type="number"
            min={10}
            max={90}
            value={advPct}
            onChange={(e) => setAdvPct(e.target.value)}
            className="w-full rounded-xl border border-border bg-[#FFF9F5] px-3.5 py-2.5 text-sm text-[#24384A]"
          />
        </div>
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-[#24384A]">GST Rate (%)</label>
          <input
            type="number"
            min={0}
            max={30}
            value={gstPct}
            onChange={(e) => setGstPct(e.target.value)}
            className="w-full rounded-xl border border-border bg-[#FFF9F5] px-3.5 py-2.5 text-sm text-[#24384A]"
          />
        </div>
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-[#24384A]">Payout Settlement (Days)</label>
          <input
            type="number"
            min={0}
            max={30}
            value={settlementDays}
            onChange={(e) => setSettlementDays(e.target.value)}
            className="w-full rounded-xl border border-border bg-[#FFF9F5] px-3.5 py-2.5 text-sm text-[#24384A]"
          />
        </div>
        <div className="sm:col-span-2 pt-2">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-full bg-[#24384A] px-6 py-2.5 text-xs font-semibold text-white hover:bg-[#1B2B3A] disabled:opacity-60 cursor-pointer"
          >
            {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            {saving ? "Saving..." : "Save Commission Rules"}
          </button>
        </div>
      </form>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 3. DISPUTE SETTLEMENT (Super Admin ONLY)                                   */
/* -------------------------------------------------------------------------- */
export function DisputeSettlementPanel({
  disputes,
  headers,
  onReload,
}: {
  disputes: DisputeRecord[];
  headers: Record<string, string>;
  onReload: () => void;
}) {
  const [bookingId, setBookingId] = useState("");
  const [party, setParty] = useState("Customer vs Decorator");
  const [reason, setReason] = useState("");
  const [amount, setAmount] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/admin-governance/disputes", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...headers },
        body: JSON.stringify({ bookingId, party, reason, amount: Number(amount) || 0 }),
      });
      const data = await res.json();
      if (res.ok && data?.ok) {
        setBookingId("");
        setReason("");
        setAmount("");
        setMsg("Dispute case logged in MongoDB.");
        onReload();
      } else {
        setMsg(data?.error || "Failed to log dispute.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleResolve = async (id: string, status: "Settled" | "Refunded" | "Dismissed") => {
    const res = await fetch("/api/admin-governance/disputes", {
      method: "PUT",
      headers: { "Content-Type": "application/json", ...headers },
      body: JSON.stringify({ id, status, resolutionNote: `Marked ${status} by Super Admin` }),
    });
    if (res.ok) onReload();
  };

  return (
    <div className="space-y-6">
      <div className="rounded-3xl border border-border bg-surface p-6 shadow-xs space-y-4">
        <div className="flex items-center gap-2.5 border-b border-border pb-3">
          <Gavel className="h-5 w-5 text-[#D99A28]" />
          <div>
            <h2 className="font-serif text-2xl font-semibold text-[#24384A]">
              Dispute Settlement
            </h2>
            <p className="text-xs text-muted-foreground">
              Super Admin arbitration for customer–decorator payment or setup disputes.
            </p>
          </div>
        </div>

        <form onSubmit={handleCreate} className="grid gap-3 sm:grid-cols-4">
          <input
            type="text"
            required
            value={bookingId}
            onChange={(e) => setBookingId(e.target.value)}
            placeholder="Booking ID (e.g. KL-1024)"
            className="rounded-xl border border-border bg-[#FFF9F5] px-3 py-2 text-xs text-[#24384A]"
          />
          <input
            type="text"
            value={party}
            onChange={(e) => setParty(e.target.value)}
            placeholder="Parties"
            className="rounded-xl border border-border bg-[#FFF9F5] px-3 py-2 text-xs text-[#24384A]"
          />
          <input
            type="number"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="Disputed Amount (INR)"
            className="rounded-xl border border-border bg-[#FFF9F5] px-3 py-2 text-xs text-[#24384A]"
          />
          <input
            type="text"
            required
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Dispute reason"
            className="rounded-xl border border-border bg-[#FFF9F5] px-3 py-2 text-xs text-[#24384A] sm:col-span-3"
          />
          <button
            type="submit"
            disabled={submitting}
            className="rounded-full bg-[#24384A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1B2B3A] cursor-pointer"
          >
            {submitting ? "Saving..." : "Log Dispute"}
          </button>
        </form>
        {msg && <p className="text-xs font-medium text-emerald-700">{msg}</p>}
      </div>

      <div className="space-y-3">
        {disputes.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-surface p-8 text-center text-xs text-muted-foreground">
            No disputes logged in database.
          </div>
        ) : (
          disputes.map((d) => (
            <div
              key={d.id}
              className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border bg-surface p-4"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[11px] font-bold text-[#24384A]">{d.id}</span>
                  <span className="rounded bg-[#FFF9F5] border border-border px-2 py-0.5 text-[10px]">
                    {d.bookingId}
                  </span>
                  <span className="rounded-full bg-[#FDF5E8] px-2.5 py-0.5 text-[10px] font-semibold text-[#B87E1A]">
                    {d.status}
                  </span>
                </div>
                <p className="text-xs font-semibold text-[#24384A]">
                  {d.party} — {formatINR(d.amount)}
                </p>
                <p className="text-xs text-muted-foreground">{d.reason}</p>
              </div>

              {d.status === "Open" && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleResolve(d.id, "Settled")}
                    className="rounded-full bg-emerald-600 px-3.5 py-1.5 text-[11px] font-semibold text-white cursor-pointer"
                  >
                    Settle
                  </button>
                  <button
                    type="button"
                    onClick={() => handleResolve(d.id, "Refunded")}
                    className="rounded-full bg-[#D99A28] px-3.5 py-1.5 text-[11px] font-semibold text-white cursor-pointer"
                  >
                    Refund
                  </button>
                  <button
                    type="button"
                    onClick={() => handleResolve(d.id, "Dismissed")}
                    className="rounded-full border border-border px-3.5 py-1.5 text-[11px] font-semibold text-[#24384A] cursor-pointer"
                  >
                    Dismiss
                  </button>
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 4. ESCROW OVERRIDE (Super Admin ONLY)                                      */
/* -------------------------------------------------------------------------- */
export function EscrowOverridePanel({
  overrides,
  headers,
  onReload,
}: {
  overrides: EscrowOverrideRecord[];
  headers: Record<string, string>;
  onReload: () => void;
}) {
  const [bookingId, setBookingId] = useState("");
  const [action, setAction] = useState<"release_60" | "hold_escrow">("release_60");
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    setSaving(true);
    try {
      const res = await fetch("/api/admin-governance/escrow-override", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...headers },
        body: JSON.stringify({ bookingId, action, reason }),
      });
      const data = await res.json();
      if (res.ok && data?.ok) {
        setBookingId("");
        setReason("");
        setMsg({ type: "ok", text: "Escrow override applied & logged in MongoDB." });
        onReload();
      } else {
        setMsg({ type: "err", text: data?.error || "Failed to apply escrow override." });
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="rounded-3xl border border-border bg-surface p-6 shadow-xs space-y-4">
        <div className="flex items-center gap-2.5 border-b border-border pb-3">
          <Unlock className="h-5 w-5 text-[#D99A28]" />
          <div>
            <h2 className="font-serif text-2xl font-semibold text-[#24384A]">
              Escrow Override
            </h2>
            <p className="text-xs text-muted-foreground">
              Manually release 60% post-setup escrow or place a hold on a booking.
            </p>
          </div>
        </div>

        {msg && (
          <p
            className={`text-xs font-medium ${
              msg.type === "ok" ? "text-emerald-700" : "text-rose-600"
            }`}
          >
            {msg.text}
          </p>
        )}

        <form onSubmit={handleSubmit} className="grid gap-3 sm:grid-cols-3">
          <input
            type="text"
            required
            value={bookingId}
            onChange={(e) => setBookingId(e.target.value)}
            placeholder="Booking ID (e.g. KL-1024)"
            className="rounded-xl border border-border bg-[#FFF9F5] px-3.5 py-2 text-xs text-[#24384A]"
          />
          <select
            value={action}
            onChange={(e) => setAction(e.target.value as "release_60" | "hold_escrow")}
            className="rounded-xl border border-border bg-[#FFF9F5] px-3.5 py-2 text-xs text-[#24384A]"
          >
            <option value="release_60">Release 60% Escrow</option>
            <option value="hold_escrow">Hold Escrow Funds</option>
          </select>
          <input
            type="text"
            required
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Audit reason"
            className="rounded-xl border border-border bg-[#FFF9F5] px-3.5 py-2 text-xs text-[#24384A] sm:col-span-2"
          />
          <button
            type="submit"
            disabled={saving}
            className="rounded-full bg-[#24384A] px-5 py-2 text-xs font-semibold text-white hover:bg-[#1B2B3A] cursor-pointer"
          >
            {saving ? "Applying..." : "Apply Override"}
          </button>
        </form>
      </div>

      <div className="space-y-2.5">
        {overrides.map((o) => (
          <div
            key={o.id}
            className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border bg-surface p-4 text-xs"
          >
            <div>
              <span className="font-mono font-bold text-[#24384A]">{o.bookingId}</span>{" "}
              <span className="text-[#D99A28] font-semibold">
                ({o.action === "release_60" ? "Released 60%" : "Held Escrow"})
              </span>
              <p className="text-muted-foreground mt-0.5">{o.reason}</p>
            </div>
            <span className="text-[11px] text-muted-foreground">{o.overriddenBy}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 5. POLICY EXCEPTIONS (Super Admin ONLY)                                    */
/* -------------------------------------------------------------------------- */
export function PolicyExceptionsPanel({
  exceptions,
  headers,
  onReload,
}: {
  exceptions: PolicyExceptionRecord[];
  headers: Record<string, string>;
  onReload: () => void;
}) {
  const [targetId, setTargetId] = useState("");
  const [policyType, setPolicyType] = useState("Late Cancellation Waiver");
  const [justification, setJustification] = useState("");
  const [saving, setSaving] = useState(false);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/admin-governance/policy-exceptions", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...headers },
        body: JSON.stringify({ targetId, policyType, justification }),
      });
      if (res.ok) {
        setTargetId("");
        setJustification("");
        onReload();
      }
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (id: string, status: "Active" | "Revoked") => {
    const res = await fetch("/api/admin-governance/policy-exceptions", {
      method: "PUT",
      headers: { "Content-Type": "application/json", ...headers },
      body: JSON.stringify({ id, status }),
    });
    if (res.ok) onReload();
  };

  return (
    <div className="space-y-6">
      <div className="rounded-3xl border border-border bg-surface p-6 shadow-xs space-y-4">
        <div className="flex items-center gap-2.5 border-b border-border pb-3">
          <FileWarning className="h-5 w-5 text-[#D99A28]" />
          <div>
            <h2 className="font-serif text-2xl font-semibold text-[#24384A]">
              Policy Exceptions
            </h2>
            <p className="text-xs text-muted-foreground">
              Approve special waivers for cancellations, KYC deadlines, or payout exceptions.
            </p>
          </div>
        </div>

        <form onSubmit={handleCreate} className="grid gap-3 sm:grid-cols-3">
          <input
            type="text"
            required
            value={targetId}
            onChange={(e) => setTargetId(e.target.value)}
            placeholder="Booking or Decorator ID"
            className="rounded-xl border border-border bg-[#FFF9F5] px-3.5 py-2 text-xs text-[#24384A]"
          />
          <select
            value={policyType}
            onChange={(e) => setPolicyType(e.target.value)}
            className="rounded-xl border border-border bg-[#FFF9F5] px-3.5 py-2 text-xs text-[#24384A]"
          >
            <option value="Late Cancellation Waiver">Late Cancellation Waiver</option>
            <option value="KYC Document Extension">KYC Document Extension</option>
            <option value="Custom Settlement Window">Custom Settlement Window</option>
          </select>
          <input
            type="text"
            required
            value={justification}
            onChange={(e) => setJustification(e.target.value)}
            placeholder="Justification"
            className="rounded-xl border border-border bg-[#FFF9F5] px-3.5 py-2 text-xs text-[#24384A] sm:col-span-2"
          />
          <button
            type="submit"
            disabled={saving}
            className="rounded-full bg-[#24384A] px-5 py-2 text-xs font-semibold text-white hover:bg-[#1B2B3A] cursor-pointer"
          >
            {saving ? "Saving..." : "Grant Exception"}
          </button>
        </form>
      </div>

      <div className="space-y-2.5">
        {exceptions.map((ex) => (
          <div
            key={ex.id}
            className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-surface p-4 text-xs"
          >
            <div>
              <div className="flex items-center gap-2">
                <span className="font-mono font-bold text-[#24384A]">{ex.targetId}</span>
                <span className="font-semibold text-[#D99A28]">{ex.policyType}</span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                    ex.status === "Active"
                      ? "bg-emerald-100 text-emerald-800"
                      : "bg-slate-100 text-slate-600"
                  }`}
                >
                  {ex.status}
                </span>
              </div>
              <p className="text-muted-foreground mt-0.5">{ex.justification}</p>
            </div>
            <button
              type="button"
              onClick={() => handleToggle(ex.id, ex.status === "Active" ? "Revoked" : "Active")}
              className="rounded-full border border-border px-3 py-1 text-[11px] font-semibold text-[#24384A] hover:border-[#D99A28] cursor-pointer"
            >
              {ex.status === "Active" ? "Revoke" : "Reactivate"}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
