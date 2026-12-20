import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  AlertCircle,
  CalendarDays,
  CheckCircle2,
  FileText,
  Lock,
  LogOut,
  MapPin,
  PackageCheck,
  Shield,
  Trash2,
  User,
} from "lucide-react";
import { api } from "../lib/api.js";
import { formatINR } from "../lib/format.js";
import { useEventContext } from "../context/EventContext.jsx";

export default function ProfilePage() {
  const navigate = useNavigate();
  const { session, logoutUser, updateCredentials, deleteAccount } = useEventContext();

  const [tab, setTab] = useState("profile");
  const [profile, setProfile] = useState(null);
  const [bookings, setBookings] = useState([]);
  const [rfqs, setRfqs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  // Edit state
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [city, setCity] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!session) {
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    setError("");

    Promise.all([
      api.get(`/users/${encodeURIComponent(session.id)}`),
      api.get(`/bookings`),
      session.role === "customer"
        ? api.get(`/customers/${encodeURIComponent(session.id)}/rfqs`)
        : Promise.resolve({ rfqs: [] }),
    ])
      .then(([userRes, bookingsRes, rfqsRes]) => {
        if (!active) return;
        const u = userRes.user || null;
        setProfile(u);
        setName(u?.name || session.name || "");
        setPhone(u?.phone || "");
        setCity(u?.city || "");
        setBookings(Array.isArray(bookingsRes.bookings) ? bookingsRes.bookings : []);
        setRfqs(Array.isArray(rfqsRes.rfqs) ? rfqsRes.rfqs : []);
      })
      .catch((err) => {
        if (active) setError(err.message || "Failed to load profile.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [session]);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    if (!session) return;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const updated = await updateCredentials({
        id: session.id,
        name: name.trim(),
        phone: phone.trim(),
        city: city.trim(),
      });
      if (updated) setProfile(updated);
      setNotice("Profile updated successfully.");
    } catch (err) {
      setError(err.message || "Failed to update profile.");
    } finally {
      setSaving(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (!session) return;
    if (newPassword.length < 6) {
      setError("New password must be at least 6 characters long.");
      return;
    }
    setSaving(true);
    setError("");
    setNotice("");
    try {
      await updateCredentials({
        id: session.id,
        currentPassword,
        password: newPassword,
      });
      setCurrentPassword("");
      setNewPassword("");
      setNotice("Password updated successfully.");
    } catch (err) {
      setError(err.message || "Failed to change password.");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteAccount = async () => {
    if (!session) return;
    const confirmed = window.confirm(
      "Are you sure you want to permanently delete your account? This cannot be undone."
    );
    if (!confirmed) return;
    try {
      await deleteAccount(session.id);
      navigate("/");
    } catch (err) {
      setError(err.message || "Failed to delete account.");
    }
  };

  if (!session) {
    return (
      <div className="mx-auto max-w-md px-4 py-20 text-center">
        <div className="rounded-3xl border border-border bg-surface p-8 shadow-xs space-y-4">
          <Lock className="mx-auto h-10 w-10 text-[#D99A28]" />
          <h1 className="font-serif text-2xl font-semibold text-[#24384A]">
            Sign in to View Your Profile
          </h1>
          <Link
            to="/login"
            className="inline-block w-full rounded-full bg-[#D99A28] py-2.5 text-sm font-semibold text-white"
          >
            Go to Login
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 pb-20 pt-8 sm:px-6 lg:px-8 space-y-6">
      {/* Header Card */}
      <div className="rounded-3xl border border-border bg-surface p-6 shadow-xs flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#24384A] text-white font-serif text-2xl font-bold">
            {(profile?.name || session.name || "U").charAt(0).toUpperCase()}
          </div>
          <div>
            <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-[#24384A]">
              {profile?.name || session.name}
            </h1>
            <p className="text-xs text-muted-foreground">
              {profile?.email || session.email} •{" "}
              <span className="capitalize font-semibold text-[#D99A28]">{session.role}</span>
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Link
            to="/rfq"
            className="rounded-full bg-[#24384A] px-4 py-2 text-xs font-semibold text-white"
          >
            New Custom Request
          </Link>
          <button
            type="button"
            onClick={async () => {
              await logoutUser();
              navigate("/");
            }}
            className="inline-flex items-center gap-1.5 rounded-full border border-border px-4 py-2 text-xs font-semibold text-[#24384A] cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" /> Logout
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { key: "profile", label: "Personal Info", icon: User },
          { key: "bookings", label: `My Bookings (${bookings.length})`, icon: PackageCheck },
          { key: "rfqs", label: `Custom Requests (${rfqs.length})`, icon: FileText },
          { key: "security", label: "Security", icon: Shield },
        ].map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            type="button"
            onClick={() => {
              setTab(key);
              setError("");
              setNotice("");
            }}
            className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition-all cursor-pointer ${
              tab === key
                ? "bg-[#24384A] text-white"
                : "border border-border bg-surface text-muted-foreground hover:text-[#24384A]"
            }`}
          >
            <Icon className="h-3.5 w-3.5" />
            {label}
          </button>
        ))}
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
          <AlertCircle className="h-4 w-4 shrink-0" />
          {error}
        </div>
      )}
      {notice && (
        <div className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          {notice}
        </div>
      )}

      {loading ? (
        <div className="rounded-2xl border border-border bg-surface p-10 text-center text-sm text-muted-foreground">
          Loading account data...
        </div>
      ) : tab === "profile" ? (
        <form
          onSubmit={handleSaveProfile}
          className="rounded-3xl border border-border bg-surface p-6 space-y-4 max-w-2xl"
        >
          <h2 className="font-serif text-xl font-semibold text-[#24384A]">Personal Information</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-[#24384A]">Full Name</label>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="h-10 w-full rounded-xl border border-border bg-[#FFF9F5] px-3 text-sm outline-none"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-[#24384A]">Phone Number</label>
              <input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="h-10 w-full rounded-xl border border-border bg-[#FFF9F5] px-3 text-sm outline-none"
              />
            </div>
            <div className="space-y-1 sm:col-span-2">
              <label className="text-xs font-semibold text-[#24384A]">City</label>
              <input
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="h-10 w-full rounded-xl border border-border bg-[#FFF9F5] px-3 text-sm outline-none"
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={saving}
            className="rounded-full bg-[#D99A28] px-6 py-2.5 text-xs font-semibold text-white cursor-pointer disabled:opacity-60"
          >
            {saving ? "Saving..." : "Save Changes"}
          </button>
        </form>
      ) : tab === "bookings" ? (
        <div className="space-y-4">
          {bookings.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-border bg-surface p-10 text-center text-xs text-muted-foreground">
              No bookings yet.{" "}
              <Link to="/#collections" className="text-[#D99A28] font-semibold underline">
                Browse packages
              </Link>
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {bookings.map((b) => (
                <div
                  key={b.id}
                  className="rounded-2xl border border-border bg-surface p-5 space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-[10px] font-mono text-muted-foreground">{b.id}</p>
                      <h3 className="font-serif text-lg font-semibold text-[#24384A]">
                        {b.eventTitle}
                      </h3>
                    </div>
                    <span className="rounded-full bg-[#FDF5E8] px-2.5 py-0.5 text-[11px] font-semibold text-[#B87E1A]">
                      {b.workflowStage || b.status}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                    <CalendarDays className="h-3.5 w-3.5 text-[#D99A28]" /> {b.eventDate || b.date}
                  </p>
                  <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5 text-[#D99A28]" /> {b.venue}
                  </p>
                  <div className="flex items-center justify-between pt-2 border-t border-border text-xs">
                    <span className="font-semibold text-[#24384A]">
                      {formatINR(b.totalAmount)}
                    </span>
                    <Link to="/bookings" className="text-[#D99A28] font-semibold hover:underline">
                      View Details →
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : tab === "rfqs" ? (
        <div className="space-y-4">
          {rfqs.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-border bg-surface p-10 text-center text-xs text-muted-foreground">
              No custom requests yet.{" "}
              <Link to="/rfq" className="text-[#D99A28] font-semibold underline">
                Submit a request
              </Link>
            </div>
          ) : (
            <div className="space-y-4">
              {rfqs.map((r) => (
                <div
                  key={r.id}
                  className="rounded-2xl border border-border bg-surface p-5 space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <h3 className="font-semibold text-sm text-[#24384A]">
                      {r.eventCategory} • {r.id}
                    </h3>
                    <span className="rounded-full bg-[#FDF5E8] px-2.5 py-0.5 text-[11px] font-semibold text-[#B87E1A]">
                      {r.status}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {r.city} • {r.eventDate} • {r.dimensions}
                  </p>
                  <div className="flex items-center justify-between pt-2 text-xs">
                    <span className="text-muted-foreground">
                      {r.matchedCount || 0} studios matched • {(r.quotes || []).length} quotes
                    </span>
                    <Link to="/bids" className="text-[#D99A28] font-semibold hover:underline">
                      Compare Quotes →
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-6 max-w-2xl">
          <form
            onSubmit={handleChangePassword}
            className="rounded-3xl border border-border bg-surface p-6 space-y-4"
          >
            <h2 className="font-serif text-xl font-semibold text-[#24384A]">Change Password</h2>
            <input
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="Current Password"
              className="h-10 w-full rounded-xl border border-border bg-[#FFF9F5] px-3 text-sm outline-none"
              required
            />
            <input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="New Password (min 6 characters)"
              className="h-10 w-full rounded-xl border border-border bg-[#FFF9F5] px-3 text-sm outline-none"
              required
            />
            <button
              type="submit"
              disabled={saving}
              className="rounded-full bg-[#24384A] px-6 py-2.5 text-xs font-semibold text-white cursor-pointer disabled:opacity-60"
            >
              Update Password
            </button>
          </form>

          <div className="rounded-3xl border border-red-200 bg-red-50/50 p-6 space-y-3">
            <h2 className="font-serif text-lg font-semibold text-red-800">Danger Zone</h2>
            <p className="text-xs text-red-700">
              Deleting your account permanently removes your profile data.
            </p>
            <button
              type="button"
              onClick={handleDeleteAccount}
              className="inline-flex items-center gap-1.5 rounded-full bg-red-600 px-5 py-2 text-xs font-semibold text-white cursor-pointer hover:bg-red-700"
            >
              <Trash2 className="h-3.5 w-3.5" /> Delete My Account
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
