import { Link } from "react-router-dom";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { BRAND } from "../config/brand.js";

export default function PrivacyPolicyPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 pb-20 pt-10 sm:px-6 lg:px-8 space-y-8">
      <div className="space-y-3 border-b border-border pb-6">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#24384A] hover:text-[#D99A28] transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Home
        </Link>
        <div className="flex items-center gap-2.5 pt-2">
          <ShieldCheck className="h-6 w-6 text-[#D99A28]" />
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#24384A]">
            Privacy Policy
          </h1>
        </div>
        <p className="text-xs text-muted-foreground">
          Last updated: December 2026 • DecorConnect Event Marketplace
        </p>
      </div>

      <div className="space-y-6 text-sm leading-relaxed text-[#24384A]/90">
        <section className="rounded-2xl border border-border bg-surface p-6 space-y-2">
          <h2 className="font-serif text-xl font-semibold text-[#24384A]">
            1. Information We Collect
          </h2>
          <p className="text-xs sm:text-sm text-muted-foreground">
            When you create an account, submit a custom decor request (RFQ), or book a package on DecorConnect, we collect your name, email address, phone number, event venue details, event date, and booking preferences. For decorator partners, we also collect business KYC documents (GST, PAN, Aadhaar) and portfolio media for verification.
          </p>
        </section>

        <section className="rounded-2xl border border-border bg-surface p-6 space-y-2">
          <h2 className="font-serif text-xl font-semibold text-[#24384A]">
            2. How We Use Your Information
          </h2>
          <p className="text-xs sm:text-sm text-muted-foreground">
            Your information is used strictly to process bookings, connect you with verified decoration studios, provide live GPS setup tracking and before/after verification photos, and send important booking status notifications.
          </p>
        </section>

        <section className="rounded-2xl border border-border bg-surface p-6 space-y-2">
          <h2 className="font-serif text-xl font-semibold text-[#24384A]">
            3. Payments &amp; Milestone Security
          </h2>
          <p className="text-xs sm:text-sm text-muted-foreground">
            DecorConnect follows a transparent 40% advance and 60% post-setup sign-off payment model. We do not sell or rent your personal or payment details to third-party advertisers.
          </p>
        </section>

        <section className="rounded-2xl border border-border bg-surface p-6 space-y-2">
          <h2 className="font-serif text-xl font-semibold text-[#24384A]">
            4. Data Sharing &amp; Protection
          </h2>
          <p className="text-xs sm:text-sm text-muted-foreground">
            Event and venue details are shared only with the approved decorator studio assigned to your booking so they can execute your event setup smoothly. All account records are stored securely in our database.
          </p>
        </section>

        <section className="rounded-2xl border border-border bg-surface p-6 space-y-2">
          <h2 className="font-serif text-xl font-semibold text-[#24384A]">
            5. Contact Us
          </h2>
          <p className="text-xs sm:text-sm text-muted-foreground">
            If you have questions about this Privacy Policy or wish to update or delete your account data, please contact us at{" "}
            <span className="font-semibold text-[#24384A]">
              {BRAND.email}
            </span>
            .
          </p>
        </section>
      </div>
    </div>
  );
}
