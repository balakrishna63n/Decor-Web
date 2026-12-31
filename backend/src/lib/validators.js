import { z } from "zod";
import { AppError } from "./errors.js";

const optStr = (max = 500) => z.string().trim().max(max).optional();
const optNullableNum = () =>
  z
    .preprocess((v) => {
      if (v === "" || v === null || v === undefined) return undefined;
      const n = Number(v);
      return Number.isFinite(n) ? n : v;
    }, z.number().finite().optional());
const optNonNegNum = () =>
  z
    .preprocess((v) => {
      if (v === "" || v === null || v === undefined) return undefined;
      const n = Number(v);
      return Number.isFinite(n) ? n : v;
    }, z.number().finite().min(0).optional());

const addonItemSchema = z
  .object({
    id: optStr(120),
    name: optStr(200),
    title: optStr(200),
    price: z.preprocess((v) => Number(v), z.number().finite().min(0)),
  })
  .strip();

// BUG-09: Categories
export const categoryCreateSchema = z
  .object({
    id: optStr(120),
    label: z.string().trim().min(1, "Category label is required.").max(120),
    slug: optStr(120),
    image: optStr(25 * 1024 * 1024),
    active: z.boolean().optional(),
  })
  .strip();

export const categoryUpdateSchema = z
  .object({
    label: z.string().trim().min(1, "Category label is required.").max(120).optional(),
    slug: z.string().trim().min(1, "Valid category slug is required.").max(120).optional(),
    image: optStr(25 * 1024 * 1024),
    active: z.boolean().optional(),
  })
  .strip();

// BUG-09: Decorator onboarding (matches DecoratorRegistrationPage fields; strips status/active/reviewNote/role/password)
export const decoratorOnboardingSchema = z
  .object({
    fullName: optStr(200),
    ownerName: optStr(200),
    studioName: optStr(200),
    phone: optStr(30),
    mobileNumber: optStr(30),
    businessDetails: optStr(3000),
    gst: optStr(40),
    pan: optStr(20),
    aadhaar: optStr(20),
    gstCertFile: optStr(260),
    gstCertData: optStr(25 * 1024 * 1024),
    panCardFile: optStr(260),
    panCardData: optStr(25 * 1024 * 1024),
    aadhaarCardFile: optStr(260),
    aadhaarCardData: optStr(25 * 1024 * 1024),
    bankAccountName: optStr(200),
    bankName: optStr(200),
    bankAccountNumber: optStr(40),
    ifsc: optStr(20),
    bankVerificationStatus: optStr(60),
    city: optStr(120),
    baseLocation: optStr(200),
    serviceRadiusKm: optNonNegNum(),
    portfolioTags: z.array(z.string().trim().max(100)).max(30).optional(),
    profileImage: optStr(25 * 1024 * 1024),
    bannerImage: optStr(25 * 1024 * 1024),
    featuredPortfolioImage: optStr(25 * 1024 * 1024),
    previousPhotos: z.array(z.string().max(25 * 1024 * 1024)).max(50).optional(),
    categoryPhotos: z
      .record(z.string().max(120), z.array(z.string().max(25 * 1024 * 1024)).max(30))
      .optional(),
  })
  .strip();

// BUG-09: Packages (never allows overwriting decoratorId, _id, id, createdAt)
export const packageCreateSchema = z
  .object({
    title: z.string().trim().min(1, "Package title is required.").max(200),
    category: z.string().trim().min(1, "Package category is required.").max(120),
    price: z.preprocess(
      (v) => Number(v),
      z.number().finite().min(0, "Price must be zero or greater.")
    ),
    location: optStr(200),
    description: optStr(3000),
    decoratorName: optStr(200),
    image: optStr(25 * 1024 * 1024),
    photos: z.array(z.string().max(25 * 1024 * 1024)).max(20).optional(),
    includes: z.array(z.string().trim().max(300)).max(40).optional(),
    additionalServices: z.array(addonItemSchema).max(40).optional(),
    transportFee: optNonNegNum(),
    rating: z
      .preprocess((v) => (v === "" || v === null || v === undefined ? undefined : Number(v)), z.number().min(0).max(5).optional()),
    active: z.boolean().optional(),
  })
  .strip();

export const packageUpdateSchema = packageCreateSchema.partial().strip();

// BUG-09 / BUG-05: Booking mutation schemas
export const bookingCheckinSchema = z
  .object({
    note: optStr(500),
    lat: optNullableNum(),
    lng: optNullableNum(),
    address: optStr(300),
  })
  .strip();

export const bookingEventPhotoSchema = z
  .object({
    url: optStr(25 * 1024 * 1024),
    imageUrl: optStr(25 * 1024 * 1024),
    photo: optStr(25 * 1024 * 1024),
    label: optStr(120),
    caption: optStr(500),
  })
  .strip();

export const bookingSignoffSchema = z
  .object({
    note: optStr(1000),
    rating: z
      .preprocess((v) => (v === "" || v === null || v === undefined ? undefined : Number(v)), z.number().min(1).max(5).optional()),
  })
  .strip();

export const bookingTeardownSchema = z
  .object({
    note: optStr(1000),
  })
  .strip();

// BUG-20: Booking workflow status update schema
export const bookingStatusUpdateSchema = z
  .object({
    status: optStr(80),
    workflowStage: optStr(80),
  })
  .strip();

// Admin Login & Contact Settings schemas
export const adminAccountUpdateSchema = z
  .object({
    name: z.string().trim().min(2, "Admin name must be at least 2 characters.").max(120).optional(),
    email: z.string().trim().min(1, "Email address is required.").max(200),
    phone: z.string().trim().min(1, "Primary mobile number is required.").max(30),
    additionalPhones: z.array(z.string().trim().max(30)).max(3, "You can add up to 3 additional numbers only."),
  })
  .strip();

export const adminPasswordUpdateSchema = z
  .object({
    currentPassword: z.string().max(200).optional(),
    newPassword: z.string().min(1, "New password is required.").max(200),
    confirmPassword: z.string().max(200).optional(),
  })
  .strip();

// BUG-06 / BUG-09: Notifications (admin-only API creation)
export const notificationCreateSchema = z
  .object({
    title: optStr(200),
    message: optStr(1000),
    type: optStr(60),
    userId: optStr(120),
    targetRole: z.enum(["all", "customer", "decorator", "admin"]).optional(),
    bookingId: optStr(120),
    decoratorId: optStr(120),
    decoratorName: optStr(200),
    customerName: optStr(200),
    customerPhone: optStr(30),
    eventDate: optStr(40),
    venue: optStr(500),
    read: z.boolean().optional(),
  })
  .strip();

// BUG-08 / BUG-09: RFQ Quotation submission
export const rfqQuoteCreateSchema = z
  .object({
    total: z.preprocess(
      (v) => Number(v),
      z.number().finite().positive("Quote total must be greater than zero.")
    ),
    materialCost: optNonNegNum(),
    labourCost: optNonNegNum(),
    transportCost: optNonNegNum(),
    taxes: optNonNegNum(),
    replyMessage: optStr(2000),
    notes: optStr(2000),
    validUntil: optStr(40),
  })
  .strip();

export function parseBody(schema, input) {
  const result = schema.safeParse(input ?? {});
  if (!result.success) {
    const firstIssue = result.error.issues?.[0];
    const message = firstIssue?.message || "Invalid request payload.";
    throw new AppError(400, "VALIDATION_ERROR", message);
  }
  return result.data;
}
