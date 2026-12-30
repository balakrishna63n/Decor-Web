import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  AlertCircle,
  ArrowLeft,
  Building2,
  Check,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  FileCheck2,
  ImagePlus,
  Landmark,
  Loader2,
  Lock,
  MapPin,
  ShieldCheck,
  Star,
  Trash2,
  Upload,
  UserCheck,
} from "lucide-react";
import { api, requestRegistrationUploadToken, uploadFile } from "../lib/api.js";
import { useEventContext } from "../context/EventContext.jsx";

const STEPS = [
  { id: 1, title: "Basic Details", icon: UserCheck },
  { id: 2, title: "Business & KYC", icon: Building2 },
  { id: 3, title: "Bank Account", icon: Landmark },
  { id: 4, title: "Service Location", icon: MapPin },
  { id: 5, title: "Portfolio", icon: ImagePlus },
];

const KYC_MAX_BYTES = 5 * 1024 * 1024;
const PORTFOLIO_MAX_BYTES = 5 * 1024 * 1024;
const KYC_ACCEPTED_TYPES = ["application/pdf", "image/jpeg", "image/jpg", "image/png"];
const PORTFOLIO_ACCEPTED_TYPES = ["image/jpeg", "image/jpg", "image/png", "image/webp"];

function formatBytes(bytes) {
  if (!bytes) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function maskAccountNumber(num) {
  const clean = String(num || "").replace(/\s+/g, "");
  if (clean.length <= 4) return clean;
  return `${"•".repeat(clean.length - 4)}${clean.slice(-4)}`;
}

function maskAadhaar(num) {
  const clean = String(num || "").replace(/\D/g, "");
  if (clean.length !== 12) return clean;
  return `•••• •••• ${clean.slice(-4)}`;
}

function readDraft(storageKey) {
  try {
    const raw = localStorage.getItem(storageKey);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function clearDraft(storageKey) {
  try {
    localStorage.removeItem(storageKey);
  } catch {
    // Ignore storage errors
  }
}

export default function DecoratorRegistrationPage({ embedded = false, onSuccess } = {}) {
  const { pathname } = useLocation();
  const {
    categoriesList,
    loading: categoriesLoading,
    error: categoriesError,
    refreshStore,
  } = useEventContext();
  const availablePortfolioCategories = Array.from(
    new Set(
      (Array.isArray(categoriesList) ? categoriesList : [])
        .filter((c) => c && c.active !== false && typeof c.label === "string" && c.label.trim())
        .map((c) => c.label.trim())
    )
  );
  const isAdminMode = embedded || pathname.startsWith("/admin");
  const regUploadTokenRef = useRef("");

  const uploadRegistrationFile = async (file, folder = "") => {
    if (isAdminMode) {
      return uploadFile(file, folder ? { folder } : {});
    }
    let token = regUploadTokenRef.current;
    if (!token) {
      token = await requestRegistrationUploadToken();
      regUploadTokenRef.current = token;
    }
    try {
      return await uploadFile(file, { uploadToken: token, ...(folder ? { folder } : {}) });
    } catch (err) {
      if (err?.status === 401) {
        const refreshed = await requestRegistrationUploadToken();
        regUploadTokenRef.current = refreshed;
        return uploadFile(file, { uploadToken: refreshed, ...(folder ? { folder } : {}) });
      }
      throw err;
    }
  };
  const draftStorageKey = isAdminMode
    ? "decor_admin_create_draft_v1"
    : "decor_registration_draft_v1";

  const [initialDraft] = useState(() => readDraft(draftStorageKey));

  const [currentStep, setCurrentStep] = useState(initialDraft?.currentStep || 1);
  const [completedSteps, setCompletedSteps] = useState(
    Array.isArray(initialDraft?.completedSteps) ? initialDraft.completedSteps : []
  );
  const [isReviewing, setIsReviewing] = useState(Boolean(initialDraft?.isReviewing));
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitError, setSubmitError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submittedRecord, setSubmittedRecord] = useState(null);
  const confirmationRef = useRef(null);

  useEffect(() => {
    if (!submittedRecord) return;
    window.scrollTo({ top: 0, behavior: "auto" });
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
    let el = confirmationRef.current?.parentElement || null;
    while (el) {
      const style = window.getComputedStyle(el);
      if (style.overflowY === "auto" || style.overflowY === "scroll") {
        el.scrollTop = 0;
      }
      el = el.parentElement;
    }
  }, [submittedRecord]);

  // Step 1: Basic Details
  const [fullName, setFullName] = useState(initialDraft?.fullName || "");
  const [email, setEmail] = useState(initialDraft?.email || "");
  const [mobileNumber, setMobileNumber] = useState(initialDraft?.mobileNumber || "");
  const [password, setPassword] = useState(initialDraft?.password || "");
  const [showPassword, setShowPassword] = useState(false);
  const [showReviewPassword, setShowReviewPassword] = useState(false);
  const [profileImage, setProfileImage] = useState(initialDraft?.profileImage || null);
  const [uploadingProfileImage, setUploadingProfileImage] = useState(false);
  const [bannerImage, setBannerImage] = useState(initialDraft?.bannerImage || null);
  const [uploadingBannerImage, setUploadingBannerImage] = useState(false);

  // Step 2: Business Details & KYC
  const [businessDetails, setBusinessDetails] = useState(initialDraft?.businessDetails || "");
  const [gstNumber, setGstNumber] = useState(initialDraft?.gstNumber || "");
  const [panNumber, setPanNumber] = useState(initialDraft?.panNumber || "");
  const [aadhaarNumber, setAadhaarNumber] = useState(initialDraft?.aadhaarNumber || "");
  const [gstDoc, setGstDoc] = useState(initialDraft?.gstDoc || null);
  const [panDoc, setPanDoc] = useState(initialDraft?.panDoc || null);
  const [aadhaarDoc, setAadhaarDoc] = useState(initialDraft?.aadhaarDoc || null);
  const [uploadingDocKey, setUploadingDocKey] = useState("");

  // Step 3: Bank Account Linking
  const [bankAccountName, setBankAccountName] = useState(initialDraft?.bankAccountName || "");
  const [bankName, setBankName] = useState(initialDraft?.bankName || "");
  const [bankAccountNumber, setBankAccountNumber] = useState(initialDraft?.bankAccountNumber || "");
  const [ifscCode, setIfscCode] = useState(initialDraft?.ifscCode || "");
  const [bankVerificationStatus, setBankVerificationStatus] = useState(
    initialDraft?.bankVerificationStatus || "Not Linked"
  );

  // Step 4: Service Location
  const [baseLocation, setBaseLocation] = useState(initialDraft?.baseLocation || "");
  const [serviceRadiusKm, setServiceRadiusKm] = useState(initialDraft?.serviceRadiusKm || "25");

  // Step 5: Portfolio Details
  const [portfolioImages, setPortfolioImages] = useState(
    Array.isArray(initialDraft?.portfolioImages) ? initialDraft.portfolioImages : []
  );
  const [categoryPhotosMap, setCategoryPhotosMap] = useState(
    initialDraft?.categoryPhotosMap && typeof initialDraft.categoryPhotosMap === "object"
      ? initialDraft.categoryPhotosMap
      : {}
  );
  const [activePortfolioTag, setActivePortfolioTag] = useState(
    initialDraft?.activePortfolioTag || ""
  );
  const [featuredPortfolioImage, setFeaturedPortfolioImage] = useState(
    initialDraft?.featuredPortfolioImage || ""
  );
  const [uploadingPortfolio, setUploadingPortfolio] = useState(false);
  const [uploadingCategoryTag, setUploadingCategoryTag] = useState("");
  const [portfolioTags, setPortfolioTags] = useState(
    Array.isArray(initialDraft?.portfolioTags) ? initialDraft.portfolioTags : []
  );

  useEffect(() => {
    if (submittedRecord) {
      clearDraft(draftStorageKey);
      return;
    }
    try {
      const draft = {
        currentStep,
        completedSteps,
        isReviewing,
        fullName,
        email,
        mobileNumber,
        password,
        profileImage,
        bannerImage,
        businessDetails,
        gstNumber,
        panNumber,
        aadhaarNumber,
        gstDoc,
        panDoc,
        aadhaarDoc,
        bankAccountName,
        bankName,
        bankAccountNumber,
        ifscCode,
        bankVerificationStatus,
        baseLocation,
        serviceRadiusKm,
        portfolioImages,
        categoryPhotosMap,
        activePortfolioTag,
        featuredPortfolioImage,
        portfolioTags,
      };
      localStorage.setItem(draftStorageKey, JSON.stringify(draft));
    } catch {
      // Ignore storage quota errors
    }
  }, [
    draftStorageKey,
    submittedRecord,
    currentStep,
    completedSteps,
    isReviewing,
    fullName,
    email,
    mobileNumber,
    password,
    profileImage,
    bannerImage,
    businessDetails,
    gstNumber,
    panNumber,
    aadhaarNumber,
    gstDoc,
    panDoc,
    aadhaarDoc,
    bankAccountName,
    bankName,
    bankAccountNumber,
    ifscCode,
    bankVerificationStatus,
    baseLocation,
    serviceRadiusKm,
    portfolioImages,
    categoryPhotosMap,
    activePortfolioTag,
    featuredPortfolioImage,
    portfolioTags,
  ]);

  const clearFieldError = (key) => {
    setFieldErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const validateStep = (step) => {
    const errors = {};

    if (step === 1) {
      if (!fullName.trim() || fullName.trim().length < 2) {
        errors.fullName = "Please enter your full name (at least 2 characters).";
      }
      const emailTrimmed = email.trim();
      if (!emailTrimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailTrimmed)) {
        errors.email = "Please enter a valid email address.";
      }
      const digits = mobileNumber.replace(/\D/g, "");
      if (!/^\d{10}$/.test(digits)) {
        errors.mobileNumber = "Please enter a valid 10-digit mobile number.";
      }
      if (
        !password ||
        password.length < 8 ||
        !/[A-Za-z]/.test(password) ||
        !/\d/.test(password)
      ) {
        errors.password = "Password must be at least 8 characters and include a letter and a number.";
      }
    }

    if (step === 2) {
      if (!businessDetails.trim() || businessDetails.trim().length < 10) {
        errors.businessDetails = "Please provide business details (at least 10 characters).";
      }
      const cleanGst = gstNumber.trim().toUpperCase();
      if (cleanGst && !/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/.test(cleanGst)) {
        errors.gstNumber = "Enter a valid 15-character GSTIN (e.g., 33ABCDE1234F1Z5).";
      }
      const cleanPan = panNumber.trim().toUpperCase();
      if (cleanPan && !/^[A-Z]{5}[0-9]{4}[A-Z]{1}$/.test(cleanPan)) {
        errors.panNumber = "Enter a valid 10-character PAN number (e.g., ABCDE1234F).";
      }
      const cleanAadhaar = aadhaarNumber.replace(/\D/g, "");
      if (cleanAadhaar && !/^\d{12}$/.test(cleanAadhaar)) {
        errors.aadhaarNumber = "Enter a valid 12-digit Aadhaar number.";
      }
    }

    if (step === 3) {
      const hasAnyBankField = Boolean(
        bankAccountName.trim() ||
          bankName.trim() ||
          bankAccountNumber.replace(/\s+/g, "") ||
          ifscCode.trim()
      );
      if (hasAnyBankField) {
        if (!bankAccountName.trim()) {
          errors.bankAccountName = "Account holder name is required.";
        }
        if (!bankName.trim()) {
          errors.bankName = "Bank name is required.";
        }
        const cleanAcc = bankAccountNumber.replace(/\s+/g, "");
        if (!/^\d{9,18}$/.test(cleanAcc)) {
          errors.bankAccountNumber = "Enter a valid bank account number (9 to 18 digits).";
        }
        const cleanIfsc = ifscCode.trim().toUpperCase();
        if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(cleanIfsc)) {
          errors.ifscCode = "Enter a valid 11-character IFSC code (e.g., SBIN0001234).";
        }
      }
    }

    if (step === 4) {
      if (!baseLocation.trim() || baseLocation.trim().length < 2) {
        errors.baseLocation = "Base location (city or area) is required.";
      }
      const radiusNum = Number(serviceRadiusKm);
      if (!Number.isFinite(radiusNum) || radiusNum < 1 || radiusNum > 500) {
        errors.serviceRadiusKm = "Service radius must be between 1 and 500 KM.";
      }
    }

    if (step === 5) {
      if (portfolioTags.length === 0) {
        errors.portfolioTags = "Please select at least 1 portfolio category.";
      }
      const totalCategoryPhotos = portfolioTags.reduce(
        (sum, tag) => sum + (Array.isArray(categoryPhotosMap[tag]) ? categoryPhotosMap[tag].length : 0),
        0
      );
      if (totalCategoryPhotos === 0 && portfolioImages.length === 0) {
        errors.portfolioImages = "Please upload at least 1 portfolio image for your selected categories.";
      }
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleNext = () => {
    setSubmitError("");
    if (!validateStep(currentStep)) return;

    setCompletedSteps((prev) => (prev.includes(currentStep) ? prev : [...prev, currentStep]));

    if (currentStep < 5) {
      setCurrentStep((prev) => prev + 1);
    } else {
      setIsReviewing(true);
    }
  };

  const handlePrevious = () => {
    setFieldErrors({});
    setSubmitError("");
    if (isReviewing) {
      setIsReviewing(false);
      return;
    }
    if (currentStep > 1) {
      setCurrentStep((prev) => prev - 1);
    }
  };

  const handleStepClick = (stepId) => {
    if (submittedRecord) return;
    if (stepId === currentStep && !isReviewing) return;
    if (completedSteps.includes(stepId) || stepId < currentStep) {
      setFieldErrors({});
      setSubmitError("");
      setIsReviewing(false);
      setCurrentStep(stepId);
    }
  };

  const handleKycUpload = async (docKey, setter, e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    clearFieldError(docKey);
    if (!KYC_ACCEPTED_TYPES.includes(file.type)) {
      setFieldErrors((prev) => ({
        ...prev,
        [docKey]: "Invalid format. Accepted: PDF, JPG, PNG.",
      }));
      return;
    }
    if (file.size > KYC_MAX_BYTES) {
      setFieldErrors((prev) => ({
        ...prev,
        [docKey]: "File exceeds the 5 MB size limit.",
      }));
      return;
    }

    setUploadingDocKey(docKey);
    try {
      const url = await uploadRegistrationFile(file, "documents");
      setter({ name: file.name, size: file.size, url });
    } catch (err) {
      setFieldErrors((prev) => ({
        ...prev,
        [docKey]: err?.message || "Failed to upload document. Please try again.",
      }));
    } finally {
      setUploadingDocKey("");
    }
  };

  const handleLinkBankAccount = () => {
    const errors = {};
    if (!bankAccountName.trim()) {
      errors.bankAccountName = "Account holder name is required.";
    }
    if (!bankName.trim()) {
      errors.bankName = "Bank name is required.";
    }
    const cleanAcc = bankAccountNumber.replace(/\s+/g, "");
    if (!/^\d{9,18}$/.test(cleanAcc)) {
      errors.bankAccountNumber = "Enter a valid bank account number (9 to 18 digits).";
    }
    const cleanIfsc = ifscCode.trim().toUpperCase();
    if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(cleanIfsc)) {
      errors.ifscCode = "Enter a valid 11-character IFSC code (e.g., SBIN0001234).";
    }

    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      setBankVerificationStatus("Not Linked");
      return;
    }

    setIfscCode(cleanIfsc);
    setBankVerificationStatus("Linked (Pending Settlement Verification)");
  };

  const handleBankFieldChange = (setter, key, value) => {
    setter(value);
    clearFieldError(key);
    clearFieldError("bankLink");
    if (bankVerificationStatus !== "Not Linked") {
      setBankVerificationStatus("Not Linked");
    }
  };

  const handleProfileImageUpload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    clearFieldError("profileImage");
    if (!PORTFOLIO_ACCEPTED_TYPES.includes(file.type)) {
      setFieldErrors((prev) => ({
        ...prev,
        profileImage: `"${file.name}" is not supported (JPG, PNG, WEBP only).`,
      }));
      return;
    }
    if (file.size > PORTFOLIO_MAX_BYTES) {
      setFieldErrors((prev) => ({
        ...prev,
        profileImage: `"${file.name}" exceeds the 5 MB size limit.`,
      }));
      return;
    }

    setUploadingProfileImage(true);
    try {
      const url = await uploadRegistrationFile(file, "profiles");
      setProfileImage({ name: file.name, size: file.size, url });
    } catch (err) {
      setFieldErrors((prev) => ({
        ...prev,
        profileImage: err?.message || "Failed to upload business logo. Please try again.",
      }));
    } finally {
      setUploadingProfileImage(false);
    }
  };

  const handlePortfolioUpload = async (e) => {
    const files = Array.from(e.target.files || []);
    e.target.value = "";
    if (files.length === 0) return;

    clearFieldError("portfolioImages");

    for (const file of files) {
      if (!PORTFOLIO_ACCEPTED_TYPES.includes(file.type)) {
        setFieldErrors((prev) => ({
          ...prev,
          portfolioImages: `"${file.name}" is not supported (JPG, PNG, WEBP only).`,
        }));
        return;
      }
      if (file.size > PORTFOLIO_MAX_BYTES) {
        setFieldErrors((prev) => ({
          ...prev,
          portfolioImages: `"${file.name}" exceeds the 5 MB per-image limit.`,
        }));
        return;
      }
    }

    setUploadingPortfolio(true);
    try {
      const uploaded = await Promise.all(
        files.map(async (file) => {
          const url = await uploadRegistrationFile(file, "gallery");
          return { name: file.name, size: file.size, url };
        })
      );
      setPortfolioImages((prev) => [...prev, ...uploaded]);
      setFeaturedPortfolioImage((prev) => prev || uploaded[0]?.url || "");
    } catch (err) {
      setFieldErrors((prev) => ({
        ...prev,
        portfolioImages: err?.message || "Failed to upload portfolio images. Please try again.",
      }));
    } finally {
      setUploadingPortfolio(false);
    }
  };

  const handleRemovePortfolioImage = (idx) => {
    setPortfolioImages((prev) => {
      const targetUrl = prev[idx]?.url;
      const next = prev.filter((_, i) => i !== idx);
      if (targetUrl && featuredPortfolioImage === targetUrl) {
        setFeaturedPortfolioImage(next[0]?.url || "");
      }
      return next;
    });
  };

  const handleBannerImageUpload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    clearFieldError("bannerImage");
    if (!PORTFOLIO_ACCEPTED_TYPES.includes(file.type)) {
      setFieldErrors((prev) => ({
        ...prev,
        bannerImage: `"${file.name}" is not supported (JPG, PNG, WEBP only).`,
      }));
      return;
    }
    if (file.size > PORTFOLIO_MAX_BYTES) {
      setFieldErrors((prev) => ({
        ...prev,
        bannerImage: `"${file.name}" exceeds the 5 MB size limit.`,
      }));
      return;
    }

    setUploadingBannerImage(true);
    try {
      const url = await uploadRegistrationFile(file, "profiles");
      setBannerImage({ name: file.name, size: file.size, url });
    } catch (err) {
      setFieldErrors((prev) => ({
        ...prev,
        bannerImage: err?.message || "Failed to upload banner image. Please try again.",
      }));
    } finally {
      setUploadingBannerImage(false);
    }
  };

  const handleCategoryPortfolioUpload = async (tag, e) => {
    const files = Array.from(e.target.files || []);
    e.target.value = "";
    if (files.length === 0) return;

    clearFieldError("portfolioImages");

    for (const file of files) {
      if (!PORTFOLIO_ACCEPTED_TYPES.includes(file.type)) {
        setFieldErrors((prev) => ({
          ...prev,
          portfolioImages: `"${file.name}" is not supported (JPG, PNG, WEBP only).`,
        }));
        return;
      }
      if (file.size > PORTFOLIO_MAX_BYTES) {
        setFieldErrors((prev) => ({
          ...prev,
          portfolioImages: `"${file.name}" exceeds the 5 MB per-image limit.`,
        }));
        return;
      }
    }

    setUploadingCategoryTag(tag);
    setUploadingPortfolio(true);
    try {
      const uploaded = await Promise.all(
        files.map(async (file) => {
          const url = await uploadRegistrationFile(file, "gallery");
          return { name: file.name, size: file.size, url };
        })
      );
      setCategoryPhotosMap((prev) => ({
        ...prev,
        [tag]: [...(Array.isArray(prev[tag]) ? prev[tag] : []), ...uploaded],
      }));
      setFeaturedPortfolioImage((prev) => prev || uploaded[0]?.url || "");
    } catch (err) {
      setFieldErrors((prev) => ({
        ...prev,
        portfolioImages: err?.message || "Failed to upload portfolio images. Please try again.",
      }));
    } finally {
      setUploadingCategoryTag("");
      setUploadingPortfolio(false);
    }
  };

  const handleRemoveCategoryImage = (tag, idx) => {
    setCategoryPhotosMap((prev) => {
      const current = Array.isArray(prev[tag]) ? prev[tag] : [];
      const removedUrl = current[idx]?.url;
      const nextList = current.filter((_, i) => i !== idx);
      const nextMap = { ...prev, [tag]: nextList };
      if (removedUrl && featuredPortfolioImage === removedUrl) {
        const remainingUrl =
          nextList[0]?.url ||
          Object.values(nextMap)
            .flat()
            .find((item) => item?.url)?.url ||
          "";
        setFeaturedPortfolioImage(remainingUrl);
      }
      return nextMap;
    });
  };

  const togglePortfolioTag = (tag) => {
    clearFieldError("portfolioTags");
    setPortfolioTags((prev) => {
      const exists = prev.includes(tag);
      const next = exists ? prev.filter((t) => t !== tag) : [...prev, tag];
      if (!exists) {
        setActivePortfolioTag(tag);
      } else if (activePortfolioTag === tag) {
        setActivePortfolioTag(next[0] || "");
      }
      return next;
    });
  };

  const handleSubmitRegistration = async () => {
    setSubmitError("");
    for (let s = 1; s <= 5; s += 1) {
      if (!validateStep(s)) {
        setIsReviewing(false);
        setCurrentStep(s);
        return;
      }
    }

    setSubmitting(true);
    try {
      const categoryPhotos = {};
      const allUrls = [];
      for (const tag of portfolioTags) {
        const tagImgs = Array.isArray(categoryPhotosMap[tag]) ? categoryPhotosMap[tag] : [];
        const urls = tagImgs.map((img) => img.url).filter(Boolean);
        if (urls.length > 0) {
          categoryPhotos[tag] = urls;
          allUrls.push(...urls);
        }
      }
      const fallbackUrls = portfolioImages.map((img) => img.url).filter(Boolean);
      const imageUrls = Array.from(new Set(allUrls.length > 0 ? allUrls : fallbackUrls));
      if (Object.keys(categoryPhotos).length === 0 && imageUrls.length > 0) {
        for (const tag of portfolioTags) {
          categoryPhotos[tag] = imageUrls;
        }
      }

      const profile = {
        fullName: fullName.trim(),
        ownerName: fullName.trim(),
        studioName: fullName.trim(),
        email: email.trim().toLowerCase(),
        password,
        phone: mobileNumber.replace(/\D/g, "").slice(0, 10),
        mobileNumber: mobileNumber.replace(/\D/g, "").slice(0, 10),
        businessDetails: businessDetails.trim(),
        gst: gstNumber.trim().toUpperCase(),
        pan: panNumber.trim().toUpperCase(),
        aadhaar: aadhaarNumber.replace(/\D/g, ""),
        gstCertFile: gstDoc?.name || "",
        gstCertData: gstDoc?.url || "",
        panCardFile: panDoc?.name || "",
        panCardData: panDoc?.url || "",
        aadhaarCardFile: aadhaarDoc?.name || "",
        aadhaarCardData: aadhaarDoc?.url || "",
        bankAccountName: bankAccountName.trim(),
        bankName: bankName.trim(),
        bankAccountNumber: bankAccountNumber.replace(/\s+/g, ""),
        ifsc: ifscCode.trim().toUpperCase(),
        bankVerificationStatus,
        city: baseLocation.trim(),
        baseLocation: baseLocation.trim(),
        serviceRadiusKm: Number(serviceRadiusKm),
        portfolioTags,
        profileImage: profileImage?.url || "",
        bannerImage: bannerImage?.url || "",
        featuredPortfolioImage: featuredPortfolioImage || imageUrls[0] || "",
        previousPhotos: imageUrls,
        categoryPhotos,
        kycStatus: "Pending",
      };

      const res = await api.post("/auth/register/decorator", {
        profile,
        skipSession: isAdminMode,
      });
      clearDraft(draftStorageKey);
      setSubmittedRecord({
        id: res.id,
        fullName: profile.fullName,
        email: profile.email,
        kycStatus: "Pending",
      });
      if (onSuccess) onSuccess();
    } catch (err) {
      setSubmitError(
        err?.message || "Unable to submit registration. Please check your connection and try again."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const inputClass = (hasError) =>
    `h-11 w-full rounded-xl border px-3.5 text-sm text-[#20211F] bg-[#F4EFE5]/50 placeholder:text-[#20211F]/35 outline-none transition-all ${
      hasError
        ? "border-red-400 bg-white focus:border-red-500 focus:ring-3 focus:ring-red-100"
        : "border-[#DDD5C8] focus:border-[#9E3024] focus:bg-white focus:ring-3 focus:ring-[#9E3024]/15"
    }`;

  const resetForAnother = () => {
    clearDraft(draftStorageKey);
    setSubmittedRecord(null);
    setCurrentStep(1);
    setCompletedSteps([]);
    setIsReviewing(false);
    setFullName("");
    setEmail("");
    setMobileNumber("");
    setPassword("");
    setProfileImage(null);
    setBannerImage(null);
    setBusinessDetails("");
    setGstNumber("");
    setPanNumber("");
    setAadhaarNumber("");
    setGstDoc(null);
    setPanDoc(null);
    setAadhaarDoc(null);
    setBankAccountName("");
    setBankName("");
    setBankAccountNumber("");
    setIfscCode("");
    setBankVerificationStatus("Not Linked");
    setBaseLocation("");
    setServiceRadiusKm("25");
    setPortfolioImages([]);
    setCategoryPhotosMap({});
    setActivePortfolioTag("");
    setFeaturedPortfolioImage("");
    setPortfolioTags([]);
  };

  if (submittedRecord) {
    const confirmationCard = (
      <div
        ref={confirmationRef}
        className="mx-auto w-full max-w-md rounded-2xl border border-[#DDD5C8] bg-white p-8 sm:p-10 shadow-[0_12px_40px_-12px_rgba(36,56,74,0.10)] space-y-6 text-center"
      >
        {/* Solid Green Circle with White Checkmark */}
        <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-[#00A859] shadow-md animate-celebrate">
          <Check className="h-11 w-11 text-white stroke-[3.5]" />
        </div>

        <div className="space-y-2">
          <h1 className="font-serif text-3xl font-semibold text-[#20211F]">
            {isAdminMode ? "Decorator Created" : "Registration Submitted"}
          </h1>
          <p className="text-xs sm:text-sm text-[#20211F]/70 leading-relaxed">
            Your application is under Admin review. You will be publicly listed once KYC approval is completed.
          </p>
        </div>

        <div className="rounded-xl border border-[#DDD5C8] bg-[#F4EFE5]/70 p-4 text-left text-xs space-y-2.5">
          <div className="flex justify-between gap-4">
            <span className="text-[#20211F]/60">Reference ID</span>
            <span className="font-mono font-semibold text-[#20211F]">{submittedRecord.id}</span>
          </div>
          <div className="flex justify-between gap-4">
            <span className="text-[#20211F]/60">KYC Status</span>
            <span className="font-semibold text-amber-700">Pending (Admin Review)</span>
          </div>
        </div>

        {embedded ? (
          <button
            type="button"
            onClick={resetForAnother}
            className="inline-flex w-full items-center justify-center rounded-xl bg-[#9E3024] px-6 py-3 text-sm font-semibold text-white hover:bg-[#80251C] transition-colors cursor-pointer"
          >
            Create Another Decorator
          </button>
        ) : (
          <Link
            to={isAdminMode ? "/admin" : "/"}
            className="inline-flex w-full items-center justify-center rounded-xl bg-[#9E3024] px-6 py-3 text-sm font-semibold text-white hover:bg-[#80251C] transition-colors"
          >
            {isAdminMode ? "Return to Admin Dashboard" : "Return to Home"}
          </Link>
        )}
      </div>
    );

    if (embedded) {
      return <div className="py-6">{confirmationCard}</div>;
    }

    return (
      <div className="min-h-screen bg-[#F4EFE5] text-[#20211F] flex flex-col justify-center px-4 py-10 sm:px-6">
        <main className="mx-auto w-full max-w-md">{confirmationCard}</main>
      </div>
    );
  }

  const formFlowContent = (
    <div className={embedded ? "space-y-6" : "relative z-10 mx-auto max-w-4xl space-y-6"}>
      {!embedded && (
        <div className="text-center space-y-1">
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold tracking-tight text-[#20211F]">
            Decorator Registration
          </h1>
          <p className="text-xs sm:text-sm text-[#20211F]/65">
            Complete the 5-step onboarding and KYC verification to list your studio.
          </p>
        </div>
      )}

        {/* Horizontal 5-Step Progress Indicator */}
        <nav aria-label="Registration Progress">
          <div className="rounded-2xl border border-[#DDD5C8] bg-white p-4 sm:p-5 shadow-2xs">
            <ol className="grid grid-cols-5 gap-2 sm:gap-4">
              {STEPS.map((step) => {
                const isCompleted =
                  completedSteps.includes(step.id) && (isReviewing || step.id !== currentStep);
                const isCurrent = !isReviewing && step.id === currentStep;
                const isClickable = completedSteps.includes(step.id) || step.id < currentStep;

                return (
                  <li key={step.id} className="flex flex-col items-center text-center">
                    <button
                      type="button"
                      disabled={!isClickable}
                      onClick={() => handleStepClick(step.id)}
                      className={`group flex flex-col items-center gap-2 w-full ${
                        isClickable ? "cursor-pointer" : "cursor-default"
                      }`}
                    >
                      <div
                        className={`flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-full border-2 text-xs font-bold transition-all ${
                          isCompleted
                            ? "border-emerald-600 bg-emerald-600 text-white"
                            : isCurrent
                            ? "border-[#20211F] bg-[#9E3024] text-white ring-4 ring-[#D99A28]/20"
                            : "border-[#DDD5C8] bg-[#F4EFE5] text-[#20211F]/45"
                        }`}
                      >
                        {isCompleted ? <Check className="h-4 w-4 stroke-[2.5]" /> : step.id}
                      </div>
                      <span
                        className={`text-[11px] sm:text-xs font-semibold leading-tight ${
                          isCurrent
                            ? "text-[#20211F]"
                            : isCompleted
                            ? "text-emerald-700"
                            : "text-[#20211F]/45"
                        }`}
                      >
                        {step.title}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>
          </div>
        </nav>

        {/* Main Form Card */}
        <div className="rounded-2xl border border-[#DDD5C8] bg-white shadow-[0_12px_40px_-12px_rgba(36,56,74,0.08)] overflow-hidden">
          <div className="border-b border-[#20211F]/8 bg-[#F4EFE5]/60 px-6 py-4 flex items-center justify-between">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#9E3024]">
                {isReviewing ? "Final Review" : `Step ${currentStep} of 5`}
              </p>
              <h2 className="font-serif text-2xl font-semibold text-[#20211F]">
                {isReviewing
                  ? "Review Registration Details"
                  : STEPS.find((s) => s.id === currentStep)?.title}
              </h2>
            </div>
            <span className="hidden sm:inline-flex items-center gap-1.5 text-[11px] font-medium text-[#20211F]/60">
              <Lock className="h-3 w-3 text-[#9E3024]" />
              Fields marked * are required
            </span>
          </div>

          <div className="p-6 sm:p-8 space-y-6">
            {submitError && (
              <div className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{submitError}</span>
              </div>
            )}

            {/* STEP 1: Basic Details */}
            {!isReviewing && currentStep === 1 && (
              <div className="space-y-5">
                <div className="grid gap-5 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <label htmlFor="full-name" className="block text-xs font-semibold text-[#20211F]">
                      Full Name <span className="text-red-500">*</span>
                    </label>
                    <input
                      id="full-name"
                      type="text"
                      value={fullName}
                      onChange={(e) => {
                        setFullName(e.target.value);
                        clearFieldError("fullName");
                      }}
                      placeholder="Enter your full name"
                      className={inputClass(Boolean(fieldErrors.fullName))}
                    />
                    {fieldErrors.fullName && (
                      <p className="text-xs text-red-600">{fieldErrors.fullName}</p>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="mobile-number" className="block text-xs font-semibold text-[#20211F]">
                      Mobile Number <span className="text-red-500">*</span>
                    </label>
                    <input
                      id="mobile-number"
                      type="tel"
                      inputMode="numeric"
                      maxLength={10}
                      pattern="\d{10}"
                      value={mobileNumber}
                      onChange={(e) => {
                        setMobileNumber(e.target.value.replace(/\D/g, "").slice(0, 10));
                        clearFieldError("mobileNumber");
                      }}
                      placeholder="10-digit mobile number"
                      className={inputClass(Boolean(fieldErrors.mobileNumber))}
                    />
                    {fieldErrors.mobileNumber && (
                      <p className="text-xs text-red-600">{fieldErrors.mobileNumber}</p>
                    )}
                  </div>
                </div>

                <div className="grid gap-5 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <label htmlFor="email-address" className="block text-xs font-semibold text-[#20211F]">
                      Email Address <span className="text-red-500">*</span>
                    </label>
                    <input
                      id="email-address"
                      type="email"
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        clearFieldError("email");
                      }}
                      placeholder="you@example.com"
                      className={inputClass(Boolean(fieldErrors.email))}
                    />
                    {fieldErrors.email && (
                      <p className="text-xs text-red-600">{fieldErrors.email}</p>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="create-password" className="block text-xs font-semibold text-[#20211F]">
                      Create Password <span className="text-red-500">*</span>
                    </label>
                    <div className="relative">
                      <input
                        id="create-password"
                        type={showPassword ? "text" : "password"}
                        value={password}
                        onChange={(e) => {
                          setPassword(e.target.value);
                          clearFieldError("password");
                        }}
                        placeholder="Min 8 chars (letter & number)"
                        className={`${inputClass(Boolean(fieldErrors.password))} pr-10`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? "Hide password" : "Show password"}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-[#20211F]/45 hover:text-[#20211F] cursor-pointer"
                      >
                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                    {fieldErrors.password && (
                      <p className="text-xs text-red-600">{fieldErrors.password}</p>
                    )}
                  </div>
                </div>

                {/* Business Logo / Profile Image & Studio Banner Image */}
                <div className="grid gap-5 sm:grid-cols-2 pt-1">
                  <div className="space-y-2">
                    <label className="block text-xs font-semibold text-[#20211F]">
                      Business Logo / Profile Image{" "}
                      <span className="text-[11px] font-normal text-[#20211F]/55">(Optional)</span>
                    </label>
                    <div className="flex flex-wrap items-center gap-3">
                      {profileImage?.url ? (
                        <div className="relative h-16 w-16 overflow-hidden rounded-2xl border border-[#DDD5C8] bg-[#F4EFE5] shrink-0">
                          <img
                            src={profileImage.url}
                            alt="Business logo preview"
                            className="h-full w-full object-cover"
                          />
                          <button
                            type="button"
                            onClick={() => setProfileImage(null)}
                            aria-label="Remove business logo"
                            className="absolute top-1 right-1 rounded-md bg-white/90 p-0.5 text-red-600 shadow-xs hover:bg-red-600 hover:text-white transition-colors cursor-pointer"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      ) : null}

                      <label className="inline-flex items-center gap-2 rounded-xl border border-dashed border-[#20211F]/25 bg-[#F4EFE5]/60 px-4 py-2.5 text-xs font-semibold text-[#20211F] hover:border-[#9E3024] transition-colors cursor-pointer">
                        {uploadingProfileImage ? (
                          <Loader2 className="h-4 w-4 animate-spin text-[#20211F]" />
                        ) : (
                          <Upload className="h-4 w-4 text-[#9E3024]" />
                        )}
                        <span>
                          {uploadingProfileImage
                            ? "Uploading logo..."
                            : profileImage?.url
                            ? "Change Logo"
                            : "Upload Business Logo"}
                        </span>
                        <input
                          type="file"
                          accept=".jpg,.jpeg,.png,.webp"
                          onChange={handleProfileImageUpload}
                          className="hidden"
                        />
                      </label>
                    </div>
                    <p className="text-[11px] text-[#20211F]/55">
                      Square avatar on Home Page &amp; Profile (JPG, PNG, WEBP · Max 5 MB).
                    </p>
                    {fieldErrors.profileImage && (
                      <p className="text-xs text-red-600">{fieldErrors.profileImage}</p>
                    )}
                  </div>

                  <div className="space-y-2">
                    <label className="block text-xs font-semibold text-[#20211F]">
                      Studio Banner Image{" "}
                      <span className="text-[11px] font-normal text-[#20211F]/55">(Optional)</span>
                    </label>
                    <div className="flex flex-wrap items-center gap-3">
                      {bannerImage?.url ? (
                        <div className="relative h-16 w-28 overflow-hidden rounded-xl border border-[#DDD5C8] bg-[#F4EFE5] shrink-0">
                          <img
                            src={bannerImage.url}
                            alt="Banner preview"
                            className="h-full w-full object-cover"
                          />
                          <button
                            type="button"
                            onClick={() => setBannerImage(null)}
                            aria-label="Remove banner image"
                            className="absolute top-1 right-1 rounded-md bg-white/90 p-0.5 text-red-600 shadow-xs hover:bg-red-600 hover:text-white transition-colors cursor-pointer"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      ) : null}

                      <label className="inline-flex items-center gap-2 rounded-xl border border-dashed border-[#20211F]/25 bg-[#F4EFE5]/60 px-4 py-2.5 text-xs font-semibold text-[#20211F] hover:border-[#9E3024] transition-colors cursor-pointer">
                        {uploadingBannerImage ? (
                          <Loader2 className="h-4 w-4 animate-spin text-[#20211F]" />
                        ) : (
                          <ImagePlus className="h-4 w-4 text-[#9E3024]" />
                        )}
                        <span>
                          {uploadingBannerImage
                            ? "Uploading banner..."
                            : bannerImage?.url
                            ? "Change Banner"
                            : "Upload Studio Banner"}
                        </span>
                        <input
                          type="file"
                          accept=".jpg,.jpeg,.png,.webp"
                          onChange={handleBannerImageUpload}
                          className="hidden"
                        />
                      </label>
                    </div>
                    <p className="text-[11px] text-[#20211F]/55">
                      Wide cover banner shown at the top of your profile &amp; card.
                    </p>
                    {fieldErrors.bannerImage && (
                      <p className="text-xs text-red-600">{fieldErrors.bannerImage}</p>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* STEP 2: Business Details & KYC */}
            {!isReviewing && currentStep === 2 && (
              <div className="space-y-6">
                <div className="space-y-1.5">
                  <label htmlFor="business-details" className="block text-xs font-semibold text-[#20211F]">
                    Business Details <span className="text-red-500">*</span>
                  </label>
                  <textarea
                    id="business-details"
                    rows={3}
                    value={businessDetails}
                    onChange={(e) => {
                      setBusinessDetails(e.target.value);
                      clearFieldError("businessDetails");
                    }}
                    placeholder="Enter your studio/business name, experience, and specialization..."
                    className={`w-full rounded-xl border p-3.5 text-sm text-[#20211F] bg-[#F4EFE5]/50 placeholder:text-[#20211F]/35 outline-none transition-all ${
                      fieldErrors.businessDetails
                        ? "border-red-400 bg-white focus:border-red-500 focus:ring-3 focus:ring-red-100"
                        : "border-[#DDD5C8] focus:border-[#9E3024] focus:bg-white focus:ring-3 focus:ring-[#9E3024]/15"
                    }`}
                  />
                  {fieldErrors.businessDetails && (
                    <p className="text-xs text-red-600">{fieldErrors.businessDetails}</p>
                  )}
                </div>

                {/* KYC Identification Numbers */}
                <div className="grid gap-4 sm:grid-cols-3">
                  <div className="space-y-1.5">
                    <label htmlFor="pan-number" className="block text-xs font-semibold text-[#20211F]">
                      PAN Number <span className="text-[11px] font-normal text-[#20211F]/55">(Optional)</span>
                    </label>
                    <input
                      id="pan-number"
                      type="text"
                      maxLength={10}
                      value={panNumber}
                      onChange={(e) => {
                        setPanNumber(e.target.value.toUpperCase());
                        clearFieldError("panNumber");
                      }}
                      placeholder="ABCDE1234F"
                      className={`${inputClass(Boolean(fieldErrors.panNumber))} uppercase font-mono`}
                    />
                    {fieldErrors.panNumber && (
                      <p className="text-xs text-red-600">{fieldErrors.panNumber}</p>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="aadhaar-number" className="block text-xs font-semibold text-[#20211F]">
                      Aadhaar Number <span className="text-[11px] font-normal text-[#20211F]/55">(Optional)</span>
                    </label>
                    <input
                      id="aadhaar-number"
                      type="text"
                      inputMode="numeric"
                      maxLength={12}
                      value={aadhaarNumber}
                      onChange={(e) => {
                        setAadhaarNumber(e.target.value.replace(/\D/g, ""));
                        clearFieldError("aadhaarNumber");
                      }}
                      placeholder="12-digit Aadhaar"
                      className={`${inputClass(Boolean(fieldErrors.aadhaarNumber))} font-mono`}
                    />
                    {fieldErrors.aadhaarNumber && (
                      <p className="text-xs text-red-600">{fieldErrors.aadhaarNumber}</p>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="gst-number" className="block text-xs font-semibold text-[#20211F]">
                      GST Number <span className="text-[11px] font-normal text-[#20211F]/55">(Optional)</span>
                    </label>
                    <input
                      id="gst-number"
                      type="text"
                      maxLength={15}
                      value={gstNumber}
                      onChange={(e) => {
                        setGstNumber(e.target.value.toUpperCase());
                        clearFieldError("gstNumber");
                      }}
                      placeholder="15-char GSTIN"
                      className={`${inputClass(Boolean(fieldErrors.gstNumber))} uppercase font-mono`}
                    />
                    {fieldErrors.gstNumber && (
                      <p className="text-xs text-red-600">{fieldErrors.gstNumber}</p>
                    )}
                  </div>
                </div>

                {/* KYC Document Uploads */}
                <div className="grid gap-4 sm:grid-cols-3">
                  {[
                    {
                      key: "panDoc",
                      label: "PAN Card",
                      required: false,
                      doc: panDoc,
                      setter: setPanDoc,
                    },
                    {
                      key: "aadhaarDoc",
                      label: "Aadhaar Card",
                      required: false,
                      doc: aadhaarDoc,
                      setter: setAadhaarDoc,
                    },
                    {
                      key: "gstDoc",
                      label: "GST Certificate",
                      required: false,
                      doc: gstDoc,
                      setter: setGstDoc,
                    },
                  ].map((item) => {
                    const isUploading = uploadingDocKey === item.key;
                    const err = fieldErrors[item.key];
                    return (
                      <div
                        key={item.key}
                        className={`rounded-xl border p-4 space-y-2.5 bg-[#F4EFE5]/50 ${
                          err ? "border-red-300 bg-red-50/30" : "border-[#20211F]/12"
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold text-[#20211F]">
                            {item.label}{" "}
                            {item.required ? (
                              <span className="text-red-500">*</span>
                            ) : (
                              <span className="text-[11px] font-normal text-[#20211F]/55">(Optional)</span>
                            )}
                          </span>
                          {item.doc?.url && (
                            <FileCheck2 className="h-4 w-4 text-emerald-600 shrink-0" />
                          )}
                        </div>

                        <p className="text-[11px] text-[#20211F]/60">
                          PDF, JPG, PNG · Max 5 MB
                        </p>

                        <label className="flex items-center justify-center gap-2 rounded-lg border border-dashed border-[#20211F]/25 bg-white px-3 py-2.5 text-xs font-semibold text-[#20211F] hover:border-[#9E3024] transition-colors cursor-pointer">
                          {isUploading ? (
                            <>
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              Uploading...
                            </>
                          ) : (
                            <>
                              <Upload className="h-3.5 w-3.5" />
                              {item.doc?.url ? "Replace File" : "Upload File"}
                            </>
                          )}
                          <input
                            type="file"
                            accept=".pdf,.jpg,.jpeg,.png"
                            onChange={(e) => handleKycUpload(item.key, item.setter, e)}
                            className="hidden"
                          />
                        </label>

                        {item.doc?.url && (
                          <div className="flex items-center justify-between gap-2 rounded-lg bg-emerald-50 border border-emerald-200 px-2.5 py-1.5 text-[11px] text-emerald-800">
                            <span className="truncate font-medium">
                              {item.doc.name} ({formatBytes(item.doc.size)})
                            </span>
                            <button
                              type="button"
                              onClick={() => item.setter(null)}
                              aria-label={`Remove ${item.label}`}
                              className="text-emerald-700 hover:text-red-600 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        )}

                        {err && <p className="text-[11px] text-red-600">{err}</p>}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* STEP 3: Bank Account Linking */}
            {!isReviewing && currentStep === 3 && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#20211F]/12 bg-[#F4EFE5]/70 p-4">
                  <div className="flex items-center gap-2.5">
                    <ShieldCheck className="h-5 w-5 text-[#9E3024]" />
                    <div>
                      <p className="text-xs font-semibold text-[#20211F]">
                        Secure Bank Account Linking{" "}
                        <span className="text-[11px] font-normal text-[#20211F]/55">(Optional)</span>
                      </p>
                      <p className="text-[11px] text-[#20211F]/65">
                        Optional during registration. Used for verified booking settlements.
                      </p>
                    </div>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold border ${
                      bankVerificationStatus === "Not Linked"
                        ? "bg-white border-[#DDD5C8] text-[#20211F]/70"
                        : "bg-emerald-50 border-emerald-200 text-emerald-700"
                    }`}
                  >
                    {bankVerificationStatus === "Not Linked" ? (
                      <Clock className="h-3 w-3" />
                    ) : (
                      <CheckCircle2 className="h-3 w-3" />
                    )}
                    {bankVerificationStatus}
                  </span>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <label htmlFor="bank-holder" className="block text-xs font-semibold text-[#20211F]">
                      Account Holder Name <span className="text-[11px] font-normal text-[#20211F]/55">(Optional)</span>
                    </label>
                    <input
                      id="bank-holder"
                      type="text"
                      value={bankAccountName}
                      onChange={(e) =>
                        handleBankFieldChange(setBankAccountName, "bankAccountName", e.target.value)
                      }
                      placeholder="As per bank passbook"
                      className={inputClass(Boolean(fieldErrors.bankAccountName))}
                    />
                    {fieldErrors.bankAccountName && (
                      <p className="text-xs text-red-600">{fieldErrors.bankAccountName}</p>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="bank-name" className="block text-xs font-semibold text-[#20211F]">
                      Bank Name <span className="text-[11px] font-normal text-[#20211F]/55">(Optional)</span>
                    </label>
                    <input
                      id="bank-name"
                      type="text"
                      value={bankName}
                      onChange={(e) =>
                        handleBankFieldChange(setBankName, "bankName", e.target.value)
                      }
                      placeholder="e.g., State Bank of India"
                      className={inputClass(Boolean(fieldErrors.bankName))}
                    />
                    {fieldErrors.bankName && (
                      <p className="text-xs text-red-600">{fieldErrors.bankName}</p>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="bank-account" className="block text-xs font-semibold text-[#20211F]">
                      Account Number <span className="text-[11px] font-normal text-[#20211F]/55">(Optional)</span>
                    </label>
                    <input
                      id="bank-account"
                      type="text"
                      inputMode="numeric"
                      value={bankAccountNumber}
                      onChange={(e) =>
                        handleBankFieldChange(
                          setBankAccountNumber,
                          "bankAccountNumber",
                          e.target.value
                        )
                      }
                      placeholder="9 to 18 digit account number"
                      className={inputClass(Boolean(fieldErrors.bankAccountNumber))}
                    />
                    {fieldErrors.bankAccountNumber && (
                      <p className="text-xs text-red-600">{fieldErrors.bankAccountNumber}</p>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="bank-ifsc" className="block text-xs font-semibold text-[#20211F]">
                      IFSC Code <span className="text-[11px] font-normal text-[#20211F]/55">(Optional)</span>
                    </label>
                    <input
                      id="bank-ifsc"
                      type="text"
                      maxLength={11}
                      value={ifscCode}
                      onChange={(e) =>
                        handleBankFieldChange(
                          setIfscCode,
                          "ifscCode",
                          e.target.value.toUpperCase()
                        )
                      }
                      placeholder="e.g., SBIN0001234"
                      className={`${inputClass(Boolean(fieldErrors.ifscCode))} uppercase font-mono`}
                    />
                    {fieldErrors.ifscCode && (
                      <p className="text-xs text-red-600">{fieldErrors.ifscCode}</p>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <button
                    type="button"
                    onClick={handleLinkBankAccount}
                    className="inline-flex items-center gap-2 rounded-xl border border-[#20211F] bg-white px-4 py-2 text-xs font-semibold text-[#20211F] hover:bg-[#20211F] hover:text-white transition-colors cursor-pointer"
                  >
                    <Landmark className="h-3.5 w-3.5" />
                    {bankVerificationStatus === "Not Linked"
                      ? "Link Bank Account (Optional)"
                      : "Re-verify Bank Account"}
                  </button>
                  {fieldErrors.bankLink && (
                    <p className="text-xs text-red-600">{fieldErrors.bankLink}</p>
                  )}
                </div>
              </div>
            )}

            {/* STEP 4: Service Location */}
            {!isReviewing && currentStep === 4 && (
              <div className="grid gap-5 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label htmlFor="base-location" className="block text-xs font-semibold text-[#20211F]">
                    Base Location <span className="text-red-500">*</span>
                  </label>
                  <input
                    id="base-location"
                    type="text"
                    value={baseLocation}
                    onChange={(e) => {
                      setBaseLocation(e.target.value);
                      clearFieldError("baseLocation");
                    }}
                    placeholder="e.g., Anna Nagar, Chennai"
                    className={inputClass(Boolean(fieldErrors.baseLocation))}
                  />
                  {fieldErrors.baseLocation && (
                    <p className="text-xs text-red-600">{fieldErrors.baseLocation}</p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="service-radius" className="block text-xs font-semibold text-[#20211F]">
                    Service Radius (KM) <span className="text-red-500">*</span>
                  </label>
                  <input
                    id="service-radius"
                    type="number"
                    min={1}
                    max={500}
                    value={serviceRadiusKm}
                    onChange={(e) => {
                      setServiceRadiusKm(e.target.value);
                      clearFieldError("serviceRadiusKm");
                    }}
                    placeholder="25"
                    className={inputClass(Boolean(fieldErrors.serviceRadiusKm))}
                  />
                  <p className="text-[11px] text-[#20211F]/55">
                    Coverage area around your base location (1 – 500 KM).
                  </p>
                  {fieldErrors.serviceRadiusKm && (
                    <p className="text-xs text-red-600">{fieldErrors.serviceRadiusKm}</p>
                  )}
                </div>
              </div>
            )}

            {/* STEP 5: Portfolio Details */}
            {!isReviewing && currentStep === 5 && (
              <div className="space-y-6">
                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-[#20211F]">
                    Select Portfolio Categories <span className="text-red-500">*</span>
                  </label>
                  <p className="text-[11px] text-[#20211F]/60">
                    Click each category you offer, then upload decoration images for that category below.
                  </p>
                  {categoriesLoading && availablePortfolioCategories.length === 0 ? (
                    <div className="flex items-center gap-2 rounded-xl border border-[#DDD5C8] bg-[#F4EFE5]/50 px-4 py-4 text-xs text-[#20211F]/70">
                      <Loader2 className="h-4 w-4 animate-spin text-[#9E3024]" />
                      <span>Loading active categories...</span>
                    </div>
                  ) : categoriesError && availablePortfolioCategories.length === 0 ? (
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
                      <span>{categoriesError}</span>
                      <button
                        type="button"
                        onClick={() => refreshStore()}
                        className="rounded-lg border border-red-300 bg-white px-3 py-1 text-xs font-semibold text-red-700 hover:bg-red-100 cursor-pointer"
                      >
                        Retry
                      </button>
                    </div>
                  ) : availablePortfolioCategories.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-[#DDD5C8] bg-[#F4EFE5]/50 px-4 py-4 text-xs text-[#20211F]/70">
                      No active categories are currently available. Please contact an administrator to add or activate categories.
                    </div>
                  ) : (
                    <div className="grid gap-3 sm:grid-cols-2">
                      {availablePortfolioCategories.map((tag) => {
                        const selected = portfolioTags.includes(tag);
                        const count = Array.isArray(categoryPhotosMap[tag])
                          ? categoryPhotosMap[tag].length
                          : 0;
                        return (
                          <button
                            key={tag}
                            type="button"
                            onClick={() => togglePortfolioTag(tag)}
                            className={`flex items-center justify-between rounded-xl border px-4 py-3 text-left text-xs font-semibold transition-all cursor-pointer ${
                              selected
                                ? "border-[#20211F] bg-[#9E3024] text-white"
                                : "border-[#DDD5C8] bg-[#F4EFE5]/50 text-[#20211F] hover:border-[#9E3024]"
                            }`}
                          >
                            <span>
                              {tag}
                              {selected && count > 0 ? ` (${count})` : ""}
                            </span>
                            {selected && <Check className="h-4 w-4 text-[#9E3024]" />}
                          </button>
                        );
                      })}
                    </div>
                  )}
                  {fieldErrors.portfolioTags && (
                    <p className="text-xs text-red-600">{fieldErrors.portfolioTags}</p>
                  )}
                </div>

                {portfolioTags.length > 0 && (
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center gap-2 border-b border-[#DDD5C8] pb-3">
                      {portfolioTags.map((tag) => {
                        const isActive = (activePortfolioTag || portfolioTags[0]) === tag;
                        const count = Array.isArray(categoryPhotosMap[tag])
                          ? categoryPhotosMap[tag].length
                          : 0;
                        return (
                          <button
                            key={tag}
                            type="button"
                            onClick={() => setActivePortfolioTag(tag)}
                            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                              isActive
                                ? "bg-[#9E3024] text-white"
                                : "border border-[#DDD5C8] bg-[#F4EFE5] text-[#20211F] hover:border-[#9E3024]"
                            }`}
                          >
                            {tag} ({count})
                          </button>
                        );
                      })}
                    </div>

                    {(() => {
                      const currentTag = portfolioTags.includes(activePortfolioTag)
                        ? activePortfolioTag
                        : portfolioTags[0];
                      const currentList = Array.isArray(categoryPhotosMap[currentTag])
                        ? categoryPhotosMap[currentTag]
                        : [];
                      const isUploadingThis = uploadingCategoryTag === currentTag;

                      return (
                        <div className="space-y-3">
                          <div className="flex items-center justify-between">
                            <label className="block text-xs font-semibold text-[#20211F]">
                              Upload {currentTag} Photos <span className="text-red-500">*</span>
                            </label>
                            <span className="text-[11px] text-[#20211F]/60">
                              JPG, PNG, WEBP · Max 5 MB per image
                            </span>
                          </div>

                          <label className="flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-[#DDD5C8] bg-[#F4EFE5]/50 p-6 text-center hover:border-[#9E3024] transition-colors cursor-pointer">
                            {isUploadingThis ? (
                              <Loader2 className="h-6 w-6 animate-spin text-[#20211F]" />
                            ) : (
                              <ImagePlus className="h-6 w-6 text-[#20211F]/65" />
                            )}
                            <span className="text-xs font-semibold text-[#20211F]">
                              {isUploadingThis
                                ? `Uploading ${currentTag} images...`
                                : `Click to upload ${currentTag} images`}
                            </span>
                            <input
                              type="file"
                              multiple
                              accept=".jpg,.jpeg,.png,.webp"
                              onChange={(e) => handleCategoryPortfolioUpload(currentTag, e)}
                              className="hidden"
                            />
                          </label>

                          {currentList.length > 0 && (
                            <div className="space-y-2 pt-1">
                              <p className="text-[11px] font-medium text-[#20211F]/70">
                                Click <strong>Set Featured</strong> to mark a photo as your Featured Portfolio Image:
                              </p>
                              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                                {currentList.map((img, idx) => {
                                  const isFeatured = featuredPortfolioImage === img.url;
                                  return (
                                    <div
                                      key={`${img.url}-${idx}`}
                                      className={`group relative overflow-hidden rounded-xl border bg-[#F4EFE5] transition-all ${
                                        isFeatured
                                          ? "border-[#9E3024] ring-2 ring-[#D99A28]/30"
                                          : "border-[#20211F]/12"
                                      }`}
                                    >
                                      <img
                                        src={img.url}
                                        alt={img.name}
                                        className="h-24 w-full object-cover"
                                      />
                                      <button
                                        type="button"
                                        onClick={() => setFeaturedPortfolioImage(img.url)}
                                        className={`absolute top-1.5 left-1.5 inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[10px] font-semibold shadow-xs transition-colors cursor-pointer ${
                                          isFeatured
                                            ? "bg-[#9E3024] text-white"
                                            : "bg-white/90 text-[#20211F] hover:bg-[#9E3024] hover:text-white"
                                        }`}
                                      >
                                        <Star
                                          className={`h-3 w-3 ${isFeatured ? "fill-white" : ""}`}
                                        />
                                        {isFeatured ? "Featured" : "Set Featured"}
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => handleRemoveCategoryImage(currentTag, idx)}
                                        aria-label={`Remove ${img.name}`}
                                        className="absolute top-1.5 right-1.5 rounded-lg bg-white/90 p-1 text-red-600 shadow-xs hover:bg-red-600 hover:text-white transition-colors cursor-pointer"
                                      >
                                        <Trash2 className="h-3.5 w-3.5" />
                                      </button>
                                      <p className="truncate px-2 py-1 text-[10px] text-[#20211F]/75">
                                        {img.name}
                                      </p>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })()}
                  </div>
                )}

                {fieldErrors.portfolioImages && (
                  <p className="text-xs text-red-600">{fieldErrors.portfolioImages}</p>
                )}
              </div>
            )}

            {/* FINAL REVIEW (Formal Application Sheet with Underlined Rows) */}
            {isReviewing && (
              <div className="space-y-6">
                {/* Top Review Header with Edit Button */}
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-3">
                  <div className="flex items-start gap-2.5 text-xs text-amber-900">
                    <Clock className="h-4 w-4 shrink-0 mt-0.5 text-amber-700" />
                    <span>
                      Verify all entered details below. Status will be set to{" "}
                      <strong>Pending</strong> for Admin KYC approval.
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleStepClick(1)}
                    className="rounded-lg border border-[#20211F]/25 bg-white px-3.5 py-1.5 text-xs font-semibold text-[#20211F] hover:bg-[#20211F] hover:text-white transition-colors cursor-pointer"
                  >
                    Edit
                  </button>
                </div>

                {/* 1. Basic Details */}
                <div className="space-y-3">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#20211F] border-b border-[#DDD5C8] pb-1.5">
                    1. Basic Details
                  </h3>
                  <div className="space-y-2.5 text-xs">
                    <div className="grid grid-cols-[140px_1fr] sm:grid-cols-[180px_1fr] items-baseline gap-3">
                      <span className="font-medium text-[#20211F]/70">Full Name :</span>
                      <span className="border-b border-[#20211F]/25 pb-1 font-semibold text-[#20211F]">
                        {fullName}
                      </span>
                    </div>
                    <div className="grid grid-cols-[140px_1fr] sm:grid-cols-[180px_1fr] items-baseline gap-3">
                      <span className="font-medium text-[#20211F]/70">Email Address :</span>
                      <span className="border-b border-[#20211F]/25 pb-1 font-semibold text-[#20211F] break-all">
                        {email}
                      </span>
                    </div>
                    <div className="grid grid-cols-[140px_1fr] sm:grid-cols-[180px_1fr] items-baseline gap-3">
                      <span className="font-medium text-[#20211F]/70">Mobile Number :</span>
                      <span className="border-b border-[#20211F]/25 pb-1 font-semibold text-[#20211F]">
                        {mobileNumber}
                      </span>
                    </div>
                    <div className="grid grid-cols-[140px_1fr] sm:grid-cols-[180px_1fr] items-center gap-3">
                      <span className="font-medium text-[#20211F]/70">Password :</span>
                      <div className="flex items-center justify-between border-b border-[#20211F]/25 pb-1">
                        <span className="font-mono font-semibold text-[#20211F] tracking-wider">
                          {showReviewPassword ? password : "•".repeat(Math.max(8, password.length))}
                        </span>
                        <button
                          type="button"
                          onClick={() => setShowReviewPassword((prev) => !prev)}
                          aria-label={showReviewPassword ? "Hide password" : "Show password"}
                          className="text-[#20211F]/55 hover:text-[#20211F] transition-colors cursor-pointer"
                        >
                          {showReviewPassword ? (
                            <EyeOff className="h-3.5 w-3.5" />
                          ) : (
                            <Eye className="h-3.5 w-3.5" />
                          )}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                {/* 2. Business Details & KYC */}
                <div className="space-y-3">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#20211F] border-b border-[#DDD5C8] pb-1.5">
                    2. Business Details &amp; KYC
                  </h3>
                  <div className="space-y-2.5 text-xs">
                    <div className="grid grid-cols-[140px_1fr] sm:grid-cols-[180px_1fr] items-baseline gap-3">
                      <span className="font-medium text-[#20211F]/70">Business Details :</span>
                      <span className="border-b border-[#20211F]/25 pb-1 text-[#20211F] leading-relaxed">
                        {businessDetails}
                      </span>
                    </div>
                    <div className="grid grid-cols-[140px_1fr] sm:grid-cols-[180px_1fr] items-baseline gap-3">
                      <span className="font-medium text-[#20211F]/70">PAN Number :</span>
                      <span className="border-b border-[#20211F]/25 pb-1 font-mono font-semibold text-[#20211F]">
                        {panNumber || "Not Provided"}
                        {panDoc?.name && (
                          <span className="font-sans font-normal text-emerald-700">
                            {" "}
                            ({panDoc.name})
                          </span>
                        )}
                      </span>
                    </div>
                    <div className="grid grid-cols-[140px_1fr] sm:grid-cols-[180px_1fr] items-baseline gap-3">
                      <span className="font-medium text-[#20211F]/70">Aadhaar Number :</span>
                      <span className="border-b border-[#20211F]/25 pb-1 font-mono font-semibold text-[#20211F]">
                        {aadhaarNumber ? maskAadhaar(aadhaarNumber) : "Not Provided"}
                        {aadhaarDoc?.name && (
                          <span className="font-sans font-normal text-emerald-700">
                            {" "}
                            ({aadhaarDoc.name})
                          </span>
                        )}
                      </span>
                    </div>
                    <div className="grid grid-cols-[140px_1fr] sm:grid-cols-[180px_1fr] items-baseline gap-3">
                      <span className="font-medium text-[#20211F]/70">GST Number :</span>
                      <span className="border-b border-[#20211F]/25 pb-1 font-mono font-semibold text-[#20211F]">
                        {gstNumber || "Not Provided"}
                        {gstDoc?.name && (
                          <span className="font-sans font-normal text-emerald-700">
                            {" "}
                            ({gstDoc.name})
                          </span>
                        )}
                      </span>
                    </div>
                  </div>
                </div>

                {/* 3. Bank Account Linking */}
                <div className="space-y-3">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#20211F] border-b border-[#DDD5C8] pb-1.5">
                    3. Bank Account Linking
                  </h3>
                  <div className="space-y-2.5 text-xs">
                    <div className="grid grid-cols-[140px_1fr] sm:grid-cols-[180px_1fr] items-baseline gap-3">
                      <span className="font-medium text-[#20211F]/70">Account Holder :</span>
                      <span className="border-b border-[#20211F]/25 pb-1 font-semibold text-[#20211F]">
                        {bankAccountName || "Not Provided"}
                      </span>
                    </div>
                    <div className="grid grid-cols-[140px_1fr] sm:grid-cols-[180px_1fr] items-baseline gap-3">
                      <span className="font-medium text-[#20211F]/70">Bank Name :</span>
                      <span className="border-b border-[#20211F]/25 pb-1 font-semibold text-[#20211F]">
                        {bankName || "Not Provided"}
                      </span>
                    </div>
                    <div className="grid grid-cols-[140px_1fr] sm:grid-cols-[180px_1fr] items-baseline gap-3">
                      <span className="font-medium text-[#20211F]/70">Account &amp; IFSC :</span>
                      <span className="border-b border-[#20211F]/25 pb-1 font-mono font-semibold text-[#20211F]">
                        {bankAccountNumber || ifscCode
                          ? `${bankAccountNumber ? maskAccountNumber(bankAccountNumber) : "Not Provided"} · ${ifscCode || "Not Provided"}`
                          : "Not Provided"}
                      </span>
                    </div>
                    <div className="grid grid-cols-[140px_1fr] sm:grid-cols-[180px_1fr] items-baseline gap-3">
                      <span className="font-medium text-[#20211F]/70">Verification Status :</span>
                      <span
                        className={`border-b border-[#20211F]/25 pb-1 font-semibold ${
                          bankVerificationStatus === "Not Linked"
                            ? "text-[#20211F]/60"
                            : "text-emerald-700"
                        }`}
                      >
                        {bankVerificationStatus}
                      </span>
                    </div>
                  </div>
                </div>

                {/* 4. Service Location & 5. Portfolio */}
                <div className="space-y-3">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#20211F] border-b border-[#DDD5C8] pb-1.5">
                    4. Service Location &amp; 5. Portfolio
                  </h3>
                  <div className="space-y-2.5 text-xs">
                    <div className="grid grid-cols-[140px_1fr] sm:grid-cols-[180px_1fr] items-baseline gap-3">
                      <span className="font-medium text-[#20211F]/70">Base Location :</span>
                      <span className="border-b border-[#20211F]/25 pb-1 font-semibold text-[#20211F]">
                        {baseLocation}
                      </span>
                    </div>
                    <div className="grid grid-cols-[140px_1fr] sm:grid-cols-[180px_1fr] items-baseline gap-3">
                      <span className="font-medium text-[#20211F]/70">Service Radius :</span>
                      <span className="border-b border-[#20211F]/25 pb-1 font-semibold text-[#20211F]">
                        {serviceRadiusKm} KM
                      </span>
                    </div>
                    <div className="grid grid-cols-[140px_1fr] sm:grid-cols-[180px_1fr] items-baseline gap-3">
                      <span className="font-medium text-[#20211F]/70">Portfolio Tags :</span>
                      <span className="border-b border-[#20211F]/25 pb-1 font-semibold text-[#20211F]">
                        {portfolioTags.join(", ")}
                      </span>
                    </div>
                    <div className="grid grid-cols-[140px_1fr] sm:grid-cols-[180px_1fr] items-start gap-3 pt-1">
                      <span className="font-medium text-[#20211F]/70">
                        Portfolio Images :
                      </span>
                      <div className="space-y-3">
                        {portfolioTags.map((tag) => {
                          const list = Array.isArray(categoryPhotosMap[tag])
                            ? categoryPhotosMap[tag]
                            : [];
                          if (list.length === 0) return null;
                          return (
                            <div key={tag} className="space-y-1.5">
                              <p className="text-[11px] font-semibold text-[#20211F]">{tag}</p>
                              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5">
                                {list.map((img, idx) => {
                                  const isFeatured = featuredPortfolioImage === img.url;
                                  return (
                                    <div
                                      key={`${img.url}-${idx}`}
                                      className={`relative overflow-hidden rounded-lg border bg-[#F4EFE5] ${
                                        isFeatured
                                          ? "border-[#9E3024] ring-1 ring-[#D99A28]"
                                          : "border-[#DDD5C8]"
                                      }`}
                                    >
                                      <img
                                        src={img.url}
                                        alt={img.name}
                                        className="h-14 w-full object-cover"
                                      />
                                      {isFeatured && (
                                        <span className="absolute bottom-0.5 left-0.5 rounded bg-[#9E3024] px-1 py-0.5 text-[8px] font-bold text-white">
                                          Featured
                                        </span>
                                      )}
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Navigation Buttons */}
            <div className="flex items-center justify-between border-t border-[#DDD5C8] pt-5">
              {currentStep > 1 || isReviewing ? (
                <button
                  type="button"
                  onClick={handlePrevious}
                  disabled={submitting}
                  className="rounded-xl border border-[#DDD5C8] bg-white px-5 py-2.5 text-xs font-semibold text-[#20211F] hover:bg-[#F4EFE5] disabled:opacity-50 transition-colors cursor-pointer"
                >
                  Previous
                </button>
              ) : (
                <div />
              )}

              {!isReviewing ? (
                <button
                  type="button"
                  onClick={handleNext}
                  disabled={
                    Boolean(uploadingDocKey) ||
                    uploadingPortfolio ||
                    uploadingProfileImage ||
                    uploadingBannerImage
                  }
                  className="rounded-xl bg-[#9E3024] px-6 py-2.5 text-xs font-semibold text-white hover:bg-[#80251C] disabled:opacity-60 transition-colors cursor-pointer"
                >
                  {currentStep === 5 ? "Save & Review" : "Save & Next"}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleSubmitRegistration}
                  disabled={submitting}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#9E3024] px-6 py-2.5 text-xs font-semibold text-white shadow-xs hover:brightness-105 disabled:opacity-60 transition-all cursor-pointer"
                >
                  {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  {submitting ? "Submitting Registration..." : "Submit Registration"}
                </button>
              )}
            </div>
          </div>
        </div>
    </div>
  );

  if (embedded) {
    return formFlowContent;
  }

  return (
    <div className="relative min-h-screen bg-[#F4EFE5] text-[#20211F] px-4 py-6 sm:px-6 sm:py-8 overflow-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-28 -right-28 h-80 w-80 rounded-full bg-[#9E3024]/8 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-28 -left-28 h-80 w-80 rounded-full bg-[#20211F]/6 blur-3xl"
      />

      <header className="relative z-10 mx-auto max-w-4xl mb-6 flex items-center justify-between">
        <Link
          to={isAdminMode ? "/admin" : "/login"}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#20211F]/80 hover:text-[#9E3024] transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          {isAdminMode ? "Back to Admin Dashboard" : "Back to Sign In"}
        </Link>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#20211F]/12 bg-white px-3 py-1 text-[11px] font-semibold text-[#20211F]/75 shadow-2xs">
          <ShieldCheck className="h-3.5 w-3.5 text-[#9E3024]" />
          {isAdminMode ? "Admin · Create Decorator" : "Partner KYC Onboarding"}
        </span>
      </header>

      <main>{formFlowContent}</main>
    </div>
  );
}
