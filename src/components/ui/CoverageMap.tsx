import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  APIProvider,
  APILoadingStatus,
  AdvancedMarker,
  Circle,
  ColorScheme,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useAdvancedMarkerRef,
  useApiLoadingStatus,
  useMap,
} from '@vis.gl/react-google-maps';
import {
  Compass,
  ExternalLink,
  Layers,
  MapPin,
  Navigation,
  Phone,
  Radar,
} from 'lucide-react';
import type { Branch, CoverageArea } from '../../types/domain';
import { useI18n } from '../../contexts/I18nContext';
import { useTheme } from '../../contexts/ThemeContext';
import { StatusBadge } from './StatusBadge';
import { ScrollTabs, Tooltip } from './Primitives';

const MAPS_LIBRARIES = ['marker'];
const DEFAULT_CENTER = { lat: 26.75, lng: 31.35 };
const DEFAULT_ZOOM = 7;
const Z_INDEX_HOVER = 999;
const Z_INDEX_SELECTED = 1000;

type BranchFilter = 'all' | 'active' | 'planned';

function MapStatusOverlay({ lang }: { lang: 'ar' | 'en' }) {
  const status = useApiLoadingStatus();
  if (status === APILoadingStatus.LOADED) return null;

  if (status === APILoadingStatus.FAILED || status === APILoadingStatus.AUTH_FAILURE) {
    return (
      <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-neutral-100/95 dark:bg-neutral-900/95 p-6 text-center">
        <MapPin className="w-8 h-8 text-amber-500 mb-2" />
        <p className="text-sm font-bold text-neutral-900 dark:text-neutral-100">
          {lang === 'ar'
            ? 'تعذر تحميل خريطة Google Maps حالياً'
            : 'Unable to load Google Maps right now'}
        </p>
        <p className="text-xs text-neutral-600 dark:text-neutral-400 mt-1 max-w-sm">
          {lang === 'ar'
            ? 'يمكنك تصفح قائمة الفروع ونطاقات التغطية المعتمدة بجانب الخريطة أو فتح الموقع مباشرة عبر خرائط جوجل.'
            : 'You can browse all verified branches and service radii in the directory panel or open directions directly.'}
        </p>
      </div>
    );
  }

  return (
    <div className="absolute inset-0 z-10 flex items-center justify-center bg-neutral-100/80 dark:bg-neutral-900/80 backdrop-blur-[1px]">
      <div className="px-4 py-2 rounded-lg bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-xs font-medium text-neutral-700 dark:text-neutral-200 shadow-sm">
        {lang === 'ar' ? 'جاري تحميل خريطة التغطية...' : 'Loading interactive coverage map...'}
      </div>
    </div>
  );
}

function MapCameraController({
  branches,
  selectedBranchId,
  fitRequestNonce,
}: {
  branches: Branch[];
  selectedBranchId?: string;
  fitRequestNonce: number;
}) {
  const map = useMap();
  const initializedRef = useRef(false);
  const lastSelectedRef = useRef<string | undefined>(selectedBranchId);
  const lastFitNonceRef = useRef(fitRequestNonce);

  const fitAllBranches = useCallback(() => {
    if (!map || branches.length === 0 || typeof google === 'undefined' || !google.maps) return;
    const bounds = new google.maps.LatLngBounds();
    for (const br of branches) {
      bounds.extend({ lat: br.lat, lng: br.lng });
    }
    map.fitBounds(bounds, { top: 44, bottom: 44, left: 44, right: 44 });
  }, [map, branches]);

  // Initial fit to all visible branches
  useEffect(() => {
    if (!map || branches.length === 0 || initializedRef.current) return;
    initializedRef.current = true;
    fitAllBranches();
  }, [map, branches, fitAllBranches]);

  // Re-fit all branches when user explicitly clicks Reset / Fit View or changes filter
  useEffect(() => {
    if (lastFitNonceRef.current === fitRequestNonce) return;
    lastFitNonceRef.current = fitRequestNonce;
    fitAllBranches();
  }, [fitRequestNonce, fitAllBranches]);

  // Smooth pan + zoom when user selects a branch pin or directory card
  useEffect(() => {
    if (!map) return;
    if (lastSelectedRef.current === selectedBranchId) return;
    lastSelectedRef.current = selectedBranchId;
    if (!selectedBranchId) return;
    const branch = branches.find((b) => b.id === selectedBranchId);
    if (!branch) return;
    map.panTo({ lat: branch.lat, lng: branch.lng });
    const currentZoom = map.getZoom() ?? DEFAULT_ZOOM;
    if (currentZoom < 10) {
      map.setZoom(10);
    }
  }, [map, branches, selectedBranchId]);

  return null;
}

function BranchMarkerPin({
  branch,
  zIndex,
  isSelected,
  onSelect,
  onRegisterMarker,
}: {
  branch: Branch;
  zIndex: number;
  isSelected: boolean;
  onSelect: (branch: Branch, marker: google.maps.marker.AdvancedMarkerElement | null) => void;
  onRegisterMarker: (
    branchId: string,
    marker: google.maps.marker.AdvancedMarkerElement | null
  ) => void;
}) {
  const { pick } = useI18n();
  const [markerRef, marker] = useAdvancedMarkerRef();
  const isActive = branch.status === 'active';

  useEffect(() => {
    onRegisterMarker(branch.id, marker);
    return () => onRegisterMarker(branch.id, null);
  }, [branch.id, marker, onRegisterMarker]);

  return (
    <AdvancedMarker
      ref={markerRef}
      position={{ lat: branch.lat, lng: branch.lng }}
      title={pick(branch.name_ar, branch.name_en)}
      zIndex={zIndex}
      onClick={() => onSelect(branch, marker)}
    >
      <Pin
        background={isActive ? (isSelected ? '#fedd16' : '#facc15') : '#64748b'}
        borderColor={isSelected ? '#0a0a0a' : isActive ? '#713f12' : '#334155'}
        glyphColor={isActive ? '#0a0a0a' : '#ffffff'}
        scale={isSelected ? 1.28 : isActive ? 1.08 : 0.95}
      />
    </AdvancedMarker>
  );
}

export function CoverageMap({
  branches,
  areas,
  selectedBranchId,
  onSelectBranch,
}: {
  branches: Branch[];
  areas: CoverageArea[];
  selectedBranchId?: string;
  onSelectBranch?: (branch: Branch) => void;
}) {
  const { pick, lang } = useI18n();
  const { resolvedTheme } = useTheme();
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';
  const [initialMapLang] = useState<'ar' | 'en'>(lang);

  const [filter, setFilter] = useState<BranchFilter>('all');
  const [mapTypeId, setMapTypeId] = useState<'roadmap' | 'hybrid'>('roadmap');
  const [hoveredBranchId, setHoveredBranchId] = useState<string | null>(null);
  const [infoBranchId, setInfoBranchId] = useState<string | null>(null);
  const [fitRequestNonce, setFitRequestNonce] = useState(0);

  // Use plain object Record instead of ES Map to prevent identifier shadowing with <Map>
  const markerInstancesRef = useRef<Record<string, google.maps.marker.AdvancedMarkerElement | null>>({});

  const registerMarker = useCallback(
    (branchId: string, marker: google.maps.marker.AdvancedMarkerElement | null) => {
      markerInstancesRef.current[branchId] = marker;
    },
    []
  );

  const visibleBranches = useMemo(() => {
    const filtered =
      filter === 'all' ? branches : branches.filter((b) => b.status === filter);
    return [...filtered].sort((a, b) => b.lat - a.lat);
  }, [branches, filter]);

  const visibleBranchIds = useMemo(
    () => new Set(visibleBranches.map((b) => b.id)),
    [visibleBranches]
  );

  const visibleAreas = useMemo(
    () => areas.filter((a) => visibleBranchIds.has(a.branch_id)),
    [areas, visibleBranchIds]
  );

  const infoBranch = useMemo(
    () => visibleBranches.find((b) => b.id === infoBranchId) || null,
    [visibleBranches, infoBranchId]
  );
  const infoMarker = infoBranch ? markerInstancesRef.current[infoBranch.id] ?? null : null;
  const infoAreas = useMemo(
    () => (infoBranch ? areas.filter((a) => a.branch_id === infoBranch.id) : []),
    [areas, infoBranch]
  );

  const handleBranchPick = useCallback(
    (br: Branch) => {
      onSelectBranch?.(br);
      setInfoBranchId(br.id);
    },
    [onSelectBranch]
  );

  const handleFilterChange = (next: string) => {
    setFilter(next as BranchFilter);
    setInfoBranchId(null);
    setFitRequestNonce((n) => n + 1);
  };

  const filterTabs = useMemo(
    () => [
      {
        id: 'all',
        label: lang === 'ar' ? `الكل (${branches.length})` : `All (${branches.length})`,
      },
      {
        id: 'active',
        label:
          lang === 'ar'
            ? `نشط (${branches.filter((b) => b.status === 'active').length})`
            : `Active (${branches.filter((b) => b.status === 'active').length})`,
      },
      {
        id: 'planned',
        label:
          lang === 'ar'
            ? `توسع قريب (${branches.filter((b) => b.status === 'planned').length})`
            : `Upcoming (${branches.filter((b) => b.status === 'planned').length})`,
      },
    ],
    [branches, lang]
  );

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
      {/* Interactive Map Canvas */}
      <div className="lg:col-span-7 border border-neutral-200 dark:border-neutral-800 rounded-xl bg-neutral-50 dark:bg-neutral-900 p-3 sm:p-4 flex flex-col justify-between gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <ScrollTabs items={filterTabs} activeId={filter} onChange={handleFilterChange} />

          <div className="flex items-center gap-2 shrink-0">
            <Tooltip
              content={
                mapTypeId === 'roadmap'
                  ? lang === 'ar'
                    ? 'عرض القمر الصناعي الهجين'
                    : 'Switch to Satellite Hybrid'
                  : lang === 'ar'
                  ? 'عرض خريطة الشوارع'
                  : 'Switch to Street Map'
              }
            >
              <button
                type="button"
                onClick={() =>
                  setMapTypeId((prev) => (prev === 'roadmap' ? 'hybrid' : 'roadmap'))
                }
                className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-950 text-xs font-semibold text-neutral-800 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
              >
                <Layers className="w-3.5 h-3.5 text-[#eab308]" />
                <span>
                  {mapTypeId === 'roadmap'
                    ? lang === 'ar'
                      ? 'القمر الصناعي'
                      : 'Satellite'
                    : lang === 'ar'
                    ? 'الخريطة'
                    : 'Map'}
                </span>
              </button>
            </Tooltip>

            <Tooltip
              content={
                lang === 'ar'
                  ? 'إعادة ضبط الإطار ليشمل كل فروع الصعيد'
                  : 'Reset view to fit all Upper Egypt branches'
              }
            >
              <button
                type="button"
                onClick={() => {
                  setInfoBranchId(null);
                  setFitRequestNonce((n) => n + 1);
                }}
                className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-950 text-xs font-semibold text-neutral-800 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
              >
                <Compass className="w-3.5 h-3.5 text-[#eab308]" />
                <span>{lang === 'ar' ? 'عرض الكل' : 'Fit All'}</span>
              </button>
            </Tooltip>
          </div>
        </div>

        {/* Map Container with explicit height to prevent 0x0 collapse (CF2) */}
        <div className="relative w-full h-[360px] sm:h-[420px] lg:h-[460px] rounded-xl overflow-hidden border border-neutral-200 dark:border-neutral-800 bg-neutral-100 dark:bg-neutral-950">
          {!apiKey ? (
            <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center">
              <MapPin className="w-8 h-8 text-[#eab308] mb-2" />
              <p className="text-sm font-bold text-neutral-900 dark:text-neutral-100">
                {lang === 'ar'
                  ? 'مفتاح خرائط جوجل غير مهيأ بعد'
                  : 'Google Maps API key not configured'}
              </p>
              <p className="text-xs text-neutral-600 dark:text-neutral-400 mt-1 max-w-md">
                {lang === 'ar'
                  ? 'استعرض الفروع ونطاقات التغطية من القائمة المجاورة.'
                  : 'Browse active Upper Egypt branches and coverage radii in the directory panel.'}
              </p>
            </div>
          ) : (
            <APIProvider
              apiKey={apiKey}
              libraries={MAPS_LIBRARIES}
              language={initialMapLang}
              region="EG"
            >
              <MapStatusOverlay lang={lang} />
              <GoogleMap
                mapId="DEMO_MAP_ID"
                defaultCenter={DEFAULT_CENTER}
                defaultZoom={DEFAULT_ZOOM}
                mapTypeId={mapTypeId}
                colorScheme={resolvedTheme === 'dark' ? ColorScheme.DARK : ColorScheme.LIGHT}
                gestureHandling="cooperative"
                streetViewControl={false}
                mapTypeControl={false}
                fullscreenControl={true}
                zoomControl={true}
                internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
                onClick={() => setInfoBranchId(null)}
                style={{ width: '100%', height: '100%' }}
              >
                <MapCameraController
                  branches={visibleBranches}
                  selectedBranchId={selectedBranchId}
                  fitRequestNonce={fitRequestNonce}
                />

                {/* Service Radius Circles per coverage area */}
                {visibleAreas.map((area) => {
                  const isBranchSelected = selectedBranchId === area.branch_id;
                  const isAreaActive = area.status === 'active';
                  return (
                    <Circle
                      key={area.id}
                      center={{ lat: area.lat, lng: area.lng }}
                      radius={area.radius_km * 1000}
                      strokeColor={isAreaActive ? '#eab308' : '#64748b'}
                      strokeOpacity={isBranchSelected ? 0.92 : isAreaActive ? 0.6 : 0.45}
                      strokeWeight={isBranchSelected ? 2 : 1.25}
                      fillColor={isAreaActive ? '#fedd16' : '#94a3b8'}
                      fillOpacity={isBranchSelected ? 0.22 : isAreaActive ? 0.09 : 0.06}
                      onClick={() => {
                        const parent = visibleBranches.find((b) => b.id === area.branch_id);
                        if (parent) handleBranchPick(parent);
                      }}
                    />
                  );
                })}

                {/* Advanced Markers for each Branch */}
                {visibleBranches.map((br, index) => {
                  const isSelected = selectedBranchId === br.id;
                  const zIndex = isSelected
                    ? Z_INDEX_SELECTED
                    : hoveredBranchId === br.id
                    ? Z_INDEX_HOVER
                    : index;
                  return (
                    <BranchMarkerPin
                      key={br.id}
                      branch={br}
                      zIndex={zIndex}
                      isSelected={isSelected}
                      onRegisterMarker={registerMarker}
                      onSelect={(branch) => handleBranchPick(branch)}
                    />
                  );
                })}

                {/* Anchored InfoWindow for selected branch */}
                {infoBranch && infoMarker && (
                  <InfoWindow
                    anchor={infoMarker}
                    maxWidth={290}
                    pixelOffset={[0, -6]}
                    onCloseClick={() => setInfoBranchId(null)}
                  >
                    <div
                      dir={lang === 'ar' ? 'rtl' : 'ltr'}
                      className="p-1 space-y-2 text-neutral-900 min-w-[220px]"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-mono-tabular text-[11px] font-bold text-amber-700">
                            {infoBranch.code} ·{' '}
                            {pick(infoBranch.governorate_ar, infoBranch.governorate_en)}
                          </div>
                          <h3 className="font-bold text-sm text-neutral-950 leading-snug">
                            {pick(infoBranch.name_ar, infoBranch.name_en)}
                          </h3>
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold shrink-0 ${
                            infoBranch.status === 'active'
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-neutral-200 text-neutral-700'
                          }`}
                        >
                          {infoBranch.status === 'active'
                            ? lang === 'ar'
                              ? 'نشط'
                              : 'Active'
                            : lang === 'ar'
                            ? 'توسع'
                            : 'Planned'}
                        </span>
                      </div>

                      <p className="text-xs text-neutral-600 leading-relaxed">
                        {pick(infoBranch.address_ar, infoBranch.address_en)}
                      </p>

                      {infoAreas.length > 0 && (
                        <div className="text-[11px] text-neutral-700 bg-neutral-100 rounded-md px-2 py-1.5 space-y-0.5">
                          {infoAreas.map((a) => (
                            <div key={a.id} className="flex items-center justify-between gap-2">
                              <span className="truncate">{pick(a.city_ar, a.city_en)}</span>
                              <span className="font-mono-tabular font-semibold shrink-0 text-amber-700">
                                {a.radius_km} km
                              </span>
                            </div>
                          ))}
                        </div>
                      )}

                      <div className="flex items-center gap-2 pt-1">
                        {infoBranch.status === 'active' && (
                          <Link
                            to={`/request?gov=${encodeURIComponent(infoBranch.governorate_ar)}`}
                            className="flex-1 text-center px-2.5 py-1.5 rounded-md bg-[#fedd16] hover:bg-[#e5c60d] text-black text-xs font-bold transition-colors"
                          >
                            {lang === 'ar' ? 'احجز بالمحافظة' : 'Book Here'}
                          </Link>
                        )}
                        <a
                          href={`https://www.google.com/maps/dir/?api=1&destination=${infoBranch.lat},${infoBranch.lng}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-md border border-neutral-300 text-neutral-800 hover:bg-neutral-100 text-xs font-semibold transition-colors"
                        >
                          <Navigation className="w-3 h-3" />
                          <span>{lang === 'ar' ? 'الاتجاهات' : 'Directions'}</span>
                        </a>
                      </div>
                    </div>
                  </InfoWindow>
                )}
              </GoogleMap>
            </APIProvider>
          )}
        </div>

        {/* Legend Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-neutral-600 dark:text-neutral-400">
          <div className="flex flex-wrap items-center gap-5">
            <span className="inline-flex items-center gap-2">
              <span className="w-3 h-3 rounded-full bg-[#fedd16] border border-black inline-block" />
              {lang === 'ar' ? 'فرع نشط ونطاق الخدمة' : 'Active Branch & Coverage Radius'}
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="w-3 h-3 rounded-full bg-slate-500 inline-block" />
              {lang === 'ar' ? 'توسع قريب مخطط له' : 'Scheduled Expansion'}
            </span>
          </div>
          <span className="text-[11px] text-neutral-500">
            {lang === 'ar' ? 'انقر على الدبوس أو المنطقة لعرض التفاصيل' : 'Click any pin or zone for details'}
          </span>
        </div>
      </div>

      {/* Right-Hand Branch & District Directory */}
      <div className="lg:col-span-5 flex flex-col gap-3">
        {visibleBranches.map((br) => {
          const branchAreas = areas.filter((a) => a.branch_id === br.id);
          const isSelected = selectedBranchId === br.id;
          return (
            <div
              key={br.id}
              onMouseEnter={() => setHoveredBranchId(br.id)}
              onMouseLeave={() => setHoveredBranchId((cur) => (cur === br.id ? null : cur))}
              className={`rounded-xl border transition-colors ${
                isSelected
                  ? 'border-[#fedd16] bg-[#fedd16]/10 dark:bg-[#fedd16]/5 shadow-sm'
                  : 'border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 hover:border-neutral-300 dark:hover:border-neutral-700'
              }`}
            >
              <button
                type="button"
                onClick={() => handleBranchPick(br)}
                className="w-full text-start p-4"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 min-w-0">
                    <MapPin
                      className={`w-4 h-4 shrink-0 ${
                        br.status === 'active'
                          ? 'text-neutral-900 dark:text-[#fedd16]'
                          : 'text-neutral-400'
                      }`}
                    />
                    <span className="font-bold text-sm text-neutral-900 dark:text-neutral-100 truncate">
                      {pick(br.name_ar, br.name_en)}
                    </span>
                    <span className="font-mono-tabular text-[11px] text-neutral-400 shrink-0">
                      {br.code}
                    </span>
                  </div>
                  <StatusBadge status={br.status} />
                </div>

                <p className="text-xs text-neutral-600 dark:text-neutral-400 mt-1.5">
                  {pick(br.address_ar, br.address_en)}
                </p>

                {branchAreas.length > 0 && (
                  <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs text-neutral-600 dark:text-neutral-400">
                    <Radar className="w-3.5 h-3.5 text-[#eab308] shrink-0" />
                    <span>
                      {branchAreas
                        .map((a) => `${pick(a.city_ar, a.city_en)} (${a.radius_km} km)`)
                        .join(' · ')}
                    </span>
                  </div>
                )}
              </button>

              {isSelected && (
                <div className="px-4 pb-3.5 pt-2 border-t border-neutral-200/70 dark:border-neutral-800 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <a
                    href={`tel:${br.phone}`}
                    className="inline-flex items-center gap-1.5 font-mono-tabular font-semibold text-neutral-700 dark:text-neutral-300 hover:underline"
                  >
                    <Phone className="w-3.5 h-3.5 text-[#eab308]" />
                    <span>{br.phone}</span>
                  </a>
                  <div className="flex items-center gap-2">
                    <a
                      href={`https://www.google.com/maps/search/?api=1&query=${br.lat},${br.lng}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800 font-medium"
                    >
                      <span>{lang === 'ar' ? 'فتح في خرائط جوجل' : 'Google Maps'}</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                    {br.status === 'active' && (
                      <Link
                        to={`/request?gov=${encodeURIComponent(br.governorate_ar)}`}
                        className="px-2.5 py-1 rounded-md bg-[#fedd16] hover:bg-[#e5c60d] text-black font-bold"
                      >
                        {lang === 'ar' ? 'اطلب خدمة' : 'Book Service'}
                      </Link>
                    )}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
