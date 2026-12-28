import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  ArrowUpDown,
  BadgeCheck,
  CalendarDays,
  FileText,
  Lock,
  MapPin,
  MessageSquareQuote,
  RefreshCw,
} from "lucide-react";
import { api } from "../lib/api.js";
import { formatINR } from "../lib/format.js";
import { useEventContext } from "../context/EventContext.jsx";

export default function BidsPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const currentUrl = `${location.pathname}${location.search}${location.hash}`;
  const { session, publicSettings } = useEventContext();
  const [rfqs, setRfqs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [sortBy, setSortBy] = useState("price");
  const [acceptingId, setAcceptingId] = useState(null);
  const [feedback, setFeedback] = useState("");

  const advPct = publicSettings?.advancePct || 40;

  const fetchCustomerRfqs = useCallback(async () => {
    if (!session || session.role !== "customer") {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError("");
    try {
      const data = await api.get(`/customers/${encodeURIComponent(session.id)}/rfqs`);
      if (Array.isArray(data.rfqs)) {
        setRfqs(data.rfqs);
      }
    } catch (err) {
      setError(err.message || "Failed to load quotations.");
    } finally {
      setLoading(false);
    }
  }, [session]);

  useEffect(() => {
    fetchCustomerRfqs();
  }, [fetchCustomerRfqs]);

  const flattenedQuotes = useMemo(() => {
    const items = [];
    for (const r of rfqs) {
      for (const q of r.quotes || []) {
        items.push({ rfq: r, quote: q });
      }
    }
    return items.sort((a, b) => {
      if (sortBy === "price") return (Number(a.quote.total) || 0) - (Number(b.quote.total) || 0);
      return (b.quote.createdAt || "").localeCompare(a.quote.createdAt || "");
    });
  }, [rfqs, sortBy]);

  const handleAccept = async (rfqItem, quote) => {
    if (!session) return;
    setAcceptingId(quote.id);
    setFeedback("");
    setError("");
    try {
      await api.post(`/rfqs/${encodeURIComponent(rfqItem.id)}/quotes/${encodeURIComponent(quote.id)}/accept`);

      const total = Number(quote.total) || 0;
      const adv = Math.round((total * advPct) / 100);
      const rem = total - adv;

      await api.post("/bookings", {
        eventTitle: `${rfqItem.eventCategory || rfqItem.eventType || "Custom"} Decor (RFQ)`,
        category: rfqItem.eventCategory || rfqItem.eventType || "Custom RFQ",
        date: rfqItem.eventDate,
        eventDate: rfqItem.eventDate,
        venue: [rfqItem.venueName, rfqItem.venueAddress, rfqItem.city].filter(Boolean).join(", "),
        decoratorId: quote.decoratorId,
        decoratorName: quote.decoratorName || quote.decoratorId,
        customerId: session.id,
        customerName: session.name,
        customerEmail: session.email,
        totalAmount: total,
        advanceAmount: adv,
        remainingAmount: rem,
        advancePaid: true,
        contractAccepted: true,
        workflowStage: "Booking Confirmed",
        settled60: false,
        teardownDone: false,
        status: "Confirmed",
      });

      setFeedback("Quotation accepted & saved to your profile! Redirecting...");
      setTimeout(() => {
        navigate("/profile");
      }, 650);
    } catch (err) {
      setError(err.message || "Failed to accept quotation. Please try again.");
    } finally {
      setAcceptingId(null);
    }
  };

  if (!session || session.role !== "customer") {
    return (
      <div className="mx-auto max-w-md px-4 py-20 text-center">
        <div className="rounded-3xl border border-border bg-surface p-8 shadow-xs space-y-4">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#F4EFE5] text-[#9E3024]">
            <Lock className="h-6 w-6" />
          </div>
          <h1 className="font-serif text-2xl font-semibold text-[#20211F]">
            Sign in to View Quotations
          </h1>
          <p className="text-xs text-muted-foreground leading-relaxed">
            Log in with your customer account to view your sent CRQs and compare decorator quotations.
          </p>
          <Link
            to="/login"
            state={{ from: currentUrl }}
            className="inline-block w-full rounded-full bg-[#9E3024] py-2.5 text-sm font-semibold text-white hover:brightness-105"
          >
            Go to Login
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 pb-16 pt-8 sm:px-6 lg:px-8 space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold tracking-tight text-[#20211F]">
            Compare Decorator Quotations
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            {flattenedQuotes.length} decorator{" "}
            {flattenedQuotes.length === 1 ? "quotation" : "quotations"} across {rfqs.length}{" "}
            {rfqs.length === 1 ? "request" : "requests"}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={fetchCustomerRfqs}
            className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-4 py-2 text-xs font-semibold text-[#20211F] hover:border-[#9E3024] cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5 text-[#9E3024]" />
            Refresh
          </button>

          <div className="flex items-center gap-2 rounded-full border border-border bg-surface p-1">
            <span className="pl-3 text-xs text-muted-foreground flex items-center gap-1">
              <ArrowUpDown className="h-3.5 w-3.5" /> Sort:
            </span>
            <button
              type="button"
              onClick={() => setSortBy("price")}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                sortBy === "price"
                  ? "bg-plum text-white"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Lowest Price
            </button>
            <button
              type="button"
              onClick={() => setSortBy("recent")}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                sortBy === "recent"
                  ? "bg-plum text-white"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Most Recent
            </button>
          </div>
        </div>
      </div>

      {error && (
        <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
          {error}
        </div>
      )}

      {feedback && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800">
          {feedback}
        </div>
      )}

      {loading ? (
        <div className="rounded-2xl border border-border bg-surface p-10 text-center text-sm text-muted-foreground">
          Loading your custom requests and decorator quotations...
        </div>
      ) : flattenedQuotes.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-border bg-surface p-12 text-center space-y-3">
          <FileText className="mx-auto h-10 w-10 text-[#9E3024]/70" />
          <p className="font-serif text-xl font-semibold text-[#20211F]">
            {rfqs.length === 0 ? "No custom requests sent yet" : "Waiting for decorator quotations"}
          </p>
          <p className="text-xs text-muted-foreground max-w-md mx-auto">
            {rfqs.length === 0
              ? "Send a custom request (CRQ) and matched decorators will reply with their quotations."
              : "Your request has been sent to matching decorators. Their quotations and reply messages will appear here and in My Profile."}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <Link
              to="/rfq"
              className="rounded-full bg-plum px-6 py-2.5 text-xs font-semibold text-white hover:bg-plum-hover"
            >
              Send Custom Request
            </Link>
            <Link
              to="/profile"
              className="rounded-full border border-border bg-white px-6 py-2.5 text-xs font-semibold text-[#20211F]"
            >
              View My Profile
            </Link>
          </div>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-3">
          {flattenedQuotes.map(({ rfq, quote }) => {
            const isAccepted = quote.status === "Accepted" || rfq.status === "Accepted";
            return (
              <div
                key={quote.id}
                className={`flex flex-col justify-between rounded-2xl border bg-surface p-5 shadow-xs space-y-4 ${
                  quote.status === "Accepted"
                    ? "border-emerald-300 ring-1 ring-emerald-200"
                    : "border-border"
                }`}
              >
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="rounded-full bg-plum-soft px-2.5 py-0.5 text-[10px] font-semibold text-plum">
                        {rfq.eventCategory || rfq.eventType} • {rfq.id}
                      </span>
                      <div className="mt-2 flex items-center gap-1.5">
                        <h2 className="font-semibold text-base text-[#20211F]">
                          {quote.decoratorName || quote.decoratorId}
                        </h2>
                        <BadgeCheck className="h-4 w-4 text-sage" />
                      </div>
                      <p className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5">
                        <MapPin className="h-3 w-3" /> {quote.decoratorCity || rfq.city}
                        <span className="mx-1">•</span>
                        <CalendarDays className="h-3 w-3" /> {rfq.eventDate}
                      </p>
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                        quote.status === "Accepted"
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-[#FDF5E8] text-[#B87E1A]"
                      }`}
                    >
                      {quote.status || "Submitted"}
                    </span>
                  </div>

                  {quote.replyMessage && (
                    <div className="rounded-xl border border-border/80 bg-[#F4EFE5] p-3 text-xs text-[#20211F]">
                      <p className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-[#9E3024] mb-1">
                        <MessageSquareQuote className="h-3.5 w-3.5" />
                        Decorator Reply
                      </p>
                      <p className="leading-relaxed">{quote.replyMessage}</p>
                    </div>
                  )}

                  <div className="rounded-xl bg-surface-muted/70 p-3.5 space-y-1.5 text-xs">
                    {typeof quote.materialCost === "number" && (
                      <div className="flex justify-between text-muted-foreground">
                        <span>Material Cost</span>
                        <span>{formatINR(quote.materialCost)}</span>
                      </div>
                    )}
                    {typeof quote.labourCost === "number" && (
                      <div className="flex justify-between text-muted-foreground">
                        <span>Labour Cost</span>
                        <span>{formatINR(quote.labourCost)}</span>
                      </div>
                    )}
                    {typeof quote.transportCost === "number" && (
                      <div className="flex justify-between text-muted-foreground">
                        <span>Transport Cost</span>
                        <span>{formatINR(quote.transportCost)}</span>
                      </div>
                    )}
                    {typeof quote.taxes === "number" && (
                      <div className="flex justify-between text-muted-foreground">
                        <span>GST / Taxes</span>
                        <span>{formatINR(quote.taxes)}</span>
                      </div>
                    )}
                    <div className="flex items-baseline justify-between border-t border-border pt-2">
                      <span className="font-semibold text-[#20211F]">Quoted Total</span>
                      <span className="font-serif text-2xl font-bold text-plum">
                        {formatINR(quote.total)}
                      </span>
                    </div>
                  </div>
                </div>

                {!isAccepted ? (
                  <button
                    type="button"
                    disabled={acceptingId === quote.id}
                    onClick={() => handleAccept(rfq, quote)}
                    className="w-full rounded-full bg-plum py-2.5 text-xs font-semibold text-white transition-all hover:bg-plum-hover disabled:opacity-60 cursor-pointer"
                  >
                    {acceptingId === quote.id ? "Accepting & Saving..." : "Accept Quotation & Book"}
                  </button>
                ) : (
                  <Link
                    to="/profile"
                    className="block w-full rounded-full bg-emerald-600 py-2.5 text-center text-xs font-semibold text-white"
                  >
                    {quote.status === "Accepted"
                      ? "Accepted • View in Profile"
                      : "Request Accepted"}
                  </Link>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
