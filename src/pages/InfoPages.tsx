import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Building2, CheckCircle2, GraduationCap, Mail, MapPin, Phone, ShieldCheck, Wrench } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useI18n } from '../contexts/I18nContext';
import type { AcademyCourse, Branch, CoverageArea, FaqItem } from '../types/domain';
import { CoverageMap } from '../components/ui/CoverageMap';
import { getCachedCoverage, getCachedFaqs } from '../lib/catalogCache';
import { MotionReveal, SpotlightCard, StaggerGroup, StaggerItem, TactileButtonWrapper } from '../components/ui/MotionPrimitives';
import { AccordionItem, Button, Field, Input, SelectDropdown } from '../components/ui/Primitives';

export function HowItWorksPage() {
  const { lang } = useI18n();
  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-12 space-y-10">
      <MotionReveal>
        <h1 className="font-display text-3xl font-bold">
          {lang === 'ar' ? 'كيف تعمل منصة صلحلي؟' : 'How Sal7lyy Operates'}
        </h1>
        <p className="text-neutral-600 dark:text-neutral-400 mt-2">
          {lang === 'ar'
            ? 'آلية عمل تشغيلية موحدة تضمن السعر المحدد وجودة التنفيذ.'
            : 'A centrally managed dispatch model built for predictable pricing and reliable execution.'}
        </p>
      </MotionReveal>
      <StaggerGroup className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {[
          {
            step: '01',
            arT: 'تسجيل الطلب وتحديد الموعد',
            enT: 'Request Intake & Scheduling',
            arD: 'يحدد العميل التخصص والمنطقة والتاريخ والوقت المناسبين دون الحاجة للبحث العشوائي عن فني.',
            enD: 'Select trade category, pin your property within covered districts, and pick your time window.',
          },
          {
            step: '02',
            arT: 'تعيين الفني والمعاينة المجانية',
            enT: 'Vetted Dispatch & Free Inspection',
            arD: 'يتم توجيه أقرب فني مؤهل للموقع في الموعد لإجراء معاينة مجانية وتحديد العطل.',
            enD: 'Operations dispatches a verified technician who conducts a free on-site inspection.',
          },
          {
            step: '03',
            arT: 'السعر الثابت وقطع الغيار الأصلية',
            enT: 'Central Fixed Price & Genuine Parts',
            arD: 'تلتزم صلحلي بقائمة أسعار مركزية محددة مسبقاً وتوفر قطع غيار أصلية عند الحاجة.',
            enD: 'Pricing follows Sal7lyy’s fixed rate card rather than ad-hoc haggling, with original spare parts.',
          },
          {
            step: '04',
            arT: 'الفاتورة الإلكترونية وضمان 30 يوم',
            enT: 'Digital Invoice & 30-Day Warranty',
            arD: 'تصدر الفاتورة وشهادة ضمان شهر على الخدمة مع متابعة فريق الجودة.',
            enD: 'Automatic invoice generation, 30-day service warranty, and post-job quality follow-up.',
          },
        ].map((item) => (
          <StaggerItem key={item.step}>
            <SpotlightCard className="h-full p-6 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 hover:border-[#fedd16] transition-colors">
              <div className="font-mono-tabular text-sm font-bold text-[#eab308]">{item.step}</div>
              <h2 className="font-display text-lg font-bold mt-2">{lang === 'ar' ? item.arT : item.enT}</h2>
              <p className="text-sm text-neutral-600 dark:text-neutral-400 mt-2">{lang === 'ar' ? item.arD : item.enD}</p>
            </SpotlightCard>
          </StaggerItem>
        ))}
      </StaggerGroup>
      <div>
        <TactileButtonWrapper>
          <Link to="/request" className="inline-flex px-6 py-3 rounded-lg bg-[#fedd16] hover:bg-[#e5c60d] text-black font-bold text-sm transition-colors">
            {lang === 'ar' ? 'ابدأ طلب الصيانة الآن' : 'Book Maintenance Now'}
          </Link>
        </TactileButtonWrapper>
      </div>
    </div>
  );
}

export function BusinessPage() {
  const { lang } = useI18n();
  const segments = [
    { ar: 'العيادات والمستشفيات والكيانات الطبية', en: 'Clinics, Hospitals & Medical Centers' },
    { ar: 'الفنادق والمنشآت السياحية', en: 'Hotels & Hospitality Venues' },
    { ar: 'المطاعم والكافيهات', en: 'Restaurants & Cafes' },
    { ar: 'الشركات والمقرات الإدارية', en: 'Corporate Offices & Companies' },
    { ar: 'المدارس والجامعات والمؤسسات التعليمية', en: 'Schools & Educational Institutions' },
    { ar: 'المحلات والمراكز التجارية', en: 'Retail Stores & Commercial Spaces' },
  ];

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 space-y-10">
      <MotionReveal className="max-w-3xl">
        <h1 className="font-display text-3xl font-bold">
          {lang === 'ar' ? 'حلول صلحلي للشركات والمنشآت التجارية' : 'Sal7lyy Commercial & Facility Maintenance'}
        </h1>
        <p className="text-neutral-600 dark:text-neutral-400 mt-3 leading-relaxed">
          {lang === 'ar'
            ? 'تدعم منصة صلحلي عقود الصيانة الدورية والاستجابة السريعة للكيانات الطبية والفنادق والشركات والمؤسسات التعليمية والمطاعم.'
            : 'Verified commercial dispatch, preventive maintenance visits, itemized invoicing, and unified multi-property tracking for businesses across Upper Egypt.'}
        </p>
      </MotionReveal>
      <StaggerGroup className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {segments.map((s, idx) => (
          <StaggerItem key={idx}>
            <SpotlightCard className="h-full p-6 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 space-y-2 hover:border-[#fedd16] transition-colors">
              <Building2 className="w-6 h-6 text-[#eab308]" />
              <h2 className="font-display font-bold text-base">{lang === 'ar' ? s.ar : s.en}</h2>
            </SpotlightCard>
          </StaggerItem>
        ))}
      </StaggerGroup>
      <MotionReveal className="p-8 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h3 className="font-display text-xl font-bold">
            {lang === 'ar' ? 'اطلب زيارة معاينة لمنشأتك التجارية' : 'Schedule a Commercial Inspection'}
          </h3>
          <p className="text-sm text-neutral-600 dark:text-neutral-400 mt-1">
            {lang === 'ar' ? 'حدد نوع العقار التجاري في نموذج الطلب وسيتواصل معك فريق العمليات.' : 'Choose Commercial Property in the request flow for dedicated account dispatch.'}
          </p>
        </div>
        <TactileButtonWrapper>
          <Link to="/request" className="px-6 py-3 rounded-lg bg-[#fedd16] hover:bg-[#e5c60d] text-black font-bold text-sm whitespace-nowrap shrink-0 transition-colors">
            {lang === 'ar' ? 'طلب صيانة تجارية' : 'Request Commercial Service'}
          </Link>
        </TactileButtonWrapper>
      </MotionReveal>
    </div>
  );
}

export function TechniciansJoinPage() {
  const { lang } = useI18n();
  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-12 space-y-8">
      <MotionReveal className="max-w-2xl">
        <Wrench className="w-8 h-8 text-[#eab308] mb-3" />
        <h1 className="font-display text-3xl font-bold">
          {lang === 'ar' ? 'انضم إلى شبكة فنيي صلحلي المعتمدين' : 'Join Sal7lyy’s Verified Technician Network'}
        </h1>
        <p className="text-neutral-600 dark:text-neutral-400 mt-3 leading-relaxed">
          {lang === 'ar'
            ? 'نرحب بالفنيين ذوي الخبرة وخرّيجي أكاديمية صلحلي في تخصصات الكهرباء والسباكة والتكييف والنجارة والألوميتال والأجهزة للعمل بنظام جدول زيارات منظم وعمولات واضحة.'
            : 'Apply to join our vetted technician roster in Asyut, Sohag, and New Valley across all six trades.'}
        </p>
      </MotionReveal>
      <StaggerGroup className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {[
          { ar: 'طلبات يومية مستمرة في نطاق محافظتك', en: 'Steady dispatched jobs in your governorate' },
          { ar: 'بوابة فني متكاملة لمتابعة المهام والأرباح', en: 'Dedicated Technician Portal for schedules & payouts' },
          { ar: 'تأهيل وتطوير عبر أكاديمية صلحلي', en: 'Upskilling pathways through Sal7lyy Academy' },
        ].map((item, i) => (
          <StaggerItem key={i}>
            <SpotlightCard className="h-full p-5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 flex items-start gap-2.5 text-sm font-medium hover:border-[#fedd16] transition-colors">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>{lang === 'ar' ? item.ar : item.en}</span>
            </SpotlightCard>
          </StaggerItem>
        ))}
      </StaggerGroup>
      <div className="flex flex-wrap gap-3">
        <TactileButtonWrapper>
          <Link to="/register?role=Technician" className="px-6 py-3 rounded-lg bg-[#fedd16] hover:bg-[#e5c60d] text-black font-bold text-sm transition-colors">
            {lang === 'ar' ? 'التسجيل كفني الآن' : 'Register as Technician'}
          </Link>
        </TactileButtonWrapper>
        <TactileButtonWrapper>
          <Link to="/academy" className="px-6 py-3 rounded-lg border border-neutral-300 dark:border-neutral-700 hover:border-[#fedd16] font-bold text-sm transition-colors">
            {lang === 'ar' ? 'التقديم لأكاديمية صلحلي' : 'Explore Sal7lyy Academy'}
          </Link>
        </TactileButtonWrapper>
      </div>
    </div>
  );
}

export function AcademyPage() {
  const { apiFetch, pushToast } = useAuth();
  const { lang, pick } = useI18n();
  const [courses, setCourses] = useState<AcademyCourse[]>([]);
  const [selectedCourseId, setSelectedCourseId] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [gov, setGov] = useState('أسيوط');
  const [exp, setExp] = useState('beginner');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    fetch('/api/v1/academy/courses')
      .then((r) => r.json())
      .then((res) => {
        const list = res.courses || [];
        setCourses(list);
        if (list[0]) setSelectedCourseId(list[0].id);
      });
  }, []);

  const handleEnroll = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await apiFetch('/api/v1/academy/enroll', {
        method: 'POST',
        body: JSON.stringify({
          courseId: selectedCourseId,
          applicantName: name,
          phone,
          governorate: gov,
          experienceLevel: exp,
        }),
      });
      setSubmitted(true);
      pushToast('success', lang === 'ar' ? 'تم استلام طلب الالتحاق بالأكاديمية' : 'Academy application received');
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 space-y-12">
      <div className="max-w-3xl">
        <GraduationCap className="w-8 h-8 text-[#eab308] mb-3" />
        <h1 className="font-display text-3xl font-bold">
          {lang === 'ar' ? 'أكاديمية صلحلي للتدريب المهني' : 'Sal7lyy Vocational Training Academy'}
        </h1>
        <p className="text-neutral-600 dark:text-neutral-400 mt-3 leading-relaxed">
          {lang === 'ar'
            ? 'أكاديمية مهنية في صعيد مصر لتدريب الشباب الراغبين في تعلم حرفة الصيانة من البداية أو تطوير مهارات الفنيين العاملين بالفعل تمهيداً للعمل.'
            : 'Vocational academy in Upper Egypt training newcomers from scratch and upskilling working technicians for verified field placement.'}
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-7 space-y-4">
          {courses.map((c) => {
            const curriculum = JSON.parse(c.curriculum_json || '[]') as Array<{ ar: string; en: string }>;
            return (
              <div
                key={c.id}
                className={`p-6 rounded-xl border transition-colors ${
                  selectedCourseId === c.id
                    ? 'border-[#fedd16] bg-[#fedd16]/5'
                    : 'border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-xs text-neutral-500">
                  <span>{pick(c.category_ar, c.category_en)}</span>
                  <span className="font-mono-tabular">
                    {c.duration_weeks} {lang === 'ar' ? 'أسابيع' : 'weeks'} · {pick(c.branch_name_ar, c.branch_name_en)}
                  </span>
                </div>
                <h2 className="font-display text-lg font-bold mt-2">{pick(c.title_ar, c.title_en)}</h2>
                <p className="text-sm text-neutral-600 dark:text-neutral-400 mt-2">{pick(c.summary_ar, c.summary_en)}</p>
                <ul className="mt-3 space-y-1 text-xs text-neutral-700 dark:text-neutral-300">
                  {curriculum.map((mod, idx) => (
                    <li key={idx}>· {pick(mod.ar, mod.en)}</li>
                  ))}
                </ul>
                <div className="mt-4">
                  <Button
                    type="button"
                    size="sm"
                    variant={selectedCourseId === c.id ? 'primary' : 'outline'}
                    onClick={() => setSelectedCourseId(c.id)}
                  >
                    {selectedCourseId === c.id
                      ? lang === 'ar'
                        ? 'البرنامج المختار'
                        : 'Selected Program'
                      : lang === 'ar'
                        ? 'اختر هذا البرنامج'
                        : 'Select Program'}
                  </Button>
                </div>
              </div>
            );
          })}
        </div>

        <div className="lg:col-span-5">
          <div className="p-6 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 sticky top-24">
            <h2 className="font-display text-xl font-bold mb-4">
              {lang === 'ar' ? 'نموذج التقديم للأكاديمية' : 'Academy Enrollment Application'}
            </h2>
            {submitted ? (
              <div className="p-4 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-sm text-emerald-800 dark:text-emerald-200">
                {lang === 'ar'
                  ? 'تم استلام طلبك بنجاح. سيتواصل معك فريق الأكاديمية لتحديد موعد المقابلة.'
                  : 'Application submitted! Our academy coordinators will contact you with intake dates.'}
              </div>
            ) : (
              <form onSubmit={handleEnroll} className="space-y-4">
                <Field label={lang === 'ar' ? 'البرنامج التدريبي' : 'Training Program'}>
                  <SelectDropdown
                    fullWidth
                    value={selectedCourseId}
                    onChange={setSelectedCourseId}
                    placeholder={lang === 'ar' ? 'اختر البرنامج التدريبي' : 'Select Training Program'}
                    options={courses.map((c) => ({
                      value: c.id,
                      label: pick(c.title_ar, c.title_en),
                      badge: `${c.duration_weeks}w`,
                    }))}
                  />
                </Field>
                <Field label={lang === 'ar' ? 'الاسم بالكامل' : 'Full Name'}>
                  <Input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder={lang === 'ar' ? 'الاسم بالكامل' : 'Full Name'}
                  />
                </Field>
                <Field label={lang === 'ar' ? 'رقم الهاتف' : 'Phone Number'}>
                  <Input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="01xxxxxxxxx"
                    className="font-mono-tabular"
                  />
                </Field>
                <Field label={lang === 'ar' ? 'المحافظة' : 'Governorate'}>
                  <SelectDropdown
                    fullWidth
                    value={gov}
                    onChange={setGov}
                    options={[
                      { value: 'أسيوط', label: lang === 'ar' ? 'أسيوط' : 'Asyut' },
                      { value: 'سوهاج', label: lang === 'ar' ? 'سوهاج' : 'Sohag' },
                      { value: 'الوادي الجديد', label: lang === 'ar' ? 'الوادي الجديد' : 'New Valley' },
                    ]}
                  />
                </Field>
                <Field label={lang === 'ar' ? 'مستوى الخبرة' : 'Experience Level'}>
                  <SelectDropdown
                    fullWidth
                    value={exp}
                    onChange={setExp}
                    options={[
                      {
                        value: 'beginner',
                        label: lang === 'ar' ? 'مبتدئ (أرغب في التعلم من الصفر)' : 'Beginner (Starting from scratch)',
                      },
                      {
                        value: 'experienced',
                        label: lang === 'ar' ? 'فني أرغب في تطوير مهاراتي' : 'Active technician (Upskilling)',
                      },
                    ]}
                  />
                </Field>
                <Button type="submit" fullWidth size="lg" loading={submitting}>
                  {lang === 'ar' ? 'إرسال طلب الالتحاق' : 'Submit Application'}
                </Button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export function CoveragePage() {
  const { lang } = useI18n();
  const [branches, setBranches] = useState<Branch[]>([]);
  const [areas, setAreas] = useState<CoverageArea[]>([]);
  const [selectedId, setSelectedId] = useState('br-asyut');

  useEffect(() => {
    getCachedCoverage().then((res) => {
      setBranches(res.branches || []);
      setAreas(res.coverageAreas || []);
    });
  }, []);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 space-y-8">
      <div>
        <h1 className="font-display text-3xl font-bold">
          {lang === 'ar' ? 'الفروع ونطاق التغطية المعتمد' : 'Verified Branches & Coverage Areas'}
        </h1>
        <p className="text-neutral-600 dark:text-neutral-400 mt-2">
          {lang === 'ar'
            ? 'نغطي حالياً أسيوط وسوهاج والوادي الجديد، مع مناطق توسع مستقبلية تدار مباشرة من لوحة العمليات.'
            : 'Currently active in Asyut, Sohag, and New Valley, with future expansion zones managed centrally.'}
        </p>
      </div>
      <CoverageMap branches={branches} areas={areas} selectedBranchId={selectedId} onSelectBranch={(b) => setSelectedId(b.id)} />
    </div>
  );
}

export function AboutPage() {
  const { lang } = useI18n();
  return (
    <MotionReveal className="max-w-4xl mx-auto px-4 sm:px-6 py-12 space-y-6">
      <h1 className="font-display text-3xl font-bold">{lang === 'ar' ? 'من نحن — صلحلي' : 'About Sal7lyy'}</h1>
      <p className="text-neutral-600 dark:text-neutral-400 leading-relaxed">
        {lang === 'ar'
          ? 'صلحلي (Sal7lyy) هي أول شركة ومنصة متخصصة في خدمات الصيانة المنزلية والتجارية في صعيد مصر، تأسست في محافظة أسيوط بقيادة أحمد حسن قناوي ورفيق محمد بهدف تنظيم قطاع الصيانة وتوفير فنيين مدربين بتسعير محدد وضمان 30 يوماً.'
          : 'Sal7lyy is Upper Egypt’s first dedicated home and commercial maintenance platform, founded in Asyut by Ahmed Hassan Kenawy and Rafik Mohamed to standardize repair quality, fixed pricing, and post-service warranties.'}
      </p>
      <SpotlightCard className="p-6 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 space-y-2 text-sm">
        <div className="font-bold">{lang === 'ar' ? 'محطات موثقة' : 'Verified Milestones'}</div>
        <p>· {lang === 'ar' ? 'المقر الرئيسي: ش الجلاء بجوار مستشفى العقاد، أسيوط' : 'HQ: Al-Galaa St. next to Al-Akkad Hospital, Asyut'}</p>
        <p>· {lang === 'ar' ? 'صفقة استثمارية بقيمة 6 ملايين جنيه في Shark Tank Egypt (الموسم الثاني، الحلقة 13)' : '6M EGP investment deal on Shark Tank Egypt (Season 2, Episode 13)'}</p>
        <p>· {lang === 'ar' ? 'جائزة أفضل شركة ناشئة في صعيد مصر (مؤسسة أثر) وتكريم مركز الإبداع التكنولوجي (TIEC)' : 'Best Startup in Upper Egypt (Athar) & TIEC / MCIT recognition'}</p>
      </SpotlightCard>
    </MotionReveal>
  );
}

export function ContactPage() {
  const { lang } = useI18n();
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12 space-y-8">
      <MotionReveal>
        <h1 className="font-display text-3xl font-bold">{lang === 'ar' ? 'تواصل معنا' : 'Contact Sal7lyy'}</h1>
      </MotionReveal>
      <StaggerGroup className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <StaggerItem>
          <SpotlightCard className="h-full p-6 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 space-y-2 hover:border-[#fedd16] transition-colors">
            <Phone className="w-5 h-5 text-[#eab308]" />
            <div className="font-bold text-sm">{lang === 'ar' ? 'الهاتف الرسمي' : 'Phone'}</div>
            <a href="tel:01505820795" className="relative z-10 font-mono-tabular text-sm hover:underline block">01505820795</a>
          </SpotlightCard>
        </StaggerItem>
        <StaggerItem>
          <SpotlightCard className="h-full p-6 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 space-y-2 hover:border-[#fedd16] transition-colors">
            <Mail className="w-5 h-5 text-emerald-600" />
            <div className="font-bold text-sm">WhatsApp</div>
            <a href="https://wa.me/+201094410342" target="_blank" rel="noreferrer" className="relative z-10 font-mono-tabular text-sm hover:underline block">+201094410342</a>
          </SpotlightCard>
        </StaggerItem>
        <StaggerItem>
          <SpotlightCard className="h-full p-6 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 space-y-2 hover:border-[#fedd16] transition-colors">
            <MapPin className="w-5 h-5 text-neutral-500" />
            <div className="font-bold text-sm">{lang === 'ar' ? 'المقر الرئيسي' : 'Headquarters'}</div>
            <p className="text-xs text-neutral-600 dark:text-neutral-400">
              {lang === 'ar' ? 'ش الجلاء بجوار مستشفى العقاد، أسيوط' : 'Al-Galaa St. next to Al-Akkad Hospital, Asyut'}
            </p>
          </SpotlightCard>
        </StaggerItem>
      </StaggerGroup>
    </div>
  );
}

export function FaqPage() {
  const { lang, pick } = useI18n();
  const [faqs, setFaqs] = useState<FaqItem[]>([]);
  const [openFaqId, setOpenFaqId] = useState<string | null>(null);

  useEffect(() => {
    getCachedFaqs().then((res) => {
      const list = res.faqs || [];
      setFaqs(list);
      if (list[0]) setOpenFaqId(list[0].id);
    });
  }, []);

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12 space-y-6">
      <MotionReveal>
        <h1 className="font-display text-3xl font-bold">{lang === 'ar' ? 'الأسئلة الشائعة' : 'Frequently Asked Questions'}</h1>
      </MotionReveal>
      <div className="space-y-3">
        {faqs.map((f) => (
          <AccordionItem
            key={f.id}
            title={pick(f.question_ar, f.question_en)}
            open={openFaqId === f.id}
            onToggle={() => setOpenFaqId(openFaqId === f.id ? null : f.id)}
          >
            {pick(f.answer_ar, f.answer_en)}
          </AccordionItem>
        ))}
      </div>
    </div>
  );
}

export function PolicyPage({ type }: { type: 'privacy' | 'terms' }) {
  const { lang } = useI18n();
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12 space-y-5">
      <ShieldCheck className="w-7 h-7 text-[#eab308]" />
      <h1 className="font-display text-3xl font-bold">
        {type === 'privacy'
          ? lang === 'ar' ? 'سياسة الخصوصية وحماية البيانات' : 'Privacy & Data Protection Policy'
          : lang === 'ar' ? 'الشروط والأحكام وسياسة الضمان' : 'Terms of Service & Warranty Policy'}
      </h1>
      <p className="text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed">
        {type === 'privacy'
          ? lang === 'ar'
            ? 'تحافظ منصة صلحلي على سرية بيانات العملاء؛ ولا يتم إظهار رقم الهاتف أو العنوان التفصيلي إلا للفني المعين رسمياً للمهمة بعد تأكيد مركز العمليات. يمكنك طلب حذف أو تعطيل حسابك في أي وقت من إعدادات الحساب.'
            : 'Sal7lyy masks customer phone numbers and exact street addresses from unassigned technicians. Details are disclosed solely to the officially assigned technician. Account deactivation is available directly in your profile.'
          : lang === 'ar'
          ? 'تلتزم صلحلي بإجراء معاينة مجانية وتطبيق قائمة الأسعار المركزية المحددة مسبقاً قبل بدء التنفيذ، مع منح ضمان لمدة 30 يوماً على أعمال الصيانة المنفذة وفق نطاق الخدمة في الفاتورة.'
          : 'Sal7lyy provides a free diagnostic inspection and applies centralized fixed pricing prior to work execution, backed by a 30-day warranty covering completed labor as itemized on the official invoice.'}
      </p>
      {type === 'terms' && (
        <p className="text-xs text-neutral-500 dark:text-neutral-400">
          {lang === 'ar'
            ? 'تعتمد خرائط نطاق التغطية التفاعلية على خدمات خرائط جوجل (Google Maps Platform) وتخضع لشروط خدمة المستخدم النهائي لخرائط جوجل وسياسة الخصوصية الخاصة بشركة Google.'
            : 'Interactive branch coverage maps integrate Google Maps Platform features and are subject to the Google Maps/Google Earth Additional Terms of Service and Google Privacy Policy.'}
        </p>
      )}
    </div>
  );
}

export function NotFoundPage() {
  const { lang } = useI18n();
  return (
    <div className="max-w-xl mx-auto px-4 py-20 text-center space-y-4">
      <div className="font-mono-tabular text-5xl font-bold text-[#eab308]">404</div>
      <h1 className="font-display text-2xl font-bold">
        {lang === 'ar' ? 'الصفحة غير موجودة' : 'Page Not Found'}
      </h1>
      <Link to="/" className="inline-flex px-5 py-2.5 rounded-lg bg-[#fedd16] text-black font-bold text-sm">
        {lang === 'ar' ? 'العودة للرئيسية' : 'Back to Home'}
      </Link>
    </div>
  );
}
