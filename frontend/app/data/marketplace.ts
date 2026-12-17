export type CategoryId = "all" | "wedding" | "birthday" | "corporate" | "haldi" | "reception";

export interface Category {
  id: CategoryId;
  label: string;
  count: number;
  image: string;
  accent: string;
}

export interface ThemeItem {
  id: string;
  title: string;
  category: Exclude<CategoryId, "all">;
  palette: string[];
  image: string;
  startingPrice: number;
}

export interface Decorator {
  id: string;
  name: string;
  city: string;
  specialty: string;
  rating: number;
  reviews: number;
  completedEvents: number;
  verified: boolean;
  avatar: string;
  cover: string;
}

export interface DecorPackage {
  id: string;
  title: string;
  category: Exclude<CategoryId, "all">;
  theme: string;
  location: string;
  price: number;
  rating: number;
  reviews: number;
  decoratorId: string;
  decoratorName: string;
  availableDates: string[];
  image: string;
  includes: string[];
  setupHours: number;
}

export interface BidQuote {
  id: string;
  decoratorId: string;
  decoratorName: string;
  city: string;
  rating: number;
  reviews: number;
  price: number;
  turnaround: string;
  warranty: string;
  badge?: "Best Value" | "Top Rated" | "Fastest";
  deliverables: string[];
  avatar: string;
  sampleImage: string;
}

export interface BookingStep {
  key: string;
  label: string;
  time: string;
  status: "done" | "active" | "upcoming";
}

export interface BookingRecord {
  id: string;
  eventTitle: string;
  category: string;
  date: string;
  venue: string;
  decoratorName: string;
  decoratorPhone: string;
  totalAmount: number;
  paidAmount: number;
  status: "Confirmed" | "Team En Route" | "Setup In Progress" | "Completed";
  eta: string;
  steps: BookingStep[];
  verificationPhotos: {
    id: string;
    label: string;
    time: string;
    verified: boolean;
    image: string;
  }[];
}

export const CATEGORIES: Category[] = [
  {
    id: "wedding",
    label: "Wedding Decoration",
    count: 148,
    image: "https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=900&q=80",
    accent: "#24384A",
  },
  {
    id: "birthday",
    label: "Birthday Decoration",
    count: 112,
    image: "https://images.unsplash.com/photo-1530103862676-de8c9debad1d?auto=format&fit=crop&w=900&q=80",
    accent: "#D99A28",
  },
  {
    id: "haldi",
    label: "Engagement Decoration",
    count: 89,
    image: "https://images.unsplash.com/photo-1583939003579-730e3918a45a?auto=format&fit=crop&w=900&q=80",
    accent: "#D99A28",
  },
  {
    id: "corporate",
    label: "Corporate Events",
    count: 64,
    image: "https://images.unsplash.com/photo-1511578314322-379afb476865?auto=format&fit=crop&w=900&q=80",
    accent: "#24384A",
  },
  {
    id: "reception",
    label: "Home Interior Decoration",
    count: 76,
    image: "https://images.unsplash.com/photo-1519225421980-715cb0215aed?auto=format&fit=crop&w=900&q=80",
    accent: "#FCE8E5",
  },
  {
    id: "wedding",
    label: "Anniversary Decoration",
    count: 54,
    image: "https://images.unsplash.com/photo-1464366400600-7168b8af9bc3?auto=format&fit=crop&w=900&q=80",
    accent: "#D99A28",
  },
];

export const THEMES: ThemeItem[] = [
  {
    id: "t1",
    title: "Ivory & Gold Mandap",
    category: "wedding",
    palette: ["#FFF9F5", "#D99A28", "#24384A"],
    image: "https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=900&q=80",
    startingPrice: 48000,
  },
  {
    id: "t2",
    title: "Soft Pink & Gold Soiree",
    category: "birthday",
    palette: ["#FCE8E5", "#D99A28", "#FFF9F5"],
    image: "https://images.unsplash.com/photo-1527529482837-4698179dc6ce?auto=format&fit=crop&w=900&q=80",
    startingPrice: 12500,
  },
  {
    id: "t3",
    title: "Navy & Gold Gala",
    category: "corporate",
    palette: ["#24384A", "#D99A28", "#FFF9F5"],
    image: "https://images.unsplash.com/photo-1505373877841-8d25f7d46678?auto=format&fit=crop&w=900&q=80",
    startingPrice: 35000,
  },
  {
    id: "t4",
    title: "Blush & Marigold Arch",
    category: "haldi",
    palette: ["#FCE8E5", "#D99A28", "#24384A"],
    image: "https://images.unsplash.com/photo-1464366400600-7168b8af9bc3?auto=format&fit=crop&w=900&q=80",
    startingPrice: 22000,
  },
];

export const DECORATORS: Decorator[] = [
  {
    id: "d1",
    name: "Veda Atelier",
    city: "Chennai",
    specialty: "Luxury Floral & Mandap",
    rating: 4.9,
    reviews: 214,
    completedEvents: 380,
    verified: true,
    avatar: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=300&q=80",
    cover: "https://images.unsplash.com/photo-1519225421980-715cb0215aed?auto=format&fit=crop&w=800&q=80",
  },
  {
    id: "d2",
    name: "Aura Events Studio",
    city: "Bengaluru",
    specialty: "Modern Corporate & Gala",
    rating: 4.8,
    reviews: 162,
    completedEvents: 245,
    verified: true,
    avatar: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=300&q=80",
    cover: "https://images.unsplash.com/photo-1511578314322-379afb476865?auto=format&fit=crop&w=800&q=80",
  },
  {
    id: "d3",
    name: "Marigold & Co.",
    city: "Coimbatore",
    specialty: "Haldi, Mehendi & Birthdays",
    rating: 4.9,
    reviews: 189,
    completedEvents: 310,
    verified: true,
    avatar: "https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=300&q=80",
    cover: "https://images.unsplash.com/photo-1530103862676-de8c9debad1d?auto=format&fit=crop&w=800&q=80",
  },
  {
    id: "d4",
    name: "Kalaa Scapes",
    city: "Hyderabad",
    specialty: "Bespoke Reception Stages",
    rating: 4.7,
    reviews: 128,
    completedEvents: 190,
    verified: true,
    avatar: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=300&q=80",
    cover: "https://images.unsplash.com/photo-1478146896981-b80fe463b330?auto=format&fit=crop&w=800&q=80",
  },
];

export const PACKAGES: DecorPackage[] = [
  {
    id: "p1",
    title: "Crimson & Gold Floral Stage",
    category: "wedding",
    theme: "Crimson & Gold",
    location: "Chennai",
    price: 65000,
    rating: 4.9,
    reviews: 64,
    decoratorId: "d1",
    decoratorName: "Veda Atelier",
    availableDates: ["2026-12-12", "2026-12-18", "2026-12-24", "2027-01-10"],
    image: "/images/wedding-1.jpg",
    includes: ["Gold Arch Frame", "Red Rose Florals", "Ivory Sofa", "Candle Backdrop"],
    setupHours: 6,
  },
  {
    id: "p1b",
    title: "Ivory Chandelier Mandap",
    category: "wedding",
    theme: "Ivory & Gold",
    location: "Chennai",
    price: 78000,
    rating: 4.9,
    reviews: 52,
    decoratorId: "d1",
    decoratorName: "Veda Atelier",
    availableDates: ["2026-12-12", "2026-12-18", "2026-12-24"],
    image: "/images/wedding-2.jpg",
    includes: ["Crystal Chandeliers", "Pleated Ivory Drapes", "Floral Walkway", "Royal Seating"],
    setupHours: 7,
  },
  {
    id: "p1c",
    title: "Blush Rose Arch & Lounge",
    category: "wedding",
    theme: "Soft Pink & Ivory",
    location: "Bengaluru",
    price: 52000,
    rating: 4.8,
    reviews: 41,
    decoratorId: "d1",
    decoratorName: "Veda Atelier",
    availableDates: ["2026-12-14", "2026-12-20", "2026-12-28"],
    image: "/images/wedding-3.jpg",
    includes: ["Blush Floral Arch", "Crystal Drops", "Tufted Sofa", "Petal Carpet"],
    setupHours: 5,
  },
  {
    id: "p1d",
    title: "Better Together Ring Backdrop",
    category: "wedding",
    theme: "Peach & Gold",
    location: "Hyderabad",
    price: 45000,
    rating: 4.9,
    reviews: 38,
    decoratorId: "d4",
    decoratorName: "Kalaa Scapes",
    availableDates: ["2026-12-15", "2026-12-22", "2026-12-29"],
    image: "/images/wedding-4.jpg",
    includes: ["Gold Ring Frame", "Neon Sign", "Peach Drapes", "Lantern Clusters"],
    setupHours: 4,
  },
  {
    id: "p2",
    title: "Champagne Cloud Soiree",
    category: "birthday",
    theme: "Pastel & Gold",
    location: "Bengaluru",
    price: 16500,
    rating: 4.8,
    reviews: 49,
    decoratorId: "d3",
    decoratorName: "Marigold & Co.",
    availableDates: ["2026-12-10", "2026-12-14", "2026-12-20", "2026-12-28"],
    image: "https://images.unsplash.com/photo-1530103862676-de8c9debad1d?auto=format&fit=crop&w=900&q=80",
    includes: ["Organic Balloon Wall", "Custom Neon Sign", "Cake Pedestals", "Warm Uplights"],
    setupHours: 3,
  },
  {
    id: "p3",
    title: "Summit Keynote Stage",
    category: "corporate",
    theme: "Obsidian & Brass",
    location: "Bengaluru",
    price: 42000,
    rating: 4.8,
    reviews: 37,
    decoratorId: "d2",
    decoratorName: "Aura Events Studio",
    availableDates: ["2026-12-11", "2026-12-15", "2026-12-22", "2027-01-05"],
    image: "https://images.unsplash.com/photo-1511578314322-379afb476865?auto=format&fit=crop&w=900&q=80",
    includes: ["3D Branded Backdrop", "Stage Lighting Rig", "Registration Desk", "Lounge Pods"],
    setupHours: 5,
  },
  {
    id: "p4",
    title: "Saffron Courtyard Haldi",
    category: "haldi",
    theme: "Sunlit Botanical",
    location: "Coimbatore",
    price: 24000,
    rating: 4.9,
    reviews: 82,
    decoratorId: "d3",
    decoratorName: "Marigold & Co.",
    availableDates: ["2026-12-12", "2026-12-19", "2026-12-26", "2027-01-14"],
    image: "https://images.unsplash.com/photo-1583939003579-730e3918a45a?auto=format&fit=crop&w=900&q=80",
    includes: ["Marigold Curtain", "Brass Urli Seating", "Cane Umbrellas", "Floral Swing"],
    setupHours: 4,
  },
  {
    id: "p5",
    title: "Velvet Twilight Reception",
    category: "reception",
    theme: "Plum & Candlelight",
    location: "Hyderabad",
    price: 68000,
    rating: 4.9,
    reviews: 53,
    decoratorId: "d4",
    decoratorName: "Kalaa Scapes",
    availableDates: ["2026-12-14", "2026-12-21", "2026-12-27", "2027-01-11"],
    image: "https://images.unsplash.com/photo-1519225421980-715cb0215aed?auto=format&fit=crop&w=900&q=80",
    includes: ["Velvet Drape Wall", "Crystal Chandeliers", "Table Centerpieces", "Photo Booth"],
    setupHours: 7,
  },
  {
    id: "p6",
    title: "Garden Milestone Dinner",
    category: "birthday",
    theme: "Botanical Sage",
    location: "Chennai",
    price: 29500,
    rating: 4.7,
    reviews: 31,
    decoratorId: "d1",
    decoratorName: "Veda Atelier",
    availableDates: ["2026-12-10", "2026-12-16", "2026-12-24", "2027-01-08"],
    image: "https://images.unsplash.com/photo-1464366400600-7168b8af9bc3?auto=format&fit=crop&w=900&q=80",
    includes: ["Fairy Light Canopy", "Long Table Florals", "Acrylic Welcome Board", "Lanterns"],
    setupHours: 4,
  },
];

export const INITIAL_BIDS: BidQuote[] = [
  {
    id: "b1",
    decoratorId: "d1",
    decoratorName: "Veda Atelier",
    city: "Chennai",
    rating: 4.9,
    reviews: 214,
    price: 46500,
    turnaround: "5h setup • 2 days prep",
    warranty: "Fresh bloom guarantee",
    badge: "Top Rated",
    deliverables: ["20ft Fresh Floral Backdrop", "Custom Monogram", "Warm Ambient Spotlights", "On-site Stylist"],
    avatar: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=300&q=80",
    sampleImage: "https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=700&q=80",
  },
  {
    id: "b2",
    decoratorId: "d3",
    decoratorName: "Marigold & Co.",
    city: "Coimbatore",
    rating: 4.9,
    reviews: 189,
    price: 39800,
    turnaround: "4h setup • 1 day prep",
    warranty: "Zero hidden charges",
    badge: "Best Value",
    deliverables: ["20ft Floral + Drape Arch", "Brass Floor Props", "Entrance Welcome Sign", "Teardown Included"],
    avatar: "https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=300&q=80",
    sampleImage: "https://images.unsplash.com/photo-1583939003579-730e3918a45a?auto=format&fit=crop&w=700&q=80",
  },
  {
    id: "b3",
    decoratorId: "d2",
    decoratorName: "Aura Events Studio",
    city: "Bengaluru",
    rating: 4.8,
    reviews: 162,
    price: 44000,
    turnaround: "3.5h setup • Express",
    warranty: "On-time SLA",
    badge: "Fastest",
    deliverables: ["Modular Timber Stage", "LED Wash Lighting", "6 Lounge Tables", "3D Preview Included"],
    avatar: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=300&q=80",
    sampleImage: "https://images.unsplash.com/photo-1511578314322-379afb476865?auto=format&fit=crop&w=700&q=80",
  },
];

export const INITIAL_BOOKING: BookingRecord = {
  id: "KL-8492",
  eventTitle: "Royal Jasmine Mandap",
  category: "Wedding",
  date: "12 Dec 2026 • 09:00 AM",
  venue: "The Leela Palace Lawn, Chennai",
  decoratorName: "Veda Atelier",
  decoratorPhone: "+91 98401 22410",
  totalAmount: 55000,
  paidAmount: 27500,
  status: "Setup In Progress",
  eta: "Completion by 07:30 AM",
  steps: [
    { key: "booked", label: "Booking Confirmed", time: "08 Dec, 11:20 AM", status: "done" },
    { key: "dispatched", label: "Team & Florals Dispatched", time: "12 Dec, 04:45 AM", status: "done" },
    { key: "arrived", label: "Arrived at Venue", time: "12 Dec, 05:30 AM", status: "done" },
    { key: "setup", label: "Stage & Floral Setup", time: "Live Now • 78%", status: "active" },
    { key: "verified", label: "Final Photo Handover", time: "Est. 07:30 AM", status: "upcoming" },
  ],
  verificationPhotos: [
    {
      id: "vp1",
      label: "Main Mandap Frame",
      time: "06:15 AM",
      verified: true,
      image: "https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=700&q=80",
    },
    {
      id: "vp2",
      label: "Entrance Floral Arch",
      time: "06:48 AM",
      verified: true,
      image: "https://images.unsplash.com/photo-1519225421980-715cb0215aed?auto=format&fit=crop&w=700&q=80",
    },
    {
      id: "vp3",
      label: "Aisle & Brass Lamps",
      time: "07:05 AM",
      verified: false,
      image: "https://images.unsplash.com/photo-1464366400600-7168b8af9bc3?auto=format&fit=crop&w=700&q=80",
    },
  ],
};

export function formatINR(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === "string" ? reader.result : "");
    reader.readAsDataURL(file);
  });
}

export async function uploadFileToShortPath(file: File): Promise<string> {
  try {
    const formData = new FormData();
    formData.append("file", file);
    const res = await fetch("/api/upload", {
      method: "POST",
      body: formData,
    });
    const data = await res.json();
    if (res.ok && data?.ok && typeof data.url === "string") {
      return data.url;
    }
  } catch {}
  return fileToDataUrl(file);
}
