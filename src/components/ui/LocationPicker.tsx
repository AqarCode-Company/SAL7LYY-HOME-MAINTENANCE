import { useEffect, useState } from 'react';
import { MapPin, CheckCircle2, AlertCircle } from 'lucide-react';
import type { CoverageArea } from '../../types/domain';
import { useI18n } from '../../contexts/I18nContext';

export function LocationPicker({
  areas,
  governorate,
  city,
  lat,
  lng,
  onChange,
}: {
  areas: CoverageArea[];
  governorate: string;
  city: string;
  lat: number | null;
  lng: number | null;
  onChange: (val: { governorate: string; city: string; lat: number; lng: number }) => void;
}) {
  const { lang, pick } = useI18n();
  const activeAreas = areas.filter((a) => a.status === 'active');
  const [selectedAreaId, setSelectedAreaId] = useState<string>(activeAreas[0]?.id || '');

  useEffect(() => {
    if (activeAreas.length === 0) return;
    if (!governorate) {
      const first = activeAreas[0];
      setSelectedAreaId(first.id);
      onChange({
        governorate: pick(first.governorate_ar, first.governorate_en),
        city: pick(first.city_ar, first.city_en),
        lat: first.lat,
        lng: first.lng,
      });
    } else if (!city) {
      const matched =
        activeAreas.find(
          (a) => a.governorate_ar === governorate || a.governorate_en === governorate
        ) || activeAreas[0];
      setSelectedAreaId(matched.id);
      onChange({
        governorate: pick(matched.governorate_ar, matched.governorate_en),
        city: pick(matched.city_ar, matched.city_en),
        lat: matched.lat,
        lng: matched.lng,
      });
    }
  }, [activeAreas.length]);

  const handleSelectArea = (area: CoverageArea) => {
    setSelectedAreaId(area.id);
    onChange({
      governorate: pick(area.governorate_ar, area.governorate_en),
      city: pick(area.city_ar, area.city_en),
      lat: area.lat,
      lng: area.lng,
    });
  };

  const handlePinAdjust = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const rx = (e.clientX - rect.left) / rect.width;
    const ry = (e.clientY - rect.top) / rect.height;
    const base = areas.find((a) => a.id === selectedAreaId) || activeAreas[0];
    if (!base) return;
    const nextLat = Number((base.lat + (0.5 - ry) * 0.08).toFixed(5));
    const nextLng = Number((base.lng + (rx - 0.5) * 0.08).toFixed(5));
    onChange({
      governorate: governorate || pick(base.governorate_ar, base.governorate_en),
      city: city || pick(base.city_ar, base.city_en),
      lat: nextLat,
      lng: nextLng,
    });
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {activeAreas.map((area) => {
          const active = area.id === selectedAreaId;
          return (
            <button
              key={area.id}
              type="button"
              onClick={() => handleSelectArea(area)}
              className={`px-3 py-2 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 ${
                active
                  ? 'bg-[#fedd16] text-black border-[#fedd16]'
                  : 'bg-white dark:bg-neutral-900 text-neutral-700 dark:text-neutral-300 border-neutral-200 dark:border-neutral-700 hover:border-neutral-400'
              }`}
            >
              {pick(area.governorate_ar, area.governorate_en)} — {pick(area.city_ar, area.city_en)}
            </button>
          );
        })}
      </div>

      <div
        onClick={handlePinAdjust}
        role="button"
        tabIndex={0}
        className="relative h-44 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-100 dark:bg-neutral-900 overflow-hidden cursor-crosshair select-none flex items-center justify-center"
        title={lang === 'ar' ? 'انقر لضبط الموقع الدقيق على الخريطة' : 'Click to fine-tune pin coordinates'}
      >
        <div
          className="absolute inset-0 opacity-40 dark:opacity-25"
          style={{
            backgroundImage:
              'linear-gradient(to right, rgba(120,120,130,0.18) 1px, transparent 1px), linear-gradient(to bottom, rgba(120,120,130,0.18) 1px, transparent 1px)',
            backgroundSize: '28px 28px',
          }}
        />
        <div className="relative z-10 flex flex-col items-center gap-1.5 pointer-events-none">
          <div className="w-9 h-9 rounded-full bg-[#fedd16] text-black border-2 border-black flex items-center justify-center shadow-md">
            <MapPin className="w-5 h-5" />
          </div>
          <span className="px-2.5 py-1 rounded bg-white/95 dark:bg-neutral-950/95 border border-neutral-200 dark:border-neutral-800 text-[11px] font-mono-tabular text-neutral-800 dark:text-neutral-200">
            {lat && lng ? `${lat.toFixed(4)}, ${lng.toFixed(4)}` : '27.1809, 31.1837'}
          </span>
        </div>
      </div>

      <div className="flex items-center gap-2 text-xs">
        {activeAreas.length > 0 ? (
          <>
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span className="text-emerald-700 dark:text-emerald-400">
              {lang === 'ar'
                ? 'المنطقة المحددة ضمن نطاق تغطية فروع صلحلي النشطة'
                : 'Selected zone is verified within active Sal7lyy dispatch coverage'}
            </span>
          </>
        ) : (
          <>
            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
            <span className="text-amber-700">
              {lang === 'ar' ? 'يرجى تحديد منطقة خدمة نشطة' : 'Please select an active coverage zone'}
            </span>
          </>
        )}
      </div>
    </div>
  );
}
