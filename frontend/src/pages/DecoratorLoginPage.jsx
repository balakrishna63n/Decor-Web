import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  FileCheck2,
  ImagePlus,
  Lock,
  Mail,
  Trash2,
  Upload,
} from "lucide-react";
import { useEventContext } from "../context/EventContext.jsx";
import { uploadFile } from "../lib/api.js";

const PORTFOLIO_TAGS = [
  "Wedding Decoration",
  "Birthday Decoration",
  "Engagement Decoration",
  "Corporate Events",
  "Home Interior Decoration",
  "Anniversary Decoration",
];

export default function DecoratorLoginPage() {
  const navigate = useNavigate();
  const { registerDecorator, loginDecorator } = useEventContext();

  const [mode, setMode] = useState("login");
  const [error, setError] = useState("");
  const [regSuccess, setRegSuccess] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Decorator login state
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");

  // Decorator register state (4-step)
  const [decRegStep, setDecRegStep] = useState(1);
  const [ownerName, setOwnerName] = useState("");
  const [studioName, setStudioName] = useState("");
  const [decEmail, setDecEmail] = useState("");
  const [decPhone, setDecPhone] = useState("");
  const [decPassword, setDecPassword] = useState("");
  const [decCity, setDecCity] = useState("");
  const [businessDetails, setBusinessDetails] = useState("");
  const [profileImage, setProfileImage] = useState("");

  const [gst, setGst] = useState("");
  const [pan, setPan] = useState("");
  const [aadhaar, setAadhaar] = useState("");
  const [gstCertFile, setGstCertFile] = useState("");
  const [gstCertData, setGstCertData] = useState("");
  const [panCardFile, setPanCardFile] = useState("");
  const [panCardData, setPanCardData] = useState("");
  const [aadhaarCardFile, setAadhaarCardFile] = useState("");
  const [aadhaarCardData, setAadhaarCardData] = useState("");

  const [bankName, setBankName] = useState("");
  const [bankAccountName, setBankAccountName] = useState("");
  const [bankAccountNumber, setBankAccountNumber] = useState("");
  const [ifsc, setIfsc] = useState("");

  const [selectedPortfolioTag, setSelectedPortfolioTag] = useState(PORTFOLIO_TAGS[0]);
  const [categoryPhotos, setCategoryPhotos] = useState({});
  const [previousPhotos, setPreviousPhotos] = useState([]);
  const [uploading, setUploading] = useState(false);

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    const res = await loginDecorator(loginEmail.trim(), loginPassword);
    setSubmitting(false);
    if (!res.ok) {
      setError(res.error || "Invalid decorator email or password.");
      return;
    }
    navigate("/decorator");
  };

  const handleDocUpload = async (type, e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError("");
    try {
      const url = await uploadFile(file);
      if (type === "gst") {
        setGstCertFile(file.name);
        setGstCertData(url);
      } else if (type === "pan") {
        setPanCardFile(file.name);
        setPanCardData(url);
      } else {
        setAadhaarCardFile(file.name);
        setAadhaarCardData(url);
      }
    } catch (err) {
      setError(err.message || "Document upload failed.");
    } finally {
      setUploading(false);
    }
  };

  const handlePortfolioUpload = async (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    setUploading(true);
    setError("");
    try {
      const uploaded = [];
      for (const file of files.slice(0, 4)) {
        const url = await uploadFile(file);
        if (url) uploaded.push(url);
      }
      if (uploaded.length) {
        setCategoryPhotos((prev) => ({
          ...prev,
          [selectedPortfolioTag]: [...(prev[selectedPortfolioTag] || []), ...uploaded].slice(0, 4),
        }));
        setPreviousPhotos((prev) => [...prev, ...uploaded].slice(0, 12));
      }
    } catch (err) {
      setError(err.message || "Photo upload failed.");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const handleProfileImageUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError("");
    try {
      const url = await uploadFile(file);
      setProfileImage(url);
    } catch (err) {
      setError(err.message || "Profile photo upload failed.");
    } finally {
      setUploading(false);
    }
  };

  const removeCategoryPhoto = (tag, idx) => {
    const targetUrl = (categoryPhotos[tag] || [])[idx];
    setCategoryPhotos((prev) => ({
      ...prev,
      [tag]: (prev[tag] || []).filter((_, i) => i !== idx),
    }));
    if (targetUrl) {
      setPreviousPhotos((prev) => prev.filter((u) => u !== targetUrl));
    }
  };

  const validateDecStep = (step) => {
    if (step === 1) {
      if (!ownerName.trim() || !studioName.trim() || !decEmail.trim() || !decPhone.trim() || !decCity.trim()) {
        return "Please fill in all studio & contact details.";
      }
      if (decPassword.length < 6) {
        return "Password must be at least 6 characters long.";
      }
    }
    if (step === 2) {
      if (!gst.trim() || !pan.trim() || !aadhaar.trim()) {
        return "GST, PAN, and Aadhaar numbers are required.";
      }
    }
    if (step === 3) {
      if (!bankName.trim() || !bankAccountName.trim() || !bankAccountNumber.trim() || !ifsc.trim()) {
        return "Please complete all bank account details.";
      }
    }
    return "";
  };

  const handleDecoratorRegister = async (e) => {
    e.preventDefault();
    const errMsg = validateDecStep(decRegStep);
    if (errMsg) {
      setError(errMsg);
      return;
    }
    if (decRegStep < 4) {
      setError("");
      setDecRegStep(decRegStep + 1);
      return;
    }
    setError("");
    setSubmitting(true);
    try {
      await registerDecorator({
        ownerName: ownerName.trim(),
        studioName: studioName.trim(),
        email: decEmail.trim(),
        password: decPassword,
        phone: decPhone.trim(),
        city: decCity.trim(),
        businessDetails: businessDetails.trim(),
        profileImage,
        gst: gst.trim(),
        pan: pan.trim(),
        aadhaar: aadhaar.trim(),
        gstCertFile,
        gstCertData,
        panCardFile,
        panCardData,
        aadhaarCardFile,
        aadhaarCardData,
        bankName: bankName.trim(),
        bankAccountName: bankAccountName.trim(),
        bankAccountNumber: bankAccountNumber.trim(),
        ifsc: ifsc.trim(),
        categoryPhotos,
        previousPhotos,
      });
      setRegSuccess(
        "Decorator studio registered! Your application is pending Admin KYC verification."
      );
      setTimeout(() => navigate("/decorator"), 1000);
    } catch (err) {
      setError(err.message || "Decorator registration failed.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FFF9F5] py-10 px-4 sm:px-6 flex flex-col items-center">
      <div className="w-full max-w-2xl mb-6 flex items-center justify-between">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#24384A] hover:text-[#D99A28]"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Home
        </Link>
        <span className="font-serif text-xl font-semibold text-[#24384A]">
          DecorConnect Studio Portal
        </span>
      </div>

      <div className="w-full max-w-2xl rounded-3xl border border-border bg-white p-6 sm:p-8 shadow-sm space-y-6">
        <div className="flex rounded-full bg-[#FFF9F5] p-1 border border-border">
          <button
            type="button"
            onClick={() => {
              setMode("login");
              setError("");
              setRegSuccess("");
            }}
            className={`flex-1 rounded-full py-2 text-xs font-semibold transition-all cursor-pointer ${
              mode === "login" ? "bg-[#24384A] text-white shadow-xs" : "text-muted-foreground"
            }`}
          >
            Decorator Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("register");
              setError("");
              setRegSuccess("");
            }}
            className={`flex-1 rounded-full py-2 text-xs font-semibold transition-all cursor-pointer ${
              mode === "register" ? "bg-[#24384A] text-white shadow-xs" : "text-muted-foreground"
            }`}
          >
            Register Studio
          </button>
        </div>

        {error && (
          <div className="flex items-start gap-2 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {regSuccess && (
          <div className="flex items-start gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800">
            <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{regSuccess}</span>
          </div>
        )}

        {mode === "login" ? (
          <form onSubmit={handleLoginSubmit} className="space-y-4">
            <div className="text-center space-y-1 pb-2">
              <h1 className="font-serif text-3xl font-semibold text-[#24384A]">
                Decorator Studio Login
              </h1>
              <p className="text-xs text-muted-foreground">
                Access your studio workspace, leads, packages, and bookings.
              </p>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-[#24384A]">Business Email</label>
              <div className="relative">
                <Mail className="absolute left-3.5 top-3 h-4 w-4 text-muted-foreground" />
                <input
                  type="email"
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  placeholder="studio@example.com"
                  className="h-11 w-full rounded-xl border border-border bg-[#FFF9F5] pl-10 pr-4 text-sm outline-none focus:border-[#D99A28]"
                  required
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-[#24384A]">Password</label>
              <div className="relative">
                <Lock className="absolute left-3.5 top-3 h-4 w-4 text-muted-foreground" />
                <input
                  type="password"
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="h-11 w-full rounded-xl border border-border bg-[#FFF9F5] pl-10 pr-4 text-sm outline-none focus:border-[#D99A28]"
                  required
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-full bg-[#D99A28] py-3 text-sm font-semibold text-white shadow-md hover:brightness-105 disabled:opacity-60 cursor-pointer"
            >
              {submitting ? "Signing in..." : "Sign In to Studio Portal"}
            </button>
          </form>
        ) : (
          <form onSubmit={handleDecoratorRegister} className="space-y-5">
            <div className="flex items-center justify-between gap-2 text-[11px] font-semibold">
              {[1, 2, 3, 4].map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => s <= decRegStep && setDecRegStep(s)}
                  className={`flex-1 rounded-full py-1.5 transition-colors cursor-pointer ${
                    decRegStep === s
                      ? "bg-[#24384A] text-white"
                      : s < decRegStep
                      ? "bg-emerald-100 text-emerald-800"
                      : "bg-[#FFF9F5] text-muted-foreground border border-border"
                  }`}
                >
                  {s === 1 ? "1. Studio" : s === 2 ? "2. KYC" : s === 3 ? "3. Bank" : "4. Portfolio"}
                </button>
              ))}
            </div>

            {decRegStep === 1 && (
              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  value={ownerName}
                  onChange={(e) => setOwnerName(e.target.value)}
                  placeholder="Owner Full Name *"
                  className="h-10 rounded-xl border border-border bg-[#FFF9F5] px-3 text-sm outline-none"
                />
                <input
                  value={studioName}
                  onChange={(e) => setStudioName(e.target.value)}
                  placeholder="Studio / Business Name *"
                  className="h-10 rounded-xl border border-border bg-[#FFF9F5] px-3 text-sm outline-none"
                />
                <input
                  type="email"
                  value={decEmail}
                  onChange={(e) => setDecEmail(e.target.value)}
                  placeholder="Business Email *"
                  className="h-10 rounded-xl border border-border bg-[#FFF9F5] px-3 text-sm outline-none"
                />
                <input
                  type="tel"
                  value={decPhone}
                  onChange={(e) => setDecPhone(e.target.value)}
                  placeholder="Mobile Number *"
                  className="h-10 rounded-xl border border-border bg-[#FFF9F5] px-3 text-sm outline-none"
                />
                <input
                  type="password"
                  value={decPassword}
                  onChange={(e) => setDecPassword(e.target.value)}
                  placeholder="Password (min 6 chars) *"
                  className="h-10 rounded-xl border border-border bg-[#FFF9F5] px-3 text-sm outline-none"
                />
                <input
                  value={decCity}
                  onChange={(e) => setDecCity(e.target.value)}
                  placeholder="City *"
                  className="h-10 rounded-xl border border-border bg-[#FFF9F5] px-3 text-sm outline-none"
                />
                <textarea
                  value={businessDetails}
                  onChange={(e) => setBusinessDetails(e.target.value)}
                  placeholder="About your studio & specialties..."
                  rows={3}
                  className="rounded-xl border border-border bg-[#FFF9F5] p-3 text-sm outline-none sm:col-span-2"
                />
                <label className="sm:col-span-2 flex items-center justify-between rounded-xl border border-dashed border-border bg-[#FFF9F5] px-3.5 py-2.5 text-xs cursor-pointer">
                  <span className="flex items-center gap-2 text-[#24384A]">
                    <Upload className="h-4 w-4 text-[#D99A28]" />
                    {profileImage
                      ? "Profile photo uploaded"
                      : "Upload studio logo / photo (optional)"}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleProfileImageUpload}
                    className="hidden"
                  />
                </label>
              </div>
            )}

            {decRegStep === 2 && (
              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  value={gst}
                  onChange={(e) => setGst(e.target.value)}
                  placeholder="GST Number *"
                  className="h-10 rounded-xl border border-border bg-[#FFF9F5] px-3 text-sm outline-none"
                />
                <label className="flex items-center gap-2 rounded-xl border border-dashed border-border bg-[#FFF9F5] px-3 text-xs cursor-pointer">
                  <FileCheck2 className="h-4 w-4 text-[#D99A28] shrink-0" />
                  <span className="truncate">{gstCertFile || "Upload GST Certificate"}</span>
                  <input
                    type="file"
                    onChange={(e) => handleDocUpload("gst", e)}
                    className="hidden"
                  />
                </label>
                <input
                  value={pan}
                  onChange={(e) => setPan(e.target.value)}
                  placeholder="PAN Number *"
                  className="h-10 rounded-xl border border-border bg-[#FFF9F5] px-3 text-sm outline-none"
                />
                <label className="flex items-center gap-2 rounded-xl border border-dashed border-border bg-[#FFF9F5] px-3 text-xs cursor-pointer">
                  <FileCheck2 className="h-4 w-4 text-[#D99A28] shrink-0" />
                  <span className="truncate">{panCardFile || "Upload PAN Card"}</span>
                  <input
                    type="file"
                    onChange={(e) => handleDocUpload("pan", e)}
                    className="hidden"
                  />
                </label>
                <input
                  value={aadhaar}
                  onChange={(e) => setAadhaar(e.target.value)}
                  placeholder="Aadhaar Number *"
                  className="h-10 rounded-xl border border-border bg-[#FFF9F5] px-3 text-sm outline-none"
                />
                <label className="flex items-center gap-2 rounded-xl border border-dashed border-border bg-[#FFF9F5] px-3 text-xs cursor-pointer">
                  <FileCheck2 className="h-4 w-4 text-[#D99A28] shrink-0" />
                  <span className="truncate">{aadhaarCardFile || "Upload Aadhaar Card"}</span>
                  <input
                    type="file"
                    onChange={(e) => handleDocUpload("aadhaar", e)}
                    className="hidden"
                  />
                </label>
              </div>
            )}

            {decRegStep === 3 && (
              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  value={bankName}
                  onChange={(e) => setBankName(e.target.value)}
                  placeholder="Bank Name *"
                  className="h-10 rounded-xl border border-border bg-[#FFF9F5] px-3 text-sm outline-none"
                />
                <input
                  value={bankAccountName}
                  onChange={(e) => setBankAccountName(e.target.value)}
                  placeholder="Account Holder Name *"
                  className="h-10 rounded-xl border border-border bg-[#FFF9F5] px-3 text-sm outline-none"
                />
                <input
                  value={bankAccountNumber}
                  onChange={(e) => setBankAccountNumber(e.target.value)}
                  placeholder="Account Number *"
                  className="h-10 rounded-xl border border-border bg-[#FFF9F5] px-3 text-sm outline-none"
                />
                <input
                  value={ifsc}
                  onChange={(e) => setIfsc(e.target.value)}
                  placeholder="IFSC Code *"
                  className="h-10 rounded-xl border border-border bg-[#FFF9F5] px-3 text-sm outline-none"
                />
              </div>
            )}

            {decRegStep === 4 && (
              <div className="space-y-4">
                <select
                  value={selectedPortfolioTag}
                  onChange={(e) => setSelectedPortfolioTag(e.target.value)}
                  className="h-10 w-full rounded-xl border border-border bg-[#FFF9F5] px-3 text-sm outline-none"
                >
                  {PORTFOLIO_TAGS.map((tag) => (
                    <option key={tag} value={tag}>
                      {tag}
                    </option>
                  ))}
                </select>

                <label className="flex flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-border bg-[#FFF9F5] p-6 text-xs text-muted-foreground cursor-pointer hover:border-[#D99A28]">
                  <ImagePlus className="h-6 w-6 text-[#D99A28]" />
                  <span>
                    {uploading
                      ? "Uploading..."
                      : `Upload photos for ${selectedPortfolioTag} (up to 4)`}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={handlePortfolioUpload}
                    className="hidden"
                  />
                </label>

                <div className="grid grid-cols-3 gap-3">
                  {(categoryPhotos[selectedPortfolioTag] || []).map((url, idx) => (
                    <div
                      key={`${url}-${idx}`}
                      className="relative aspect-square rounded-xl overflow-hidden border border-border"
                    >
                      <img src={url} alt="Portfolio" className="h-full w-full object-cover" />
                      <button
                        type="button"
                        onClick={() => removeCategoryPhoto(selectedPortfolioTag, idx)}
                        className="absolute right-1.5 top-1.5 rounded-full bg-black/60 p-1 text-white cursor-pointer"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex items-center gap-3 pt-2">
              {decRegStep > 1 && (
                <button
                  type="button"
                  onClick={() => setDecRegStep(decRegStep - 1)}
                  className="rounded-full border border-border px-5 py-2.5 text-xs font-semibold text-[#24384A] cursor-pointer"
                >
                  Back
                </button>
              )}
              <button
                type="submit"
                disabled={submitting || uploading}
                className="flex-1 rounded-full bg-[#D99A28] py-2.5 text-sm font-semibold text-white shadow-md hover:brightness-105 disabled:opacity-60 cursor-pointer"
              >
                {decRegStep < 4
                  ? "Continue"
                  : submitting
                  ? "Submitting Application..."
                  : "Submit Decorator Application"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
