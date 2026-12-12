import { Suspense, lazy, useEffect, useState } from 'react';
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom';
import { MotionConfig } from 'motion/react';
import { ThemeProvider } from './contexts/ThemeContext';
import { I18nProvider } from './contexts/I18nContext';
import { AuthProvider } from './contexts/AuthContext';
import { AppHeader } from './components/ui/AppHeader';
import { AppFooter } from './components/ui/AppFooter';
import { LoadingSkeleton, ToastRegion } from './components/ui/FeedbackStates';
import { LiveChatWidget } from './components/ui/LiveChatWidget';
import { RouteEntrance, ScrollProgressBar } from './components/ui/MotionPrimitives';
import { HomePage } from './pages/HomePage';

const ServicesPage = lazy(() => import('./pages/ServicesPages').then((m) => ({ default: m.ServicesPage })));
const RequestPage = lazy(() => import('./pages/RequestPage').then((m) => ({ default: m.RequestPage })));
const LoginPage = lazy(() => import('./pages/AuthPages').then((m) => ({ default: m.LoginPage })));
const RegisterPage = lazy(() => import('./pages/AuthPages').then((m) => ({ default: m.RegisterPage })));
const ForgotPasswordPage = lazy(() => import('./pages/AuthPages').then((m) => ({ default: m.ForgotPasswordPage })));
const CustomerPortalPage = lazy(() => import('./pages/CustomerPortalPage').then((m) => ({ default: m.CustomerPortalPage })));
const TechnicianPortalPage = lazy(() => import('./pages/TechnicianPortalPage').then((m) => ({ default: m.TechnicianPortalPage })));
const AdminDashboardPage = lazy(() => import('./pages/AdminDashboardPage').then((m) => ({ default: m.AdminDashboardPage })));
const DashboardHubPage = lazy(() => import('./pages/DashboardHubPage').then((m) => ({ default: m.DashboardHubPage })));
const HowItWorksPage = lazy(() => import('./pages/InfoPages').then((m) => ({ default: m.HowItWorksPage })));
const BusinessPage = lazy(() => import('./pages/InfoPages').then((m) => ({ default: m.BusinessPage })));
const TechniciansJoinPage = lazy(() => import('./pages/InfoPages').then((m) => ({ default: m.TechniciansJoinPage })));
const AcademyPage = lazy(() => import('./pages/InfoPages').then((m) => ({ default: m.AcademyPage })));
const AboutPage = lazy(() => import('./pages/InfoPages').then((m) => ({ default: m.AboutPage })));
const ContactPage = lazy(() => import('./pages/InfoPages').then((m) => ({ default: m.ContactPage })));
const FaqPage = lazy(() => import('./pages/InfoPages').then((m) => ({ default: m.FaqPage })));
const CoveragePage = lazy(() => import('./pages/InfoPages').then((m) => ({ default: m.CoveragePage })));
const PolicyPage = lazy(() => import('./pages/InfoPages').then((m) => ({ default: m.PolicyPage })));
const NotFoundPage = lazy(() => import('./pages/InfoPages').then((m) => ({ default: m.NotFoundPage })));

function PageLoader() {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12">
      <LoadingSkeleton rows={5} />
    </div>
  );
}

function AppRoutes() {
  const location = useLocation();
  return (
    <RouteEntrance routeKey={location.pathname}>
      <Suspense fallback={<PageLoader />}>
        <Routes location={location}>
          <Route path="/" element={<HomePage />} />
          <Route path="/services" element={<ServicesPage />} />
          <Route path="/services/:slug" element={<ServicesPage />} />
          <Route path="/request" element={<RequestPage />} />
          <Route path="/how-it-works" element={<HowItWorksPage />} />
          <Route path="/business" element={<BusinessPage />} />
          <Route path="/technicians/join" element={<TechniciansJoinPage />} />
          <Route path="/academy" element={<AcademyPage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/contact" element={<ContactPage />} />
          <Route path="/faq" element={<FaqPage />} />
          <Route path="/coverage" element={<CoveragePage />} />
          <Route path="/privacy" element={<PolicyPage type="privacy" />} />
          <Route path="/terms" element={<PolicyPage type="terms" />} />

          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />

          <Route path="/profile" element={<CustomerPortalPage initialTab="profile" />} />
          <Route path="/my-requests" element={<CustomerPortalPage initialTab="requests" />} />
          <Route path="/my-bookings" element={<CustomerPortalPage initialTab="bookings" />} />
          <Route path="/my-invoices" element={<CustomerPortalPage initialTab="invoices" />} />
          <Route path="/my-warranties" element={<CustomerPortalPage initialTab="warranties" />} />
          <Route path="/support" element={<CustomerPortalPage initialTab="support" />} />

          <Route path="/technician" element={<TechnicianPortalPage />} />
          <Route path="/admin" element={<AdminDashboardPage />} />
          <Route path="/dashboard" element={<DashboardHubPage />} />

          <Route path="/404" element={<NotFoundPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </Suspense>
    </RouteEntrance>
  );
}

export default function App() {
  const [gmpQuotaExceeded, setGmpQuotaExceeded] = useState(false);

  useEffect(() => {
    const onQuotaExceeded = () => setGmpQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuotaExceeded);
  }, []);

  return (
    <MotionConfig reducedMotion="user">
      <ThemeProvider>
        <I18nProvider>
          <AuthProvider>
            <BrowserRouter>
              <div className="min-h-screen flex flex-col bg-white dark:bg-neutral-950 text-neutral-950 dark:text-neutral-100">
                <ScrollProgressBar />
                {gmpQuotaExceeded && (
                  <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
                    <span>
                      Google Maps Platform quota reached. If you are the app owner, visit{' '}
                      <a
                        href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="underline font-semibold text-amber-950 hover:text-amber-800"
                      >
                        maps developer site
                      </a>{' '}
                      for instructions to update your account.
                    </span>
                  </div>
                )}
                <AppHeader />
                <main className="flex-1">
                  <AppRoutes />
                </main>
                <AppFooter />
                <ToastRegion />
                <LiveChatWidget />
              </div>
            </BrowserRouter>
          </AuthProvider>
        </I18nProvider>
      </ThemeProvider>
    </MotionConfig>
  );
}
