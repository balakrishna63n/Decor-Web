import { useLayoutEffect } from "react";
import { Routes, Route, Navigate, useLocation } from "react-router-dom";
import { EventProvider } from "./context/EventContext.jsx";
import Navbar from "./components/Navbar.jsx";
import Footer from "./components/Footer.jsx";

import HomePage from "./pages/HomePage.jsx";
import LoginPage from "./pages/LoginPage.jsx";
import DecoratorLoginPage from "./pages/DecoratorLoginPage.jsx";
import DecoratorRegistrationPage from "./pages/DecoratorRegistrationPage.jsx";
import AdminLoginPage from "./pages/AdminLoginPage.jsx";
import AdminPage from "./pages/AdminPage.jsx";
import AdminKycReviewPage from "./pages/AdminKycReviewPage.jsx";
import BidsPage from "./pages/BidsPage.jsx";
import BookingsPage from "./pages/BookingsPage.jsx";
import DecoratorPage from "./pages/DecoratorPage.jsx";
import DecoratorDetailPage from "./pages/DecoratorDetailPage.jsx";
import OccasionSlugPage from "./pages/OccasionSlugPage.jsx";
import OccasionDetailPage from "./pages/OccasionDetailPage.jsx";
import BookPackagePage from "./pages/BookPackagePage.jsx";
import PrivacyPolicyPage from "./pages/PrivacyPolicyPage.jsx";
import ProfilePage from "./pages/ProfilePage.jsx";
import RfqPage from "./pages/RfqPage.jsx";
import TrackingPage from "./pages/TrackingPage.jsx";

function ScrollToTop() {
  const { pathname, hash } = useLocation();
  useLayoutEffect(() => {
    if (!hash) {
      window.scrollTo(0, 0);
      return undefined;
    }
    const id = hash.slice(1);
    const scrollToTarget = () => {
      const el = document.getElementById(id);
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "start" });
        return true;
      }
      return false;
    };
    if (!scrollToTarget()) {
      const timer = setTimeout(scrollToTarget, 80);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [pathname, hash]);
  return null;
}

export default function App() {
  return (
    <EventProvider>
      <ScrollToTop />
      <Navbar />
      <main className="flex-1 overflow-x-hidden">
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/login/decorator" element={<DecoratorLoginPage />} />
          <Route path="/decorator/register" element={<DecoratorRegistrationPage />} />
          <Route path="/register/decorator" element={<DecoratorRegistrationPage />} />
          <Route path="/login/admin" element={<AdminLoginPage />} />
          <Route path="/admin" element={<AdminPage />} />
          <Route path="/admin/decorators/new" element={<DecoratorRegistrationPage />} />
          <Route path="/admin/kyc/:id" element={<AdminKycReviewPage />} />
          <Route path="/bids" element={<BidsPage />} />
          <Route path="/bookings" element={<BookingsPage />} />
          <Route path="/decorator" element={<DecoratorPage />} />
          <Route path="/decorators" element={<Navigate to="/#decorators" replace />} />
          <Route path="/decorators/:id" element={<DecoratorDetailPage />} />
          <Route path="/occasions" element={<Navigate to="/occasions/all" replace />} />
          <Route path="/occasions/:slug" element={<OccasionSlugPage />} />
          <Route path="/occasions/:slug/:id" element={<OccasionDetailPage />} />
          <Route path="/book/:packageId" element={<BookPackagePage />} />
          <Route path="/privacy-policy" element={<PrivacyPolicyPage />} />
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="/rfq" element={<RfqPage />} />
          <Route path="/tracking" element={<TrackingPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      <Footer />
    </EventProvider>
  );
}
