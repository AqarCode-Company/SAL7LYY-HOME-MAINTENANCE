import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Clock, Search, ShieldCheck } from 'lucide-react';
import { useI18n } from '../contexts/I18nContext';
import type { ServiceCategory, ServiceItem } from '../types/domain';
import { EmptyState, LoadingSkeleton } from '../components/ui/FeedbackStates';
import { ScrollTabs } from '../components/ui/Primitives';
import { MotionReveal, SpotlightCard, StaggerGroup, StaggerItem } from '../components/ui/MotionPrimitives';
import { getCachedCategories, getCachedServices } from '../lib/catalogCache';

export function ServicesPage() {
  const { slug } = useParams<{ slug?: string }>();
  const { lang, pick, formatCurrency, t } = useI18n();
  const [categories, setCategories] = useState<ServiceCategory[]>([]);
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [activeSlug, setActiveSlug] = useState<string>(slug || 'all');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setActiveSlug(slug || 'all');
  }, [slug]);

  useEffect(() => {
    setLoading(true);
    Promise.all([getCachedCategories(), getCachedServices()])
      .then(([catRes, svcRes]) => {
        setCategories(catRes.categories || []);
        setServices(svcRes.services || []);
      })
      .finally(() => setLoading(false));
  }, []);

  const selectedCat = categories.find((c) => c.slug === activeSlug);

  useEffect(() => {
    if (selectedCat) {
      document.title = `${pick(selectedCat.name_ar, selectedCat.name_en)} | ${t.brandName}`;
    } else {
      document.title = `${t.nav.services} | ${t.brandName}`;
    }
  }, [selectedCat, lang]);

  const filtered = services.filter((s) => {
    const matchCat = activeSlug === 'all' || s.category_slug === activeSlug;
    const q = search.trim().toLowerCase();
    const matchSearch =
      !q ||
      s.name_ar.toLowerCase().includes(q) ||
      s.name_en.toLowerCase().includes(q) ||
      s.description_ar.toLowerCase().includes(q) ||
      s.description_en.toLowerCase().includes(q);
    return matchCat && matchSearch;
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12">
      <MotionReveal className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
        <div>
          <h1 className="font-display text-3xl font-bold">
            {selectedCat ? pick(selectedCat.name_ar, selectedCat.name_en) : t.home.servicesTitle}
          </h1>
          <p className="text-sm sm:text-base text-neutral-600 dark:text-neutral-400 mt-2 max-w-2xl">
            {selectedCat
              ? pick(selectedCat.description_ar, selectedCat.description_en)
              : t.home.servicesSubtitle}
          </p>
        </div>

        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-neutral-400 absolute top-1/2 -translate-y-1/2 start-3" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t.common.search}
            className="w-full h-10 ps-9 pe-3 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 text-sm focus:outline-none focus:border-[#fedd16] transition-colors"
          />
        </div>
      </MotionReveal>

      {/* Category Filter Tabs */}
      <div className="pb-5 mb-8 border-b border-neutral-200 dark:border-neutral-800">
        <ScrollTabs
          activeId={activeSlug}
          onChange={setActiveSlug}
          items={[
            { id: 'all', label: t.common.all, count: services.length },
            ...categories.map((cat) => ({
              id: cat.slug,
              label: pick(cat.name_ar, cat.name_en),
            })),
          ]}
        />
      </div>

      {loading ? (
        <LoadingSkeleton rows={6} />
      ) : filtered.length === 0 ? (
        <EmptyState
          title={t.common.emptyTitle}
          description={
            lang === 'ar'
              ? 'لم يتم العثور على خدمات مطابقة لبحثك. يمكنك إنشاء طلب صيانة مخصص.'
              : 'No services matched your filter. You can still submit a custom maintenance request.'
          }
          actionLabel={t.hero.ctaPrimary}
          onAction={() => {
            window.history.pushState({}, '', '/request');
            window.dispatchEvent(new PopStateEvent('popstate'));
          }}
        />
      ) : (
        <StaggerGroup key={`${activeSlug}-${search}`} stagger={0.035} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((svc) => (
            <StaggerItem key={svc.id}>
              <SpotlightCard className="h-full rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-6 flex flex-col justify-between gap-5 hover:border-[#fedd16] transition-colors">
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs text-neutral-500 dark:text-neutral-400 mb-2">
                    <span>{pick(svc.category_name_ar, svc.category_name_en)}</span>
                    <span aria-hidden="true">·</span>
                    <span>{t.common.freeInspection}</span>
                  </div>
                  <h2 className="font-display text-lg font-bold text-neutral-950 dark:text-white">
                    {pick(svc.name_ar, svc.name_en)}
                  </h2>
                  <p className="text-sm text-neutral-600 dark:text-neutral-400 mt-2 leading-relaxed">
                    {pick(svc.description_ar, svc.description_en)}
                  </p>
                </div>

                <div className="relative z-10 space-y-4 pt-4 border-t border-neutral-100 dark:border-neutral-800">
                  <div className="flex items-center justify-between text-xs text-neutral-600 dark:text-neutral-400">
                    <span className="inline-flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5" />
                      <span className="font-mono-tabular">
                        {svc.estimated_minutes} {t.common.minutes}
                      </span>
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                      <span>
                        {svc.warranty_days} {t.common.days}
                      </span>
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <div className="text-[11px] text-neutral-500">
                        {lang === 'ar' ? 'السعر الأساسي المحدد' : 'Fixed Base Rate'}
                      </div>
                      <div className="font-mono-tabular font-bold text-lg text-neutral-950 dark:text-white">
                        {formatCurrency(svc.base_price_egp)}
                      </div>
                    </div>
                    <Link
                      to={`/request?category=${svc.category_id}&service=${svc.id}`}
                      className="px-4 py-2.5 rounded-lg bg-[#fedd16] hover:bg-[#e5c60d] text-black text-xs font-bold transition-colors whitespace-nowrap shrink-0"
                    >
                      {lang === 'ar' ? 'احجز الآن' : 'Book Service'}
                    </Link>
                  </div>
                </div>
              </SpotlightCard>
            </StaggerItem>
          ))}
        </StaggerGroup>
      )}
    </div>
  );
}
