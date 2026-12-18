export interface CustomerAddress {
  id: string;
  label?: string;
  houseNumber: string;
  streetName: string;
  city: string;
  state: string;
  pincode: string;
  country: string;
  isDefault?: boolean;
}

export interface NotificationPreferences {
  bookingUpdates: boolean;
  quotationAlerts: boolean;
  promotionalOffers: boolean;
  emailNotifications: boolean;
  smsNotifications: boolean;
}

export interface CustomerProfileData {
  id: string;
  name: string;
  email: string;
  phone?: string;
  city?: string;
  gender?: string;
  dateOfBirth?: string;
  profileImage?: string;
  verified?: boolean;
  registeredAt?: string;
  addresses?: CustomerAddress[];
  notificationPreferences?: NotificationPreferences;
  savedDecoratorIds?: string[];
}

export interface DecoratorQuote {
  id: string;
  decoratorId: string;
  decoratorName?: string;
  decoratorCity?: string;
  rfqId: string;
  materialCost?: number;
  labourCost?: number;
  transportCost?: number;
  taxes?: number;
  total: number;
  replyMessage?: string;
  status?: string;
  createdAt?: string;
}

export interface CustomerRfq {
  id: string;
  eventCategory?: string;
  eventType?: string;
  eventDate: string;
  eventTime?: string;
  venueName?: string;
  venueAddress?: string;
  city: string;
  pincode?: string;
  dimensions?: string;
  requirements?: string;
  minBudget?: number;
  maxBudget?: number;
  budget?: number;
  status?: string;
  submittedAt?: string;
  matchedCount?: number;
  quotes?: DecoratorQuote[];
}

export type ProfileSectionKey =
  | "overview"
  | "personal"
  | "addresses"
  | "bookings"
  | "quotations"
  | "saved"
  | "reviews"
  | "payments"
  | "settings"
  | "help";

export const DEFAULT_NOTIFICATION_PREFS: NotificationPreferences = {
  bookingUpdates: true,
  quotationAlerts: true,
  promotionalOffers: false,
  emailNotifications: true,
  smsNotifications: true,
};
