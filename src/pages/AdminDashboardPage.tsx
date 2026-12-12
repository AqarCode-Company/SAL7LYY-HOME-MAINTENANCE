import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  Activity,
  BarChart3,
  CheckCircle2,
  Download,
  ExternalLink,
  FileText,
  GraduationCap,
  Headset,
  LayoutDashboard,
  LogOut,
  MapPin,
  MessageCircle,
  MessageSquare,
  RefreshCw,
  Search,
  Settings,
  ShieldCheck,
  Star,
  Users,
  Wrench,
  Zap,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useI18n } from '../contexts/I18nContext';
import type {
  CoverageArea,
  InvoiceItem,
  MaintenanceRequest,
  RequestStatus,
  ServiceCategory,
  ServiceItem,
  SupportTicket,
  TechnicianReview,
  TechnicianRow,
  WarrantyClaim,
} from '../types/domain';
import { StatusBadge } from '../components/ui/StatusBadge';
import { EmptyState, LoadingSkeleton } from '../components/ui/FeedbackStates';
import {
  Button,
  ConfirmDialog,
  Field,
  ImageLightbox,
  Input,
  Modal,
  SelectDropdown,
  StarRatingDisplay,
  Switch,
  Tooltip,
} from '../components/ui/Primitives';
import { AnimatedCounter, EASE_OUT_EXPO, SPRING_SNAPPY, SpotlightCard } from '../components/ui/MotionPrimitives';
import { LiveChatPanel } from '../components/ui/LiveChatWidget';
import { RealtimeAlertBar } from '../components/ui/RealtimeAlertBar';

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
    urgentPending?: number;
    activeJobs: number;
    completedJobs: number;
    cancelledJobs: number;
    totalRevenueEgp: number;
    paidRevenueEgp: number;
    totalCustomers: number;
    approvedTechs: number;
    pendingTechs: number;
    totalReviews?: number;
    avgRating?: number;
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
  const [refreshing, setRefreshing] = useState(false);
  const [overview, setOverview] = useState<OverviewData | null>(null);
  const [requests, setRequests] = useState<MaintenanceRequest[]>([]);
  const [technicians, setTechnicians] = useState<TechnicianRow[]>([]);
  const [customers, setCustomers] = useState<
    Array<{
      id: string;
      full_name: string;
      phone: string;
      email: string | null;
      is_verified: number;
      request_count: number;
      created_at: string;
    }>
  >([]);
  const [invoices, setInvoices] = useState<InvoiceItem[]>([]);
  const [claims, setClaims] = useState<WarrantyClaim[]>([]);
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [enrollments, setEnrollments] = useState<
    Array<{ id: string; title_ar: string; title_en: string; applicant_name: string; phone: string; governorate: string; status: string }>
  >([]);
  const [categories, setCategories] = useState<ServiceCategory[]>([]);
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [coverageAreas, setCoverageAreas] = useState<CoverageArea[]>([]);
  const [auditLogs, setAuditLogs] = useState<
    Array<{ id: string; actor_role: string; action: string; entity_type: string; created_at: string }>
  >([]);
  const [reviews, setReviews] = useState<TechnicianReview[]>([]);
  const [lightboxSrc, setLightboxSrc] = useState<string | null>(null);
  const [suspendTechTarget, setSuspendTechTarget] = useState<TechnicianRow | null>(null);
  const [detailRequest, setDetailRequest] = useState<MaintenanceRequest | null>(null);

  // Filters & Forms
  const [reqSearch, setReqSearch] = useState('');
  const [reqStatusFilter, setReqStatusFilter] = useState('all');
  const [reqUrgencyFilter, setReqUrgencyFilter] = useState<'all' | 'urgent' | 'standard'>('all');
  const [reqGovFilter, setReqGovFilter] = useState('all');
  const [techSearch, setTechSearch] = useState('');
  const [techStatusFilter, setTechStatusFilter] = useState('all');
  const [custSearch, setCustSearch] = useState('');
  const [financeStatusFilter, setFinanceStatusFilter] = useState('all');
  const [supportStatusFilter, setSupportStatusFilter] = useState('all');
  const [auditSearch, setAuditSearch] = useState('');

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

  const loadAll = async (silent = false) => {
    if (!isAdmin) return;
    if (!silent) setLoading(true);
    else setRefreshing(true);
    try {
      const [ov, rq, tc, cu, fn, wr, tk, ac, cat, svcRes, cov, setRes, aud, revRes] = await Promise.all([
        apiFetch<OverviewData>('/api/v1/admin/overview'),
        apiFetch<{ requests: MaintenanceRequest[] }>('/api/v1/requests'),
        apiFetch<{ technicians: TechnicianRow[] }>('/api/v1/admin/technicians'),
        apiFetch<{ customers: typeof customers }>('/api/v1/admin/customers'),
        apiFetch<{ invoices: InvoiceItem[] }>('/api/v1/admin/finance'),
        apiFetch<{ claims: WarrantyClaim[] }>('/api/v1/admin/warranties'),
        apiFetch<{ tickets: SupportTicket[] }>('/api/v1/support/tickets'),
        apiFetch<{ enrollments: typeof enrollments }>('/api/v1/admin/academy-enrollments'),
        fetch('/api/v1/catalog/categories').then((r) => r.json()),
        apiFetch<{ services: ServiceItem[] }>('/api/v1/admin/services'),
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
      setServices(svcRes.services || []);
      setCoverageAreas(cov.coverageAreas || []);
      setAuditLogs(aud.logs || []);
      setReviews(revRes.reviews || []);
      if (setRes.settings) {
        setWorkflowMode(setRes.settings.workflow_mode || 'fixed_dispatch');
        setWarrantyDays(setRes.settings.default_warranty_days || '30');
        setCommissionRate(setRes.settings.default_commission_rate || '0.20');
      }
    } catch {
      // ignore transient errors
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    if (isAdmin) loadAll();
    const onRt = () => loadAll(true);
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
      loadAll(true);
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Failed');
    }
  };

  const handleTransitionRequest = async (requestId: string, toStatus: RequestStatus) => {
    try {
      await apiFetch(`/api/v1/requests/${requestId}/transition`, {
        method: 'POST',
        body: JSON.stringify({ toStatus, reason: `Operations update by ${user.fullName}` }),
      });
      pushToast('success', lang === 'ar' ? 'تم تحديث حالة الطلب' : 'Request status updated');
      setDetailRequest(null);
      loadAll(true);
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Transition failed');
    }
  };

  const handleTechApproval = async (techId: string, approvalStatus: string) => {
    try {
      await apiFetch(`/api/v1/admin/technicians/${techId}/approval`, {
        method: 'PATCH',
        body: JSON.stringify({ approvalStatus }),
      });
      pushToast('success', lang === 'ar' ? 'تم تحديث حالة الفني' : 'Technician status updated');
      loadAll(true);
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Failed');
    }
  };

  const handleMarkInvoicePaid = async (invoiceId: string) => {
    try {
      await apiFetch(`/api/v1/admin/invoices/${invoiceId}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: 'paid', method: 'cash' }),
      });
      pushToast('success', lang === 'ar' ? 'تم تأكيد تحصيل الفاتورة' : 'Invoice marked as paid');
      loadAll(true);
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
      loadAll(true);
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
      loadAll(true);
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
      loadAll(true);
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
      loadAll(true);
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Failed');
    }
  };

  const handleToggleServiceActive = async (svcId: string, nextActive: boolean) => {
    try {
      await apiFetch(`/api/v1/admin/services/${svcId}`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: nextActive }),
      });
      pushToast('success', lang === 'ar' ? 'تم تحديث حالة الخدمة' : 'Service updated');
      loadAll(true);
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
      loadAll(true);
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

  const uniqueGovs = [...new Set(requests.map((r) => r.governorate).filter(Boolean))];

  const filteredRequests = requests.filter((r) => {
    const matchStatus = reqStatusFilter === 'all' || r.status === reqStatusFilter;
    const matchUrgency = reqUrgencyFilter === 'all' || r.urgency === reqUrgencyFilter;
    const matchGov = reqGovFilter === 'all' || r.governorate === reqGovFilter;
    const q = reqSearch.trim().toLowerCase();
    const matchSearch =
      !q ||
      r.reference_code.toLowerCase().includes(q) ||
      (r.customer_name || '').toLowerCase().includes(q) ||
      (r.customer_phone || '').toLowerCase().includes(q) ||
      r.city.toLowerCase().includes(q) ||
      r.governorate.toLowerCase().includes(q);
    return matchStatus && matchUrgency && matchGov && matchSearch;
  });

  const pendingDispatchQueue = requests.filter(
    (r) => !r.assigned_technician_id && r.status !== 'completed' && r.status !== 'cancelled'
  );

  const filteredTechnicians = technicians.filter((t) => {
    const matchStatus = techStatusFilter === 'all' || t.approval_status === techStatusFilter;
    const q = techSearch.trim().toLowerCase();
    const matchQ =
      !q ||
      t.full_name.toLowerCase().includes(q) ||
      t.phone.toLowerCase().includes(q) ||
      (t.specialty_en || '').toLowerCase().includes(q) ||
      (t.specialty_ar || '').toLowerCase().includes(q);
    return matchStatus && matchQ;
  });

  const filteredCustomers = customers.filter((c) => {
    const q = custSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      c.full_name.toLowerCase().includes(q) ||
      c.phone.toLowerCase().includes(q) ||
      (c.email || '').toLowerCase().includes(q)
    );
  });

  const filteredInvoices = invoices.filter(
    (inv) => financeStatusFilter === 'all' || inv.status === financeStatusFilter
  );

  const filteredTickets = tickets.filter(
    (t) => supportStatusFilter === 'all' || t.status === supportStatusFilter
  );

  const filteredLogs = auditLogs.filter((l) => {
    const q = auditSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      l.action.toLowerCase().includes(q) ||
      l.actor_role.toLowerCase().includes(q) ||
      l.entity_type.toLowerCase().includes(q)
    );
  });

  const maxCatCount = Math.max(1, ...(overview?.byCategory.map((c) => c.request_count) || [1]));
  const totalBilledEgp = overview?.kpis.totalRevenueEgp || 0;
  const paidRevenueEgp = overview?.kpis.paidRevenueEgp || 0;
  const collectionPct = totalBilledEgp > 0 ? Math.round((paidRevenueEgp / totalBilledEgp) * 100) : 0;
  const completionPct =
    overview && overview.kpis.totalRequests > 0
      ? Math.round((overview.kpis.completedJobs / overview.kpis.totalRequests) * 100)
      : 0;

  const openTicketCount = tickets.filter((t) => t.status === 'open' || t.status === 'in_progress').length;
  const openClaimCount = claims.filter((c) => c.status === 'submitted' || c.status === 'under_review').length;

  const sidebarItems: Array<{
    id: AdminSection;
    label: string;
    icon: typeof LayoutDashboard;
    badge?: number;
  }> = [
    { id: 'overview', label: lang === 'ar' ? 'نظرة عامة' : 'Overview', icon: LayoutDashboard },
    {
      id: 'requests',
      label: lang === 'ar' ? 'الطلبات والتوجيه' : 'Dispatch Queue',
      icon: Wrench,
      badge: pendingDispatchQueue.length,
    },
    { id: 'live-chat', label: lang === 'ar' ? 'المحادثة الفورية' : 'Live Dispatch Chat', icon: Headset },
    {
      id: 'technicians',
      label: lang === 'ar' ? 'الفنيون والاعتماد' : 'Technicians',
      icon: ShieldCheck,
      badge: overview?.kpis.pendingTechs || 0,
    },
    { id: 'reviews', label: lang === 'ar' ? 'تقييمات الخدمة' : 'Service Reviews', icon: Star },
    { id: 'customers', label: lang === 'ar' ? 'العملاء' : 'Customers', icon: Users },
    { id: 'finance', label: lang === 'ar' ? 'المالية والفواتير' : 'Finance', icon: BarChart3 },
    {
      id: 'warranties',
      label: lang === 'ar' ? 'مطالبات الضمان' : 'Warranties',
      icon: CheckCircle2,
      badge: openClaimCount,
    },
    {
      id: 'support',
      label: lang === 'ar' ? 'الدعم والشكاوى' : 'Support',
      icon: MessageSquare,
      badge: openTicketCount,
    },
    { id: 'academy', label: lang === 'ar' ? 'الأكاديمية' : 'Academy', icon: GraduationCap },
    { id: 'catalog', label: lang === 'ar' ? 'الخدمات والتغطية' : 'Services & Coverage', icon: MapPin },
    { id: 'settings', label: lang === 'ar' ? 'الإعدادات والسجل' : 'Settings & Audit', icon: Settings },
  ];

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-neutral-200 dark:border-neutral-800">
        <div>
          <div className="text-xs text-neutral-500 font-semibold flex items-center gap-2">
            <span className="font-mono-tabular">{user.role}</span>
            <span aria-hidden="true">·</span>
            <span>{user.fullName}</span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold mt-0.5">
            {lang === 'ar' ? 'مركز إدارة العمليات — صلحلي' : 'Sal7lyy Operations Console'}
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <Button
            variant="outline"
            size="sm"
            icon={RefreshCw}
            loading={refreshing}
            onClick={() => loadAll(true)}
          >
            {lang === 'ar' ? 'تحديث' : 'Refresh'}
          </Button>
          <Button variant="outline" size="sm" icon={Download} onClick={handleExportCsv}>
            {lang === 'ar' ? 'تصدير CSV' : 'Export CSV'}
          </Button>
          <Button
            variant="outline"
            size="sm"
            icon={LogOut}
            onClick={() => {
              logout();
              navigate('/');
            }}
          >
            {lang === 'ar' ? 'خروج' : 'Sign Out'}
          </Button>
        </div>
      </div>

      {/* Real-time Push Notifications & Alert Sound Control Strip */}
      <RealtimeAlertBar />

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
                  className={`relative flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 transition-colors ${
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
                  <span className="relative z-10 inline-flex items-center gap-2.5">
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </span>
                  {item.badge !== undefined && item.badge > 0 && (
                    <span
                      className={`relative z-10 font-mono-tabular text-[10px] px-1.5 py-0.5 rounded leading-none ${
                        active
                          ? 'bg-black/15 text-black'
                          : 'bg-neutral-200 dark:bg-neutral-800 text-neutral-800 dark:text-neutral-200'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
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
                  {/* 6-Card High-Signal Executive KPI Strip */}
                  <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-3.5">
                    <div className="p-4 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900">
                      <div className="text-xs text-neutral-500">{lang === 'ar' ? 'إجمالي الطلبات' : 'Total Requests'}</div>
                      <div className="font-mono-tabular text-2xl font-bold mt-1">
                        <AnimatedCounter value={overview.kpis.totalRequests} />
                      </div>
                      <div className="text-[11px] font-mono-tabular text-neutral-500 mt-1">
                        {overview.kpis.totalCustomers} {lang === 'ar' ? 'عميل مسجل' : 'customers'}
                      </div>
                    </div>

                    <div
                      onClick={() => setSection('requests')}
                      className={`p-4 rounded-xl border cursor-pointer transition-colors ${
                        overview.kpis.pendingRequests > 0
                          ? 'border-amber-300 dark:border-amber-800 bg-amber-50/40 dark:bg-amber-950/20'
                          : 'border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900'
                      }`}
                    >
                      <div className="text-xs text-neutral-500">{lang === 'ar' ? 'بانتظار التوجيه' : 'Pending Dispatch'}</div>
                      <div className="font-mono-tabular text-2xl font-bold mt-1">
                        <AnimatedCounter value={overview.kpis.pendingRequests} />
                      </div>
                      <div className="text-[11px] font-mono-tabular text-amber-700 dark:text-amber-400 mt-1">
                        {overview.kpis.urgentPending || 0} {lang === 'ar' ? 'عاجل' : 'urgent'}
                      </div>
                    </div>

                    <div className="p-4 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900">
                      <div className="text-xs text-neutral-500">{lang === 'ar' ? 'مهام ميدانية نشطة' : 'Active Field Jobs'}</div>
                      <div className="font-mono-tabular text-2xl font-bold mt-1">
                        <AnimatedCounter value={overview.kpis.activeJobs} />
                      </div>
                      <div className="text-[11px] font-mono-tabular text-neutral-500 mt-1">
                        {overview.kpis.approvedTechs} {lang === 'ar' ? 'فني معتمد' : 'approved techs'}
                      </div>
                    </div>

                    <div className="p-4 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900">
                      <div className="text-xs text-neutral-500">{lang === 'ar' ? 'المهام المكتملة' : 'Completed Jobs'}</div>
                      <div className="font-mono-tabular text-2xl font-bold mt-1">
                        <AnimatedCounter value={overview.kpis.completedJobs} />
                      </div>
                      <div className="text-[11px] font-mono-tabular text-emerald-600 dark:text-emerald-400 mt-1">
                        {completionPct}% {lang === 'ar' ? 'معدل الإنجاز' : 'completion'}
                      </div>
                    </div>

                    <div
                      onClick={() => setSection('finance')}
                      className="p-4 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 cursor-pointer hover:border-[#fedd16] transition-colors"
                    >
                      <div className="text-xs text-neutral-500">{lang === 'ar' ? 'الإيرادات المحصّلة' : 'Collected Revenue'}</div>
                      <div className="font-mono-tabular text-xl font-bold mt-1">
                        {formatCurrency(paidRevenueEgp)}
                      </div>
                      <div className="text-[11px] font-mono-tabular text-neutral-500 mt-1">
                        {collectionPct}% / {formatCurrency(totalBilledEgp)}
                      </div>
                    </div>

                    <div
                      onClick={() => setSection('reviews')}
                      className="p-4 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 cursor-pointer hover:border-[#fedd16] transition-colors"
                    >
                      <div className="text-xs text-neutral-500">{lang === 'ar' ? 'جودة الخدمة' : 'Service Rating'}</div>
                      <div className="font-mono-tabular text-2xl font-bold mt-1 flex items-center gap-1.5">
                        <span>{Number(overview.kpis.avgRating || 0).toFixed(1)}</span>
                        <Star className="w-4 h-4 fill-[#fedd16] text-[#eab308]" />
                      </div>
                      <div className="text-[11px] font-mono-tabular text-neutral-500 mt-1">
                        {overview.kpis.totalReviews || 0} {lang === 'ar' ? 'تقييم عميل' : 'verified reviews'}
                      </div>
                    </div>
                  </div>

                  {/* Quick Incoming Dispatch Queue inside Overview */}
                  <div className="p-6 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h2 className="font-display font-bold text-base flex items-center gap-2">
                          <Zap className="w-4 h-4 text-[#eab308]" />
                          <span>
                            {lang === 'ar'
                              ? `قائمة التوجيه الفوري (${pendingDispatchQueue.length})`
                              : `Live Unassigned Dispatch Queue (${pendingDispatchQueue.length})`}
                          </span>
                        </h2>
                        <p className="text-xs text-neutral-500 mt-0.5">
                          {lang === 'ar'
                            ? 'عيّن الفني المختص مباشرة من النظرة العامة فور وصول الطلبات.'
                            : 'Assign approved field technicians immediately as incoming requests arrive.'}
                        </p>
                      </div>
                      <Button size="sm" variant="outline" onClick={() => setSection('requests')}>
                        {lang === 'ar' ? 'عرض كل الطلبات' : 'Open Full Queue'}
                      </Button>
                    </div>

                    {pendingDispatchQueue.length === 0 ? (
                      <div className="py-5 text-center text-xs text-neutral-500 border border-dashed border-neutral-200 dark:border-neutral-800 rounded-xl">
                        {lang === 'ar'
                          ? 'جميع الطلبات الحالية تم توجيهها أو إكمالها.'
                          : 'All active requests are dispatched or completed.'}
                      </div>
                    ) : (
                      <div className="divide-y divide-neutral-100 dark:divide-neutral-800">
                        {pendingDispatchQueue.slice(0, 5).map((r) => (
                          <div key={r.id} className="py-3 flex flex-col lg:flex-row lg:items-center justify-between gap-3 text-xs">
                            <div className="space-y-0.5">
                              <div className="flex flex-wrap items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => setDetailRequest(r)}
                                  className="font-mono-tabular font-bold text-neutral-950 dark:text-white hover:underline"
                                >
                                  {r.reference_code}
                                </button>
                                <span aria-hidden="true">·</span>
                                <span className="font-semibold">{pick(r.category_name_ar, r.category_name_en)}</span>
                                {r.urgency === 'urgent' && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span className="font-bold text-rose-600 dark:text-rose-400">
                                      {lang === 'ar' ? 'عاجل' : 'Urgent'}
                                    </span>
                                  </>
                                )}
                                <StatusBadge status={r.status} />
                              </div>
                              <div className="text-neutral-500">
                                {r.customer_name} · {r.governorate} ({r.city}) · {r.preferred_date} {r.preferred_time_slot}
                              </div>
                            </div>
                            <div className="flex flex-wrap items-center gap-2 shrink-0">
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
                                {lang === 'ar' ? 'توجيه الآن' : 'Dispatch'}
                              </Button>
                              <Button size="sm" variant="outline" onClick={() => setDetailRequest(r)}>
                                {lang === 'ar' ? 'التفاصيل' : 'Inspect'}
                              </Button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Demand Analytics + Branch Activity + Live Feed */}
                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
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
                            <div className="flex items-center gap-3">
                              <StatusBadge status={b.status} />
                              <span className="font-mono-tabular font-bold text-sm">{b.request_count}</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="p-6 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 space-y-4">
                      <div className="flex items-center justify-between">
                        <h2 className="font-display font-bold text-base flex items-center gap-2">
                          <Activity className="w-4 h-4 text-[#eab308]" />
                          <span>{lang === 'ar' ? 'النشاط التشغيلي المباشر' : 'Recent Operations Feed'}</span>
                        </h2>
                        <button
                          type="button"
                          onClick={() => setSection('settings')}
                          className="text-xs font-semibold text-neutral-500 hover:underline"
                        >
                          {lang === 'ar' ? 'السجل الكامل' : 'All Logs'}
                        </button>
                      </div>
                      <div className="divide-y divide-neutral-100 dark:divide-neutral-800 text-xs max-h-60 overflow-y-auto">
                        {auditLogs.slice(0, 7).map((l) => (
                          <div key={l.id} className="py-2.5 flex items-center justify-between gap-2">
                            <div className="min-w-0">
                              <div className="font-mono-tabular font-bold truncate">{l.action}</div>
                              <div className="text-[11px] text-neutral-500 truncate">
                                {l.actor_role} · {l.entity_type}
                              </div>
                            </div>
                            <span className="font-mono-tabular text-[11px] text-neutral-400 shrink-0">
                              {formatDate(l.created_at)}
                            </span>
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
                        { id: 'customers', count: customers.length, descAr: 'سجل العملاء وحالات التوثيق', descEn: 'Customer directory & CRM' },
                        { id: 'finance', count: invoices.length, descAr: 'الفواتير والتحصيل والعمولات', descEn: 'Invoices, settlements & payouts' },
                        { id: 'warranties', count: claims.length, descAr: 'معالجة شكاوى ضمان 30 يوم', descEn: '30-day warranty claims desk' },
                        { id: 'support', count: tickets.length, descAr: 'تذاكر الدعم والرد الفوري', descEn: 'Support tickets & resolutions' },
                        { id: 'academy', count: enrollments.length, descAr: 'متدربو أكاديمية صلحلي', descEn: 'Vocational academy applicants' },
                        { id: 'catalog', count: services.length, descAr: 'الخدمات والأسعار ومناطق التغطية', descEn: 'Catalog pricing & coverage areas' },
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
                    <div className="w-full sm:w-64">
                      <Input
                        type="search"
                        icon={Search}
                        value={reqSearch}
                        onChange={(e) => setReqSearch(e.target.value)}
                        placeholder={lang === 'ar' ? 'ابحث برقم الطلب أو العميل أو الهاتف...' : 'Search ref, customer, phone, city...'}
                        className="!h-10"
                      />
                    </div>
                    <SelectDropdown
                      value={reqStatusFilter}
                      onChange={setReqStatusFilter}
                      label={lang === 'ar' ? 'الحالة' : 'Status'}
                      options={[
                        { value: 'all', label: lang === 'ar' ? 'كل الحالات' : 'All Statuses', badge: requests.length },
                        { value: 'submitted', label: 'submitted' },
                        { value: 'technician_assigned', label: 'technician_assigned' },
                        { value: 'on_the_way', label: 'on_the_way' },
                        { value: 'in_progress', label: 'in_progress' },
                        { value: 'completed', label: 'completed' },
                        { value: 'cancelled', label: 'cancelled' },
                      ]}
                      className="!h-10"
                    />
                    <SelectDropdown<'all' | 'urgent' | 'standard'>
                      value={reqUrgencyFilter}
                      onChange={setReqUrgencyFilter}
                      label={lang === 'ar' ? 'الأولوية' : 'Priority'}
                      options={[
                        { value: 'all', label: lang === 'ar' ? 'الكل' : 'All' },
                        { value: 'urgent', label: lang === 'ar' ? 'عاجل' : 'Urgent' },
                        { value: 'standard', label: lang === 'ar' ? 'اعتيادي' : 'Standard' },
                      ]}
                      className="!h-10"
                    />
                    {uniqueGovs.length > 0 && (
                      <SelectDropdown
                        value={reqGovFilter}
                        onChange={setReqGovFilter}
                        label={lang === 'ar' ? 'المحافظة' : 'Gov'}
                        options={[
                          { value: 'all', label: lang === 'ar' ? 'كل المحافظات' : 'All Areas' },
                          ...uniqueGovs.map((g) => ({ value: g, label: g })),
                        ]}
                        className="!h-10"
                      />
                    )}
                  </div>

                  {filteredRequests.length === 0 ? (
                    <EmptyState
                      title={lang === 'ar' ? 'لا توجد طلبات مطابقة' : 'No Matching Requests'}
                      description={
                        lang === 'ar'
                          ? 'جرّب تغيير معايير البحث أو الفلاتر لعرض طلبات الصيانة.'
                          : 'Try clearing your search or changing status/governorate filters.'
                      }
                    />
                  ) : (
                    <div className="overflow-x-auto border border-neutral-200 dark:border-neutral-800 rounded-xl bg-white dark:bg-neutral-900">
                      <table className="w-full min-w-[780px] text-xs text-start">
                        <thead className="border-b border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-950 text-neutral-500">
                          <tr>
                            <th className="p-3 text-start">{lang === 'ar' ? 'المرجع' : 'Ref'}</th>
                            <th className="p-3 text-start">{lang === 'ar' ? 'العميل' : 'Customer'}</th>
                            <th className="p-3 text-start">{lang === 'ar' ? 'القسم' : 'Trade'}</th>
                            <th className="p-3 text-start">{lang === 'ar' ? 'الموقع' : 'Location'}</th>
                            <th className="p-3 text-start">{lang === 'ar' ? 'الحالة' : 'Status'}</th>
                            <th className="p-3 text-start">{lang === 'ar' ? 'التوجيه والإجراءات' : 'Dispatch & Actions'}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800">
                          {filteredRequests.map((r) => (
                            <tr key={r.id} className="hover:bg-neutral-50/70 dark:hover:bg-neutral-800/30 transition-colors">
                              <td className="p-3">
                                <button
                                  type="button"
                                  onClick={() => setDetailRequest(r)}
                                  className="font-mono-tabular font-bold hover:text-[#eab308] hover:underline text-start"
                                >
                                  {r.reference_code}
                                </button>
                                <div className="text-[11px] text-neutral-500 mt-0.5">
                                  {r.urgency === 'urgent' ? (
                                    <span className="text-rose-600 dark:text-rose-400 font-bold">
                                      {lang === 'ar' ? 'عاجل' : 'Urgent'}
                                    </span>
                                  ) : (
                                    <span>{r.property_type}</span>
                                  )}
                                </div>
                              </td>
                              <td className="p-3">
                                <div className="font-semibold">{r.customer_name}</div>
                                <div className="font-mono-tabular text-neutral-500">{r.customer_phone}</div>
                              </td>
                              <td className="p-3">{pick(r.category_name_ar, r.category_name_en)}</td>
                              <td className="p-3">
                                {r.governorate} · {r.city}
                              </td>
                              <td className="p-3">
                                <StatusBadge status={r.status} />
                              </td>
                              <td className="p-3">
                                <div className="flex flex-wrap items-center gap-2">
                                  {r.technician_name ? (
                                    <span className="font-semibold text-neutral-800 dark:text-neutral-200">{r.technician_name}</span>
                                  ) : (
                                    <>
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
                                    </>
                                  )}
                                  <Tooltip content={lang === 'ar' ? 'عرض التفاصيل وإدارة الحالة' : 'Inspect details & status'}>
                                    <Button size="sm" variant="outline" onClick={() => setDetailRequest(r)}>
                                      {lang === 'ar' ? 'إدارة' : 'Manage'}
                                    </Button>
                                  </Tooltip>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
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
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="w-full sm:w-64">
                      <Input
                        type="search"
                        icon={Search}
                        value={techSearch}
                        onChange={(e) => setTechSearch(e.target.value)}
                        placeholder={lang === 'ar' ? 'ابحث باسم الفني أو الهاتف...' : 'Search technician or trade...'}
                        className="!h-10"
                      />
                    </div>
                    <SelectDropdown
                      value={techStatusFilter}
                      onChange={setTechStatusFilter}
                      label={lang === 'ar' ? 'الحالة' : 'Approval'}
                      options={[
                        { value: 'all', label: lang === 'ar' ? 'الكل' : 'All', badge: technicians.length },
                        { value: 'pending', label: 'pending' },
                        { value: 'under_review', label: 'under_review' },
                        { value: 'approved', label: 'approved' },
                        { value: 'suspended', label: 'suspended' },
                      ]}
                      className="!h-10"
                    />
                  </div>

                  {filteredTechnicians.length === 0 ? (
                    <EmptyState
                      title={lang === 'ar' ? 'لا يوجد فنيون مطابقون' : 'No Matching Technicians'}
                      description={lang === 'ar' ? 'لم يتم العثور على فنيين بهذا التصفية.' : 'Try adjusting search or status filter.'}
                    />
                  ) : (
                    <div className="overflow-x-auto border border-neutral-200 dark:border-neutral-800 rounded-xl bg-white dark:bg-neutral-900">
                      <table className="w-full min-w-[740px] text-xs">
                        <thead className="border-b border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-950 text-neutral-500">
                          <tr>
                            <th className="p-3 text-start">{lang === 'ar' ? 'الفني' : 'Technician'}</th>
                            <th className="p-3 text-start">{lang === 'ar' ? 'التخصص والفرع' : 'Specialty & Branch'}</th>
                            <th className="p-3 text-start">{lang === 'ar' ? 'التقييم والإنجاز' : 'Rating & Jobs'}</th>
                            <th className="p-3 text-start">{lang === 'ar' ? 'الحالة' : 'Approval'}</th>
                            <th className="p-3 text-start">{lang === 'ar' ? 'إجراء' : 'Action'}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800">
                          {filteredTechnicians.map((t) => (
                            <tr key={t.id} className="hover:bg-neutral-50/70 dark:hover:bg-neutral-800/30 transition-colors">
                              <td className="p-3">
                                <div className="font-bold">{t.full_name}</div>
                                <div className="font-mono-tabular text-neutral-500">{t.phone}</div>
                              </td>
                              <td className="p-3">
                                <div>{pick(t.specialty_ar, t.specialty_en)} · {pick(t.branch_ar, t.branch_en)}</div>
                                <div className="text-[11px] text-neutral-500 font-mono-tabular">{t.experience_years} yrs exp</div>
                              </td>
                              <td className="p-3">
                                <StarRatingDisplay rating={t.rating_avg} size="xs" />
                                <div className="text-[11px] text-neutral-500 font-mono-tabular mt-0.5">
                                  {t.completed_jobs_count} {lang === 'ar' ? 'مهمة' : 'jobs'}
                                </div>
                              </td>
                              <td className="p-3">
                                <StatusBadge status={t.approval_status} />
                              </td>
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
                </div>
              )}

              {section === 'customers' && (
                <div className="space-y-4">
                  <div className="w-full sm:w-72">
                    <Input
                      type="search"
                      icon={Search}
                      value={custSearch}
                      onChange={(e) => setCustSearch(e.target.value)}
                      placeholder={lang === 'ar' ? 'ابحث باسم العميل أو الهاتف...' : 'Search customer name or phone...'}
                      className="!h-10"
                    />
                  </div>
                  <div className="overflow-x-auto border border-neutral-200 dark:border-neutral-800 rounded-xl bg-white dark:bg-neutral-900">
                    <table className="w-full min-w-[620px] text-xs">
                      <thead className="border-b border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-950 text-neutral-500">
                        <tr>
                          <th className="p-3 text-start">{lang === 'ar' ? 'العميل' : 'Customer'}</th>
                          <th className="p-3 text-start">{lang === 'ar' ? 'الهاتف' : 'Phone'}</th>
                          <th className="p-3 text-start">{lang === 'ar' ? 'التوثيق' : 'Verified'}</th>
                          <th className="p-3 text-start">{lang === 'ar' ? 'الطلبات' : 'Requests'}</th>
                          <th className="p-3 text-start">{lang === 'ar' ? 'تاريخ التسجيل' : 'Joined'}</th>
                          <th className="p-3 text-start">{lang === 'ar' ? 'تواصل' : 'Chat'}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800">
                        {filteredCustomers.map((c) => (
                          <tr key={c.id} className="hover:bg-neutral-50/70 dark:hover:bg-neutral-800/30 transition-colors">
                            <td className="p-3 font-bold">{c.full_name}</td>
                            <td className="p-3 font-mono-tabular">{c.phone}</td>
                            <td className="p-3">
                              <span className={c.is_verified ? 'text-emerald-600 dark:text-emerald-400 font-semibold' : 'text-neutral-500'}>
                                {c.is_verified ? (lang === 'ar' ? 'موثق' : 'Verified') : lang === 'ar' ? 'غير موثق' : 'Unverified'}
                              </span>
                            </td>
                            <td className="p-3 font-mono-tabular">{c.request_count}</td>
                            <td className="p-3 font-mono-tabular">{formatDate(c.created_at)}</td>
                            <td className="p-3">
                              <Button
                                size="sm"
                                variant="outline"
                                icon={MessageCircle}
                                onClick={() =>
                                  window.dispatchEvent(new CustomEvent('sal7lyy:open-chat', { detail: { channelId: `dispatch:${c.id}` } }))
                                }
                              >
                                {lang === 'ar' ? 'محادثة' : 'Chat'}
                              </Button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {section === 'finance' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="p-4 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900">
                      <div className="text-xs text-neutral-500">{lang === 'ar' ? 'إجمالي الفواتير الصادرة' : 'Total Billed'}</div>
                      <div className="font-mono-tabular text-xl font-bold mt-1">{formatCurrency(totalBilledEgp)}</div>
                    </div>
                    <div className="p-4 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900">
                      <div className="text-xs text-neutral-500">{lang === 'ar' ? 'المحصّل الفعلي' : 'Paid Collected'}</div>
                      <div className="font-mono-tabular text-xl font-bold text-emerald-600 dark:text-emerald-400 mt-1">
                        {formatCurrency(paidRevenueEgp)}
                      </div>
                    </div>
                    <div className="p-4 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900">
                      <div className="text-xs text-neutral-500">{lang === 'ar' ? 'قيد التحصيل' : 'Outstanding'}</div>
                      <div className="font-mono-tabular text-xl font-bold text-amber-600 dark:text-amber-400 mt-1">
                        {formatCurrency(Math.max(0, totalBilledEgp - paidRevenueEgp))}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <SelectDropdown
                      value={financeStatusFilter}
                      onChange={setFinanceStatusFilter}
                      label={lang === 'ar' ? 'حالة الفاتورة' : 'Invoice Status'}
                      options={[
                        { value: 'all', label: lang === 'ar' ? 'الكل' : 'All', badge: invoices.length },
                        { value: 'issued', label: 'issued' },
                        { value: 'paid', label: 'paid' },
                        { value: 'void', label: 'void' },
                      ]}
                      className="!h-10"
                    />
                  </div>

                  {filteredInvoices.length === 0 ? (
                    <EmptyState
                      title={lang === 'ar' ? 'لا توجد فواتير مطابقة' : 'No Matching Invoices'}
                      description={lang === 'ar' ? 'تظهر الفواتير تلقائياً فور إتمام المهام.' : 'Invoices issue automatically upon job completion.'}
                    />
                  ) : (
                    <div className="overflow-x-auto border border-neutral-200 dark:border-neutral-800 rounded-xl bg-white dark:bg-neutral-900">
                      <table className="w-full min-w-[600px] text-xs">
                        <thead className="border-b border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-950 text-neutral-500">
                          <tr>
                            <th className="p-3 text-start">{lang === 'ar' ? 'الفاتورة' : 'Invoice'}</th>
                            <th className="p-3 text-start">{lang === 'ar' ? 'العميل' : 'Customer'}</th>
                            <th className="p-3 text-start">{lang === 'ar' ? 'الإجمالي' : 'Total'}</th>
                            <th className="p-3 text-start">{lang === 'ar' ? 'الحالة' : 'Status'}</th>
                            <th className="p-3 text-start">{lang === 'ar' ? 'تحصيل' : 'Settlement'}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800">
                          {filteredInvoices.map((inv) => (
                            <tr key={inv.id} className="hover:bg-neutral-50/70 dark:hover:bg-neutral-800/30 transition-colors">
                              <td className="p-3 font-mono-tabular font-bold">{inv.invoice_number}</td>
                              <td className="p-3">{inv.customer_name}</td>
                              <td className="p-3 font-mono-tabular font-bold">{formatCurrency(inv.total_egp)}</td>
                              <td className="p-3">
                                <StatusBadge status={inv.status} />
                              </td>
                              <td className="p-3">
                                {inv.status === 'issued' ? (
                                  <Button size="sm" onClick={() => handleMarkInvoicePaid(inv.id)}>
                                    {lang === 'ar' ? 'تأكيد التحصيل النقدي' : 'Mark Paid'}
                                  </Button>
                                ) : (
                                  <span className="font-mono-tabular text-neutral-400">
                                    {inv.paid_at ? formatDate(inv.paid_at) : '—'}
                                  </span>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {section === 'warranties' && (
                <div className="space-y-3">
                  {claims.length === 0 ? (
                    <EmptyState
                      title={lang === 'ar' ? 'لا توجد مطالبات ضمان مفتوحة' : 'No Warranty Claims'}
                      description={lang === 'ar' ? 'تظهر شكاوى ضمان 30 يوماً هنا فور رفعها من العملاء.' : 'Submitted 30-day warranty claims appear here for operations review.'}
                    />
                  ) : (
                    claims.map((c) => (
                      <div key={c.id} className="p-4 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 flex flex-wrap items-center justify-between gap-4 text-xs">
                        <div>
                          <div className="font-mono-tabular font-bold">{c.warranty_code} · {c.customer_name}</div>
                          <p className="text-neutral-600 dark:text-neutral-400 mt-1">{c.description}</p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <StatusBadge status={c.status} />
                          <Button size="sm" onClick={() => handleClaimResolve(c.id, 'approved')}>
                            {lang === 'ar' ? 'اعتماد' : 'Approve'}
                          </Button>
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => handleClaimResolve(c.id, 'resolved')}
                            className="!bg-emerald-600 !text-white hover:!bg-emerald-700"
                          >
                            {lang === 'ar' ? 'تم الحل' : 'Resolve'}
                          </Button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}

              {section === 'support' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center gap-3">
                    <SelectDropdown
                      value={supportStatusFilter}
                      onChange={setSupportStatusFilter}
                      label={lang === 'ar' ? 'الحالة' : 'Status'}
                      options={[
                        { value: 'all', label: lang === 'ar' ? 'كل التذاكر' : 'All Tickets', badge: tickets.length },
                        { value: 'open', label: 'open' },
                        { value: 'in_progress', label: 'in_progress' },
                        { value: 'resolved', label: 'resolved' },
                      ]}
                      className="!h-10"
                    />
                  </div>
                  {filteredTickets.length === 0 ? (
                    <EmptyState
                      title={lang === 'ar' ? 'لا توجد تذاكر دعم' : 'No Support Tickets'}
                      description={lang === 'ar' ? 'لا توجد تذاكر مطابقة للتصفية الحالية.' : 'No tickets match the current filter.'}
                    />
                  ) : (
                    <div className="space-y-3">
                      {filteredTickets.map((t) => (
                        <div key={t.id} className="p-4 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 space-y-3 text-xs">
                          <div className="flex items-center justify-between">
                            <span className="font-mono-tabular font-bold">{t.ticket_code} · {t.user_name}</span>
                            <StatusBadge status={t.status} />
                          </div>
                          <div className="font-bold text-sm">{t.subject}</div>
                          <div className="flex flex-wrap sm:flex-nowrap gap-2">
                            <Input
                              type="text"
                              value={replyTextMap[t.id] || ''}
                              onChange={(e) => setReplyTextMap((m) => ({ ...m, [t.id]: e.target.value }))}
                              placeholder={lang === 'ar' ? 'رد الدعم الفني...' : 'Support reply...'}
                              className="!h-10"
                            />
                            <Button size="md" onClick={() => handleTicketReply(t.id)}>
                              {lang === 'ar' ? 'رد وإغلاق' : 'Reply & Resolve'}
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {section === 'academy' && (
                <div className="space-y-3">
                  {enrollments.length === 0 ? (
                    <EmptyState
                      title={lang === 'ar' ? 'لا توجد طلبات التحاق بالأكاديمية' : 'No Academy Applications Yet'}
                      description={lang === 'ar' ? 'تظهر طلبات المتدربين هنا فور التقديم.' : 'Vocational academy enrollments appear here.'}
                    />
                  ) : (
                    enrollments.map((e) => (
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
                            loadAll(true);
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
                    ))
                  )}
                </div>
              )}

              {section === 'catalog' && (
                <div className="space-y-6">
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
                      <div className="max-h-72 overflow-y-auto divide-y divide-neutral-100 dark:divide-neutral-800">
                        {coverageAreas.map((area) => (
                          <div key={area.id} className="flex items-center justify-between gap-3 py-2 text-xs">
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
                  </div>

                  <div className="p-6 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 space-y-3">
                    <h2 className="font-display font-bold text-base">
                      {lang === 'ar' ? `خدمات الكتالوج (${services.length})` : `Catalog Services (${services.length})`}
                    </h2>
                    <div className="divide-y divide-neutral-100 dark:divide-neutral-800 text-xs max-h-80 overflow-y-auto">
                      {services.map((svc) => (
                        <div key={svc.id} className="py-2.5 flex flex-wrap items-center justify-between gap-3">
                          <div>
                            <div className="font-bold">{pick(svc.name_ar, svc.name_en)}</div>
                            <div className="text-[11px] text-neutral-500">
                              {pick(svc.category_name_ar, svc.category_name_en)} · {svc.estimated_minutes} min
                            </div>
                          </div>
                          <div className="flex items-center gap-4">
                            <span className="font-mono-tabular font-bold">{formatCurrency(svc.base_price_egp)}</span>
                            <Switch
                              checked={Boolean(svc.is_active ?? 1)}
                              onChange={(next) => handleToggleServiceActive(svc.id, next)}
                              label={Boolean(svc.is_active ?? 1) ? (lang === 'ar' ? 'نشطة' : 'Active') : (lang === 'ar' ? 'معطلة' : 'Paused')}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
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
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h2 className="font-display font-bold text-base flex items-center gap-2">
                        <FileText className="w-4 h-4 text-[#eab308]" />
                        <span>{lang === 'ar' ? 'سجل التدقيق الأمني' : 'Recent Audit Logs'}</span>
                      </h2>
                      <div className="w-48">
                        <Input
                          type="search"
                          icon={Search}
                          value={auditSearch}
                          onChange={(e) => setAuditSearch(e.target.value)}
                          placeholder={lang === 'ar' ? 'تصفية السجل...' : 'Filter audit...'}
                          className="!h-9 text-xs"
                        />
                      </div>
                    </div>
                    <div className="max-h-72 overflow-y-auto divide-y divide-neutral-100 dark:divide-neutral-800 text-xs">
                      {filteredLogs.map((l) => (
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

      {/* Request Inspection & Direct Operations Modal */}
      <Modal
        open={Boolean(detailRequest)}
        onClose={() => setDetailRequest(null)}
        title={detailRequest ? `${detailRequest.reference_code} · ${detailRequest.customer_name || ''}` : ''}
        subtitle={detailRequest ? `${detailRequest.governorate} · ${detailRequest.city}` : undefined}
        maxWidth="max-w-xl"
      >
        {detailRequest && (
          <div className="p-5 sm:p-6 space-y-4 text-xs sm:text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-neutral-200 dark:border-neutral-800">
              <StatusBadge status={detailRequest.status} />
              <div className="font-mono-tabular text-xs text-neutral-500">
                {detailRequest.preferred_date} · {detailRequest.preferred_time_slot}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <div className="text-neutral-500">{lang === 'ar' ? 'القسم / الخدمة' : 'Trade / Service'}</div>
                <div className="font-bold mt-0.5">
                  {pick(detailRequest.category_name_ar, detailRequest.category_name_en)}
                  {detailRequest.service_name_en ? ` · ${pick(detailRequest.service_name_ar, detailRequest.service_name_en)}` : ''}
                </div>
              </div>
              <div>
                <div className="text-neutral-500">{lang === 'ar' ? 'نوع العقار والعميل' : 'Property & Contact'}</div>
                <div className="font-bold mt-0.5">
                  {detailRequest.property_type} · <span className="font-mono-tabular">{detailRequest.customer_phone}</span>
                </div>
              </div>
              <div className="sm:col-span-2">
                <div className="text-neutral-500">{lang === 'ar' ? 'العنوان التفصيلي' : 'Street Address'}</div>
                <div className="font-medium mt-0.5 flex flex-wrap items-center gap-2">
                  <span>{detailRequest.street_address}</span>
                  {detailRequest.lat != null && detailRequest.lng != null && (
                    <a
                      href={`https://maps.google.com/?q=${detailRequest.lat},${detailRequest.lng}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-bold text-[#eab308] hover:underline"
                    >
                      <span>GPS</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              </div>
              <div className="sm:col-span-2">
                <div className="text-neutral-500">{lang === 'ar' ? 'وصف العطل' : 'Issue Description'}</div>
                <p className="mt-1 p-3 rounded-lg bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800">
                  {detailRequest.issue_description}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-neutral-200 dark:border-neutral-800">
              <div className="flex flex-wrap gap-2">
                {detailRequest.status === 'submitted' && (
                  <Button size="sm" variant="outline" onClick={() => handleTransitionRequest(detailRequest.id, 'pending_review')}>
                    {lang === 'ar' ? 'قيد المراجعة' : 'Mark Under Review'}
                  </Button>
                )}
                {['technician_assigned', 'on_the_way', 'inspection', 'in_progress'].includes(detailRequest.status) && (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => handleTransitionRequest(detailRequest.id, 'completed')}
                    className="!bg-emerald-600 !text-white"
                  >
                    {lang === 'ar' ? 'تحديد كمكتمل' : 'Complete Job'}
                  </Button>
                )}
                {detailRequest.status !== 'completed' && detailRequest.status !== 'cancelled' && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleTransitionRequest(detailRequest.id, 'cancelled')}
                    className="!border-rose-300 !text-rose-600"
                  >
                    {lang === 'ar' ? 'إلغاء الطلب' : 'Cancel'}
                  </Button>
                )}
              </div>
              <Button
                size="sm"
                icon={MessageCircle}
                onClick={() => {
                  const chId = detailRequest.assigned_technician_id
                    ? `req:${detailRequest.id}`
                    : `dispatch:${detailRequest.customer_id}`;
                  setDetailRequest(null);
                  window.dispatchEvent(new CustomEvent('sal7lyy:open-chat', { detail: { channelId: chId } }));
                }}
              >
                {lang === 'ar' ? 'فتح محادثة الطلب' : 'Open Chat'}
              </Button>
            </div>
          </div>
        )}
      </Modal>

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
