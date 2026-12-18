"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  ChevronDown,
  FileText,
  Headphones,
  HelpCircle,
  Mail,
  Phone,
  ShieldCheck,
} from "lucide-react";

const FAQS = [
  {
    q: "How does the 40% advance and 60% balance payment work?",
    a: "You pay 40% advance to lock your event date and decorator studio. The remaining 60% is settled only after the decorator completes setup, uploads verification photos, and you approve the Customer Sign-Off.",
  },
  {
    q: "How do I compare custom quotations from decorators?",
    a: "Submit a Custom Request (CRQ) with your event date, venue, and budget. Verified studios in your city will send itemized quotes directly to your My Quotations tab.",
  },
  {
    q: "How can I track my event setup on the event day?",
    a: "Open any active booking and click Track Setup to view live GPS check-in status, setup preparation, and before/after photos.",
  },
  {
    q: "Can I update my venue address after booking?",
    a: "You can manage your saved addresses here in Address Details. For an already confirmed booking, please contact support or coordinate with your assigned studio.",
  },
];

export default function HelpSupportSection() {
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  return (
    <div className="space-y-6">
      {/* Help & FAQs */}
      <div className="rounded-3xl border border-border bg-surface p-5 sm:p-7 shadow-xs space-y-5">
        <div className="flex items-center gap-2.5 border-b border-border pb-4">
          <HelpCircle className="h-5 w-5 text-[#D99A28]" />
          <div>
            <h2 className="font-serif text-xl sm:text-2xl font-semibold text-[#24384A]">
              Help &amp; Support
            </h2>
            <p className="text-xs text-muted-foreground">
              Quick answers to common questions about bookings, quotes, and payments.
            </p>
          </div>
        </div>

        <div className="space-y-2.5">
          {FAQS.map((item, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div
                key={item.q}
                className="rounded-2xl border border-border bg-[#FFF9F5]/60 overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => setOpenFaq(isOpen ? null : idx)}
                  className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left text-xs sm:text-sm font-semibold text-[#24384A] cursor-pointer"
                >
                  <span>{item.q}</span>
                  <ChevronDown
                    className={`h-4 w-4 text-[#D99A28] shrink-0 transition-transform ${
                      isOpen ? "rotate-180" : ""
                    }`}
                  />
                </button>
                {isOpen && (
                  <div className="border-t border-border/70 px-4 py-3 text-xs text-muted-foreground leading-relaxed bg-white/70">
                    {item.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Contact Support + Legal */}
      <div className="grid gap-6 md:grid-cols-2">
        {/* Contact Support */}
        <div className="rounded-3xl border border-border bg-surface p-5 sm:p-6 shadow-xs space-y-4">
          <div className="flex items-center gap-2">
            <Headphones className="h-5 w-5 text-[#D99A28]" />
            <h3 className="font-serif text-xl font-semibold text-[#24384A]">Contact Support</h3>
          </div>
          <p className="text-xs text-muted-foreground leading-relaxed">
            Need help with a booking, quotation, or account issue? Our concierge team is available Monday to Saturday, 9:00 AM – 8:00 PM IST.
          </p>
          <div className="space-y-2.5 text-xs">
            <a
              href="mailto:hello@decorconnect.studio"
              className="flex items-center gap-2.5 rounded-xl border border-border bg-[#FFF9F5] px-3.5 py-2.5 font-medium text-[#24384A] hover:border-[#D99A28]"
            >
              <Mail className="h-4 w-4 text-[#D99A28]" />
              hello@decorconnect.studio
            </a>
            <a
              href="tel:+919840122410"
              className="flex items-center gap-2.5 rounded-xl border border-border bg-[#FFF9F5] px-3.5 py-2.5 font-medium text-[#24384A] hover:border-[#D99A28]"
            >
              <Phone className="h-4 w-4 text-[#D99A28]" />
              +91 98401 22410
            </a>
          </div>
        </div>

        {/* Terms & Privacy */}
        <div className="rounded-3xl border border-border bg-surface p-5 sm:p-6 shadow-xs space-y-4">
          <div className="flex items-center gap-2">
            <FileText className="h-5 w-5 text-[#D99A28]" />
            <h3 className="font-serif text-xl font-semibold text-[#24384A]">
              Terms &amp; Privacy
            </h3>
          </div>

          <div className="rounded-xl border border-border bg-[#FFF9F5] p-3.5 space-y-1.5">
            <p className="text-xs font-semibold text-[#24384A]">Terms &amp; Conditions</p>
            <p className="text-[11px] text-muted-foreground leading-relaxed">
              Bookings are confirmed upon 40% advance payment. Decorators are verified via KYC before onboarding. Remaining 60% balance is released after customer setup sign-off.
            </p>
          </div>

          <div className="rounded-xl border border-border bg-[#FFF9F5] p-3.5 flex items-center justify-between gap-3">
            <div className="space-y-0.5">
              <p className="text-xs font-semibold text-[#24384A] flex items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5 text-[#D99A28]" />
                Privacy Policy
              </p>
              <p className="text-[11px] text-muted-foreground">
                Learn how we protect your personal &amp; event data.
              </p>
            </div>
            <Link
              href="/privacy-policy"
              className="inline-flex items-center gap-1 rounded-full border border-border bg-white px-3.5 py-1.5 text-[11px] font-semibold text-[#24384A] hover:border-[#D99A28] shrink-0"
            >
              Read
              <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
