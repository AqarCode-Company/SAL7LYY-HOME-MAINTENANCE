import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  CheckCircle2,
  ClipboardCheck,
  LogOut,
  MapPin,
  MessageCircle,
  Phone,
  Star,
  Wallet,
  Wrench,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useI18n } from '../contexts/I18nContext';
import type { MaintenanceRequest, TechnicianReview } from '../types/domain';
import { StatusBadge } from '../components/ui/StatusBadge';
import { EmptyState, LoadingSkeleton } from '../components/ui/FeedbackStates';
import { Button, ImageLightbox, Input, ScrollTabs, StarRatingDisplay, Switch, Tooltip } from '../components/ui/Primitives';
import { AnimatedCounter, EASE_OUT_EXPO, SpotlightCard } from '../components/ui/MotionPrimitives';
import { LiveChatPanel } from '../components/ui/LiveChatWidget';

type TechTab = 'jobs' | 'reviews' | 'chat';

interface TechProfileResponse {
  technician: {
    id: string;
    approval_status: string;
    is_available: number;
    working_hours: string;
    commission_rate: number;
    rating_avg: number;
    completed_jobs_count: number;
    specialty_ar: string;
    specialty_en: string;
    branch_ar: string;
    branch_en: string;
    payout_method: string;
  };
  earnings: {
    grossEgp: number;
    commissionEgp: number;
    netPayoutEgp: number;
    completedInvoices: number;
  };
}

export function TechnicianPortalPage() {
  const { user, loading: authLoading, apiFetch, logout, pushToast } = useAuth();
  const { lang, pick, formatCurrency } = useI18n();
  const navigate = useNavigate();

  const [tab, setTab] = useState<TechTab>('jobs');
  const [profile, setProfile] = useState<TechProfileResponse | null>(null);
  const [jobs, setJobs] = useState<MaintenanceRequest[]>([]);
  const [reviews, setReviews] = useState<TechnicianReview[]>([]);
  const [selectedJob, setSelectedJob] = useState<MaintenanceRequest | null>(null);
  const [chatChannelId, setChatChannelId] = useState<string | null>(null);
  const [lightboxSrc, setLightboxSrc] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  // Report state
  const [inspectionNotes, setInspectionNotes] = useState('');
  const [diagnosis, setDiagnosis] = useState('');
  const [laborFee, setLaborFee] = useState('250');
  const [partName, setPartName] = useState('');
  const [partPrice, setPartPrice] = useState('0');
  const [completionNotes, setCompletionNotes] = useState('');
  const [customerSig, setCustomerSig] = useState('');

  // Quotation state
  const [quoteAmount, setQuoteAmount] = useState('300');
  const [quoteNotes, setQuoteNotes] = useState('');

  const loadData = async () => {
    if (!user || user.role !== 'Technician') return;
    setLoading(true);
    try {
      const [profRes, reqRes, revRes] = await Promise.all([
        apiFetch<TechProfileResponse>('/api/v1/technician/profile'),
        apiFetch<{ requests: MaintenanceRequest[] }>('/api/v1/requests'),
        apiFetch<{ reviews: TechnicianReview[] }>('/api/v1/technician/reviews'),
      ]);
      setProfile(profRes);
      setJobs(reqRes.requests || []);
      setReviews(revRes.reviews || []);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user?.role === 'Technician') loadData();
    const onRt = () => loadData();
    window.addEventListener('sal7lyy:realtime', onRt);
    return () => window.removeEventListener('sal7lyy:realtime', onRt);
  }, [user]);

  if (authLoading) {
    return (
      <div className="max-w-6xl mx-auto px-4 py-12">
        <LoadingSkeleton rows={4} />
      </div>
    );
  }

  if (!user || user.role !== 'Technician') {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-4">
        <Wrench className="w-8 h-8 text-[#eab308] mx-auto" />
        <h1 className="font-display text-2xl font-bold">
          {lang === 'ar' ? 'بوابة الفنيين — صلحلي' : 'Sal7lyy Technician Portal'}
        </h1>
        <p className="text-sm text-neutral-600 dark:text-neutral-400">
          {lang === 'ar'
            ? 'هذه البوابة مخصصة لحسابات الفنيين المسجلين والمعتمدين.'
            : 'This workspace is restricted to registered technician accounts.'}
        </p>
        <div className="flex justify-center gap-3">
          <Link to="/login" className="px-5 py-2.5 rounded-lg bg-[#fedd16] text-black font-bold text-sm">
            {lang === 'ar' ? 'تسجيل الدخول' : 'Sign In'}
          </Link>
          <Link to="/register?role=Technician" className="px-5 py-2.5 rounded-lg border border-neutral-300 dark:border-neutral-700 font-semibold text-sm">
            {lang === 'ar' ? 'التسجيل كفني' : 'Apply as Technician'}
          </Link>
        </div>
      </div>
    );
  }

  const toggleAvailability = async () => {
    if (!profile) return;
    try {
      await apiFetch('/api/v1/technician/availability', {
        method: 'PATCH',
        body: JSON.stringify({ isAvailable: !profile.technician.is_available }),
      });
      pushToast('success', lang === 'ar' ? 'تم تحديث حالة التوافر' : 'Availability updated');
      loadData();
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Failed');
    }
  };

  const advanceStatus = async (reqId: string, toStatus: string) => {
    try {
      await apiFetch(`/api/v1/requests/${reqId}/transition`, {
        method: 'POST',
        body: JSON.stringify({ toStatus }),
      });
      pushToast('success', lang === 'ar' ? 'تم تحديث حالة المهمة' : 'Job status updated');
      loadData();
      setSelectedJob(null);
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Transition failed');
    }
  };

  const submitJobReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedJob) return;
    try {
      const spareParts = partName.trim() ? [{ name: partName.trim(), qty: 1, unitPrice: Number(partPrice || 0) }] : [];
      await apiFetch(`/api/v1/requests/${selectedJob.id}/job-report`, {
        method: 'POST',
        body: JSON.stringify({
          inspectionNotes,
          diagnosis,
          spareParts,
          laborFeeEgp: Number(laborFee || 0),
          completionNotes,
          customerSignatureName: customerSig,
        }),
      });
      pushToast('success', lang === 'ar' ? 'تم حفظ تقرير الفحص والإنجاز' : 'Job report saved');
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Failed');
    }
  };

  const submitQuotation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedJob) return;
    try {
      await apiFetch(`/api/v1/requests/${selectedJob.id}/quotations`, {
        method: 'POST',
        body: JSON.stringify({ amountEgp: Number(quoteAmount), notes: quoteNotes }),
      });
      pushToast('success', lang === 'ar' ? 'تم إرسال عرض السعر' : 'Quotation submitted');
      loadData();
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Failed');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-neutral-200 dark:border-neutral-800">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold">{user.fullName}</h1>
          <div className="flex flex-wrap items-center gap-3 mt-1 text-xs text-neutral-500">
            <span>{pick(profile?.technician.specialty_ar, profile?.technician.specialty_en)}</span>
            <span>·</span>
            <span>{pick(profile?.technician.branch_ar, profile?.technician.branch_en)}</span>
            <span>·</span>
            {profile && <StatusBadge status={profile.technician.approval_status} />}
          </div>
        </div>
        <div className="flex items-center gap-3">
          {profile && (
            <Tooltip content={lang === 'ar' ? 'تفعيل أو إيقاف استقبال الطلبات الجديدة' : 'Toggle availability for new job dispatches'}>
              <div className="px-3 py-1.5 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900">
                <Switch
                  checked={Boolean(profile.technician.is_available)}
                  onChange={() => toggleAvailability()}
                  label={
                    profile.technician.is_available
                      ? lang === 'ar'
                        ? 'متاح لاستلام المهام'
                        : 'Available for Dispatch'
                      : lang === 'ar'
                      ? 'غير متاح مؤقتاً'
                      : 'Unavailable'
                  }
                />
              </div>
            </Tooltip>
          )}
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

      {profile && profile.technician.approval_status !== 'approved' && (
        <div className="p-4 rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 text-sm text-amber-900 dark:text-amber-200">
          {lang === 'ar'
            ? 'ملفك الفني قيد المراجعة من إدارة العمليات. سيتم تفعيل إسناد المهام بمجرد الاعتماد.'
            : 'Your technician profile is pending Operations verification. Dispatch assignments unlock once approved.'}
        </div>
      )}

      {/* Earnings & Performance Summary */}
      {profile && (
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
          <SpotlightCard className="p-5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900">
            <div className="text-xs text-neutral-500">{lang === 'ar' ? 'صافي المستحقات' : 'Net Earnings'}</div>
            <div className="font-mono-tabular text-xl sm:text-2xl font-bold mt-1">{formatCurrency(profile.earnings.netPayoutEgp)}</div>
          </SpotlightCard>
          <SpotlightCard className="p-5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900">
            <div className="text-xs text-neutral-500">{lang === 'ar' ? 'إجمالي الفواتير' : 'Gross Billed'}</div>
            <div className="font-mono-tabular text-xl sm:text-2xl font-bold mt-1">{formatCurrency(profile.earnings.grossEgp)}</div>
          </SpotlightCard>
          <SpotlightCard className="p-5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900">
            <div className="text-xs text-neutral-500">{lang === 'ar' ? 'نسبة عمولة المنصة' : 'Platform Fee'}</div>
            <div className="font-mono-tabular text-xl sm:text-2xl font-bold mt-1">
              <AnimatedCounter value={`${Math.round(profile.technician.commission_rate * 100)}%`} />
            </div>
          </SpotlightCard>
          <SpotlightCard className="p-5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900">
            <div className="text-xs text-neutral-500">{lang === 'ar' ? 'المهام المكتملة' : 'Completed Jobs'}</div>
            <div className="font-mono-tabular text-xl sm:text-2xl font-bold mt-1">
              <AnimatedCounter value={profile.technician.completed_jobs_count} />
            </div>
          </SpotlightCard>
          <SpotlightCard className="p-5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 col-span-2 lg:col-span-1">
            <div className="text-xs text-neutral-500">{lang === 'ar' ? 'متوسط التقييم' : 'Customer Rating'}</div>
            <div className="mt-1.5 flex items-center gap-2">
              <StarRatingDisplay rating={profile.technician.rating_avg || 0} size="sm" />
              <span className="text-xs text-neutral-500 font-mono-tabular">({reviews.length})</span>
            </div>
          </SpotlightCard>
        </div>
      )}

      <ScrollTabs
        activeId={tab}
        onChange={setTab}
        items={[
          { id: 'jobs', label: lang === 'ar' ? 'المهام المسندة' : 'Dispatched Jobs', icon: Wrench, count: jobs.length },
          { id: 'reviews', label: lang === 'ar' ? 'تقييمات العملاء' : 'Customer Reviews', icon: Star, count: reviews.length },
          { id: 'chat', label: lang === 'ar' ? 'المحادثة الفورية' : 'Live Job Chat', icon: MessageCircle },
        ]}
      />

      {loading ? (
        <LoadingSkeleton rows={4} />
      ) : (
        <motion.div
          key={tab}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.18, ease: EASE_OUT_EXPO }}
        >
        {tab === 'reviews' ? (
        reviews.length === 0 ? (
          <EmptyState
            title={lang === 'ar' ? 'لا توجد تقييمات بعد' : 'No Customer Reviews Yet'}
            description={
              lang === 'ar'
                ? 'ستظهر هنا تقييمات العملاء والصور المرفقة بعد إتمام مهام الصيانة.'
                : 'Customer star ratings and completion photos will appear here once jobs are completed.'
            }
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {reviews.map((rev) => (
              <div
                key={rev.id}
                className="p-5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="font-bold text-sm">{rev.customer_name}</div>
                    <div className="font-mono-tabular text-[11px] text-neutral-500">
                      {rev.reference_code} · {pick(rev.category_name_ar, rev.category_name_en)}
                    </div>
                  </div>
                  <StarRatingDisplay rating={rev.rating} size="sm" />
                </div>
                <div className="flex flex-wrap gap-4 text-[11px] text-neutral-500">
                  <span>
                    {lang === 'ar' ? 'الالتزام بالموعد:' : 'Punctuality:'}{' '}
                    <strong className="font-mono-tabular text-neutral-900 dark:text-white">{rev.punctuality_rating}/5</strong>
                  </span>
                  <span>
                    {lang === 'ar' ? 'جودة العمل:' : 'Quality:'}{' '}
                    <strong className="font-mono-tabular text-neutral-900 dark:text-white">{rev.quality_rating}/5</strong>
                  </span>
                </div>
                {rev.comment && <p className="text-xs sm:text-sm text-neutral-700 dark:text-neutral-300">{rev.comment}</p>}
                {rev.photos.length > 0 && (
                  <div className="grid grid-cols-4 gap-2 pt-1">
                    {rev.photos.map((url, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setLightboxSrc(url)}
                        className="aspect-square rounded-lg overflow-hidden border border-neutral-200 dark:border-neutral-700 hover:border-[#fedd16]"
                      >
                        <img src={url} alt={`Completion photo ${idx + 1}`} className="w-full h-full object-cover" loading="lazy" />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )
      ) : tab === 'chat' ? (
        <LiveChatPanel preferredChannelId={chatChannelId} />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-6 space-y-4">
            <h2 className="font-display text-lg font-bold flex items-center gap-2">
              <Wallet className="w-5 h-5 text-[#eab308]" />
              <span>{lang === 'ar' ? 'المهام المسندة والواردة' : 'Assigned & Incoming Jobs'}</span>
            </h2>
            {jobs.length === 0 ? (
              <EmptyState
                title={lang === 'ar' ? 'لا توجد مهام مسندة حالياً' : 'No Dispatched Jobs Yet'}
                description={
                  lang === 'ar'
                    ? 'ستظهر هنا طلبات الصيانة المسندة لك من مركز العمليات فور تعيينها.'
                    : 'Assigned maintenance jobs from Operations dispatch will appear here.'
                }
              />
            ) : (
              jobs.map((job) => (
                <div
                  key={job.id}
                  onClick={() => setSelectedJob(job)}
                  className={`p-5 rounded-xl border cursor-pointer transition-colors ${
                    selectedJob?.id === job.id
                      ? 'border-[#fedd16] bg-[#fedd16]/5'
                      : 'border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono-tabular text-xs font-bold text-neutral-500">{job.reference_code}</span>
                    <StatusBadge status={job.status} />
                  </div>
                  <div className="font-bold text-base mt-2">
                    {pick(job.category_name_ar, job.category_name_en)} — {job.customer_name}
                  </div>
                  <p className="text-sm text-neutral-600 dark:text-neutral-400 mt-1">{job.issue_description}</p>
                  <div className="mt-3 pt-3 border-t border-neutral-100 dark:border-neutral-800 flex flex-wrap gap-4 text-xs text-neutral-500">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5" />
                      {job.governorate} · {job.street_address}
                    </span>
                    <span className="inline-flex items-center gap-1 font-mono-tabular">
                      <Phone className="w-3.5 h-3.5" />
                      {job.customer_phone}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="lg:col-span-6">
            {!selectedJob ? (
              <div className="p-8 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 text-center text-sm text-neutral-500">
                {lang === 'ar'
                  ? 'اختر مهمة لتحديث مراحل التنفيذ أو كتابة تقرير المعاينة والإنجاز.'
                  : 'Select a job to update execution stage or submit an inspection & completion report.'}
              </div>
            ) : (
              <div className="p-6 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-display font-bold text-lg font-mono-tabular">{selectedJob.reference_code}</h3>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setChatChannelId(`req:${selectedJob.id}`);
                        setTab('chat');
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-neutral-200 dark:border-neutral-700 hover:border-[#fedd16] text-xs font-bold"
                    >
                      <MessageCircle className="w-3.5 h-3.5 text-[#eab308]" />
                      <span>{lang === 'ar' ? 'محادثة العميل' : 'Chat Customer'}</span>
                    </button>
                    <StatusBadge status={selectedJob.status} />
                  </div>
                </div>

                {/* Workflow Execution Buttons */}
                <div className="flex flex-wrap gap-2">
                  {selectedJob.status === 'technician_assigned' && (
                    <button
                      type="button"
                      onClick={() => advanceStatus(selectedJob.id, 'on_the_way')}
                      className="px-3.5 py-2 rounded-lg bg-[#fedd16] text-black text-xs font-bold"
                    >
                      {lang === 'ar' ? 'بدء التحرك للعميل' : 'Mark On The Way'}
                    </button>
                  )}
                  {['technician_assigned', 'on_the_way'].includes(selectedJob.status) && (
                    <button
                      type="button"
                      onClick={() => advanceStatus(selectedJob.id, 'inspection')}
                      className="px-3.5 py-2 rounded-lg bg-sky-600 text-white text-xs font-bold"
                    >
                      {lang === 'ar' ? 'بدء المعاينة المجانية' : 'Start Free Inspection'}
                    </button>
                  )}
                  {['inspection', 'waiting_parts', 'waiting_approval'].includes(selectedJob.status) && (
                    <button
                      type="button"
                      onClick={() => advanceStatus(selectedJob.id, 'in_progress')}
                      className="px-3.5 py-2 rounded-lg bg-amber-600 text-white text-xs font-bold"
                    >
                      {lang === 'ar' ? 'بدء الإصلاح' : 'Start Work'}
                    </button>
                  )}
                  {selectedJob.status === 'in_progress' && (
                    <>
                      <button
                        type="button"
                        onClick={() => advanceStatus(selectedJob.id, 'waiting_parts')}
                        className="px-3.5 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 text-xs font-semibold"
                      >
                        {lang === 'ar' ? 'بانتظار قطع غيار' : 'Waiting for Parts'}
                      </button>
                      <button
                        type="button"
                        onClick={() => advanceStatus(selectedJob.id, 'completed')}
                        className="px-3.5 py-2 rounded-lg bg-emerald-600 text-white text-xs font-bold inline-flex items-center gap-1"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>{lang === 'ar' ? 'إتمام وإصدار الفاتورة والضمان' : 'Complete & Issue Invoice'}</span>
                      </button>
                    </>
                  )}
                </div>

                {selectedJob.status === 'waiting_quotation' ? (
                  <form onSubmit={submitQuotation} className="space-y-3 pt-4 border-t border-neutral-200 dark:border-neutral-800">
                    <h4 className="font-bold text-sm">{lang === 'ar' ? 'تقديم عرض سعر' : 'Submit Quotation'}</h4>
                    <Input
                      type="number"
                      required
                      value={quoteAmount}
                      onChange={(e) => setQuoteAmount(e.target.value)}
                      placeholder="EGP"
                      className="font-mono-tabular"
                    />
                    <Input
                      type="text"
                      value={quoteNotes}
                      onChange={(e) => setQuoteNotes(e.target.value)}
                      placeholder={lang === 'ar' ? 'ملاحظات التنفيذ' : 'Execution notes'}
                    />
                    <Button type="submit" size="sm">
                      {lang === 'ar' ? 'إرسال العرض' : 'Send Quotation'}
                    </Button>
                  </form>
                ) : (
                  <form onSubmit={submitJobReport} className="space-y-3 pt-4 border-t border-neutral-200 dark:border-neutral-800">
                    <h4 className="font-bold text-sm flex items-center gap-1.5">
                      <ClipboardCheck className="w-4 h-4 text-[#eab308]" />
                      <span>{lang === 'ar' ? 'تقرير المعاينة وقطع الغيار' : 'Inspection & Completion Report'}</span>
                    </h4>
                    <Input
                      type="text"
                      required
                      value={inspectionNotes}
                      onChange={(e) => setInspectionNotes(e.target.value)}
                      placeholder={lang === 'ar' ? 'ملاحظات المعاينة' : 'Inspection notes'}
                    />
                    <Input
                      type="text"
                      required
                      value={diagnosis}
                      onChange={(e) => setDiagnosis(e.target.value)}
                      placeholder={lang === 'ar' ? 'التشخيص الفني للعطل' : 'Technical diagnosis'}
                    />
                    <div className="grid grid-cols-3 gap-2">
                      <Input
                        type="number"
                        value={laborFee}
                        onChange={(e) => setLaborFee(e.target.value)}
                        placeholder={lang === 'ar' ? 'المصنعية ج.م' : 'Labor EGP'}
                        className="font-mono-tabular"
                      />
                      <Input
                        type="text"
                        value={partName}
                        onChange={(e) => setPartName(e.target.value)}
                        placeholder={lang === 'ar' ? 'قطعة غيار (اختياري)' : 'Spare part'}
                      />
                      <Input
                        type="number"
                        value={partPrice}
                        onChange={(e) => setPartPrice(e.target.value)}
                        placeholder={lang === 'ar' ? 'سعر القطعة' : 'Part EGP'}
                        className="font-mono-tabular"
                      />
                    </div>
                    <Input
                      type="text"
                      value={completionNotes}
                      onChange={(e) => setCompletionNotes(e.target.value)}
                      placeholder={lang === 'ar' ? 'ملاحظات التسليم' : 'Completion notes'}
                    />
                    <Input
                      type="text"
                      value={customerSig}
                      onChange={(e) => setCustomerSig(e.target.value)}
                      placeholder={lang === 'ar' ? 'اسم العميل المؤكد للاستلام' : 'Customer confirmation name'}
                    />
                    <Button type="submit" size="sm">
                      {lang === 'ar' ? 'حفظ التقرير وتحديث التسعير' : 'Save Report & Update Invoice'}
                    </Button>
                  </form>
                )}
              </div>
            )}
          </div>
        </div>
      )}
        </motion.div>
      )}

      <ImageLightbox src={lightboxSrc} onClose={() => setLightboxSrc(null)} />
    </div>
  );
}
