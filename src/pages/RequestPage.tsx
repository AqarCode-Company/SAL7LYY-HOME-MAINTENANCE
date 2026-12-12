import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { CheckCircle2, Lock } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useI18n } from '../contexts/I18nContext';
import type { CoverageArea, CustomerAddress, ServiceCategory, ServiceItem } from '../types/domain';
import { AnimatePresence, motion } from 'motion/react';
import { EASE_OUT_EXPO, MotionReveal, SPRING_SNAPPY } from '../components/ui/MotionPrimitives';
import { Button, Field, Input, SelectDropdown, Textarea } from '../components/ui/Primitives';
import { LocationPicker } from '../components/ui/LocationPicker';
import { getCachedCategories, getCachedCoverage, getCachedServices } from '../lib/catalogCache';

export function RequestPage() {
  const { user, apiFetch, setSession, pushToast } = useAuth();
  const { lang, pick, formatCurrency } = useI18n();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const [categories, setCategories] = useState<ServiceCategory[]>([]);
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [areas, setAreas] = useState<CoverageArea[]>([]);
  const [savedAddresses, setSavedAddresses] = useState<CustomerAddress[]>([]);

  const [categoryId, setCategoryId] = useState(searchParams.get('category') || '');
  const [serviceId, setServiceId] = useState(searchParams.get('service') || '');
  const [propertyType, setPropertyType] = useState<'residential' | 'commercial'>('residential');
  const [commercialSegment, setCommercialSegment] = useState('clinic');
  const [governorate, setGovernorate] = useState(searchParams.get('gov') || '');
  const [city, setCity] = useState('');
  const [streetAddress, setStreetAddress] = useState('');
  const [lat, setLat] = useState<number | null>(null);
  const [lng, setLng] = useState<number | null>(null);
  const [issueDescription, setIssueDescription] = useState('');
  const [preferredDate, setPreferredDate] = useState(() => new Date(Date.now() + 86400_000).toISOString().slice(0, 10));
  const [preferredTimeSlot, setPreferredTimeSlot] = useState('12:00 - 15:00');
  const [urgency, setUrgency] = useState<'standard' | 'urgent'>('standard');
  const [notes, setNotes] = useState('');

  // Quick inline registration when unauthenticated
  const [quickName, setQuickName] = useState('');
  const [quickPhone, setQuickPhone] = useState('');
  const [quickPassword, setQuickPassword] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([getCachedCategories(), getCachedServices(), getCachedCoverage()]).then(([c, s, cov]) => {
      const cats = c.categories || [];
      setCategories(cats);
      setServices(s.services || []);
      setAreas(cov.coverageAreas || []);
      if (!categoryId && cats[0]) setCategoryId(cats[0].id);
    });
  }, []);

  useEffect(() => {
    if (user) {
      apiFetch<{ addresses: CustomerAddress[] }>('/api/v1/customer/addresses')
        .then((res) => setSavedAddresses(res.addresses || []))
        .catch(() => {});
    }
  }, [user, apiFetch]);

  const categoryServices = services.filter((s) => s.category_id === categoryId);
  const selectedService = services.find((s) => s.id === serviceId);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      let activeTokenNeeded = !user;
      if (activeTokenNeeded) {
        if (!quickName.trim() || !/^01[0125][0-9]{8}$/.test(quickPhone.trim()) || quickPassword.length < 8) {
          setError(
            lang === 'ar'
              ? 'يرجى إدخال الاسم ورقم موبايل مصري صحيح وكلمة مرور (8 أحرف على الأقل) لإتمام الطلب.'
              : 'Please provide your full name, valid Egyptian mobile (01xxxxxxxxx), and password (min 8 chars).'
          );
          setSubmitting(false);
          return;
        }
        const regRes = await apiFetch<{ accessToken: string; user: Parameters<typeof setSession>[1] }>(
          '/api/v1/auth/register',
          {
            method: 'POST',
            body: JSON.stringify({
              fullName: quickName.trim(),
              phone: quickPhone.trim(),
              password: quickPassword,
              role: 'Customer',
            }),
          }
        );
        setSession(regRes.accessToken, regRes.user);
      }

      const res = await apiFetch<{ id: string; referenceCode: string }>('/api/v1/requests', {
        method: 'POST',
        body: JSON.stringify({
          categoryId,
          serviceId: serviceId || null,
          propertyType,
          commercialSegment: propertyType === 'commercial' ? commercialSegment : null,
          governorate,
          city,
          streetAddress,
          lat,
          lng,
          issueDescription,
          preferredDate,
          preferredTimeSlot,
          urgency,
          notes,
        }),
      });

      pushToast(
        'success',
        lang === 'ar'
          ? `تم تسجيل الطلب بنجاح: ${res.referenceCode}`
          : `Maintenance request submitted: ${res.referenceCode}`
      );
      navigate('/my-requests');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12">
      <MotionReveal className="mb-8">
        <h1 className="font-display text-3xl font-bold">
          {lang === 'ar' ? 'حجز طلب صيانة جديد' : 'New Maintenance Request'}
        </h1>
        <p className="text-sm text-neutral-600 dark:text-neutral-400 mt-2">
          {lang === 'ar'
            ? 'معاينة مجانية لتحديد العطل بدقة، وسعر محدد وثابت مع ضمان 30 يوم.'
            : 'Free on-site diagnostic inspection, centralized fixed pricing, and a 30-day warranty.'}
        </p>
      </MotionReveal>

      <MotionReveal delay={0.05}>
      <form
        onSubmit={handleSubmit}
        className="space-y-8 border border-neutral-200 dark:border-neutral-800 rounded-xl bg-white dark:bg-neutral-900 p-6 sm:p-8"
      >
        <AnimatePresence initial={false}>
          {error && (
            <motion.div
              role="alert"
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.16, ease: EASE_OUT_EXPO }}
              className="p-4 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-sm text-rose-800 dark:text-rose-200"
            >
              {error}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Step 1: Service Selection */}
        <div className="space-y-4">
          <h2 className="font-display font-bold text-lg">
            {lang === 'ar' ? '1. التخصص والخدمة' : '1. Trade & Service'}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label={lang === 'ar' ? 'قسم الصيانة' : 'Service Category'}>
              <SelectDropdown
                fullWidth
                value={categoryId}
                onChange={(next) => {
                  setCategoryId(next);
                  setServiceId('');
                }}
                options={categories.map((c) => ({
                  value: c.id,
                  label: pick(c.name_ar, c.name_en),
                }))}
              />
            </Field>

            <Field label={lang === 'ar' ? 'الخدمة المحددة (اختياري)' : 'Specific Service (Optional)'}>
              <SelectDropdown
                fullWidth
                value={serviceId}
                onChange={setServiceId}
                options={[
                  {
                    value: '',
                    label: lang === 'ar' ? 'معاينة مجانية وتحديد في الموقع' : 'Free Inspection & On-Site Diagnosis',
                  },
                  ...categoryServices.map((s) => ({
                    value: s.id,
                    label: pick(s.name_ar, s.name_en),
                    badge: formatCurrency(s.base_price_egp),
                  })),
                ]}
              />
            </Field>
          </div>

          <AnimatePresence initial={false}>
            {selectedService && (
              <motion.div
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.16, ease: EASE_OUT_EXPO }}
                className="p-3.5 rounded-lg bg-[#fedd16]/15 border border-[#fedd16]/40 text-xs flex items-center justify-between"
              >
                <span>{pick(selectedService.description_ar, selectedService.description_en)}</span>
                <span className="font-mono-tabular font-bold shrink-0">
                  {formatCurrency(selectedService.base_price_egp)}
                </span>
              </motion.div>
            )}
          </AnimatePresence>

          <Field label={lang === 'ar' ? 'وصف المشكلة' : 'Issue Description'}>
            <Textarea
              required
              rows={3}
              value={issueDescription}
              onChange={(e) => setIssueDescription(e.target.value)}
              placeholder={
                lang === 'ar'
                  ? 'اشرح العطل بالتفصيل (مثال: تسريب في خلاط المطبخ أو ضعف تبريد التكييف)...'
                  : 'Describe the fault clearly (e.g. kitchen faucet leak or AC cooling loss)...'
              }
            />
          </Field>
        </div>

        {/* Step 2: Property & Location */}
        <div className="space-y-4 pt-6 border-t border-neutral-200 dark:border-neutral-800">
          <h2 className="font-display font-bold text-lg">
            {lang === 'ar' ? '2. نوع العقار والموقع' : '2. Property & Location'}
          </h2>

          <div className="flex flex-wrap gap-3">
            {(['residential', 'commercial'] as const).map((pt) => {
              const active = propertyType === pt;
              return (
                <button
                  key={pt}
                  type="button"
                  onClick={() => setPropertyType(pt)}
                  className={`relative px-4 py-2 rounded-lg text-xs font-bold border transition-colors ${
                    active
                      ? 'text-black border-[#fedd16]'
                      : 'border-neutral-200 dark:border-neutral-700 text-neutral-700 dark:text-neutral-300'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="req-property-pill"
                      transition={SPRING_SNAPPY}
                      className="absolute inset-0 rounded-[7px] bg-[#fedd16]"
                    />
                  )}
                  <span className="relative z-10">
                    {pt === 'residential'
                      ? lang === 'ar'
                        ? 'عقار سكني (منزل / شقة)'
                        : 'Residential (Home / Apartment)'
                      : lang === 'ar'
                      ? 'منشأة تجارية / شركة'
                      : 'Commercial / Business Facility'}
                  </span>
                </button>
              );
            })}
          </div>

          <AnimatePresence initial={false}>
            {propertyType === 'commercial' && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.18, ease: EASE_OUT_EXPO }}
                className="overflow-visible"
              >
                <Field label={lang === 'ar' ? 'نوع المنشأة' : 'Organization Type'} className="w-full sm:w-72">
                  <SelectDropdown
                    fullWidth
                    value={commercialSegment}
                    onChange={setCommercialSegment}
                    options={[
                      { value: 'clinic', label: lang === 'ar' ? 'عيادة / كيان طبي' : 'Clinic / Medical Entity' },
                      { value: 'hotel', label: lang === 'ar' ? 'فندق' : 'Hotel' },
                      { value: 'restaurant', label: lang === 'ar' ? 'مطعم / كافيه' : 'Restaurant / Cafe' },
                      { value: 'office', label: lang === 'ar' ? 'شركة / مكتب' : 'Company / Office' },
                      { value: 'school', label: lang === 'ar' ? 'مؤسسة تعليمية' : 'Educational Institution' },
                      { value: 'retail', label: lang === 'ar' ? 'متجر / معرض' : 'Retail Store' },
                    ]}
                  />
                </Field>
              </motion.div>
            )}
          </AnimatePresence>

          {savedAddresses.length > 0 && (
            <div>
              <label className="block text-xs font-semibold mb-1.5">
                {lang === 'ar' ? 'اختر من عناوينك المحفوظة' : 'Select Saved Address'}
              </label>
              <div className="flex flex-wrap gap-2">
                {savedAddresses.map((addr) => (
                  <button
                    key={addr.id}
                    type="button"
                    onClick={() => {
                      setGovernorate(addr.governorate);
                      setCity(addr.city);
                      setStreetAddress(addr.street_address);
                      if (addr.lat && addr.lng) {
                        setLat(addr.lat);
                        setLng(addr.lng);
                      }
                    }}
                    className="px-3 py-1.5 rounded-lg border border-neutral-200 dark:border-neutral-700 text-xs hover:border-[#fedd16]"
                  >
                    {addr.label} ({addr.city})
                  </button>
                ))}
              </div>
            </div>
          )}

          <LocationPicker
            areas={areas}
            governorate={governorate}
            city={city}
            lat={lat}
            lng={lng}
            onChange={(loc) => {
              setGovernorate(loc.governorate);
              setCity(loc.city);
              setLat(loc.lat);
              setLng(loc.lng);
            }}
          />

          <Field label={lang === 'ar' ? 'العنوان التفصيلي (الشارع، رقم العقار، الدور)' : 'Detailed Street Address, Building & Floor'}>
            <Input
              type="text"
              required
              value={streetAddress}
              onChange={(e) => setStreetAddress(e.target.value)}
              placeholder={
                lang === 'ar' ? 'مثال: شارع الجمهورية، برج النيل، الدور الرابع' : 'e.g. Al-Gomhouria St, Nile Tower, Floor 4'
              }
            />
          </Field>
        </div>

        {/* Step 3: Schedule */}
        <div className="space-y-4 pt-6 border-t border-neutral-200 dark:border-neutral-800">
          <h2 className="font-display font-bold text-lg">
            {lang === 'ar' ? '3. الموعد والأولوية' : '3. Preferred Schedule'}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Field label={lang === 'ar' ? 'التاريخ المفضل' : 'Preferred Date'}>
              <Input
                type="date"
                required
                value={preferredDate}
                onChange={(e) => setPreferredDate(e.target.value)}
              />
            </Field>
            <Field label={lang === 'ar' ? 'الفترة الزمنية' : 'Time Window'}>
              <SelectDropdown
                fullWidth
                value={preferredTimeSlot}
                onChange={setPreferredTimeSlot}
                options={[
                  { value: '09:00 - 12:00', label: '09:00 - 12:00' },
                  { value: '12:00 - 15:00', label: '12:00 - 15:00' },
                  { value: '15:00 - 18:00', label: '15:00 - 18:00' },
                  { value: '18:00 - 21:00', label: '18:00 - 21:00' },
                ]}
              />
            </Field>
            <Field label={lang === 'ar' ? 'مستوى الاستعجال' : 'Urgency'}>
              <SelectDropdown<'standard' | 'urgent'>
                fullWidth
                value={urgency}
                onChange={setUrgency}
                options={[
                  { value: 'standard', label: lang === 'ar' ? 'موعد مجدول عادي' : 'Standard Scheduled' },
                  { value: 'urgent', label: lang === 'ar' ? 'عاجل (نفس اليوم)' : 'Urgent (Priority Dispatch)' },
                ]}
              />
            </Field>
          </div>

          <Field label={lang === 'ar' ? 'ملاحظات إضافية (اختياري)' : 'Additional Notes (Optional)'}>
            <Input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </Field>
        </div>

        {/* Inline Account Creation if not logged in */}
        {!user && (
          <div className="space-y-4 pt-6 border-t border-neutral-200 dark:border-neutral-800">
            <div className="flex items-center gap-2">
              <Lock className="w-4 h-4 text-[#eab308]" />
              <h2 className="font-display font-bold text-lg">
                {lang === 'ar' ? '4. بيانات التواصل وإنشاء حساب المتابعة' : '4. Contact & Account Setup'}
              </h2>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <Input
                type="text"
                required
                value={quickName}
                onChange={(e) => setQuickName(e.target.value)}
                placeholder={lang === 'ar' ? 'الاسم بالكامل' : 'Full Name'}
              />
              <Input
                type="tel"
                required
                value={quickPhone}
                onChange={(e) => setQuickPhone(e.target.value)}
                placeholder="01xxxxxxxxx"
                className="font-mono-tabular"
              />
              <Input
                type="password"
                required
                value={quickPassword}
                onChange={(e) => setQuickPassword(e.target.value)}
                placeholder={lang === 'ar' ? 'كلمة المرور (8+ أحرف)' : 'Password (8+ chars)'}
              />
            </div>
          </div>
        )}

        <div className="pt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-xs text-neutral-600 dark:text-neutral-400">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>
              {lang === 'ar'
                ? 'سيتم إشعارك فور مراجعة الطلب وتعيين الفني.'
                : 'You will receive real-time updates upon review and technician dispatch.'}
            </span>
          </div>
          <Button type="submit" size="lg" loading={submitting}>
            {submitting
              ? lang === 'ar'
                ? 'جاري إرسال الطلب...'
                : 'Submitting...'
              : lang === 'ar'
              ? 'تأكيد وإرسال الطلب'
              : 'Submit Maintenance Request'}
          </Button>
        </div>
      </form>
      </MotionReveal>
    </div>
  );
}
