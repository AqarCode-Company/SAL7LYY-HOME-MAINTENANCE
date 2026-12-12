import { Suspense, lazy, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  Building2,
  CheckCircle2,
  Clock,
  GraduationCap,
  Phone,
  ShieldCheck,
  Smartphone,
  Wrench,
} from 'lucide-react';
import { useI18n } from '../contexts/I18nContext';
import type { Branch, CoverageArea, FaqItem, ServiceCategory } from '../types/domain';
import { getCachedCategories, getCachedCoverage, getCachedFaqs } from '../lib/catalogCache';
import { LoadingSkeleton } from '../components/ui/FeedbackStates';
import { AccordionItem } from '../components/ui/Primitives';
import {
  AnimatedCounter,
  EASE_OUT_EXPO,
  KineticTextReveal,
  MotionReveal,
  ParallaxHeroFrame,
  SpotlightCard,
  StaggerGroup,
  StaggerItem,
  TactileButtonWrapper,
} from '../components/ui/MotionPrimitives';

const CoverageMap = lazy(() =>
  import('../components/ui/CoverageMap').then((m) => ({ default: m.CoverageMap }))
);

export function HomePage() {
  const { lang, dir, t, pick } = useI18n();
  const [categories, setCategories] = useState<ServiceCategory[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [areas, setAreas] = useState<CoverageArea[]>([]);
  const [faqs, setFaqs] = useState<FaqItem[]>([]);
  const [selectedBranchId, setSelectedBranchId] = useState<string>('br-asyut');
  const [openFaqId, setOpenFaqId] = useState<string | null>('faq-1');

  const ArrowIcon = dir === 'rtl' ? ArrowLeft : ArrowRight;

  useEffect(() => {
    document.title = lang === 'ar'
      ? 'صلحلي | Sal7lyy — منصة الصيانة المنزلية والتجارية في مصر'
      : 'Sal7lyy | Home & Commercial Maintenance Marketplace in Egypt';

    Promise.all([getCachedCategories(), getCachedCoverage(), getCachedFaqs()])
      .then(([catRes, covRes, faqRes]) => {
        setCategories(catRes.categories || []);
        setBranches(covRes.branches || []);
        setAreas(covRes.coverageAreas || []);
        setFaqs(faqRes.faqs || []);
      })
      .catch(() => {});
  }, [lang]);

  return (
    <div className="bg-white dark:bg-neutral-950 text-neutral-950 dark:text-neutral-100">
      {/* 1. HERO SECTION */}
      <ParallaxHeroFrame
        background={
          <>
            <img
              src="/assets/images/hero/header.jpg"
              alt=""
              className="w-full h-full object-cover opacity-35"
              referrerPolicy="no-referrer"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-neutral-950 via-neutral-950/75 to-neutral-950/60" />
          </>
        }
      >
        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 py-16 lg:py-24 grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-7 flex flex-col justify-center">
            <KineticTextReveal delay={0.02}>
              <p className="text-xs sm:text-sm font-semibold text-[#fedd16] mb-3">
                {t.hero.eyebrow}
              </p>
            </KineticTextReveal>
            <KineticTextReveal delay={0.08}>
              <h1
                className="font-display font-bold leading-tight text-white max-w-2xl"
                style={{ fontSize: 'clamp(2.1rem, 4vw, 3.5rem)', textWrap: 'balance' }}
              >
                {t.hero.title}
              </h1>
            </KineticTextReveal>
            <KineticTextReveal delay={0.14}>
              <p className="mt-5 text-base sm:text-lg text-neutral-200 max-w-2xl leading-relaxed">
                {t.hero.subtitle}
              </p>
            </KineticTextReveal>

            <KineticTextReveal delay={0.2}>
              <div className="mt-8 flex flex-wrap items-center gap-4">
                <TactileButtonWrapper>
                  <Link
                    to="/request"
                    className="inline-flex items-center gap-2 px-6 py-3.5 rounded-lg bg-[#fedd16] hover:bg-[#e5c60d] text-black font-bold text-sm transition-colors whitespace-nowrap shrink-0 shadow-lg shadow-[#fedd16]/10"
                  >
                    <span>{t.hero.ctaPrimary}</span>
                    <ArrowIcon className="w-4 h-4" />
                  </Link>
                </TactileButtonWrapper>
                <TactileButtonWrapper>
                  <Link
                    to="/services"
                    className="inline-flex items-center gap-2 px-6 py-3.5 rounded-lg border border-white/25 hover:border-[#fedd16] text-white font-semibold text-sm transition-colors whitespace-nowrap shrink-0"
                  >
                    <span>{t.hero.ctaSecondary}</span>
                  </Link>
                </TactileButtonWrapper>
              </div>
            </KineticTextReveal>
          </div>

          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.5, delay: 0.12, ease: EASE_OUT_EXPO }}
            className="lg:col-span-5 flex items-center justify-center"
          >
            <motion.div
              whileHover={{ y: -4 }}
              transition={{ duration: 0.25, ease: EASE_OUT_EXPO }}
              className="relative max-w-xs sm:max-w-sm w-full flex items-center justify-center"
            >
              <div
                aria-hidden="true"
                className="absolute w-56 h-56 rounded-full bg-[#fedd16]/15 blur-3xl pointer-events-none"
              />
              <img
                src="/assets/images/hero/header-img.png"
                alt={lang === 'ar' ? 'تطبيق صلحلي للصيانة' : 'Sal7lyy Mobile App'}
                className="relative z-10 w-full max-h-[420px] object-contain drop-shadow-2xl"
                decoding="async"
                fetchPriority="high"
                referrerPolicy="no-referrer"
              />
            </motion.div>
          </motion.div>
        </div>

        {/* Full-width Verified Value Strip below hero split */}
        <div className="relative z-10 border-t border-white/10 bg-black/50 backdrop-blur-sm">
          <StaggerGroup
            stagger={0.05}
            className="max-w-7xl mx-auto px-4 sm:px-6 py-5 grid grid-cols-2 lg:grid-cols-4 gap-4 text-sm"
          >
            {[
              { icon: CheckCircle2, label: t.hero.trust1 },
              { icon: Wrench, label: t.hero.trust2 },
              { icon: ShieldCheck, label: t.hero.trust3 },
              { icon: Award, label: t.hero.trust4 },
            ].map((item, idx) => {
              const Icon = item.icon;
              return (
                <StaggerItem key={idx} y={10} className="flex items-center gap-2.5 text-neutral-100 font-medium">
                  <Icon className="w-5 h-5 text-[#fedd16] shrink-0" />
                  <span>{item.label}</span>
                </StaggerItem>
              );
            })}
          </StaggerGroup>
        </div>
      </ParallaxHeroFrame>

      {/* 2. SERVICE CATEGORIES */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-16">
        <MotionReveal className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold">{t.home.servicesTitle}</h2>
            <p className="text-neutral-600 dark:text-neutral-400 mt-2 max-w-2xl text-sm sm:text-base">
              {t.home.servicesSubtitle}
            </p>
          </div>
          <Link
            to="/services"
            className="inline-flex items-center gap-1.5 text-sm font-bold text-neutral-900 dark:text-[#fedd16] hover:underline whitespace-nowrap shrink-0"
          >
            <span>{t.home.viewAllServices}</span>
            <ArrowIcon className="w-4 h-4" />
          </Link>
        </MotionReveal>

        <StaggerGroup className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {categories.map((cat) => (
            <StaggerItem key={cat.id}>
              <SpotlightCard className="h-full rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 flex flex-col justify-between transition-colors hover:border-[#fedd16]">
                <div>
                  <div className="h-44 overflow-hidden bg-neutral-100 dark:bg-neutral-800 relative">
                    <img
                      src={cat.image_url}
                      alt={pick(cat.name_ar, cat.name_en)}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                    />
                  </div>
                  <div className="p-5">
                    <h3 className="font-display text-lg font-bold text-neutral-950 dark:text-white">
                      {pick(cat.name_ar, cat.name_en)}
                    </h3>
                    <p className="text-sm text-neutral-600 dark:text-neutral-400 mt-1.5 leading-relaxed">
                      {pick(cat.description_ar, cat.description_en)}
                    </p>
                  </div>
                </div>
                <div className="relative z-10 px-5 pb-5 pt-2 flex items-center justify-between gap-3 border-t border-neutral-100 dark:border-neutral-800/80">
                  <Link
                    to={`/services/${cat.slug}`}
                    className="text-xs font-bold text-neutral-700 dark:text-neutral-300 hover:underline whitespace-nowrap shrink-0"
                  >
                    {lang === 'ar' ? 'تفاصيل القسم' : 'View Details'}
                  </Link>
                  <Link
                    to={`/request?category=${cat.id}`}
                    className="px-3.5 py-2 rounded-lg bg-[#fedd16] hover:bg-[#e5c60d] text-black text-xs font-bold transition-colors whitespace-nowrap shrink-0"
                  >
                    {lang === 'ar' ? 'اطلب خدمة' : 'Book Now'}
                  </Link>
                </div>
              </SpotlightCard>
            </StaggerItem>
          ))}
        </StaggerGroup>
      </section>

      {/* 3. HOW IT WORKS */}
      <section className="border-y border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900/50 py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <MotionReveal className="max-w-2xl mb-10">
            <h2 className="font-display text-2xl sm:text-3xl font-bold">{t.home.howTitle}</h2>
            <p className="text-neutral-600 dark:text-neutral-400 mt-2 text-sm sm:text-base">
              {t.home.howSubtitle}
            </p>
          </MotionReveal>

          <StaggerGroup className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              {
                num: '01',
                arTitle: 'سجّل طلبك وحدد الموعد',
                enTitle: 'Select Service & Slot',
                arDesc: 'اختر التخصص، صف العطل، وحدد عنوانك والموعد المناسب للمنزل أو المنشأة.',
                enDesc: 'Choose the trade, describe the issue, and pick your preferred visit date and time.',
              },
              {
                num: '02',
                arTitle: 'تعيين فني مختص ومعاينة مجانية',
                enTitle: 'Dispatch & Free Inspection',
                arDesc: 'يرسل مركز العمليات فنياً مدرباً في الموعد المحدد لإجراء معاينة مجانية.',
                enDesc: 'Operations dispatches a verified technician who performs a free on-site inspection.',
              },
              {
                num: '03',
                arTitle: 'اعتماد السعر الثابت والتنفيذ',
                enTitle: 'Fixed Price & Repair',
                arDesc: 'تعتمد السعر المحدد مسبقاً من صلحلي وتوفر قطع الغيار الأصلية عند الحاجة.',
                enDesc: 'Approve Sal7lyy’s fixed centralized pricing and original spare parts if required.',
              },
              {
                num: '04',
                arTitle: 'فاتورة رسمية وضمان 30 يوم',
                enTitle: 'Invoice & 30-Day Warranty',
                arDesc: 'استلم الفاتورة الإلكترونية وضمان شهر كامل مع متابعة ما بعد الصيانة.',
                enDesc: 'Receive your digital invoice, 30-day service warranty, and quality follow-up.',
              },
            ].map((step) => (
              <StaggerItem key={step.num}>
                <SpotlightCard className="h-full p-6 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 hover:border-[#fedd16] transition-colors">
                  <span className="font-mono-tabular text-sm font-bold text-neutral-500 dark:text-[#fedd16] group-hover:text-[#eab308] transition-colors">
                    {step.num}
                  </span>
                  <h3 className="font-display text-lg font-bold mt-2">
                    {lang === 'ar' ? step.arTitle : step.enTitle}
                  </h3>
                  <p className="text-sm text-neutral-600 dark:text-neutral-400 mt-2 leading-relaxed">
                    {lang === 'ar' ? step.arDesc : step.enDesc}
                  </p>
                </SpotlightCard>
              </StaggerItem>
            ))}
          </StaggerGroup>
        </div>
      </section>

      {/* 4. RESIDENTIAL & COMMERCIAL + WHY SAL7LYY */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-16 grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        <MotionReveal className="lg:col-span-6 space-y-5">
          <h2 className="font-display text-2xl sm:text-3xl font-bold">{t.home.segmentsTitle}</h2>
          <p className="text-neutral-600 dark:text-neutral-400 text-sm sm:text-base leading-relaxed">
            {t.home.segmentsSubtitle}
          </p>
          <StaggerGroup stagger={0.04} className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-2 text-sm font-medium">
            {[
              { ar: 'المنازل والشقق', en: 'Homes & Apartments' },
              { ar: 'العيادات والمستشفيات', en: 'Medical Facilities' },
              { ar: 'الفنادق والضيافة', en: 'Hotels & Hospitality' },
              { ar: 'الشركات والمكاتب', en: 'Offices & Companies' },
              { ar: 'المؤسسات التعليمية', en: 'Schools & Institutes' },
              { ar: 'المطاعم والمتاجر', en: 'Restaurants & Retail' },
            ].map((seg, idx) => (
              <StaggerItem key={idx} y={10}>
                <div className="p-3.5 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 flex items-center gap-2 hover:border-[#fedd16]/70 transition-colors">
                  <Building2 className="w-4 h-4 text-[#eab308] shrink-0" />
                  <span>{lang === 'ar' ? seg.ar : seg.en}</span>
                </div>
              </StaggerItem>
            ))}
          </StaggerGroup>
          <TactileButtonWrapper>
            <Link
              to="/business"
              className="inline-flex items-center gap-2 mt-2 px-5 py-2.5 rounded-lg border border-neutral-300 dark:border-neutral-700 hover:border-[#fedd16] text-sm font-bold transition-colors"
            >
              <span>{lang === 'ar' ? 'اطلب باقة صيانة للشركات' : 'Explore Commercial Contracts'}</span>
              <ArrowIcon className="w-4 h-4" />
            </Link>
          </TactileButtonWrapper>
        </MotionReveal>

        <StaggerGroup className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
          {[
            {
              icon: Award,
              arTitle: 'الاحترافية',
              enTitle: 'Professionalism',
              arText: 'فنيون مدربون على التعامل مع الأعطال الفنية والتقنية بأعلى معايير الجودة.',
              enText: 'Trained technicians equipped to handle technical residential and commercial faults.',
            },
            {
              icon: Clock,
              arTitle: 'السرعة والالتزام',
              enTitle: 'On-Time Dispatch',
              arText: 'استجابة سريعة لطلبات العملاء وتنفيذ المهام في الموعد المحدد.',
              enText: 'Fast response times and scheduled appointments respected across branches.',
            },
            {
              icon: Wrench,
              arTitle: 'تسعير مركزي شفاف',
              enTitle: 'Fixed Central Pricing',
              arText: 'السعر محدد من الإدارة بعد المعاينة المجانية، وليس باجتهاد فردي.',
              enText: 'Transparent centrally set pricing following a free diagnostic inspection.',
            },
            {
              icon: ShieldCheck,
              arTitle: 'ضمان 30 يوم',
              enTitle: '30-Day Warranty',
              arText: 'ضمان شهر على جميع أعمال الصيانة مع متابعة خلال وبعد التنفيذ.',
              enText: 'One-month warranty covering completed work with active quality follow-up.',
            },
          ].map((card, i) => {
            const Icon = card.icon;
            return (
              <StaggerItem key={i}>
                <SpotlightCard className="h-full p-5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 hover:border-[#fedd16] transition-colors">
                  <Icon className="w-5 h-5 text-[#eab308] mb-3" />
                  <h3 className="font-display font-bold text-base">
                    {lang === 'ar' ? card.arTitle : card.enTitle}
                  </h3>
                  <p className="text-xs sm:text-sm text-neutral-600 dark:text-neutral-400 mt-1.5 leading-relaxed">
                    {lang === 'ar' ? card.arText : card.enText}
                  </p>
                </SpotlightCard>
              </StaggerItem>
            );
          })}
        </StaggerGroup>
      </section>

      {/* 5. VERIFIED MILESTONES & HISTORICAL WEBSITE COUNTERS */}
      <section className="border-y border-neutral-200 dark:border-neutral-800 bg-neutral-950 text-white py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            <MotionReveal className="lg:col-span-6 space-y-4">
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
                {t.home.storyTitle}
              </h2>
              <p className="text-neutral-300 text-sm sm:text-base leading-relaxed">
                {t.home.storyDesc}
              </p>
              <ul className="space-y-2 text-xs sm:text-sm text-neutral-300 pt-2">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#fedd16] shrink-0" />
                  <span>
                    {lang === 'ar'
                      ? 'صفقة استثمارية بقيمة 6 ملايين جنيه في برنامج Shark Tank Egypt (الموسم الثاني، الحلقة 13)'
                      : 'Secured 6M EGP investment on Shark Tank Egypt (Season 2, Episode 13)'}
                  </span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#fedd16] shrink-0" />
                  <span>
                    {lang === 'ar'
                      ? 'جائزة أفضل شركة ناشئة في صعيد مصر من مؤسسة أثر (Athar) ومركز الإبداع التكنولوجي (TIEC)'
                      : 'Awarded Best Startup in Upper Egypt (Athar) & recognized by MCIT / TIEC'}
                  </span>
                </li>
              </ul>
            </MotionReveal>

            <div className="lg:col-span-6 space-y-3">
              <p className="text-xs text-neutral-400">{t.home.historicalNote}</p>
              <StaggerGroup className="grid grid-cols-2 gap-4">
                {[
                  { val: '15,000+', ar: 'عملية صيانة (أرشيف 2021)', en: 'Maintenance Jobs (2021 archive)' },
                  { val: '8,000+', ar: 'عميل سنوياً (أرشيف 2021)', en: 'Annual Customers (2021 archive)' },
                  { val: '100+', ar: 'فني خبرة (أرشيف 2021)', en: 'Skilled Technicians (2021 archive)' },
                  { val: '90%', ar: 'رضا العملاء (أرشيف 2021)', en: 'Customer Satisfaction (2021 archive)' },
                ].map((stat, idx) => (
                  <StaggerItem key={idx}>
                    <SpotlightCard
                      glowColor="rgba(254, 221, 22, 0.16)"
                      className="p-5 rounded-xl border border-white/10 bg-white/5 hover:border-[#fedd16]/50 transition-colors"
                    >
                      <div className="font-mono-tabular text-2xl sm:text-3xl font-bold text-[#fedd16]">
                        <AnimatedCounter value={stat.val} />
                      </div>
                      <div className="text-xs text-neutral-300 mt-1">
                        {lang === 'ar' ? stat.ar : stat.en}
                      </div>
                    </SpotlightCard>
                  </StaggerItem>
                ))}
              </StaggerGroup>
            </div>
          </div>
        </div>
      </section>

      {/* 6. COVERAGE MAP */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-16">
        <MotionReveal className="mb-8">
          <h2 className="font-display text-2xl sm:text-3xl font-bold">{t.home.coverageTitle}</h2>
          <p className="text-neutral-600 dark:text-neutral-400 mt-2 text-sm sm:text-base">
            {t.home.coverageSubtitle}
          </p>
        </MotionReveal>
        <MotionReveal delay={0.06}>
          <Suspense fallback={<LoadingSkeleton rows={5} />}>
            <CoverageMap
              branches={branches}
              areas={areas}
              selectedBranchId={selectedBranchId}
              onSelectBranch={(b) => setSelectedBranchId(b.id)}
            />
          </Suspense>
        </MotionReveal>
      </section>

      {/* 7. ACADEMY & TECHNICIAN RECRUITMENT */}
      <section className="border-y border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900/50 py-16">
        <StaggerGroup className="max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-2 gap-6">
          <StaggerItem>
            <SpotlightCard className="h-full p-8 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 flex flex-col justify-between hover:border-[#fedd16] transition-colors">
              <div>
                <GraduationCap className="w-7 h-7 text-[#eab308] mb-3" />
                <h2 className="font-display text-2xl font-bold">{t.home.academyTitle}</h2>
                <p className="text-sm text-neutral-600 dark:text-neutral-400 mt-2 leading-relaxed">
                  {t.home.academySubtitle}
                </p>
              </div>
              <div className="relative z-10 mt-6">
                <TactileButtonWrapper>
                  <Link
                    to="/academy"
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#fedd16] hover:bg-[#e5c60d] text-black text-sm font-bold transition-colors"
                  >
                    <span>{t.home.academyCta}</span>
                    <ArrowIcon className="w-4 h-4" />
                  </Link>
                </TactileButtonWrapper>
              </div>
            </SpotlightCard>
          </StaggerItem>

          <StaggerItem>
            <SpotlightCard className="h-full p-8 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 flex flex-col justify-between hover:border-[#fedd16] transition-colors">
              <div>
                <Wrench className="w-7 h-7 text-[#eab308] mb-3" />
                <h2 className="font-display text-2xl font-bold">{t.home.techCtaTitle}</h2>
                <p className="text-sm text-neutral-600 dark:text-neutral-400 mt-2 leading-relaxed">
                  {t.home.techCtaDesc}
                </p>
              </div>
              <div className="relative z-10 mt-6">
                <TactileButtonWrapper>
                  <Link
                    to="/technicians/join"
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg border border-neutral-300 dark:border-neutral-700 hover:border-[#fedd16] text-sm font-bold transition-colors"
                  >
                    <span>{t.home.techCtaBtn}</span>
                    <ArrowIcon className="w-4 h-4" />
                  </Link>
                </TactileButtonWrapper>
              </div>
            </SpotlightCard>
          </StaggerItem>
        </StaggerGroup>
      </section>

      {/* 8. APP DOWNLOAD + FAQ */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-16 grid grid-cols-1 lg:grid-cols-12 gap-10">
        <MotionReveal className="lg:col-span-5">
          <SpotlightCard className="h-full p-8 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 flex flex-col justify-between">
            <div>
              <Smartphone className="w-7 h-7 text-[#eab308] mb-3" />
              <h2 className="font-display text-2xl font-bold">{t.home.appTitle}</h2>
              <p className="text-sm text-neutral-600 dark:text-neutral-400 mt-2 leading-relaxed">
                {t.home.appDesc}
              </p>
              <div className="relative z-10 mt-5 flex flex-wrap gap-3">
                <TactileButtonWrapper>
                  <a
                    href="https://play.google.com/store/apps/details?id=com.salally"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-neutral-950 dark:bg-[#fedd16] text-white dark:text-black text-sm font-bold transition-opacity hover:opacity-90"
                  >
                    <span>{t.home.appBtn}</span>
                  </a>
                </TactileButtonWrapper>
                <TactileButtonWrapper>
                  <a
                    href="tel:01505820795"
                    className="inline-flex items-center gap-2 px-5 py-3 rounded-lg border border-neutral-300 dark:border-neutral-700 text-sm font-bold"
                  >
                    <Phone className="w-4 h-4" />
                    <span className="font-mono-tabular">01505820795</span>
                  </a>
                </TactileButtonWrapper>
              </div>
            </div>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-6">
              {lang === 'ar'
                ? 'تطبيق iOS: قيد التحقق / سيتم إدراجه عند التوفر الرسمي.'
                : 'iOS App Store link: unverified / pending official release confirmation.'}
            </p>
          </SpotlightCard>
        </MotionReveal>

        <MotionReveal delay={0.05} className="lg:col-span-7">
          <h2 className="font-display text-2xl font-bold mb-5">{t.home.faqTitle}</h2>
          <div className="space-y-3">
            {faqs.map((faq) => {
              const isOpen = openFaqId === faq.id;
              return (
                <AccordionItem
                  key={faq.id}
                  title={pick(faq.question_ar, faq.question_en)}
                  open={isOpen}
                  onToggle={() => setOpenFaqId(isOpen ? null : faq.id)}
                >
                  {pick(faq.answer_ar, faq.answer_en)}
                </AccordionItem>
              );
            })}
          </div>
        </MotionReveal>
      </section>
    </div>
  );
}
