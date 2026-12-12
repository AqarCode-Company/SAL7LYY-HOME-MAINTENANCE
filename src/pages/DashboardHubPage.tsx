import { Suspense, lazy, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  BarChart3,
  Briefcase,
  Calendar,
  CheckCircle2,
  CreditCard,
  GraduationCap,
  Headset,
  KeyRound,
  LayoutDashboard,
  MapPin,
  MessageCircle,
  MessageSquare,
  Plus,
  Search,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Star,
  User,
  Users,
  Wrench,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useI18n } from '../contexts/I18nContext';
import type { AuthUser, Branch, CoverageArea, ServiceCategory, ServiceItem } from '../types/domain';
import { getCachedCategories, getCachedCoverage, getCachedServices } from '../lib/catalogCache';
import { AdminDashboardPage } from './AdminDashboardPage';
import { CustomerPortalPage } from './CustomerPortalPage';
import { TechnicianPortalPage } from './TechnicianPortalPage';
import { LoadingSkeleton } from '../components/ui/FeedbackStates';
import { Button, Input, SelectDropdown } from '../components/ui/Primitives';
import { RealtimeAlertBar } from '../components/ui/RealtimeAlertBar';
import { AnimatedCounter, EASE_OUT_EXPO, SPRING_SNAPPY, SpotlightCard, StaggerGroup, StaggerItem } from '../components/ui/MotionPrimitives';

const CoverageMap = lazy(() =>
  import('../components/ui/CoverageMap').then((m) => ({ default: m.CoverageMap }))
);

type HubTab = 'features' | 'workspace' | 'catalog' | 'coverage';

const ADMIN_ROLES = ['SuperAdmin', 'OperationsManager', 'Dispatcher', 'CustomerSupport', 'BranchManager'];

export function DashboardHubPage() {
  const { user, loading: authLoading, apiFetch, setSession, pushToast } = useAuth();
  const { lang, pick, formatCurrency } = useI18n();
  const navigate = useNavigate();

  const isAdmin = Boolean(user && ADMIN_ROLES.includes(user.role));

  const [hubTab, setHubTab] = useState<HubTab>('features');
  const [categories, setCategories] = useState<ServiceCategory[]>([]);
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [areas, setAreas] = useState<CoverageArea[]>([]);
  const [selectedBranchId, setSelectedBranchId] = useState('br-asyut');
  const [catalogSearch, setCatalogSearch] = useState('');
  const [catalogCatFilter, setCatalogCatFilter] = useState('all');

  // First-run SuperAdmin inline claim support
  const [adminClaimed, setAdminClaimed] = useState(true);
  const [showClaimModal, setShowClaimModal] = useState(false);
  const [claimName, setClaimName] = useState('');
  const [claimEmail, setClaimEmail] = useState('');
  const [claimPhone, setClaimPhone] = useState('');
  const [claimPassword, setClaimPassword] = useState('');
  const [claiming, setClaiming] = useState(false);

  useEffect(() => {
    Promise.all([getCachedCategories(), getCachedServices(), getCachedCoverage()])
      .then(([catRes, svcRes, covRes]) => {
        setCategories(catRes.categories || []);
        setServices(svcRes.services || []);
        setBranches(covRes.branches || []);
        setAreas(covRes.coverageAreas || []);
      })
      .catch(() => {});

    fetch('/api/v1/auth/admin-status')
      .then((r) => r.json())
      .then((d) => setAdminClaimed(Boolean(d.claimed)))
      .catch(() => {});
  }, []);

  if (authLoading) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-12">
        <LoadingSkeleton rows={6} />
      </div>
    );
  }

  // Operations roles get the full real-time Admin Operations Console immediately
  if (isAdmin) {
    return <AdminDashboardPage />;
  }

  const handleClaimAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setClaiming(true);
    try {
      const res = await apiFetch<{ accessToken: string; user: AuthUser }>('/api/v1/auth/claim-admin', {
        method: 'POST',
        body: JSON.stringify({
          fullName: claimName,
          email: claimEmail || undefined,
          phone: claimPhone,
          password: claimPassword,
        }),
      });
      setSession(res.accessToken, res.user);
      setAdminClaimed(true);
      setShowClaimModal(false);
      pushToast('success', lang === 'ar' ? 'تم تفعيل حساب مدير النظام' : 'Super Admin activated');
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Claim failed');
    } finally {
      setClaiming(false);
    }
  };

  const activeBranches = branches.filter((b) => b.status === 'active').length;
  const activeAreas = areas.filter((a) => a.status === 'active').length;

  const filteredServices = services.filter((s) => {
    const matchCat = catalogCatFilter === 'all' || s.category_id === catalogCatFilter;
    const q = catalogSearch.trim().toLowerCase();
    const matchQ =
      !q ||
      s.name_ar.toLowerCase().includes(q) ||
      s.name_en.toLowerCase().includes(q) ||
      s.description_ar.toLowerCase().includes(q) ||
      s.description_en.toLowerCase().includes(q);
    return matchCat && matchQ;
  });

  const navItems: Array<{ id: HubTab; label: string; icon: typeof LayoutDashboard }> = [
    { id: 'features', label: lang === 'ar' ? 'جميع خصائص اللوحة' : 'All Dashboard Features', icon: LayoutDashboard },
    ...(user
      ? [
          {
            id: 'workspace' as HubTab,
            label:
              user.role === 'Technician'
                ? lang === 'ar'
                  ? 'مساحة عمل الفني'
                  : 'My Technician Hub'
                : lang === 'ar'
                ? 'بوابة طلباتي وفواتيري'
                : 'My Customer Portal',
            icon: Wrench,
          },
        ]
      : []),
    { id: 'catalog', label: lang === 'ar' ? 'دليل الخدمات والأسعار' : 'Services & Pricing', icon: Briefcase },
    { id: 'coverage', label: lang === 'ar' ? 'خريطة التغطية المباشرة' : 'Live Coverage Map', icon: MapPin },
  ];

  const opsModules = [
    { section: 'overview', icon: LayoutDashboard, ar: 'لوحة المؤشرات والتحليلات', en: 'KPIs & Demand Analytics' },
    { section: 'requests', icon: Wrench, ar: 'قائمة التوجيه وتعيين الفنيين', en: 'Dispatch Queue & CSV Export' },
    { section: 'live-chat', icon: Headset, ar: 'غرفة المحادثة المباشرة (WebSocket)', en: 'Live WebSocket Dispatch Chat' },
    { section: 'technicians', icon: ShieldCheck, ar: 'اعتماد وإدارة الفنيين', en: 'Technicians & Approval' },
    { section: 'reviews', icon: Star, ar: 'تقييمات النجوم وصور الإنجاز', en: 'Service Reviews & Photos' },
    { section: 'customers', icon: Users, ar: 'قاعدة بيانات العملاء', en: 'Customers CRM Directory' },
    { section: 'finance', icon: BarChart3, ar: 'الفواتير المالية والعمولات', en: 'Finance, Invoices & Payouts' },
    { section: 'warranties', icon: CheckCircle2, ar: 'مكتب مطالبات ضمان 30 يوم', en: '30-Day Warranty Claims' },
    { section: 'support', icon: MessageSquare, ar: 'تذاكر الدعم الفني والشكاوى', en: 'Support Tickets Desk' },
    { section: 'academy', icon: GraduationCap, ar: 'طلبات الالتحاق بالأكاديمية', en: 'Academy Enrollments' },
    { section: 'catalog', icon: MapPin, ar: 'تحرير الخدمات ومناطق التغطية', en: 'Services & Coverage Editor' },
    { section: 'settings', icon: Settings, ar: 'قواعد التسعير وسجل التدقيق', en: 'Pricing Rules & Audit Logs' },
  ];

  const customerModules = [
    { to: '/my-requests', icon: Wrench, ar: 'متابعة طلبات الصيانة وعروض الأسعار', en: 'Track Requests & Quotations' },
    { to: '/my-bookings', icon: Calendar, ar: 'جدول المواعيد والزيارات', en: 'Scheduled Visits Calendar' },
    { to: '/my-invoices', icon: CreditCard, ar: 'الفواتير الإلكترونية والدفع النقدي/أونلاين', en: 'Invoices & Payments' },
    { to: '/my-warranties', icon: ShieldCheck, ar: 'شهادات وضمان الـ 30 يوماً', en: '30-Day Warranties & Claims' },
    { to: '/support', icon: MessageSquare, ar: 'فتح تذاكر خدمة العملاء', en: 'Customer Support Tickets' },
    { to: '/profile', icon: User, ar: 'توثيق الهاتف والعناوين المحفوظة', en: 'Phone OTP & Saved Addresses' },
  ];

  const fieldModules = [
    { to: '/technician', icon: Wrench, ar: 'بوابة الفني: المهام، التقارير، وصافي الأرباح', en: 'Technician Hub: Jobs, Reports & Earnings' },
    { to: '/request', icon: Plus, ar: 'حجز طلب صيانة جديد وتحديد الموقع', en: 'Book Maintenance Request + GPS' },
    { to: '/coverage', icon: MapPin, ar: 'استكشاف خريطة التغطية والفروع', en: 'Interactive Coverage Map' },
    { to: '/academy', icon: GraduationCap, ar: 'أكاديمية صلحلي للتدريب المهني', en: 'Sal7lyy Vocational Academy' },
  ];

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-8">
      {/* Top Executive Dashboard Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-6 mb-6 border-b border-neutral-200 dark:border-neutral-800">
        <div>
          <div className="text-xs font-semibold text-neutral-500 flex items-center gap-2">
            <span>{lang === 'ar' ? 'مركز صلحلي الموحد' : 'Sal7lyy Unified Platform'}</span>
            {user && (
              <>
                <span>·</span>
                <span className="font-mono-tabular text-neutral-800 dark:text-neutral-200">
                  {user.fullName} ({user.role})
                </span>
              </>
            )}
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold mt-1">
            {lang === 'ar' ? 'لوحة التحكم الشاملة — صلحلي' : 'Sal7lyy Master Dashboard'}
          </h1>
          <p className="text-xs sm:text-sm text-neutral-600 dark:text-neutral-400 mt-1">
            {lang === 'ar'
              ? 'استعرض جميع خصائص المنصة، وبوابات العملاء والفنيين والعمليات، وخدمة المحادثة المباشرة في مكان واحد.'
              : 'Access every platform workspace, live service tool, customer/technician portal, and operations module from one command hub.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <Link
            to="/request"
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#fedd16] hover:bg-[#e5c60d] text-black text-xs font-bold transition-colors whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>{lang === 'ar' ? 'طلب صيانة جديد' : 'Book Maintenance'}</span>
          </Link>
          <Button
            type="button"
            variant="outline"
            size="md"
            icon={MessageCircle}
            onClick={() => window.dispatchEvent(new CustomEvent('sal7lyy:open-chat'))}
          >
            {lang === 'ar' ? 'فتح المحادثة المباشرة' : 'Open Live Chat'}
          </Button>
          {!user ? (
            <Link
              to="/login"
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg border border-neutral-200 dark:border-neutral-700 hover:border-[#fedd16] text-xs font-semibold transition-colors whitespace-nowrap"
            >
              <KeyRound className="w-4 h-4" />
              <span>{lang === 'ar' ? 'تسجيل الدخول' : 'Sign In'}</span>
            </Link>
          ) : null}
        </div>
      </div>

      {/* Real-Time Push Notification & Alert Sound Control Bar */}
      <div className="mb-6">
        <RealtimeAlertBar compact />
      </div>

      {/* First-run Admin Claim Banner inside Dashboard */}
      {!adminClaimed && (
        <div className="mb-6 p-4 rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-2.5 text-xs sm:text-sm text-amber-950 dark:text-amber-100">
            <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
            <div>
              <div className="font-bold">
                {lang === 'ar' ? 'لوحة العمليات والإدارة جاهزة للتفعيل الأولي' : 'Operations Console Ready for Initial Admin Setup'}
              </div>
              <div className="opacity-85 mt-0.5">
                {lang === 'ar'
                  ? 'لم يتم تعيين حساب مدير النظام (SuperAdmin) بعد. قم بتفعيله الآن لفتح جميع وحدات الإدارة الاثنتي عشرة.'
                  : 'No SuperAdmin account has been claimed yet. Bootstrap it now to unlock all 12 Operations Console modules.'}
              </div>
            </div>
          </div>
          <Button
            type="button"
            variant="secondary"
            size="md"
            onClick={() => setShowClaimModal((v) => !v)}
          >
            {lang === 'ar' ? 'تفعيل مدير النظام الآن' : 'Claim Super Admin'}
          </Button>
        </div>
      )}

      <AnimatePresence initial={false}>
        {showClaimModal && !adminClaimed && (
          <motion.form
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.2, ease: EASE_OUT_EXPO }}
            onSubmit={handleClaimAdmin}
            className="mb-6 overflow-hidden"
          >
            <div className="p-5 rounded-xl border border-[#fedd16] bg-white dark:bg-neutral-900 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
              <Input
                type="text"
                required
                value={claimName}
                onChange={(e) => setClaimName(e.target.value)}
                placeholder={lang === 'ar' ? 'اسم المدير' : 'Admin Full Name'}
                className="!h-10 text-xs"
              />
              <Input
                type="tel"
                required
                value={claimPhone}
                onChange={(e) => setClaimPhone(e.target.value)}
                placeholder="01xxxxxxxxx"
                className="!h-10 text-xs font-mono-tabular"
              />
              <Input
                type="email"
                value={claimEmail}
                onChange={(e) => setClaimEmail(e.target.value)}
                placeholder="admin@sal7lyy.net"
                className="!h-10 text-xs"
              />
              <Input
                type="password"
                required
                value={claimPassword}
                onChange={(e) => setClaimPassword(e.target.value)}
                placeholder={lang === 'ar' ? 'كلمة المرور (8+ أحرف)' : 'Password (8+ chars)'}
                className="!h-10 text-xs"
              />
              <Button type="submit" size="md" loading={claiming} fullWidth>
                {lang === 'ar' ? 'تفعيل ودخول' : 'Activate Console'}
              </Button>
            </div>
          </motion.form>
        )}
      </AnimatePresence>

      {/* Main Dashboard Split Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <aside className="lg:col-span-3 xl:col-span-2">
          <nav className="flex lg:flex-col gap-1.5 overflow-x-auto pb-2">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = hubTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setHubTab(item.id)}
                  className={`relative flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 transition-colors ${
                    active
                      ? 'text-black'
                      : 'text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-900'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="hub-sidebar-active"
                      transition={SPRING_SNAPPY}
                      className="absolute inset-0 rounded-lg bg-[#fedd16]"
                    />
                  )}
                  <Icon className="relative z-10 w-4 h-4 shrink-0" />
                  <span className="relative z-10">{item.label}</span>
                </button>
              );
            })}
          </nav>
        </aside>

        <main className="lg:col-span-9 xl:col-span-10">
          <motion.div
            key={hubTab}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.18, ease: EASE_OUT_EXPO }}
          >
            {hubTab === 'features' && (
              <div className="space-y-8">
                {/* Live Platform Database Metrics */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                  {[
                    { label: lang === 'ar' ? 'أقسام الصيانة' : 'Service Categories', value: categories.length },
                    { label: lang === 'ar' ? 'الخدمات المسعّرة' : 'Fixed-Price Services', value: services.length },
                    { label: lang === 'ar' ? 'الفروع النشطة' : 'Active Branches', value: activeBranches },
                    { label: lang === 'ar' ? 'مناطق التغطية النشطة' : 'Active Coverage Zones', value: activeAreas },
                  ].map((stat, idx) => (
                    <SpotlightCard
                      key={idx}
                      className="p-5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900"
                    >
                      <div className="text-xs text-neutral-500">{stat.label}</div>
                      <div className="font-mono-tabular text-2xl font-bold mt-1">
                        <AnimatedCounter value={stat.value} />
                      </div>
                    </SpotlightCard>
                  ))}
                </div>

                {/* Section 1: Customer & Field Portals */}
                <section className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-display font-bold text-lg">
                      {lang === 'ar' ? 'بوابة العميل والخدمات الميدانية' : 'Customer Workspace & Field Tools'}
                    </h2>
                    {user && (
                      <button
                        type="button"
                        onClick={() => setHubTab('workspace')}
                        className="text-xs font-bold text-neutral-900 dark:text-[#fedd16] hover:underline"
                      >
                        {lang === 'ar' ? 'فتح مساحتي هنا' : 'Open My Workspace Here'}
                      </button>
                    )}
                  </div>
                  <StaggerGroup className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {[...customerModules, ...fieldModules].map((mod) => {
                      const Icon = mod.icon;
                      return (
                        <StaggerItem key={mod.to}>
                          <SpotlightCard
                            onClick={() => navigate(mod.to)}
                            className="h-full p-5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 hover:border-[#fedd16] cursor-pointer transition-colors"
                          >
                            <div className="w-9 h-9 rounded-lg bg-[#fedd16]/15 text-neutral-900 dark:text-[#fedd16] flex items-center justify-center mb-3">
                              <Icon className="w-4 h-4" />
                            </div>
                            <div className="font-display font-bold text-sm">
                              {lang === 'ar' ? mod.ar : mod.en}
                            </div>
                            <div className="text-xs text-neutral-500 mt-1 font-mono-tabular">{mod.to}</div>
                          </SpotlightCard>
                        </StaggerItem>
                      );
                    })}
                  </StaggerGroup>
                </section>

                {/* Section 2: All 12 Operations Console Modules */}
                <section className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="font-display font-bold text-lg">
                        {lang === 'ar' ? 'وحدات مركز العمليات والإدارة (12 وحدة)' : 'Operations Console Modules (12 Inner Tools)'}
                      </h2>
                      <p className="text-xs text-neutral-500 mt-0.5">
                        {lang === 'ar'
                          ? 'متاحة مباشرة لحسابات الإدارة والعمليات، أو بعد تفعيل حساب المدير.'
                          : 'Unlocked directly for Operations & Super Admin accounts.'}
                      </p>
                    </div>
                    <Link
                      to="/admin"
                      className="px-3.5 py-2 rounded-lg border border-neutral-200 dark:border-neutral-700 hover:border-[#fedd16] text-xs font-bold"
                    >
                      {lang === 'ar' ? 'دخول لوحة العمليات' : 'Open Operations Console'}
                    </Link>
                  </div>
                  <StaggerGroup className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
                    {opsModules.map((mod) => {
                      const Icon = mod.icon;
                      return (
                        <StaggerItem key={mod.section}>
                          <SpotlightCard
                            onClick={() => navigate(`/admin?section=${mod.section}`)}
                            className="h-full p-4 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 hover:border-[#fedd16] cursor-pointer transition-colors"
                          >
                            <div className="flex items-center justify-between">
                              <Icon className="w-4 h-4 text-[#eab308]" />
                              <span className="font-mono-tabular text-[10px] text-neutral-400">
                                {mod.section}
                              </span>
                            </div>
                            <div className="font-display font-bold text-sm mt-2.5">
                              {lang === 'ar' ? mod.ar : mod.en}
                            </div>
                          </SpotlightCard>
                        </StaggerItem>
                      );
                    })}
                  </StaggerGroup>
                </section>
              </div>
            )}

            {hubTab === 'workspace' && user && (
              <div className="-mx-4 sm:-mx-6 -my-10">
                {user.role === 'Technician' ? <TechnicianPortalPage /> : <CustomerPortalPage />}
              </div>
            )}

            {hubTab === 'catalog' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-3 flex-1 min-w-0">
                    <div className="w-full sm:w-72">
                      <Input
                        type="search"
                        icon={Search}
                        value={catalogSearch}
                        onChange={(e) => setCatalogSearch(e.target.value)}
                        placeholder={lang === 'ar' ? 'ابحث في الخدمات والأسعار...' : 'Search services & pricing...'}
                        className="!h-10"
                      />
                    </div>
                    <SelectDropdown
                      size="md"
                      value={catalogCatFilter}
                      onChange={setCatalogCatFilter}
                      label={lang === 'ar' ? 'التخصص' : 'Category'}
                      options={[
                        { value: 'all', label: lang === 'ar' ? 'كل التخصصات' : 'All Trades', badge: services.length },
                        ...categories.map((c) => ({
                          value: c.id,
                          label: pick(c.name_ar, c.name_en),
                        })),
                      ]}
                      className="!h-10"
                    />
                  </div>
                  <Link
                    to="/services"
                    className="text-xs font-bold hover:underline whitespace-nowrap shrink-0"
                  >
                    {lang === 'ar' ? 'عرض الكتالوج الكامل' : 'Open Full Catalog'}
                  </Link>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {filteredServices.map((svc) => (
                    <SpotlightCard
                      key={svc.id}
                      className="p-5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 flex flex-col justify-between gap-3"
                    >
                      <div>
                        <div className="font-display font-bold text-sm">{pick(svc.name_ar, svc.name_en)}</div>
                        <p className="text-xs text-neutral-500 mt-1 line-clamp-2">
                          {pick(svc.description_ar, svc.description_en)}
                        </p>
                      </div>
                      <div className="pt-3 border-t border-neutral-100 dark:border-neutral-800 flex items-center justify-between gap-2">
                        <span className="font-mono-tabular font-bold text-sm">
                          {formatCurrency(svc.base_price_egp)}
                        </span>
                        <Link
                          to={`/request?service=${svc.id}&category=${svc.category_id}`}
                          className="px-3 py-1.5 rounded-lg bg-[#fedd16] hover:bg-[#e5c60d] text-black text-xs font-bold"
                        >
                          {lang === 'ar' ? 'حجز' : 'Book'}
                        </Link>
                      </div>
                    </SpotlightCard>
                  ))}
                </div>
              </div>
            )}

            {hubTab === 'coverage' && (
              <div className="p-4 sm:p-6 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900">
                <Suspense fallback={<LoadingSkeleton rows={4} />}>
                  <CoverageMap
                    branches={branches}
                    areas={areas}
                    selectedBranchId={selectedBranchId}
                    onSelectBranch={(b) => setSelectedBranchId(b.id)}
                  />
                </Suspense>
              </div>
            )}
          </motion.div>
        </main>
      </div>
    </div>
  );
}
