import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  Calendar,
  CreditCard,
  FileText,
  LogOut,
  MapPin,
  MessageCircle,
  MessageSquare,
  Plus,
  ShieldCheck,
  Star,
  User,
  Wrench,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useI18n } from '../contexts/I18nContext';
import type {
  CustomerAddress,
  InvoiceItem,
  MaintenanceRequest,
  QuotationItem,
  RequestHistoryEntry,
  SupportTicket,
  TechnicianReview,
  WarrantyClaim,
  WarrantyItem,
} from '../types/domain';
import { StatusBadge } from '../components/ui/StatusBadge';
import { EmptyState, LoadingSkeleton } from '../components/ui/FeedbackStates';
import { Button, ConfirmDialog, ImageLightbox, Input, ScrollTabs, SelectDropdown, StarRatingDisplay, Textarea, Tooltip } from '../components/ui/Primitives';
import { EASE_OUT_EXPO } from '../components/ui/MotionPrimitives';
import { ReviewModal } from '../components/ui/ReviewModal';

type PortalTab = 'requests' | 'bookings' | 'invoices' | 'warranties' | 'support' | 'profile';

export function CustomerPortalPage({ initialTab }: { initialTab?: PortalTab }) {
  const { user, loading: authLoading, apiFetch, logout, pushToast } = useAuth();
  const { lang, pick, statusLabel, formatCurrency, formatDate } = useI18n();
  const location = useLocation();
  const navigate = useNavigate();

  const resolveTab = (): PortalTab => {
    if (initialTab) return initialTab;
    if (location.pathname.includes('bookings')) return 'bookings';
    if (location.pathname.includes('invoices')) return 'invoices';
    if (location.pathname.includes('warranties')) return 'warranties';
    if (location.pathname.includes('support')) return 'support';
    if (location.pathname.includes('profile')) return 'profile';
    return 'requests';
  };

  const [tab, setTab] = useState<PortalTab>(resolveTab);
  const [requests, setRequests] = useState<MaintenanceRequest[]>([]);
  const [selectedReqId, setSelectedReqId] = useState<string | null>(null);
  const [reqHistory, setReqHistory] = useState<RequestHistoryEntry[]>([]);
  const [reqQuotes, setReqQuotes] = useState<QuotationItem[]>([]);
  const [reqReview, setReqReview] = useState<TechnicianReview | null>(null);
  const [reviewTargetReq, setReviewTargetReq] = useState<MaintenanceRequest | null>(null);
  const [cancelTargetReq, setCancelTargetReq] = useState<MaintenanceRequest | null>(null);
  const [lightboxSrc, setLightboxSrc] = useState<string | null>(null);
  const [invoices, setInvoices] = useState<InvoiceItem[]>([]);
  const [warranties, setWarranties] = useState<WarrantyItem[]>([]);
  const [claims, setClaims] = useState<WarrantyClaim[]>([]);
  const [addresses, setAddresses] = useState<CustomerAddress[]>([]);
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [dataLoading, setDataLoading] = useState(true);

  // Forms
  const [claimWarrantyId, setClaimWarrantyId] = useState<string | null>(null);
  const [claimDesc, setClaimDesc] = useState('');
  const [addrLabel, setAddrLabel] = useState('');
  const [addrCity, setAddrCity] = useState('أسيوط');
  const [addrStreet, setAddrStreet] = useState('');
  const [ticketSubject, setTicketSubject] = useState('');
  const [ticketMessage, setTicketMessage] = useState('');
  const [ticketCategory, setTicketCategory] = useState('inquiry');
  const [verifyOtp, setVerifyOtp] = useState('');
  const [previewOtp, setPreviewOtp] = useState<string | null>(null);

  useEffect(() => {
    setTab(resolveTab());
  }, [location.pathname]);

  const loadAll = async () => {
    if (!user) return;
    setDataLoading(true);
    try {
      const [reqRes, invRes, warRes, addrRes, tktRes] = await Promise.all([
        apiFetch<{ requests: MaintenanceRequest[] }>('/api/v1/requests'),
        apiFetch<{ invoices: InvoiceItem[] }>('/api/v1/customer/invoices'),
        apiFetch<{ warranties: WarrantyItem[]; claims: WarrantyClaim[] }>('/api/v1/customer/warranties'),
        apiFetch<{ addresses: CustomerAddress[] }>('/api/v1/customer/addresses'),
        apiFetch<{ tickets: SupportTicket[] }>('/api/v1/support/tickets'),
      ]);
      setRequests(reqRes.requests || []);
      setInvoices(invRes.invoices || []);
      setWarranties(warRes.warranties || []);
      setClaims(warRes.claims || []);
      setAddresses(addrRes.addresses || []);
      setTickets(tktRes.tickets || []);
    } catch {
      // ignore
    } finally {
      setDataLoading(false);
    }
  };

  useEffect(() => {
    if (user) loadAll();
    const onRealtime = () => loadAll();
    window.addEventListener('sal7lyy:realtime', onRealtime);
    return () => window.removeEventListener('sal7lyy:realtime', onRealtime);
  }, [user]);

  useEffect(() => {
    if (!selectedReqId || !user) return;
    apiFetch<{ history: RequestHistoryEntry[]; quotations: QuotationItem[]; review?: TechnicianReview | null }>(
      `/api/v1/requests/${selectedReqId}`
    )
      .then((res) => {
        setReqHistory(res.history || []);
        setReqQuotes(res.quotations || []);
        setReqReview(res.review ?? null);
      })
      .catch(() => {});
  }, [selectedReqId, user]);

  if (authLoading) {
    return (
      <div className="max-w-6xl mx-auto px-4 py-12">
        <LoadingSkeleton rows={5} />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-4">
        <h1 className="font-display text-2xl font-bold">
          {lang === 'ar' ? 'بوابة العميل — صلحلي' : 'Sal7lyy Customer Portal'}
        </h1>
        <p className="text-sm text-neutral-600 dark:text-neutral-400">
          {lang === 'ar'
            ? 'قم بتسجيل الدخول لمتابعة طلبات الصيانة، الفواتير، الضمانات، وتذاكر الدعم.'
            : 'Sign in to track your maintenance requests, invoices, warranties, and support tickets.'}
        </p>
        <div className="flex justify-center gap-3 pt-2">
          <Link to="/login" className="px-5 py-2.5 rounded-lg bg-[#fedd16] text-black font-bold text-sm">
            {lang === 'ar' ? 'تسجيل الدخول' : 'Sign In'}
          </Link>
          <Link to="/request" className="px-5 py-2.5 rounded-lg border border-neutral-300 dark:border-neutral-700 font-semibold text-sm">
            {lang === 'ar' ? 'احجز طلب جديد' : 'Book Maintenance'}
          </Link>
        </div>
      </div>
    );
  }

  const handleCancelRequest = async (id: string) => {
    try {
      await apiFetch(`/api/v1/requests/${id}/transition`, {
        method: 'POST',
        body: JSON.stringify({ toStatus: 'cancelled', reason: 'Cancelled by customer' }),
      });
      pushToast('info', lang === 'ar' ? 'تم إلغاء الطلب' : 'Request cancelled');
      loadAll();
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Failed');
    }
  };

  const handleAcceptQuote = async (reqId: string, qId: string) => {
    try {
      await apiFetch(`/api/v1/requests/${reqId}/quotations/${qId}/accept`, { method: 'POST' });
      pushToast('success', lang === 'ar' ? 'تم قبول عرض السعر وتعيين الفني' : 'Quotation accepted');
      loadAll();
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Failed');
    }
  };

  const handlePayInvoice = async (invoiceId: string, method: 'cash' | 'card') => {
    try {
      const res = await apiFetch<{ status: string; message?: string }>(`/api/v1/customer/invoices/${invoiceId}/pay`, {
        method: 'POST',
        body: JSON.stringify({ method, idempotencyKey: `pay-${invoiceId}-${method}` }),
      });
      pushToast('info', res.message || (lang === 'ar' ? 'تم تأكيد الدفع بنجاح' : 'Payment confirmed'));
      loadAll();
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Payment error');
    }
  };

  const handleSubmitClaim = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!claimWarrantyId) return;
    try {
      await apiFetch(`/api/v1/customer/warranties/${claimWarrantyId}/claim`, {
        method: 'POST',
        body: JSON.stringify({ description: claimDesc }),
      });
      setClaimWarrantyId(null);
      setClaimDesc('');
      pushToast('success', lang === 'ar' ? 'تم إرسال طلب تفعيل الضمان' : 'Warranty claim submitted');
      loadAll();
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Failed');
    }
  };

  const handleAddAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/v1/customer/addresses', {
        method: 'POST',
        body: JSON.stringify({
          label: addrLabel,
          propertyType: 'residential',
          governorate: 'أسيوط',
          city: addrCity,
          streetAddress: addrStreet,
          isDefault: addresses.length === 0,
        }),
      });
      setAddrLabel('');
      setAddrStreet('');
      pushToast('success', lang === 'ar' ? 'تم حفظ العنوان' : 'Address saved');
      loadAll();
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Failed');
    }
  };

  const handleCreateTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/v1/support/tickets', {
        method: 'POST',
        body: JSON.stringify({ category: ticketCategory, subject: ticketSubject, message: ticketMessage }),
      });
      setTicketSubject('');
      setTicketMessage('');
      pushToast('success', lang === 'ar' ? 'تم فتح تذكرة الدعم' : 'Support ticket created');
      loadAll();
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Failed');
    }
  };

  const handleRequestOtp = async () => {
    try {
      const res = await apiFetch<{ previewCode?: string }>('/api/v1/auth/request-verification', { method: 'POST' });
      setPreviewOtp(res.previewCode || 'Sent');
      pushToast('info', lang === 'ar' ? 'تم إرسال رمز التحقق' : 'Verification code generated');
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Failed');
    }
  };

  const handleVerifyOtp = async () => {
    try {
      await apiFetch('/api/v1/auth/verify-code', { method: 'POST', body: JSON.stringify({ code: verifyOtp }) });
      pushToast('success', lang === 'ar' ? 'تم توثيق الهاتف بنجاح' : 'Phone verified');
      setPreviewOtp(null);
      setVerifyOtp('');
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Invalid code');
    }
  };

  const navItems: Array<{ id: PortalTab; label: string; icon: typeof Wrench; path: string }> = [
    { id: 'requests', label: lang === 'ar' ? 'طلباتي' : 'Requests', icon: Wrench, path: '/my-requests' },
    { id: 'bookings', label: lang === 'ar' ? 'المواعيد' : 'Bookings', icon: Calendar, path: '/my-bookings' },
    { id: 'invoices', label: lang === 'ar' ? 'الفواتير' : 'Invoices', icon: CreditCard, path: '/my-invoices' },
    { id: 'warranties', label: lang === 'ar' ? 'الضمانات' : 'Warranties', icon: ShieldCheck, path: '/my-warranties' },
    { id: 'support', label: lang === 'ar' ? 'الدعم' : 'Support', icon: MessageSquare, path: '/support' },
    { id: 'profile', label: lang === 'ar' ? 'الملف الشخصي' : 'Profile', icon: User, path: '/profile' },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 mb-8 border-b border-neutral-200 dark:border-neutral-800">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold">{user.fullName}</h1>
          <p className="text-xs text-neutral-500 dark:text-neutral-400 font-mono-tabular mt-1">
            {user.phone} {user.email ? `· ${user.email}` : ''}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Link
            to="/request"
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#fedd16] hover:bg-[#e5c60d] text-black text-xs font-bold whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>{lang === 'ar' ? 'طلب صيانة جديد' : 'New Request'}</span>
          </Link>
          <button
            type="button"
            onClick={() => {
              logout();
              navigate('/');
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg border border-neutral-200 dark:border-neutral-700 text-xs font-semibold hover:border-rose-400"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>{lang === 'ar' ? 'خروج' : 'Sign Out'}</span>
          </button>
        </div>
      </div>

      {/* Portal Tabs */}
      <div className="mb-8">
        <ScrollTabs
          items={navItems}
          activeId={tab}
          onChange={(next) => {
            const match = navItems.find((i) => i.id === next);
            setTab(next);
            if (match) navigate(match.path);
          }}
        />
      </div>

      {dataLoading ? (
        <LoadingSkeleton rows={4} />
      ) : (
        <motion.div
          key={tab}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.18, ease: EASE_OUT_EXPO }}
        >
          {/* REQUESTS & BOOKINGS */}
          {(tab === 'requests' || tab === 'bookings') && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-7 space-y-4">
                {requests.length === 0 ? (
                  <EmptyState
                    title={lang === 'ar' ? 'لا توجد طلبات صيانة بعد' : 'No Maintenance Requests Yet'}
                    description={
                      lang === 'ar'
                        ? 'ابدأ بحجز أول طلب صيانة لمنزلك أو شركتك مع معاينة مجانية.'
                        : 'Create your first maintenance request with a free diagnostic inspection.'
                    }
                    actionLabel={lang === 'ar' ? 'احجز طلب صيانة' : 'Request Maintenance'}
                    onAction={() => navigate('/request')}
                  />
                ) : (
                  requests.map((r) => (
                    <div
                      key={r.id}
                      onClick={() => setSelectedReqId(r.id)}
                      className={`p-5 rounded-xl border cursor-pointer transition-colors ${
                        selectedReqId === r.id
                          ? 'border-[#fedd16] bg-[#fedd16]/5'
                          : 'border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 hover:border-neutral-300 dark:hover:border-neutral-700'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-3">
                        <span className="font-mono-tabular text-xs font-bold text-neutral-500">
                          {r.reference_code}
                        </span>
                        <StatusBadge status={r.status} />
                      </div>
                      <h3 className="font-display font-bold text-base mt-2">
                        {pick(r.category_name_ar, r.category_name_en)}
                        {r.service_name_ar ? ` — ${pick(r.service_name_ar, r.service_name_en)}` : ''}
                      </h3>
                      <p className="text-sm text-neutral-600 dark:text-neutral-400 mt-1 line-clamp-2">
                        {r.issue_description}
                      </p>
                      <div className="mt-3 pt-3 border-t border-neutral-100 dark:border-neutral-800 flex flex-wrap items-center justify-between gap-2 text-xs text-neutral-500">
                        <span className="font-mono-tabular">
                          {r.preferred_date} · {r.preferred_time_slot}
                        </span>
                        {r.agreed_price_egp != null && (
                          <span className="font-mono-tabular font-bold text-neutral-900 dark:text-white">
                            {formatCurrency(r.agreed_price_egp)}
                          </span>
                        )}
                      </div>
                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <Tooltip
                            content={
                              r.assigned_technician_id
                                ? lang === 'ar'
                                  ? 'محادثة مباشرة مع الفني والعمليات'
                                  : 'Live chat with Technician & Dispatch'
                                : lang === 'ar'
                                ? 'التواصل مع غرفة العمليات'
                                : 'Chat with Operations Dispatch'
                            }
                          >
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                window.dispatchEvent(
                                  new CustomEvent('sal7lyy:open-chat', {
                                    detail: {
                                      channelId: r.assigned_technician_id ? `req:${r.id}` : `dispatch:${user.id}`,
                                    },
                                  })
                                );
                              }}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-neutral-200 dark:border-neutral-700 hover:border-[#fedd16] text-xs font-semibold text-neutral-800 dark:text-neutral-200 whitespace-nowrap shrink-0"
                            >
                              <MessageCircle className="w-3.5 h-3.5 text-[#eab308]" />
                              <span>
                                {r.assigned_technician_id
                                  ? lang === 'ar'
                                    ? 'محادثة الفني'
                                    : 'Chat Tech'
                                  : lang === 'ar'
                                  ? 'محادثة العمليات'
                                  : 'Chat Dispatch'}
                              </span>
                            </button>
                          </Tooltip>

                          {r.status === 'completed' && r.assigned_technician_id && (
                            r.review_id ? (
                              <span className="inline-flex items-center gap-1.5 text-xs text-neutral-700 dark:text-neutral-300">
                                <StarRatingDisplay rating={r.review_rating || 5} size="xs" />
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setReviewTargetReq(r);
                                }}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#fedd16] hover:bg-[#e5c60d] text-black text-xs font-bold whitespace-nowrap shrink-0"
                              >
                                <Star className="w-3.5 h-3.5 fill-black" />
                                <span>{lang === 'ar' ? 'تقييم الفني وإرفاق صور' : 'Rate & Upload Photos'}</span>
                              </button>
                            )
                          )}
                        </div>

                        {['submitted', 'pending_review', 'scheduled'].includes(r.status) && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setCancelTargetReq(r);
                            }}
                            className="text-xs font-semibold text-rose-600 hover:underline"
                          >
                            {lang === 'ar' ? 'إلغاء الطلب' : 'Cancel Request'}
                          </button>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>

              {/* Request Detail Timeline & Quotations */}
              <div className="lg:col-span-5">
                <div className="p-6 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 sticky top-24">
                  {!selectedReqId ? (
                    <p className="text-sm text-neutral-500 text-center py-8">
                      {lang === 'ar'
                        ? 'اختر طلباً لعرض سجل الحالات وعروض الأسعار وتفاصيل الفني.'
                        : 'Select a request to inspect status history, quotations, and assigned technician.'}
                    </p>
                  ) : (
                    <div className="space-y-5">
                      <h3 className="font-display font-bold text-base">
                        {lang === 'ar' ? 'سجل متابعة الطلب' : 'Request Timeline'}
                      </h3>
                      <ol className="space-y-3 border-s border-neutral-200 dark:border-neutral-800 ps-4">
                        {reqHistory.map((h) => (
                          <li key={h.id} className="text-xs">
                            <div className="font-bold text-neutral-900 dark:text-neutral-100">
                              {statusLabel(h.to_status)}
                            </div>
                            <div className="text-neutral-500 mt-0.5">
                              {formatDate(h.created_at)} · {h.actor_role}
                            </div>
                            {h.reason && <div className="text-neutral-600 dark:text-neutral-400 mt-0.5">{h.reason}</div>}
                          </li>
                        ))}
                      </ol>

                      {reqQuotes.length > 0 && (
                        <div className="pt-4 border-t border-neutral-200 dark:border-neutral-800 space-y-3">
                          <h4 className="font-bold text-sm">
                            {lang === 'ar' ? 'عروض الأسعار المقدمة' : 'Submitted Quotations'}
                          </h4>
                          {reqQuotes.map((q) => (
                            <div
                              key={q.id}
                              className="p-3 rounded-lg border border-neutral-200 dark:border-neutral-800 text-xs space-y-2"
                            >
                              <div className="flex items-center justify-between font-bold">
                                <span>{q.technician_name}</span>
                                <span className="font-mono-tabular">{formatCurrency(q.amount_egp)}</span>
                              </div>
                              {q.notes && <p className="text-neutral-500">{q.notes}</p>}
                              {q.status === 'pending' && (
                                <button
                                  type="button"
                                  onClick={() => handleAcceptQuote(selectedReqId, q.id)}
                                  className="px-3 py-1.5 rounded bg-[#fedd16] text-black font-bold"
                                >
                                  {lang === 'ar' ? 'قبول العرض' : 'Accept Quotation'}
                                </button>
                              )}
                            </div>
                          ))}
                        </div>
                      )}

                      {reqReview && (
                        <div className="pt-4 border-t border-neutral-200 dark:border-neutral-800 space-y-3">
                          <div className="flex items-center justify-between">
                            <h4 className="font-bold text-sm">
                              {lang === 'ar' ? 'تقييمك للخدمة' : 'Your Service Review'}
                            </h4>
                            <StarRatingDisplay rating={reqReview.rating} size="sm" />
                          </div>
                          <div className="grid grid-cols-2 gap-2 text-[11px] text-neutral-500">
                            <div>
                              {lang === 'ar' ? 'الالتزام بالموعد:' : 'Punctuality:'}{' '}
                              <span className="font-mono-tabular font-bold text-neutral-900 dark:text-neutral-100">
                                {reqReview.punctuality_rating}/5
                              </span>
                            </div>
                            <div>
                              {lang === 'ar' ? 'جودة العمل:' : 'Quality:'}{' '}
                              <span className="font-mono-tabular font-bold text-neutral-900 dark:text-neutral-100">
                                {reqReview.quality_rating}/5
                              </span>
                            </div>
                          </div>
                          {reqReview.comment && (
                            <p className="text-xs text-neutral-700 dark:text-neutral-300 leading-relaxed">
                              {reqReview.comment}
                            </p>
                          )}
                          {reqReview.photos.length > 0 && (
                            <div className="grid grid-cols-4 gap-2">
                              {reqReview.photos.map((url, idx) => (
                                <button
                                  key={idx}
                                  type="button"
                                  onClick={() => setLightboxSrc(url)}
                                  className="aspect-square rounded-lg overflow-hidden border border-neutral-200 dark:border-neutral-700 hover:border-[#fedd16]"
                                >
                                  <img
                                    src={url}
                                    alt={`Review photo ${idx + 1}`}
                                    className="w-full h-full object-cover"
                                    loading="lazy"
                                  />
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* INVOICES */}
          {tab === 'invoices' && (
            <div className="space-y-4">
              {invoices.length === 0 ? (
                <EmptyState
                  title={lang === 'ar' ? 'لا توجد فواتير صادرة بعد' : 'No Invoices Issued Yet'}
                  description={
                    lang === 'ar'
                      ? 'تصدر الفواتير الإلكترونية تلقائياً فور اكتمال أعمال الصيانة.'
                      : 'Digital invoices are automatically issued once a maintenance job is completed.'
                  }
                />
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {invoices.map((inv) => (
                    <div
                      key={inv.id}
                      className="p-5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 space-y-3"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono-tabular text-xs font-bold">{inv.invoice_number}</span>
                        <StatusBadge status={inv.status} />
                      </div>
                      <div className="text-sm font-semibold">
                        {pick(inv.category_name_ar, inv.category_name_en)} ·{' '}
                        <span className="font-mono-tabular text-xs text-neutral-500">{inv.reference_code}</span>
                      </div>
                      <div className="grid grid-cols-3 gap-2 text-xs pt-2 border-t border-neutral-100 dark:border-neutral-800">
                        <div>
                          <div className="text-neutral-500">{lang === 'ar' ? 'المصنعية' : 'Labor'}</div>
                          <div className="font-mono-tabular font-semibold">{formatCurrency(inv.subtotal_egp)}</div>
                        </div>
                        <div>
                          <div className="text-neutral-500">{lang === 'ar' ? 'قطع الغيار' : 'Parts'}</div>
                          <div className="font-mono-tabular font-semibold">{formatCurrency(inv.parts_egp)}</div>
                        </div>
                        <div>
                          <div className="text-neutral-500">{lang === 'ar' ? 'الإجمالي' : 'Total'}</div>
                          <div className="font-mono-tabular font-bold text-sm">{formatCurrency(inv.total_egp)}</div>
                        </div>
                      </div>
                      {inv.status === 'issued' && (
                        <div className="flex flex-wrap gap-2 pt-2">
                          <button
                            type="button"
                            onClick={() => handlePayInvoice(inv.id, 'cash')}
                            className="px-3.5 py-2 rounded-lg bg-[#fedd16] hover:bg-[#e5c60d] text-black text-xs font-bold"
                          >
                            {lang === 'ar' ? 'تأكيد السداد نقداً' : 'Confirm Cash Payment'}
                          </button>
                          <button
                            type="button"
                            onClick={() => handlePayInvoice(inv.id, 'card')}
                            className="px-3.5 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 text-xs font-semibold"
                          >
                            {lang === 'ar' ? 'طلب سداد إلكتروني' : 'Online Payment Intent'}
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* WARRANTIES */}
          {tab === 'warranties' && (
            <div className="space-y-6">
              {warranties.length === 0 ? (
                <EmptyState
                  title={lang === 'ar' ? 'لا توجد شهادات ضمان بعد' : 'No Active Warranties Yet'}
                  description={
                    lang === 'ar'
                      ? 'يتم إصدار ضمان 30 يوماً تلقائياً عند إتمام كل عملية صيانة.'
                      : 'A 30-day warranty is issued automatically upon job completion.'
                  }
                />
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {warranties.map((w) => (
                    <div
                      key={w.id}
                      className="p-5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 space-y-3"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono-tabular text-xs font-bold">{w.warranty_code}</span>
                        <StatusBadge status={w.status} />
                      </div>
                      <div className="font-display font-bold text-base">
                        {pick(w.service_name_ar, w.service_name_en)}
                      </div>
                      <div className="text-xs text-neutral-500 font-mono-tabular">
                        {formatDate(w.starts_at)} — {formatDate(w.ends_at)} ({w.duration_days} {lang === 'ar' ? 'يوم' : 'days'})
                      </div>
                      {w.status === 'active' && (
                        <button
                          type="button"
                          onClick={() => setClaimWarrantyId(w.id)}
                          className="px-3.5 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 hover:border-[#fedd16] text-xs font-bold"
                        >
                          {lang === 'ar' ? 'تقديم طلب صيانة ضمن الضمان' : 'Submit Warranty Claim'}
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {claimWarrantyId && (
                <form
                  onSubmit={handleSubmitClaim}
                  className="p-5 rounded-xl border border-[#fedd16] bg-[#fedd16]/5 space-y-3 max-w-xl"
                >
                  <h3 className="font-bold text-sm">
                    {lang === 'ar' ? 'تفاصيل مطالبة الضمان' : 'Warranty Claim Details'}
                  </h3>
                  <textarea
                    required
                    rows={3}
                    value={claimDesc}
                    onChange={(e) => setClaimDesc(e.target.value)}
                    placeholder={lang === 'ar' ? 'اشرح سبب تفعيل الضمان...' : 'Describe the recurring issue...'}
                    className="w-full p-3 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-950 text-sm"
                  />
                  <div className="flex gap-2">
                    <button type="submit" className="px-4 py-2 rounded-lg bg-[#fedd16] text-black text-xs font-bold">
                      {lang === 'ar' ? 'إرسال المطالبة' : 'Submit Claim'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setClaimWarrantyId(null)}
                      className="px-4 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 text-xs"
                    >
                      {lang === 'ar' ? 'إلغاء' : 'Cancel'}
                    </button>
                  </div>
                </form>
              )}

              {claims.length > 0 && (
                <div className="space-y-2">
                  <h3 className="font-bold text-sm">{lang === 'ar' ? 'مطالبات الضمان المسجلة' : 'Submitted Claims'}</h3>
                  {claims.map((c) => (
                    <div
                      key={c.id}
                      className="p-4 rounded-lg border border-neutral-200 dark:border-neutral-800 text-xs flex items-center justify-between"
                    >
                      <div>
                        <span className="font-mono-tabular font-bold">{c.warranty_code}</span> — {c.description}
                      </div>
                      <StatusBadge status={c.status} />
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* SUPPORT TICKETS */}
          {tab === 'support' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-5">
                <form
                  onSubmit={handleCreateTicket}
                  className="p-6 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 space-y-4"
                >
                  <h2 className="font-display font-bold text-lg">
                    {lang === 'ar' ? 'فتح تذكرة دعم أو شكوى' : 'Open Support Ticket / Complaint'}
                  </h2>
                  <SelectDropdown
                    fullWidth
                    value={ticketCategory}
                    onChange={setTicketCategory}
                    options={[
                      { value: 'inquiry', label: lang === 'ar' ? 'استفسار عام' : 'General Inquiry' },
                      { value: 'complaint', label: lang === 'ar' ? 'شكوى خدمة' : 'Service Complaint' },
                      { value: 'billing', label: lang === 'ar' ? 'الفواتير والمدفوعات' : 'Billing' },
                      { value: 'warranty', label: lang === 'ar' ? 'الضمان' : 'Warranty' },
                    ]}
                  />
                  <Input
                    type="text"
                    required
                    value={ticketSubject}
                    onChange={(e) => setTicketSubject(e.target.value)}
                    placeholder={lang === 'ar' ? 'عنوان التذكرة' : 'Subject'}
                  />
                  <Textarea
                    required
                    rows={3}
                    value={ticketMessage}
                    onChange={(e) => setTicketMessage(e.target.value)}
                    placeholder={lang === 'ar' ? 'التفاصيل...' : 'Details...'}
                  />
                  <Button type="submit" fullWidth>
                    {lang === 'ar' ? 'إرسال التذكرة' : 'Submit Ticket'}
                  </Button>
                </form>
              </div>

              <div className="lg:col-span-7 space-y-3">
                {tickets.length === 0 ? (
                  <EmptyState
                    title={lang === 'ar' ? 'لا توجد تذاكر دعم' : 'No Support Tickets'}
                    description={
                      lang === 'ar'
                        ? 'فريق خدمة العملاء متاح عبر الرقم 01505820795 أو عبر التذاكر هنا.'
                        : 'Our customer support team is available at 01505820795 or via tickets here.'
                    }
                  />
                ) : (
                  tickets.map((tkt) => (
                    <div
                      key={tkt.id}
                      className="p-4 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 flex items-center justify-between gap-4"
                    >
                      <div>
                        <div className="font-mono-tabular text-xs text-neutral-500">
                          {tkt.ticket_code} · {tkt.category}
                        </div>
                        <div className="font-bold text-sm mt-0.5">{tkt.subject}</div>
                      </div>
                      <StatusBadge status={tkt.status} />
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* PROFILE & ADDRESSES */}
          {tab === 'profile' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-5 space-y-4">
                <div className="p-6 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 space-y-4">
                  <h2 className="font-display font-bold text-lg">
                    {lang === 'ar' ? 'توثيق رقم الهاتف' : 'Phone Verification'}
                  </h2>
                  <p className="text-xs text-neutral-600 dark:text-neutral-400">
                    {user.isVerified
                      ? lang === 'ar'
                        ? 'رقم هاتفك موثق بنجاح.'
                        : 'Your phone number is verified.'
                      : lang === 'ar'
                      ? 'قم بتوثيق رقم هاتفك لتسريع تأكيد الزيارات.'
                      : 'Verify your phone number to confirm bookings faster.'}
                  </p>
                  {!user.isVerified && (
                    <div className="space-y-3">
                      <button
                        type="button"
                        onClick={handleRequestOtp}
                        className="px-4 py-2 rounded-lg bg-[#fedd16] text-black text-xs font-bold"
                      >
                        {lang === 'ar' ? 'إرسال رمز التحقق' : 'Send Verification Code'}
                      </button>
                      {previewOtp && (
                        <div className="p-3 rounded-lg bg-neutral-100 dark:bg-neutral-800 text-xs space-y-2">
                          <div>
                            {lang === 'ar' ? 'رمز المعاينة (بيئة التطوير):' : 'Dev Preview OTP:'}{' '}
                            <span className="font-mono-tabular font-bold">{previewOtp}</span>
                          </div>
                          <div className="flex gap-2">
                            <input
                              type="text"
                              value={verifyOtp}
                              onChange={(e) => setVerifyOtp(e.target.value)}
                              placeholder="6-digit OTP"
                              className="h-9 px-2.5 rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 text-xs font-mono-tabular"
                            />
                            <button
                              type="button"
                              onClick={handleVerifyOtp}
                              className="px-3 h-9 rounded bg-emerald-600 text-white text-xs font-bold"
                            >
                              {lang === 'ar' ? 'تأكيد' : 'Verify'}
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <form
                  onSubmit={handleAddAddress}
                  className="p-6 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 space-y-3"
                >
                  <h2 className="font-display font-bold text-lg">
                    {lang === 'ar' ? 'إضافة عنوان محفوظ' : 'Save New Address'}
                  </h2>
                  <input
                    type="text"
                    required
                    value={addrLabel}
                    onChange={(e) => setAddrLabel(e.target.value)}
                    placeholder={lang === 'ar' ? 'اسم العنوان (المنزل / العيادة)' : 'Label (Home / Clinic)'}
                    className="w-full h-10 px-3 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-950 text-sm"
                  />
                  <input
                    type="text"
                    required
                    value={addrCity}
                    onChange={(e) => setAddrCity(e.target.value)}
                    placeholder={lang === 'ar' ? 'المدينة / الحي' : 'City / District'}
                    className="w-full h-10 px-3 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-950 text-sm"
                  />
                  <input
                    type="text"
                    required
                    value={addrStreet}
                    onChange={(e) => setAddrStreet(e.target.value)}
                    placeholder={lang === 'ar' ? 'الشارع ورقم العقار' : 'Street & Building'}
                    className="w-full h-10 px-3 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-950 text-sm"
                  />
                  <button type="submit" className="w-full h-10 rounded-lg bg-[#fedd16] text-black text-xs font-bold">
                    {lang === 'ar' ? 'حفظ العنوان' : 'Save Address'}
                  </button>
                </form>
              </div>

              <div className="lg:col-span-7 space-y-3">
                <h2 className="font-display font-bold text-lg">
                  {lang === 'ar' ? 'العناوين المحفوظة' : 'Saved Addresses'}
                </h2>
                {addresses.length === 0 ? (
                  <EmptyState
                    title={lang === 'ar' ? 'لا توجد عناوين محفوظة' : 'No Saved Addresses'}
                    description={lang === 'ar' ? 'أضف عناوينك لتسريع طلبات الصيانة القادمة.' : 'Save frequent properties for faster checkout.'}
                  />
                ) : (
                  addresses.map((a) => (
                    <div
                      key={a.id}
                      className="p-4 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 flex items-center justify-between gap-4"
                    >
                      <div className="flex items-start gap-3">
                        <MapPin className="w-4 h-4 text-[#eab308] mt-0.5 shrink-0" />
                        <div>
                          <div className="font-bold text-sm">{a.label}</div>
                          <div className="text-xs text-neutral-500">
                            {a.governorate} · {a.city} · {a.street_address}
                          </div>
                        </div>
                      </div>
                      <FileText className="w-4 h-4 text-neutral-400" />
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </motion.div>
      )}

      <ReviewModal
        request={reviewTargetReq}
        onClose={() => setReviewTargetReq(null)}
        onSubmitted={(rev) => {
          setReviewTargetReq(null);
          if (selectedReqId === rev.request_id) {
            setReqReview(rev);
          }
          loadAll();
        }}
      />

      <ConfirmDialog
        open={Boolean(cancelTargetReq)}
        danger
        title={lang === 'ar' ? 'تأكيد إلغاء طلب الصيانة' : 'Cancel Maintenance Request'}
        description={
          cancelTargetReq
            ? lang === 'ar'
              ? `هل ترغب في إلغاء الطلب رقم ${cancelTargetReq.reference_code}؟ لا يمكن التراجع بعد الإلغاء.`
              : `Are you sure you want to cancel request ${cancelTargetReq.reference_code}?`
            : ''
        }
        confirmLabel={lang === 'ar' ? 'تأكيد الإلغاء' : 'Yes, Cancel Request'}
        cancelLabel={lang === 'ar' ? 'الاحتفاظ بالطلب' : 'Keep Request'}
        onClose={() => setCancelTargetReq(null)}
        onConfirm={() => {
          if (cancelTargetReq) {
            handleCancelRequest(cancelTargetReq.id);
            setCancelTargetReq(null);
          }
        }}
      />

      <ImageLightbox
        src={lightboxSrc}
        onClose={() => setLightboxSrc(null)}
      />
    </div>
  );
}
