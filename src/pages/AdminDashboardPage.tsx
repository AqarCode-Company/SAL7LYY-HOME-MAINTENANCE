import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  BarChart3,
  CheckCircle2,
  Download,
  FileText,
  GraduationCap,
  Headset,
  LayoutDashboard,
  LogOut,
  MapPin,
  MessageSquare,
  Settings,
  ShieldCheck,
  Star,
  Users,
  Wrench,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useI18n } from '../contexts/I18nContext';
import type {
  CoverageArea,
  InvoiceItem,
  MaintenanceRequest,
  ServiceCategory,
  SupportTicket,
  TechnicianReview,
  TechnicianRow,
  WarrantyClaim,
} from '../types/domain';
import { StatusBadge } from '../components/ui/StatusBadge';
import { EmptyState, LoadingSkeleton } from '../components/ui/FeedbackStates';
import { Button, ConfirmDialog, Field, ImageLightbox, Input, SelectDropdown, StarRatingDisplay, Tooltip } from '../components/ui/Primitives';
import { AnimatedCounter, EASE_OUT_EXPO, SPRING_SNAPPY, SpotlightCard } from '../components/ui/MotionPrimitives';
import { LiveChatPanel } from '../components/ui/LiveChatWidget';

type AdminSection =
  | 'overview'
  | 'requests'
  | 'live-chat'
  | 'technicians'
  | 'reviews'
  | 'customers'
  | 'finance'
  | 'warranties'
  | 'support'
  | 'academy'
  | 'catalog'
  | 'settings';

interface OverviewData {
  kpis: {
    totalRequests: number;
    pendingRequests: number;
    activeJobs: number;
    completedJobs: number;
    cancelledJobs: number;
    totalRevenueEgp: number;
    paidRevenueEgp: number;
    totalCustomers: number;
    approvedTechs: number;
    pendingTechs: number;
  };
  byCategory: Array<{ slug: string; name_ar: string; name_en: string; request_count: number }>;
  byBranch: Array<{ code: string; name_ar: string; name_en: string; status: string; request_count: number }>;
}

export function AdminDashboardPage() {
  const { user, accessToken, loading: authLoading, apiFetch, logout, pushToast } = useAuth();
  const { lang, pick, formatCurrency, formatDate } = useI18n();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialSectionParam = searchParams.get('section') as AdminSection | null;
  const [section, setSectionState] = useState<AdminSection>(initialSectionParam || 'overview');
  const setSection = (next: AdminSection) => {
    setSectionState(next);
    setSearchParams(next === 'overview' ? {} : { section: next }, { replace: true });
  };
  useEffect(() => {
    const param = searchParams.get('section') as AdminSection | null;
    if (param && param !== section) setSectionState(param);
  }, [searchParams]);

  const [loading, setLoading] = useState(true);
  const [overview, setOverview] = useState<OverviewData | null>(null);
  const [requests, setRequests] = useState<MaintenanceRequest[]>([]);
  const [technicians, setTechnicians] = useState<TechnicianRow[]>([]);
  const [customers, setCustomers] = useState<Array<{ id: string; full_name: string; phone: string; email: string | null; is_verified: number; request_count: number; created_at: string }>>([]);
  const [invoices, setInvoices] = useState<InvoiceItem[]>([]);
  const [claims, setClaims] = useState<WarrantyClaim[]>([]);
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [enrollments, setEnrollments] = useState<Array<{ id: string; title_ar: string; title_en: string; applicant_name: string; phone: string; governorate: string; status: string }>>([]);
  const [categories, setCategories] = useState<ServiceCategory[]>([]);
  const [coverageAreas, setCoverageAreas] = useState<CoverageArea[]>([]);
  const [auditLogs, setAuditLogs] = useState<Array<{ id: string; actor_role: string; action: string; entity_type: string; created_at: string }>>([]);
  const [reviews, setReviews] = useState<TechnicianReview[]>([]);
  const [lightboxSrc, setLightboxSrc] = useState<string | null>(null);
  const [suspendTechTarget, setSuspendTechTarget] = useState<TechnicianRow | null>(null);

  // Filters & Forms
  const [reqSearch, setReqSearch] = useState('');
  const [reqStatusFilter, setReqStatusFilter] = useState('all');
  const [assignTechMap, setAssignTechMap] = useState<Record<string, string>>({});
  const [replyTextMap, setReplyTextMap] = useState<Record<string, string>>({});

  // Settings state
  const [workflowMode, setWorkflowMode] = useState('fixed_dispatch');
  const [warrantyDays, setWarrantyDays] = useState('30');
  const [commissionRate, setCommissionRate] = useState('0.20');

  // New Service form
  const [svcCatId, setSvcCatId] = useState('cat-electricity');
  const [svcNameAr, setSvcNameAr] = useState('');
  const [svcNameEn, setSvcNameEn] = useState('');
  const [svcPrice, setSvcPrice] = useState('250');

  const isAdmin =
    user && ['SuperAdmin', 'OperationsManager', 'Dispatcher', 'CustomerSupport', 'BranchManager'].includes(user.role);

  const loadAll = async () => {
    if (!isAdmin) return;
    setLoading(true);
    try {
      const [ov, rq, tc, cu, fn, wr, tk, ac, cat, cov, setRes, aud, revRes] = await Promise.all([
        apiFetch<OverviewData>('/api/v1/admin/overview'),
        apiFetch<{ requests: MaintenanceRequest[] }>('/api/v1/requests'),
        apiFetch<{ technicians: TechnicianRow[] }>('/api/v1/admin/technicians'),
        apiFetch<{ customers: typeof customers }>('/api/v1/admin/customers'),
        apiFetch<{ invoices: InvoiceItem[] }>('/api/v1/admin/finance'),
        apiFetch<{ claims: WarrantyClaim[] }>('/api/v1/admin/warranties'),
        apiFetch<{ tickets: SupportTicket[] }>('/api/v1/support/tickets'),
        apiFetch<{ enrollments: typeof enrollments }>('/api/v1/admin/academy-enrollments'),
        fetch('/api/v1/catalog/categories').then((r) => r.json()),
        fetch('/api/v1/catalog/coverage').then((r) => r.json()),
        fetch('/api/v1/catalog/public-settings').then((r) => r.json()),
        apiFetch<{ logs: typeof auditLogs }>('/api/v1/admin/audit-logs'),
        apiFetch<{ reviews: TechnicianReview[] }>('/api/v1/admin/reviews'),
      ]);
      setOverview(ov);
      setRequests(rq.requests || []);
      setTechnicians(tc.technicians || []);
      setCustomers(cu.customers || []);
      setInvoices(fn.invoices || []);
      setClaims(wr.claims || []);
      setTickets(tk.tickets || []);
      setEnrollments(ac.enrollments || []);
      setCategories(cat.categories || []);
      setCoverageAreas(cov.coverageAreas || []);
      setAuditLogs(aud.logs || []);
      setReviews(revRes.reviews || []);
      if (setRes.settings) {
        setWorkflowMode(setRes.settings.workflow_mode || 'fixed_dispatch');
        setWarrantyDays(setRes.settings.default_warranty_days || '30');
        setCommissionRate(setRes.settings.default_commission_rate || '0.20');
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isAdmin) loadAll();
    const onRt = () => loadAll();
    window.addEventListener('sal7lyy:realtime', onRt);
    return () => window.removeEventListener('sal7lyy:realtime', onRt);
  }, [user]);

  if (authLoading) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-12">
        <LoadingSkeleton rows={6} />
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-4">
        <ShieldCheck className="w-8 h-8 text-[#eab308] mx-auto" />
        <h1 className="font-display text-2xl font-bold">
          {lang === 'ar' ? 'لوحة العمليات والإدارة — صلحلي' : 'Sal7lyy Operations Dashboard'}
        </h1>
        <p className="text-sm text-neutral-600 dark:text-neutral-400">
          {lang === 'ar'
            ? 'يرجى تسجيل الدخول بحساب إدارة أو تفعيل حساب مدير النظام من صفحة الدخول.'
            : 'Sign in with an Operations role or claim the initial Super Admin account on the Login page.'}
        </p>
        <div className="flex flex-wrap justify-center gap-3 pt-2">
          <Link to="/login" className="px-5 py-2.5 rounded-lg bg-[#fedd16] text-black font-bold text-sm">
            {lang === 'ar' ? 'الذهاب لتسجيل الدخول' : 'Go to Sign In'}
          </Link>
          <Link to="/dashboard" className="px-5 py-2.5 rounded-lg border border-neutral-300 dark:border-neutral-700 font-semibold text-sm">
            {lang === 'ar' ? 'استعراض لوحة التحكم والمزايا' : 'View Dashboard Features'}
          </Link>
        </div>
      </div>
    );
  }

  const approvedTechs = technicians.filter((t) => t.approval_status === 'approved');

  const handleAssignTech = async (requestId: string) => {
    const techId = assignTechMap[requestId] || approvedTechs[0]?.id;
    if (!techId) {
      pushToast('error', lang === 'ar' ? 'يرجى اعتماد فني أولاً من تبويب الفنيين' : 'Please approve a technician first');
      return;
    }
    try {
      await apiFetch(`/api/v1/requests/${requestId}/assign`, {
        method: 'POST',
        body: JSON.stringify({ technicianId: techId }),
      });
      pushToast('success', lang === 'ar' ? 'تم تعيين الفني وإشعاره' : 'Technician assigned');
      loadAll();
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Failed');
    }
  };

  const handleTechApproval = async (techId: string, approvalStatus: string) => {
    try {
      await apiFetch(`/api/v1/admin/technicians/${techId}/approval`, {
        method: 'PATCH',
        body: JSON.stringify({ approvalStatus }),
      });
      pushToast('success', lang === 'ar' ? 'تم تحديث حالة الفني' : 'Technician status updated');
      loadAll();
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Failed');
    }
  };

  const handleClaimResolve = async (claimId: string, status: string) => {
    try {
      await apiFetch(`/api/v1/admin/warranty-claims/${claimId}`, {
        method: 'PATCH',
        body: JSON.stringify({ status, resolutionNotes: `Reviewed by ${user.fullName}` }),
      });
      pushToast('success', lang === 'ar' ? 'تم تحديث مطالبة الضمان' : 'Warranty claim updated');
      loadAll();
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Failed');
    }
  };

  const handleTicketReply = async (ticketId: string) => {
    const message = replyTextMap[ticketId]?.trim();
    if (!message) return;
    try {
      await apiFetch(`/api/v1/support/tickets/${ticketId}/messages`, {
        method: 'POST',
        body: JSON.stringify({ message, status: 'resolved' }),
      });
      setReplyTextMap((m) => ({ ...m, [ticketId]: '' }));
      pushToast('success', lang === 'ar' ? 'تم إرسال الرد وإغلاق التذكرة' : 'Reply sent & ticket resolved');
      loadAll();
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Failed');
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/v1/admin/settings', {
        method: 'PUT',
        body: JSON.stringify({
          workflow_mode: workflowMode,
          default_warranty_days: warrantyDays,
          default_commission_rate: commissionRate,
        }),
      });
      pushToast('success', lang === 'ar' ? 'تم حفظ إعدادات المنصة' : 'System settings saved');
      loadAll();
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Failed');
    }
  };

  const handleAddService = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/v1/admin/services', {
        method: 'POST',
        body: JSON.stringify({
          categoryId: svcCatId,
          nameAr: svcNameAr,
          nameEn: svcNameEn,
          basePriceEgp: Number(svcPrice),
        }),
      });
      setSvcNameAr('');
      setSvcNameEn('');
      pushToast('success', lang === 'ar' ? 'تمت إضافة الخدمة لقاعدة البيانات' : 'Service added to catalog');
      loadAll();
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Failed');
    }
  };

  const handleToggleCoverage = async (areaId: string, nextStatus: string) => {
    try {
      await apiFetch(`/api/v1/admin/coverage/${areaId}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      });
      pushToast('success', lang === 'ar' ? 'تم تحديث التغطية' : 'Coverage updated');
      loadAll();
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Failed');
    }
  };

  const handleExportCsv = async () => {
    if (!accessToken) return;
    const res = await fetch('/api/v1/admin/export/requests.csv', {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'sal7lyy-requests.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const filteredRequests = requests.filter((r) => {
    const matchStatus = reqStatusFilter === 'all' || r.status === reqStatusFilter;
    const q = reqSearch.trim().toLowerCase();
    const matchSearch =
      !q ||
      r.reference_code.toLowerCase().includes(q) ||
      (r.customer_name || '').toLowerCase().includes(q) ||
      r.governorate.toLowerCase().includes(q);
    return matchStatus && matchSearch;
  });

  const maxCatCount = Math.max(1, ...(overview?.byCategory.map((c) => c.request_count) || [1]));

  const sidebarItems: Array<{ id: AdminSection; label: string; icon: typeof LayoutDashboard }> = [
    { id: 'overview', label: lang === 'ar' ? 'نظرة عامة' : 'Overview', icon: LayoutDashboard },
    { id: 'requests', label: lang === 'ar' ? 'الطلبات والتوجيه' : 'Dispatch Queue', icon: Wrench },
    { id: 'live-chat', label: lang === 'ar' ? 'المحادثة الفورية' : 'Live Dispatch Chat', icon: Headset },
    { id: 'technicians', label: lang === 'ar' ? 'الفنيون والاعتماد' : 'Technicians', icon: ShieldCheck },
    { id: 'reviews', label: lang === 'ar' ? 'تقييمات الخدمة' : 'Service Reviews', icon: Star },
    { id: 'customers', label: lang === 'ar' ? 'العملاء' : 'Customers', icon: Users },
    { id: 'finance', label: lang === 'ar' ? 'المالية والفواتير' : 'Finance', icon: BarChart3 },
    { id: 'warranties', label: lang === 'ar' ? 'مطالبات الضمان' : 'Warranties', icon: CheckCircle2 },
    { id: 'support', label: lang === 'ar' ? 'الدعم والشكاوى' : 'Support', icon: MessageSquare },
    { id: 'academy', label: lang === 'ar' ? 'الأكاديمية' : 'Academy', icon: GraduationCap },
    { id: 'catalog', label: lang === 'ar' ? 'الخدمات والتغطية' : 'Services & Coverage', icon: MapPin },
    { id: 'settings', label: lang === 'ar' ? 'الإعدادات والسجل' : 'Settings & Audit', icon: Settings },
  ];

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 mb-6 border-b border-neutral-200 dark:border-neutral-800">
        <div>
          <div className="text-xs text-neutral-500 font-semibold">
            {user.role} · {user.fullName}
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold">
            {lang === 'ar' ? 'مركز إدارة العمليات — صلحلي' : 'Sal7lyy Operations Console'}
          </h1>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-neutral-200 dark:border-neutral-700 text-xs font-bold hover:border-[#fedd16]"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{lang === 'ar' ? 'تصدير CSV' : 'Export CSV'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              logout();
              navigate('/');
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-neutral-200 dark:border-neutral-700 text-xs font-semibold"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>{lang === 'ar' ? 'خروج' : 'Sign Out'}</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <aside className="lg:col-span-3 xl:col-span-2">
          <nav className="flex lg:flex-col gap-1.5 overflow-x-auto pb-2">
            {sidebarItems.map((item) => {
              const Icon = item.icon;
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSection(item.id)}
                  className={`relative flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 transition-colors ${
                    active
                      ? 'text-black'
                      : 'text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-900'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="admin-sidebar-active"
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

        <main className="lg:col-span-9 xl:col-span-10 space-y-6">
          {loading ? (
            <LoadingSkeleton rows={6} />
          ) : (
            <motion.div
              key={section}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.18, ease: EASE_OUT_EXPO }}
            >
              {section === 'overview' && overview && (
                <div className="space-y-6">
                  <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-5 gap-4">
                    {[
                      { label: lang === 'ar' ? 'إجمالي الطلبات' : 'Total Requests', val: overview.kpis.totalRequests, numeric: true },
                      { label: lang === 'ar' ? 'بانتظار التوجيه' : 'Pending Review', val: overview.kpis.pendingRequests, numeric: true },
                      { label: lang === 'ar' ? 'مهام نشطة' : 'Active Jobs', val: overview.kpis.activeJobs, numeric: true },
                      { label: lang === 'ar' ? 'مهام مكتملة' : 'Completed Jobs', val: overview.kpis.completedJobs, numeric: true },
                      { label: lang === 'ar' ? 'إجمالي الإيرادات' : 'Billed Revenue', val: formatCurrency(overview.kpis.totalRevenueEgp), numeric: false },
                    ].map((kpi, i) => (
                      <div key={i} className="p-4 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 hover:border-[#fedd16]/70 transition-colors">
                        <div className="text-xs text-neutral-500">{kpi.label}</div>
                        <div className="font-mono-tabular text-2xl font-bold mt-1">
                          {kpi.numeric ? <AnimatedCounter value={kpi.val} /> : kpi.val}
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <div className="p-6 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 space-y-4">
                      <h2 className="font-display font-bold text-base">
                        {lang === 'ar' ? 'الطلب حسب قسم الصيانة' : 'Demand by Service Category'}
                      </h2>
                      <div className="space-y-3">
                        {overview.byCategory.map((c) => (
                          <div key={c.slug} className="space-y-1">
                            <div className="flex justify-between text-xs font-medium">
                              <span>{pick(c.name_ar, c.name_en)}</span>
                              <span className="font-mono-tabular font-bold">{c.request_count}</span>
                            </div>
                            <div className="h-2 rounded-full bg-neutral-100 dark:bg-neutral-800 overflow-hidden">
                              <motion.div
                                initial={{ scaleX: 0 }}
                                animate={{ scaleX: 1 }}
                                transition={{ duration: 0.55, ease: EASE_OUT_EXPO }}
                                className="h-full bg-[#fedd16] origin-start"
                                style={{ width: `${Math.round((c.request_count / maxCatCount) * 100)}%` }}
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="p-6 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 space-y-4">
                      <h2 className="font-display font-bold text-base">
                        {lang === 'ar' ? 'أداء الفروع والتغطية' : 'Branch Activity & Capacity'}
                      </h2>
                      <div className="divide-y divide-neutral-100 dark:divide-neutral-800">
                        {overview.byBranch.map((b) => (
                          <div key={b.code} className="py-3 flex items-center justify-between text-xs">
                            <div>
                              <div className="font-bold">{pick(b.name_ar, b.name_en)}</div>
                              <div className="font-mono-tabular text-neutral-500">{b.code}</div>
                            </div>
                            <div className="flex items-center gap-4">
                              <StatusBadge status={b.status} />
                              <span className="font-mono-tabular font-bold text-sm">{b.request_count}</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Interactive Directory of All Dashboard Modules */}
                  <div className="p-6 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h2 className="font-display font-bold text-base">
                          {lang === 'ar' ? 'جميع أقسام وخصائص لوحة التحكم' : 'All Features Inside Operations Dashboard'}
                        </h2>
                        <p className="text-xs text-neutral-500 mt-0.5">
                          {lang === 'ar'
                            ? 'انتقل مباشرة إلى أي وحدة تشغيلية أو متابعة فورية.'
                            : 'Jump directly into any operational module or live dispatch tool.'}
                        </p>
                      </div>
                      <Link
                        to="/request"
                        className="px-3.5 py-2 rounded-lg bg-[#fedd16] hover:bg-[#e5c60d] text-black text-xs font-bold whitespace-nowrap"
                      >
                        {lang === 'ar' ? '+ تسجيل طلب جديد' : '+ New Maintenance Request'}
                      </Link>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
                      {([
                        { id: 'requests', count: requests.length, descAr: 'توجيه الفنيين وتصدير CSV', descEn: 'Assign technicians & export CSV' },
                        { id: 'live-chat', count: null, descAr: 'محادثة العملاء والفنيين مباشرة', descEn: 'Real-time WebSocket chat rooms' },
                        { id: 'technicians', count: technicians.length, descAr: 'اعتماد وتقييم الفنيين', descEn: 'Verify & manage technicians' },
                        { id: 'reviews', count: reviews.length, descAr: 'النجوم وصور ما بعد الصيانة', descEn: 'Star ratings & job photos' },
                        { id: 'customers', count: customers.length, descAr: 'سجل العملاء وحالات التوثيق', descEn: 'Customer directory & verification' },
                        { id: 'finance', count: invoices.length, descAr: 'الفواتير والتحصيل والعمولات', descEn: 'Invoices, payouts & commissions' },
                        { id: 'warranties', count: claims.length, descAr: 'معالجة شكاوى ضمان 30 يوم', descEn: '30-day warranty claims desk' },
                        { id: 'support', count: tickets.length, descAr: 'تذاكر الدعم والرد الفوري', descEn: 'Support tickets & resolutions' },
                        { id: 'academy', count: enrollments.length, descAr: 'متدربو أكاديمية صلحلي', descEn: 'Vocational academy applicants' },
                        { id: 'catalog', count: coverageAreas.length, descAr: 'الخدمات والأسعار ومناطق التغطية', descEn: 'Catalog pricing & coverage areas' },
                        { id: 'settings', count: auditLogs.length, descAr: 'قواعد التشغيل وسجل التدقيق', descEn: 'Pricing rules & security audit logs' },
                      ] as const).map((mod) => {
                        const navMeta = sidebarItems.find((s) => s.id === mod.id);
                        if (!navMeta) return null;
                        const Icon = navMeta.icon;
                        return (
                          <SpotlightCard
                            key={mod.id}
                            onClick={() => setSection(mod.id)}
                            className="p-4 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50/70 dark:bg-neutral-950/60 hover:border-[#fedd16] cursor-pointer transition-colors"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <Icon className="w-4 h-4 text-[#eab308] shrink-0" />
                              {mod.count !== null && (
                                <span className="font-mono-tabular text-[11px] font-bold px-2 py-0.5 rounded bg-neutral-200/70 dark:bg-neutral-800 text-neutral-800 dark:text-neutral-200">
                                  {mod.count}
                                </span>
                              )}
                            </div>
                            <div className="font-display font-bold text-sm mt-2.5">{navMeta.label}</div>
                            <div className="text-[11px] text-neutral-500 mt-1">
                              {lang === 'ar' ? mod.descAr : mod.descEn}
                            </div>
                          </SpotlightCard>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {section === 'requests' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center gap-3">
                    <input
                      type="search"
                      value={reqSearch}
                      onChange={(e) => setReqSearch(e.target.value)}
                      placeholder={lang === 'ar' ? 'ابحث برقم الطلب أو العميل...' : 'Search by ref, customer, city...'}
                      className="h-10 px-3 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-sm w-full sm:w-64"
                    />
                    <SelectDropdown
                      value={reqStatusFilter}
                      onChange={setReqStatusFilter}
                      label={lang === 'ar' ? 'الحالة' : 'Status'}
                      options={[
                        { value: 'all', label: lang === 'ar' ? 'كل الحالات' : 'All Statuses', badge: requests.length },
                        { value: 'submitted', label: 'submitted' },
                        { value: 'technician_assigned', label: 'technician_assigned' },
                        { value: 'in_progress', label: 'in_progress' },
                        { value: 'completed', label: 'completed' },
                      ]}
                    />
                  </div>

                  <div className="overflow-x-auto border border-neutral-200 dark:border-neutral-800 rounded-xl bg-white dark:bg-neutral-900">
                    <table className="w-full min-w-[680px] text-xs text-start">
                      <thead className="border-b border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-950 text-neutral-500">
                        <tr>
                          <th className="p-3 text-start">{lang === 'ar' ? 'المرجع' : 'Ref'}</th>
                          <th className="p-3 text-start">{lang === 'ar' ? 'العميل' : 'Customer'}</th>
                          <th className="p-3 text-start">{lang === 'ar' ? 'القسم' : 'Trade'}</th>
                          <th className="p-3 text-start">{lang === 'ar' ? 'الموقع' : 'Location'}</th>
                          <th className="p-3 text-start">{lang === 'ar' ? 'الحالة' : 'Status'}</th>
                          <th className="p-3 text-start">{lang === 'ar' ? 'تعيين فني' : 'Dispatch Tech'}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800">
                        {filteredRequests.map((r) => (
                          <tr key={r.id}>
                            <td className="p-3 font-mono-tabular font-bold">{r.reference_code}</td>
                            <td className="p-3">
                              <div className="font-semibold">{r.customer_name}</div>
                              <div className="font-mono-tabular text-neutral-500">{r.customer_phone}</div>
                            </td>
                            <td className="p-3">{pick(r.category_name_ar, r.category_name_en)}</td>
                            <td className="p-3">{r.governorate} · {r.city}</td>
                            <td className="p-3"><StatusBadge status={r.status} /></td>
                            <td className="p-3">
                              {r.technician_name ? (
                                <span className="font-semibold">{r.technician_name}</span>
                              ) : (
                                <div className="flex items-center gap-2">
                                  <SelectDropdown
                                    size="sm"
                                    align="end"
                                    value={assignTechMap[r.id] || approvedTechs[0]?.id || ''}
                                    onChange={(next) => setAssignTechMap((m) => ({ ...m, [r.id]: next }))}
                                    disabled={approvedTechs.length === 0}
                                    placeholder={lang === 'ar' ? 'لا يوجد فني معتمد' : 'No approved techs'}
                                    options={approvedTechs.map((t) => ({
                                      value: t.id,
                                      label: `${t.full_name} (${pick(t.specialty_ar, t.specialty_en)})`,
                                    }))}
                                  />
                                  <Button size="sm" onClick={() => handleAssignTech(r.id)}>
                                    {lang === 'ar' ? 'توجيه' : 'Assign'}
                                  </Button>
                                </div>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {section === 'live-chat' && <LiveChatPanel />}

              {section === 'reviews' && (
                <div className="space-y-4">
                  {reviews.length === 0 ? (
                    <EmptyState
                      title={lang === 'ar' ? 'لا توجد تقييمات مسجلة بعد' : 'No Service Reviews Yet'}
                      description={
                        lang === 'ar'
                          ? 'تظهر تقييمات العملاء والصور المرفقة هنا لمراقبة جودة الفنيين.'
                          : 'Customer evaluations and uploaded completion photos will appear here.'
                      }
                    />
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {reviews.map((rev) => (
                        <div
                          key={rev.id}
                          className="p-5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 space-y-3"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div>
                              <div className="font-mono-tabular text-xs font-bold text-neutral-500">
                                {rev.reference_code} · {pick(rev.category_name_ar, rev.category_name_en)}
                              </div>
                              <div className="font-bold text-sm mt-0.5">
                                {rev.customer_name} → {rev.technician_name}
                              </div>
                            </div>
                            <StarRatingDisplay rating={rev.rating} size="sm" />
                          </div>
                          <div className="flex flex-wrap gap-4 text-[11px] text-neutral-500">
                            <span>
                              {lang === 'ar' ? 'الموعد:' : 'Punctuality:'}{' '}
                              <strong className="font-mono-tabular text-neutral-900 dark:text-white">{rev.punctuality_rating}/5</strong>
                            </span>
                            <span>
                              {lang === 'ar' ? 'الجودة:' : 'Quality:'}{' '}
                              <strong className="font-mono-tabular text-neutral-900 dark:text-white">{rev.quality_rating}/5</strong>
                            </span>
                          </div>
                          {rev.comment && <p className="text-xs text-neutral-700 dark:text-neutral-300">{rev.comment}</p>}
                          {rev.photos.length > 0 && (
                            <div className="grid grid-cols-4 gap-2">
                              {rev.photos.map((url, idx) => (
                                <button
                                  key={idx}
                                  type="button"
                                  onClick={() => setLightboxSrc(url)}
                                  className="aspect-square rounded-lg overflow-hidden border border-neutral-200 dark:border-neutral-700 hover:border-[#fedd16]"
                                >
                                  <img src={url} alt={`Photo ${idx + 1}`} className="w-full h-full object-cover" loading="lazy" />
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {section === 'technicians' && (
                <div className="overflow-x-auto border border-neutral-200 dark:border-neutral-800 rounded-xl bg-white dark:bg-neutral-900">
                  <table className="w-full min-w-[680px] text-xs">
                    <thead className="border-b border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-950 text-neutral-500">
                      <tr>
                        <th className="p-3 text-start">{lang === 'ar' ? 'الفني' : 'Technician'}</th>
                        <th className="p-3 text-start">{lang === 'ar' ? 'التخصص والفرع' : 'Specialty & Branch'}</th>
                        <th className="p-3 text-start">{lang === 'ar' ? 'الخبرة' : 'Exp'}</th>
                        <th className="p-3 text-start">{lang === 'ar' ? 'الحالة' : 'Approval'}</th>
                        <th className="p-3 text-start">{lang === 'ar' ? 'إجراء' : 'Action'}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800">
                      {technicians.map((t) => (
                        <tr key={t.id}>
                          <td className="p-3">
                            <div className="font-bold">{t.full_name}</div>
                            <div className="font-mono-tabular text-neutral-500">{t.phone}</div>
                          </td>
                          <td className="p-3">
                            {pick(t.specialty_ar, t.specialty_en)} · {pick(t.branch_ar, t.branch_en)}
                          </td>
                          <td className="p-3 font-mono-tabular">{t.experience_years} yrs</td>
                          <td className="p-3"><StatusBadge status={t.approval_status} /></td>
                          <td className="p-3 flex flex-wrap gap-2">
                            <Button
                              size="sm"
                              variant="secondary"
                              onClick={() => handleTechApproval(t.id, 'approved')}
                              className="!bg-emerald-600 !text-white hover:!bg-emerald-700"
                            >
                              {lang === 'ar' ? 'اعتماد' : 'Approve'}
                            </Button>
                            <Tooltip content={lang === 'ar' ? 'تعليق حساب الفني مؤقتاً' : 'Temporarily suspend technician'}>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => setSuspendTechTarget(t)}
                                className="!border-rose-300 !text-rose-600 dark:!text-rose-400"
                              >
                                {lang === 'ar' ? 'إيقاف' : 'Suspend'}
                              </Button>
                            </Tooltip>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {section === 'customers' && (
                <div className="overflow-x-auto border border-neutral-200 dark:border-neutral-800 rounded-xl bg-white dark:bg-neutral-900">
                  <table className="w-full min-w-[540px] text-xs">
                    <thead className="border-b border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-950 text-neutral-500">
                      <tr>
                        <th className="p-3 text-start">{lang === 'ar' ? 'العميل' : 'Customer'}</th>
                        <th className="p-3 text-start">{lang === 'ar' ? 'الهاتف' : 'Phone'}</th>
                        <th className="p-3 text-start">{lang === 'ar' ? 'الطلبات' : 'Requests'}</th>
                        <th className="p-3 text-start">{lang === 'ar' ? 'تاريخ التسجيل' : 'Joined'}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800">
                      {customers.map((c) => (
                        <tr key={c.id}>
                          <td className="p-3 font-bold">{c.full_name}</td>
                          <td className="p-3 font-mono-tabular">{c.phone}</td>
                          <td className="p-3 font-mono-tabular">{c.request_count}</td>
                          <td className="p-3 font-mono-tabular">{formatDate(c.created_at)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {section === 'finance' && (
                <div className="overflow-x-auto border border-neutral-200 dark:border-neutral-800 rounded-xl bg-white dark:bg-neutral-900">
                  <table className="w-full min-w-[540px] text-xs">
                    <thead className="border-b border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-950 text-neutral-500">
                      <tr>
                        <th className="p-3 text-start">{lang === 'ar' ? 'الفاتورة' : 'Invoice'}</th>
                        <th className="p-3 text-start">{lang === 'ar' ? 'العميل' : 'Customer'}</th>
                        <th className="p-3 text-start">{lang === 'ar' ? 'الإجمالي' : 'Total'}</th>
                        <th className="p-3 text-start">{lang === 'ar' ? 'الحالة' : 'Status'}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800">
                      {invoices.map((inv) => (
                        <tr key={inv.id}>
                          <td className="p-3 font-mono-tabular font-bold">{inv.invoice_number}</td>
                          <td className="p-3">{inv.customer_name}</td>
                          <td className="p-3 font-mono-tabular font-bold">{formatCurrency(inv.total_egp)}</td>
                          <td className="p-3"><StatusBadge status={inv.status} /></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {section === 'warranties' && (
                <div className="space-y-3">
                  {claims.map((c) => (
                    <div key={c.id} className="p-4 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 flex flex-wrap items-center justify-between gap-4 text-xs">
                      <div>
                        <div className="font-mono-tabular font-bold">{c.warranty_code} · {c.customer_name}</div>
                        <p className="text-neutral-600 dark:text-neutral-400 mt-1">{c.description}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <StatusBadge status={c.status} />
                        <button
                          type="button"
                          onClick={() => handleClaimResolve(c.id, 'approved')}
                          className="px-2.5 py-1 rounded bg-[#fedd16] text-black font-bold"
                        >
                          {lang === 'ar' ? 'اعتماد' : 'Approve'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleClaimResolve(c.id, 'resolved')}
                          className="px-2.5 py-1 rounded bg-emerald-600 text-white font-bold"
                        >
                          {lang === 'ar' ? 'تم الحل' : 'Resolve'}
                        </button>
                      </div>
                    </div>
                  ))}
                  {claims.length === 0 && (
                    <p className="text-sm text-neutral-500">{lang === 'ar' ? 'لا توجد مطالبات ضمان مفتوحة.' : 'No warranty claims.'}</p>
                  )}
                </div>
              )}

              {section === 'support' && (
                <div className="space-y-3">
                  {tickets.map((t) => (
                    <div key={t.id} className="p-4 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 space-y-3 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-mono-tabular font-bold">{t.ticket_code} · {t.user_name}</span>
                        <StatusBadge status={t.status} />
                      </div>
                      <div className="font-bold text-sm">{t.subject}</div>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={replyTextMap[t.id] || ''}
                          onChange={(e) => setReplyTextMap((m) => ({ ...m, [t.id]: e.target.value }))}
                          placeholder={lang === 'ar' ? 'رد الدعم الفني...' : 'Support reply...'}
                          className="flex-1 h-9 px-3 rounded border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-950"
                        />
                        <button
                          type="button"
                          onClick={() => handleTicketReply(t.id)}
                          className="px-3.5 h-9 rounded bg-[#fedd16] text-black font-bold"
                        >
                          {lang === 'ar' ? 'رد وإغلاق' : 'Reply & Resolve'}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {section === 'academy' && (
                <div className="space-y-3">
                  {enrollments.map((e) => (
                    <div key={e.id} className="p-4 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 flex flex-wrap items-center justify-between gap-4 text-xs">
                      <div>
                        <div className="font-bold text-sm">{e.applicant_name} · <span className="font-mono-tabular">{e.phone}</span></div>
                        <div className="text-neutral-500 mt-0.5">{pick(e.title_ar, e.title_en)} · {e.governorate}</div>
                      </div>
                      <SelectDropdown
                        size="sm"
                        align="end"
                        value={e.status}
                        onChange={async (nextStatus) => {
                          await apiFetch(`/api/v1/admin/academy-enrollments/${e.id}`, {
                            method: 'PATCH',
                            body: JSON.stringify({ status: nextStatus }),
                          });
                          loadAll();
                        }}
                        options={[
                          { value: 'applied', label: 'applied' },
                          { value: 'interview', label: 'interview' },
                          { value: 'enrolled', label: 'enrolled' },
                          { value: 'graduated', label: 'graduated' },
                          { value: 'rejected', label: 'rejected' },
                        ]}
                      />
                    </div>
                  ))}
                </div>
              )}

              {section === 'catalog' && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <form onSubmit={handleAddService} className="p-6 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 space-y-3">
                    <h2 className="font-display font-bold text-base">
                      {lang === 'ar' ? 'إضافة خدمة جديدة للكتالوج' : 'Add Catalog Service'}
                    </h2>
                    <SelectDropdown
                      fullWidth
                      value={svcCatId}
                      onChange={setSvcCatId}
                      options={categories.map((c) => ({
                        value: c.id,
                        label: pick(c.name_ar, c.name_en),
                      }))}
                    />
                    <Input
                      type="text"
                      required
                      value={svcNameAr}
                      onChange={(e) => setSvcNameAr(e.target.value)}
                      placeholder="اسم الخدمة بالعربية"
                    />
                    <Input
                      type="text"
                      required
                      value={svcNameEn}
                      onChange={(e) => setSvcNameEn(e.target.value)}
                      placeholder="Service Name (English)"
                    />
                    <Input
                      type="number"
                      required
                      value={svcPrice}
                      onChange={(e) => setSvcPrice(e.target.value)}
                      placeholder="Base Price EGP"
                      className="font-mono-tabular"
                    />
                    <Button type="submit" size="md">
                      {lang === 'ar' ? 'إضافة الخدمة' : 'Create Service'}
                    </Button>
                  </form>

                  <div className="p-6 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 space-y-3">
                    <h2 className="font-display font-bold text-base">
                      {lang === 'ar' ? 'إدارة مناطق التغطية' : 'Coverage Area Governance'}
                    </h2>
                    {coverageAreas.map((area) => (
                      <div key={area.id} className="flex items-center justify-between gap-3 py-2 border-b border-neutral-100 dark:border-neutral-800 text-xs">
                        <span>{pick(area.governorate_ar, area.governorate_en)} — {pick(area.city_ar, area.city_en)}</span>
                        <SelectDropdown
                          size="sm"
                          align="end"
                          value={area.status}
                          onChange={(nextStatus) => handleToggleCoverage(area.id, nextStatus)}
                          options={[
                            { value: 'active', label: 'active' },
                            { value: 'planned', label: 'planned' },
                            { value: 'suspended', label: 'suspended' },
                          ]}
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {section === 'settings' && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <form onSubmit={handleSaveSettings} className="p-6 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 space-y-4">
                    <h2 className="font-display font-bold text-base">
                      {lang === 'ar' ? 'قواعد التشغيل القابلة للتخصيص' : 'Configurable Business Rules'}
                    </h2>
                    <Field label={lang === 'ar' ? 'نموذج التسعير والتوجيه' : 'Pricing & Dispatch Mode'}>
                      <SelectDropdown
                        fullWidth
                        value={workflowMode}
                        onChange={setWorkflowMode}
                        options={[
                          { value: 'fixed_dispatch', label: 'fixed_dispatch (Fixed Central Pricing)' },
                          { value: 'quotation_enabled', label: 'quotation_enabled (Technician Quotations)' },
                        ]}
                      />
                    </Field>
                    <Field label={lang === 'ar' ? 'مدة الضمان الافتراضية (أيام)' : 'Default Warranty Days'}>
                      <Input
                        type="number"
                        value={warrantyDays}
                        onChange={(e) => setWarrantyDays(e.target.value)}
                        className="font-mono-tabular"
                      />
                    </Field>
                    <Field label={lang === 'ar' ? 'نسبة عمولة المنصة (عشري)' : 'Platform Commission Rate'}>
                      <Input
                        type="text"
                        value={commissionRate}
                        onChange={(e) => setCommissionRate(e.target.value)}
                        className="font-mono-tabular"
                      />
                    </Field>
                    <Button type="submit" size="md">
                      {lang === 'ar' ? 'حفظ الإعدادات' : 'Save Settings'}
                    </Button>
                  </form>

                  <div className="p-6 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 space-y-3">
                    <h2 className="font-display font-bold text-base flex items-center gap-2">
                      <FileText className="w-4 h-4 text-[#eab308]" />
                      <span>{lang === 'ar' ? 'سجل التدقيق الأمني' : 'Recent Audit Logs'}</span>
                    </h2>
                    <div className="max-h-72 overflow-y-auto divide-y divide-neutral-100 dark:divide-neutral-800 text-xs">
                      {auditLogs.map((l) => (
                        <div key={l.id} className="py-2 flex items-center justify-between gap-2">
                          <div>
                            <span className="font-mono-tabular font-bold">{l.action}</span>
                            <span className="text-neutral-500"> · {l.actor_role} · {l.entity_type}</span>
                          </div>
                          <span className="font-mono-tabular text-neutral-400">{formatDate(l.created_at)}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </motion.div>
          )}
        </main>
      </div>

      <ConfirmDialog
        open={Boolean(suspendTechTarget)}
        danger
        title={lang === 'ar' ? 'تأكيد إيقاف الفني' : 'Suspend Technician Account'}
        description={
          suspendTechTarget
            ? lang === 'ar'
              ? `هل أنت متأكد من تعليق حساب الفني "${suspendTechTarget.full_name}" وإيقاف استقبال المهام؟`
              : `Are you sure you want to suspend "${suspendTechTarget.full_name}" from receiving new dispatches?`
            : ''
        }
        confirmLabel={lang === 'ar' ? 'تأكيد الإيقاف' : 'Confirm Suspend'}
        cancelLabel={lang === 'ar' ? 'تراجع' : 'Cancel'}
        onClose={() => setSuspendTechTarget(null)}
        onConfirm={() => {
          if (suspendTechTarget) {
            handleTechApproval(suspendTechTarget.id, 'suspended');
            setSuspendTechTarget(null);
          }
        }}
      />

      <ImageLightbox src={lightboxSrc} onClose={() => setLightboxSrc(null)} />
    </div>
  );
}
