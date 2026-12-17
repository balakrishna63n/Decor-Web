"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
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
import { useEventContext } from "../components/EventContext";
import { uploadFileToShortPath } from "../data/marketplace";

function compressImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === "string" ? reader.result : "";
      if (!file.type.startsWith("image/") || !result) {
        resolve(result);
        return;
      }
      const img = new Image();
      img.onload = () => {
        const maxDim = 800;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          const ratio = Math.min(maxDim / width, maxDim / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          resolve(canvas.toDataURL("image/jpeg", 0.75));
        } else {
          resolve(result);
        }
      };
      img.onerror = () => resolve(result);
      img.src = result;
    };
    reader.onerror = () => resolve("");
    reader.readAsDataURL(file);
  });
}

export default function UnifiedLoginPage() {
  const router = useRouter();
  const {
    registerDecorator,
    registerCustomer,
    loginByCredentials,
  } = useEventContext();

  const [mode, setMode] = useState<"login" | "register">("login");
  const [role, setRole] = useState<"customer" | "decorator">("customer");
  const [error, setError] = useState("");
  const [regSuccess, setRegSuccess] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Login state
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");

  // Customer register state
  const [custName, setCustName] = useState("");
  const [custEmail, setCustEmail] = useState("");
  const [custPassword, setCustPassword] = useState("");
  const [custPhone, setCustPhone] = useState("");
  const [custCity, setCustCity] = useState("Chennai");
  const [custInterest, setCustInterest] = useState("Wedding");

  // Decorator register state (4-step)
  const decFormRef = useRef<HTMLFormElement>(null);
  const [decRegStep, setDecRegStep] = useState<1 | 2 | 3 | 4>(1);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  // Step 1
  const [ownerName, setOwnerName] = useState("");
  const [studioName, setStudioName] = useState("");
  const [decEmail, setDecEmail] = useState("");
  const [decPhone, setDecPhone] = useState("");
  const [decPassword, setDecPassword] = useState("");
  const [decCity, setDecCity] = useState("");
  const [businessDetails, setBusinessDetails] = useState("");
  const [profileImage, setProfileImage] = useState("");

  // Step 2
  const [gst, setGst] = useState("");
  const [pan, setPan] = useState("");
  const [aadhaar, setAadhaar] = useState("");
  const [gstCertFile, setGstCertFile] = useState("");
  const [gstCertData, setGstCertData] = useState("");
  const [panCardFile, setPanCardFile] = useState("");
  const [panCardData, setPanCardData] = useState("");
  const [aadhaarCardFile, setAadhaarCardFile] = useState("");
  const [aadhaarCardData, setAadhaarCardData] = useState("");

  // Step 3
  const [bankName, setBankName] = useState("");
  const [bankAccountName, setBankAccountName] = useState("");
  const [bankAccountNumber, setBankAccountNumber] = useState("");
  const [ifsc, setIfsc] = useState("");

  // Step 4
  const [selectedPortfolioTag, setSelectedPortfolioTag] = useState("Wedding Decoration");
  const [categoryPhotos, setCategoryPhotos] = useState<Record<string, string[]>>({});
  const [previousPhotos, setPreviousPhotos] = useState<string[]>([]);

  const clearFieldError = (key: string) => {
    setFieldErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
    setError("");
  };

  const handleDocUpload = async (
    type: "gst" | "pan" | "aadhaar",
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const shortUrl = await uploadFileToShortPath(file);
    if (type === "gst") {
      setGstCertFile(file.name);
      setGstCertData(shortUrl);
      clearFieldError("gstCertFile");
    } else if (type === "pan") {
      setPanCardFile(file.name);
      setPanCardData(shortUrl);
      clearFieldError("panCardFile");
    } else {
      setAadhaarCardFile(file.name);
      setAadhaarCardData(shortUrl);
      clearFieldError("aadhaarCardFile");
    }
  };

  const handleCategoryPhotoUpload = async (
    tag: string,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    const uploaded: string[] = [];
    for (const file of Array.from(files)) {
      const shortUrl = await uploadFileToShortPath(file);
      if (shortUrl) uploaded.push(shortUrl);
    }
    if (uploaded.length > 0) {
      setCategoryPhotos((prev) => ({
        ...prev,
        [tag]: [...(prev[tag] || []), ...uploaded].slice(0, 4),
      }));
      setPreviousPhotos((prev) => [...prev, ...uploaded].slice(0, 12));
      clearFieldError("portfolio");
    }
    e.target.value = "";
  };

  const removeCategoryPhoto = (tag: string, idx: number) => {
    const targetUrl = (categoryPhotos[tag] || [])[idx];
    setCategoryPhotos((prev) => ({
      ...prev,
      [tag]: (prev[tag] || []).filter((_, i) => i !== idx),
    }));
    if (targetUrl) {
      setPreviousPhotos((prev) => prev.filter((url) => url !== targetUrl));
    }
  };

  const validateDecStep = (step: 1 | 2 | 3 | 4): Record<string, string> => {
    const errs: Record<string, string> = {};
    if (step === 1) {
      if (!ownerName.trim()) errs.ownerName = "Full Name is required";
      if (!studioName.trim()) errs.studioName = "Studio / Business Name is required";
      if (!decEmail.trim()) {
        errs.decEmail = "Email Address is required";
      } else if (!decEmail.trim().toLowerCase().endsWith("@gmail.com")) {
        errs.decEmail = "Email must be a valid @gmail.com address";
      }
      const digits = decPhone.replace(/\D/g, "");
      if (!decPhone.trim()) {
        errs.decPhone = "Mobile Number is required";
      } else if (digits.length < 10) {
        errs.decPhone = "Enter a valid 10-digit Mobile Number";
      }
      if (!decPassword.trim()) errs.decPassword = "Password is required";
      if (!decCity.trim()) errs.decCity = "City is required";
      if (!businessDetails.trim()) errs.businessDetails = "Business Details is required";
    } else if (step === 2) {
      if (!gst.trim()) errs.gst = "GST Number is required";
      if (!gstCertFile) errs.gstCertFile = "GST Certificate upload is required";
      if (!pan.trim()) errs.pan = "PAN Card Number is required";
      if (!panCardFile) errs.panCardFile = "PAN Card upload is required";
      if (!aadhaar.trim()) errs.aadhaar = "Aadhaar Card Number is required";
      if (!aadhaarCardFile) errs.aadhaarCardFile = "Aadhaar Card upload is required";
    } else if (step === 3) {
      if (!bankName.trim()) errs.bankName = "Bank Name is required";
      if (!bankAccountName.trim()) errs.bankAccountName = "Account Holder Name is required";
      if (!bankAccountNumber.trim()) errs.bankAccountNumber = "Bank Account Number is required";
      if (!ifsc.trim()) errs.ifsc = "IFSC Code is required";
    } else if (step === 4) {
      if (previousPhotos.length === 0) {
        errs.portfolio = "Please upload at least one category decoration photo";
      }
    }
    return errs;
  };

  const showStepValidationAlert = (errs: Record<string, string>, stepNum: number) => {
    setFieldErrors(errs);
    const messages = Object.values(errs);
    setError(`Step ${stepNum}: ${messages[0]}`);
  };

  const handleStepTabClick = (targetStep: 1 | 2 | 3 | 4) => {
    if (targetStep <= decRegStep) {
      setError("");
      setDecRegStep(targetStep);
      return;
    }
    if (decFormRef.current && !decFormRef.current.reportValidity()) {
      return;
    }
    for (let s = decRegStep; s < targetStep; s++) {
      const stepNum = s as 1 | 2 | 3 | 4;
      const errs = validateDecStep(stepNum);
      if (Object.keys(errs).length > 0) {
        setDecRegStep(stepNum);
        showStepValidationAlert(errs, stepNum);
        return;
      }
    }
    setFieldErrors({});
    setError("");
    setDecRegStep(targetStep);
  };

  const handleNextDecStep = () => {
    if (decFormRef.current && !decFormRef.current.reportValidity()) {
      return;
    }
    const errs = validateDecStep(decRegStep);
    if (Object.keys(errs).length > 0) {
      showStepValidationAlert(errs, decRegStep);
      return;
    }
    setFieldErrors({});
    setError("");
    setDecRegStep((s) => (s < 4 ? ((s + 1) as 1 | 2 | 3 | 4) : s));
  };

  const handleDecoratorRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    for (const stepNum of [1, 2, 3, 4] as const) {
      const errs = validateDecStep(stepNum);
      if (Object.keys(errs).length > 0) {
        setDecRegStep(stepNum);
        showStepValidationAlert(errs, stepNum);
        return;
      }
    }

    setSubmitting(true);
    try {
      await registerDecorator({
        studioName: studioName.trim(),
        ownerName: ownerName.trim(),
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
        panCardFile,
        aadhaarCardFile,
        gstCertData,
        panCardData,
        aadhaarCardData,
        bankName: bankName.trim(),
        bankAccountName: bankAccountName.trim(),
        bankAccountNumber: bankAccountNumber.trim(),
        ifsc: ifsc.trim(),
        categoryPhotos,
        previousPhotos,
      });
      setFieldErrors({});
      setError("");
      setRegSuccess(
        "Successfully Registered! Please sign in to access your Decorator Dashboard."
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to submit registration. Please try again."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const resetDecoratorForm = () => {
    setRegSuccess("");
    setError("");
    setFieldErrors({});
    setDecRegStep(1);
    setOwnerName("");
    setStudioName("");
    setDecEmail("");
    setDecPhone("");
    setDecPassword("");
    setDecCity("");
    setBusinessDetails("");
    setProfileImage("");
    setGst("");
    setPan("");
    setAadhaar("");
    setGstCertFile("");
    setGstCertData("");
    setPanCardFile("");
    setPanCardData("");
    setAadhaarCardFile("");
    setAadhaarCardData("");
    setBankName("");
    setBankAccountName("");
    setBankAccountNumber("");
    setIfsc("");
    setCategoryPhotos({});
    setPreviousPhotos([]);
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    const result = await loginByCredentials(loginEmail, loginPassword);
    if (!result.ok || !result.session) {
      setError(result.error || "Invalid email or password");
      return;
    }
    if (result.session.role === "admin") {
      window.location.assign("/admin");
    } else if (result.session.role === "decorator") {
      router.push("/decorator");
    } else {
      router.push("/");
    }
  };

  const handleCustomerRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    await registerCustomer({
      name: custName,
      email: custEmail,
      password: custPassword,
      phone: custPhone,
      city: custCity,
      eventInterest: custInterest,
    });
    router.push("/");
  };

  const inputClass = (errKey: string) =>
    `h-10 w-full rounded-xl border px-3 text-sm outline-none transition-colors ${
      fieldErrors[errKey]
        ? "border-rose-500 bg-rose-50/50 focus:border-rose-600"
        : "border-border bg-[#FFF9F5] focus:border-[#D99A28]"
    }`;

  return (
    <div className="flex min-h-screen items-center justify-center overflow-x-hidden bg-[#FFF9F5] px-4 py-6 sm:py-8">
      <div className="grid w-full max-w-5xl overflow-hidden rounded-3xl border border-[#E8DFD5] bg-surface shadow-xl animate-fade-up lg:grid-cols-12">
        {/* Left Editorial Panel (Desktop only) */}
        <div className="relative hidden lg:flex flex-col justify-between bg-[#24384A] p-8 text-white lg:col-span-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="h-8 w-8 rounded-xl bg-[#D99A28]" />
              <span className="font-serif text-2xl font-semibold tracking-tight">
                DecorConnect
              </span>
            </div>
            <Link
              href="/"
              className="inline-flex items-center gap-1 rounded-full border border-white/20 px-3 py-1.5 text-xs font-medium text-white/90 hover:bg-white/10"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Home
            </Link>
          </div>

          <div className="my-8 space-y-5">
            <div className="overflow-hidden rounded-2xl border-2 border-white/15 aspect-[4/3]">
              <img
                src="/images/hero-floral.jpg"
                alt="Luxury floral event decor"
                className="h-full w-full object-cover"
              />
            </div>
            <div className="space-y-2">
              <h2 className="font-serif text-3xl font-semibold leading-tight">
                Spaces styled for{" "}
                <span className="italic text-[#D99A28]">unforgettable</span> moments.
              </h2>
              <p className="text-xs text-white/75">
                One unified portal for Customers and Verified Decorators.
              </p>
            </div>
          </div>

          <p className="text-[11px] text-white/60">© 2026 DecorConnect</p>
        </div>

        {/* Right Unified Form */}
        <div className="relative min-w-0 p-5 sm:p-10 lg:col-span-7 space-y-5 sm:space-y-6">
          {/* Subtle Top Gold Accent (Mobile only) */}
          <div
            aria-hidden="true"
            className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#24384A] via-[#D99A28] to-[#24384A] lg:hidden"
          />

          {/* Mobile-only Compact Brand + Home Bar */}
          <div className="flex items-center justify-between border-b border-border/60 pb-4 lg:hidden">
            <div className="flex items-center gap-2.5">
              <div className="h-7 w-7 rounded-xl bg-[#D99A28] shadow-xs" />
              <span className="font-serif text-xl font-semibold tracking-tight text-[#24384A]">
                DecorConnect
              </span>
            </div>
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-full border border-border bg-[#FFF9F5] px-3.5 py-1.5 text-xs font-medium text-[#24384A] transition-all duration-200 hover:border-[#D99A28] active:scale-95"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Home
            </Link>
          </div>

          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-border/80 pb-5">
            <div>
              <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-[#24384A]">
                {mode === "login" ? "Welcome Back" : "Create Account"}
              </h1>
              <p className="mt-1 text-xs text-muted-foreground">
                {mode === "login"
                  ? "Sign in to manage your events & bookings"
                  : "Join DecorConnect as a customer or studio partner"}
              </p>
            </div>
            <div className="grid grid-cols-2 w-full sm:w-auto sm:inline-flex rounded-full bg-[#F6EAE1] p-1">
              <button
                type="button"
                onClick={() => {
                  setMode("login");
                  setError("");
                  setFieldErrors({});
                }}
                className={`rounded-full px-5 py-2 text-xs font-semibold transition-all duration-300 cursor-pointer ${
                  mode === "login"
                    ? "bg-[#24384A] text-white shadow-xs"
                    : "text-[#24384A]/80 hover:text-[#24384A]"
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("register");
                  setError("");
                  setFieldErrors({});
                }}
                className={`rounded-full px-5 py-2 text-xs font-semibold transition-all duration-300 cursor-pointer ${
                  mode === "register"
                    ? "bg-[#24384A] text-white shadow-xs"
                    : "text-[#24384A]/80 hover:text-[#24384A]"
                }`}
              >
                Register
              </button>
            </div>
          </div>

          {/* Role selector shown ONLY on Register */}
          {mode === "register" && !regSuccess && (
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-[#24384A]">
                Register As
              </span>
              <select
                value={role}
                onChange={(e) => {
                  setRole(e.target.value as "customer" | "decorator");
                  setError("");
                  setFieldErrors({});
                  setRegSuccess("");
                }}
                className="h-10 w-full rounded-xl border border-border bg-[#FFF9F5] px-3 text-sm font-medium text-[#24384A] outline-none focus:border-[#D99A28]"
              >
                <option value="customer">Customer</option>
                <option value="decorator">Decorator</option>
              </select>
            </label>
          )}

          {/* LOGIN FORM */}
          {mode === "login" && (
            <form onSubmit={handleLoginSubmit} className="space-y-4 animate-fade-up">
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-[#24384A]">Email ID</span>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-3.5 h-4 w-4 text-muted-foreground" />
                  <input
                    type="text"
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    placeholder="Enter email or username"
                    className="h-11 w-full rounded-xl border border-border bg-[#FFF9F5] pl-10 pr-3 text-sm text-[#24384A] outline-none transition-all duration-200 focus:border-[#D99A28] focus:ring-2 focus:ring-[#D99A28]/20"
                    required
                  />
                </div>
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-[#24384A]">Password</span>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-3.5 h-4 w-4 text-muted-foreground" />
                  <input
                    type="password"
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="••••••••"
                    className="h-11 w-full rounded-xl border border-border bg-[#FFF9F5] pl-10 pr-3 text-sm text-[#24384A] outline-none transition-all duration-200 focus:border-[#D99A28] focus:ring-2 focus:ring-[#D99A28]/20"
                    required
                  />
                </div>
              </label>

              {error && (
                <div className="flex items-start gap-2 rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700 animate-fade-up">
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              <button
                type="submit"
                className="w-full rounded-full bg-[#D99A28] py-3.5 text-sm font-semibold text-white shadow-md transition-all duration-300 hover:bg-[#C88E26] hover:-translate-y-0.5 hover:shadow-lg active:scale-[0.98] cursor-pointer"
              >
                Sign In
              </button>
            </form>
          )}

          {/* CUSTOMER REGISTER */}
          {mode === "register" && role === "customer" && (
            <form onSubmit={handleCustomerRegister} className="space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 [&>*]:min-w-0">
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-[#24384A]">Full Name *</span>
                  <input
                    type="text"
                    value={custName}
                    onChange={(e) => setCustName(e.target.value)}
                    className="h-10 w-full rounded-xl border border-border bg-[#FFF9F5] px-3 text-sm outline-none focus:border-[#D99A28]"
                    required
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-[#24384A]">Phone *</span>
                  <input
                    type="tel"
                    value={custPhone}
                    onChange={(e) => setCustPhone(e.target.value)}
                    placeholder="+91 98400 00000"
                    className="h-10 w-full rounded-xl border border-border bg-[#FFF9F5] px-3 text-sm outline-none focus:border-[#D99A28]"
                    required
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-[#24384A]">Email ID *</span>
                  <input
                    type="email"
                    value={custEmail}
                    onChange={(e) => setCustEmail(e.target.value)}
                    className="h-10 w-full rounded-xl border border-border bg-[#FFF9F5] px-3 text-sm outline-none focus:border-[#D99A28]"
                    required
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-[#24384A]">Password *</span>
                  <input
                    type="password"
                    value={custPassword}
                    onChange={(e) => setCustPassword(e.target.value)}
                    className="h-10 w-full rounded-xl border border-border bg-[#FFF9F5] px-3 text-sm outline-none focus:border-[#D99A28]"
                    required
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-[#24384A]">City</span>
                  <select
                    value={custCity}
                    onChange={(e) => setCustCity(e.target.value)}
                    className="h-10 w-full rounded-xl border border-border bg-[#FFF9F5] px-3 text-sm outline-none focus:border-[#D99A28]"
                  >
                    <option>Chennai</option>
                    <option>Bengaluru</option>
                    <option>Coimbatore</option>
                    <option>Hyderabad</option>
                  </select>
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-[#24384A]">Event Type</span>
                  <select
                    value={custInterest}
                    onChange={(e) => setCustInterest(e.target.value)}
                    className="h-10 w-full rounded-xl border border-border bg-[#FFF9F5] px-3 text-sm outline-none focus:border-[#D99A28]"
                  >
                    <option>Wedding</option>
                    <option>Birthday</option>
                    <option>Haldi & Mehendi</option>
                    <option>Corporate</option>
                    <option>Reception</option>
                  </select>
                </label>
              </div>
              <button
                type="submit"
                className="w-full rounded-full bg-[#D99A28] py-3 text-sm font-semibold text-white hover:brightness-105 cursor-pointer"
              >
                Register & Continue
              </button>
            </form>
          )}

          {/* DECORATOR REGISTER SUCCESS BANNER (Stays on Register Tab in Green) */}
          {mode === "register" && role === "decorator" && regSuccess && (
            <div className="rounded-2xl border-2 border-emerald-300 bg-emerald-50 p-6 text-center space-y-3 shadow-xs">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-600 text-white">
                <CheckCircle2 className="h-7 w-7" />
              </div>
              <h3 className="text-lg font-bold text-emerald-800">
                Successfully Registered!
              </h3>
              <p className="text-xs font-medium text-emerald-700 leading-relaxed">
                {regSuccess}
              </p>
              <div className="flex items-center justify-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setRegSuccess("");
                    setMode("login");
                    setLoginEmail(decEmail);
                  }}
                  className="rounded-xl bg-emerald-600 px-5 py-2 text-xs font-semibold text-white hover:bg-emerald-700 cursor-pointer"
                >
                  Sign In Now
                </button>
                <button
                  type="button"
                  onClick={resetDecoratorForm}
                  className="rounded-xl border border-emerald-300 bg-white px-4 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 cursor-pointer"
                >
                  Register Another
                </button>
              </div>
            </div>
          )}

          {/* DECORATOR REGISTER (4-Step Wizard) */}
          {mode === "register" && role === "decorator" && !regSuccess && (
            <form ref={decFormRef} onSubmit={handleDecoratorRegister} className="space-y-4 min-w-0 animate-fade-up">
              {/* 4-Step Indicator */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {[
                  { n: 1 as const, label: "Basic Info" },
                  { n: 2 as const, label: "Documents" },
                  { n: 3 as const, label: "Bank" },
                  { n: 4 as const, label: "Portfolio" },
                ].map((s) => (
                  <button
                    key={s.n}
                    type="button"
                    onClick={() => handleStepTabClick(s.n)}
                    className={`min-w-0 rounded-xl border px-2.5 py-2 text-left text-[11px] font-medium transition-all duration-200 cursor-pointer ${
                      decRegStep === s.n
                        ? "border-[#D99A28] bg-[#FCE8E5]/70 text-[#24384A] font-semibold shadow-2xs"
                        : "border-border bg-[#FFF9F5] text-muted-foreground hover:border-[#D99A28]/50"
                    }`}
                  >
                    <span className="block text-[9px] font-bold text-[#D99A28]">STEP {s.n}</span>
                    <span className="block truncate">{s.label}</span>
                  </button>
                ))}
              </div>

              {/* Visible Required Alert Banner inside Decorator Register */}
              {error && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700"
                >
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-rose-600" />
                  <span>{error}</span>
                </div>
              )}

              {/* Step 1 – Basic Registration */}
              {decRegStep === 1 && (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 [&>*]:min-w-0">
                  <div>
                    <input
                      type="text"
                      required
                      value={ownerName}
                      onChange={(e) => {
                        setOwnerName(e.target.value);
                        clearFieldError("ownerName");
                      }}
                      placeholder="Full Name *"
                      className={inputClass("ownerName")}
                    />
                    {fieldErrors.ownerName && (
                      <p className="mt-1 text-[11px] font-medium text-rose-600">
                        * {fieldErrors.ownerName}
                      </p>
                    )}
                  </div>

                  <div className="min-w-0 sm:col-span-2">
                    <label className="mb-1.5 block text-xs font-semibold text-[#24384A]">
                      Upload Your Image
                    </label>
                    <label className="flex w-full min-w-0 cursor-pointer items-center justify-between gap-2.5 rounded-xl border border-dashed border-[#D99A28]/60 bg-[#FFF9F5] px-3 py-2.5 transition-colors hover:border-[#D99A28]">
                      <div className="flex min-w-0 flex-1 items-center gap-2.5">
                        {profileImage ? (
                          <img
                            src={profileImage}
                            alt="Profile preview"
                            className="h-10 w-10 rounded-full object-cover border border-[#D99A28]/40 shrink-0"
                          />
                        ) : (
                          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#FCE8E5] text-[#D99A28] shrink-0">
                            <Upload className="h-4 w-4" />
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-semibold text-[#24384A]">
                            {profileImage ? "Profile photo uploaded" : "Choose studio / profile photo"}
                          </p>
                          <p className="truncate text-[11px] text-muted-foreground">
                            JPG, PNG, or WEBP
                          </p>
                        </div>
                      </div>
                      <span className="shrink-0 rounded-full bg-[#24384A] px-2.5 py-1 text-[11px] font-semibold text-white">
                        {profileImage ? "Change" : "Upload"}
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={async (e) => {
                          const f = e.target.files?.[0];
                          if (!f) return;
                          const url = await uploadFileToShortPath(f);
                          if (url) setProfileImage(url);
                        }}
                      />
                    </label>
                  </div>

                  <div>
                    <input
                      type="text"
                      required
                      value={studioName}
                      onChange={(e) => {
                        setStudioName(e.target.value);
                        clearFieldError("studioName");
                      }}
                      placeholder="Studio / Business Name *"
                      className={inputClass("studioName")}
                    />
                    {fieldErrors.studioName && (
                      <p className="mt-1 text-[11px] font-medium text-rose-600">
                        * {fieldErrors.studioName}
                      </p>
                    )}
                  </div>

                  <div>
                    <input
                      type="email"
                      required
                      autoComplete="off"
                      pattern="^[a-zA-Z0-9._%+\-]+@gmail\.com$"
                      value={decEmail}
                      onChange={(e) => {
                        e.currentTarget.setCustomValidity("");
                        setDecEmail(e.target.value);
                        clearFieldError("decEmail");
                      }}
                      onInvalid={(e) => {
                        const val = e.currentTarget.value.trim();
                        if (!val) {
                          e.currentTarget.setCustomValidity("Please fill out this field.");
                        } else if (!val.toLowerCase().endsWith("@gmail.com")) {
                          e.currentTarget.setCustomValidity("Please enter a valid @gmail.com email address.");
                        } else {
                          e.currentTarget.setCustomValidity("");
                        }
                      }}
                      placeholder="Email Address (@gmail.com) *"
                      className={inputClass("decEmail")}
                    />
                    {fieldErrors.decEmail && (
                      <p className="mt-1 text-[11px] font-medium text-rose-600">
                        * {fieldErrors.decEmail}
                      </p>
                    )}
                  </div>

                  <div>
                    <input
                      type="tel"
                      required
                      value={decPhone}
                      onChange={(e) => {
                        setDecPhone(e.target.value);
                        clearFieldError("decPhone");
                      }}
                      placeholder="Mobile Number *"
                      className={inputClass("decPhone")}
                    />
                    {fieldErrors.decPhone && (
                      <p className="mt-1 text-[11px] font-medium text-rose-600">
                        * {fieldErrors.decPhone}
                      </p>
                    )}
                  </div>

                  <div>
                    <input
                      type="password"
                      required
                      autoComplete="new-password"
                      value={decPassword}
                      onChange={(e) => {
                        setDecPassword(e.target.value);
                        clearFieldError("decPassword");
                      }}
                      placeholder="Password *"
                      className={inputClass("decPassword")}
                    />
                    {fieldErrors.decPassword && (
                      <p className="mt-1 text-[11px] font-medium text-rose-600">
                        * {fieldErrors.decPassword}
                      </p>
                    )}
                  </div>

                  <div>
                    <input
                      type="text"
                      required
                      value={decCity}
                      onChange={(e) => {
                        setDecCity(e.target.value);
                        clearFieldError("decCity");
                      }}
                      placeholder="City *"
                      className={inputClass("decCity")}
                    />
                    {fieldErrors.decCity && (
                      <p className="mt-1 text-[11px] font-medium text-rose-600">
                        * {fieldErrors.decCity}
                      </p>
                    )}
                  </div>

                  <div className="sm:col-span-2">
                    <textarea
                      rows={2}
                      required
                      value={businessDetails}
                      onChange={(e) => {
                        setBusinessDetails(e.target.value);
                        clearFieldError("businessDetails");
                      }}
                      placeholder="Business Details (Years of experience, specialties) *"
                      className={`w-full rounded-xl border px-3 py-2 text-sm outline-none transition-colors ${
                        fieldErrors.businessDetails
                          ? "border-rose-500 bg-rose-50/50 focus:border-rose-600"
                          : "border-border bg-[#FFF9F5] focus:border-[#D99A28]"
                      }`}
                    />
                    {fieldErrors.businessDetails && (
                      <p className="mt-1 text-[11px] font-medium text-rose-600">
                        * {fieldErrors.businessDetails}
                      </p>
                    )}
                  </div>
                </div>
              )}

              {/* Step 2 – Document Upload */}
              {decRegStep === 2 && (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 [&>*]:min-w-0">
                  <div>
                    <input
                      type="text"
                      required
                      value={gst}
                      onChange={(e) => {
                        setGst(e.target.value);
                        clearFieldError("gst");
                      }}
                      placeholder="GST Number *"
                      className={inputClass("gst")}
                    />
                    {fieldErrors.gst && (
                      <p className="mt-1 text-[11px] font-medium text-rose-600">
                        * {fieldErrors.gst}
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      className={`flex h-10 cursor-pointer items-center justify-between rounded-xl border px-3 text-xs transition-colors ${
                        fieldErrors.gstCertFile
                          ? "border-rose-500 bg-rose-50/50"
                          : "border-border bg-[#FFF9F5] hover:border-[#D99A28]"
                      }`}
                    >
                      <span className="flex items-center gap-1.5 truncate font-medium text-[#24384A]">
                        {gstCertFile ? (
                          <FileCheck2 className="h-4 w-4 shrink-0 text-emerald-600" />
                        ) : (
                          <Upload className="h-3.5 w-3.5 shrink-0 text-[#D99A28]" />
                        )}
                        <span className="truncate">
                          {gstCertFile || "GST Certificate *"}
                        </span>
                      </span>
                      <span className="shrink-0 rounded-md bg-[#24384A] px-2 py-0.5 text-[10px] font-semibold text-white">
                        {gstCertFile ? "Uploaded" : "Upload"}
                      </span>
                      <input
                        type="file"
                        required={!gstCertFile}
                        accept="image/*,.pdf"
                        onChange={(e) => handleDocUpload("gst", e)}
                        className="sr-only"
                      />
                    </label>
                    {fieldErrors.gstCertFile && (
                      <p className="mt-1 text-[11px] font-medium text-rose-600">
                        * {fieldErrors.gstCertFile}
                      </p>
                    )}
                  </div>

                  <div>
                    <input
                      type="text"
                      required
                      value={pan}
                      onChange={(e) => {
                        setPan(e.target.value);
                        clearFieldError("pan");
                      }}
                      placeholder="PAN Card Number *"
                      className={inputClass("pan")}
                    />
                    {fieldErrors.pan && (
                      <p className="mt-1 text-[11px] font-medium text-rose-600">
                        * {fieldErrors.pan}
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      className={`flex h-10 cursor-pointer items-center justify-between rounded-xl border px-3 text-xs transition-colors ${
                        fieldErrors.panCardFile
                          ? "border-rose-500 bg-rose-50/50"
                          : "border-border bg-[#FFF9F5] hover:border-[#D99A28]"
                      }`}
                    >
                      <span className="flex items-center gap-1.5 truncate font-medium text-[#24384A]">
                        {panCardFile ? (
                          <FileCheck2 className="h-4 w-4 shrink-0 text-emerald-600" />
                        ) : (
                          <Upload className="h-3.5 w-3.5 shrink-0 text-[#D99A28]" />
                        )}
                        <span className="truncate">
                          {panCardFile || "PAN Card Upload *"}
                        </span>
                      </span>
                      <span className="shrink-0 rounded-md bg-[#24384A] px-2 py-0.5 text-[10px] font-semibold text-white">
                        {panCardFile ? "Uploaded" : "Upload"}
                      </span>
                      <input
                        type="file"
                        required={!panCardFile}
                        accept="image/*,.pdf"
                        onChange={(e) => handleDocUpload("pan", e)}
                        className="sr-only"
                      />
                    </label>
                    {fieldErrors.panCardFile && (
                      <p className="mt-1 text-[11px] font-medium text-rose-600">
                        * {fieldErrors.panCardFile}
                      </p>
                    )}
                  </div>

                  <div>
                    <input
                      type="text"
                      required
                      value={aadhaar}
                      onChange={(e) => {
                        setAadhaar(e.target.value);
                        clearFieldError("aadhaar");
                      }}
                      placeholder="Aadhaar Card Number *"
                      className={inputClass("aadhaar")}
                    />
                    {fieldErrors.aadhaar && (
                      <p className="mt-1 text-[11px] font-medium text-rose-600">
                        * {fieldErrors.aadhaar}
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      className={`flex h-10 cursor-pointer items-center justify-between rounded-xl border px-3 text-xs transition-colors ${
                        fieldErrors.aadhaarCardFile
                          ? "border-rose-500 bg-rose-50/50"
                          : "border-border bg-[#FFF9F5] hover:border-[#D99A28]"
                      }`}
                    >
                      <span className="flex items-center gap-1.5 truncate font-medium text-[#24384A]">
                        {aadhaarCardFile ? (
                          <FileCheck2 className="h-4 w-4 shrink-0 text-emerald-600" />
                        ) : (
                          <Upload className="h-3.5 w-3.5 shrink-0 text-[#D99A28]" />
                        )}
                        <span className="truncate">
                          {aadhaarCardFile || "Aadhaar Card Upload *"}
                        </span>
                      </span>
                      <span className="shrink-0 rounded-md bg-[#24384A] px-2 py-0.5 text-[10px] font-semibold text-white">
                        {aadhaarCardFile ? "Uploaded" : "Upload"}
                      </span>
                      <input
                        type="file"
                        required={!aadhaarCardFile}
                        accept="image/*,.pdf"
                        onChange={(e) => handleDocUpload("aadhaar", e)}
                        className="sr-only"
                      />
                    </label>
                    {fieldErrors.aadhaarCardFile && (
                      <p className="mt-1 text-[11px] font-medium text-rose-600">
                        * {fieldErrors.aadhaarCardFile}
                      </p>
                    )}
                  </div>
                </div>
              )}

              {/* Step 3 – Bank Details */}
              {decRegStep === 3 && (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 [&>*]:min-w-0">
                  <div>
                    <input
                      type="text"
                      required
                      value={bankName}
                      onChange={(e) => {
                        setBankName(e.target.value);
                        clearFieldError("bankName");
                      }}
                      placeholder="Bank Name *"
                      className={inputClass("bankName")}
                    />
                    {fieldErrors.bankName && (
                      <p className="mt-1 text-[11px] font-medium text-rose-600">
                        * {fieldErrors.bankName}
                      </p>
                    )}
                  </div>

                  <div>
                    <input
                      type="text"
                      required
                      value={bankAccountName}
                      onChange={(e) => {
                        setBankAccountName(e.target.value);
                        clearFieldError("bankAccountName");
                      }}
                      placeholder="Account Holder Name *"
                      className={inputClass("bankAccountName")}
                    />
                    {fieldErrors.bankAccountName && (
                      <p className="mt-1 text-[11px] font-medium text-rose-600">
                        * {fieldErrors.bankAccountName}
                      </p>
                    )}
                  </div>

                  <div>
                    <input
                      type="text"
                      required
                      value={bankAccountNumber}
                      onChange={(e) => {
                        setBankAccountNumber(e.target.value);
                        clearFieldError("bankAccountNumber");
                      }}
                      placeholder="Bank Account Number *"
                      className={inputClass("bankAccountNumber")}
                    />
                    {fieldErrors.bankAccountNumber && (
                      <p className="mt-1 text-[11px] font-medium text-rose-600">
                        * {fieldErrors.bankAccountNumber}
                      </p>
                    )}
                  </div>

                  <div>
                    <input
                      type="text"
                      required
                      value={ifsc}
                      onChange={(e) => {
                        setIfsc(e.target.value);
                        clearFieldError("ifsc");
                      }}
                      placeholder="IFSC Code *"
                      className={inputClass("ifsc")}
                    />
                    {fieldErrors.ifsc && (
                      <p className="mt-1 text-[11px] font-medium text-rose-600">
                        * {fieldErrors.ifsc}
                      </p>
                    )}
                  </div>
                </div>
              )}

              {/* Step 4 – Portfolio (Category Dropdown + Upload + Status List) */}
              {decRegStep === 4 && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 [&>*]:min-w-0">
                    <select
                      value={selectedPortfolioTag}
                      onChange={(e) => setSelectedPortfolioTag(e.target.value)}
                      className="h-11 rounded-xl border border-border bg-[#FFF9F5] px-3 text-sm font-medium text-[#24384A] outline-none focus:border-[#D99A28]"
                    >
                      <option value="Wedding Decoration">Wedding Decoration</option>
                      <option value="Birthday Decoration">Birthday Decoration</option>
                      <option value="Haldi Decoration">Haldi Decoration</option>
                      <option value="Corporate Decoration">Corporate Decoration</option>
                    </select>

                    <label
                      className={`flex h-11 cursor-pointer items-center justify-between rounded-xl border border-dashed px-3.5 text-xs font-medium text-[#24384A] transition-colors ${
                        fieldErrors.portfolio
                          ? "border-rose-500 bg-rose-50/50"
                          : "border-[#D99A28]/60 bg-[#FFF9F5] hover:border-[#D99A28] hover:bg-[#FCE8E5]/40"
                      }`}
                    >
                      <span className="flex items-center gap-2 truncate">
                        <ImagePlus className="h-4 w-4 shrink-0 text-[#D99A28]" />
                        <span className="truncate">Upload {selectedPortfolioTag} *</span>
                      </span>
                      <span className="shrink-0 rounded-lg bg-[#24384A] px-2.5 py-1 text-[10px] font-semibold text-white">
                        Browse
                      </span>
                      <input
                        type="file"
                        multiple
                        required={previousPhotos.length === 0}
                        accept="image/*"
                        onChange={(e) => handleCategoryPhotoUpload(selectedPortfolioTag, e)}
                        className="sr-only"
                      />
                    </label>
                  </div>

                  {fieldErrors.portfolio && (
                    <p className="text-[11px] font-medium text-rose-600">
                      * {fieldErrors.portfolio}
                    </p>
                  )}

                  {/* Below: All Categories Visible with Green "Uploaded" Badge */}
                  <div className="grid gap-2 sm:grid-cols-2">
                    {[
                      "Wedding Decoration",
                      "Birthday Decoration",
                      "Haldi Decoration",
                      "Corporate Decoration",
                    ].map((tag) => {
                      const imgs = categoryPhotos[tag] || [];
                      const count = imgs.length;
                      const isUploaded = count > 0;
                      return (
                        <div
                          key={tag}
                          className="rounded-xl border border-border bg-[#FFF9F5] px-3 py-2.5 text-xs space-y-2"
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-medium text-[#24384A]">{tag}</span>
                            {isUploaded ? (
                              <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                                Uploaded ({count})
                              </span>
                            ) : (
                              <span className="text-[11px] text-muted-foreground">Pending</span>
                            )}
                          </div>
                          {isUploaded && (
                            <div className="flex flex-wrap gap-2">
                              {imgs.map((src, i) => (
                                <div key={i} className="relative group">
                                  <img
                                    src={src}
                                    alt={`${tag} ${i + 1}`}
                                    className="h-12 w-12 rounded-lg object-cover border border-border"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => removeCategoryPhoto(tag, i)}
                                    aria-label={`Remove ${tag} photo ${i + 1}`}
                                    className="absolute -top-1.5 -right-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-rose-600 text-white shadow-xs hover:bg-rose-700 cursor-pointer"
                                  >
                                    <Trash2 className="h-3 w-3" />
                                  </button>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Step Navigation */}
              <div className="flex items-center justify-between pt-2">
                <button
                  type="button"
                  disabled={decRegStep === 1}
                  onClick={() => {
                    setError("");
                    setDecRegStep((s) => (s > 1 ? ((s - 1) as 1 | 2 | 3 | 4) : s));
                  }}
                  className="rounded-xl border border-border px-4 py-2 text-xs font-medium disabled:opacity-40 cursor-pointer"
                >
                  Previous
                </button>
                {decRegStep < 4 ? (
                  <button
                    type="button"
                    onClick={handleNextDecStep}
                    className="rounded-xl bg-[#24384A] px-5 py-2 text-xs font-semibold text-white cursor-pointer"
                  >
                    Next Step
                  </button>
                ) : (
                  <button
                    type="submit"
                    disabled={submitting}
                    className="rounded-xl bg-[#D99A28] px-5 py-2 text-xs font-semibold text-white disabled:opacity-60 cursor-pointer"
                  >
                    {submitting ? "Submitting..." : "Complete Registration"}
                  </button>
                )}
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
